import { BadRequestException } from '@nestjs/common';

// ─── Enums ───────────────────────────────────────────────────────

/** Possible statuses for a test result throughout its lifecycle */
export enum TestResultStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  VERIFIED = 'verified',
  AUTHORIZED = 'authorized',
  DISPATCHED = 'dispatched',
}

/** Maps the internal status name to the display label used on reports/bills */
export const TEST_RESULT_STATUS_LABELS: Record<TestResultStatus, string> = {
  [TestResultStatus.PENDING]: 'Pending',
  [TestResultStatus.COMPLETED]: 'Entered',
  [TestResultStatus.VERIFIED]: 'Verified',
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

// ─── Default (full) workflow stages in order ──────────────────────

const ALL_STAGES: TestResultStatus[] = [
  TestResultStatus.PENDING,
  TestResultStatus.COMPLETED,
  TestResultStatus.VERIFIED,
  TestResultStatus.AUTHORIZED,
  TestResultStatus.DISPATCHED,
];

/** Build the transition map from an ordered list of active result stages.
 *  Excludes PENDING and DISPATCHED from the active list since they are
 *  always present (entry and terminal respectively). */
function buildTransitions(
  activeResultStages: TestResultStatus[],
): Record<TestResultStatus, TestResultStatus[]> {
  // Build a filtered chain: PENDING → [active stages] → DISPATCHED
  const chain: TestResultStatus[] = [
    TestResultStatus.PENDING,
    ...activeResultStages.filter(
      (s) =>
        s !== TestResultStatus.PENDING && s !== TestResultStatus.DISPATCHED,
    ),
    TestResultStatus.DISPATCHED,
  ];

  const transitions: Record<TestResultStatus, TestResultStatus[]> = {} as any;

  for (const status of ALL_STAGES) {
    transitions[status] = [];
  }

  // Each stage can transition to itself (in-place save) and to the next stage in chain
  // EXCEPT PENDING — saving a result as 'pending' makes no sense
  for (let i = 0; i < chain.length; i++) {
    const from = chain[i];
    // Allow staying in the same status (except PENDING — no-op save is meaningless)
    if (
      from !== TestResultStatus.PENDING &&
      !transitions[from].includes(from)
    ) {
      transitions[from].push(from);
    }
    // PENDING can only go to the next stage (COMPLETED)
    if (
      from === TestResultStatus.PENDING &&
      !transitions[from].includes(chain[i + 1])
    ) {
      transitions[from].push(chain[i + 1]);
    }
    // Allow going to the next stage in the chain (for non-PENDING statuses)
    if (
      from !== TestResultStatus.PENDING &&
      i + 1 < chain.length &&
      !transitions[from].includes(chain[i + 1])
    ) {
      transitions[from].push(chain[i + 1]);
    }
  }

  // DISPATCHED → COMPLETED allows reopening a dispatched report for editing.
  if (
    !transitions[TestResultStatus.DISPATCHED].includes(
      TestResultStatus.COMPLETED,
    )
  ) {
    transitions[TestResultStatus.DISPATCHED].push(TestResultStatus.COMPLETED);
  }

  // Ensure orphaned statuses (stages removed from config that existing
  // results may still be in) have at least a way back to COMPLETED so
  // they can be re-processed through the active workflow. Also include
  // a self-loop so existing records can be saved in-place.
  for (const status of ALL_STAGES) {
    if (!chain.includes(status)) {
      if (!transitions[status].includes(TestResultStatus.COMPLETED)) {
        transitions[status].push(TestResultStatus.COMPLETED);
      }
      if (!transitions[status].includes(status)) {
        transitions[status].push(status);
      }
    }
  }

  return transitions;
}

// ─── Default (full 4-step workflow) transitions ─────────────────

const DEFAULT_TRANSITIONS: Record<TestResultStatus, TestResultStatus[]> =
  buildTransitions([
    TestResultStatus.COMPLETED,
    TestResultStatus.VERIFIED,
    TestResultStatus.AUTHORIZED,
    TestResultStatus.DISPATCHED,
  ]);

// ─── Tracking & permission maps (always fixed) ──────────────────

/** Maps test_result.status to the corresponding bill_items.status */
const BILL_ITEM_MAP: Record<TestResultStatus, string> = {
  [TestResultStatus.PENDING]: 'pending',
  [TestResultStatus.COMPLETED]: 'result_entered',
  [TestResultStatus.VERIFIED]: 'verified',
  [TestResultStatus.AUTHORIZED]: 'authorized',
  [TestResultStatus.DISPATCHED]: 'dispatched',
};

/** Maps each target status to the database fields that should be written */
const TRACKING_FIELDS: Record<TestResultStatus, StatusTrackingField> = {
  [TestResultStatus.PENDING]: {
    userField: 'performedBy',
    timestampField: null,
  },
  [TestResultStatus.COMPLETED]: {
    userField: 'performedBy',
    timestampField: null,
  },
  [TestResultStatus.VERIFIED]: {
    userField: 'verifiedBy',
    timestampField: 'verifiedAt',
  },
  [TestResultStatus.AUTHORIZED]: {
    userField: 'authorizedBy',
    timestampField: 'authorizedAt',
  },
  [TestResultStatus.DISPATCHED]: {
    userField: 'dispatchedBy',
    timestampField: 'dispatchedAt',
  },
};

/** Maps each status transition to the required RBAC permission */
const REQUIRED_PERMISSION: Record<TestResultStatus, string | null> = {
  [TestResultStatus.PENDING]: null,
  [TestResultStatus.COMPLETED]: null,
  [TestResultStatus.VERIFIED]: 'results:verify',
  [TestResultStatus.AUTHORIZED]: 'results:authorize',
  [TestResultStatus.DISPATCHED]: 'results:dispatch',
};

/** Statuses from which a retest can be initiated */
const RETESTABLE_STATUSES: TestResultStatus[] = [
  TestResultStatus.COMPLETED,
  TestResultStatus.VERIFIED,
  TestResultStatus.AUTHORIZED,
  TestResultStatus.DISPATCHED,
];

/**
 * Statuses considered "locked" (past the entry stage). Editing a report in
 * one of these states in place requires the dedicated controller override
 * "results:edit_locked" instead of the normal stage permission.
 */
const LOCKED_STATUSES: TestResultStatus[] = [
  TestResultStatus.VERIFIED,
  TestResultStatus.AUTHORIZED,
  TestResultStatus.DISPATCHED,
];

// ─── State Machine ───────────────────────────────────────────────

/**
 * State machine for laboratory test result workflows.
 *
 * By default, supports the full 4-step workflow:
 *   pending ──> entered ──> verified ──> authorized ──> dispatched
 *
 * When constructed with a list of active stages, transitions are
 * dynamically computed so that skipped stages (e.g. no 'authorized')
 * result in a shorter chain:
 *   pending ──> entered ──> verified ──> dispatched
 */
export class WorkflowStateMachine {
  private readonly transitions: Record<TestResultStatus, TestResultStatus[]>;

  constructor(activeStages?: TestResultStatus[]) {
    const stages =
      activeStages && activeStages.length >= 2
        ? activeStages
        : [
            TestResultStatus.COMPLETED,
            TestResultStatus.VERIFIED,
            TestResultStatus.AUTHORIZED,
            TestResultStatus.DISPATCHED,
          ];
    this.transitions = buildTransitions(stages);
  }

  // ── Instance methods ──────────────────────────────────────────

  /** Returns whether a transition from → to is valid. */
  isValidTransition(from: TestResultStatus, to: TestResultStatus): boolean {
    return this.transitions[from]?.includes(to) ?? false;
  }

  /** Returns all valid target statuses from the given status. */
  getAllowedTransitions(from: TestResultStatus): TestResultStatus[] {
    return [...(this.transitions[from] || [])];
  }

  /** Whether the given status is terminal (no further progression possible). */
  isTerminal(status: TestResultStatus): boolean {
    const allowed = this.transitions[status];
    return allowed?.length === 1 && allowed[0] === status;
  }

  /** Validates a transition and throws if invalid. */
  validateTransition(from: TestResultStatus, to: TestResultStatus): void {
    if (!this.isValidTransition(from, to)) {
      const allowed = this.getAllowedTransitions(from);
      throw new BadRequestException(
        `Invalid status transition: "${from}" → "${to}". ` +
          `Allowed transitions from "${from}": ${allowed.join(', ') || 'none (terminal state)'}`,
      );
    }
  }

  /** Returns a description of all valid flows. */
  describe(): string {
    return Object.entries(this.transitions)
      .map(([from, to]) => `  ${from} → ${to.join(', ')}`)
      .join('\n');
  }

  // ── Static helpers (always fixed) ─────────────────────────────

  /** Statuses from which a retest can be initiated */
  static get RETESTABLE_STATUSES(): TestResultStatus[] {
    return [...RETESTABLE_STATUSES];
  }

  /** Returns the bill_items.status value that corresponds to the given test_result.status. */
  static getBillItemStatus(status: TestResultStatus): string {
    return BILL_ITEM_MAP[status] || 'result_entered';
  }

  /** Returns the tracking field definition for a target status. */
  static getTrackingField(status: TestResultStatus): StatusTrackingField {
    return TRACKING_FIELDS[status];
  }

  /** Returns the RBAC permission required to transition INTO the given status. */
  static getRequiredPermission(status: TestResultStatus): string | null {
    return REQUIRED_PERMISSION[status];
  }

  /**
   * Computes the tracking fields that should be written to the database
   * when transitioning to the given status.
   */
  static computeTrackingFields(
    targetStatus: TestResultStatus,
    userName: string | undefined,
    existingUserValue: string | null | undefined,
    existingTimestampValue: Date | string | null | undefined,
  ): Record<string, string | Date> {
    const fields: Record<string, string | Date> = {};
    const tracking = TRACKING_FIELDS[targetStatus];

    if (userName) {
      fields[tracking.userField] = userName;
    }

    if (tracking.timestampField && !existingTimestampValue) {
      fields[tracking.timestampField] = new Date();
    }

    return fields;
  }

  /** Parses a raw status string into a TestResultStatus enum value. */
  static parse(raw: string | undefined | null): TestResultStatus {
    if (!raw) return TestResultStatus.PENDING;
    const normalized = raw.trim().toLowerCase() as TestResultStatus;
    return Object.values(TestResultStatus).includes(normalized)
      ? normalized
      : TestResultStatus.PENDING;
  }

  /** Whether the given status is "locked" (verified, authorized or dispatched). */
  static isLockedStatus(status: TestResultStatus): boolean {
    return LOCKED_STATUSES.includes(status);
  }

  /**
   * Whether saving an ALREADY-locked report in place is permitted.
   *
   * Editing a locked (verified/authorized/dispatched) report requires the
   * dedicated controller override "results:edit_locked". The override only
   * covers a same-status edit — a forward transition still needs its own
   * stage permission and is never granted by this helper.
   */
  static canEditLocked(
    currentStatus: TestResultStatus,
    targetStatus: TestResultStatus,
    permissions: string[] = [],
  ): boolean {
    return (
      this.isLockedStatus(currentStatus) &&
      targetStatus === currentStatus &&
      permissions.includes('results:edit_locked')
    );
  }

  /**
   * Creates a default (full 4-step) instance for backward compatibility.
   */
  static default(): WorkflowStateMachine {
    return new WorkflowStateMachine();
  }
}
