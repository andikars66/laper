import React, { useEffect, useRef } from 'react';
import { dispatchSnowPuff } from '../useAtmosphere';

/**
 * Cute fluffy snow cap perched on top of the Laper brand icon.
 */
export function BrandSnowCap({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  return (
    <span className="winter-brand-snowcap" aria-hidden="true">
      <svg viewBox="0 0 42 18" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M4 11 C4 6.5, 9.5 3.5, 16 4 C20 4.3, 22 2.5, 27.5 3.5 C33.5 4.6, 38 7.5, 38 11.2 C38 13, 35.8 13.8, 34 12.6 C32 11.3, 30 14.2, 27.5 13 C25 11.8, 22 10.5, 18.5 11.8 C15.5 12.9, 13.5 15.2, 10.5 13.5 C8 12.1, 4 13.4, 4 11 Z"
          fill="var(--winter-cap-fill, #ffffff)"
          stroke="var(--winter-cap-stroke, #93c5fd)"
          strokeWidth="1.05"
        />
        <path
          d="M36 1.5 L36.8 3.6 L38.9 4.4 L36.8 5.2 L36 7.3 L35.2 5.2 L33.1 4.4 L35.2 3.6 Z"
          fill="var(--winter-sparkle-color, #38bdf8)"
        />
      </svg>
    </span>
  );
}

/**
 * Small snow puff resting on the top-right shoulder of primary CTA buttons.
 */
export function ButtonSnowPuff({
  enabled,
  compact = false,
}: {
  enabled: boolean;
  compact?: boolean;
}) {
  if (!enabled) return null;
  return (
    <span
      className={`winter-btn-snowpuff ${compact ? 'is-compact' : ''}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 60 15" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M4 9.5 C10 3.5, 19 2.6, 29 5.2 C38 7.4, 48 3.6, 56 8.8 C57.8 10.2, 55 12, 51 11.2 C43 9.6, 35 12.8, 25.5 10.8 C16 8.8, 9.5 12, 4.5 10.8 C3 10.4, 3 10, 4 9.5 Z"
          fill="#ffffff"
          fillOpacity="0.96"
          stroke="var(--winter-cap-stroke, #bae6fd)"
          strokeWidth="0.9"
        />
      </svg>
    </span>
  );
}

/**
 * Celebratory frost sparkles around the 100% readiness progress meter.
 * Emits a snow-sparkle burst when readiness flips from incomplete -> 100% complete.
 */
export function ReadinessFrostSparkles({
  enabled,
  active,
}: {
  enabled: boolean;
  active: boolean;
}) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const prevActiveRef = useRef(active);

  useEffect(() => {
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = active;
    if (!enabled || !active || wasActive) return;

    const el = hostRef.current;
    if (!el) return;
    const rc = el.getBoundingClientRect();
    dispatchSnowPuff(rc.left + rc.width * 0.65, rc.top + rc.height * 0.4, {
      count: 11,
      sparkle: true,
    });
  }, [enabled, active]);

  if (!enabled || !active) return null;

  return (
    <span ref={hostRef} className="winter-readiness-sparkles" aria-hidden="true">
      <svg className="winter-sp sp-1" viewBox="0 0 16 16" fill="none">
        <path
          d="M8 1 L9.5 6.5 L15 8 L9.5 9.5 L8 15 L6.5 9.5 L1 8 L6.5 6.5 Z"
          fill="var(--winter-sparkle-color, #38bdf8)"
        />
      </svg>
      <svg className="winter-sp sp-2" viewBox="0 0 16 16" fill="none">
        <path
          d="M8 2 L9.2 6.8 L14 8 L9.2 9.2 L8 14 L6.8 9.2 L2 8 L6.8 6.8 Z"
          fill="var(--winter-sparkle-alt, #7dd3fc)"
        />
      </svg>
      <svg className="winter-sp sp-3" viewBox="0 0 16 16" fill="none">
        <path
          d="M8 1.5 L9.3 6.7 L14.5 8 L9.3 9.3 L8 14.5 L6.7 9.3 L1.5 8 L6.7 6.7 Z"
          fill="var(--winter-sparkle-color, #38bdf8)"
        />
      </svg>
      <svg className="winter-sp sp-4" viewBox="0 0 16 16" fill="none">
        <g stroke="var(--winter-sparkle-color, #38bdf8)" strokeWidth="1.3" strokeLinecap="round">
          <line x1="8" y1="2" x2="8" y2="14" />
          <line x1="2.8" y1="5" x2="13.2" y2="11" />
          <line x1="13.2" y1="5" x2="2.8" y2="11" />
        </g>
      </svg>
    </span>
  );
}
