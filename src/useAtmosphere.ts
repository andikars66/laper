import { useCallback, useEffect, useState } from 'react';

export type AtmosphereMode = 'winter' | 'off';

export const ATMOSPHERE_STORAGE_KEY = 'laper_atmosphere_mode';
export const SNOW_PUFF_EVENT = 'laper:snow-puff';

export interface SnowPuffDetail {
  x: number;
  y: number;
  count?: number;
  sparkle?: boolean;
}

function readInitialAtmosphere(): AtmosphereMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.atmosphere;
    if (attr === 'off' || attr === 'winter') return attr;
  }
  try {
    const saved = localStorage.getItem(ATMOSPHERE_STORAGE_KEY);
    if (saved === 'off' || saved === 'winter') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'winter';
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Dispatches a lightweight custom event so any frosted UI surface or CTA can
 * trigger a subtle snow puff on the shared background canvas without React re-renders.
 */
export function dispatchSnowPuff(
  x: number,
  y: number,
  opts?: { count?: number; sparkle?: boolean }
): void {
  if (typeof window === 'undefined') return;
  if (document.documentElement.dataset.atmosphere === 'off') return;
  if (readReducedMotion()) return;
  window.dispatchEvent(
    new CustomEvent<SnowPuffDetail>(SNOW_PUFF_EVENT, {
      detail: {
        x,
        y,
        count: opts?.count,
        sparkle: opts?.sparkle,
      },
    })
  );
}

/**
 * Manages the interactive seasonal atmosphere mode (default: 'winter')
 * persisted in localStorage and synced to documentElement.dataset.atmosphere.
 */
export function useAtmosphere() {
  const [atmosphere, setAtmosphereState] = useState<AtmosphereMode>(readInitialAtmosphere);
  const [reducedMotion, setReducedMotion] = useState<boolean>(readReducedMotion);

  useEffect(() => {
    document.documentElement.dataset.atmosphere = atmosphere;
    try {
      localStorage.setItem(ATMOSPHERE_STORAGE_KEY, atmosphere);
    } catch {
      // Ignore storage access errors
    }
  }, [atmosphere]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    setReducedMotion(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  const toggleWinter = useCallback(() => {
    setAtmosphereState((prev) => (prev === 'winter' ? 'off' : 'winter'));
  }, []);

  const setAtmosphere = useCallback((next: AtmosphereMode) => {
    setAtmosphereState(next);
  }, []);

  return {
    atmosphere,
    isWinter: atmosphere === 'winter',
    toggleWinter,
    setAtmosphere,
    reducedMotion,
  };
}
