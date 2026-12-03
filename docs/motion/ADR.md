# Architecture & Design Decision Records (ADR) — Laper Motion System

Status: Finalized (hasil sesi `grill-with-docs` · 2 Desember 2026).
Skill acuan: `framer-motion-animator` (`framer-motion`).

---

## ADR-M01: Karakter Motion "Hybrid" (Expressive Macro + Snappy Micro)
- **Status:** Accepted
- **Konteks:** Laper adalah alat utilitas produktivitas untuk memproses 1 hingga 50+ laporan perjadin, tetapi juga ingin menghadirkan rasa *delightful*, modern, dan hidup di desktop tanpa memperlambat alur input cepat.
- **Keputusan:** Menerapkan karakter gerak **Hybrid**:
  - **Transisi Makro (Expressive & halus):** Menggunakan spring organik (`280–420ms` ekuivalen) untuk morph State 0 ↔ State ≥1, buka/tutup Slide-over Drawer, modal konfirmasi/shortcut, dan overlay drag-and-drop.
  - **Interaksi Mikro (Snappy & kilat):** Menggunakan spring tegas/tween cepat (`140–220ms`) untuk aksi berulang pada tabel (edit sel, centang, tombol, toast, status pill) agar kerja borongan tetap terasa instan.
- **Konsekuensi:** Semua parameter fisika dipusatkan pada satu modul preset transisi (`src/motionPresets.ts`) sehingga ritme animasi konsisten di seluruh aplikasi.

## ADR-M02: Transisi State 0 ↔ State ≥1 Menggunakan Persistent Center-Outward Unfurl + Loading Bridge
- **Status:** Accepted
- **Konteks:** Pada State 0 (*Progressive Canvas*), `SessionContextBar` (Kegiatan & ST) dan `Hero Dropzone` tampil ringkas di tengah layar (`max-width: 800px`). Begitu file masuk (State ≥1), `SessionContextBar` melebar penuh dan diikuti Action Bar + Spreadsheet Horizontal. Penggunaan `layoutId` global berisiko memicu goyangan pada context bar setiap kali baris bertambah/dihapus.
- **Keputusan:** Memasang satu instance `SessionContextBar` persisten yang selalu terpusat (`margin-inline: auto`) tanpa `layout` FLIP global, dipadukan dengan **Loading Bridge**:
  1. Saat proses membaca file dimulai dari 0 data (`anticipating`), `SessionContextBar` menarik sisi kiri & kanan simetris ke tengah (`800px → 716px`) dengan aksen sorot sementara `Hero Dropzone` bertransisi ke *Loading Bridge*.
  2. Begitu kunjungan pertama siap, `SessionContextBar` mekar simetris **dari tengah ke luar** (`maxWidth: 716px → lebar kontainer`, sisi kiri melebar ke kiri dan sisi kanan melebar ke kanan) disertai kilau *sheen* dari tengah dan dorongan halus bidang kiri/kanan, sementara Action Bar & Spreadsheet masuk berurutan.
  3. Saat menambah/menghapus baris di dalam State ≥1 (selama kunjungan ≥1), `SessionContextBar` **tetap diam tanpa bergoyang** (`busy-banner` di bawah context bar + `scrollbar-gutter: stable`).
  4. Saat semua kunjungan dihapus kembali ke 0, panel menyusut simetris kembali ke `800px` di tengah.
- **Konsekuensi:** Fokus ketik di input konteks kegiatan tetap terjaga saat transisi, tanpa distorsi teks maupun goyangan saat edit daftar kunjungan.

## ADR-M03: Desktop-First Full Motion + Smart Performance Threshold
- **Status:** Accepted
- **Konteks:** Pengguna Laper dapat mengunggah 1–5 foto maupun 50–100 foto sekaligus. Animasi stagger/layout pada 100 baris DOM secara bersamaan dapat menyebabkan frame drop.
- **Keputusan:**
  - Mengaktifkan pengalaman motion penuh pada desktop dengan **Smart Threshold**: animasi stagger & layout penuh aktif untuk `≤ 20` baris; di atas `20` baris, animasi masuk/reorder otomatis diringkas menjadi batch fade/transform ringan demi menjaga 60fps.
  - Pada viewport mobile (`≤ 860px`), memakai transisi ringan hemat GPU.
  - Membungkus aplikasi dengan `<MotionConfig reducedMotion="user">` agar preferensi `prefers-reduced-motion` OS dihormati secara global.
- **Konsekuensi:** Daftar kunjungan tetap responsif dan mulus pada skenario uji 10/50/100 foto sesuai gerbang performa `AGENTS.md`.

## ADR-M04: Siklus Hidup Baris Tabel (Add/Paste, Delete/Undo, Sort FLIP, Selection & Readiness)
- **Status:** Accepted
- **Konteks:** Operasi inti pada spreadsheet (menambah/paste foto, menghapus baris, undo, mengurutkan tanggal/lokasi, memilih baris, dan melengkapi data) sebelumnya berpindah secara instan tanpa umpan balik gerak.
- **Keputusan:**
  - **Tambah / Paste foto:** Baris baru masuk dengan slide-in + fade (stagger singkat untuk `≤ 20` baris) disertai kilau *highlight* tipis agar mudah dikenali.
  - **Hapus & Undo:** Baris meluncur keluar + fade saat dihapus dan baris di bawahnya naik mengisi celah secara mulus; saat **Undo (`Ctrl+Z`)**, baris kembali masuk dengan sorot lembut.
  - **Sortir (Tanggal / Lokasi):** Menggunakan animasi FLIP `layout="position"` dengan `layoutDependency` berbasis urutan ID baris (pada `≤ 20` baris) agar baris bertukar posisi mulus tanpa mengganggu ekspansi tinggi sel.
  - **Selection Bar & Readiness 100%:** Toolbar seleksi masuk/keluar dengan *expand/slide* halus; progress bar kesiapan bergerak dengan *spring* dan memicu selebrasi lembut (*glow/check pop*) ketika mencapai 100% semua siap.
- **Konsekuensi:** Setiap baris wajib memiliki `key={item.id}` stabil dan tidak memicu FLIP saat mengetik atau membuka sel uraian.

## ADR-M05: Overlay, Slide-over Drawer, Shared Tab Indicator, & Toast Countdown
- **Status:** Accepted
- **Konteks:** Drawer, tab pratinjau, modal, drop overlay, dan toast adalah elemen mengambang utama yang memberi rasa kualitas produk (*craft*).
- **Keputusan:**
  - **Slide-over Drawer:** Meluncur dari kanan dengan spring halus + backdrop blur fade, dilengkapi **Sliding Tab Pill (`layoutId`)** yang meluncur mulus antar tab `Foto`, `Laporan A4`, dan `Detail Lanjutan`.
  - **Navigasi Prev/Next di Drawer:** Konten pratinjau Foto dan Laporan A4 bergeser halus searah navigasi (`Sebelumnya` → geser dari kiri, `Berikutnya` → geser dari kanan).
  - **Modal & Magnetic Drop Overlay:** Modal (*Konfirmasi Hapus*, *Daftar Shortcut*, *Pengaturan Stempel*) memakai `AnimatePresence` spring pop-in/out; *Magnetic Drop Overlay* memakai animasi denyut magnetik lembut saat file diseret di atas jendela.
  - **Floating Toast + Countdown Bar:** Toast meluncur masuk/keluar dengan spring dilengkapi garis hitung mundur visual (*progress countdown*) yang ikut berhenti (*pause*) saat pointer hover atau `focus-within` (terutama untuk jendela Undo 8 detik).
- **Konsekuensi:** Semua overlay tetap menjaga focus trap WCAG 2.2 AA, `role="dialog"`/`role="alertdialog"`, dan pembersihan timer pada unmount.

## ADR-M06: Micro-Interactions Taktil & Umpan Balik Sel
- **Status:** Accepted
- **Konteks:** Interaksi mikro memberi kepuasan fisik (*tactile feel*) tanpa mengganggu fokus pengisian.
- **Keputusan:**
  - **Tactile Press & Hover:** `whileTap` ringan (`scale: 0.97`) pada tombol utama, tombol preset, thumbnail foto, dan ikon pensil ganti foto.
  - **Cell Fill Flash:** Kilau latar singkat pada sel yang baru terisi otomatis via *Fill Down (`Ctrl+D`)* atau pilihan *Preset Uraian*.
  - **Status Pill Morph:** Transisi halus `Lengkapi` ↔ `Siap` dengan pop ikon centang saat baris baru menjadi lengkap.
  - **Smooth Uraian Cell Expand/Collapse:** Tinggi textarea `Uraian kegiatan` diukur lewat *mirror element* di luar aliran layout dan dianimasikan halus oleh `motion.textarea` (`38px ↔ targetHeight`), tombol `Preset` tetap bertumpu di sisi bawah-kanan agar ikut meluncur mulus, dan ellipsis 1 baris diterapkan setelah animasi tutup selesai.
  - **Hero Dropzone Interaktif (State 0):** Ikon upload terangkat halus saat hover atau saat file diseret di atas kanvas.
- **Konsekuensi:** Ekspansi/kolaps baris saat fokus di sel Uraian meluncur mulus tanpa *snap* atau patahan garis tabel.

## ADR-M07: Pertahankan Struktur `<table>` Semantik + `motion.tr` (`layout="position"` + `layoutDependency`)
- **Status:** Accepted
- **Konteks:** Tabel desktop Laper sudah menerapkan `table-layout: fixed` yang ketat dengan tata letak Opsi B serta konversi CSS ke kartu mobile (`≤860px`). Mengubah `<table>` ke div CSS Grid berisiko merusak aksesibilitas tabel maupun tata letak responsif yang sudah matang.
- **Keputusan:** Mempertahankan struktur HTML `<table>` / `<tbody>` semantik dan menggunakan `motion.tr` dengan `layout="position"`, `layoutDependency` berbasis daftar ID baris, serta `AnimatePresence` (`exit` slide-out & fade) sehingga baris di bawah meluncur naik mulus saat hapus/sortir tanpa bentrok dengan animasi tinggi sel Uraian.
- **Konsekuensi:** Tidak menggunakan `height: 0` collapse pada `<tr>`, melainkan kombinasi GPU-friendly `opacity`, `x`, dan FLIP `layout="position"` yang dibatasi pada perubahan urutan/jumlah baris.

## ADR-M08: Anticipation Beat Dramatis (~250ms) pada Transisi State 0 → State ≥1
- **Status:** Accepted
- **Konteks:** Pengguna menginginkan momen transformasi dari halaman awal ke workspace terasa istimewa dan teatrikal: panel Kegiatan & ST sedikit menyempit simetris ke tengah (*anticipation squeeze*) dan menampilkan status loading terlebih dahulu, lalu mekar melebar dari tengah ke kiri dan kanan hingga penuh selebar workspace.
- **Keputusan:** Menyisipkan **Anticipation Beat** minimum ~`250ms` saat transisi dari 0 kunjungan menuju ≥1 kunjungan (menarik `maxWidth` `SessionContextBar` simetris ke tengah + animasi *Loading Bridge* pada `Hero Dropzone`), sebelum data dirender dan `SessionContextBar` mekar simetris kiri-kanan ke lebar penuh workspace.
- **Konsekuensi:** Unggahan foto pertama memiliki jeda koreografi ~250ms yang disengaja agar efek menyempit → mekar dari tengah ke kiri & kanan tampak jelas dan memuaskan; unggahan tambahan saat workspace sudah aktif tidak dikenai jeda ini.
