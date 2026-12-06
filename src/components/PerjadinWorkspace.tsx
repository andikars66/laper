import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Plus,
  FileSpreadsheet,
  Download,
  ChevronDown,
  FolderArchive,
  Printer,
  PanelRightOpen,
  Trash2,
  X,
  CheckCircle2,
  ArrowUpRight,
  ArrowRight,
  UserRound,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { useNotice } from '../useNotice';
import { useTheme } from '../useTheme';
import { dispatchSnowPuff, useAtmosphere } from '../useAtmosphere';
import { printReports } from '../printReports';
import { destination } from '../locationSearch';
import type { BulkPhotoItem, StampConfig } from '../types';
import { STAMP_STYLES, STAMP_THEME_PRESETS } from '../types';
import { PhotostampSettingsModal } from './PhotostampSettingsModal';
import {
  loadSavedPerjadinProfile,
  savePerjadinProfile,
  formatFormalIndonesianDate,
  URAIAN_PRESETS,
  URAIAN_VARIATION_GROUPS,
  type PerjadinReportItem,
} from '../perjadinTypes';
import { generateBulkCombinedPerjadinDocx, generateBulkZipPerjadinDocx } from '../perjadinDocx';
import { renderStampedCanvas } from '../canvasStamper';
import { getIndonesianDayName } from '../spatial';
import type { LocationOption } from './ReportFields';
import { AppHeader } from './AppHeader';
import { SessionContextBar } from './SessionContextBar';
import { ProgressiveEmptyCanvas } from './ProgressiveEmptyCanvas';
import {
  VisitSpreadsheet,
  type DrawerTab,
  type VisitSortDirection,
  type VisitSortKey,
  type VisitSortState,
} from './VisitSpreadsheet';
import { VisitDrawer } from './VisitDrawer';
import { ToastViewport } from './ToastViewport';
import { MagneticDropOverlay } from './MagneticDropOverlay';
import { PortalPopover } from './PortalPopover';
import { ShortcutHelpModal } from './ShortcutHelpModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { AiAccessModal } from './AiAccessModal';
import {
  AiAuthRequiredError,
  loadAiAccessState,
  refineBatchUraianWithFallback,
  refineSingleUraianWithFallback,
  type SavedAiAccess,
  type UraianAiHistoryEntry,
} from '../aiUraian';
import { WinterAtmosphere } from './WinterAtmosphere';
import { ButtonSnowPuff, ReadinessFrostSparkles } from './WinterAccents';
import {
  STATE_TRANSITION_ANTICIPATION_MS,
  macroSpring,
  snappySpring,
  smoothTween,
  tactileTap,
} from '../motionPresets';

export interface RestorableItem {
  item: BulkPhotoItem;
  index: number;
}

interface Props {
  onReplacePhoto: (id: string, file: File) => Promise<void>;
  onRemovePhotos: (ids: string[], options?: { deferRevoke?: boolean }) => void;
  onRestorePhotos?: (entries: RestorableItem[]) => void;
  onSortItems?: (comparator: (a: BulkPhotoItem, b: BulkPhotoItem) => number) => void;
  locationOptions: LocationOption[];
  bulkItems: BulkPhotoItem[];
  globalStampConfig: StampConfig;
  onUpdateGlobalStampConfig?: (patch: Partial<StampConfig>) => void;
  onToggleGlobalStampEnabled?: (enabled: boolean) => void | Promise<void>;
  onAddPhotos: (
    files: FileList | File[],
    stampEnabled?: boolean,
    previewId?: string,
    appendOnly?: boolean
  ) => Promise<void>;
  onUpdateBulkItem?: (id: string, patch: Partial<BulkPhotoItem>, resolve?: boolean) => void;
  onImportSpreadsheet?: (file: File) => Promise<boolean>;
  onDownloadExcelTemplate?: () => void;
  onNavigateToStamp: (mode: 'single' | 'bulk') => void;
  activeSinglePhotoBlob: Blob | null;
  activeSinglePhotoDataUrl: string | null;
  singleDateStr: string;
  singleTujuan: string;
  initialSubMode?: 'single' | 'bulk';
}

export function PerjadinWorkspace({
  onReplacePhoto,
  onRemovePhotos,
  onRestorePhotos,
  onSortItems,
  locationOptions,
  bulkItems,
  globalStampConfig,
  onUpdateGlobalStampConfig,
  onToggleGlobalStampEnabled,
  onAddPhotos,
  onUpdateBulkItem,
  onImportSpreadsheet,
  onDownloadExcelTemplate,
}: Props) {
  const { theme, toggleTheme } = useTheme();
  const { isWinter, toggleWinter, reducedMotion } = useAtmosphere();
  const [profile, setProfile] = useState(loadSavedPerjadinProfile);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeId, setActiveId] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('Foto');
  const [stampSettingsOpen, setStampSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [aiAccess, setAiAccess] = useState<SavedAiAccess | null>(() => loadAiAccessState());
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiModalReason, setAiModalReason] = useState<'manual' | 'missing' | 'expired'>('manual');
  const [hasPendingAiAction, setHasPendingAiAction] = useState(false);
  const [refiningIds, setRefiningIds] = useState<Record<string, boolean>>({});
  const [batchRefining, setBatchRefining] = useState(false);
  const [aiHistoryById, setAiHistoryById] = useState<Record<string, UraianAiHistoryEntry>>({});
  const pendingAiContinuationRef = useRef<(() => void) | null>(null);
  const refineSingleRef = useRef<(id: string, regenerate?: boolean) => Promise<void>>(async () => {});
  const refineBatchRef = useRef<() => Promise<void>>(async () => {});
  const bulkPresetSelectRef = useRef<HTMLSelectElement>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sortState, setSortState] = useState<VisitSortState | null>(null);
  const [showValidation, setShowValidation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [anticipating, setAnticipating] = useState(false);
  const [progress, setProgress] = useState('');
  const [photoSrc, setPhotoSrc] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [importMenuOpen, setImportMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const {
    notice,
    paused: noticePaused,
    setMessage,
    dismiss,
    triggerAction,
    pause,
    resume,
  } = useNotice();

  const photoInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const replacementInput = useRef<HTMLInputElement>(null);
  const replacementIdRef = useRef<string | undefined>(undefined);
  const importTriggerRef = useRef<HTMLButtonElement>(null);
  const exportTriggerRef = useRef<HTMLButtonElement>(null);
  const profileNameInputRef = useRef<HTMLInputElement>(null);
  const activityInputRef = useRef<HTMLInputElement>(null);
  const sessionStageRef = useRef<HTMLDivElement>(null);
  const [sessionTrackWidth, setSessionTrackWidth] = useState(0);
  const drawerReturnFocusRef = useRef<HTMLElement | null>(null);
  const dragDepthRef = useRef(0);
  const pasteSeqRef = useRef(0);
  const lastSelectedIdRef = useRef<string | null>(null);
  const undoBufferRef = useRef<RestorableItem[] | null>(null);

  useEffect(() => {
    const el = sessionStageRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.round(el.clientWidth);
      if (w > 0) setSessionTrackWidth(w);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [bitmap, setBitmap] = useState<{ image: ImageBitmap; file: File } | null>(null);

  const activeIndex = useMemo(() => {
    const idx = bulkItems.findIndex((x) => x.id === activeId);
    return idx >= 0 ? idx : bulkItems.length > 0 ? 0 : -1;
  }, [bulkItems, activeId]);

  const active = activeIndex >= 0 ? bulkItems[activeIndex] : undefined;
  const pendingDeleteItems = useMemo(
    () =>
      pendingDeleteIds.length
        ? bulkItems.filter((x) => pendingDeleteIds.includes(x.id))
        : [],
    [bulkItems, pendingDeleteIds]
  );
  const activeStyleDef =
    STAMP_STYLES.find(
      (s) => s.id === (active?.stampStyle || globalStampConfig.stampStyle || 'modern-card')
    ) || STAMP_STYLES[0];
  const activeStampPresetName =
    STAMP_THEME_PRESETS.find((p) => p.id === globalStampConfig.themePreset)?.name || 'Kustom';
  const globalStampEnabled = globalStampConfig.stampEnabled !== false;

  useEffect(() => {
    savePerjadinProfile(profile);
  }, [profile]);

  // Keep selected IDs and AI history in sync if items are removed
  useEffect(() => {
    const validIds = new Set(bulkItems.map((b) => b.id));
    setSelected((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
    setAiHistoryById((prev) => {
      const keys = Object.keys(prev);
      if (keys.every((k) => validIds.has(k))) return prev;
      const next: Record<string, UraianAiHistoryEntry> = {};
      keys.forEach((k) => {
        if (validIds.has(k)) next[k] = prev[k];
      });
      return next;
    });
    if (bulkItems.length === 0) {
      setDrawerOpen(false);
      setShowValidation(false);
      setSortState(null);
      setPendingDeleteIds([]);
      lastSelectedIdRef.current = null;
    }
  }, [bulkItems]);

  // Warn before accidentally refreshing/closing tab with unsaved visits
  useEffect(() => {
    if (bulkItems.length === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [bulkItems.length]);

  const handleToggleSelect = useCallback(
    (id: string, checked: boolean, shiftKey = false) => {
      if (shiftKey && lastSelectedIdRef.current && lastSelectedIdRef.current !== id) {
        const startIdx = bulkItems.findIndex((x) => x.id === lastSelectedIdRef.current);
        const endIdx = bulkItems.findIndex((x) => x.id === id);
        if (startIdx >= 0 && endIdx >= 0) {
          const [lo, hi] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
          const rangeIds = bulkItems.slice(lo, hi + 1).map((x) => x.id);
          setSelected((prev) => {
            const next = new Set(prev);
            rangeIds.forEach((rid) => {
              if (checked) next.add(rid);
              else next.delete(rid);
            });
            return Array.from(next);
          });
          lastSelectedIdRef.current = id;
          return;
        }
      }
      lastSelectedIdRef.current = id;
      setSelected((prev) =>
        checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)
      );
    },
    [bulkItems]
  );

  const getMissingReason = useCallback(
    (x: BulkPhotoItem): string => {
      if (x.photoMissing) return 'Foto belum ditambahkan';
      if (!(x.namaPelaksanaPerjadin || profile.nama).trim()) return 'Nama pegawai belum diisi';
      if (!(x.namaKegiatanPerjadin || profile.namaKegiatan)?.trim()) return 'Nama kegiatan belum diisi';
      if (!x.dateStr?.trim()) return 'Tanggal belum diisi';
      if (x.stampEnabled !== false && (!x.regionInfo || !x.coordStr)) return 'Lokasi belum lengkap';
      if (!destination(x).trim()) return 'Tujuan perjalanan belum diisi';
      if (x.stampEnabled !== false && !x.timeStr?.trim()) return 'Waktu belum lengkap';
      if (!x.uraianKegiatan?.trim()) return 'Uraian belum diisi';
      return '';
    },
    [profile.nama, profile.namaKegiatan]
  );

  const readyCount = useMemo(
    () => bulkItems.filter((x) => !getMissingReason(x)).length,
    [bulkItems, getMissingReason]
  );
  const allReady = bulkItems.length > 0 && readyCount === bulkItems.length;
  const readyPercent = bulkItems.length > 0 ? Math.round((readyCount / bulkItems.length) * 100) : 0;

  const parseCompleteDateTimestamp = useCallback((raw?: string): number | null => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return null;

    // Strict ISO YYYY-MM-DD (requires 4-digit year, 2-digit month & day)
    const isoMatch = trimmed.match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/);
    if (isoMatch) {
      const y = parseInt(isoMatch[1], 10);
      const m = parseInt(isoMatch[2], 10);
      const d = parseInt(isoMatch[3], 10);
      if (m < 1 || m > 12 || d < 1 || d > 31) return null;
      const dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
        return null;
      }
      return dt.getTime();
    }

    // Strict DMY DD/MM/YYYY or DD-MM-YYYY (requires 4-digit year)
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmyMatch) {
      const d = parseInt(dmyMatch[1], 10);
      const m = parseInt(dmyMatch[2], 10);
      const y = parseInt(dmyMatch[3], 10);
      if (m < 1 || m > 12 || d < 1 || d > 31) return null;
      const dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
        return null;
      }
      return dt.getTime();
    }

    return null;
  }, []);

  const buildSortComparator = useCallback(
    (key: VisitSortKey, direction: VisitSortDirection) => {
      const dir = direction === 'asc' ? 1 : -1;

      const parseLooseDateTimestamp = (raw?: string): number | null => {
        const strict = parseCompleteDateTimestamp(raw);
        if (strict !== null) return strict;
        const trimmed = (raw || '').trim();
        if (!trimmed) return null;
        const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        if (isoMatch) {
          const t = Date.UTC(
            parseInt(isoMatch[1], 10),
            parseInt(isoMatch[2], 10) - 1,
            parseInt(isoMatch[3], 10)
          );
          return Number.isNaN(t) ? null : t;
        }
        return null;
      };

      const getLocationSortText = (item: BulkPhotoItem): string => {
        const resolved =
          item.resolvedTarget && item.resolvedTarget.level !== 'none'
            ? item.resolvedTarget.displayLabel
            : '';
        return (resolved || destination(item) || item.locationInput || '').trim();
      };

      const compareDates = (a: BulkPhotoItem, b: BulkPhotoItem, factor: number): number => {
        const aRaw = (a.dateStr || '').trim();
        const bRaw = (b.dateStr || '').trim();
        if (!aRaw && !bRaw) return 0;
        if (!aRaw) return 1;
        if (!bRaw) return -1;

        const aTs = parseLooseDateTimestamp(aRaw);
        const bTs = parseLooseDateTimestamp(bRaw);
        if (aTs !== null && bTs !== null) {
          if (aTs !== bTs) return (aTs - bTs) * factor;
        } else if (aTs !== null) {
          return -1;
        } else if (bTs !== null) {
          return 1;
        } else {
          const textCmp = aRaw.localeCompare(bRaw, 'id', { numeric: true, sensitivity: 'base' });
          if (textCmp !== 0) return textCmp * factor;
        }
        return 0;
      };

      const compareLocations = (a: BulkPhotoItem, b: BulkPhotoItem, factor: number): number => {
        const aLoc = getLocationSortText(a);
        const bLoc = getLocationSortText(b);
        if (!aLoc && !bLoc) return 0;
        if (!aLoc) return 1;
        if (!bLoc) return -1;
        return aLoc.localeCompare(bLoc, 'id', { numeric: true, sensitivity: 'base' }) * factor;
      };

      const compareFileNames = (a: BulkPhotoItem, b: BulkPhotoItem, factor: number): number =>
        a.fileName.localeCompare(b.fileName, 'id', { numeric: true, sensitivity: 'base' }) * factor;

      return (a: BulkPhotoItem, b: BulkPhotoItem): number => {
        if (key === 'fileName') {
          const primary = compareFileNames(a, b, dir);
          if (primary !== 0) return primary;
          const byDate = compareDates(a, b, 1);
          if (byDate !== 0) return byDate;
          const byLoc = compareLocations(a, b, 1);
          if (byLoc !== 0) return byLoc;
          return (a.timeStr || '').localeCompare(b.timeStr || '', 'id', { numeric: true });
        }

        const primary =
          key === 'date' ? compareDates(a, b, dir) : compareLocations(a, b, dir);
        if (primary !== 0) return primary;

        const secondary =
          key === 'date' ? compareLocations(a, b, 1) : compareDates(a, b, 1);
        if (secondary !== 0) return secondary;

        const timeCmp = (a.timeStr || '').localeCompare(b.timeStr || '', 'id', { numeric: true });
        if (timeCmp !== 0) return timeCmp;

        return compareFileNames(a, b, 1);
      };
    },
    [parseCompleteDateTimestamp]
  );

  const handleSort = useCallback(
    (key: VisitSortKey) => {
      if (!onSortItems || bulkItems.length < 2) return;
      const nextDirection: VisitSortDirection =
        sortState?.key === key && sortState.direction === 'asc' ? 'desc' : 'asc';
      onSortItems(buildSortComparator(key, nextDirection));
      setSortState({ key, direction: nextDirection });
    },
    [onSortItems, bulkItems.length, sortState, buildSortComparator]
  );

  const buildReport = useCallback(
    (x: BulkPhotoItem): PerjadinReportItem => {
      const hasDate = Boolean(x.dateStr?.trim());
      const formal = hasDate
        ? formatFormalIndonesianDate(x.dateStr)
        : { hariTanggal: '', tanggalSurat: '', tanggalOnly: '' };
      const dayOverride = x.dayStr || (hasDate ? getIndonesianDayName(x.dateStr) : '');
      return {
        id: x.id,
        nama: x.namaPelaksanaPerjadin || profile.nama,
        jabatan: x.jabatanPelaksanaPerjadin || profile.jabatan,
        asalSatker: profile.asalSatker,
        namaKegiatan: x.namaKegiatanPerjadin || profile.namaKegiatan || '',
        nomorST: x.nomorSTPerjadin ?? profile.nomorST,
        tanggalST: x.tanggalSTPerjadin ?? profile.tanggalST,
        tujuan: destination(x),
        dateStr: x.dateStr,
        ...formal,
        hariTanggal:
          formal.hariTanggal && dayOverride
            ? formal.hariTanggal.replace(/^[^,]+/, dayOverride)
            : formal.hariTanggal || dayOverride,
        uraian: x.uraianKegiatan || '',
        photoTargetHeight: 185,
      };
    },
    [profile]
  );

  const buildStampConfig = useCallback(
    (x?: BulkPhotoItem): StampConfig => ({
      ...globalStampConfig,
      stampStyle: x?.stampStyle || globalStampConfig.stampStyle || 'modern-card',
      colorTheme: globalStampConfig.colorTheme || 'onyx',
      fontFamily: globalStampConfig.fontFamily || 'jakarta',
      iconMode: globalStampConfig.iconMode || 'clean-poly',
      themePreset: globalStampConfig.themePreset || 'hitam-putih',
      dateStr: x ? x.dateStr : globalStampConfig.dateStr,
      dayStr: x
        ? x.dayStr || (x.dateStr ? getIndonesianDayName(x.dateStr) : '')
        : globalStampConfig.dayStr,
      timeStr: x?.timeStr || globalStampConfig.timeStr,
      coordStr: x?.coordStr || globalStampConfig.coordStr,
      tagStr: x?.tagStr || globalStampConfig.tagStr,
      customNote: x?.customNote || globalStampConfig.customNote,
    }),
    [globalStampConfig]
  );

  // Lazy bitmap decoding ONLY when Slide-over Drawer is open (saves memory on large batches!)
  useEffect(() => {
    let cancelled = false;
    let decoded: ImageBitmap | null = null;
    setBitmap(null);

    if (!drawerOpen || !active || active.photoMissing) {
      setPhotoLoading(false);
      setPhotoSrc('');
      return;
    }

    setPhotoLoading(true);
    createImageBitmap(active.file, {
      resizeWidth: Math.min(1200, active.width || 1200),
      imageOrientation: 'from-image',
    })
      .then((b) => {
        decoded = b;
        if (cancelled) {
          b.close();
        } else {
          setBitmap({ image: b, file: active.file });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPhotoLoading(false);
          setMessage('Foto ini tidak dapat dibuka.', 'error');
        }
      });

    return () => {
      cancelled = true;
      decoded?.close();
    };
  }, [drawerOpen, active?.file, active?.photoMissing, active?.width, setMessage]);

  useEffect(() => {
    if (!drawerOpen || !active || active.photoMissing || !bitmap || bitmap.file !== active.file) {
      if (!drawerOpen || !active || active.photoMissing) setPhotoSrc('');
      return;
    }

    const c = document.createElement('canvas');
    if (active.stampEnabled === false) {
      c.width = bitmap.image.width;
      c.height = bitmap.image.height;
      c.getContext('2d')?.drawImage(bitmap.image, 0, 0);
    } else {
      renderStampedCanvas(
        c,
        bitmap.image,
        buildStampConfig(active),
        active.regionInfo,
        active.activeFeature,
        bitmap.image.width,
        bitmap.image.height
      );
    }
    setPhotoSrc(c.toDataURL('image/jpeg', 0.85));
    setPhotoLoading(false);
    c.width = c.height = 0;
  }, [drawerOpen, bitmap, active, buildStampConfig]);

  const openDrawer = useCallback(
    (id: string, tab: DrawerTab = 'Foto', triggerEl?: HTMLElement | null) => {
      drawerReturnFocusRef.current = triggerEl || (document.activeElement as HTMLElement | null);
      setActiveId(id);
      setDrawerTab(tab);
      setDrawerOpen(true);
    },
    []
  );

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    const returnEl = drawerReturnFocusRef.current;
    drawerReturnFocusRef.current = null;
    if (returnEl && document.contains(returnEl)) {
      window.requestAnimationFrame(() => returnEl.focus());
    }
  }, []);

  const chooseReplacement = useCallback(
    (id: string) => {
      if (busy) return;
      replacementIdRef.current = id;
      setActiveId(id);
      replacementInput.current?.click();
    },
    [busy]
  );

  const removeWithUndo = useCallback(
    (ids: string[]) => {
      if (!ids.length) return;
      const toRemove: RestorableItem[] = [];
      bulkItems.forEach((item, index) => {
        if (ids.includes(item.id)) toRemove.push({ item, index });
      });
      if (!toRemove.length) return;

      // Flush any previous undo buffer URLs first
      if (undoBufferRef.current) {
        undoBufferRef.current.forEach((entry) => {
          if (entry.item.thumbUrl) URL.revokeObjectURL(entry.item.thumbUrl);
        });
      }
      undoBufferRef.current = toRemove;

      onRemovePhotos(ids, { deferRevoke: Boolean(onRestorePhotos) });
      setSelected((prev) => prev.filter((id) => !ids.includes(id)));

      if (active && ids.includes(active.id)) {
        const remaining = bulkItems.filter((x) => !ids.includes(x.id));
        if (remaining.length > 0) {
          setActiveId(remaining[0].id);
        } else {
          setActiveId('');
          setDrawerOpen(false);
        }
      }

      const label =
        toRemove.length === 1
          ? `Kunjungan "${toRemove[0].item.fileName}" dihapus.`
          : `${toRemove.length} kunjungan dihapus.`;

      setMessage(label, 'warning', {
        durationMs: 8000,
        actionLabel: onRestorePhotos ? 'Urungkan' : undefined,
        actionHint: onRestorePhotos ? 'Ctrl+Z' : undefined,
        onAction: () => {
          const snapshot = undoBufferRef.current;
          undoBufferRef.current = null;
          if (snapshot && onRestorePhotos) {
            onRestorePhotos(snapshot);
            setMessage(
              snapshot.length === 1
                ? 'Kunjungan berhasil dipulihkan.'
                : `${snapshot.length} kunjungan berhasil dipulihkan.`,
              'success'
            );
          }
        },
        onExpire: () => {
          const expired = undoBufferRef.current;
          undoBufferRef.current = null;
          expired?.forEach((entry) => {
            if (entry.item.thumbUrl) URL.revokeObjectURL(entry.item.thumbUrl);
          });
        },
      });
    },
    [bulkItems, active, onRemovePhotos, onRestorePhotos, setMessage]
  );

  const addPhotosOnly = useCallback(
    async (files: FileList | null) => {
      if (!files || busy) return;
      const fromEmpty = bulkItems.length === 0;
      setBusy(true);
      if (fromEmpty) setAnticipating(true);
      setMessage(null);
      setProgress(fromEmpty ? 'Menyiapkan ruang kerja…' : 'Menambahkan foto kunjungan…');
      try {
        const photos = Array.from(files).filter(
          (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name)
        );
        if (!photos.length) {
          throw new Error(
            'Pilih file gambar (.jpg, .png, .webp). Gunakan Impor Excel untuk file spreadsheet.'
          );
        }
        if (fromEmpty) {
          await new Promise((r) => window.setTimeout(r, STATE_TRANSITION_ANTICIPATION_MS));
        }
        const transfer = new DataTransfer();
        photos.forEach((f) => transfer.items.add(f));
        await onAddPhotos(transfer.files, globalStampEnabled, undefined, true);
        setMessage(
          photos.length === 1
            ? '1 foto kunjungan berhasil ditambahkan.'
            : `${photos.length} foto kunjungan berhasil ditambahkan.`,
          'success'
        );
      } catch (error) {
        setMessage(
          `Gagal menambah foto: ${error instanceof Error ? error.message : 'Periksa format file gambar.'}`,
          'error'
        );
      } finally {
        setAnticipating(false);
        setBusy(false);
        setProgress('');
      }
    },
    [busy, bulkItems.length, onAddPhotos, globalStampEnabled, setMessage]
  );

  const uploadMixedFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || !files.length || busy) return;
      const fromEmpty = bulkItems.length === 0;
      setBusy(true);
      if (fromEmpty) setAnticipating(true);
      setMessage(null);
      setProgress(fromEmpty ? 'Menyiapkan ruang kerja…' : 'Membaca file…');
      try {
        const photos = Array.from(files).filter(
          (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name)
        );
        const sheets = Array.from(files).filter((f) => /\.(xlsx?|csv)$/i.test(f.name));
        if (sheets.length > 1) {
          throw new Error('Pilih maksimal satu file Excel/CSV dalam satu proses impor.');
        }
        if (!photos.length && !sheets.length) {
          throw new Error('Format file tidak didukung. Pilih gambar atau Excel/CSV.');
        }
        if (fromEmpty) {
          await new Promise((r) => window.setTimeout(r, STATE_TRANSITION_ANTICIPATION_MS));
        }
        if (sheets.length) {
          const ok = await onImportSpreadsheet?.(sheets[0]);
          if (!ok) throw new Error('Impor Excel/CSV gagal. Periksa isi dan format kolomnya.');
        }
        if (photos.length) {
          const transfer = new DataTransfer();
          photos.forEach((f) => transfer.items.add(f));
          await onAddPhotos(transfer.files, globalStampEnabled, active?.id, !sheets.length && bulkItems.length === 0);
        }
        setMessage(
          sheets.length
            ? photos.length
              ? `Spreadsheet & ${photos.length} foto berhasil dimuat.`
              : 'Data Excel/CSV berhasil diimpor sebagai draf. Lengkapi foto pada baris yang belum memiliki dokumentasi.'
            : photos.length === 1
              ? '1 foto kunjungan berhasil ditambahkan.'
              : `${photos.length} foto kunjungan berhasil ditambahkan.`,
          sheets.length && !photos.length ? 'warning' : 'success'
        );
        if (isWinter && !reducedMotion) {
          dispatchSnowPuff(window.innerWidth / 2, 220, { count: 12, sparkle: true });
        }
      } catch (error) {
        setMessage(
          `Gagal membaca file: ${error instanceof Error ? error.message : 'Periksa format file.'}`,
          'error'
        );
      } finally {
        setAnticipating(false);
        setBusy(false);
        setProgress('');
      }
    },
    [busy, onImportSpreadsheet, onAddPhotos, globalStampEnabled, active?.id, bulkItems.length, setMessage, isWinter, reducedMotion]
  );

  // Full-window Magnetic Drag-and-Drop listeners
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types || []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setDragActive(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setDragActive(false);
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setDragActive(false);
      void uploadMixedFiles(e.dataTransfer?.files || null);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [uploadMixedFiles]);

  // Global clipboard image paste (Ctrl/Cmd+V) reusing the existing upload pipeline
  useEffect(() => {
    const isTextEditable = (el: Element | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.isContentEditable) return true;
      if (el.tagName === 'TEXTAREA') return true;
      if (el.tagName === 'INPUT') {
        const type = (el as HTMLInputElement).type.toLowerCase();
        return ![
          'checkbox',
          'radio',
          'button',
          'submit',
          'reset',
          'file',
          'range',
          'color',
          'image',
        ].includes(type);
      }
      return false;
    };

    const isSupportedRasterImage = (file: File): boolean => {
      if (file.type === 'image/svg+xml') return false;
      return file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);
    };

    const isGenericClipboardName = (name: string): boolean =>
      !name || /^(image|pasted[-_ ]?image|clipboard|blob)(\.[a-z0-9]+)?$/i.test(name.trim());

    const inferMimeFromName = (name: string): string => {
      const ext = name.split('.').pop()?.toLowerCase();
      if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
      if (ext === 'webp') return 'image/webp';
      if (ext === 'gif') return 'image/gif';
      if (ext === 'bmp') return 'image/bmp';
      return 'image/png';
    };

    const extFromMime = (mime: string): string => {
      const sub = mime.split('/')[1]?.toLowerCase().replace('jpeg', 'jpg') || 'png';
      return sub.replace(/[^a-z0-9]/g, '') || 'png';
    };

    const formatStamp = (): string => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    };

    const onPaste = (e: ClipboardEvent) => {
      if (busy || stampSettingsOpen) return;
      const data = e.clipboardData;
      if (!data) return;

      // Preserve normal text pasting in inputs/textareas (e.g. Excel/Word puts both text/plain and image/png)
      const hasPlainText = Boolean(data.getData('text/plain')?.trim());
      if (isTextEditable(document.activeElement) && hasPlainText) return;

      // Read from items first; fallback to files to avoid duplicate entries
      const rawFiles: File[] = [];
      for (const item of Array.from(data.items || [])) {
        if (item.kind !== 'file') continue;
        const file = item.getAsFile();
        if (file && isSupportedRasterImage(file)) {
          rawFiles.push(file);
        }
      }
      if (rawFiles.length === 0) {
        for (const file of Array.from(data.files || [])) {
          if (isSupportedRasterImage(file)) {
            rawFiles.push(file);
          }
        }
      }
      if (rawFiles.length === 0) return;

      e.preventDefault();

      const stamp = formatStamp();
      const transfer = new DataTransfer();
      rawFiles.forEach((file) => {
        const mime = file.type || inferMimeFromName(file.name);
        const needsRename = isGenericClipboardName(file.name);
        const normalized =
          needsRename || !file.type
            ? new File(
                [file],
                needsRename
                  ? `clipboard-${stamp}-${++pasteSeqRef.current}.${extFromMime(mime)}`
                  : file.name,
                {
                  type: mime,
                  lastModified: file.lastModified || Date.now(),
                }
              )
            : file;
        transfer.items.add(normalized);
      });

      void uploadMixedFiles(transfer.files);
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [busy, stampSettingsOpen, uploadMixedFiles]);

  // Smart Jump: scroll smoothly and focus the exact first missing field
  const jumpToFirstIncomplete = useCallback(
    (targetList: BulkPhotoItem[] = bulkItems) => {
      setShowValidation(true);

      if (!profile.nama.trim()) {
        setProfileOpen(true);
        window.requestAnimationFrame(() => profileNameInputRef.current?.focus());
        setMessage('Lengkapi nama pegawai di profil terlebih dahulu.', 'error');
        return false;
      }

      if (!profile.namaKegiatan?.trim()) {
        activityInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        activityInputRef.current?.focus();
        setMessage('Isi nama kegiatan pada baris konteks di atas daftar.', 'error');
        return false;
      }

      const badIdx = targetList.findIndex((x) => Boolean(getMissingReason(x)));
      if (badIdx < 0) return true;

      const bad = targetList[badIdx];
      const reason = getMissingReason(bad);
      const actualRowIdx = bulkItems.findIndex((x) => x.id === bad.id);
      setActiveId(bad.id);

      let selector = '';
      if (bad.photoMissing) selector = `[data-table-input="photo-${actualRowIdx}"]`;
      else if (!bad.dateStr?.trim()) selector = `[data-table-input="date-${actualRowIdx}"]`;
      else if (bad.stampEnabled !== false && (!bad.regionInfo || !bad.coordStr))
        selector = `[data-table-input="location-${actualRowIdx}"]`;
      else if (!bad.uraianKegiatan?.trim()) selector = `[data-table-input="uraian-${actualRowIdx}"]`;

      if (selector) {
        const el = document.querySelector<HTMLElement>(selector);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          window.requestAnimationFrame(() => el.focus());
          setMessage(`${bad.fileName}: ${reason}.`, 'error');
          return false;
        }
      }

      // Fallback for advanced fields (Waktu, Tujuan kustom, etc.) -> open Drawer
      openDrawer(bad.id, 'Detail Lanjutan');
      setMessage(`${bad.fileName}: ${reason}.`, 'error');
      return false;
    },
    [bulkItems, profile.nama, profile.namaKegiatan, getMissingReason, setMessage, openDrawer]
  );

  const handleDownload = useCallback(
    async (kind: 'docx' | 'zip' | 'print') => {
      setExportMenuOpen(false);
      if (kind === 'print' && !selected.length) {
        setMessage('Centang kunjungan yang ingin dicetak terlebih dahulu.', 'warning');
        return;
      }

      const chosen = selected.length
        ? bulkItems.filter((x) => selected.includes(x.id))
        : bulkItems;
      if (!chosen.length) return;

      const hasInvalid = chosen.some((x) => Boolean(getMissingReason(x)));
      if (hasInvalid) {
        jumpToFirstIncomplete(chosen);
        return;
      }

      setBusy(true);
      setMessage(null);
      try {
        const payload: { item: PerjadinReportItem; sourceImage: Blob }[] = [];
        for (let i = 0; i < chosen.length; i++) {
          const x = chosen[i];
          setProgress(`Menyiapkan laporan ${i + 1} dari ${chosen.length}…`);
          await new Promise((r) => setTimeout(r, 0));
          const bmp = await createImageBitmap(x.file);
          const c = document.createElement('canvas');
          try {
            const w = Math.min(1200, bmp.width);
            const h = Math.round((bmp.height * w) / bmp.width);
            if (x.stampEnabled === false) {
              c.width = w;
              c.height = h;
              c.getContext('2d')?.drawImage(bmp, 0, 0, w, h);
            } else {
              renderStampedCanvas(
                c,
                bmp,
                buildStampConfig(x),
                x.regionInfo,
                x.activeFeature,
                w,
                h
              );
            }
            const blob = await new Promise<Blob>((resolve, reject) =>
              c.toBlob(
                (b) => (b ? resolve(b) : reject(new Error('Foto gagal diproses'))),
                'image/jpeg',
                0.85
              )
            );
            payload.push({ item: buildReport(x), sourceImage: blob });
          } finally {
            bmp.close();
            c.width = c.height = 0;
          }
        }

        if (kind === 'print') {
          setProgress('Menyiapkan dokumen cetak…');
          const printed = await Promise.all(
            payload.map(async (p) => ({
              item: p.item,
              imageSrc: await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = () => reject(new Error('Foto cetak gagal dibaca.'));
                reader.readAsDataURL(p.sourceImage);
              }),
            }))
          );
          await printReports(printed);
          return;
        }

        setProgress(kind === 'zip' ? 'Mengemas ZIP dokumen…' : 'Menyusun dokumen Word (.docx)…');
        const blob =
          kind === 'zip'
            ? await generateBulkZipPerjadinDocx(payload)
            : await generateBulkCombinedPerjadinDocx(payload);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Laporan_Perjadin_${chosen.length}.${kind === 'zip' ? 'zip' : 'docx'}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        setMessage(
          `${chosen.length} laporan selesai diunduh (${kind === 'zip' ? 'ZIP terpisah' : 'Word gabungan'}).`,
          'success'
        );
      } catch (e) {
        setMessage(
          e instanceof Error ? e.message : 'Unduhan gagal. Silakan coba lagi.',
          'error'
        );
      } finally {
        setBusy(false);
        setProgress('');
      }
    },
    [selected, bulkItems, getMissingReason, jumpToFirstIncomplete, buildStampConfig, buildReport, setMessage]
  );

  // Unified global keyboard shortcuts for productivity & accessibility
  useEffect(() => {
    const isTextEditable = (el: Element | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.isContentEditable) return true;
      if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
      if (el.tagName === 'INPUT') {
        const type = (el as HTMLInputElement).type.toLowerCase();
        return ![
          'checkbox',
          'radio',
          'button',
          'submit',
          'reset',
          'file',
          'range',
          'color',
          'image',
        ].includes(type);
      }
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const activeEl = document.activeElement;
      const inText = isTextEditable(activeEl);

      // 1. Toggle Shortcut Help Modal: Ctrl/Cmd + / (anywhere) or ? (outside text inputs)
      if (
        !pendingDeleteIds.length &&
        !aiModalOpen &&
        ((mod && !e.altKey && (e.key === '/' || e.code === 'Slash')) ||
          (!mod && !e.altKey && e.key === '?' && !inText && !stampSettingsOpen))
      ) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (shortcutsOpen || stampSettingsOpen || aiModalOpen || pendingDeleteIds.length > 0) return;

      // 2. Undo delete buffer: Ctrl/Cmd + Z (outside text inputs)
      if (mod && !e.shiftKey && !e.altKey && key === 'z') {
        if (!undoBufferRef.current || inText) return;
        e.preventDefault();
        triggerAction();
        return;
      }

      // 2b. Add photos via file picker: Ctrl/Cmd + O (works on both empty canvas and active workspace)
      if (mod && !e.shiftKey && !e.altKey && key === 'o') {
        e.preventDefault();
        if (!busy) photoInput.current?.click();
        return;
      }

      if (bulkItems.length === 0) return;

      // 3. Direct Word combined download: Ctrl/Cmd + S
      if (mod && !e.shiftKey && !e.altKey && key === 's') {
        e.preventDefault();
        if (!busy) void handleDownload('docx');
        return;
      }

      // 4. Direct Print selected reports (white A4): Ctrl/Cmd + P
      if (mod && !e.shiftKey && !e.altKey && key === 'p') {
        e.preventDefault();
        if (!busy) void handleDownload('print');
        return;
      }

      // 5. Smart Jump to first incomplete field: Alt + J (anywhere)
      if (!mod && e.altKey && !e.shiftKey && key === 'j') {
        e.preventDefault();
        if (drawerOpen) closeDrawer();
        jumpToFirstIncomplete(bulkItems);
        return;
      }

      // 5b. Rapikan Uraian baris aktif: Alt + R
      if (!mod && e.altKey && !e.shiftKey && key === 'r') {
        if (!active || busy) return;
        e.preventDefault();
        void refineSingleRef.current(active.id, false);
        return;
      }

      // 5c. Rapikan Uraian massal (baris terpilih): Alt + Shift + R
      if (!mod && e.altKey && e.shiftKey && key === 'r') {
        e.preventDefault();
        if (busy) return;
        if (!selected.length) {
          setMessage('Centang kunjungan yang ingin dirapikan terlebih dahulu.', 'warning');
          return;
        }
        void refineBatchRef.current();
        return;
      }

      // 5d. Buka Preset serentak (baris terpilih): Alt + Shift + P
      if (!mod && e.altKey && e.shiftKey && key === 'p') {
        e.preventDefault();
        if (busy) return;
        if (!selected.length) {
          setMessage('Centang kunjungan terlebih dahulu untuk memilih preset serentak.', 'warning');
          return;
        }
        const selectEl = bulkPresetSelectRef.current;
        if (selectEl) {
          selectEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          window.requestAnimationFrame(() => {
            selectEl.focus();
            try {
              (selectEl as HTMLSelectElement & { showPicker?: () => void }).showPicker?.();
            } catch {
              // Browser tanpa dukungan showPicker pada select cukup memfokuskan kontrol
            }
          });
        }
        return;
      }

      // 6. Preview active visit photo: Alt + P (anywhere) or P (outside text inputs when drawer closed)
      if (
        (!mod && e.altKey && !e.shiftKey && key === 'p') ||
        (!mod && !e.altKey && !e.shiftKey && key === 'p' && !inText && !drawerOpen)
      ) {
        if (!active) return;
        e.preventDefault();
        if (drawerOpen && drawerTab === 'Foto') {
          closeDrawer();
        } else {
          openDrawer(active.id, 'Foto');
        }
        return;
      }

      // 7. Preview active A4 report: Alt + A (anywhere)
      if (!mod && e.altKey && !e.shiftKey && key === 'a') {
        if (!active) return;
        e.preventDefault();
        if (drawerOpen && drawerTab === 'Laporan A4') {
          closeDrawer();
        } else {
          openDrawer(active.id, 'Laporan A4');
        }
        return;
      }

      // 8. Request delete confirmation for active/selected rows (works even inside inputs with Ctrl/Cmd + Delete)
      if (
        (mod && !e.altKey && e.key === 'Delete') ||
        (!mod && !e.altKey && !e.shiftKey && e.key === 'Delete' && !inText && !drawerOpen)
      ) {
        if (busy) return;
        e.preventDefault();
        const targets =
          !inText && selected.length > 0 ? selected : active ? [active.id] : [];
        if (targets.length > 0) {
          setPendingDeleteIds(targets);
        }
        return;
      }

      // 9. Toggle selection on active row: Ctrl/Cmd + Space (works even inside inputs!)
      if (mod && !e.altKey && (e.code === 'Space' || e.key === ' ')) {
        if (!active) return;
        e.preventDefault();
        handleToggleSelect(active.id, !selected.includes(active.id));
        return;
      }

      // 10. Move to next/previous visit row: Ctrl/Cmd + Enter (+ Shift for previous) when outside cells
      if (mod && !e.altKey && e.key === 'Enter') {
        if (activeIndex < 0) return;
        e.preventDefault();
        const nextIdx = activeIndex + (e.shiftKey ? -1 : 1);
        if (nextIdx < 0 || nextIdx >= bulkItems.length) return;
        const nextItem = bulkItems[nextIdx];
        setActiveId(nextItem.id);
        if (!drawerOpen) {
          const target = document.querySelector<HTMLElement>(`[data-table-input="date-${nextIdx}"]`);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            target.focus();
          }
        }
        return;
      }

      // 11. Select all visits: Ctrl/Cmd + A (outside text inputs when drawer closed)
      if (mod && !e.shiftKey && !e.altKey && key === 'a' && !inText && !drawerOpen) {
        e.preventDefault();
        setSelected(bulkItems.map((x) => x.id));
        return;
      }

      // 12. Escape: blur input first; otherwise clear selection when no popover/drawer is open
      if (
        !mod &&
        !e.altKey &&
        e.key === 'Escape' &&
        !drawerOpen &&
        !profileOpen &&
        !importMenuOpen &&
        !exportMenuOpen &&
        !document.querySelector('.portal-popover')
      ) {
        if (inText && activeEl instanceof HTMLElement) {
          activeEl.blur();
        } else if (selected.length > 0) {
          e.preventDefault();
          setSelected([]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    shortcutsOpen,
    stampSettingsOpen,
    aiModalOpen,
    pendingDeleteIds.length,
    triggerAction,
    bulkItems,
    busy,
    handleDownload,
    drawerOpen,
    drawerTab,
    closeDrawer,
    openDrawer,
    jumpToFirstIncomplete,
    active,
    activeIndex,
    selected,
    setMessage,
    handleToggleSelect,
    profileOpen,
    importMenuOpen,
    exportMenuOpen,
  ]);

  const handleRevertUraian = useCallback(
    (id: string, explicitPoints?: string) => {
      const points = explicitPoints ?? aiHistoryById[id]?.originalPoints;
      if (points === undefined) return;
      onUpdateBulkItem?.(id, { uraianKegiatan: points });
      setAiHistoryById((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setMessage('Catatan poin awal dikembalikan.', 'success');
    },
    [aiHistoryById, onUpdateBulkItem, setMessage]
  );

  const promptAiAccess = useCallback(
    (reason: 'manual' | 'missing' | 'expired', continuation?: () => void) => {
      pendingAiContinuationRef.current = continuation || null;
      setHasPendingAiAction(Boolean(continuation));
      setAiModalReason(reason);
      setAiModalOpen(true);
    },
    []
  );

  const handleRefineSingleUraian = useCallback(
    async (id: string, regenerate = false) => {
      const item = bulkItems.find((x) => x.id === id);
      if (!item || refiningIds[id]) return;

      const existingHistory = aiHistoryById[id];
      const currentText = (item.uraianKegiatan || '').trim();
      const isSameAsGenerated =
        Boolean(existingHistory) &&
        currentText === (existingHistory?.generatedText || '').trim();

      const sourcePoints =
        (regenerate || isSameAsGenerated) && existingHistory
          ? existingHistory.originalPoints.trim()
          : currentText;

      if (sourcePoints.length < 4) {
        const rowIdx = bulkItems.findIndex((x) => x.id === id);
        if (!drawerOpen && rowIdx >= 0) {
          const el = document.querySelector<HTMLElement>(`[data-table-input="uraian-${rowIdx}"]`);
          el?.focus();
        }
        setMessage(
          'Ketik poin singkat hasil kunjungan terlebih dahulu sebelum dirapikan AI.',
          'warning'
        );
        return;
      }

      const savedAccess = loadAiAccessState();
      if (!savedAccess) {
        promptAiAccess('missing', () => {
          void handleRefineSingleUraian(id, regenerate);
        });
        return;
      }

      const nextSeed =
        (regenerate || isSameAsGenerated) && existingHistory
          ? existingHistory.variationSeed + 1
          : 0;

      setRefiningIds((prev) => ({ ...prev, [id]: true }));
      try {
        const outcome = await refineSingleUraianWithFallback({
          points: sourcePoints,
          activityName: (item.namaKegiatanPerjadin || profile.namaKegiatan || '').trim(),
          location: (destination(item) || item.locationInput || '').trim(),
          dateStr: item.dateStr,
          variationSeed: nextSeed,
        });

        onUpdateBulkItem?.(id, { uraianKegiatan: outcome.uraian });
        setAiHistoryById((prev) => ({
          ...prev,
          [id]: {
            originalPoints: sourcePoints,
            generatedText: outcome.uraian,
            source: outcome.source,
            presetGroupLabel: outcome.presetGroupLabel,
            variationSeed: nextSeed,
          },
        }));

        if (outcome.source === 'ai') {
          setMessage(`Uraian dirapikan dengan AI (${outcome.wordCount} kata).`, 'success', {
            actionLabel: 'Urungkan',
            onAction: () => handleRevertUraian(id, sourcePoints),
          });
        } else {
          setMessage(
            `Layanan AI sedang tidak tersedia. Uraian diisi preset "${
              outcome.presetGroupLabel || 'Standar'
            }".`,
            'warning',
            {
              actionLabel: 'Urungkan',
              onAction: () => handleRevertUraian(id, sourcePoints),
            }
          );
        }
      } catch (err) {
        if (err instanceof AiAuthRequiredError) {
          setAiAccess(null);
          promptAiAccess(err.reason, () => {
            void handleRefineSingleUraian(id, regenerate);
          });
          return;
        }
        setMessage(
          err instanceof Error ? err.message : 'Gagal merapikan uraian.',
          'error'
        );
      } finally {
        setRefiningIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    },
    [
      bulkItems,
      refiningIds,
      aiHistoryById,
      drawerOpen,
      profile.namaKegiatan,
      onUpdateBulkItem,
      setMessage,
      handleRevertUraian,
      promptAiAccess,
    ]
  );

  const handleRefineBatchSelected = useCallback(async () => {
    if (!selected.length || batchRefining) return;
    const chosen = bulkItems.filter((x) => selected.includes(x.id));
    if (!chosen.length) return;

    const prepared = chosen
      .map((item) => {
        const hist = aiHistoryById[item.id];
        const curr = (item.uraianKegiatan || '').trim();
        const points =
          hist && curr === hist.generatedText.trim() ? hist.originalPoints.trim() : curr;
        return { item, points, prevText: item.uraianKegiatan || '' };
      })
      .filter((entry) => entry.points.length >= 4);

    const skippedEmptyCount = chosen.length - prepared.length;

    if (!prepared.length) {
      setMessage(
        'Ketik poin singkat pada kunjungan terpilih terlebih dahulu sebelum merapikan dengan AI.',
        'warning'
      );
      return;
    }

    const savedAccess = loadAiAccessState();
    if (!savedAccess) {
      promptAiAccess('missing', () => {
        void handleRefineBatchSelected();
      });
      return;
    }

    setBatchRefining(true);
    setRefiningIds((prev) => {
      const next = { ...prev };
      prepared.forEach((p) => {
        next[p.item.id] = true;
      });
      return next;
    });

    try {
      const CHUNK_SIZE = 12;
      let usedFallback = false;
      const historyPatch: Record<string, UraianAiHistoryEntry> = {};

      for (let offset = 0; offset < prepared.length; offset += CHUNK_SIZE) {
        const chunk = prepared.slice(offset, offset + CHUNK_SIZE);
        const batchOut = await refineBatchUraianWithFallback(
          chunk.map((c) => ({
            id: c.item.id,
            points: c.points,
            activityName: (c.item.namaKegiatanPerjadin || profile.namaKegiatan || '').trim(),
            location: (destination(c.item) || c.item.locationInput || '').trim(),
            dateStr: c.item.dateStr,
          }))
        );

        if (batchOut.source === 'preset-fallback') {
          usedFallback = true;
        }

        const resultMap = new Map(batchOut.results.map((r) => [r.id, r]));
        chunk.forEach((c) => {
          const res = resultMap.get(c.item.id);
          if (!res) return;
          onUpdateBulkItem?.(c.item.id, { uraianKegiatan: res.uraian });
          historyPatch[c.item.id] = {
            originalPoints: c.points,
            generatedText: res.uraian,
            source: batchOut.source,
            presetGroupLabel: res.presetGroupLabel,
            variationSeed: (aiHistoryById[c.item.id]?.variationSeed || 0) + 1,
          };
        });
      }

      setAiHistoryById((prev) => ({ ...prev, ...historyPatch }));

      const revertBatch = () => {
        prepared.forEach((p) => {
          onUpdateBulkItem?.(p.item.id, { uraianKegiatan: p.points });
        });
        setAiHistoryById((prev) => {
          const next = { ...prev };
          prepared.forEach((p) => {
            delete next[p.item.id];
          });
          return next;
        });
        setMessage(`Catatan poin awal untuk ${prepared.length} laporan dikembalikan.`, 'success');
      };

      const skipNote = skippedEmptyCount > 0 ? ` (${skippedEmptyCount} baris kosong dilewati)` : '';
      if (usedFallback) {
        setMessage(
          `Layanan AI sedang tidak tersedia. ${prepared.length} uraian diisi menggunakan preset cadangan${skipNote}.`,
          'warning',
          {
            actionLabel: 'Urungkan',
            onAction: revertBatch,
          }
        );
      } else {
        setMessage(
          `${prepared.length} uraian kunjungan berhasil dirapikan dengan AI${skipNote}.`,
          'success',
          {
            actionLabel: 'Urungkan',
            onAction: revertBatch,
          }
        );
      }
    } catch (err) {
      if (err instanceof AiAuthRequiredError) {
        setAiAccess(null);
        promptAiAccess(err.reason, () => {
          void handleRefineBatchSelected();
        });
        return;
      }
      setMessage(
        err instanceof Error ? err.message : 'Gagal merapikan uraian terpilih.',
        'error'
      );
    } finally {
      setBatchRefining(false);
      setRefiningIds((prev) => {
        const next = { ...prev };
        prepared.forEach((p) => {
          delete next[p.item.id];
        });
        return next;
      });
    }
  }, [
    selected,
    batchRefining,
    bulkItems,
    aiHistoryById,
    profile.namaKegiatan,
    onUpdateBulkItem,
    setMessage,
    promptAiAccess,
  ]);

  refineSingleRef.current = handleRefineSingleUraian;
  refineBatchRef.current = handleRefineBatchSelected;

  const applyBulkUraian = (val: string) => {
    if (!val || !selected.length) return;
    if (val.startsWith('group:')) {
      const groupId = val.replace('group:', '');
      const grp = URAIAN_VARIATION_GROUPS.find((g) => g.id === groupId);
      if (grp && grp.variations.length) {
        const chosen = bulkItems.filter((x) => selected.includes(x.id));
        chosen.forEach((item, idx) => {
          const text = grp.variations[idx % grp.variations.length];
          onUpdateBulkItem?.(item.id, { uraianKegiatan: text });
        });
        setMessage(
          `Uraian ${chosen.length} laporan terpilih diisi variasi "${grp.label}".`,
          'success'
        );
      }
    } else {
      const preset = URAIAN_PRESETS.find((p) => p.id === val);
      if (preset) {
        selected.forEach((id) => onUpdateBulkItem?.(id, { uraianKegiatan: preset.text }));
        setMessage(`Uraian ${selected.length} laporan terpilih diisi "${preset.label}".`, 'success');
      }
    }
  };

  const scopeLabel = selected.length
    ? `${selected.length} laporan dipilih`
    : `Semua ${bulkItems.length} laporan`;

  return (
    <MotionConfig reducedMotion="user">
      <div className="laper-shell">
      <WinterAtmosphere
        enabled={isWinter}
        theme={theme}
        hasData={bulkItems.length > 0}
        paused={busy}
        reducedMotion={reducedMotion}
      />
      {/* Hidden file inputs */}
      <input
        ref={replacementInput}
        type="file"
        hidden
        accept="image/*"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          const id = replacementIdRef.current || active?.id;
          replacementIdRef.current = undefined;
          e.target.value = '';
          if (!file || !id) return;
          setBusy(true);
          try {
            await onReplacePhoto(id, file);
            setMessage('Foto dokumentasi berhasil diperbarui.', 'success');
          } catch {
            setMessage('Foto gagal diganti. Periksa format file gambar Anda.', 'error');
          } finally {
            setBusy(false);
          }
        }}
      />

      <input
        ref={photoInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        multiple
        hidden
        onChange={(e) => {
          void addPhotosOnly(e.target.files);
          e.target.value = '';
        }}
      />

      <input
        ref={importInput}
        type="file"
        accept=".xlsx,.xls,.csv"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          setImportMenuOpen(false);
          if (!f) return;
          setBusy(true);
          setProgress('Membaca file Excel / CSV…');
          try {
            const ok = await onImportSpreadsheet?.(f);
            setMessage(
              ok
                ? 'Data Excel/CSV dimuat. Periksa dan lengkapi baris yang masih kurang.'
                : 'Impor gagal. Periksa format file dan kolomnya.',
              ok ? 'warning' : 'error'
            );
          } finally {
            setBusy(false);
            setProgress('');
          }
        }}
      />

      <AppHeader
        profile={profile}
        onChangeProfile={setProfile}
        profileOpen={profileOpen}
        onToggleProfile={setProfileOpen}
        onOpenStampSettings={() => setStampSettingsOpen(true)}
        stampSummary={
          globalStampEnabled
            ? `${activeStyleDef.name} · ${activeStampPresetName}`
            : 'Nonaktif · Semua pakai foto asli'
        }
        onOpenAiAccess={() => promptAiAccess('manual')}
        aiAccessActive={Boolean(aiAccess)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        winterEnabled={isWinter}
        onToggleWinter={toggleWinter}
        profileNameInputRef={profileNameInputRef}
      />

      <main className="workspace-container" id="workspace-main">
        <AnimatePresence initial={false}>
          {bulkItems.length === 0 && !profile.nama.trim() && (
            <motion.div
              key="onboarding-hint"
              className="onboarding-hint onboarding-hint-centered"
              role="note"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, height: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }}
              transition={snappySpring}
            >
              <div className="onboarding-hint-copy">
                <UserRound size={16} aria-hidden="true" />
                <span>
                  <strong>Identitas pelaksana belum diisi.</strong> Simpan sekali di browser agar otomatis terisi di semua laporan.
                </span>
              </div>
              <motion.button
                type="button"
                className="btn-secondary btn-sm"
                whileTap={tactileTap}
                onClick={() => {
                  setProfileOpen(true);
                  window.requestAnimationFrame(() => profileNameInputRef.current?.focus());
                }}
              >
                Isi profil <ArrowRight size={14} aria-hidden="true" />
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Persistent Session Context Bar: centered in State 0, unfurls symmetrically left & right to full width in State >= 1 */}
        <div ref={sessionStageRef} className="session-bar-stage">
          <SessionContextBar
            profile={profile}
            onChangeProfile={setProfile}
            activityInputRef={activityInputRef}
            onTabToFirstRow={() => {
              if (!bulkItems.length) return false;
              const firstDate = document.querySelector<HTMLElement>('[data-table-input="date-0"]');
              if (!firstDate) return false;
              setActiveId(bulkItems[0].id);
              firstDate.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              firstDate.focus();
              return true;
            }}
            highlightActivity={showValidation && bulkItems.length > 0}
            compact={bulkItems.length === 0}
            anticipating={anticipating}
            trackWidth={sessionTrackWidth}
            winterEnabled={isWinter}
            theme={theme}
            reducedMotion={reducedMotion}
          />
        </div>

        {bulkItems.length === 0 ? (
          <ProgressiveEmptyCanvas
            onUploadFiles={(files) => void uploadMixedFiles(files)}
            onDownloadTemplate={onDownloadExcelTemplate}
            busy={busy}
            anticipating={anticipating}
            progress={progress}
            winterEnabled={isWinter}
            theme={theme}
            reducedMotion={reducedMotion}
          />
        ) : (
          <div className="active-workspace">
            <AnimatePresence>
              {busy && progress && (
                <motion.div
                  key="busy-banner"
                  className="busy-banner"
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, y: -8, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.99 }}
                  transition={snappySpring}
                >
                  <Loader2 size={16} className="spin-icon" aria-hidden="true" />
                  <span>{progress}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Action & Readiness Bar (Choreographed Stagger Entry) */}
            <motion.div
              className="action-readiness-bar"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...macroSpring, delay: 0.1 }}
            >
              <div className="bar-group-left">
                <motion.button
                  type="button"
                  className="btn-secondary"
                  disabled={busy}
                  title="Tambah foto kunjungan (Ctrl+O)"
                  whileTap={tactileTap}
                  onClick={() => photoInput.current?.click()}
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>Tambah foto</span>
                </motion.button>

                <motion.button
                  ref={importTriggerRef}
                  type="button"
                  className="btn-secondary"
                  disabled={busy}
                  aria-expanded={importMenuOpen}
                  aria-haspopup="menu"
                  whileTap={tactileTap}
                  onClick={() => setImportMenuOpen((prev) => !prev)}
                >
                  <FileSpreadsheet size={16} aria-hidden="true" />
                  <span>Impor Excel</span>
                  <ChevronDown size={14} aria-hidden="true" />
                </motion.button>

                <PortalPopover
                  open={importMenuOpen}
                  anchorRef={importTriggerRef}
                  onClose={() => setImportMenuOpen(false)}
                  minWidth={300}
                  maxWidth={340}
                  className="menu-popover"
                  role="menu"
                  ariaLabel="Menu impor Excel atau CSV"
                >
                  <div className="menu-popover-body">
                    <p className="menu-popover-desc">
                      Impor jadwal kunjungan dari Excel/CSV menjadi draf; foto bisa disusulkan kapan saja.
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      className="btn-primary btn-full"
                      onClick={() => {
                        setImportMenuOpen(false);
                        importInput.current?.click();
                      }}
                    >
                      <FileSpreadsheet size={15} aria-hidden="true" />
                      <span>Pilih file Excel / CSV</span>
                    </button>
                    {onDownloadExcelTemplate && (
                      <button
                        type="button"
                        role="menuitem"
                        className="btn-secondary btn-full"
                        onClick={() => {
                          setImportMenuOpen(false);
                          onDownloadExcelTemplate();
                        }}
                      >
                        <Download size={15} aria-hidden="true" />
                        <span>Unduh template Excel</span>
                      </button>
                    )}
                    <span className="menu-popover-foot">Format didukung: .xlsx, .xls, .csv</span>
                  </div>
                </PortalPopover>
              </div>

              {/* Live Readiness Progress Bar */}
              <div className={`readiness-meter ${allReady ? 'is-complete' : ''}`}>
                <ReadinessFrostSparkles enabled={isWinter} active={allReady} />
                <div className="readiness-meter-top">
                  <span className="readiness-count">
                    {allReady ? (
                      <>
                        <motion.span
                          key="all-ready-check"
                          className="ready-check-wrap"
                          initial={{ scale: 0.45, rotate: -18 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={snappySpring}
                        >
                          <CheckCircle2 size={15} className="ready-check-icon" aria-hidden="true" />
                        </motion.span>
                        <strong>Semua {bulkItems.length} laporan siap diunduh</strong>
                      </>
                    ) : (
                      <>
                        <strong>{readyCount}</strong> dari <strong>{bulkItems.length}</strong> laporan siap
                      </>
                    )}
                  </span>
                  {!allReady && (
                    <button
                      type="button"
                      className="btn-jump-incomplete"
                      onClick={() => jumpToFirstIncomplete(bulkItems)}
                    >
                      <span>Lompat ke yang belum lengkap</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <div
                  className="readiness-track"
                  role="progressbar"
                  aria-valuenow={readyCount}
                  aria-valuemin={0}
                  aria-valuemax={bulkItems.length}
                  aria-label="Progres kelengkapan laporan"
                >
                  <motion.div
                    className="readiness-fill"
                    initial={false}
                    animate={{ width: `${readyPercent}%` }}
                    transition={snappySpring}
                  />
                </div>
              </div>

              {/* Preview & Split Export CTA */}
              <div className="bar-group-right">
                <motion.button
                  type="button"
                  className="btn-secondary"
                  disabled={!active}
                  whileTap={tactileTap}
                  onClick={(e) => active && openDrawer(active.id, 'Foto', e.currentTarget)}
                >
                  <PanelRightOpen size={16} aria-hidden="true" />
                  <span>Pratinjau &amp; Detail</span>
                </motion.button>

                <div className="split-export-group">
                  <motion.button
                    type="button"
                    className={`btn-primary split-main ${allReady ? 'is-ready-cta' : ''} ${isWinter ? 'has-winter-puff' : ''}`}
                    disabled={busy || !bulkItems.length}
                    whileTap={tactileTap}
                    onMouseEnter={(e) => {
                      if (!isWinter || reducedMotion) return;
                      const rc = e.currentTarget.getBoundingClientRect();
                      dispatchSnowPuff(rc.right - 20, rc.top, { count: 6 });
                    }}
                    onClick={() => void handleDownload('docx')}
                  >
                    <ButtonSnowPuff enabled={isWinter} compact />
                    <Download size={16} aria-hidden="true" />
                    <span>
                      Unduh Word{selected.length ? ` (${selected.length})` : ''}
                    </span>
                  </motion.button>
                  <motion.button
                    ref={exportTriggerRef}
                    type="button"
                    className={`btn-primary split-chevron ${allReady ? 'is-ready-cta' : ''}`}
                    disabled={busy || !bulkItems.length}
                    aria-expanded={exportMenuOpen}
                    aria-haspopup="menu"
                    aria-label="Opsi ekspor lainnya (ZIP dan Cetak)"
                    whileTap={tactileTap}
                    onClick={() => setExportMenuOpen((prev) => !prev)}
                  >
                    <ChevronDown size={16} aria-hidden="true" />
                  </motion.button>
                </div>

                <PortalPopover
                  open={exportMenuOpen}
                  anchorRef={exportTriggerRef}
                  onClose={() => setExportMenuOpen(false)}
                  align="end"
                  minWidth={250}
                  maxWidth={280}
                  className="menu-popover"
                  role="menu"
                  ariaLabel="Pilihan ekspor dan cetak"
                >
                  <div className="menu-popover-list">
                    <button
                      type="button"
                      role="menuitem"
                      className="menu-list-item"
                      disabled={busy || !bulkItems.length}
                      onClick={() => void handleDownload('docx')}
                    >
                      <Download size={15} aria-hidden="true" />
                      <div>
                        <strong>Word gabungan (.docx)</strong>
                        <small>Satu file berisi seluruh laporan</small>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="menu-list-item"
                      disabled={busy || !bulkItems.length}
                      onClick={() => void handleDownload('zip')}
                    >
                      <FolderArchive size={15} aria-hidden="true" />
                      <div>
                        <strong>ZIP Word terpisah (.zip)</strong>
                        <small>Satu file .docx per kunjungan</small>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="menu-list-item"
                      disabled={busy || !selected.length}
                      onClick={() => void handleDownload('print')}
                    >
                      <Printer size={15} aria-hidden="true" />
                      <div>
                        <strong>Cetak laporan terpilih</strong>
                        <small>
                          {selected.length
                            ? `Cetak ${selected.length} laporan yang dicentang`
                            : 'Centang laporan di daftar dahulu'}
                        </small>
                      </div>
                    </button>
                    <div className="menu-scope-footer">Cakupan aktif: {scopeLabel}</div>
                  </div>
                </PortalPopover>
              </div>
            </motion.div>

            {/* Contextual Selection Toolbar */}
            <AnimatePresence initial={false}>
              {selected.length > 0 && (
                <motion.div
                  key="selection-bar"
                  className="selection-bar-wrap"
                  initial={{ opacity: 0, height: 0, y: -6 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -6 }}
                  transition={smoothTween}
                  style={{ overflow: 'hidden' }}
                >
                  <div className="selection-bar" role="region" aria-label="Aksi kunjungan terpilih">
                    <div className="selection-count-chip">
                      <strong>{selected.length}</strong> kunjungan dipilih
                    </div>

                    <div className="selection-bulk-uraian">
                      <motion.button
                        type="button"
                        className="btn-selection-ai"
                        disabled={busy || batchRefining}
                        whileTap={tactileTap}
                        title="Rapikan Uraian untuk seluruh kunjungan terpilih (Alt+Shift+R)"
                        onClick={() => void handleRefineBatchSelected()}
                      >
                        {batchRefining ? (
                          <Loader2 size={14} className="spin-icon" aria-hidden="true" />
                        ) : (
                          <Sparkles size={14} aria-hidden="true" />
                        )}
                        <span>Rapikan Uraian ({selected.length})</span>
                      </motion.button>

                      <div className="selection-preset-wrap">
                        <select
                          ref={bulkPresetSelectRef}
                          aria-label="Isi uraian serentak dengan preset untuk laporan terpilih"
                          title="Preset serentak (Alt+Shift+P)"
                          value=""
                          disabled={busy || batchRefining}
                          onChange={(e) => applyBulkUraian(e.target.value)}
                        >
                          <option value="">Preset serentak…</option>
                          <optgroup label="Variasi Otomatis (Konteks Sama, Narasi Berbeda)">
                            {URAIAN_VARIATION_GROUPS.map((g) => (
                              <option key={g.id} value={`group:${g.id}`}>
                                {g.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Pengawasan Lapangan">
                            {URAIAN_PRESETS.filter((p) => p.category === 'pengawasan').map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Pendataan Lapangan">
                            {URAIAN_PRESETS.filter((p) => p.category === 'pendataan').map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                    </div>

                    <div className="selection-actions">
                      <motion.button
                        type="button"
                        className="btn-danger-ghost btn-sm"
                        disabled={busy}
                        whileTap={tactileTap}
                        onClick={() => setPendingDeleteIds([...selected])}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Hapus ({selected.length})</span>
                      </motion.button>
                      <motion.button
                        type="button"
                        className="btn-ghost btn-sm"
                        whileTap={tactileTap}
                        onClick={() => setSelected([])}
                      >
                        <X size={14} aria-hidden="true" />
                        <span>Batal pilih</span>
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main Spreadsheet (Desktop) / Stacked Cards (Mobile) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...macroSpring, delay: 0.12 }}
            >
              <VisitSpreadsheet
                rows={bulkItems}
                activeId={active?.id || ''}
                selected={selected}
                busy={busy}
                showValidation={showValidation}
                locationOptions={locationOptions}
                sortState={sortState}
                onSort={handleSort}
                getMissingReason={getMissingReason}
                onToggleSelect={handleToggleSelect}
                onToggleSelectAll={(checked) =>
                  setSelected(checked ? bulkItems.map((x) => x.id) : [])
                }
                onFocusRow={setActiveId}
                onOpenDrawer={openDrawer}
                onChooseReplacement={chooseReplacement}
                onUpdateItem={(id, patch, resolve) => onUpdateBulkItem?.(id, patch, resolve)}
                onPresetNotice={(msg, tone = 'success') => setMessage(msg, tone)}
                refiningIds={refiningIds}
                aiHistoryById={aiHistoryById}
                onRefineUraian={(id, regenerate) => void handleRefineSingleUraian(id, regenerate)}
                onRevertUraian={(id) => handleRevertUraian(id)}
                winterEnabled={isWinter}
                theme={theme}
                reducedMotion={reducedMotion}
              />
            </motion.div>

            {/* Mobile Sticky Bottom Action Bar (Thumb Zone) */}
            <div className={`mobile-bottom-bar ${allReady ? 'is-complete' : ''}`} role="region" aria-label="Aksi cepat mobile">
              <div className="mobile-bottom-progress">
                <span className="mobile-bottom-ratio">
                  {readyCount}/{bulkItems.length} siap
                </span>
                <div className="readiness-track is-thin">
                  <motion.div
                    className="readiness-fill"
                    initial={false}
                    animate={{ width: `${readyPercent}%` }}
                    transition={snappySpring}
                  />
                </div>
              </div>
              {allReady ? (
                <motion.button
                  type="button"
                  className="btn-primary is-ready-cta"
                  disabled={busy}
                  whileTap={tactileTap}
                  onClick={() => void handleDownload('docx')}
                >
                  <Download size={16} aria-hidden="true" />
                  <span>Unduh Word</span>
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  className="btn-primary"
                  disabled={busy}
                  whileTap={tactileTap}
                  onClick={() => jumpToFirstIncomplete(bulkItems)}
                >
                  <span>Lengkapi berikutnya</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </motion.button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Collapsible Slide-over Drawer (Default Closed) */}
      <VisitDrawer
        open={drawerOpen}
        item={active}
        activeIndex={activeIndex}
        totalCount={bulkItems.length}
        tab={drawerTab}
        onChangeTab={setDrawerTab}
        onClose={closeDrawer}
        onPrev={() => {
          if (activeIndex > 0) setActiveId(bulkItems[activeIndex - 1].id);
        }}
        onNext={() => {
          if (activeIndex < bulkItems.length - 1) setActiveId(bulkItems[activeIndex + 1].id);
        }}
        onRemove={(id) => setPendingDeleteIds([id])}
        onChooseReplacement={chooseReplacement}
        onOpenStampSettings={() => setStampSettingsOpen(true)}
        onUpdate={(patch, resolve) => active && onUpdateBulkItem?.(active.id, patch, resolve)}
        onPresetNotice={(msg) => setMessage(msg, 'success')}
        isRefiningUraian={Boolean(active && refiningIds[active.id])}
        uraianAiHistory={active ? aiHistoryById[active.id] : undefined}
        onRefineUraian={(regenerate) => active && void handleRefineSingleUraian(active.id, regenerate)}
        onRevertUraian={() => active && handleRevertUraian(active.id)}
        locationOptions={locationOptions}
        activeStyleDef={activeStyleDef}
        photoSrc={photoSrc}
        photoLoading={photoLoading}
        reportItem={active ? buildReport(active) : null}
        missingReason={active ? getMissingReason(active) : ''}
        busy={busy}
      />

      {/* Photostamp Settings Modal */}
      <PhotostampSettingsModal
        isOpen={stampSettingsOpen}
        onClose={() => setStampSettingsOpen(false)}
        currentConfig={active ? buildStampConfig(active) : globalStampConfig}
        globalStampEnabled={globalStampEnabled}
        activeItem={active}
        onSave={(settings) => {
          onUpdateGlobalStampConfig?.(settings);
          const globalChanged = settings.stampEnabled !== globalStampEnabled;
          if (globalChanged) {
            void onToggleGlobalStampEnabled?.(settings.stampEnabled);
          }

          if (!settings.stampEnabled) {
            setMessage(
              'Photostamp dinonaktifkan untuk seluruh laporan. Kunjungan tertentu tetap bisa diberi stempel lewat Pratinjau.',
              'warning'
            );
            return;
          }

          const pName =
            STAMP_THEME_PRESETS.find((p) => p.id === settings.themePreset)?.name || 'Kustom';
          const sName =
            STAMP_STYLES.find((s) => s.id === settings.stampStyle)?.name || 'Stempel';
          setMessage(
            globalChanged
              ? `Photostamp diaktifkan untuk seluruh laporan: ${sName} (${pName}).`
              : `Gaya photostamp disimpan: ${sName} (${pName}).`,
            'success'
          );
        }}
      />

      {/* Keyboard Shortcuts Help Modal */}
      <ShortcutHelpModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Team AI Access Code Modal */}
      <AiAccessModal
        open={aiModalOpen}
        access={aiAccess}
        reason={aiModalReason}
        hasPendingAction={hasPendingAiAction}
        onClose={() => {
          setAiModalOpen(false);
          pendingAiContinuationRef.current = null;
          setHasPendingAiAction(false);
        }}
        onVerified={(verified) => {
          setAiAccess(verified);
          setAiModalOpen(false);
          const cont = pendingAiContinuationRef.current;
          pendingAiContinuationRef.current = null;
          setHasPendingAiAction(false);
          if (cont) {
            cont();
          } else {
            setMessage('Akses AI aktif di browser ini.', 'success');
          }
        }}
        onRevoked={() => {
          setAiAccess(null);
          setMessage('Akses AI dihapus dari browser ini.', 'warning');
        }}
      />

      {/* Styled Delete Confirmation Modal */}
      <ConfirmDeleteModal
        items={pendingDeleteItems}
        onCancel={() => setPendingDeleteIds([])}
        onConfirm={() => {
          const ids = pendingDeleteIds;
          setPendingDeleteIds([]);
          removeWithUndo(ids);
        }}
      />

      {/* Magnetic Full-Window Drop Overlay */}
      <MagneticDropOverlay visible={dragActive} />

      {/* Permanently Mounted Floating Toast Container */}
      <ToastViewport
        notice={notice}
        paused={noticePaused}
        onDismiss={dismiss}
        onAction={triggerAction}
        onPause={pause}
        onResume={resume}
      />
      </div>
    </MotionConfig>
  );
}
