import { BadRequestException } from '@nestjs/common';
import {
  WorkflowStateMachine,
  TestResultStatus,
  TEST_RESULT_STATUS_LABELS,
} from './workflow-state-machine';
import {
  canTransitionTo,
  canTransitionToStatus,
  canAdvanceToStatus,
  normalizeStatus,
  WORKFLOW_TRANSITIONS,
} from '../../../shared/workflow';

// ═══════════════════════════════════════════════════════════════════
// WorkflowStateMachine — Unit Tests
// ═══════════════════════════════════════════════════════════════════
//
// The state machine is a pure class with no dependencies,
// so these tests require no mocking or NestJS testing module.
// Instance methods use a default (full 4-step) state machine,
// while static helper tests remain unchanged.
// ═══════════════════════════════════════════════════════════════════

describe('WorkflowStateMachine', () => {
  // Default instance for testing the full 4-step workflow
  const sm = WorkflowStateMachine.default();

  // ── Shared workflow lib parity ───────────────────────────────
  // The frontend mirrors the backend state machine through
  // shared/workflow.ts (canTransitionTo). These tests pin that mirror
  // to the real state machine so the two can never drift apart.
  describe('locked-report editing (results:edit_locked controller override)', () => {
    it('identifies locked (post-entry) statuses', () => {
      expect(
        WorkflowStateMachine.isLockedStatus(TestResultStatus.VERIFIED),
      ).toBe(true);
      expect(
        WorkflowStateMachine.isLockedStatus(TestResultStatus.AUTHORIZED),
      ).toBe(true);
      expect(
        WorkflowStateMachine.isLockedStatus(TestResultStatus.DISPATCHED),
      ).toBe(true);
      expect(
        WorkflowStateMachine.isLockedStatus(TestResultStatus.PENDING),
      ).toBe(false);
      expect(
        WorkflowStateMachine.isLockedStatus(TestResultStatus.COMPLETED),
      ).toBe(false);
    });

    it('permits same-status saves on locked reports with results:edit_locked', () => {
      for (const locked of [
        TestResultStatus.VERIFIED,
        TestResultStatus.AUTHORIZED,
        TestResultStatus.DISPATCHED,
      ]) {
        expect(
          WorkflowStateMachine.canEditLocked(locked, locked, [
            'results:edit_locked',
          ]),
        ).toBe(true);
        // ...but NOT without the override permission
        expect(
          WorkflowStateMachine.canEditLocked(locked, locked, ['results:entry']),
        ).toBe(false);
        expect(WorkflowStateMachine.canEditLocked(locked, locked, [])).toBe(
          false,
        );
      }
    });

    it('never grants forward transitions or fresh verifies via the override', () => {
      // Forward steps still need their own stage permission
      expect(
        WorkflowStateMachine.canEditLocked(
          TestResultStatus.VERIFIED,
          TestResultStatus.AUTHORIZED,
          ['results:edit_locked'],
        ),
      ).toBe(false);
      expect(
        WorkflowStateMachine.canEditLocked(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.DISPATCHED,
          ['results:edit_locked'],
        ),
      ).toBe(false);
      // A non-locked report cannot be jumped to a locked status with the override
      expect(
        WorkflowStateMachine.canEditLocked(
          TestResultStatus.COMPLETED,
          TestResultStatus.VERIFIED,
          ['results:edit_locked'],
        ),
      ).toBe(false);
      expect(
        WorkflowStateMachine.canEditLocked(
          TestResultStatus.PENDING,
          TestResultStatus.COMPLETED,
          ['results:edit_locked'],
        ),
      ).toBe(false);
    });

    it('parses legacy statuses before the locked check (result_entered → completed)', () => {
      expect(
        WorkflowStateMachine.isLockedStatus(
          WorkflowStateMachine.parse('result_entered'),
        ),
      ).toBe(false);
      expect(
        WorkflowStateMachine.isLockedStatus(
          WorkflowStateMachine.parse('verified'),
        ),
      ).toBe(true);
    });
  });

  describe('shared workflow lib (single source of truth)', () => {
    const ALL_STATUSES = Object.values(TestResultStatus);

    it('canTransitionTo agrees with the state machine for every status pair', () => {
      const sm = WorkflowStateMachine.default();
      for (const from of ALL_STATUSES) {
        for (const to of ALL_STATUSES) {
          const actual = canTransitionTo(from, to);
          const expected = sm.isValidTransition(from, to);
          expect(actual).toBe(expected);
        }
      }
    });

    it('normalizes bill-item statuses to test-result equivalents', () => {
      expect(normalizeStatus('result_entered')).toBe('completed');
      expect(normalizeStatus('collected')).toBe('pending');
      expect(normalizeStatus('completed')).toBe('completed');
      expect(normalizeStatus(undefined)).toBe('');
    });

    it('exposes the canonical forward transitions used by the UI', () => {
      expect(WORKFLOW_TRANSITIONS.pending).toEqual(['completed']);
      expect(WORKFLOW_TRANSITIONS.completed).toEqual(['verified']);
      expect(WORKFLOW_TRANSITIONS.verified).toEqual(['authorized']);
      expect(WORKFLOW_TRANSITIONS.authorized).toEqual(['dispatched']);
      expect(WORKFLOW_TRANSITIONS.dispatched).toEqual(['completed']); // reopen
    });

    // Same stage lists as the presets in Settings → Lab Workflow.
    const STAGE_TO_RESULT_STATUS: Record<string, TestResultStatus> = {
      entry: TestResultStatus.COMPLETED,
      verification: TestResultStatus.VERIFIED,
      authorization: TestResultStatus.AUTHORIZED,
      dispatch: TestResultStatus.DISPATCHED,
    };
    const PRESETS: string[][] = [
      ['entry', 'verification', 'authorization', 'dispatch'], // full
      ['entry', 'authorization', 'dispatch'], // without verification
      ['entry', 'verification', 'dispatch'], // without authorization
      ['entry', 'dispatch'], // direct dispatch
    ];

    it('canTransitionToStatus agrees with the state machine for every configured workflow', () => {
      for (const stages of PRESETS) {
        const sm = new WorkflowStateMachine(
          stages.map((s) => STAGE_TO_RESULT_STATUS[s]),
        );
        for (const from of ALL_STATUSES) {
          for (const to of ALL_STATUSES) {
            expect(canTransitionToStatus(from, to, stages)).toBe(
              sm.isValidTransition(from, to),
            );
          }
        }
      }
    });

    it('canAdvanceToStatus is the forward-only view of the state machine (no self-loops)', () => {
      const sm = WorkflowStateMachine.default();
      for (const from of ALL_STATUSES) {
        for (const to of ALL_STATUSES) {
          const expected = from !== to && sm.isValidTransition(from, to);
          expect(canAdvanceToStatus(from, to)).toBe(expected);
        }
      }
    });
  });

  // ── Status Labels ───────────────────────────────────────────
  describe('TEST_RESULT_STATUS_LABELS', () => {
    it('should have a non-empty label for every enum value', () => {
      for (const status of Object.values(TestResultStatus)) {
        expect(TEST_RESULT_STATUS_LABELS[status]).toBeTruthy();
        expect(typeof TEST_RESULT_STATUS_LABELS[status]).toBe('string');
      }
    });
  });

  // ── parse() ─────────────────────────────────────────────────
  describe('parse()', () => {
    it('should parse valid lowercase strings', () => {
      expect(WorkflowStateMachine.parse('pending')).toBe(
        TestResultStatus.PENDING,
      );
      expect(WorkflowStateMachine.parse('completed')).toBe(
        TestResultStatus.COMPLETED,
      );
      expect(WorkflowStateMachine.parse('verified')).toBe(
        TestResultStatus.VERIFIED,
      );
      expect(WorkflowStateMachine.parse('authorized')).toBe(
        TestResultStatus.AUTHORIZED,
      );
      expect(WorkflowStateMachine.parse('dispatched')).toBe(
        TestResultStatus.DISPATCHED,
      );
    });

    it('should be case-insensitive', () => {
      expect(WorkflowStateMachine.parse('PENDING')).toBe(
        TestResultStatus.PENDING,
      );
      expect(WorkflowStateMachine.parse('Completed')).toBe(
        TestResultStatus.COMPLETED,
      );
      expect(WorkflowStateMachine.parse('VERIFIED')).toBe(
        TestResultStatus.VERIFIED,
      );
    });

    it('should return PENDING for null, undefined, and empty string', () => {
      expect(WorkflowStateMachine.parse(null)).toBe(TestResultStatus.PENDING);
      expect(WorkflowStateMachine.parse(undefined)).toBe(
        TestResultStatus.PENDING,
      );
      expect(WorkflowStateMachine.parse('')).toBe(TestResultStatus.PENDING);
    });

    it('should return PENDING for invalid status strings', () => {
      expect(WorkflowStateMachine.parse('invalid')).toBe(
        TestResultStatus.PENDING,
      );
      expect(WorkflowStateMachine.parse('random')).toBe(
        TestResultStatus.PENDING,
      );
      expect(WorkflowStateMachine.parse('finished')).toBe(
        TestResultStatus.PENDING,
      );
    });

    it('should handle whitespace around valid statuses', () => {
      expect(WorkflowStateMachine.parse('  verified  ')).toBe(
        TestResultStatus.VERIFIED,
      );
    });
  });

  // ── isValidTransition() ─────────────────────────────────────
  describe('isValidTransition()', () => {
    it('should allow pending → completed', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.PENDING,
          TestResultStatus.COMPLETED,
        ),
      ).toBe(true);
    });

    it('should allow completed → completed (in-place update)', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.COMPLETED,
        ),
      ).toBe(true);
    });

    it('should allow completed → verified', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.VERIFIED,
        ),
      ).toBe(true);
    });

    it('should allow verified → verified (in-place update)', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.VERIFIED,
        ),
      ).toBe(true);
    });

    it('should allow verified → authorized', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(true);
    });

    it('should allow authorized → authorized (in-place update)', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(true);
    });

    it('should allow authorized → dispatched', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(true);
    });

    it('should allow dispatched → dispatched (terminal, in-place)', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(true);
    });

    it('should reject skipping: pending → verified', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.PENDING,
          TestResultStatus.VERIFIED,
        ),
      ).toBe(false);
    });

    it('should reject skipping: pending → dispatched', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.PENDING,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(false);
    });

    it('should reject skipping: completed → dispatched', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(false);
    });

    it('should reject skipping: completed → authorized', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(false);
    });

    it('should reject skipping: verified → dispatched', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(false);
    });

    it('should reject backward: verified → pending', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.PENDING,
        ),
      ).toBe(false);
    });

    it('should reject backward: dispatched → authorized', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(false);
    });

    it('should allow dispatched → completed (reopen for editing)', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.COMPLETED,
        ),
      ).toBe(true);
    });

    it('should reject other transitions from dispatched', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.VERIFIED,
        ),
      ).toBe(false);
      expect(
        sm.isValidTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(false);
      expect(
        sm.isValidTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.PENDING,
        ),
      ).toBe(false);
    });
  });

  // ── Configurable workflow tests ─────────────────────────────
  describe('configurable workflow (active stages)', () => {
    it('should skip authorization when not active (3-step)', () => {
      const sm3 = new WorkflowStateMachine([
        TestResultStatus.COMPLETED,
        TestResultStatus.VERIFIED,
        TestResultStatus.DISPATCHED,
      ]);
      // verified → dispatched is valid (no authorization step)
      expect(
        sm3.isValidTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(true);
      // authorized → anything: orphaned, but should have self-loop + completed
      expect(
        sm3.isValidTransition(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(true);
      expect(
        sm3.isValidTransition(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.COMPLETED,
        ),
      ).toBe(true);
    });

    it('should allow direct dispatch from entry (2-step)', () => {
      const sm2 = new WorkflowStateMachine([
        TestResultStatus.COMPLETED,
        TestResultStatus.DISPATCHED,
      ]);
      expect(
        sm2.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(true);
      expect(
        sm2.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.VERIFIED,
        ),
      ).toBe(false);
    });
  });

  // ── getAllowedTransitions() ─────────────────────────────────
  describe('getAllowedTransitions()', () => {
    it('should return [completed] from pending', () => {
      expect(sm.getAllowedTransitions(TestResultStatus.PENDING)).toEqual([
        TestResultStatus.COMPLETED,
      ]);
    });

    it('should return [completed, verified] from completed', () => {
      expect(sm.getAllowedTransitions(TestResultStatus.COMPLETED)).toEqual([
        TestResultStatus.COMPLETED,
        TestResultStatus.VERIFIED,
      ]);
    });

    it('should return [dispatched, completed] from dispatched (reopenable)', () => {
      expect(sm.getAllowedTransitions(TestResultStatus.DISPATCHED)).toEqual([
        TestResultStatus.DISPATCHED,
        TestResultStatus.COMPLETED,
      ]);
    });

    it('should return a new array (not a reference)', () => {
      const fromPending = sm.getAllowedTransitions(TestResultStatus.PENDING);
      fromPending.push(TestResultStatus.VERIFIED as any);
      // Verify original wasn't mutated
      expect(sm.getAllowedTransitions(TestResultStatus.PENDING)).toEqual([
        TestResultStatus.COMPLETED,
      ]);
    });
  });

  // ── validateTransition() ─────────────────────────────────────
  describe('validateTransition()', () => {
    it('should not throw for valid transitions including terminal in-place', () => {
      expect(() =>
        sm.validateTransition(
          TestResultStatus.PENDING,
          TestResultStatus.COMPLETED,
        ),
      ).not.toThrow();
      expect(() =>
        sm.validateTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.VERIFIED,
        ),
      ).not.toThrow();
      expect(() =>
        sm.validateTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.AUTHORIZED,
        ),
      ).not.toThrow();
      expect(() =>
        sm.validateTransition(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.DISPATCHED,
        ),
      ).not.toThrow();
      // Terminal state can still be updated in-place
      expect(() =>
        sm.validateTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.DISPATCHED,
        ),
      ).not.toThrow();
    });

    it('should throw BadRequestException for invalid transitions', () => {
      expect(() =>
        sm.validateTransition(
          TestResultStatus.PENDING,
          TestResultStatus.VERIFIED,
        ),
      ).toThrow(BadRequestException);
    });

    it('should mention the allowed transitions in the error message', () => {
      try {
        sm.validateTransition(
          TestResultStatus.PENDING,
          TestResultStatus.DISPATCHED,
        );
        fail('Expected BadRequestException to be thrown');
      } catch (e: any) {
        expect(e.message).toContain('pending');
        expect(e.message).toContain('dispatched');
        expect(e.message).toContain('completed'); // allowed transition
      }
    });

    it('should show allowed transitions from dispatched including completed', () => {
      try {
        sm.validateTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.VERIFIED,
        );
        fail('Expected BadRequestException to be thrown');
      } catch (e: any) {
        expect(e.message).toContain(
          'Allowed transitions from "dispatched": dispatched, completed',
        );
      }
    });
  });

  // ── isTerminal() ────────────────────────────────────────────
  describe('isTerminal()', () => {
    it('should return false for DISPATCHED (can be reopened to completed)', () => {
      expect(sm.isTerminal(TestResultStatus.DISPATCHED)).toBe(false);
    });

    it('should return false for all non-terminal statuses', () => {
      expect(sm.isTerminal(TestResultStatus.PENDING)).toBe(false);
      expect(sm.isTerminal(TestResultStatus.COMPLETED)).toBe(false);
      expect(sm.isTerminal(TestResultStatus.VERIFIED)).toBe(false);
      expect(sm.isTerminal(TestResultStatus.AUTHORIZED)).toBe(false);
    });
  });

  // ── getBillItemStatus() ─────────────────────────────────────
  describe('getBillItemStatus()', () => {
    it('should map PENDING to "pending"', () => {
      expect(
        WorkflowStateMachine.getBillItemStatus(TestResultStatus.PENDING),
      ).toBe('pending');
    });

    it('should map COMPLETED to "result_entered"', () => {
      expect(
        WorkflowStateMachine.getBillItemStatus(TestResultStatus.COMPLETED),
      ).toBe('result_entered');
    });

    it('should map VERIFIED to "verified"', () => {
      expect(
        WorkflowStateMachine.getBillItemStatus(TestResultStatus.VERIFIED),
      ).toBe('verified');
    });

    it('should map AUTHORIZED to "authorized"', () => {
      expect(
        WorkflowStateMachine.getBillItemStatus(TestResultStatus.AUTHORIZED),
      ).toBe('authorized');
    });

    it('should map DISPATCHED to "dispatched"', () => {
      expect(
        WorkflowStateMachine.getBillItemStatus(TestResultStatus.DISPATCHED),
      ).toBe('dispatched');
    });
  });

  // ── getTrackingField() ──────────────────────────────────────
  describe('getTrackingField()', () => {
    it('should return performedBy + null timestamp for PENDING', () => {
      const tf = WorkflowStateMachine.getTrackingField(
        TestResultStatus.PENDING,
      );
      expect(tf.userField).toBe('performedBy');
      expect(tf.timestampField).toBeNull();
    });

    it('should return performedBy + null timestamp for COMPLETED', () => {
      const tf = WorkflowStateMachine.getTrackingField(
        TestResultStatus.COMPLETED,
      );
      expect(tf.userField).toBe('performedBy');
      expect(tf.timestampField).toBeNull();
    });

    it('should return verifiedBy + verifiedAt for VERIFIED', () => {
      const tf = WorkflowStateMachine.getTrackingField(
        TestResultStatus.VERIFIED,
      );
      expect(tf.userField).toBe('verifiedBy');
      expect(tf.timestampField).toBe('verifiedAt');
    });

    it('should return authorizedBy + authorizedAt for AUTHORIZED', () => {
      const tf = WorkflowStateMachine.getTrackingField(
        TestResultStatus.AUTHORIZED,
      );
      expect(tf.userField).toBe('authorizedBy');
      expect(tf.timestampField).toBe('authorizedAt');
    });

    it('should return dispatchedBy + dispatchedAt for DISPATCHED', () => {
      const tf = WorkflowStateMachine.getTrackingField(
        TestResultStatus.DISPATCHED,
      );
      expect(tf.userField).toBe('dispatchedBy');
      expect(tf.timestampField).toBe('dispatchedAt');
    });
  });

  // ── getRequiredPermission() ─────────────────────────────────
  describe('getRequiredPermission()', () => {
    it('should return null for PENDING', () => {
      expect(
        WorkflowStateMachine.getRequiredPermission(TestResultStatus.PENDING),
      ).toBeNull();
    });

    it('should return null for COMPLETED', () => {
      expect(
        WorkflowStateMachine.getRequiredPermission(TestResultStatus.COMPLETED),
      ).toBeNull();
    });

    it('should return "results:verify" for VERIFIED', () => {
      expect(
        WorkflowStateMachine.getRequiredPermission(TestResultStatus.VERIFIED),
      ).toBe('results:verify');
    });

    it('should return "results:authorize" for AUTHORIZED', () => {
      expect(
        WorkflowStateMachine.getRequiredPermission(TestResultStatus.AUTHORIZED),
      ).toBe('results:authorize');
    });

    it('should return "results:dispatch" for DISPATCHED', () => {
      expect(
        WorkflowStateMachine.getRequiredPermission(TestResultStatus.DISPATCHED),
      ).toBe('results:dispatch');
    });
  });

  // ── computeTrackingFields() ─────────────────────────────────
  describe('computeTrackingFields()', () => {
    it('should set performedBy for a new COMPLETED result', () => {
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.COMPLETED,
        'Lab Tech',
        null,
        null,
      );
      expect(fields).toHaveProperty('performedBy', 'Lab Tech');
      // No timestamp for completed
      expect(Object.keys(fields)).toEqual(['performedBy']);
    });

    it('should set verifiedBy + verifiedAt on first verification', () => {
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.VERIFIED,
        'Senior Tech',
        null, // existingUserValue = null (first time)
        null, // existingTimestampValue = null (first time)
      );
      expect(fields).toHaveProperty('verifiedBy', 'Senior Tech');
      expect(fields).toHaveProperty('verifiedAt');
      expect(fields.verifiedAt).toBeInstanceOf(Date);
    });

    it('should set verifiedBy but NOT re-set verifiedAt on re-verification', () => {
      const existingTimestamp = new Date('2024-01-01');
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.VERIFIED,
        'New Tech',
        'Senior Tech', // existingUserValue has a value
        existingTimestamp, // existingTimestampValue has a value
      );
      expect(fields).toHaveProperty('verifiedBy', 'New Tech');
      expect(fields).not.toHaveProperty('verifiedAt');
    });

    it('should set authorizedBy + authorizedAt on first authorization', () => {
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.AUTHORIZED,
        'Dr. Pathologist',
        null,
        null,
      );
      expect(fields).toHaveProperty('authorizedBy', 'Dr. Pathologist');
      expect(fields.authorizedAt).toBeInstanceOf(Date);
    });

    it('should NOT re-set authorizedAt on second authorization (re-save)', () => {
      const existingTimestamp = new Date('2024-06-01');
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.AUTHORIZED,
        'Dr. Second',
        'Dr. Pathologist',
        existingTimestamp,
      );
      expect(fields).toHaveProperty('authorizedBy', 'Dr. Second');
      expect(fields).not.toHaveProperty('authorizedAt');
    });

    it('should set dispatchedBy + dispatchedAt on first dispatch', () => {
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.DISPATCHED,
        'Receptionist',
        null,
        null,
      );
      expect(fields).toHaveProperty('dispatchedBy', 'Receptionist');
      expect(fields.dispatchedAt).toBeInstanceOf(Date);
    });

    it('should return empty object when no userName is provided', () => {
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.COMPLETED,
        undefined,
        null,
        null,
      );
      expect(Object.keys(fields)).toHaveLength(0);
    });

    it('should return only user field (no timestamp) for COMPLETED', () => {
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.COMPLETED,
        'Tech',
        null,
        null,
      );
      expect(fields).toHaveProperty('performedBy');
      expect(Object.keys(fields)).toEqual(['performedBy']);
    });

    it('should set verifiedAt when verifiedBy exists but timestamp is null (legacy data)', () => {
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.VERIFIED,
        'Dr. Smith',
        'Legacy Tech', // existing user value already set
        null, // but timestamp is null (legacy data)
      );
      expect(fields).toHaveProperty('verifiedBy', 'Dr. Smith');
      expect(fields).toHaveProperty('verifiedAt'); // should fill in the missing timestamp
    });

    it('should return empty object when no userName provided (even with existing values)', () => {
      const existingDate = new Date('2024-06-01');
      const fields = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.VERIFIED,
        undefined,
        'Dr. Smith',
        existingDate,
      );
      expect(Object.keys(fields)).toHaveLength(0);
    });
  });

  // ── describe() ──────────────────────────────────────────────
  describe('describe()', () => {
    it('should return a string describing all flows', () => {
      const desc = sm.describe();
      expect(typeof desc).toBe('string');
      expect(desc).toContain('pending → completed');
      expect(desc).toContain('completed → completed, verified');
      expect(desc).toContain('dispatched → dispatched');
      // 5 statuses in the default transitions map
      expect(desc.split('\n').length).toBe(5);
    });
  });

  // ── Full Flow Integration ───────────────────────────────────
  describe('full workflow integration', () => {
    it('should pass through the entire valid lifecycle', () => {
      // pending → completed
      expect(
        sm.isValidTransition(
          TestResultStatus.PENDING,
          TestResultStatus.COMPLETED,
        ),
      ).toBe(true);

      // completed → verified
      expect(
        sm.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.VERIFIED,
        ),
      ).toBe(true);
      expect(() =>
        sm.validateTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.VERIFIED,
        ),
      ).not.toThrow();

      // verified → authorized
      expect(
        sm.isValidTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(true);

      // authorized → dispatched
      expect(
        sm.isValidTransition(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(true);

      // dispatched can be reopened (not terminal)
      expect(sm.isTerminal(TestResultStatus.DISPATCHED)).toBe(false);
    });

    it('should compute tracking fields correctly through the full lifecycle', () => {
      // Step 1: New result - completed
      const step1 = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.COMPLETED,
        'Lab Tech',
        null,
        null,
      );
      expect(step1).toHaveProperty('performedBy', 'Lab Tech');
      expect(Object.keys(step1)).toEqual(['performedBy']);

      // Step 2: First verify
      const step2 = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.VERIFIED,
        'Senior Tech',
        null,
        null,
      );
      expect(step2).toHaveProperty('verifiedBy', 'Senior Tech');
      expect(step2.verifiedAt).toBeInstanceOf(Date);

      // Step 3: First authorize
      const step3 = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.AUTHORIZED,
        'Dr. Pathologist',
        null,
        null,
      );
      expect(step3).toHaveProperty('authorizedBy', 'Dr. Pathologist');
      expect(step3.authorizedAt).toBeInstanceOf(Date);

      // Step 4: First dispatch
      const step4 = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.DISPATCHED,
        'Admin',
        null,
        null,
      );
      expect(step4).toHaveProperty('dispatchedBy', 'Admin');
      expect(step4.dispatchedAt).toBeInstanceOf(Date);
    });
  });
});
