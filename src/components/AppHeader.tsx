import React, { useRef } from 'react';
import { FileText, Keyboard, Moon, Settings2, Sun, UserCheck, AlertCircle, Check } from 'lucide-react';
import type { PerjadinProfile } from '../perjadinTypes';
import type { ThemeMode } from '../useTheme';
import { PortalPopover } from './PortalPopover';

interface AppHeaderProps {
  profile: PerjadinProfile;
  onChangeProfile: (next: PerjadinProfile) => void;
  profileOpen: boolean;
  onToggleProfile: (open: boolean) => void;
  onOpenStampSettings: () => void;
  onOpenShortcuts?: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  profileNameInputRef?: React.RefObject<HTMLInputElement | null>;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p && !/^[A-Z]\.?$/i.test(p));
  if (!parts.length) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function AppHeader({
  profile,
  onChangeProfile,
  profileOpen,
  onToggleProfile,
  onOpenStampSettings,
  onOpenShortcuts,
  theme,
  onToggleTheme,
  profileNameInputRef,
}: AppHeaderProps) {
  const pillRef = useRef<HTMLButtonElement>(null);
  const hasName = Boolean(profile.nama.trim());

  return (
    <>
      <a href="#workspace-main" className="skip-link">
        Langsung ke area kerja laporan
      </a>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">
              <FileText size={18} strokeWidth={2.2} />
            </div>
            <div className="brand-copy">
              <h1 className="brand-title">Laper</h1>
              <span className="brand-subtitle">Laporan Perjadin Cepat</span>
            </div>
          </div>

          <div className="header-actions">
            <button
              ref={pillRef}
              type="button"
              className={`profile-pill ${hasName ? 'is-complete' : 'is-missing'}`}
              aria-expanded={profileOpen}
              aria-haspopup="dialog"
              onClick={() => onToggleProfile(!profileOpen)}
            >
              {hasName ? (
                <>
                  <span className="profile-avatar" aria-hidden="true">
                    {getInitials(profile.nama)}
                  </span>
                  <span className="profile-pill-text">
                    <span className="profile-pill-name">{profile.nama}</span>
                    {profile.jabatan && <span className="profile-pill-role">{profile.jabatan}</span>}
                  </span>
                  <UserCheck size={14} className="profile-pill-icon" aria-hidden="true" />
                </>
              ) : (
                <>
                  <AlertCircle size={15} className="profile-missing-icon" aria-hidden="true" />
                  <span className="profile-pill-missing-label">Lengkapi profil pegawai</span>
                </>
              )}
            </button>

            <PortalPopover
              open={profileOpen}
              anchorRef={pillRef}
              onClose={() => onToggleProfile(false)}
              align="end"
              minWidth={320}
              maxWidth={360}
              className="profile-popover"
              role="dialog"
              ariaLabel="Identitas pelaksana"
            >
              <div className="profile-popover-header">
                <div>
                  <h2>Identitas Pelaksana</h2>
                  <p>Tersimpan otomatis di perangkat ini untuk semua laporan.</p>
                </div>
              </div>
              <div className="profile-popover-fields">
                <label className="field-label-stack">
                  <span>Nama lengkap &amp; gelar <strong className="req-mark">*</strong></span>
                  <input
                    ref={profileNameInputRef}
                    type="text"
                    value={profile.nama || ''}
                    placeholder="Contoh: Budi Santoso, S.ST"
                    aria-invalid={!hasName || undefined}
                    onChange={(e) => onChangeProfile({ ...profile, nama: e.target.value })}
                  />
                </label>
                <label className="field-label-stack">
                  <span>Jabatan</span>
                  <input
                    type="text"
                    value={profile.jabatan || ''}
                    placeholder="Contoh: Statistisi Ahli Pertama"
                    onChange={(e) => onChangeProfile({ ...profile, jabatan: e.target.value })}
                  />
                </label>
                <label className="field-label-stack">
                  <span>Asal satker</span>
                  <input
                    type="text"
                    value={profile.asalSatker || ''}
                    placeholder="BPS Kabupaten Lombok Tengah"
                    onChange={(e) => onChangeProfile({ ...profile, asalSatker: e.target.value })}
                  />
                </label>
              </div>
              <div className="profile-popover-footer">
                <span className="autosave-note">
                  <Check size={13} aria-hidden="true" /> Tersimpan lokal
                </span>
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={() => onToggleProfile(false)}
                >
                  Selesai
                </button>
              </div>
            </PortalPopover>

            <button
              type="button"
              className="btn-utility"
              onClick={onOpenStampSettings}
              aria-label="Pengaturan photostamp"
              title="Atur gaya dan warna photostamp"
            >
              <Settings2 size={16} aria-hidden="true" />
              <span className="btn-utility-label">Stempel</span>
            </button>

            {onOpenShortcuts && (
              <button
                type="button"
                className="btn-utility"
                onClick={onOpenShortcuts}
                aria-label="Daftar shortcut keyboard"
                title="Daftar shortcut keyboard (Ctrl+/ atau ?)"
              >
                <Keyboard size={16} aria-hidden="true" />
                <span className="btn-utility-label">Shortcut</span>
              </button>
            )}

            <button
              type="button"
              className="btn-utility"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
              title={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
            >
              {theme === 'dark' ? (
                <Sun size={16} aria-hidden="true" />
              ) : (
                <Moon size={16} aria-hidden="true" />
              )}
              <span className="btn-utility-label">{theme === 'dark' ? 'Terang' : 'Gelap'}</span>
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
