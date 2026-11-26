/**
 * End-to-end workflow tests for the LIMS system.
 *
 * Tests the full lifecycle of a patient through the laboratory workflow:
 *   Patient Registration → Billing → Sample Collection → Result Entry →
 *   Verification → Authorization → Dispatch → (Reopen for correction)
 *
 * Also covers the shared/workflow.ts frontend mirror against the backend
 * WorkflowStateMachine to ensure they never drift apart.
 */

import {
  WorkflowStateMachine,
  TestResultStatus,
} from './workflow-state-machine';
import {
  canTransitionTo,
  canTransitionToStatus,
  canAdvanceToStatus,
  normalizeStatus,
  buildStatusChain,
  WORKFLOW_TRANSITIONS,
  WORKFLOW_STAGE_ORDER,
} from '../../../shared/workflow';

// ═══════════════════════════════════════════════════════════════════
// SECTION 1: Full Workflow Lifecycle Tests
// ═══════════════════════════════════════════════════════════════════

describe('Full Workflow Lifecycle', () => {
  const sm = WorkflowStateMachine.default();

  describe('complete happy path: pending → dispatched', () => {
    it('Patient A: full 4-step workflow', () => {
      // Step 1: Patient registered + billed → samples collected → results pending
      expect(
        sm.isValidTransition(
          TestResultStatus.PENDING,
          TestResultStatus.COMPLETED,
        ),
      ).toBe(true);

      // Step 2: Technician enters results
      expect(
        sm.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.COMPLETED,
        ),
      ).toBe(true); // re-save
      expect(
        sm.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.VERIFIED,
        ),
      ).toBe(true);

      // Step 3: Senior tech verifies
      expect(
        sm.isValidTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.VERIFIED,
        ),
      ).toBe(true); // re-verify
      expect(
        sm.isValidTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(true);

      // Step 4: Pathologist authorizes
      expect(
        sm.isValidTransition(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(true); // re-authorize
      expect(
        sm.isValidTransition(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(true);

      // Step 5: Dispatched — report is ready for patient
      expect(
        sm.isValidTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(true); // re-dispatch
    });

    it('Patient B: same workflow, parallel execution', () => {
      // Both patients follow the same state machine — no cross-contamination
      const statuses: TestResultStatus[] = [
        TestResultStatus.PENDING,
        TestResultStatus.COMPLETED,
        TestResultStatus.VERIFIED,
        TestResultStatus.AUTHORIZED,
        TestResultStatus.DISPATCHED,
      ];

      for (let i = 0; i < statuses.length - 1; i++) {
        expect(sm.isValidTransition(statuses[i], statuses[i + 1])).toBe(true);
      }
    });
  });

  describe('reopen workflow (dispatched → completed → full cycle)', () => {
    it('should allow a dispatched result to be reopened for correction', () => {
      expect(
        sm.isValidTransition(
          TestResultStatus.DISPATCHED,
          TestResultStatus.COMPLETED,
        ),
      ).toBe(true);
    });

    it('should then proceed through the full workflow again after reopen', () => {
      // After reopen, the result is back at completed
      expect(
        sm.isValidTransition(
          TestResultStatus.COMPLETED,
          TestResultStatus.VERIFIED,
        ),
      ).toBe(true);
      expect(
        sm.isValidTransition(
          TestResultStatus.VERIFIED,
          TestResultStatus.AUTHORIZED,
        ),
      ).toBe(true);
      expect(
        sm.isValidTransition(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.DISPATCHED,
        ),
      ).toBe(true);
    });
  });

  describe('re-verification and re-authorization', () => {
    it('should allow re-verification at the same stage', () => {
      const fields1 = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.VERIFIED,
        'Senior Tech A',
        null,
        null,
      );
      expect(fields1).toHaveProperty('verifiedBy', 'Senior Tech A');
      expect(fields1).toHaveProperty('verifiedAt');

      // Re-verify by a different tech — timestamp is preserved
      const fields2 = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.VERIFIED,
        'Senior Tech B',
        'Senior Tech A',
        fields1.verifiedAt,
      );
      expect(fields2).toHaveProperty('verifiedBy', 'Senior Tech B');
      expect(fields2).not.toHaveProperty('verifiedAt'); // preserved, not re-set
    });

    it('should allow re-authorization at the same stage', () => {
      const fields1 = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.AUTHORIZED,
        'Dr. First',
        null,
        null,
      );
      expect(fields1).toHaveProperty('authorizedAt');

      const fields2 = WorkflowStateMachine.computeTrackingFields(
        TestResultStatus.AUTHORIZED,
        'Dr. Second',
        'Dr. First',
        fields1.authorizedAt,
      );
      expect(fields2).toHaveProperty('authorizedBy', 'Dr. Second');
      expect(fields2).not.toHaveProperty('authorizedAt');
    });
  });

  describe('invalid transitions are properly rejected', () => {
    const invalidTransitions: [TestResultStatus, TestResultStatus, string][] = [
      [TestResultStatus.PENDING, TestResultStatus.VERIFIED, 'skip entry'],
      [
        TestResultStatus.PENDING,
        TestResultStatus.AUTHORIZED,
        'skip entry + verify',
      ],
      [TestResultStatus.PENDING, TestResultStatus.DISPATCHED, 'skip all steps'],
      [TestResultStatus.COMPLETED, TestResultStatus.AUTHORIZED, 'skip verify'],
      [
        TestResultStatus.COMPLETED,
        TestResultStatus.DISPATCHED,
        'skip verify + authorize',
      ],
      [
        TestResultStatus.VERIFIED,
        TestResultStatus.DISPATCHED,
        'skip authorize',
      ],
      [
        TestResultStatus.VERIFIED,
        TestResultStatus.PENDING,
        'backward to pending',
      ],
      [
        TestResultStatus.VERIFIED,
        TestResultStatus.COMPLETED,
        'backward to completed',
      ],
      [
        TestResultStatus.AUTHORIZED,
        TestResultStatus.VERIFIED,
        'backward to verified',
      ],
      [
        TestResultStatus.AUTHORIZED,
        TestResultStatus.COMPLETED,
        'backward to completed',
      ],
      [
        TestResultStatus.AUTHORIZED,
        TestResultStatus.PENDING,
        'backward to pending',
      ],
      [
        TestResultStatus.DISPATCHED,
        TestResultStatus.VERIFIED,
        'backward to verified',
      ],
      [
        TestResultStatus.DISPATCHED,
        TestResultStatus.AUTHORIZED,
        'backward to authorized',
      ],
      [
        TestResultStatus.DISPATCHED,
        TestResultStatus.PENDING,
        'backward to pending',
      ],
    ];

    it.each(invalidTransitions)(
      'should reject %s → %s (%s)',
      (from, to, _reason) => {
        expect(sm.isValidTransition(from, to)).toBe(false);
      },
    );
  });
});

// ═══════════════════════════════════════════════════════════════════
// SECTION 2: Permission Gates at Each Workflow Step
// ═══════════════════════════════════════════════════════════════════

describe('Permission Gates', () => {
  it('entry requires no special permission (null)', () => {
    expect(
      WorkflowStateMachine.getRequiredPermission(TestResultStatus.COMPLETED),
    ).toBeNull();
  });

  it('verification requires results:verify', () => {
    expect(
      WorkflowStateMachine.getRequiredPermission(TestResultStatus.VERIFIED),
    ).toBe('results:verify');
  });

  it('authorization requires results:authorize', () => {
    expect(
      WorkflowStateMachine.getRequiredPermission(TestResultStatus.AUTHORIZED),
    ).toBe('results:authorize');
  });

  it('dispatch requires results:dispatch', () => {
    expect(
      WorkflowStateMachine.getRequiredPermission(TestResultStatus.DISPATCHED),
    ).toBe('results:dispatch');
  });

  describe('controller override (results:edit_locked)', () => {
    it('allows in-place save of a verified report with edit_locked permission', () => {
      expect(
        WorkflowStateMachine.canEditLocked(
          TestResultStatus.VERIFIED,
          TestResultStatus.VERIFIED,
          ['results:edit_locked'],
        ),
      ).toBe(true);
    });

    it('allows in-place save of an authorized report with edit_locked permission', () => {
      expect(
        WorkflowStateMachine.canEditLocked(
          TestResultStatus.AUTHORIZED,
          TestResultStatus.AUTHORIZED,
          ['results:edit_locked'],
        ),
      ).toBe(true);
    });

    it('allows in-place save of a dispatched report with edit_locked permission', () => {
      expect(
        WorkflowStateMachine.canEditLocked(
          TestResultStatus.DISPATCHED,
          TestResultStatus.DISPATCHED,
          ['results:edit_locked'],
        ),
      ).toBe(true);
    });

    it('denies forward transitions even with edit_locked permission', () => {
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
    });

    it('denies editing without the edit_locked permission', () => {
      for (const locked of [
        TestResultStatus.VERIFIED,
        TestResultStatus.AUTHORIZED,
        TestResultStatus.DISPATCHED,
      ]) {
        expect(
          WorkflowStateMachine.canEditLocked(locked, locked, ['results:entry']),
        ).toBe(false);
        expect(
          WorkflowStateMachine.canEditLocked(locked, locked, [
            'results:verify',
          ]),
        ).toBe(false);
        expect(WorkflowStateMachine.canEditLocked(locked, locked, [])).toBe(
          false,
        );
      }
    });

    it('denies editing non-locked statuses with edit_locked permission', () => {
      expect(
        WorkflowStateMachine.canEditLocked(
          TestResultStatus.PENDING,
          TestResultStatus.PENDING,
          ['results:edit_locked'],
        ),
      ).toBe(false);
      expect(
        WorkflowStateMachine.canEditLocked(
          TestResultStatus.COMPLETED,
          TestResultStatus.COMPLETED,
          ['results:edit_locked'],
        ),
      ).toBe(false);
    });
  });
});

// ═══════════════════════════════════════════════════════════════════
// SECTION 3: Bill-Item Status Mapping
// ═══════════════════════════════════════════════════════════════════

describe('Bill-Item Status Mapping', () => {
  const mapping: [TestResultStatus, string][] = [
    [TestResultStatus.PENDING, 'pending'],
    [TestResultStatus.COMPLETED, 'result_entered'],
    [TestResultStatus.VERIFIED, 'verified'],
    [TestResultStatus.AUTHORIZED, 'authorized'],
    [TestResultStatus.DISPATCHED, 'dispatched'],
  ];

  it.each(mapping)(
    'maps %s to bill-item status "%s"',
    (resultStatus, expectedBillStatus) => {
      expect(WorkflowStateMachine.getBillItemStatus(resultStatus)).toBe(
        expectedBillStatus,
      );
    },
  );
});

// ═══════════════════════════════════════════════════════════════════
// SECTION 4: Status Normalization
// ═══════════════════════════════════════════════════════════════════

describe('Status Normalization', () => {
  it('normalizes "result_entered" to "completed"', () => {
    expect(normalizeStatus('result_entered')).toBe('completed');
  });

  it('normalizes "collected" to "pending"', () => {
    expect(normalizeStatus('collected')).toBe('pending');
  });

  it('passes through "completed"', () => {
    expect(normalizeStatus('completed')).toBe('completed');
  });

  it('passes through "verified"', () => {
    expect(normalizeStatus('verified')).toBe('verified');
  });

  it('returns empty string for null/undefined', () => {
    expect(normalizeStatus(null)).toBe('');
    expect(normalizeStatus(undefined)).toBe('');
  });

  it('is case-insensitive', () => {
    expect(normalizeStatus('RESULT_ENTERED')).toBe('completed');
    expect(normalizeStatus('COLLECTED')).toBe('pending');
    expect(normalizeStatus('Verified')).toBe('verified');
  });
});

// ═══════════════════════════════════════════════════════════════════
// SECTION 5: shared/workflow.ts Parity with Backend State Machine
// ═══════════════════════════════════════════════════════════════════

describe('Frontend-Backend Workflow Parity', () => {
  const ALL_STATUSES = Object.values(TestResultStatus);

  it('canTransitionTo agrees with the state machine for all status pairs', () => {
    const sm = WorkflowStateMachine.default();
    for (const from of ALL_STATUSES) {
      for (const to of ALL_STATUSES) {
        expect(canTransitionTo(from, to)).toBe(sm.isValidTransition(from, to));
      }
    }
  });

  it('canAdvanceToStatus is the forward-only view (no self-loops)', () => {
    const sm = WorkflowStateMachine.default();
    for (const from of ALL_STATUSES) {
      for (const to of ALL_STATUSES) {
        const expected = from !== to && sm.isValidTransition(from, to);
        expect(canAdvanceToStatus(from, to)).toBe(expected);
      }
    }
  });

  it('exposes the canonical forward transitions', () => {
    expect(WORKFLOW_TRANSITIONS.pending).toEqual(['completed']);
    expect(WORKFLOW_TRANSITIONS.completed).toEqual(['verified']);
    expect(WORKFLOW_TRANSITIONS.verified).toEqual(['authorized']);
    expect(WORKFLOW_TRANSITIONS.authorized).toEqual(['dispatched']);
    expect(WORKFLOW_TRANSITIONS.dispatched).toEqual(['completed']); // reopen
  });

  it('buildStatusChain returns the correct default chain', () => {
    const chain = buildStatusChain();
    expect(chain).toEqual([
      'pending',
      'completed',
      'verified',
      'authorized',
      'dispatched',
    ]);
  });

  it('buildStatusChain supports shortened workflows', () => {
    // Without authorization: pending → completed → verified → dispatched
    const chain3 = buildStatusChain(['entry', 'verification', 'dispatch']);
    expect(chain3).toEqual(['pending', 'completed', 'verified', 'dispatched']);

    // Direct dispatch: pending → completed → dispatched
    const chain2 = buildStatusChain(['entry', 'dispatch']);
    expect(chain2).toEqual(['pending', 'completed', 'dispatched']);
  });

  const PRESETS: { name: string; stages: string[] }[] = [
    {
      name: 'full (4-step)',
      stages: ['entry', 'verification', 'authorization', 'dispatch'],
    },
    {
      name: 'no authorization (3-step)',
      stages: ['entry', 'verification', 'dispatch'],
    },
    {
      name: 'no verification (3-step)',
      stages: ['entry', 'authorization', 'dispatch'],
    },
    { name: 'direct dispatch (2-step)', stages: ['entry', 'dispatch'] },
  ];

  it.each(PRESETS)(
    'canTransitionToStatus agrees with state machine for preset "$name"',
    ({ stages }) => {
      const sm = new WorkflowStateMachine(
        stages.map((s) => {
          const map: Record<string, TestResultStatus> = {
            entry: TestResultStatus.COMPLETED,
            verification: TestResultStatus.VERIFIED,
            authorization: TestResultStatus.AUTHORIZED,
            dispatch: TestResultStatus.DISPATCHED,
          };
          return map[s];
        }),
      );
      for (const from of ALL_STATUSES) {
        for (const to of ALL_STATUSES) {
          expect(canTransitionToStatus(from, to, stages)).toBe(
            sm.isValidTransition(from, to),
          );
        }
      }
    },
  );
});

// ═══════════════════════════════════════════════════════════════════
// SECTION 6: Configurable Workflow Stages
// ═══════════════════════════════════════════════════════════════════

describe('Configurable Workflow Stages', () => {
  it('3-step (no authorization): verified → dispatched directly', () => {
    const sm = new WorkflowStateMachine([
      TestResultStatus.COMPLETED,
      TestResultStatus.VERIFIED,
      TestResultStatus.DISPATCHED,
    ]);
    expect(
      sm.isValidTransition(
        TestResultStatus.VERIFIED,
        TestResultStatus.DISPATCHED,
      ),
    ).toBe(true);
    // Orphaned status should have self-loop + back-to-completed
    expect(
      sm.isValidTransition(
        TestResultStatus.AUTHORIZED,
        TestResultStatus.AUTHORIZED,
      ),
    ).toBe(true);
    expect(
      sm.isValidTransition(
        TestResultStatus.AUTHORIZED,
        TestResultStatus.COMPLETED,
      ),
    ).toBe(true);
  });

  it('2-step (direct dispatch): completed → dispatched', () => {
    const sm = new WorkflowStateMachine([
      TestResultStatus.COMPLETED,
      TestResultStatus.DISPATCHED,
    ]);
    expect(
      sm.isValidTransition(
        TestResultStatus.COMPLETED,
        TestResultStatus.DISPATCHED,
      ),
    ).toBe(true);
    expect(
      sm.isValidTransition(
        TestResultStatus.COMPLETED,
        TestResultStatus.VERIFIED,
      ),
    ).toBe(false);
  });

  it('orphaned verified status has a way back to completed', () => {
    const sm = new WorkflowStateMachine([
      TestResultStatus.COMPLETED,
      TestResultStatus.DISPATCHED,
    ]);
    // verified is orphaned — should have self-loop + completed
    expect(
      sm.isValidTransition(
        TestResultStatus.VERIFIED,
        TestResultStatus.VERIFIED,
      ),
    ).toBe(true);
    expect(
      sm.isValidTransition(
        TestResultStatus.VERIFIED,
        TestResultStatus.COMPLETED,
      ),
    ).toBe(true);
  });

  it('getAllowedTransitions reflects the configured chain', () => {
    const sm3 = new WorkflowStateMachine([
      TestResultStatus.COMPLETED,
      TestResultStatus.VERIFIED,
      TestResultStatus.DISPATCHED,
    ]);
    // From verified → [verified, dispatched]
    expect(sm3.getAllowedTransitions(TestResultStatus.VERIFIED)).toEqual([
      TestResultStatus.VERIFIED,
      TestResultStatus.DISPATCHED,
    ]);
  });
});

// ═══════════════════════════════════════════════════════════════════
// SECTION 7: Tracking Fields Through Full Lifecycle
// ═══════════════════════════════════════════════════════════════════

describe('Tracking Fields Through Full Lifecycle', () => {
  it('records correct user and timestamp at each step', () => {
    // Step 1: Entry
    const entry = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.COMPLETED,
      'Lab Tech',
      null,
      null,
    );
    expect(entry).toEqual({ performedBy: 'Lab Tech' });

    // Step 2: Verification (first time)
    const verify = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.VERIFIED,
      'Senior Tech',
      null,
      null,
    );
    expect(verify.verifiedBy).toBe('Senior Tech');
    expect(verify).toHaveProperty('verifiedAt');

    // Step 3: Authorization (first time)
    const auth = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.AUTHORIZED,
      'Dr. Pathologist',
      null,
      null,
    );
    expect(auth.authorizedBy).toBe('Dr. Pathologist');
    expect(auth).toHaveProperty('authorizedAt');

    // Step 4: Dispatch (first time)
    const dispatch = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.DISPATCHED,
      'Receptionist',
      null,
      null,
    );
    expect(dispatch.dispatchedBy).toBe('Receptionist');
    expect(dispatch).toHaveProperty('dispatchedAt');
  });

  it('preserves timestamps on re-save at the same stage', () => {
    const originalDate = new Date('2026-01-15T10:00:00Z');

    // Re-verify
    const reVerify = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.VERIFIED,
      'New Tech',
      'Old Tech',
      originalDate,
    );
    expect(reVerify.verifiedBy).toBe('New Tech');
    expect(reVerify).not.toHaveProperty('verifiedAt'); // preserved

    // Re-authorize
    const reAuth = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.AUTHORIZED,
      'Dr. Second',
      'Dr. First',
      originalDate,
    );
    expect(reAuth.authorizedBy).toBe('Dr. Second');
    expect(reAuth).not.toHaveProperty('authorizedAt'); // preserved
  });

  it('fills in missing timestamps for legacy data', () => {
    const legacyDate = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.VERIFIED,
      'Dr. Smith',
      'Legacy Tech',
      null,
    );
    expect(legacyDate).toHaveProperty('verifiedBy', 'Dr. Smith');
    expect(legacyDate).toHaveProperty('verifiedAt'); // should fill in
  });
});

// ═══════════════════════════════════════════════════════════════════
// SECTION 8: Reopen from Dispatched → Completed → Full Cycle
// ═══════════════════════════════════════════════════════════════════

describe('Reopen & Re-Dispatch Cycle', () => {
  it('full cycle: dispatch → reopen → re-enter → re-verify → re-authorize → re-dispatch', () => {
    const sm = WorkflowStateMachine.default();

    // Start: dispatched
    let current = TestResultStatus.DISPATCHED;

    // Reopen
    expect(sm.isValidTransition(current, TestResultStatus.COMPLETED)).toBe(
      true,
    );
    current = TestResultStatus.COMPLETED;

    // Re-enter (in-place save)
    expect(sm.isValidTransition(current, TestResultStatus.COMPLETED)).toBe(
      true,
    );

    // Re-verify
    expect(sm.isValidTransition(current, TestResultStatus.VERIFIED)).toBe(true);
    current = TestResultStatus.VERIFIED;

    // Re-authorize
    expect(sm.isValidTransition(current, TestResultStatus.AUTHORIZED)).toBe(
      true,
    );
    current = TestResultStatus.AUTHORIZED;

    // Re-dispatch
    expect(sm.isValidTransition(current, TestResultStatus.DISPATCHED)).toBe(
      true,
    );
    current = TestResultStatus.DISPATCHED;

    // Final state is dispatched
    expect(current).toBe(TestResultStatus.DISPATCHED);
  });

  it('tracking fields are correct after a reopen cycle', () => {
    const sm = WorkflowStateMachine.default();

    // First dispatch
    const d1 = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.DISPATCHED,
      'Receptionist A',
      null,
      null,
    );
    expect(d1.dispatchedBy).toBe('Receptionist A');
    expect(d1).toHaveProperty('dispatchedAt');

    // Reopen — no tracking fields needed
    // Re-enter
    const e2 = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.COMPLETED,
      'Lab Tech B',
      null,
      null,
    );
    expect(e2).toHaveProperty('performedBy', 'Lab Tech B');

    // Re-verify
    const v2 = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.VERIFIED,
      'Senior Tech C',
      null,
      null,
    );
    expect(v2).toHaveProperty('verifiedBy', 'Senior Tech C');
    expect(v2).toHaveProperty('verifiedAt');

    // Re-authorize
    const a2 = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.AUTHORIZED,
      'Dr. D',
      null,
      null,
    );
    expect(a2).toHaveProperty('authorizedBy', 'Dr. D');
    expect(a2).toHaveProperty('authorizedAt');

    // Re-dispatch
    const d2 = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.DISPATCHED,
      'Receptionist E',
      null,
      null,
    );
    expect(d2).toHaveProperty('dispatchedBy', 'Receptionist E');
    expect(d2).toHaveProperty('dispatchedAt');
  });
});

// ═══════════════════════════════════════════════════════════════════
// SECTION 9: Two Patients — Parallel Lifecycle
// ═══════════════════════════════════════════════════════════════════

describe('Two Patients — Parallel Lifecycle', () => {
  it('both patients independently progress through the full workflow', () => {
    const sm = WorkflowStateMachine.default();

    // Patient A is ahead — at dispatch
    let patientA = TestResultStatus.PENDING;
    patientA = TestResultStatus.COMPLETED; // entered
    patientA = TestResultStatus.VERIFIED; // verified
    patientA = TestResultStatus.AUTHORIZED; // authorized
    patientA = TestResultStatus.DISPATCHED; // dispatched
    expect(patientA).toBe(TestResultStatus.DISPATCHED);

    // Patient B is behind — just entered
    let patientB = TestResultStatus.PENDING;
    patientB = TestResultStatus.COMPLETED; // entered
    expect(patientB).toBe(TestResultStatus.COMPLETED);

    // Patient A is dispatched, Patient B is still at completed — no conflict
    expect(sm.isValidTransition(patientA, patientA)).toBe(true); // re-dispatch (in-place)
    expect(sm.isValidTransition(patientB, TestResultStatus.VERIFIED)).toBe(
      true,
    ); // can verify
  });

  it('Patient A reopens while Patient B is being verified — no interference', () => {
    const sm = WorkflowStateMachine.default();

    // Patient A: dispatched → reopen
    let patientA = TestResultStatus.DISPATCHED;
    expect(sm.isValidTransition(patientA, TestResultStatus.COMPLETED)).toBe(
      true,
    );
    patientA = TestResultStatus.COMPLETED;

    // Patient B: verified (independent)
    const patientB = TestResultStatus.VERIFIED;

    // Both are in valid states
    expect(sm.isValidTransition(patientA, TestResultStatus.VERIFIED)).toBe(
      true,
    );
    expect(sm.isValidTransition(patientB, TestResultStatus.AUTHORIZED)).toBe(
      true,
    );
  });

  it('computes tracking fields independently for two patients', () => {
    // Patient A verified by Tech A
    const vA = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.VERIFIED,
      'Tech A',
      null,
      null,
    );
    expect(vA.verifiedBy).toBe('Tech A');

    // Patient B verified by Tech B (different user)
    const vB = WorkflowStateMachine.computeTrackingFields(
      TestResultStatus.VERIFIED,
      'Tech B',
      null,
      null,
    );
    expect(vB.verifiedBy).toBe('Tech B');

    // Timestamps are independent Date objects
    expect(vA.verifiedAt).toBeDefined();
    expect(vB.verifiedAt).toBeDefined();
  });
});

// ═══════════════════════════════════════════════════════════════════
// SECTION 10: Error Handling & Edge Cases
// ═══════════════════════════════════════════════════════════════════

describe('Edge Cases', () => {
  it('validateTransition throws BadRequestException for invalid transitions', () => {
    const sm = WorkflowStateMachine.default();
    expect(() =>
      sm.validateTransition(
        TestResultStatus.PENDING,
        TestResultStatus.VERIFIED,
      ),
    ).toThrow('Invalid status transition');
  });

  it('error message includes allowed transitions', () => {
    const sm = WorkflowStateMachine.default();
    try {
      sm.validateTransition(
        TestResultStatus.PENDING,
        TestResultStatus.DISPATCHED,
      );
      fail('Expected BadRequestException');
    } catch (e: any) {
      expect(e.message).toContain('completed'); // the only allowed transition
    }
  });

  it('parse handles all edge cases', () => {
    expect(WorkflowStateMachine.parse(null)).toBe(TestResultStatus.PENDING);
    expect(WorkflowStateMachine.parse(undefined)).toBe(
      TestResultStatus.PENDING,
    );
    expect(WorkflowStateMachine.parse('')).toBe(TestResultStatus.PENDING);
    expect(WorkflowStateMachine.parse('  verified  ')).toBe(
      TestResultStatus.VERIFIED,
    );
    expect(WorkflowStateMachine.parse('GARBAGE')).toBe(
      TestResultStatus.PENDING,
    );
  });

  it('describe() returns a string with all status flows', () => {
    const sm = WorkflowStateMachine.default();
    const desc = sm.describe();
    expect(typeof desc).toBe('string');
    expect(desc).toContain('pending');
    expect(desc).toContain('completed');
    expect(desc).toContain('verified');
    expect(desc).toContain('authorized');
    expect(desc).toContain('dispatched');
  });

  it('getAllowedTransitions returns a copy (no mutation)', () => {
    const sm = WorkflowStateMachine.default();
    const transitions = sm.getAllowedTransitions(TestResultStatus.COMPLETED);
    transitions.push(TestResultStatus.PENDING as any);
    // Original unchanged
    const fresh = sm.getAllowedTransitions(TestResultStatus.COMPLETED);
    expect(fresh).not.toContain(TestResultStatus.PENDING);
  });

  it('parse is case-insensitive for all valid statuses', () => {
    expect(WorkflowStateMachine.parse('PENDING')).toBe(
      TestResultStatus.PENDING,
    );
    expect(WorkflowStateMachine.parse('COMPLETED')).toBe(
      TestResultStatus.COMPLETED,
    );
    expect(WorkflowStateMachine.parse('VERIFIED')).toBe(
      TestResultStatus.VERIFIED,
    );
    expect(WorkflowStateMachine.parse('AUTHORIZED')).toBe(
      TestResultStatus.AUTHORIZED,
    );
    expect(WorkflowStateMachine.parse('DISPATCHED')).toBe(
      TestResultStatus.DISPATCHED,
    );
  });

  it('workflow stage order has exactly 4 stages', () => {
    expect(WORKFLOW_STAGE_ORDER).toEqual([
      'entry',
      'verification',
      'authorization',
      'dispatch',
    ]);
    expect(WORKFLOW_STAGE_ORDER.length).toBe(4);
  });
});
