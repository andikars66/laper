import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  X,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  FileText,
  SlidersHorizontal,
  Settings2,
  Camera,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  RefreshCw,
  ClipboardList,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { BulkPhotoItem, StampStyleDefinition } from '../types';
import { URAIAN_PRESETS, URAIAN_VARIATION_GROUPS, type PerjadinReportItem } from '../perjadinTypes';
import { countUraianWords, type UraianAiHistoryEntry } from '../aiUraian';
import { destination } from '../locationSearch';
import { getIndonesianDayName } from '../spatial';
import { DateTimeField, DayField, LocationField, type LocationOption } from './ReportFields';
import { PerjadinA4Preview } from './PerjadinA4Preview';
import { PortalPopover } from './PortalPopover';
import type { DrawerTab } from './VisitSpreadsheet';
import { drawerSpring, snappySpring, smoothTween, tactileTap } from '../motionPresets';

const DRAWER_TABS: Array<{ id: DrawerTab; label: string; icon: React.ReactNode }> = [
  { id: 'Foto', label: 'Foto', icon: <ImageIcon size={15} aria-hidden="true" /> },
  { id: 'Laporan A4', label: 'Laporan A4', icon: <FileText size={15} aria-hidden="true" /> },
  {
    id: 'Detail Lanjutan',
    label: 'Detail Lanjutan',
    icon: <SlidersHorizontal size={15} aria-hidden="true" />,
  },
];

interface VisitDrawerProps {
  open: boolean;
  item: BulkPhotoItem | undefined;
  activeIndex: number;
  totalCount: number;
  tab: DrawerTab;
  onChangeTab: (tab: DrawerTab) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRemove: (id: string) => void;
  onChooseReplacement: (id: string) => void;
  onOpenStampSettings: () => void;
  onUpdate: (patch: Partial<BulkPhotoItem>, resolve?: boolean) => void;
  onPresetNotice: (msg: string) => void;
  isRefiningUraian?: boolean;
  uraianAiHistory?: UraianAiHistoryEntry;
  onRefineUraian?: (regenerate?: boolean) => void;
  onRevertUraian?: () => void;
  locationOptions: LocationOption[];
  activeStyleDef: StampStyleDefinition;
  photoSrc: string;
  photoLoading: boolean;
  reportItem: PerjadinReportItem | null;
  missingReason: string;
  busy: boolean;
}

export function VisitDrawer({
  open,
  item,
  activeIndex,
  totalCount,
  tab,
  onChangeTab,
  onClose,
  onPrev,
  onNext,
  onRemove,
  onChooseReplacement,
  onOpenStampSettings,
  onUpdate,
  onPresetNotice,
  isRefiningUraian = false,
  uraianAiHistory,
  onRefineUraian,
  onRevertUraian,
  locationOptions,
  activeStyleDef,
  photoSrc,
  photoLoading,
  reportItem,
  missingReason,
  busy,
}: VisitDrawerProps) {
  const uid = useId();
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const drawerPresetBtnRef = useRef<HTMLButtonElement>(null);
  const [drawerPresetOpen, setDrawerPresetOpen] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Focus close button ONLY when drawer initially opens (never steal focus while typing)
  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  // Focus trap, Escape dismiss, and drawer navigation shortcuts
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && drawerRef.current) {
        const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      const inInput =
        activeEl?.tagName === 'INPUT' ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.tagName === 'SELECT' ||
        Boolean(activeEl?.isContentEditable);
      const onTab = activeEl?.getAttribute('role') === 'tab';
      if (inInput || e.ctrlKey || e.metaKey || e.altKey) return;

      if (!onTab && e.key === 'ArrowLeft' && activeIndex > 0) {
        e.preventDefault();
        onPrev();
      } else if (!onTab && e.key === 'ArrowRight' && activeIndex < totalCount - 1) {
        e.preventDefault();
        onNext();
      } else if (e.key === '1') {
        e.preventDefault();
        onChangeTab('Foto');
      } else if (e.key === '2') {
        e.preventDefault();
        onChangeTab('Laporan A4');
      } else if (e.key === '3') {
        e.preventDefault();
        onChangeTab('Detail Lanjutan');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, activeIndex, totalCount, onPrev, onNext, onChangeTab]);

  const prevIndexRef = useRef(activeIndex);
  const slideDir = activeIndex === prevIndexRef.current ? 0 : activeIndex > prevIndexRef.current ? 1 : -1;
  useEffect(() => {
    prevIndexRef.current = activeIndex;
  }, [activeIndex]);

  const isReady = !missingReason;
  const resolvedLabel =
    item && item.resolvedTarget && item.resolvedTarget.level !== 'none'
      ? item.resolvedTarget.displayLabel
      : undefined;

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (idx + 1) % DRAWER_TABS.length;
      onChangeTab(DRAWER_TABS[next].id);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (idx - 1 + DRAWER_TABS.length) % DRAWER_TABS.length;
      onChangeTab(DRAWER_TABS[prev].id);
      tabRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChangeTab(DRAWER_TABS[0].id);
      tabRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = DRAWER_TABS.length - 1;
      onChangeTab(DRAWER_TABS[last].id);
      tabRefs.current[last]?.focus();
    }
  };

  return (
    <AnimatePresence>
      {open && item && (
        <div className="drawer-layer" role="presentation">
          <motion.div
            className="drawer-backdrop"
            onClick={onClose}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={smoothTween}
          />

          <motion.aside
            ref={drawerRef}
            className="slide-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`drawer-title-${uid}`}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%', transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }}
            transition={drawerSpring}
          >
            {/* Header */}
            <header className="drawer-header">
              <div className="drawer-header-main">
                <h2 id={`drawer-title-${uid}`} className="drawer-title">
                  {item.fileName}
                </h2>
                <div className="drawer-subtitle-row">
                  <span className="drawer-date-meta">
                    {item.dateStr
                      ? [item.dayStr || getIndonesianDayName(item.dateStr), item.dateStr]
                          .filter(Boolean)
                          .join(', ')
                      : 'Tanggal belum diisi'}
                  </span>
                  <span className={`status-pill is-compact ${isReady ? 'is-ready' : 'is-pending'}`}>
                    {isReady ? (
                      <>
                        <CheckCircle2 size={12} aria-hidden="true" />
                        <span>Siap</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle size={12} aria-hidden="true" />
                        <span>{missingReason}</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              <div className="drawer-header-actions">
                <motion.button
                  type="button"
                  className="btn-danger-ghost btn-sm"
                  disabled={busy}
                  whileTap={tactileTap}
                  onClick={() => onRemove(item.id)}
                  aria-label={`Hapus kunjungan ${item.fileName}`}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  <span>Hapus</span>
                </motion.button>
                <button
                  ref={closeBtnRef}
                  type="button"
                  className="btn-icon-close"
                  onClick={onClose}
                  aria-label="Tutup panel pratinjau"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* WAI-ARIA Segmented Tabs with Shared Sliding Pill */}
            <LayoutGroup id={`drawer-tabs-${uid}`}>
              <div className="drawer-tablist" role="tablist" aria-label="Tampilan kunjungan">
                {DRAWER_TABS.map((t, idx) => {
                  const selected = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`tab-${uid}-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`tabpanel-${uid}-${idx}`}
                      tabIndex={selected ? 0 : -1}
                      className={`drawer-tab ${selected ? 'is-active' : ''}`}
                      onClick={() => onChangeTab(t.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {selected && (
                        <motion.span
                          layoutId="drawer-active-tab-pill"
                          className="drawer-tab-pill"
                          transition={snappySpring}
                          aria-hidden="true"
                        />
                      )}
                      <span className="drawer-tab-content">
                        {t.icon}
                        <span>{t.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>

            {/* Body with Directional Slide on Prev/Next Visit */}
            <div className="drawer-body">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${item.id}-${tab}`}
                  initial={{ opacity: 0, x: slideDir * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: slideDir * -18 }}
                  transition={{ duration: 0.17, ease: [0.16, 1, 0.3, 1] }}
                >
                  {tab === 'Foto' && (
            <div
              id={`tabpanel-${uid}-0`}
              role="tabpanel"
              aria-labelledby={`tab-${uid}-0`}
              className="drawer-photo-pane"
            >
              <div className="drawer-style-bar">
                <div className="drawer-style-info">
                  <span>
                    {item.stampEnabled === false ? (
                      <>Mode: <strong>Foto asli (tanpa stempel)</strong></>
                    ) : (
                      <>Gaya stempel: <strong>{activeStyleDef.name}</strong></>
                    )}
                  </span>
                </div>
                <div className="drawer-style-actions">
                  <div className="drawer-style-switch-wrap">
                    <label htmlFor={`photo-tab-stamp-switch-${uid}`} className="drawer-style-switch-label">
                      Photostamp
                    </label>
                    <button
                      id={`photo-tab-stamp-switch-${uid}`}
                      type="button"
                      role="switch"
                      aria-label="Tambah photostamp untuk kunjungan ini"
                      aria-checked={item.stampEnabled !== false}
                      disabled={busy}
                      className="switch-control"
                      onClick={() => onUpdate({ stampEnabled: item.stampEnabled === false }, true)}
                    >
                      <span className="switch-thumb" aria-hidden="true" />
                    </button>
                  </div>
                  {item.stampEnabled !== false && (
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={onOpenStampSettings}
                    >
                      <Settings2 size={14} aria-hidden="true" />
                      <span>Atur tampilan</span>
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                className="photo-preview-frame"
                disabled={busy}
                aria-label={item.photoMissing ? 'Tambahkan foto dokumentasi' : 'Ganti foto dokumentasi'}
                onClick={() => onChooseReplacement(item.id)}
              >
                {item.photoMissing ? (
                  <div className="photo-preview-empty">
                    <Camera size={28} aria-hidden="true" />
                    <strong>Belum ada foto dokumentasi</strong>
                    <span>Klik di sini untuk memilih foto dari perangkat Anda</span>
                  </div>
                ) : photoLoading || !photoSrc ? (
                  <div className="photo-skeleton" aria-label="Menyiapkan pratinjau foto">
                    <div className="skeleton-shimmer" />
                    <span>Menyiapkan pratinjau foto…</span>
                  </div>
                ) : (
                  <img
                    src={photoSrc}
                    alt={
                      item.stampEnabled === false
                        ? 'Foto dokumentasi asli tanpa stempel tambahan'
                        : 'Foto dokumentasi dengan stempel waktu dan koordinat'
                    }
                  />
                )}
                <span className="photo-replace-hint">
                  <Camera size={14} aria-hidden="true" />
                  {item.photoMissing ? 'Pilih foto dokumentasi' : 'Klik untuk mengganti foto'}
                </span>
              </button>
            </div>
          )}

          {tab === 'Laporan A4' && reportItem && (
            <div
              id={`tabpanel-${uid}-1`}
              role="tabpanel"
              aria-labelledby={`tab-${uid}-1`}
              className="drawer-a4-pane"
            >
              <PerjadinA4Preview item={reportItem} imageSrc={photoSrc} />
            </div>
          )}

          {tab === 'Detail Lanjutan' && (
            <div
              id={`tabpanel-${uid}-2`}
              role="tabpanel"
              aria-labelledby={`tab-${uid}-2`}
              className="drawer-detail-form"
            >
              {item.photoMissing && (
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busy}
                  onClick={() => onChooseReplacement(item.id)}
                >
                  <Camera size={16} aria-hidden="true" />
                  <span>Tambahkan foto dokumentasi</span>
                </button>
              )}

              {/* Photostamp Toggle Card */}
              <div className="detail-card">
                <div className="photostamp-toggle-row">
                  <div>
                    <label htmlFor={`photostamp-switch-${uid}`} className="toggle-title">
                      Tambah photostamp
                    </label>
                    <p className="toggle-desc">
                      {item.stampEnabled === false
                        ? 'Foto asli dimasukkan tanpa stempel waktu/lokasi tambahan.'
                        : `Stempel otomatis aktif · ${activeStyleDef.name}`}
                    </p>
                  </div>
                  <button
                    id={`photostamp-switch-${uid}`}
                    type="button"
                    role="switch"
                    aria-label="Tambah photostamp"
                    aria-checked={item.stampEnabled !== false}
                    disabled={busy}
                    className="switch-control"
                    onClick={() => onUpdate({ stampEnabled: item.stampEnabled === false }, true)}
                  >
                    <span className="switch-thumb" aria-hidden="true" />
                  </button>
                </div>

                {item.stampEnabled !== false && (
                  <div className="toggle-extra-action">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={onOpenStampSettings}
                    >
                      <Settings2 size={14} aria-hidden="true" />
                      <span>Atur tampilan stempel</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Date / Time / Day */}
              <div className="drawer-date-grid">
                <DateTimeField
                  kind="date"
                  label="Tanggal kunjungan"
                  value={item.dateStr}
                  onChange={(v) => onUpdate({ dateStr: v, dayStr: getIndonesianDayName(v) })}
                />
                {item.stampEnabled !== false && (
                  <DateTimeField
                    kind="time"
                    label="Waktu (WITA)"
                    value={item.timeStr}
                    onChange={(v) => onUpdate({ timeStr: v })}
                  />
                )}
                <DayField
                  value={item.dayStr || getIndonesianDayName(item.dateStr)}
                  onChange={(v) => onUpdate({ dayStr: v })}
                />
              </div>

              {/* Location & Coordinates */}
              <div className="drawer-field-group">
                <LocationField
                  key={item.id}
                  value={item.locationInput}
                  resolvedLabel={resolvedLabel}
                  options={locationOptions}
                  onChange={(v) => onUpdate({ locationInput: v }, true)}
                />
                <p className="field-helper-text">
                  {resolvedLabel || 'Pilih wilayah dari daftar untuk memastikan lokasi.'}
                </p>
              </div>

              {item.stampEnabled !== false && (
                <div className="drawer-field-group">
                  <label className="field-label-stack">
                    <span>Koordinat (Lat, Lng)</span>
                    <input
                      type="text"
                      value={item.coordStr}
                      onChange={(e) => onUpdate({ coordStr: e.target.value })}
                    />
                  </label>
                  {item.regionInfo && (
                    <div
                      className={`scope-callout ${['desa', 'kecamatan'].includes(item.regionInfo.level) ? 'is-warn' : ''}`}
                    >
                      Koordinat acak dalam{' '}
                      {item.regionInfo.level === 'desa'
                        ? 'wilayah desa/kelurahan'
                        : item.regionInfo.level === 'kecamatan'
                          ? 'wilayah kecamatan'
                          : item.regionInfo.level === 'sls'
                            ? 'wilayah SLS'
                            : 'wilayah SubSLS'}{' '}
                      yang dipilih; bukan GPS asli foto.
                    </div>
                  )}
                </div>
              )}

              {/* Tujuan Perjalanan */}
              <div className="drawer-field-group">
                <label className="field-label-stack">
                  <span>Tujuan perjalanan</span>
                  <input
                    type="text"
                    value={destination(item)}
                    onChange={(e) => onUpdate({ tujuanPerjadin: e.target.value })}
                  />
                </label>
                <div className="destination-mode-row">
                  <span className="field-helper-text">
                    {item.tujuanPerjadin === undefined
                      ? 'Otomatis dari lokasi terpilih'
                      : 'Tujuan kustom (tidak mengikuti perubahan lokasi)'}
                  </span>
                  {item.tujuanPerjadin !== undefined && (
                    <button
                      type="button"
                      className="btn-link-sm"
                      onClick={() => onUpdate({ tujuanPerjadin: undefined })}
                    >
                      <RotateCcw size={12} aria-hidden="true" />
                      <span>Gunakan tujuan dari lokasi</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Uraian Kegiatan + Compact Preset & AI Icon Actions */}
              <div className="drawer-field-group">
                {(() => {
                  const uraianVal = item.uraianKegiatan || '';
                  const wordCount = countUraianWords(uraianVal);
                  const isUnmodifiedAi = Boolean(
                    uraianAiHistory && uraianVal.trim() === uraianAiHistory.generatedText.trim()
                  );
                  const canRevert = Boolean(
                    uraianAiHistory && uraianVal.trim() !== uraianAiHistory.originalPoints.trim()
                  );

                  return (
                    <>
                      <div className="drawer-uraian-head">
                        <label htmlFor={`drawer-uraian-${uid}`} className="drawer-uraian-label">
                          <span>Uraian kegiatan</span>
                          {wordCount > 0 && (
                            <span className="drawer-word-badge">
                              {wordCount} kata
                              {isUnmodifiedAi && uraianAiHistory
                                ? uraianAiHistory.source === 'ai'
                                  ? ' · AI'
                                  : ' · Preset cadangan'
                                : ''}
                            </span>
                          )}
                        </label>

                        <div className="drawer-uraian-tools">
                          <motion.button
                            ref={drawerPresetBtnRef}
                            type="button"
                            className={`btn-uraian-icon is-preset ${drawerPresetOpen ? 'is-open' : ''}`}
                            disabled={busy || isRefiningUraian}
                            aria-expanded={drawerPresetOpen}
                            aria-haspopup="menu"
                            aria-label="Pilih preset uraian"
                            title="Pilih preset uraian"
                            whileTap={tactileTap}
                            onClick={() => setDrawerPresetOpen((prev) => !prev)}
                          >
                            <ClipboardList size={14} aria-hidden="true" />
                          </motion.button>

                          {onRefineUraian && (
                            <motion.button
                              type="button"
                              className={`btn-uraian-icon is-ai ${isRefiningUraian ? 'is-loading' : ''}`}
                              disabled={busy || isRefiningUraian}
                              aria-label="Rapikan Uraian"
                              title={
                                isRefiningUraian
                                  ? 'Sedang merapikan uraian…'
                                  : 'Rapikan Uraian (Alt+R)'
                              }
                              whileTap={tactileTap}
                              onClick={() => {
                                setDrawerPresetOpen(false);
                                onRefineUraian(false);
                              }}
                            >
                              {isRefiningUraian ? (
                                <Loader2 size={14} className="spin-icon" aria-hidden="true" />
                              ) : (
                                <Sparkles size={14} aria-hidden="true" />
                              )}
                            </motion.button>
                          )}
                        </div>
                      </div>

                      <PortalPopover
                        open={drawerPresetOpen}
                        anchorRef={drawerPresetBtnRef}
                        onClose={() => setDrawerPresetOpen(false)}
                        align="end"
                        minWidth={300}
                        maxWidth={360}
                        className="preset-popover"
                        role="menu"
                        ariaLabel="Pilih preset uraian kegiatan"
                      >
                        <div className="preset-popover-scroll">
                          <div className="preset-group-heading">Variasi Otomatis (Pilih Acak)</div>
                          {URAIAN_VARIATION_GROUPS.map((g) => (
                            <button
                              key={`group:${g.id}`}
                              type="button"
                              role="menuitem"
                              className="preset-menu-item"
                              onClick={() => {
                                const chosen =
                                  g.variations[Math.floor(Math.random() * g.variations.length)];
                                onUpdate({ uraianKegiatan: chosen });
                                onPresetNotice(`Uraian diisi variasi "${g.label}".`);
                                setDrawerPresetOpen(false);
                              }}
                            >
                              {g.label}
                            </button>
                          ))}
                          <div className="preset-group-heading">Pengawasan Lapangan</div>
                          {URAIAN_PRESETS.filter((p) => p.category === 'pengawasan').map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              role="menuitem"
                              className={`preset-menu-item ${uraianVal === p.text ? 'is-selected' : ''}`}
                              onClick={() => {
                                onUpdate({ uraianKegiatan: p.text });
                                onPresetNotice(`Uraian diisi "${p.label}".`);
                                setDrawerPresetOpen(false);
                              }}
                            >
                              {p.label}
                            </button>
                          ))}
                          <div className="preset-group-heading">Pendataan Lapangan</div>
                          {URAIAN_PRESETS.filter((p) => p.category === 'pendataan').map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              role="menuitem"
                              className={`preset-menu-item ${uraianVal === p.text ? 'is-selected' : ''}`}
                              onClick={() => {
                                onUpdate({ uraianKegiatan: p.text });
                                onPresetNotice(`Uraian diisi "${p.label}".`);
                                setDrawerPresetOpen(false);
                              }}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </PortalPopover>

                      <textarea
                        id={`drawer-uraian-${uid}`}
                        rows={6}
                        spellCheck={false}
                        value={uraianVal}
                        readOnly={isRefiningUraian}
                        aria-busy={isRefiningUraian || undefined}
                        placeholder="Ketik poin singkat hasil kunjungan lalu klik ikon ✨ di atas, atau tulis uraian lengkap…"
                        onChange={(e) => onUpdate({ uraianKegiatan: e.target.value })}
                        onKeyDown={(e) => {
                          if (
                            e.altKey &&
                            !e.ctrlKey &&
                            !e.metaKey &&
                            e.key.toLowerCase() === 'r' &&
                            onRefineUraian
                          ) {
                            e.preventDefault();
                            if (!busy && !isRefiningUraian) {
                              onRefineUraian(false);
                            }
                          }
                        }}
                      />

                      <div className="drawer-uraian-foot">
                        <p className="field-helper-text">
                          {isRefiningUraian
                            ? 'Sedang menyusun paragraf formal 80–120 kata…'
                            : 'Tulis poin singkat lalu klik ikon AI untuk merapikan jadi 80–120 kata.'}
                        </p>

                        {!isRefiningUraian && (isUnmodifiedAi || canRevert) && (
                          <div className="drawer-uraian-revert-row">
                            {isUnmodifiedAi && onRefineUraian && (
                              <button
                                type="button"
                                className="btn-link-sm"
                                onClick={() => onRefineUraian(true)}
                              >
                                <RefreshCw size={12} aria-hidden="true" />
                                <span>Buat variasi lain</span>
                              </button>
                            )}
                            {canRevert && onRevertUraian && (
                              <button
                                type="button"
                                className="btn-link-sm"
                                onClick={onRevertUraian}
                              >
                                <RotateCcw size={12} aria-hidden="true" />
                                <span>Urungkan</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Footer */}
            <footer className="drawer-footer">
              <motion.button
                type="button"
                className="btn-secondary"
                disabled={activeIndex <= 0}
                whileTap={tactileTap}
                onClick={onPrev}
              >
                <ChevronLeft size={16} aria-hidden="true" />
                <span>Sebelumnya</span>
              </motion.button>

              <span className="drawer-counter">
                {activeIndex + 1} / {totalCount}
              </span>

              <motion.button
                type="button"
                className="btn-secondary"
                disabled={activeIndex >= totalCount - 1}
                whileTap={tactileTap}
                onClick={onNext}
              >
                <span>Berikutnya</span>
                <ChevronRight size={16} aria-hidden="true" />
              </motion.button>
            </footer>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
