import { useEffect, useRef, useState } from 'react';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

function playCompletionCue(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([120, 60, 120]);
    }
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 350);
  } catch {
    // Ignore audio/vibration permission errors on mobile browsers
  }
}

export function useRestTimer() {
  const restEndsAtEpochMs = useWorkoutDraftStore((s) => s.restEndsAtEpochMs);
  const restTotalSeconds = useWorkoutDraftStore((s) => s.restTotalSeconds);
  const clearRestTimer = useWorkoutDraftStore((s) => s.clearRestTimer);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const cuePlayedForRef = useRef<number | null>(null);

  useEffect(() => {
    if (!restEndsAtEpochMs) {
      setRemainingSeconds(0);
      return;
    }

    const compute = () => {
      const diff = Math.ceil((restEndsAtEpochMs - Date.now()) / 1000);
      if (diff <= 0) {
        setRemainingSeconds(0);
        if (cuePlayedForRef.current !== restEndsAtEpochMs) {
          cuePlayedForRef.current = restEndsAtEpochMs;
          playCompletionCue();
        }
        clearRestTimer();
      } else {
        setRemainingSeconds(diff);
      }
    };

    compute();
    const intervalId = window.setInterval(compute, 250);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        compute();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [clearRestTimer, restEndsAtEpochMs]);

  return {
    isRunning: restEndsAtEpochMs !== null && remainingSeconds > 0,
    remainingSeconds,
    restTotalSeconds,
  };
}
