import React, { useRef, useState } from 'react';
import {
  FileText,
  Keyboard,
  Moon,
  Settings,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Stamp,
  Sun,
  UserCheck,
  AlertCircle,
  Check,
  ChevronRight,
} from 'lucide-react';
import type { PerjadinProfile } from '../perjadinTypes';
import type { ThemeMode } from '../useTheme';
import { PortalPopover } from './PortalPopover';
import { BrandSnowCap } from './WinterAccents';

interface AppHeaderProps {
  profile: PerjadinProfile;
  onChangeProfile: (next: PerjadinProfile) => void;
  profileOpen: boolean;
  onToggleProfile: (open: boolean) => void;
  onOpenStampSettings: () => void;
  stampSummary?: string;
  globalStampEnabled?: boolean;
  onToggleGlobalStampEnabled?: () => void;
  onOpenAiAccess?: () => void;
  aiAccessActive?: boolean;
  onOpenShortcuts?: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  winterEnabled: boolean;
  onToggleWinter: () => void;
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
  stampSummary,
  globalStampEnabled = true,
  onToggleGlobalStampEnabled,
  onOpenAiAccess,
  aiAccessActive = false,
  onOpenShortcuts,
  theme,
  onToggleTheme,
  winterEnabled,
  onToggleWinter,
  profileNameInputRef,
}: AppHeaderProps) {
  const pillRef = useRef<HTMLButtonElement>(null);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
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
              <BrandSnowCap enabled={winterEnabled} />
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
              onClick={() => {
                setSettingsOpen(false);
                onToggleProfile(!profileOpen);
              }}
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
                  <span className="profile-pill-missing-label">
                    <span className="profile-missing-full">Lengkapi profil pegawai</span>
                    <span className="profile-missing-short">Isi profil</span>
                  </span>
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
              ref={settingsBtnRef}
              type="button"
              className={`btn-utility btn-icon-only ${settingsOpen ? 'is-open' : ''}`}
              onClick={() => {
                onToggleProfile(false);
                setSettingsOpen((prev) => !prev);
              }}
              aria-expanded={settingsOpen}
              aria-haspopup="dialog"
              aria-label="Setelan"
              title="Setelan"
            >
              <Settings size={18} aria-hidden="true" />
            </button>

            <PortalPopover
              open={settingsOpen}
              anchorRef={settingsBtnRef}
              onClose={() => setSettingsOpen(false)}
              align="end"
              minWidth={286}
              maxWidth={324}
              className="settings-popover"
              role="dialog"
              ariaLabel="Setelan"
            >
              <div className="settings-popover-header">
                <h2>Setelan</h2>
                <p>Atur photostamp, akses AI, dan tampilan aplikasi.</p>
              </div>
              <div className="settings-popover-body">
                {onOpenAiAccess && (
                  <button
                    type="button"
                    className="settings-item-btn"
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenAiAccess();
                    }}
                  >
                    <span
                      className={`settings-item-icon ${aiAccessActive ? 'is-ai-active' : ''}`}
                      aria-hidden="true"
                    >
                      <Sparkles size={16} />
                    </span>
                    <span className="settings-item-copy">
                      <strong>Akses AI</strong>
                      <span>
                        {aiAccessActive
                          ? 'Aktif · Kelola kode'
                          : 'Masukkan kode akses'}
                      </span>
                    </span>
                    <ChevronRight size={16} className="settings-item-chevron" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  className="settings-item-btn"
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenStampSettings();
                  }}
                >
                  <span className="settings-item-icon" aria-hidden="true">
                    <SlidersHorizontal size={16} />
                  </span>
                  <span className="settings-item-copy">
                    <strong>Pengaturan Photostamp</strong>
                    <span>{stampSummary || 'Gaya, warna, huruf & peta mini'}</span>
                  </span>
                  <ChevronRight size={16} className="settings-item-chevron" aria-hidden="true" />
                </button>

                {onToggleGlobalStampEnabled && (
                  <div className="settings-switch-row">
                    <div className="settings-switch-left">
                      <span
                        className={`settings-item-icon ${globalStampEnabled ? 'is-ai-active' : ''}`}
                        aria-hidden="true"
                      >
                        <Stamp size={16} />
                      </span>
                      <label htmlFor="header-stamp-switch" className="settings-item-copy">
                        <strong>Photostamp seluruh laporan</strong>
                        <span>
                          {globalStampEnabled
                            ? 'Aktif · Semua laporan diberi stempel'
                            : 'Nonaktif · Semua laporan pakai foto asli'}
                        </span>
                      </label>
                    </div>
                    <button
                      id="header-stamp-switch"
                      type="button"
                      role="switch"
                      aria-checked={globalStampEnabled}
                      aria-label="Photostamp seluruh laporan"
                      className="switch-control"
                      onClick={onToggleGlobalStampEnabled}
                    >
                      <span className="switch-thumb" />
                    </button>
                  </div>
                )}

                <div className="settings-switch-row">
                  <div className="settings-switch-left">
                    <span
                      className={`settings-item-icon ${winterEnabled ? 'is-winter' : ''}`}
                      aria-hidden="true"
                    >
                      <Snowflake size={16} />
                    </span>
                    <label htmlFor="header-winter-switch" className="settings-item-copy">
                      <strong>Efek salju musim dingin</strong>
                      <span>Salju turun &amp; kristal es tepi kotak</span>
                    </label>
                  </div>
                  <button
                    id="header-winter-switch"
                    type="button"
                    role="switch"
                    aria-checked={winterEnabled}
                    aria-label="Efek salju musim dingin"
                    className="switch-control"
                    onClick={onToggleWinter}
                  >
                    <span className="switch-thumb" />
                  </button>
                </div>
              </div>
            </PortalPopover>

            {onOpenShortcuts && (
              <button
                type="button"
                className="btn-utility btn-icon-only btn-nav-shortcut"
                onClick={onOpenShortcuts}
                aria-label="Daftar shortcut keyboard"
                title="Shortcut keyboard (Ctrl+/ atau ?)"
              >
                <Keyboard size={18} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              className="btn-utility btn-icon-only"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
              title={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
            >
              {theme === 'dark' ? (
                <Sun size={18} aria-hidden="true" />
              ) : (
                <Moon size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
