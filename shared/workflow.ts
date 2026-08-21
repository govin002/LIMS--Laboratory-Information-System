// ═══════════════════════════════════════════════════════════════════
// shared/workflow.ts — Single source of truth for the lab result
// workflow transitions.
//
// Used by:
//   • frontend/src/pages — client-side transition guards (Verify /
//     Authorize / Save batch eligibility) and the dynamic status chain
//     derived from the configured workflow stages (Settings → Lab Workflow)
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

// ─── Dynamic chain (driven by the configured workflow stages) ─────

/** Maps workflow-config stage keys to their result status. */
export const STAGE_TO_STATUS: Record<string, string> = {
  entry: 'completed',
  verification: 'verified',
  authorization: 'authorized',
  dispatch: 'dispatched',
};

/** Ordered workflow stage keys in the default full workflow. */
export const WORKFLOW_STAGE_ORDER = ['entry', 'verification', 'authorization', 'dispatch'];

/**
 * Builds the effective result-status chain from the active workflow stages,
 * mirroring the backend WorkflowStateMachine.buildTransitions — skipped
 * stages (e.g. no authorization) produce a shorter chain. Defaults to the
 * full 4-step workflow when no stages are provided.
 */
export function buildStatusChain(activeStages?: string[]): string[] {
  const stages = activeStages && activeStages.length > 0 ? activeStages : WORKFLOW_STAGE_ORDER;
  const chain = ['pending'];
  for (const k of stages) {
    const s = STAGE_TO_STATUS[k];
    if (s && s !== 'dispatched' && !chain.includes(s)) chain.push(s);
  }
  if (!chain.includes('dispatched')) chain.push('dispatched');
  return chain;
}

/**
 * Whether a result can move to the target status under the given active
 * workflow stages (self-loop saves allowed, except PENDING). Mirrors the
 * backend state machine, including reopening a dispatched report back to
 * 'completed' and giving orphaned statuses (stages removed from config) a
 * way back to 'completed'. Defaults to the full 4-step workflow.
 */
export function canTransitionToStatus(from: string | undefined, to: string, activeStages?: string[]): boolean {
  const chain = buildStatusChain(activeStages);
  const f = normalizeStatus(from);
  const t = to.trim().toLowerCase();
  if (f === t) return f !== 'pending';
  if (f === 'dispatched' && t === 'completed') return true; // reopen path
  const fi = chain.indexOf(f);
  const ti = chain.indexOf(t);
  if (fi === -1) return t === 'completed'; // orphaned stage → back to entry
  return ti === fi + 1;
}

/**
 * Whether the NEXT step after the current status is the target (forward
 * transitions only — no self-loop re-saves). Used to decide which workflow
 * button (Verify / Authorize / Dispatch) to show on the results page.
 */
export function canAdvanceToStatus(from: string | undefined, to: string, activeStages?: string[]): boolean {
  const f = normalizeStatus(from);
  const t = to.trim().toLowerCase();
  return f !== t && canTransitionToStatus(from, to, activeStages);
}
