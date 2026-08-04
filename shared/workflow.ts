// ═══════════════════════════════════════════════════════════════════
// shared/workflow.ts — Single source of truth for the default lab
// result workflow transitions.
//
// Used by:
//   • frontend/src/pages — client-side transition guards (Verify /
//     Authorize / Save batch eligibility)
//   • backend specs — parity checks against WorkflowStateMachine so the
//     frontend mirror can never drift from the real state machine
// ═══════════════════════════════════════════════════════════════════

/** Canonical forward transitions for the default 4-step workflow. */
export const WORKFLOW_TRANSITIONS: Record<string, string[]> = {
  pending: ['completed'],
  completed: ['verified'],
  verified: ['authorized'],
  authorized: ['dispatched'],
  dispatched: ['completed'], // reopen for editing
};

/**
 * Normalizes bill-item statuses to their test-result equivalents.
 * - 'result_entered' (bill_items) == 'completed' (test_result)
 * - 'collected' (bill_items)   == 'pending'   (test_result)
 */
export function normalizeStatus(status: string | undefined | null): string {
  const s = (status || '').trim().toLowerCase();
  if (s === 'result_entered') return 'completed';
  if (s === 'collected') return 'pending';
  return s;
}

/**
 * Whether a result can move from one status to another.
 *
 * Mirrors the backend `WorkflowStateMachine` (default 4-step):
 *   pending ─> completed ─> verified ─> authorized ─> dispatched
 *   dispatched ─> completed (reopen for editing)
 *
 * Same-status = in-place save of values (backend allows self-loops),
 * except PENDING where a no-op save is meaningless.
 */
export function canTransitionTo(fromStatus: string | undefined, toStatus: string): boolean {
  const from = normalizeStatus(fromStatus);
  const to = toStatus.trim().toLowerCase();
  if (from === to) return from !== 'pending';
  return (WORKFLOW_TRANSITIONS[from] || []).includes(to);
}
