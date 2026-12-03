# Motion Blueprint — Laper (Framer Motion)

Status: Finalized (hasil sesi `grill-with-docs` · 2 Desember 2026).
Acuan: [ADR.md](ADR.md) · [GLOSSARY.md](GLOSSARY.md) · Skill `framer-motion-animator`.

---

## 1. Fondasi Global (`src/motionPresets.ts`)
- Seluruh aplikasi dibungkus `<MotionConfig reducedMotion="user">` dan `<LayoutGroup id="laper-workspace">`.
- Konstanta performa: `SMART_MOTION_ROW_THRESHOLD = 20` (stagger & FLIP penuh untuk `≤ 20` baris; disederhanakan untuk `> 20` baris).
- Preset fisika terpusat:
  - `macroSpring`: `{ type: 'spring', stiffness: 260, damping: 26, mass: 0.9 }` (morph State 0↔1, drawer, modal).
  - `snappySpring`: `{ type: 'spring', stiffness: 460, damping: 32 }` (tab pill, tombol, status pill, toast).
  - `rowSpring`: `{ type: 'spring', stiffness: 380, damping: 30 }` (baris tabel masuk/keluar/FLIP).
  - `smoothTween`: `{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }` (fade backdrop, progress, loading).

## 2. Peta Implementasi per Komponen

| Komponen | Animasi & Koreografi |
| --- | --- |
| **`SessionContextBar.tsx`** | `motion.section` dengan `layoutId="session-context-bar"` & `layout` (`macroSpring`). Saat State 0 memulai upload (`anticipating`), sedikit menyempit (`scaleX: 0.94, scaleY: 0.98`) selama ~`250ms` sebelum mekar melebar penuh ke workspace. Saat kembali ke 0 data, morph mundur mulus ke lebar tengah. |
| **`ProgressiveEmptyCanvas.tsx`** | `Hero Dropzone` memiliki hover lift lembut pada ikon upload (`UploadCloud`), bereaksi terhadap drag, dan menampilkan **Loading Bridge** animatif (spinner + pesan progres) saat `busy` sebelum bertransisi keluar (`exit: { opacity: 0, scale: 0.96, y: 12 }`). |
| **`PerjadinWorkspace.tsx`** | `LayoutGroup` + `AnimatePresence` mengelola transisi State 0 ↔ State ≥1 (termasuk jeda anticipation `250ms` hanya saat `bulkItems.length === 0`), stagger masuk Action Bar & Spreadsheet, `AnimatePresence` untuk Selection Bar expand/collapse, spring `readiness-fill` + selebrasi 100%, serta `whileTap` pada CTA utama. |
| **`VisitSpreadsheet.tsx`** | `AnimatePresence initial={false}` + `motion.tr` (`layout={enableRowFlip ? 'position' : false}`) untuk: (1) slide-in + kilau tipis baris baru/Undo, (2) slide-out + fade saat hapus + FLIP baris bawah naik mulus, (3) FLIP reorder saat sortir Tanggal/Lokasi, (4) **Cell Fill Flash** saat `Ctrl+D` Fill Down atau Preset diterapkan, (5) morph pil status `Lengkapi` ↔ `Siap` + check pop, (6) `whileTap` pada thumbnail, tombol pensil, dan Preset. |
| **`VisitDrawer.tsx`** | `AnimatePresence` backdrop fade + spring slide-in/out dari kanan; **Sliding Tab Pill** (`layoutId="drawer-active-tab"`) pada tab `Foto` · `Laporan A4` · `Detail Lanjutan`; **Directional Content Slide** (`x: ±28`) saat menekan `Sebelumnya`/`Berikutnya` atau `←`/`→`. |
| **`ConfirmDeleteModal.tsx` & `ShortcutHelpModal.tsx` & `PhotostampSettingsModal.tsx`** | `AnimatePresence` backdrop fade + spring scale/slide pop-in/out. |
| **`MagneticDropOverlay.tsx`** | `AnimatePresence` fade + kartu tengah spring pop & ikon cloud *magnetic pulse* lembut saat menyeret file di atas jendela. |
| **`ToastViewport.tsx` & `useNotice.ts`** | `AnimatePresence` spring slide-in/out dari kanan bawah + **Toast Countdown Bar** (animasi linear sesuai `durationMs` 3500ms / 8000ms Undo, berhenti saat hover/`focus-within`). |

## 3. Gerbang Verifikasi
- `npm run build` (`tsc && vite build`) & `git diff --check`.
- Pastikan tidak ada clipping popover (`PortalPopover`), focus trap Drawer/Modal tetap utuh, keyboard shortcut tetap responsif, dan `<MotionConfig reducedMotion="user">` aktif.
