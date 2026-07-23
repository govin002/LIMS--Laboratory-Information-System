import { BadRequestException } from '@nestjs/common';

// ─── Enums ───────────────────────────────────────────────────────

/** Possible statuses for a test result throughout its lifecycle */
export enum TestResultStatus {
  PENDING    = 'pending',
  COMPLETED  = 'completed',
  VERIFIED   = 'verified',
  AUTHORIZED = 'authorized',
  DISPATCHED = 'dispatched',
}

/** Maps the internal status name to the display label used on reports/bills */
export const TEST_RESULT_STATUS_LABELS: Record<TestResultStatus, string> = {
  [TestResultStatus.PENDING]:    'Pending',
  [TestResultStatus.COMPLETED]:  'Entered',
  [TestResultStatus.VERIFIED]:   'Verified',
  [TestResultStatus.AUTHORIZED]: 'Authorized',
  [TestResultStatus.DISPATCHED]: 'Dispatched',
};

// ─── Types ───────────────────────────────────────────────────────

/** Describes which user and timestamp fields to set when entering a status */
export interface StatusTrackingField {
  /** The Prisma column storing the user's name who performed this action */
  userField: 'performedBy' | 'verifiedBy' | 'authorizedBy' | 'dispatchedBy';
  /** The Prisma column storing the timestamp (null if not tracked) */
  timestampField: 'verifiedAt' | 'authorizedAt' | 'dispatchedAt' | null;
}

/** Result of a validated transition */
export interface ValidatedTransition {
  /** The validated target status */
  targetStatus: TestResultStatus;
  /** Fields that should be written to the database */
  trackingFields: Record<string, string | Date>;
}

// ─── State Machine ───────────────────────────────────────────────

/**
 * Pure state machine for laboratory test result workflows.
 *
 * Valid lifecycle:
 *   pending ──> entered ──> verified ──> authorized ──> dispatched
 *                                                    (terminal state)
 *
 * Each status can also be updated in-place (stay in the same status).
 */
export class WorkflowStateMachine {
  // ── Transition Map ──────────────────────────────────────────
  // Each entry lists which statuses can be transitioned TO from that status.
  // A status that can only transition to itself is a terminal state.
  private static readonly TRANSITIONS: Record<TestResultStatus, TestResultStatus[]> = {
    [TestResultStatus.PENDING]:    [TestResultStatus.COMPLETED],
    [TestResultStatus.COMPLETED]:  [TestResultStatus.COMPLETED, TestResultStatus.VERIFIED],
    [TestResultStatus.VERIFIED]:   [TestResultStatus.VERIFIED, TestResultStatus.AUTHORIZED],
    [TestResultStatus.AUTHORIZED]: [TestResultStatus.AUTHORIZED, TestResultStatus.DISPATCHED],
    // DISPATCHED → COMPLETED allows reopening a dispatched report for editing.
    // After re-entry the result must flow through verify → authorize → dispatch again.
    [TestResultStatus.DISPATCHED]: [TestResultStatus.DISPATCHED, TestResultStatus.COMPLETED],
  };

  // ── Retest support ──────────────────────────────────────────
  /** Statuses from which a retest can be initiated */
  public static readonly RETESTABLE_STATUSES: TestResultStatus[] = [
    TestResultStatus.COMPLETED,
    TestResultStatus.VERIFIED,
    TestResultStatus.AUTHORIZED,
    TestResultStatus.DISPATCHED,
  ];

  // ── Bill-item sync map ──────────────────────────────────────
  /** Maps test_result.status to the corresponding bill_items.status */
  private static readonly BILL_ITEM_MAP: Record<TestResultStatus, string> = {
    [TestResultStatus.PENDING]:    'pending',
    [TestResultStatus.COMPLETED]:  'result_entered',
    [TestResultStatus.VERIFIED]:   'verified',
    [TestResultStatus.AUTHORIZED]: 'authorized',
    [TestResultStatus.DISPATCHED]: 'dispatched',
  };

  // ── Tracking-field map ───────────────────────────────────────
  /** Maps each target status to the database fields that should be written */
  private static readonly TRACKING_FIELDS: Record<TestResultStatus, StatusTrackingField> = {
    [TestResultStatus.PENDING]:    { userField: 'performedBy',    timestampField: null },
    [TestResultStatus.COMPLETED]:  { userField: 'performedBy',    timestampField: null },
    [TestResultStatus.VERIFIED]:   { userField: 'verifiedBy',     timestampField: 'verifiedAt' },
    [TestResultStatus.AUTHORIZED]: { userField: 'authorizedBy',   timestampField: 'authorizedAt' },
    [TestResultStatus.DISPATCHED]: { userField: 'dispatchedBy',   timestampField: 'dispatchedAt' },
  };

  // ── Permission map ───────────────────────────────────────────
  /** Maps each status transition to the required RBAC permission */
  private static readonly REQUIRED_PERMISSION: Record<TestResultStatus, string | null> = {
    [TestResultStatus.PENDING]:    null,                     // initial state
    [TestResultStatus.COMPLETED]:  null,                     // results:entry (checked at controller level)
    [TestResultStatus.VERIFIED]:   'results:verify',
    [TestResultStatus.AUTHORIZED]: 'results:authorize',
    [TestResultStatus.DISPATCHED]: 'results:dispatch',
  };

  // ── Public API ───────────────────────────────────────────────

  /**
   * Returns whether a transition from → to is valid.
   */
  static isValidTransition(from: TestResultStatus, to: TestResultStatus): boolean {
    return this.TRANSITIONS[from]?.includes(to) ?? false;
  }

  /**
   * Returns all valid target statuses from the given status.
   */
  static getAllowedTransitions(from: TestResultStatus): TestResultStatus[] {
    return [...(this.TRANSITIONS[from] || [])];
  }

  /**
   * Whether the given status is terminal (no further progression possible).
   */
  static isTerminal(status: TestResultStatus): boolean {
    const allowed = this.TRANSITIONS[status];
    return allowed?.length === 1 && allowed[0] === status;
  }

  /**
   * Returns the bill_items.status value that corresponds to the given
   * test_result.status.
   */
  static getBillItemStatus(status: TestResultStatus): string {
    return this.BILL_ITEM_MAP[status] || 'result_entered';
  }

  /**
   * Returns the tracking field definition for a target status.
   */
  static getTrackingField(status: TestResultStatus): StatusTrackingField {
    return this.TRACKING_FIELDS[status];
  }

  /**
   * Returns the RBAC permission required to transition INTO the given status.
   * Returns null if no special permission is needed (entry-level operations).
   */
  static getRequiredPermission(status: TestResultStatus): string | null {
    return this.REQUIRED_PERMISSION[status];
  }

  /**
   * Validates a transition and throws if invalid.
   */
  static validateTransition(from: TestResultStatus, to: TestResultStatus): void {
    if (!this.isValidTransition(from, to)) {
      const allowed = this.getAllowedTransitions(from);
      throw new BadRequestException(
        `Invalid status transition: "${from}" → "${to}". ` +
        `Allowed transitions from "${from}": ${allowed.join(', ') || 'none (terminal state)'}`
      );
    }
  }

  /**
   * Computes the tracking fields that should be written to the database
   * when transitioning to the given status.
   *
   * The user field is always set when a userName is provided.
   * The timestamp is set only on the **first** entry into a status
   * (i.e. when the timestamp has no existing value yet).
   * In-place updates (same status) that only change the user field
   * are handled separately by the caller and will NOT re-set the timestamp.
   *
   * @param targetStatus           The status being transitioned to
   * @param userName               The user performing the action
   * @param existingUserValue      Current DB value of the user field (null if new)
   * @param existingTimestampValue Current DB value of the timestamp field (null if new)
   */
  static computeTrackingFields(
    targetStatus: TestResultStatus,
    userName: string | undefined,
    existingUserValue: string | null | undefined,
    existingTimestampValue: Date | string | null | undefined,
  ): Record<string, string | Date> {
    const fields: Record<string, string | Date> = {};
    const tracking = this.TRACKING_FIELDS[targetStatus];

    // Set the user field whenever a name is provided
    if (userName) {
      fields[tracking.userField] = userName;
    }

    // Set the timestamp on the FIRST entry into this status
    // (not on re-saves or in-place updates)
    if (tracking.timestampField && !existingTimestampValue) {
      fields[tracking.timestampField] = new Date();
    }

    return fields;
  }

  /**
   * Parses a raw status string into a TestResultStatus enum value.
   * Returns the default (PENDING) if the string is invalid or missing.
   */
  static parse(raw: string | undefined | null): TestResultStatus {
    if (!raw) return TestResultStatus.PENDING;
    const normalized = raw.trim().toLowerCase() as TestResultStatus;
    return Object.values(TestResultStatus).includes(normalized)
      ? normalized
      : TestResultStatus.PENDING;
  }

  /**
   * Returns a description of all valid flows — useful for documentation/logging.
   */
  static describe(): string {
    return Object.entries(this.TRANSITIONS)
      .map(([from, to]) => `  ${from} → ${to.join(', ')}`)
      .join('\n');
  }
}
