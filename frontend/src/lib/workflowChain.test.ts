import { describe, it, expect } from 'vitest';
import {
  buildStatusChain,
  canTransitionToStatus,
  canAdvanceToStatus,
  canTransitionTo,
  WORKFLOW_STAGE_ORDER,
} from '../../../shared/workflow';

// Same stage lists as the presets in Settings → Lab Workflow.
const FULL = WORKFLOW_STAGE_ORDER; // entry, verification, authorization, dispatch
const NO_VERIFICATION = ['entry', 'authorization', 'dispatch'];
const NO_AUTHORIZATION = ['entry', 'verification', 'dispatch'];
const DIRECT = ['entry', 'dispatch'];

describe('buildStatusChain', () => {
  it('defaults to the full 4-step chain when no stages are given', () => {
    expect(buildStatusChain()).toEqual(['pending', 'completed', 'verified', 'authorized', 'dispatched']);
    expect(buildStatusChain([])).toEqual(['pending', 'completed', 'verified', 'authorized', 'dispatched']);
  });

  it('builds the full chain for the full workflow', () => {
    expect(buildStatusChain(FULL)).toEqual(['pending', 'completed', 'verified', 'authorized', 'dispatched']);
  });

  it('skips verification when it is disabled (without-verification preset)', () => {
    expect(buildStatusChain(NO_VERIFICATION)).toEqual(['pending', 'completed', 'authorized', 'dispatched']);
  });

  it('skips authorization when it is disabled (without-authorization preset)', () => {
    expect(buildStatusChain(NO_AUTHORIZATION)).toEqual(['pending', 'completed', 'verified', 'dispatched']);
  });

  it('builds the shortest chain for direct dispatch', () => {
    expect(buildStatusChain(DIRECT)).toEqual(['pending', 'completed', 'dispatched']);
  });

  it('always keeps dispatched as the terminal stage and ignores unknown stages', () => {
    expect(buildStatusChain(['entry', 'bogus-stage'])).toEqual(['pending', 'completed', 'dispatched']);
  });
});

describe('canTransitionToStatus — full workflow', () => {
  it('matches the static canTransitionTo for every real status pair', () => {
    const statuses = ['pending', 'collected', 'completed', 'result_entered', 'verified', 'authorized', 'dispatched'];
    for (const from of statuses) {
      for (const to of statuses) {
        expect(canTransitionToStatus(from, to)).toBe(canTransitionTo(from, to));
      }
    }
  });

  it('allows each forward step (including normalized bill-item statuses)', () => {
    expect(canTransitionToStatus('pending', 'completed')).toBe(true);
    expect(canTransitionToStatus('collected', 'completed')).toBe(true); // collected == pending
    expect(canTransitionToStatus('completed', 'verified')).toBe(true);
    expect(canTransitionToStatus('result_entered', 'verified')).toBe(true); // result_entered == completed
    expect(canTransitionToStatus('verified', 'authorized')).toBe(true);
    expect(canTransitionToStatus('authorized', 'dispatched')).toBe(true);
  });

  it('allows in-place saves but not from pending', () => {
    expect(canTransitionToStatus('completed', 'completed')).toBe(true);
    expect(canTransitionToStatus('verified', 'verified')).toBe(true);
    expect(canTransitionToStatus('dispatched', 'dispatched')).toBe(true); // re-dispatch
    expect(canTransitionToStatus('pending', 'pending')).toBe(false);
  });

  it('rejects backward and skipping transitions', () => {
    expect(canTransitionToStatus('pending', 'verified')).toBe(false);
    expect(canTransitionToStatus('completed', 'dispatched')).toBe(false);
    expect(canTransitionToStatus('verified', 'dispatched')).toBe(false);
    expect(canTransitionToStatus('authorized', 'verified')).toBe(false);
    expect(canTransitionToStatus('dispatched', 'verified')).toBe(false);
  });

  it('allows reopening a dispatched report back to completed', () => {
    expect(canTransitionToStatus('dispatched', 'completed')).toBe(true);
  });
});

describe('canTransitionToStatus — shortened workflows', () => {
  it('without-verification: completed can jump straight to authorized', () => {
    expect(canTransitionToStatus('completed', 'authorized', NO_VERIFICATION)).toBe(true);
    expect(canTransitionToStatus('completed', 'verified', NO_VERIFICATION)).toBe(false);
    expect(canTransitionToStatus('pending', 'completed', NO_VERIFICATION)).toBe(true);
    expect(canTransitionToStatus('authorized', 'dispatched', NO_VERIFICATION)).toBe(true);
  });

  it('without-authorization: verified can jump straight to dispatched', () => {
    expect(canTransitionToStatus('verified', 'dispatched', NO_AUTHORIZATION)).toBe(true);
    expect(canTransitionToStatus('verified', 'authorized', NO_AUTHORIZATION)).toBe(false);
    expect(canTransitionToStatus('completed', 'verified', NO_AUTHORIZATION)).toBe(true);
  });

  it('direct-dispatch: completed can jump straight to dispatched', () => {
    expect(canTransitionToStatus('completed', 'dispatched', DIRECT)).toBe(true);
    expect(canTransitionToStatus('completed', 'verified', DIRECT)).toBe(false);
    expect(canTransitionToStatus('completed', 'authorized', DIRECT)).toBe(false);
  });

  it('still allows reopening and self-loop saves in shortened chains', () => {
    expect(canTransitionToStatus('dispatched', 'completed', NO_AUTHORIZATION)).toBe(true);
    expect(canTransitionToStatus('verified', 'verified', NO_AUTHORIZATION)).toBe(true);
    expect(canTransitionToStatus('pending', 'pending', NO_AUTHORIZATION)).toBe(false);
  });

  it('orphaned statuses (stage removed from config) can go back to completed', () => {
    // 'verified' is no longer in the direct-dispatch chain
    expect(canTransitionToStatus('verified', 'completed', DIRECT)).toBe(true);
    expect(canTransitionToStatus('verified', 'dispatched', DIRECT)).toBe(false);
  });
});

describe('canAdvanceToStatus', () => {
  it('shows the next step but not self-loops in the full workflow', () => {
    expect(canAdvanceToStatus('completed', 'verified')).toBe(true);
    expect(canAdvanceToStatus('verified', 'authorized')).toBe(true);
    expect(canAdvanceToStatus('authorized', 'dispatched')).toBe(true);
    expect(canAdvanceToStatus('completed', 'completed')).toBe(false);
    expect(canAdvanceToStatus('verified', 'verified')).toBe(false);
    // Skipping a stage is not an advance in the full workflow
    expect(canAdvanceToStatus('verified', 'dispatched')).toBe(false);
    expect(canAdvanceToStatus('completed', 'authorized')).toBe(false);
  });

  it('without-verification: authorize is the next step after entry', () => {
    expect(canAdvanceToStatus('completed', 'authorized', NO_VERIFICATION)).toBe(true);
    expect(canAdvanceToStatus('completed', 'verified', NO_VERIFICATION)).toBe(false);
  });

  it('without-authorization: dispatch is the next step after verify', () => {
    expect(canAdvanceToStatus('verified', 'dispatched', NO_AUTHORIZATION)).toBe(true);
    expect(canAdvanceToStatus('verified', 'authorized', NO_AUTHORIZATION)).toBe(false);
  });

  it('direct-dispatch: dispatch is the next step after entry', () => {
    expect(canAdvanceToStatus('completed', 'dispatched', DIRECT)).toBe(true);
    expect(canAdvanceToStatus('completed', 'authorized', DIRECT)).toBe(false);
  });

  it('reopen (dispatched → completed) counts as an advance', () => {
    expect(canAdvanceToStatus('dispatched', 'completed')).toBe(true);
  });
});
