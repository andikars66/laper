import React from 'react';
import { motion } from 'framer-motion';
import { Briefcase, FileBadge2, Calendar } from 'lucide-react';
import type { PerjadinProfile } from '../perjadinTypes';
import { morphSpring } from '../motionPresets';

interface SessionContextBarProps {
  profile: PerjadinProfile;
  onChangeProfile: (next: PerjadinProfile) => void;
  activityInputRef?: React.RefObject<HTMLInputElement | null>;
  highlightActivity?: boolean;
  compact?: boolean;
  anticipating?: boolean;
}

/**
 * 1-row proportional Inline Session Bar separating volatile Task / ST Context
 * (Nama Kegiatan, Nomor ST, Tanggal ST) from persistent Employee Profile.
 * Shares layoutId="session-context-bar" across State 0 <-> State >= 1 for smooth width morphing.
 */
export function SessionContextBar({
  profile,
  onChangeProfile,
  activityInputRef,
  highlightActivity = false,
  compact = false,
  anticipating = false,
}: SessionContextBarProps) {
  const missingActivity = !profile.namaKegiatan?.trim();

  return (
    <motion.section
      layoutId="session-context-bar"
      layout
      animate={
        anticipating
          ? { scaleX: 0.94, scaleY: 0.985 }
          : { scaleX: 1, scaleY: 1 }
      }
      transition={{
        layout: morphSpring,
        scaleX: { type: 'spring', stiffness: 420, damping: 24 },
        scaleY: { type: 'spring', stiffness: 420, damping: 24 },
      }}
      className={`session-bar ${compact ? 'is-compact' : ''} ${anticipating ? 'is-anticipating' : ''} ${highlightActivity && missingActivity ? 'is-highlighted' : ''}`}
      aria-label="Konteks kegiatan dan surat tugas"
    >
      <motion.div layout="position" className="session-field session-field-activity">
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
      </motion.div>

      <motion.div layout="position" className="session-field session-field-st">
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
      </motion.div>

      <motion.div layout="position" className="session-field session-field-st-date">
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
        />
      </motion.div>
    </motion.section>
  );
}
