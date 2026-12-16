import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export function useWakeLock() {
  const [supported] = useState(() => typeof navigator !== 'undefined' && 'wakeLock' in navigator);
  const [enabled, setEnabled] = useState(false);
  const [active, setActive] = useState(false);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  const acquire = useCallback(async () => {
    try {
      const nav = navigator as unknown as NavigatorWithWakeLock;
      if (!nav.wakeLock) return;
      if (sentinelRef.current && !sentinelRef.current.released) {
        setActive(true);
        return;
      }
      sentinelRef.current = await nav.wakeLock.request('screen');
      setActive(true);
    } catch {
      setActive(false);
    }
  }, []);

  const release = useCallback(async () => {
    try {
      if (sentinelRef.current && !sentinelRef.current.released) {
        await sentinelRef.current.release();
      }
    } catch {
      // Ignore release errors when browser already dropped lock
    } finally {
      sentinelRef.current = null;
      setActive(false);
    }
  }, []);

  const toggle = useCallback(async () => {
    if (enabled) {
      setEnabled(false);
      await release();
    } else {
      setEnabled(true);
      await acquire();
    }
  }, [acquire, enabled, release]);

  useEffect(() => {
    if (!enabled) return;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [acquire, enabled]);

  useEffect(() => {
    return () => {
      void release();
    };
  }, [release]);

  return { supported, enabled, active, toggle };
}
