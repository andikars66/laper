# Blueprint Desain & Implementasi — Laper Redesign

Acuan lengkap hasil `grill-with-docs` (merangkum [ADR.md](ADR.md) dan [GLOSSARY.md](GLOSSARY.md)).

## 1. Arsitektur Informasi & Alur Layar

### A. Header Aplikasi Ringkas (Selalu Tampil, Tanpa Navbar Berat)
Satu baris bersih di puncak aplikasi (tinggi ~60px, sticky ringan saat scroll):
- **Kiri:** Identitas ringkas `Laper` + subjudul/status singkat (`Laporan Perjadin Cepat`).
- **Kanan (kontrol utilitas):**
  1. **Smart Profile Pill** — menampilkan inisial + nama pelaksana (`Budi Santoso, S.ST`) bila sudah diisi, atau pil beraksen amber halus (`Lengkapi profil pegawai`) bila kosong. Klik membuka popover/dialog edit `Nama lengkap & gelar`, `Jabatan`, `Asal Satker` (tersimpan di `localStorage`).
  2. **Tombol Pengaturan Photostamp** (ikon gear/sliders) — membuka modal konfigurasi stempel.
  3. **Toggle Tema (Light / Dark)** — ikon matahari/bulan dengan transisi halus, tersimpan di `localStorage` (`laper_theme`).

### B. State 1: Progressive Canvas (Saat 0 Kunjungan)
Halaman berfokus pada **satu kanvas tengah yang lapang** (max-width ~760px, tanpa toolbar kosong dan tanpa panel kanan mati):
1. **Inline Session Bar (Ringkas):** Pengguna boleh langsung mengisi `Nama Kegiatan` & `Nomor/Tanggal ST` opsional di sini, atau lewati dan langsung unggah file.
2. **Hero Dropzone Card:** Area drop modern dengan border dashed ramah, ikon visual bersih, judul **"Mulai dari foto lapangan atau Excel"**, penjelasan singkat 1 baris, 1 CTA utama cerah (**Pilih foto atau Excel/CSV**), serta tautan sekunder **Unduh template Excel** dan catatan privasi *"100% diproses lokal di browser"*.
3. Begitu 1+ foto atau Excel/CSV masuk, kanvas bertransisi halus ke **State 2 (Active Spreadsheet Workspace)**.

### C. State 2: Active Spreadsheet Workspace (≥1 Kunjungan)
Urutan dari atas ke bawah:
1. **Inline Session Bar:** 1 baris rapi berisi input langsung `Nama Kegiatan`, plus kontrol `Nomor ST` & `Tanggal ST` (bisa langsung diketik atau di-toggle chip opsional). Jika kosong saat pengguna menekan Unduh, bar ini otomatis disorot dan input `Nama Kegiatan` langsung difokuskan.
2. **Action & Readiness Bar (Toolbar Terpadu):**
   - **Kiri (Tambah Bahan):** `+ Tambah foto` (sekunder bersih), menu `Impor Excel` (custom popover yang auto-close saat klik luar / pilih aksi, memuat Unduh template + Pilih file Excel/CSV).
   - **Tengah (Progress Bar Kesiapan Live):** Pill/bar progres `X dari Y siap` dengan track yang terisi mulus. Jika masih ada yang belum lengkap, tampilkan tombol aksi cepat **`Lompat ke yang belum lengkap`** (scroll & fokus kursor ke field kosong pertama). Saat `100%` siap, bar berubah hijau emerald dengan micro-celebration centang halus.
   - **Kanan (Preview & Ekspor):**
     - Tombol **`Pratinjau & Detail`** (ikon panel kanan, membuka Slide-over Drawer untuk kunjungan aktif).
     - **Split Export Button** (CTA utama cerah): klik utama menjalankan **`Unduh Word (.docx)`** (atau `Unduh Word (N)` saat ada seleksi); klik chevron di sisi kanan membuka popover untuk **`ZIP Word terpisah (.zip)`**, **`Cetak pilihan`**, dan info cakupan.
3. **Contextual Selection Bar (Muncul mulus saat ≥1 baris dicentang):**
   - Menampilkan `N dipilih`, pemilih cepat **Isi uraian serentak (Variasi Otomatis / Preset)** yang menonjol, tombol **`Hapus N terpilih`** (merah destruktif, mendukung Undo 5 detik), dan **`Batal pilih`**.
4. **Spreadsheet Horizontal (Full Width 100%):**
   - Kolom desktop:
     1. **Checkbox** (`40px`) — pilih semua / pilih baris.
     2. **Dokumentasi** (`180px–210px`) — thumbnail aksi `56×56px` (klik khusus ganti/tambah foto; draf kosong menampilkan badge `Tambah foto` yang ramah) + nama file + indikator badge kecil jika photostamp dimatikan (`Asli`).
     3. **Tanggal / Hari** (`168px`) — input tanggal type-able + tombol kalender dalam box + pill nama hari di bawahnya.
     4. **Lokasi** (`230px–270px`) — combobox autocomplete wilayah (Kecamatan/Desa/SLS/SubSLS) dengan feedback status valid/peringatan jelas.
     5. **Uraian Kegiatan** (`minmax(280px, 1fr)` — kolom fleksibel terluas) — **Compact Auto-Expand Cell**: textarea ringkas 2 baris saat idle, otomatis melebar saat difokuskan/diketik, dengan tombol preset/variasi cepat tepat di sudut kanan atas sel (buka popover preset per baris).
     6. **Status & Aksi** (`112px`) — pill kesiapan (`Siap` dengan centang emerald / `Lengkapi` amber dengan tooltip kekurangan) + tombol ikon **Mata / Pratinjau** untuk langsung membuka Slide-over Drawer pada baris tersebut.
   - **Alur Keyboard Excel-style:** `Tab` bergerak mulus `Tanggal baris N` → `Lokasi baris N` → `Uraian baris N` → `Tanggal baris N+1` (dan `Shift+Tab` mundur).

### D. Slide-over Drawer (Collapsible Panel Kanan — Default Tertutup)
- Meluncur halus dari kanan (`width: min(560px, 92vw)` pada desktop, full-screen sheet pada mobile) dengan backdrop semi-transparan ringan, tanpa menggeser/menyempitkan kolom spreadsheet di belakangnya.
- Menutup dengan klik backdrop, tombol `×`, atau tombol `Esc`.
- **Header Drawer:** Nama file/draf, hari/tanggal, status kesiapan, dan tombol `Hapus kunjungan` (dengan Undo 5 detik).
- **Segmented Tabs:** `Foto` · `Laporan A4` · `Detail Lanjutan` (default membuka tab `Foto` atau `Detail Lanjutan` sesuai pemicu: tombol mata membuka `Foto`, tombol `Lengkapi` membuka `Detail Lanjutan` bila kekurangan ada di field lanjutan).
  - **Tab Foto:** Pratinjau foto berstempel/asli reaktif, bar gaya aktif + tombol `Atur tampilan`, dan area klik ganti foto.
  - **Tab Laporan A4:** Viewer A4 proporsional fit-to-box, kontrol zoom `− / % / + / Fit`, dan jumlah halaman. Kertas selalu putih `#ffffff` di Light maupun Dark Mode.
  - **Tab Detail Lanjutan:** Switch `Tambah photostamp` (role switch, on default), gaya stempel + `Atur tampilan`, input `Waktu (WITA)`, override `Hari`, `Koordinat` + catatan cakupan desa/kecamatan, `Tujuan perjalanan` (otomatis vs kustom + tombol reset), serta sinkronisasi penuh dengan Tanggal/Lokasi/Uraian.
- **Footer Drawer:** Navigasi `← Sebelumnya` | posisi `3 / 12` | `Berikutnya →`.

### E. Adaptasi Mobile (≤640px) — Responsive Stacked Cards
- Spreadsheet horizontal berubah menjadi daftar kartu vertikal dengan sudut membulat (`14px`) dan bayangan halus:
  - **Header Kartu:** Checkbox + Thumbnail 56px + Nama file + Status pill + Tombol Pratinjau.
  - **Isi Kartu (vertikal penuh):** Input Tanggal + pill Hari → Input Lokasi autocomplete → Compact Auto-Expand Uraian + tombol preset.
- Inline Session Bar & Action Bar tersusun rapi vertikal dengan target sentuh minimal `44px`.

---

## 2. Sistem Visual "Fresh Civic Utility" (Design Tokens)

Mengusung nuansa cerah, energik, ramah, dan terpercaya ala Stripe / Wise:

### Palet Warna Semantik (Terverifikasi WCAG 2.2 AA: teks ≥4,5:1, border/fokus ≥3:1)

| Token | Light Mode | Dark Mode | Peran |
| --- | --- | --- | --- |
| `--bg-app` | `#f6f8fb` | `#0b1120` | Latar kanvas aplikasi |
| `--bg-surface` | `#ffffff` | `#111827` | Kartu, tabel, modal, drawer |
| `--bg-subtle` | `#f1f5f9` | `#1e293b` | Header tabel, input sekunder, permukaan halus |
| `--bg-hover` | `#eef2ff` | `#1e293b` | Hover baris / kontrol |
| `--text-primary` | `#0f172a` | `#f8fafc` | Teks judul & isi utama |
| `--text-secondary` | `#475569` | `#cbd5e1` | Label, metadata, deskripsi |
| `--text-muted` | `#526074` | `#94a3b8` | Placeholder, catatan kaki (≥5,7:1) |
| `--border-subtle` | `#e2e8f0` | `#1f2937` | Pemisah sel & panel dekoratif |
| `--border-strong` | `#cbd5e1` | `#334155` | Border tombol sekunder & kartu |
| `--border-input` | `#7c8b9e` | `#64748b` | Border input/kontrol form (≥3,4:1 WCAG 1.4.11) |
| `--accent-primary` | `#2563eb` | `#2563eb` | CTA utama dengan teks putih (5,17:1 di kedua tema) |
| `--accent-primary-hover` | `#1d4ed8` | `#1d4ed8` | Hover CTA utama |
| `--accent-text` | `#1d4ed8` | `#60a5fa` | Teks aksen, tab aktif, tautan (≥6,9:1) |
| `--accent-soft` | `#eff6ff` | `rgba(59,130,246,0.18)` | Latar baris aktif, pil terpilih |
| `--success` | `#059669` | `#10b981` | Bar progres & ikon centang |
| `--success-text` | `#065f46` | `#34d399` | Teks badge Siap & toast sukses (≥7,2:1) |
| `--success-soft` | `#ecfdf5` | `rgba(16,185,129,0.16)` | Latar badge Siap & toast sukses |
| `--warning` | `#d97706` | `#f59e0b` | Ikon & aksen peringatan |
| `--warning-text` | `#92400e` | `#fbbf24` | Teks badge Lengkapi & catatan koordinat (≥6,8:1) |
| `--warning-soft` | `#fffbeb` | `rgba(245,158,11,0.16)` | Latar badge Lengkapi & toast warning |
| `--danger` | `#dc2626` | `#ef4444` | Ikon & border destruktif |
| `--danger-text` | `#b91c1c` | `#f87171` | Teks aksi hapus & toast error (≥5,9:1) |
| `--danger-soft` | `#fef2f2` | `rgba(239,68,68,0.16)` | Hover destruktif & toast error |

### Geometri, Tipografi, Browser Surfaces & Elevasi
- **Font UI:** `Plus Jakarta Sans`, fallback `system-ui, sans-serif`; angka tanggal/jam/progres menggunakan `font-variant-numeric: tabular-nums`.
- **Font Dokumen A4:** `Times New Roman`, 12pt.
- **Browser Surfaces:** Men-styling `::selection`, `caret-color`, `accent-color`, scrollbar tipis, `text-underline-offset`, dan inline init script `data-theme` di `index.html` untuk mencegah FOUC.
- **Radius:** Kartu/panel utama `14px–16px`, tombol/input `8px–10px`, pill/badge `999px`. Penanda baris aktif menggunakan full tint (`--accent-soft`) + ring/border penuh halus (tanpa bar satu sisi pada kotak membulat).
- **Elevasi:** Shadow lembut bertingkat (`--shadow-xs` untuk kartu utama, `--shadow-md` untuk popover/menu, `--shadow-xl` untuk Slide-over Drawer, modal, dan toast).
- **Motion:** Durasi cepat & taktil (`150ms` interaksi tombol/hover, `220ms–260ms cubic-bezier(0.16, 1, 0.3, 1)` untuk drawer, toast, progress bar, dan auto-expand), selalu tunduk pada `@media (prefers-reduced-motion: reduce)`.

---

## 3. Spesifikasi Microinteractions, Aksesibilitas & Feedback Loops

1. **Magnetic Drop Overlay:** Listener `dragenter`/`dragover`/`dragleave`/`drop` di level root (menggunakan counter kedalaman drag agar tidak berkedip saat melewati elemen anak). Saat pengguna menyeret file gambar atau Excel/CSV ke atas browser, tampilkan overlay penuh berbingkai putus-putus biru + pesan jelas *"Lepas untuk menambahkan foto atau Excel/CSV"*.
2. **Progress Bar Kesiapan Live:** Menampilkan rasio `readyCount / totalCount` dengan animasi transisi lebar halus. Saat berubah menjadi `readyCount === totalCount && totalCount > 0`, muncul aksen hijau emerald + centang halus *"Semua laporan siap diunduh"*.
3. **Row Completion Pulse & Smart Jump:** Saat sebuah baris bertransisi dari belum lengkap menjadi lengkap, badge `Siap` memunculkan pop/check animasi ringan. Tombol `Lompat ke yang belum lengkap` mencari kekurangan pertama (Profil → Nama Kegiatan → baris pertama yang belum lengkap → `scrollIntoView({ block: 'center' })` + fokuskan persis ke input kosong dengan `scroll-margin-top: 120px; scroll-margin-bottom: 96px` agar tidak tertutup sticky bar/toast).
4. **Floating Toast + Undo Hapus (8 detik + `Ctrl/Cmd+Z`):**
   - Stack toast mengambang di pojok kanan bawah (container `aria-live` ter-mount permanen di DOM, tidak menggeser layout).
   - Auto-dismiss `3500ms` untuk pesan biasa, `8000ms` untuk toast beraksi **Urungkan (Undo)**; hover atau `focus-within` menjeda timer otomatis; tombol `×` menutup langsung; shortcut `Ctrl/Cmd+Z` memicu Undo selama buffer aktif.
   - Saat menghapus 1 atau N kunjungan, item disimpan sementara di buffer Undo hingga jendela berakhir; bila pengguna klik **Urungkan**, item kembali ke posisi indeks aslinya beserta metadata & thumbnail-nya. `URL.revokeObjectURL` ditunda hingga buffer Undo dibuang.
5. **Portal Overlays & Auto-Close:** Autocomplete Lokasi, In-cell Preset Popover, menu Impor/Export, dan Smart Profile Popover dirender dengan auto-close (pilih aksi, klik luar, `Esc`). Autocomplete Lokasi & In-cell Preset Popover memakai React Portal (`position: fixed` + auto-flip) agar tidak pernah terpotong container tabel.
6. **ARIA, Keyboard & Proteksi Data:**
   - Skip link *"Langsung ke daftar kunjungan"* di puncak aplikasi.
   - Slide-over Drawer menggunakan `role="dialog" aria-modal="true"`, focus trap saat terbuka, `Esc` untuk tutup, dan mengembalikan fokus ke pemicu saat ditutup.
   - Segmented Tabs drawer memakai pola WAI-ARIA Tabs (`role="tablist"`, `role="tab"`, `aria-selected`, `role="tabpanel"`, `ArrowLeft`/`ArrowRight`).
   - Urutan `Tab` alami tetap menjangkau tombol `Preset` berlabel teks; tambah shortcut `Ctrl/Cmd+ArrowDown/ArrowUp` untuk pindah antar-baris pada kolom yang sama.
   - `beforeunload` guard aktif saat terdapat ≥1 kunjungan di sesi kerja.
   - Mobile (`≤640px`) menambahkan **Sticky Bottom Action Bar** di thumb-zone berisi progres + tombol kontekstual (`Lompat` / `Unduh Word`).
   - Loading skeleton shimmer halus saat foto/A4 sedang didecode.

---

## 4. Peta Modul Implementasi

Untuk menjaga kode tetap bersih dan mudah dirawat:
- `index.html`: Bersih dari hardcode dark lama + inline script inisialisasi `data-theme` anti-FOUC.
- `src/styles/tokens.css` & `src/index.css`: Semantic design tokens Light/Dark terverifikasi WCAG AA + styling terstruktur rapi.
- `src/useTheme.ts`: Hook manajemen tema Light/Dark + sinkronisasi `data-theme` & `localStorage`.
- `src/useNotice.ts`: Floating toast dengan `actionLabel`, `onAction`, pause on hover/focus, dan durasi kustom.
- `src/components/PortalPopover.tsx`: Utility React Portal (`position: fixed` + auto-flip) untuk overlay bebas clipping.
- `src/components/AppHeader.tsx`: Header ringkas dengan branding Laper, Smart Profile Pill + Popover, tombol `Stempel`, dan `Theme Toggle`.
- `src/components/SessionContextBar.tsx`: Inline Session Bar proporsional (`Nama Kegiatan` ~55%, `Nomor ST` ~28%, `Tanggal ST` ~17%).
- `src/components/ProgressiveEmptyCanvas.tsx`: Layar awal Progressive Canvas + Hero Dropzone.
- `src/components/VisitSpreadsheet.tsx`: Spreadsheet Horizontal desktop (`Compact Auto-Expand` Uraian + tombol `Preset` in-cell via Portal + keyboard `Ctrl+ArrowUp/Down`) & Responsive Stacked Cards mobile + Sticky Bottom Bar.
- `src/components/VisitDrawer.tsx`: Slide-over Drawer collapsible dengan focus trap, focus return, WAI-ARIA Tabs (`Foto` · `Laporan A4` · `Detail Lanjutan`), skeleton loading, dan navigasi Sebelumnya/Berikutnya.
- `src/components/ToastViewport.tsx`: Floating Toast container permanen (role alert/status, pause on hover/focus, tombol Undo & Tutup).
- `src/components/MagneticDropOverlay.tsx`: Overlay drag-and-drop seluruh jendela.
- `src/components/PerjadinWorkspace.tsx`: Orkestrator state, Undo buffer 8 detik + `Ctrl+Z`, Smart Jump, `beforeunload` guard, ekspor/cetak, dan progres.
