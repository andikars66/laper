# DESIGN.md — Laper

Acuan desain aktif · Diperbarui 2 Desember 2026 (Redesign UX/UI).

Dokumen ini mengatur tampilan, sistem desain, dan interaksi Laper. [PRD.md](PRD.md) menentukan perilaku produk, [AGENTS.md](AGENTS.md) menentukan pelaksanaan dan verifikasi teknis, sementara [docs/redesign/ADR.md](docs/redesign/ADR.md) dan [docs/redesign/BLUEPRINT.md](docs/redesign/BLUEPRINT.md) mendokumentasikan rasional serta spesifikasi rinci redesign.

## 1. Arah desain: Fresh Civic Utility

Aplikasi produktivitas cepat untuk menyusun laporan perjalanan dinas satuan maupun massal. Arah visual **Fresh Civic Utility** (terinspirasi Stripe / Wise): cerah, bersih, berenergi, berhierarki tegas namun ramah disentuh, dengan sudut membulat modern, elevasi lembut bertingkat, serta microinteractions taktil yang memberikan umpan balik langsung.

- Identitas tab: **Laper: Laporan Perjadin Cepat**. Favicon dokumen dari `public/favicon.svg`.
- **Header ringkas** satu baris: identitas `Laper` di kiri; **Smart Profile Pill** serta tombol ikon-only **Setelan** (memuat **Pengaturan Photostamp** dan switch **Efek salju musim dingin** `laper_atmosphere_mode`), **Shortcut** (khusus desktop), dan **Toggle Tema (Light/Dark)** di kanan. Tanpa navigasi Geostamp Satuan/Massal atau sidebar permanen.
- **Progressive Canvas:** Ketika belum ada data, tampilkan satu kanvas fokus di tengah (Inline Session Bar + Hero Dropzone) tanpa toolbar kosong dan tanpa panel kanan mati.
- **Full-Width Spreadsheet + Collapsible Slide-over Drawer:** Setelah data masuk, spreadsheet horizontal mendapat 100% lebar layar; panel kanan (Foto · Laporan A4 · Detail Lanjutan) tertutup secara default dan meluncur masuk sebagai drawer saat dibutuhkan.
- Teks UI dalam bahasa Indonesia, sentence case, ringkas dan membimbing lewat kejelasan status & affordance.

## 2. Sistem warna & Dual Theme (Light + Dark)

Semua warna wajib menggunakan CSS custom properties (semantic tokens) yang tersinkron lewat atribut `data-theme="light" | "dark"` (tersimpan di `localStorage` `laper_theme`, diinisialisasi di `index.html` sebelum render pertama untuk mencegah FOUC). Kertas pratinjau A4 dan hasil cetak selalu mempertahankan latar putih `#ffffff` dan tinta hitam `#000000`.

| Token Semantik | Light Mode | Dark Mode | Peran |
| --- | --- | --- | --- |
| `--bg-app` | `#f6f8fb` | `#0b1120` | Latar kanvas aplikasi |
| `--bg-surface` | `#ffffff` | `#111827` | Kartu, spreadsheet, modal, drawer |
| `--bg-subtle` | `#f1f5f9` | `#1e293b` | Header tabel, permukaan sekunder |
| `--bg-hover` | `#eef2ff` | `#1e293b` | Hover baris dan item menu |
| `--text-primary` | `#0f172a` | `#f8fafc` | Judul dan teks utama |
| `--text-secondary` | `#475569` | `#cbd5e1` | Label, metadata, teks pendukung |
| `--text-muted` | `#526074` | `#94a3b8` | Placeholder, catatan kaki (≥5,7:1) |
| `--border-subtle` | `#e2e8f0` | `#1f2937` | Border panel, pembatas sel |
| `--border-strong` | `#cbd5e1` | `#334155` | Border tombol sekunder & kartu |
| `--border-input` | `#7c8b9e` | `#64748b` | Border input/kontrol form (≥3,4:1 WCAG 1.4.11) |
| `--accent-primary` | `#2563eb` | `#2563eb` | CTA utama dengan teks putih (5,17:1) |
| `--accent-primary-hover` | `#1d4ed8` | `#1d4ed8` | Hover aksi utama |
| `--accent-text` | `#1d4ed8` | `#60a5fa` | Teks aksen, tab aktif, tautan |
| `--accent-soft` | `#eff6ff` | `rgba(59,130,246,0.18)` | Baris aktif, chip terpilih |
| `--success` | `#059669` | `#10b981` | Bar progres & ikon centang |
| `--success-text` | `#065f46` | `#34d399` | Teks pill Siap & toast sukses (≥7,2:1) |
| `--success-soft` | `#ecfdf5` | `rgba(16,185,129,0.16)` | Latar pill Siap dan toast sukses |
| `--warning` | `#d97706` | `#f59e0b` | Ikon & aksen peringatan |
| `--warning-text` | `#92400e` | `#fbbf24` | Teks pill Lengkapi & catatan koordinat (≥6,8:1) |
| `--warning-soft` | `#fffbeb` | `rgba(245,158,11,0.16)` | Latar pill Lengkapi dan toast warning |
| `--danger` | `#dc2626` | `#ef4444` | Ikon & border destruktif |
| `--danger-text` | `#b91c1c` | `#f87171` | Teks aksi hapus & toast error (≥5,9:1) |
| `--danger-soft` | `#fef2f2` | `rgba(239,68,68,0.16)` | Hover destruktif dan toast error |

Kontras teks biasa minimal 4,5:1; ikon, border input, dan fokus kontrol minimal 3:1. Status selalu memiliki label/ikon, bukan warna saja. Permukaan browser (`::selection`, `caret-color`, `accent-color`, scrollbar) ikut diselaraskan ke semantic tokens.

## 3. Tipografi, radius & elevasi

- **Font UI:** `Plus Jakarta Sans`, fallback `system-ui, sans-serif`. **Font Dokumen:** `Times New Roman`, 12pt (tidak pernah dikecilkan untuk menyembunyikan overflow).
- **Hierarki ukuran:** Judul utama `22–24px/700` tracking `−0.025em`; judul panel/drawer `16px/600`; kontrol & isi utama `14px/1.5`; metadata/label `12–13px`. Angka tanggal, jam, dan rasio progres menggunakan `font-variant-numeric: tabular-nums`.
- **Radius:** Kartu/workspace utama `14–16px`, modal/drawer `16px`, tombol/input `8–10px`, thumbnail `8px`, badge/pill `999px`. Penanda baris aktif memakai full tint (`--accent-soft`) dan border/ring lembut penuh, bukan garis satu sisi.
- **Elevasi bertingkat:**
  - `--shadow-xs`: kartu utama & session bar (halus, memberi dimensi tanpa berat).
  - `--shadow-md`: popover menu (Impor, Split Export, Smart Profile, In-cell Preset, Autocomplete Lokasi — dirender via Portal `position: fixed` agar bebas clipping).
  - `--shadow-xl`: Slide-over Drawer, modal Pengaturan Photostamp, dan Floating Toast.

## 4. Layout responsif & struktur layar

### Desktop (`>960px`)
Urutan vertikal bersih (diawali Skip Link *"Langsung ke daftar kunjungan"*):
1. **AppHeader (sticky ringan):** Brand `Laper` + subjudul singkat di kiri; `Smart Profile Pill` serta tombol ikon-only `Setelan` (popover Pengaturan Photostamp & switch `Efek salju musim dingin`), `Shortcut` (`Ctrl+/`, tersembunyi di mobile), dan `Toggle Tema` di kanan.
2. **Progressive Canvas (0 data)** *atau* **Active Workspace (≥1 data):**
   - **Inline Session Bar:** 1 baris proporsional — `Nama Kegiatan` (~55%), `Nomor ST` opsional (~28%), `Tanggal ST` opsional (~17%).
   - **Action & Readiness Bar:** `+ Tambah foto` · popover `Impor excel` | **Progress Bar Kesiapan Live** (`X dari Y siap` + tombol `Lompat ke yang belum lengkap`) | tombol `Pratinjau & Detail` · **Split Export Button** (`Unduh Word` + chevron ZIP/Cetak).
   - **Contextual Selection Bar** (tampil halus saat ≥1 baris dicentang): `N dipilih`, pemilih cepat **Isi uraian serentak (Variasi Otomatis / Preset)**, `Hapus N terpilih`, `Batal pilih`.
   - **Spreadsheet Horizontal (lebar 100%):** Kolom `Checkbox · Dokumentasi · Tanggal / hari · Lokasi · Uraian kegiatan · Status & Aksi`.
3. **Slide-over Drawer (default tertutup):** Lebar `min(560px, 92vw)`, meluncur dari kanan dengan backdrop lembut tanpa menyempitkan kolom spreadsheet, memiliki focus trap dan mengembalikan fokus saat ditutup.

### Tablet (`641–960px`)
- Action Bar membungkus rapi 2 baris; Spreadsheet mempertahankan kenyamanan input tanpa memotong kolom. Drawer tampil hingga `92vw`.

### Mobile (`≤640px`) — Responsive Stacked Cards & Sticky Bottom Bar
- **Header ringkas:** Menampilkan brand `Laper` + `Smart Profile Pill` ringkas (`Isi profil` saat kosong) + tombol ikon `Setelan` & `Toggle Tema` (`40×40px`); tombol `Shortcut` disembunyikan otomatis.
- Spreadsheet horizontal berubah otomatis menjadi daftar kartu vertikal (`border-radius: 14px`, padding `14px`, gap `12px`):
  - **Header Kartu:** Checkbox + Thumbnail 56×56px + Nama file + Status pill + Tombol `Pratinjau`.
  - **Isi Kartu:** Input Tanggal + Pill Hari → Combobox Lokasi → Compact Auto-Expand Uraian + tombol `Preset`.
- **Sticky Bottom Action Bar:** Menempel di thumb-zone bawah menampilkan progres `X/Y siap` + 1 CTA kontekstual (`Lompat` bila belum lengkap, `Unduh Word` bila 100% siap). Target sentuh minimum `44px`; Drawer terbuka penuh (`100vw`).

## 5. Interaksi Spreadsheet Horizontal & Sel Uraian

- **Thumbnail Dokumentasi (56×56px):** Hanya thumbnail yang memicu dialog ganti/tambah foto untuk ID baris terkait. Draf tanpa foto menampilkan state placeholder ramah berlabel **Tambah foto**.
- **Alur Keyboard:** Urutan `Tab` alami menjangkau seluruh kontrol (`Tanggal` → `Lokasi` → `Uraian` → `Preset`), dilengkapi shortcut `Ctrl/Cmd+ArrowDown/ArrowUp` untuk pindah antar-baris pada kolom yang sama. Semua kontrol fokus menggunakan `scroll-margin-top: 120px; scroll-margin-bottom: 96px` (WCAG 2.4.11).
- **Compact Auto-Expand Cell (Uraian Kegiatan):**
  - Saat tidak fokus, textarea tampil ringkas (~1–2 baris) sehingga banyak kunjungan terlihat sekaligus.
  - Saat difokuskan atau diketik, textarea melebar halus menampilkan teks utuh beserta status jumlah kata serta kontrol mikro `Ulang` / `Poin awal` (bila baru dirapikan AI).
  - Pojok kanan bawah sel memuat 2 tombol ikon intuitif tanpa teks: tombol sekunder `ClipboardList` untuk membuka popover **Preset** via React Portal (`position: fixed` + auto-flip) dan tombol aksen utama `Sparkles` untuk **Rapikan dengan AI** (`Alt+R`, langsung menerapkan hasil 80–120 kata dengan kemampuan Undo).
- **Status & Aksi:** Pill `Siap` atau `Lengkapi` berdampingan dengan tombol `Pratinjau` (ikon + teks singkat di desktop). Input yang belum lengkap setelah validasi memakai `aria-invalid="true"` dan `aria-describedby`.

## 6. Slide-over Drawer & kontrol lanjutan

- **Aksesibilitas Dialog:** `role="dialog" aria-modal="true"`, focus trap aktif, `Esc` menutup, fokus kembali ke pemicu saat ditutup.
- **Header Drawer:** Nama file/draf, hari/tanggal, status kesiapan, tombol `Hapus kunjungan` (dengan Undo 8 detik), dan tombol tutup `×`.
- **Segmented Tabs (WAI-ARIA Tabs):** `role="tablist"` / `role="tab"` / `aria-selected` / `role="tabpanel"` dengan navigasi `ArrowLeft`/`ArrowRight` untuk `Foto` · `Laporan A4` · `Detail Lanjutan`.
- **Detail Lanjutan:**
  - Switch **Tambah photostamp** (`44×24px`, `role="switch"`, `aria-checked`), indikator gaya stempel aktif + tombol `Atur tampilan`.
  - Input `Tanggal`, `Waktu (WITA)`, `Hari` (dropdown Senin–Minggu yang menutup pada pilihan/klik luar/fokus keluar/`Esc`), `Lokasi` autocomplete, `Koordinat` + banner catatan cakupan desa/kecamatan, `Tujuan perjalanan` (otomatis vs kustom + `Gunakan tujuan dari lokasi`), dan sinkronisasi penuh dengan `Uraian kegiatan`.
- **Dialog Pengaturan Photostamp (`<dialog>`):** Mempertahankan 5 tata letak, 6 paket cepat (default **Hitam Putih · Poligon Bersih**), kustomisasi warna/huruf/peta mini/posisi/ukuran/kepekatan, serta live preview real-time yang disesuaikan dengan semantic tokens Light/Dark Mode.
- **Footer Drawer:** `← Sebelumnya`, indikator posisi `N / Total`, dan `Berikutnya →`.

## 7. Pencarian lokasi, preview Foto/A4, dan cetak

- **Autocomplete Lokasi:** Popover via React Portal (`position: fixed`, auto-flip), `max-height: 280px`, scroll lokal, dukungan keyboard panah/`Enter`/`Esc`, ARIA combobox/listbox/option, jumlah hasil/saran typo, penelusuran dalam induk (`Lihat SLS / SubSLS`), dan `Lihat hasil lainnya`.
- **Preview Foto:** Gambar `object-fit: contain`, loading skeleton shimmer halus saat foto didecode, bar gaya stempel + `Atur tampilan`, area klik untuk mengganti foto (aksesibel keyboard).
- **Preview A4:** Kertas putih `210×297mm` (konten `190×277mm`, margin `10mm`, Times New Roman `12pt`), latar viewer netral kontras (adaptif Light/Dark, kertas tetap putih), toolbar jumlah halaman, `− / % / + / Fit to box`. Pagination diukur dari konten penuh sebelum skala; konten panjang mengalir natural ke halaman berikutnya.
- **Cetak:** Dokumen terisolasi A4 putih tanpa UI/zoom/dark-mode, tanpa margin ganda, setiap laporan mulai halaman baru.

## 8. Microinteractions, Feedback Loops & Aksesibilitas

Semua animasi bersifat fungsional, cepat (`150–260ms`, `cubic-bezier(0.16, 1, 0.3, 1)`), dan wajib menghormati `@media (prefers-reduced-motion: reduce)`.

1. **Magnetic Drop Overlay:** Menyeret file ke mana saja di jendela menampilkan overlay drop animatif berbingkai biru putus-putus dengan instruksi jelas.
2. **Progress Bar Kesiapan Live:** Bar progres dengan transisi lebar halus. Saat mencapai 100%, muncul aksen hijau emerald + animasi centang halus.
3. **Row Completion Pulse & Smart Jump:** Saat baris beralih ke status `Siap`, pill centang memunculkan pulse halus. Tombol `Lompat ke yang belum lengkap` langsung `scrollIntoView({ block: 'center' })` & fokus ke input kosong pertama.
4. **Floating Toast + Undo Hapus (8 detik + `Ctrl/Cmd+Z`):**
   - Mengambang di pojok kanan bawah dalam container `aria-live` permanen (tidak menggeser layout), `role="alert"` untuk error dan `role="status"` untuk lainnya.
   - Auto-dismiss `3500ms` untuk pesan biasa dan `8000ms` untuk toast beraksi **Urungkan (Undo)**; hover/`focus-within` menjeda timer otomatis; tombol `×` menutup langsung; `Ctrl/Cmd+Z` memicu Undo saat buffer aktif.
5. **Proteksi Data Sesi:** `beforeunload` guard aktif saat terdapat ≥1 kunjungan agar data tidak hilang karena refresh tak sengaja.
6. **Popover Auto-Close & Fokus:** Semua menu menutup otomatis saat memilih aksi, klik di luar, atau menekan `Esc`. Semua kontrol memiliki 7 state lengkap (`default/hover/focus-visible/active/disabled/loading/error`), accessible name, dan focus ring terlihat (`outline: 2px solid var(--accent-primary); outline-offset: 2px`).
7. **Dekorasi Musim Dingin Interaktif (Switch di `Setelan`):** Salju ambient adaptif Light/Dark (*Auto-Calm* di atas tabel aktif), kristal es halus di sudut kotak (mencair lembut saat hover/fokus), gundukan salju atas, dan kilau kesiapan 100%; jeda otomatis saat proses sibuk/tab tersembunyi, patuh `prefers-reduced-motion`, dan terisolasi penuh dari pratinjau A4 maupun cetak.

## 9. Peta implementasi utama

| Bagian | Sumber utama |
| --- | --- |
| Tokens & styling | `src/styles/tokens.css`, `src/index.css` |
| Tema Light/Dark | `src/useTheme.ts` |
| Notifikasi & Undo Toast | `src/useNotice.ts`, `src/components/ToastViewport.tsx` |
| Header & Smart Profile Pill | `src/components/AppHeader.tsx` |
| Konteks Kegiatan/ST | `src/components/SessionContextBar.tsx` |
| Empty State & Drop Overlay | `src/components/ProgressiveEmptyCanvas.tsx`, `src/components/MagneticDropOverlay.tsx` |
| Spreadsheet & Stacked Cards | `src/components/VisitSpreadsheet.tsx`, `src/components/ReportFields.tsx` |
| Slide-over Drawer | `src/components/VisitDrawer.tsx` |
| Pengaturan Photostamp | `src/components/PhotostampSettingsModal.tsx` |
| Optimalisasi AI & Akses Kantor | `src/aiUraian.ts`, `src/components/AiAccessModal.tsx`, `worker/src/index.ts` |
| Viewer A4 & Cetak | `src/components/PerjadinA4Preview.tsx`, `src/components/PerjadinSheetView.tsx`, `src/printReports.tsx` |
| Orkestrator Workspace | `src/components/PerjadinWorkspace.tsx` |
