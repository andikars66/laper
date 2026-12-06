import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  AlertCircle,
  Eye,
  ImagePlus,
  Sparkles,
  ClipboardList,
  Loader2,
  RefreshCw,
  RotateCcw,
  Pencil,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import type { BulkPhotoItem } from '../types';
import { destination } from '../locationSearch';
import { getIndonesianDayName } from '../spatial';
import { URAIAN_PRESETS, URAIAN_VARIATION_GROUPS } from '../perjadinTypes';
import { countUraianWords, type UraianAiHistoryEntry } from '../aiUraian';
import { DateTimeField, LocationField, type LocationOption } from './ReportFields';
import { PortalPopover } from './PortalPopover';
import {
  SMART_MOTION_ROW_THRESHOLD,
  rowSpring,
  snappySpring,
  tactileTap,
} from '../motionPresets';
import type { ThemeMode } from '../useTheme';
import { WinterFrostOverlay } from './WinterFrostOverlay';

export type DrawerTab = 'Foto' | 'Laporan A4' | 'Detail Lanjutan';
export type VisitSortKey = 'fileName' | 'date' | 'location';
export type VisitSortDirection = 'asc' | 'desc';
export interface VisitSortState {
  key: VisitSortKey;
  direction: VisitSortDirection;
}

function getFullDayName(dayStr?: string, dateStr?: string): string {
  return (dayStr || (dateStr ? getIndonesianDayName(dateStr) : '')).trim();
}

interface HoverZoomThumbProps {
  item: BulkPhotoItem;
  rowIndex: number;
  busy: boolean;
  onFocusRow: () => void;
  onOpenDrawer: (triggerEl: HTMLElement | null) => void;
  onChooseReplacement: () => void;
}

interface PopoutGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Table documentation thumbnail that smoothly pops out above the table (high z-index Portal)
 * when hovered on desktop pointer devices, keeping all table layout unchanged and keeping the
 * corner pencil replace action fully functional both on the thumbnail and on the enlarged preview.
 */
function HoverZoomThumb({
  item,
  rowIndex,
  busy,
  onFocusRow,
  onOpenDrawer,
  onChooseReplacement,
}: HoverZoomThumbProps) {
  const thumbBtnRef = useRef<HTMLButtonElement>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [popout, setPopout] = useState<PopoutGeometry | null>(null);

  const hasPhoto = !item.photoMissing && Boolean(item.thumbUrl);

  const clearTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeImmediately = useCallback(() => {
    clearTimers();
    setPopout(null);
  }, [clearTimers]);

  const scheduleClose = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setPopout(null);
    }, 75);
  }, []);

  const openPopout = useCallback(() => {
    const el = thumbBtnRef.current;
    if (!el || !hasPhoto) return;
    const rect = el.getBoundingClientRect();

    const maxDim = 188;
    let popW = 172;
    let popH = 172;
    if (item.width > 0 && item.height > 0) {
      const ratio = item.width / item.height;
      if (ratio >= 1) {
        popW = maxDim;
        popH = Math.max(114, Math.round(maxDim / ratio));
      } else {
        popH = maxDim;
        popW = Math.max(114, Math.round(maxDim * ratio));
      }
    }

    const pad = 12;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const left = Math.max(
      pad,
      Math.min(window.innerWidth - popW - pad, Math.round(cx - popW / 2))
    );
    const top = Math.max(
      pad,
      Math.min(window.innerHeight - popH - pad, Math.round(cy - popH / 2))
    );

    setPopout({ left, top, width: popW, height: popH });
  }, [hasPhoto, item.width, item.height]);

  useEffect(() => {
    if (!hasPhoto) closeImmediately();
  }, [hasPhoto, closeImmediately]);

  useEffect(() => {
    if (!popout) return;
    const onScroll = () => closeImmediately();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeImmediately();
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [popout, closeImmediately]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  return (
    <div className="thumb-wrap">
      <motion.button
        ref={thumbBtnRef}
        type="button"
        data-table-input={`photo-${rowIndex}`}
        className={`thumb-trigger ${item.photoMissing ? 'is-missing' : ''}`}
        aria-label={
          item.photoMissing
            ? `Tambah foto ${item.fileName}`
            : `Pratinjau foto ${item.fileName}`
        }
        title={
          item.photoMissing
            ? 'Klik untuk menambah foto'
            : 'Klik untuk pratinjau foto'
        }
        disabled={busy && item.photoMissing}
        whileTap={tactileTap}
        onPointerEnter={(e) => {
          if (e.pointerType !== 'mouse' || !hasPhoto) return;
          clearTimers();
          openTimerRef.current = window.setTimeout(() => {
            openTimerRef.current = null;
            openPopout();
          }, 65);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'mouse') return;
          scheduleClose();
        }}
        onClick={(e) => {
          closeImmediately();
          if (item.photoMissing || !item.thumbUrl) {
            onFocusRow();
            onChooseReplacement();
          } else {
            onOpenDrawer(e.currentTarget);
          }
        }}
      >
        {item.thumbUrl ? (
          <>
            <img src={item.thumbUrl} alt="" />
            <span className="thumb-hover-badge" aria-hidden="true">
              <Eye size={14} />
            </span>
          </>
        ) : (
          <span className="thumb-empty">
            <ImagePlus size={16} aria-hidden="true" />
            <span>Tambah foto</span>
          </span>
        )}
      </motion.button>

      {hasPhoto && (
        <motion.button
          type="button"
          className="thumb-edit-btn"
          aria-label={`Ganti foto ${item.fileName}`}
          title="Ganti foto"
          disabled={busy}
          whileTap={tactileTap}
          onPointerEnter={() => {
            // Do not hijack direct hover onto the small pencil button
            if (openTimerRef.current !== null) {
              window.clearTimeout(openTimerRef.current);
              openTimerRef.current = null;
            }
          }}
          onClick={() => {
            closeImmediately();
            onFocusRow();
            onChooseReplacement();
          }}
        >
          <Pencil size={11} aria-hidden="true" />
        </motion.button>
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {popout && hasPhoto && (
              <motion.div
                key={`thumb-pop-${item.id}`}
                className="thumb-popout-card"
                style={{
                  left: popout.left,
                  top: popout.top,
                  width: popout.width,
                  height: popout.height,
                }}
                initial={{ opacity: 0, scale: 0.34 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.36, transition: { duration: 0.14, ease: 'easeIn' } }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                onPointerEnter={() => {
                  if (closeTimerRef.current !== null) {
                    window.clearTimeout(closeTimerRef.current);
                    closeTimerRef.current = null;
                  }
                }}
                onPointerLeave={() => {
                  closeImmediately();
                }}
              >
                <button
                  type="button"
                  className="thumb-popout-photo"
                  aria-label={`Pratinjau foto ${item.fileName}`}
                  title="Klik untuk membuka pratinjau penuh"
                  onClick={() => {
                    closeImmediately();
                    onOpenDrawer(thumbBtnRef.current);
                  }}
                >
                  <img src={item.thumbUrl} alt="" />
                  <span className="thumb-popout-hint" aria-hidden="true">
                    <Eye size={13} />
                    <span>Pratinjau</span>
                  </span>
                </button>

                <motion.button
                  type="button"
                  className="thumb-popout-edit-btn"
                  aria-label={`Ganti foto ${item.fileName}`}
                  title="Ganti foto"
                  disabled={busy}
                  whileTap={tactileTap}
                  onClick={(e) => {
                    e.stopPropagation();
                    closeImmediately();
                    onFocusRow();
                    onChooseReplacement();
                  }}
                >
                  <Pencil size={13} aria-hidden="true" />
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}

interface CompactUraianCellProps {
  item: BulkPhotoItem;
  rowIndex: number;
  busy: boolean;
  isRefining: boolean;
  aiHistory?: UraianAiHistoryEntry;
  invalid: boolean;
  describedBy?: string;
  onFocusRow: () => void;
  onUpdateUraian: (text: string, presetNotice?: string) => void;
  onRefineAi: (regenerate?: boolean) => void;
  onRevertAi: () => void;
  onVerticalKey: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}

function CompactUraianCell({
  item,
  rowIndex,
  busy,
  isRefining,
  aiHistory,
  invalid,
  describedBy,
  onFocusRow,
  onUpdateUraian,
  onRefineAi,
  onRevertAi,
  onVerticalKey,
}: CompactUraianCellProps) {
  const [focused, setFocused] = useState(false);
  const [presetOpen, setPresetOpen] = useState(false);
  const [presetActiveIndex, setPresetActiveIndex] = useState(-1);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const presetBtnRef = useRef<HTMLButtonElement>(null);
  const presetItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const presetNavSourceRef = useRef<'keyboard' | 'pointer'>('keyboard');
  const value = item.uraianKegiatan || '';

  const matchedPreset = URAIAN_PRESETS.find((p) => p.text === value);
  const wordCount = countUraianWords(value);
  const isUnmodifiedAiResult = Boolean(aiHistory && value.trim() === aiHistory.generatedText.trim());
  const canRevertOriginal = Boolean(
    aiHistory && value.trim() !== aiHistory.originalPoints.trim()
  );

  const COLLAPSED_HEIGHT = 38;
  const mirrorRef = useRef<HTMLDivElement>(null);
  const [expandedHeight, setExpandedHeight] = useState(112);
  const [settledCollapsed, setSettledCollapsed] = useState(true);
  const prevFocusedRef = useRef(false);

  const applyPreset = (text: string, label: string) => {
    onUpdateUraian(text, label);
    setPresetOpen(false);
    setPresetActiveIndex(-1);
    textareaRef.current?.focus();
  };

  const presetMenuItems = [
    ...URAIAN_VARIATION_GROUPS.map((g) => ({
      key: `group:${g.id}`,
      group: 'variasi' as const,
      label: g.label,
      selected: false,
      onSelect: () => {
        const chosen = g.variations[Math.floor(Math.random() * g.variations.length)];
        applyPreset(chosen, `Uraian diisi variasi "${g.label}".`);
      },
    })),
    ...URAIAN_PRESETS.filter((p) => p.category === 'pengawasan').map((p) => ({
      key: p.id,
      group: 'pengawasan' as const,
      label: p.label,
      selected: value === p.text,
      onSelect: () => applyPreset(p.text, `Uraian diisi "${p.label}".`),
    })),
    ...URAIAN_PRESETS.filter((p) => p.category === 'pendataan').map((p) => ({
      key: p.id,
      group: 'pendataan' as const,
      label: p.label,
      selected: value === p.text,
      onSelect: () => applyPreset(p.text, `Uraian diisi "${p.label}".`),
    })),
  ];

  // Measure target expanded height via off-flow mirror div (never resets textarea height to 'auto')
  useLayoutEffect(() => {
    const mirror = mirrorRef.current;
    if (!mirror) return;
    if (focused) {
      setSettledCollapsed(false);
      const measured = Math.min(210, Math.max(84, mirror.scrollHeight + 4));
      setExpandedHeight(measured);
    } else if (textareaRef.current) {
      textareaRef.current.scrollTop = 0;
    }
  }, [focused, value]);

  const isFocusToggle = prevFocusedRef.current !== focused;
  useEffect(() => {
    prevFocusedRef.current = focused;
  }, [focused]);

  // Reset active highlight when opening/closing the preset menu
  useEffect(() => {
    if (!presetOpen) {
      setPresetActiveIndex(-1);
      return;
    }
    presetNavSourceRef.current = 'keyboard';
    const selectedIdx = presetMenuItems.findIndex((entry) => entry.selected);
    setPresetActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetOpen]);

  // Keep active preset item scrolled into view ONLY for keyboard navigation (never hijack mouse hover)
  useEffect(() => {
    if (!presetOpen || presetActiveIndex < 0) return;
    if (presetNavSourceRef.current !== 'keyboard') return;
    presetItemRefs.current[presetActiveIndex]?.scrollIntoView({ block: 'nearest' });
  }, [presetOpen, presetActiveIndex]);

  // Keyboard navigation (ArrowDown/ArrowUp/Home/End/Enter/Tab) while preset menu is open
  useEffect(() => {
    if (!presetOpen) return;

    const onMenuKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        setPresetOpen(false);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        presetNavSourceRef.current = 'keyboard';
        setPresetActiveIndex((prev) =>
          prev < presetMenuItems.length - 1 ? prev + 1 : presetMenuItems.length - 1
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        presetNavSourceRef.current = 'keyboard';
        setPresetActiveIndex((prev) => (prev > 0 ? prev - 1 : 0));
      } else if (e.key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        presetNavSourceRef.current = 'keyboard';
        setPresetActiveIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        presetNavSourceRef.current = 'keyboard';
        setPresetActiveIndex(presetMenuItems.length - 1);
      } else if (e.key === 'Enter' && !e.isComposing) {
        if (presetActiveIndex >= 0 && presetMenuItems[presetActiveIndex]) {
          e.preventDefault();
          e.stopPropagation();
          presetMenuItems[presetActiveIndex].onSelect();
        }
      }
    };

    document.addEventListener('keydown', onMenuKeyDown, true);
    return () => document.removeEventListener('keydown', onMenuKeyDown, true);
  });

  const renderPresetGroup = (
    groupKey: 'variasi' | 'pengawasan' | 'pendataan',
    heading: string
  ) => (
    <>
      <div className="preset-group-heading">{heading}</div>
      {presetMenuItems.map((entry, idx) => {
        if (entry.group !== groupKey) return null;
        return (
          <button
            key={entry.key}
            ref={(el) => {
              presetItemRefs.current[idx] = el;
            }}
            type="button"
            role="menuitem"
            className={`preset-menu-item ${entry.selected ? 'is-selected' : ''} ${
              idx === presetActiveIndex ? 'is-active' : ''
            }`}
            onMouseEnter={() => {
              presetNavSourceRef.current = 'pointer';
              setPresetActiveIndex(idx);
            }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={entry.onSelect}
          >
            {entry.label}
          </button>
        );
      })}
    </>
  );

  return (
    <div
      className={`uraian-cell ${focused ? 'is-expanded' : ''} ${
        !focused && settledCollapsed ? 'is-collapsed-settled' : ''
      } ${isRefining ? 'is-ai-refining' : ''}`}
    >
      <div className={`uraian-field-wrap ${invalid ? 'is-invalid' : ''}`}>
        <div ref={mirrorRef} className="uraian-measure-mirror" aria-hidden="true">
          {value || ' '}
          {'\n'}
        </div>

        <motion.textarea
          ref={textareaRef}
          rows={1}
          className="uraian-textarea"
          data-table-input={`uraian-${rowIndex}`}
          aria-label={`Uraian kegiatan ${item.fileName}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-busy={isRefining || undefined}
          spellCheck={false}
          placeholder="Ketik poin singkat atau uraian…"
          title={!focused && value.trim() ? value : undefined}
          value={value}
          readOnly={isRefining}
          initial={false}
          animate={{ height: focused ? expandedHeight : COLLAPSED_HEIGHT }}
          transition={{
            height: {
              duration: isFocusToggle ? 0.28 : 0.16,
              ease: [0.22, 1, 0.36, 1],
            },
          }}
          onAnimationComplete={() => {
            if (!focused) {
              setSettledCollapsed(true);
            }
          }}
          onFocus={() => {
            onFocusRow();
            setSettledCollapsed(false);
            setFocused(true);
          }}
          onBlur={() => setFocused(false)}
          onChange={(e) => onUpdateUraian(e.target.value)}
          onKeyDown={(e) => {
            if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'r') {
              e.preventDefault();
              if (!busy && !isRefining) {
                onRefineAi(false);
              }
              return;
            }
            onVerticalKey(e);
          }}
        />

        {focused || isRefining ? (
          <div className="uraian-footer-bar">
            <span className="uraian-meta-status">
              {isRefining
                ? 'Merapikan uraian…'
                : isUnmodifiedAiResult && aiHistory
                  ? `${wordCount} kata · ${
                      aiHistory.source === 'ai' ? 'AI' : 'Preset'
                    }`
                  : matchedPreset
                    ? `${wordCount} kata · Preset`
                    : wordCount > 0
                      ? `${wordCount} kata`
                      : 'Ketik poin lalu klik ✨'}
            </span>

            <div className="uraian-footer-right">
              {!isRefining && (isUnmodifiedAiResult || canRevertOriginal) && (
                <span className="uraian-meta-actions">
                  {isUnmodifiedAiResult && (
                    <button
                      type="button"
                      className="uraian-micro-btn"
                      title="Buat variasi kalimat baru dari poin asli"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onRefineAi(true)}
                    >
                      <RefreshCw size={10.5} aria-hidden="true" />
                      <span>Ulang</span>
                    </button>
                  )}
                  {canRevertOriginal && (
                    <button
                      type="button"
                      className="uraian-micro-btn"
                      title="Urungkan dan kembalikan teks sebelumnya"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={onRevertAi}
                    >
                      <RotateCcw size={10.5} aria-hidden="true" />
                      <span>Urungkan</span>
                    </button>
                  )}
                </span>
              )}

              <motion.button
                ref={presetBtnRef}
                type="button"
                className={`btn-uraian-icon is-preset ${presetOpen ? 'is-open' : ''}`}
                disabled={busy || isRefining}
                aria-expanded={presetOpen}
                aria-haspopup="menu"
                aria-label={`Pilih preset uraian untuk ${item.fileName}`}
                title="Pilih preset uraian"
                whileTap={tactileTap}
                onMouseDown={(e) => {
                  if (focused) e.preventDefault();
                }}
                onClick={() => {
                  onFocusRow();
                  setPresetOpen((prev) => !prev);
                }}
              >
                <ClipboardList size={14} aria-hidden="true" />
              </motion.button>

              <motion.button
                type="button"
                className={`btn-uraian-icon is-ai ${isRefining ? 'is-loading' : ''}`}
                disabled={busy || isRefining}
                aria-label={`Rapikan Uraian untuk ${item.fileName}`}
                title={
                  isRefining
                    ? 'Sedang merapikan uraian…'
                    : 'Rapikan Uraian (Alt+R)'
                }
                whileTap={tactileTap}
                onMouseDown={(e) => {
                  if (focused) e.preventDefault();
                }}
                onClick={() => {
                  onFocusRow();
                  setPresetOpen(false);
                  onRefineAi(false);
                }}
              >
                {isRefining ? (
                  <Loader2 size={14} className="spin-icon" aria-hidden="true" />
                ) : (
                  <Sparkles size={14} aria-hidden="true" />
                )}
              </motion.button>
            </div>
          </div>
        ) : (
          <div className="uraian-inline-actions">
            <motion.button
              ref={presetBtnRef}
              type="button"
              className={`btn-uraian-icon is-preset ${presetOpen ? 'is-open' : ''}`}
              disabled={busy || isRefining}
              aria-expanded={presetOpen}
              aria-haspopup="menu"
              aria-label={`Pilih preset uraian untuk ${item.fileName}`}
              title="Pilih preset uraian"
              whileTap={tactileTap}
              onClick={() => {
                onFocusRow();
                setPresetOpen((prev) => !prev);
              }}
            >
              <ClipboardList size={14} aria-hidden="true" />
            </motion.button>

            <motion.button
              type="button"
              className={`btn-uraian-icon is-ai ${isRefining ? 'is-loading' : ''}`}
              disabled={busy || isRefining}
              aria-label={`Rapikan Uraian untuk ${item.fileName}`}
              title={
                isRefining
                  ? 'Sedang merapikan uraian…'
                  : 'Rapikan Uraian (Alt+R)'
              }
              whileTap={tactileTap}
              onClick={() => {
                onFocusRow();
                setPresetOpen(false);
                onRefineAi(false);
              }}
            >
              <Sparkles size={14} aria-hidden="true" />
            </motion.button>
          </div>
        )}
      </div>

      <PortalPopover
        open={presetOpen}
        anchorRef={presetBtnRef}
        onClose={() => setPresetOpen(false)}
        align="end"
        minWidth={310}
        maxWidth={370}
        className="preset-popover"
        role="menu"
        ariaLabel="Pilih preset uraian kegiatan"
      >
        <div className="preset-popover-scroll">
          {renderPresetGroup('variasi', 'Variasi Otomatis (Pilih Acak)')}
          {renderPresetGroup('pengawasan', 'Pengawasan Lapangan')}
          {renderPresetGroup('pendataan', 'Pendataan Lapangan')}
        </div>
      </PortalPopover>
    </div>
  );
}

interface VisitSpreadsheetProps {
  rows: BulkPhotoItem[];
  activeId: string;
  selected: string[];
  busy: boolean;
  showValidation: boolean;
  locationOptions: LocationOption[];
  sortState: VisitSortState | null;
  onSort: (key: VisitSortKey) => void;
  getMissingReason: (item: BulkPhotoItem) => string;
  onToggleSelect: (id: string, checked: boolean, shiftKey?: boolean) => void;
  onToggleSelectAll: (checked: boolean) => void;
  onFocusRow: (id: string) => void;
  onOpenDrawer: (id: string, tab: DrawerTab, triggerEl?: HTMLElement | null) => void;
  onChooseReplacement: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<BulkPhotoItem>, resolve?: boolean) => void;
  onPresetNotice: (msg: string, tone?: 'success' | 'warning') => void;
  refiningIds?: Record<string, boolean>;
  aiHistoryById?: Record<string, UraianAiHistoryEntry>;
  onRefineUraian: (id: string, regenerate?: boolean) => void;
  onRevertUraian: (id: string) => void;
  winterEnabled?: boolean;
  theme?: ThemeMode;
  reducedMotion?: boolean;
}

export function VisitSpreadsheet({
  rows,
  activeId,
  selected,
  busy,
  showValidation,
  locationOptions,
  sortState,
  onSort,
  getMissingReason,
  onToggleSelect,
  onToggleSelectAll,
  onFocusRow,
  onOpenDrawer,
  onChooseReplacement,
  onUpdateItem,
  onPresetNotice,
  refiningIds,
  aiHistoryById,
  onRefineUraian,
  onRevertUraian,
  winterEnabled = false,
  theme = 'light',
  reducedMotion = false,
}: VisitSpreadsheetProps) {
  const prevReadyMapRef = useRef<Record<string, boolean>>({});
  const seenRowIdsRef = useRef<Set<string> | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const [pulsingIds, setPulsingIds] = useState<Record<string, boolean>>({});
  const [freshRowIds, setFreshRowIds] = useState<Record<string, boolean>>({});
  const [flashingCell, setFlashingCell] = useState<{
    id: string;
    col: 'date' | 'location' | 'uraian';
  } | null>(null);

  const enableRichRowMotion = rows.length <= SMART_MOTION_ROW_THRESHOLD;

  const triggerCellFlash = (id: string, col: 'date' | 'location' | 'uraian') => {
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    setFlashingCell({ id, col });
    flashTimerRef.current = window.setTimeout(() => {
      setFlashingCell(null);
      flashTimerRef.current = null;
    }, 680);
  };

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  // Detect newly added or Undo-restored rows for soft entrance highlight
  useEffect(() => {
    if (seenRowIdsRef.current === null) {
      seenRowIdsRef.current = new Set(rows.map((r) => r.id));
      return;
    }
    const prevSeen = seenRowIdsRef.current;
    const added = rows.filter((r) => !prevSeen.has(r.id)).map((r) => r.id);
    seenRowIdsRef.current = new Set(rows.map((r) => r.id));

    if (added.length > 0 && added.length <= SMART_MOTION_ROW_THRESHOLD) {
      setFreshRowIds((prev) => {
        const next = { ...prev };
        added.forEach((id) => {
          next[id] = true;
        });
        return next;
      });
      const timer = window.setTimeout(() => {
        setFreshRowIds((prev) => {
          const next = { ...prev };
          added.forEach((id) => {
            delete next[id];
          });
          return next;
        });
      }, 950);
      return () => window.clearTimeout(timer);
    }
  }, [rows]);

  // Detect incomplete -> ready transitions for Row Completion Pulse
  useEffect(() => {
    const nextMap: Record<string, boolean> = {};
    const newlyReady: string[] = [];

    rows.forEach((row) => {
      const ready = !getMissingReason(row);
      nextMap[row.id] = ready;
      if (ready && prevReadyMapRef.current[row.id] === false) {
        newlyReady.push(row.id);
      }
    });

    prevReadyMapRef.current = nextMap;

    if (newlyReady.length > 0) {
      setPulsingIds((prev) => {
        const updated = { ...prev };
        newlyReady.forEach((id) => {
          updated[id] = true;
        });
        return updated;
      });

      const timer = window.setTimeout(() => {
        setPulsingIds((prev) => {
          const updated = { ...prev };
          newlyReady.forEach((id) => {
            delete updated[id];
          });
          return updated;
        });
      }, 900);

      return () => window.clearTimeout(timer);
    }
  }, [rows, getMissingReason]);

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    rowIndex: number,
    col: 'date' | 'location' | 'uraian'
  ) => {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || e.altKey) return;

    // Move to next/previous row in the same column: Ctrl/Cmd + Enter (+ Shift for previous) or Ctrl/Cmd + ArrowDown/Up
    if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const delta =
        e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1 : 1;
      const nextRow = rowIndex + delta;
      e.preventDefault();
      if (nextRow < 0 || nextRow >= rows.length) return;
      const target = document.querySelector<HTMLElement>(`[data-table-input="${col}-${nextRow}"]`);
      if (target) {
        onFocusRow(rows[nextRow].id);
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        target.focus();
      }
      return;
    }

    // Fill Down: Ctrl/Cmd + D copies this column's value from the row directly above
    if (e.key.toLowerCase() === 'd' && !e.shiftKey) {
      e.preventDefault();
      if (rowIndex <= 0) {
        onPresetNotice('Tidak ada baris di atasnya untuk disalin.', 'warning');
        return;
      }
      const above = rows[rowIndex - 1];
      const current = rows[rowIndex];
      if (!above || !current) return;

      if (col === 'date') {
        if (!above.dateStr?.trim()) {
          onPresetNotice('Tanggal pada baris di atasnya masih kosong.', 'warning');
          return;
        }
        onUpdateItem(current.id, {
          dateStr: above.dateStr,
          dayStr: above.dayStr || getIndonesianDayName(above.dateStr),
        });
        triggerCellFlash(current.id, 'date');
        onPresetNotice('Tanggal disalin dari baris atas.', 'success');
      } else if (col === 'location') {
        const hasLoc = Boolean(above.locationInput?.trim() || above.tujuanPerjadin?.trim());
        if (!hasLoc) {
          onPresetNotice('Lokasi pada baris di atasnya masih kosong.', 'warning');
          return;
        }
        const patch: Partial<BulkPhotoItem> = { locationInput: above.locationInput };
        if (above.tujuanPerjadin !== undefined) {
          patch.tujuanPerjadin = above.tujuanPerjadin;
        }
        onUpdateItem(current.id, patch, true);
        triggerCellFlash(current.id, 'location');
        onPresetNotice('Lokasi disalin dari baris atas.', 'success');
      } else if (col === 'uraian') {
        if (!above.uraianKegiatan?.trim()) {
          onPresetNotice('Uraian pada baris di atasnya masih kosong.', 'warning');
          return;
        }
        onUpdateItem(current.id, { uraianKegiatan: above.uraianKegiatan });
        triggerCellFlash(current.id, 'uraian');
        onPresetNotice('Uraian disalin dari baris atas.', 'success');
      }
    }
  };

  const allSelected = rows.length > 0 && rows.every((r) => selected.includes(r.id));
  const someSelected = selected.length > 0 && !allSelected;
  const rowOrderKey = rows.map((r) => r.id).join('|');

  const getAriaSort = (key: VisitSortKey): 'ascending' | 'descending' | 'none' => {
    if (sortState?.key !== key) return 'none';
    return sortState.direction === 'asc' ? 'ascending' : 'descending';
  };

  const renderSortIcon = (key: VisitSortKey) => {
    if (sortState?.key !== key) {
      return <ArrowUpDown size={13} className="th-sort-icon is-idle" aria-hidden="true" />;
    }
    return sortState.direction === 'asc' ? (
      <ArrowUp size={13} className="th-sort-icon is-active" aria-hidden="true" />
    ) : (
      <ArrowDown size={13} className="th-sort-icon is-active" aria-hidden="true" />
    );
  };

  const fileNameSortNextLabel =
    sortState?.key === 'fileName' && sortState.direction === 'asc'
      ? 'Urutkan nama file Z ke A'
      : 'Urutkan nama file A ke Z';

  const dateSortNextLabel =
    sortState?.key === 'date' && sortState.direction === 'asc'
      ? 'Urutkan tanggal terbaru ke terlama'
      : 'Urutkan tanggal terlama ke terbaru';

  const locationSortNextLabel =
    sortState?.key === 'location' && sortState.direction === 'asc'
      ? 'Urutkan lokasi Z ke A'
      : 'Urutkan lokasi A ke Z';

  return (
    <section
      className={`spreadsheet-card ${winterEnabled ? 'has-winter-fx' : ''}`}
      aria-label="Daftar kunjungan laporan"
    >
      <WinterFrostOverlay
        enabled={winterEnabled}
        theme={theme}
        variant="table"
        reducedMotion={reducedMotion}
      />
      <div className="spreadsheet-scroll">
        <table className="visit-table">
          <thead>
            <tr>
              <th className="col-check" scope="col">
                <input
                  type="checkbox"
                  aria-label="Pilih semua kunjungan"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelected;
                  }}
                  onChange={(e) => onToggleSelectAll(e.target.checked)}
                />
              </th>
              <th className="col-doc col-sortable" scope="col" aria-sort={getAriaSort('fileName')}>
                <button
                  type="button"
                  className={`th-sort-btn ${sortState?.key === 'fileName' ? 'is-active' : ''}`}
                  aria-label={fileNameSortNextLabel}
                  title={fileNameSortNextLabel}
                  disabled={busy || rows.length < 2}
                  onClick={() => onSort('fileName')}
                >
                  <span>Dokumentasi</span>
                  {renderSortIcon('fileName')}
                </button>
              </th>
              <th className="col-date col-sortable" scope="col" aria-sort={getAriaSort('date')}>
                <button
                  type="button"
                  className={`th-sort-btn ${sortState?.key === 'date' ? 'is-active' : ''}`}
                  aria-label={dateSortNextLabel}
                  title={dateSortNextLabel}
                  disabled={busy || rows.length < 2}
                  onClick={() => onSort('date')}
                >
                  <span>Tanggal / hari</span>
                  {renderSortIcon('date')}
                </button>
              </th>
              <th className="col-location col-sortable" scope="col" aria-sort={getAriaSort('location')}>
                <button
                  type="button"
                  className={`th-sort-btn ${sortState?.key === 'location' ? 'is-active' : ''}`}
                  aria-label={locationSortNextLabel}
                  title={locationSortNextLabel}
                  disabled={busy || rows.length < 2}
                  onClick={() => onSort('location')}
                >
                  <span>Lokasi</span>
                  {renderSortIcon('location')}
                </button>
              </th>
              <th className="col-uraian" scope="col">Uraian kegiatan</th>
              <th className="col-status" scope="col">Status &amp; Pratinjau</th>
            </tr>
          </thead>

          <tbody>
            <AnimatePresence initial={false}>
              {rows.map((x, rowIndex) => {
                const resolvedLabel =
                  x.resolvedTarget && x.resolvedTarget.level !== 'none'
                    ? x.resolvedTarget.displayLabel
                    : undefined;
                const missingReason = getMissingReason(x);
                const isReady = !missingReason;
                const isSelected = selected.includes(x.id);
                const isActive = activeId === x.id;
                const isPulsing = Boolean(pulsingIds[x.id]);
                const isFresh = Boolean(freshRowIds[x.id]);

                const dateMissing = !x.dateStr?.trim();
                const locMissing =
                  (x.stampEnabled !== false && (!x.regionInfo || !x.coordStr)) ||
                  !destination(x).trim();
                const uraianMissing = !x.uraianKegiatan?.trim();
                const missingId = `row-missing-${x.id}`;

                const isDateFlashing = flashingCell?.id === x.id && flashingCell.col === 'date';
                const isLocFlashing = flashingCell?.id === x.id && flashingCell.col === 'location';
                const isUraianFlashing = flashingCell?.id === x.id && flashingCell.col === 'uraian';

                return (
                  <motion.tr
                    key={x.id}
                    layout={enableRichRowMotion ? 'position' : false}
                    layoutDependency={rowOrderKey}
                    initial={{ opacity: 0, y: enableRichRowMotion ? 10 : 0 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{
                      opacity: 0,
                      x: -28,
                      transition: { duration: 0.18, ease: 'easeIn' },
                    }}
                    transition={{
                      layout: rowSpring,
                      opacity: { duration: 0.18 },
                      y: rowSpring,
                    }}
                    data-row-id={x.id}
                    className={`visit-row ${isActive ? 'is-active' : ''} ${isSelected ? 'is-checked' : ''} ${isPulsing ? 'is-just-ready' : ''} ${isFresh ? 'is-just-added' : ''}`}
                    onMouseDown={(e) => {
                      const target = e.target as HTMLElement | null;
                      if (target?.closest('.portal-popover, .thumb-popout-card')) return;
                      onFocusRow(x.id);
                      const clickedInteractive = target?.closest(
                        'input, textarea, select, button, a, label, [role="button"], [role="combobox"], [role="menuitem"], [contenteditable="true"]'
                      );
                      if (!clickedInteractive) {
                        const activeEl = document.activeElement;
                        if (
                          activeEl instanceof HTMLElement &&
                          (activeEl.tagName === 'INPUT' ||
                            activeEl.tagName === 'TEXTAREA' ||
                            activeEl.tagName === 'SELECT' ||
                            activeEl.isContentEditable)
                        ) {
                          activeEl.blur();
                        }
                      }
                    }}
                  >
                    {/* 1. Checkbox */}
                    <td className="col-check">
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${x.fileName}`}
                        checked={isSelected}
                        onChange={(e) =>
                          onToggleSelect(
                            x.id,
                            e.target.checked,
                            Boolean((e.nativeEvent as MouseEvent).shiftKey)
                          )
                        }
                      />
                    </td>

                    {/* 2. Dokumentasi (Thumbnail previews photo; corner pencil replaces photo) */}
                    <td className="col-doc">
                      <div className="doc-cell">
                        <HoverZoomThumb
                          item={x}
                          rowIndex={rowIndex}
                          busy={busy}
                          onFocusRow={() => onFocusRow(x.id)}
                          onOpenDrawer={(triggerEl) => onOpenDrawer(x.id, 'Foto', triggerEl)}
                          onChooseReplacement={() => onChooseReplacement(x.id)}
                        />

                        <div className="doc-meta">
                          <span className="doc-filename" title={x.fileName}>
                            {x.fileName}
                          </span>
                          <div className="doc-badges">
                            {x.stampEnabled === false && (
                              <span className="meta-chip">Foto asli</span>
                            )}
                            {x.photoMissing && (
                              <span className="meta-chip is-warn">Draf tanpa foto</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 3. Tanggal / Hari */}
                    <td className={`col-date ${isDateFlashing ? 'is-cell-flash' : ''}`}>
                      <div className="mobile-field-label" aria-hidden="true">Tanggal &amp; Hari</div>
                      <div className="date-cell-stack">
                        {(() => {
                          const fullDay = getFullDayName(x.dayStr, x.dateStr);
                          return (
                            <DateTimeField
                              hideLabel
                              kind="date"
                              label={`Tanggal kunjungan ${x.fileName}`}
                              value={x.dateStr}
                              prefixBadge={fullDay || undefined}
                              prefixTitle={fullDay || undefined}
                              dataTableInput={`date-${rowIndex}`}
                              invalid={showValidation && dateMissing}
                              describedBy={showValidation && dateMissing ? missingId : undefined}
                              onFocus={() => onFocusRow(x.id)}
                              onChange={(v) =>
                                onUpdateItem(x.id, { dateStr: v, dayStr: getIndonesianDayName(v) })
                              }
                              onInputKeyDown={(e) => handleCellKeyDown(e, rowIndex, 'date')}
                            />
                          );
                        })()}
                      </div>
                    </td>

                    {/* 4. Lokasi */}
                    <td className={`col-location ${isLocFlashing ? 'is-cell-flash' : ''}`}>
                      <div className="mobile-field-label" aria-hidden="true">Lokasi</div>
                      <LocationField
                        hideLabel
                        label={`Lokasi kunjungan ${x.fileName}`}
                        value={x.locationInput}
                        resolvedLabel={resolvedLabel}
                        options={locationOptions}
                        placeholder={
                          x.stampEnabled === false
                            ? destination(x) || 'Cari lokasi atau tujuan…'
                            : 'Cari desa, kec, atau SLS…'
                        }
                        dataTableInput={`location-${rowIndex}`}
                        invalid={showValidation && locMissing}
                        describedBy={showValidation && locMissing ? missingId : undefined}
                        onFocus={() => onFocusRow(x.id)}
                        onChange={(v) => onUpdateItem(x.id, { locationInput: v }, true)}
                        onInputKeyDown={(e) => handleCellKeyDown(e, rowIndex, 'location')}
                      />
                      {x.locationInput.trim() && !resolvedLabel && x.stampEnabled !== false && (
                        <span className="cell-inline-warn">Pilih wilayah dari daftar</span>
                      )}
                    </td>

                    {/* 5. Uraian Kegiatan (Compact Auto-Expand + In-cell Preset) */}
                    <td className={`col-uraian ${isUraianFlashing ? 'is-cell-flash' : ''}`}>
                      <div className="mobile-field-label" aria-hidden="true">Uraian kegiatan</div>
                      <CompactUraianCell
                        item={x}
                        rowIndex={rowIndex}
                        busy={busy}
                        isRefining={Boolean(refiningIds?.[x.id])}
                        aiHistory={aiHistoryById?.[x.id]}
                        invalid={showValidation && uraianMissing}
                        describedBy={showValidation && uraianMissing ? missingId : undefined}
                        onFocusRow={() => onFocusRow(x.id)}
                        onUpdateUraian={(text, notice) => {
                          onUpdateItem(x.id, { uraianKegiatan: text });
                          if (notice) {
                            triggerCellFlash(x.id, 'uraian');
                            onPresetNotice(notice);
                          }
                        }}
                        onRefineAi={(regenerate) => onRefineUraian(x.id, regenerate)}
                        onRevertAi={() => {
                          onRevertUraian(x.id);
                          triggerCellFlash(x.id, 'uraian');
                        }}
                        onVerticalKey={(e) => handleCellKeyDown(e, rowIndex, 'uraian')}
                      />
                    </td>

                    {/* 6. Status & Pratinjau */}
                    <td className="col-status">
                      <div className="status-actions-row">
                        <AnimatePresence mode="wait" initial={false}>
                          {isReady ? (
                            <motion.span
                              key="status-ready"
                              className={`status-pill is-ready ${isPulsing ? 'pulse-check' : ''}`}
                              initial={{ scale: 0.84, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.88, opacity: 0 }}
                              transition={snappySpring}
                            >
                              <CheckCircle2 size={13} aria-hidden="true" />
                              <span>Siap</span>
                            </motion.span>
                          ) : (
                            <motion.button
                              key="status-pending"
                              type="button"
                              className="status-pill is-pending"
                              title={missingReason}
                              aria-label={`Lengkapi: ${missingReason}`}
                              initial={{ scale: 0.88, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.88, opacity: 0 }}
                              transition={snappySpring}
                              whileTap={tactileTap}
                              onClick={(e) => {
                                onOpenDrawer(x.id, 'Detail Lanjutan', e.currentTarget);
                              }}
                            >
                              <AlertCircle size={13} aria-hidden="true" />
                              <span>Lengkapi</span>
                            </motion.button>
                          )}
                        </AnimatePresence>

                        <motion.button
                          type="button"
                          className="btn-row-preview"
                          aria-label={`Buka pratinjau dan detail ${x.fileName}`}
                          whileTap={tactileTap}
                          onClick={(e) => onOpenDrawer(x.id, 'Foto', e.currentTarget)}
                          onKeyDown={(e) => {
                            if (
                              e.key === 'Tab' &&
                              !e.shiftKey &&
                              !e.altKey &&
                              !e.ctrlKey &&
                              !e.metaKey &&
                              rowIndex + 1 < rows.length
                            ) {
                              const nextDate = document.querySelector<HTMLElement>(
                                `[data-table-input="date-${rowIndex + 1}"]`
                              );
                              if (nextDate) {
                                e.preventDefault();
                                onFocusRow(rows[rowIndex + 1].id);
                                nextDate.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                nextDate.focus();
                              }
                            }
                          }}
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>Pratinjau</span>
                        </motion.button>
                      </div>

                      {!isReady && (
                        <span className="status-reason-hint" id={missingId}>
                          {missingReason}
                        </span>
                      )}
                    </td>
                  </motion.tr>
                );
              })}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
    </section>
  );
}
