import { useState, useEffect, useRef, useCallback } from 'react';

const DEFAULT_TIMEOUT = 15 * 60 * 1000; // 15 min
const WARNING_BEFORE = 60 * 1000; // Show warning 1 min before logout
const PROGRESS_INTERVAL = 2000; // Update idle progress every 2s

interface UseIdleTimeoutOptions {
  /** Total inactivity time before auto-logout (ms). Default 15 min. */
  timeout?: number;
  /** How long before timeout to show the warning (ms). Default 1 min. */
  warningLead?: number;
  /** Whether the idle tracker is active (only when user is authenticated). */
  enabled: boolean;
  /** Called when the timeout expires. */
  onTimeout: () => void;
}

interface UseIdleTimeoutReturn {
  /** True when the warning countdown should be displayed. */
  showWarning: boolean;
  /** Remaining seconds before auto-logout (only meaningful when showWarning is true). */
  remainingSeconds: number;
  /** Manually reset the idle timer. */
  resetTimer: () => void;
  /**
   * Idle progress from 0 to 1.
   * 0 = just interacted, 1 = about to timeout.
   * Useful for showing a visual progress indicator in the sidebar. */
  idleProgress: number;
}

/**
 * Tracks user activity and triggers a timeout callback after a period of inactivity.
 * Shows a warning dialog 1 minute before timeout.
 */
export function useIdleTimeout({
  timeout = DEFAULT_TIMEOUT,
  warningLead = WARNING_BEFORE,
  enabled,
  onTimeout,
}: UseIdleTimeoutOptions): UseIdleTimeoutReturn {
  const [showWarning, setShowWarning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [idleProgress, setIdleProgress] = useState(0);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastActivityRef = useRef(Date.now());
  const onTimeoutRef = useRef(onTimeout);

  // Keep the callback ref fresh so we don't need it in deps
  onTimeoutRef.current = onTimeout;

  const clearAllTimers = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (warningRef.current) clearTimeout(warningRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    if (progressRef.current) clearInterval(progressRef.current);
    timeoutRef.current = null;
    warningRef.current = null;
    countdownRef.current = null;
    progressRef.current = null;
  }, []);

  const resetTimer = useCallback(() => {
    setShowWarning(false);
    setRemainingSeconds(0);
    setIdleProgress(0);
    lastActivityRef.current = Date.now();
    clearAllTimers();

    if (!enabled) return;

    // Schedule the warning
    warningRef.current = setTimeout(() => {
      setShowWarning(true);
      setRemainingSeconds(Math.ceil(warningLead / 1000));

      // Start countdown
      countdownRef.current = setInterval(() => {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            // Time's up — logout
            clearAllTimers();
            onTimeoutRef.current();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }, timeout - warningLead);

    // Schedule the final timeout as a safety net
    timeoutRef.current = setTimeout(() => {
      clearAllTimers();
      onTimeoutRef.current();
    }, timeout);

    // Start progress interval
    progressRef.current = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      setIdleProgress(Math.min(1, elapsed / timeout));
    }, PROGRESS_INTERVAL);
  }, [enabled, timeout, warningLead, clearAllTimers]);

  // Set up activity listeners
  useEffect(() => {
    if (!enabled) {
      clearAllTimers();
      setShowWarning(false);
      setRemainingSeconds(0);
      setIdleProgress(0);
      return;
    }

    const activityEvents = [
      'mousemove',
      'mousedown',
      'keydown',
      'click',
      'scroll',
      'touchstart',
      'wheel',
    ];

    const handleActivity = () => resetTimer();

    // Register all activity listeners
    activityEvents.forEach((event) =>
      window.addEventListener(event, handleActivity, { passive: true })
    );

    // Initial start
    resetTimer();

    return () => {
      activityEvents.forEach((event) =>
        window.removeEventListener(event, handleActivity)
      );
      clearAllTimers();
      setShowWarning(false);
      setRemainingSeconds(0);
      setIdleProgress(0);
    };
  }, [enabled, resetTimer, clearAllTimers]);

  return { showWarning, remainingSeconds, resetTimer, idleProgress };
}
