import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimate, useReducedMotion } from 'framer-motion';
import { Briefcase, FileBadge2, Calendar } from 'lucide-react';
import type { PerjadinProfile } from '../perjadinTypes';
import type { ThemeMode } from '../useTheme';
import { dispatchSnowPuff } from '../useAtmosphere';
import { WinterFrostOverlay } from './WinterFrostOverlay';

interface SessionContextBarProps {
  profile: PerjadinProfile;
  onChangeProfile: (next: PerjadinProfile) => void;
  activityInputRef?: React.RefObject<HTMLInputElement | null>;
  onTabToFirstRow?: () => boolean;
  highlightActivity?: boolean;
  compact?: boolean;
  anticipating?: boolean;
  trackWidth?: number;
  winterEnabled?: boolean;
  theme?: ThemeMode;
  reducedMotion?: boolean;
}

type BarPhase = 'idle' | 'anticipating' | 'expanding' | 'collapsing';

const COMPACT_MAX_WIDTH = 800;
const ANTICIPATE_MAX_WIDTH = 716;
const FALLBACK_FULL_WIDTH = 1512;

/**
 * 1-row proportional Inline Session Bar separating volatile Task / ST Context
 * (Nama Kegiatan, Nomor ST, Tanggal ST) from persistent Employee Profile.
 *
 * Mounted once across State 0 <-> State >= 1 so adding/deleting visits never
 * triggers FLIP wobble. Only animates on State 0 <-> State >= 1 transitions
 * using symmetric center-outward max-width unfurling (left expands left,
 * right expands right from the center pivot).
 */
export function SessionContextBar({
  profile,
  onChangeProfile,
  activityInputRef,
  onTabToFirstRow,
  highlightActivity = false,
  compact = false,
  anticipating = false,
  trackWidth = 0,
  winterEnabled = false,
  theme = 'light',
  reducedMotion = false,
}: SessionContextBarProps) {
  const missingActivity = !profile.namaKegiatan?.trim();
  const prefersReducedMotion = useReducedMotion();

  const [scope, animate] = useAnimate<HTMLElement>();
  const [phase, setPhase] = useState<BarPhase>('idle');
  const [expandSeq, setExpandSeq] = useState(0);

  const prevCompactRef = useRef(compact);
  const prevAnticipatingRef = useRef(anticipating);
  const phaseTimerRef = useRef<number | null>(null);
  const lastPuffMsRef = useRef(0);

  useEffect(() => {
    const wasCompact = prevCompactRef.current;
    const wasAnticipating = prevAnticipatingRef.current;
    prevCompactRef.current = compact;
    prevAnticipatingRef.current = anticipating;

    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }

    // State 0 -> State >= 1: Dramatic center-outward unfurl (left goes left, right goes right)
    if (wasCompact && !compact) {
      setPhase('expanding');
      setExpandSeq((n) => n + 1);
      phaseTimerRef.current = window.setTimeout(() => {
        setPhase('idle');
        phaseTimerRef.current = null;
      }, 720);
      return;
    }

    // State >= 1 -> State 0: Smooth symmetric contraction back to centered canvas
    if (!wasCompact && compact) {
      setPhase('collapsing');
      phaseTimerRef.current = window.setTimeout(() => {
        setPhase('idle');
        phaseTimerRef.current = null;
      }, 560);
      return;
    }

    // State 0 Anticipation beat: Pull inward symmetrically toward center before expanding
    if (compact && anticipating && !wasAnticipating) {
      setPhase('anticipating');
      return;
    }

    // Anticipation cancelled while still in State 0 (e.g. invalid file error)
    if (compact && !anticipating && wasAnticipating) {
      setPhase('collapsing');
      phaseTimerRef.current = window.setTimeout(() => {
        setPhase('idle');
        phaseTimerRef.current = null;
      }, 360);
    }
  }, [compact, anticipating]);

  useEffect(() => {
    return () => {
      if (phaseTimerRef.current !== null) {
        window.clearTimeout(phaseTimerRef.current);
      }
    };
  }, []);

  // Choreograph symmetric left/right field spread + center-outward sheen on State 0 -> State 1
  useEffect(() => {
    if (expandSeq === 0 || prefersReducedMotion) return;
    const root = scope.current;
    if (!root) return;

    const leftEl = root.querySelector<HTMLElement>('.session-field-activity');
    const rightEl = root.querySelector<HTMLElement>('.session-field-st-date');
    const sheenEl = root.querySelector<HTMLElement>('.session-bar-sheen');

    const spreadTransition = {
      type: 'spring' as const,
      stiffness: 165,
      damping: 21,
      mass: 0.9,
    };

    if (leftEl) {
      void animate(leftEl, { x: [26, 0] }, spreadTransition);
    }
    if (rightEl) {
      void animate(rightEl, { x: [-26, 0] }, spreadTransition);
    }
    if (sheenEl) {
      void animate(
        sheenEl,
        { scaleX: [0, 1], opacity: [0.95, 0] },
        { duration: 0.62, ease: [0.22, 1, 0.36, 1] }
      );
    }
  }, [expandSeq, prefersReducedMotion, scope, animate]);

  const fullW = trackWidth > 0 ? trackWidth : FALLBACK_FULL_WIDTH;
  const compactW = Math.min(COMPACT_MAX_WIDTH, fullW);
  const anticipateW = Math.min(ANTICIPATE_MAX_WIDTH, fullW);

  const targetMaxWidth = compact
    ? phase === 'anticipating' || anticipating
      ? anticipateW
      : compactW
    : fullW;

  const widthTransition =
    phase === 'anticipating'
      ? { type: 'spring' as const, stiffness: 360, damping: 28 }
      : phase === 'expanding'
        ? { type: 'spring' as const, stiffness: 155, damping: 20, mass: 0.95 }
        : phase === 'collapsing'
          ? { type: 'spring' as const, stiffness: 200, damping: 25, mass: 0.9 }
          : { duration: 0 };

  return (
    <motion.section
      ref={scope}
      initial={false}
      animate={{ maxWidth: targetMaxWidth }}
      transition={{ maxWidth: widthTransition }}
      className={`session-bar ${compact ? 'is-compact' : ''} ${phase === 'anticipating' || anticipating ? 'is-anticipating' : ''} ${phase === 'expanding' ? 'is-expanding' : ''} ${highlightActivity && missingActivity ? 'is-highlighted' : ''} ${winterEnabled ? 'has-winter-fx' : ''}`}
      aria-label="Konteks kegiatan dan surat tugas"
      onMouseEnter={(e) => {
        if (!winterEnabled || reducedMotion) return;
        const now = performance.now();
        if (now - lastPuffMsRef.current < 1500) return;
        lastPuffMsRef.current = now;
        const rc = e.currentTarget.getBoundingClientRect();
        dispatchSnowPuff(rc.left + rc.width * 0.16, rc.top + 2, { count: 7 });
      }}
    >
      <WinterFrostOverlay
        enabled={winterEnabled}
        theme={theme}
        variant="session"
        reducedMotion={reducedMotion}
      />
      <span className="session-bar-sheen" aria-hidden="true" />

      <div className="session-field session-field-activity">
        <label htmlFor="session-kegiatan" className="session-label">
          <Briefcase size={14} aria-hidden="true" />
          <span>Nama kegiatan <strong className="req-mark">*</strong></span>
        </label>
        <input
          id="session-kegiatan"
          ref={activityInputRef}
          type="text"
          value={profile.namaKegiatan || ''}
          placeholder="Contoh: Pengawasan Lapangan Survei Ekonomi 2026"
          aria-invalid={highlightActivity && missingActivity ? true : undefined}
          aria-describedby={highlightActivity && missingActivity ? 'session-kegiatan-err' : undefined}
          onChange={(e) => onChangeProfile({ ...profile, namaKegiatan: e.target.value })}
        />
        {highlightActivity && missingActivity && (
          <span id="session-kegiatan-err" className="field-inline-error">
            Isi nama kegiatan sebelum mengunduh laporan.
          </span>
        )}
      </div>

      <div className="session-field session-field-st">
        <label htmlFor="session-nomor-st" className="session-label">
          <FileBadge2 size={14} aria-hidden="true" />
          <span>Nomor ST <em className="opt-tag">(opsional)</em></span>
        </label>
        <input
          id="session-nomor-st"
          type="text"
          value={profile.nomorST || ''}
          placeholder="Kosongkan bila tanpa nomor"
          onChange={(e) => onChangeProfile({ ...profile, nomorST: e.target.value })}
        />
      </div>

      <div className="session-field session-field-st-date">
        <label htmlFor="session-tanggal-st" className="session-label">
          <Calendar size={14} aria-hidden="true" />
          <span>Tanggal ST <em className="opt-tag">(opsional)</em></span>
        </label>
        <input
          id="session-tanggal-st"
          type="text"
          value={profile.tanggalST || ''}
          placeholder="Mis. 2 Des 2026"
          onChange={(e) => onChangeProfile({ ...profile, tanggalST: e.target.value })}
          onKeyDown={(e) => {
            if (
              e.key === 'Tab' &&
              !e.shiftKey &&
              !e.altKey &&
              !e.ctrlKey &&
              !e.metaKey &&
              onTabToFirstRow?.()
            ) {
              e.preventDefault();
            }
          }}
        />
      </div>
    </motion.section>
  );
}
