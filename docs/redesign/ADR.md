# Architecture & Design Decision Records (ADR) — Laper Redesign

Status: Finalized (hasil sesi `grill-with-docs` · 2 Desember 2026).
Branch: `redesign`

---

## ADR-001: Target Pola Penggunaan Campuran (Satuan & Massal)
- **Status:** Accepted
- **Konteks:** Pengguna Laper mengerjakan dua pola kerja yang sama pentingnya: membuat 1–3 laporan cepat setelah turun lapangan (satuan/mini-batch) serta mengolah 10–30 laporan borongan sekaligus (massal).
- **Keputusan:** Desain workspace harus tetap ringan dan tidak terasa berlebihan untuk 1–3 laporan, namun memiliki alat percepatan yang ergonomis saat jumlah laporan membesar (10–30+).
- **Konsekuensi:** Menghindari UI yang terlalu berat untuk satuan (seperti tabel besar saat hanya ada 1 foto) dan menghindari form yang terlalu manual untuk massal.

## ADR-002: Progressive Canvas sebagai Titik Masuk (Empty State)
- **Status:** Accepted
- **Konteks:** Desain lama menampilkan toolbar penuh, strip profil, dan dua panel split-screen kosong sejak awal, menciptakan redundansi tombol unggah dan kebingungan alur awal.
- **Keputusan:** Menggunakan pola **Progressive Canvas**: halaman kosong hanya menampilkan satu kanvas masuk yang fokus (area drop/pilih foto atau Excel/CSV + konteks ringkas). Begitu file pertama masuk, antarmuka bertransisi ke workspace kerja penuh.
- **Konsekuensi:** Mengurangi cognitive load pengguna baru secara drastis; memastikan hanya ada satu jalur aksi utama di langkah pertama.

## ADR-003: Pemisahan Domain "Identitas Pelaksana" vs "Konteks Kegiatan / ST"
- **Status:** Accepted
- **Konteks:** Implementasi lama menggabungkan Profil Pegawai dan Kegiatan/ST ke dalam satu panel tersembunyi. Kenyataannya, Identitas Pelaksana hampir tidak pernah berubah, sedangkan Nama Kegiatan dan Nomor ST sering berubah dari satu ST/batch ke batch lain.
- **Keputusan:** Memisahkan keduanya secara jelas di UI:
  1. **Identitas Pelaksana** (Nama, Jabatan, Asal Satker) menggunakan **Smart Profile Pill** di header — menyorot halus saat belum diisi, lalu menyusut menjadi chip ringkas setelah tersimpan lokal.
  2. **Konteks Kegiatan & ST** (Nama Kegiatan, Nomor ST, Tanggal ST) tampil sebagai elemen sesi yang mudah dilihat dan langsung dapat diubah tanpa harus masuk ke pengaturan profil pegawai.
- **Konsekuensi:** Memperkecil risiko laporan salah kegiatan/nomor ST saat berpindah tugas, sambil menjaga profil pegawai tidak memakan ruang kerja.

## ADR-004: Hierarki Isian Utama (3 Field Inti) vs Isian Lanjutan
- **Status:** Accepted
- **Konteks:** Sebelumnya semua field (Tanggal, Jam, Hari, Lokasi, Koordinat, Tujuan, Switch Photostamp, Preset, Uraian) disatukan dengan bobot visual setara, membuat pengguna bingung mana yang benar-benar wajib diisi.
- **Keputusan:** Memprioritaskan 3 **Isian Utama** per kunjungan—**Tanggal**, **Lokasi**, dan **Uraian Kegiatan**—agar dapat diisi dengan sangat cepat langsung dari area daftar utama. Field lain (**Jam**, **Override Hari**, **Koordinat**, **Tujuan Kustom**, **Toggle Photostamp**) diperlakukan sebagai **Isian Lanjutan** dengan default otomatis yang cerdas.
- **Konsekuensi:** Memangkas waktu pengisian secara drastis baik untuk 1 laporan maupun puluhan laporan, serta menghilangkan duplikasi rasa "harus isi di dua tempat".

## ADR-005: Tata Letak Konsisten dengan Panel Preview/Detail Collapsible
- **Status:** Accepted
- **Konteks:** Pengguna menginginkan posisi komponen dan tombol untuk isian utama tetap konsisten (tidak berganti struktur drastis antara 1 vs banyak laporan), dan tidak perlu melihat pratinjau Foto/A4 terus-menerus selama mengisi data.
- **Keputusan:** Menggunakan tata letak konsisten dengan area kerja utama untuk daftar & pengisian cepat 3 field inti, serta **Panel Kanan Collapsible** (bisa dibuka/ditutup) untuk **Pratinjau Foto, Pratinjau A4, dan Isian Lanjutan**.
- **Konsekuensi:** Area pengisian jauh lebih lega ketika panel kanan ditutup; pratinjau tetap satu klik saja saat pengguna ingin memeriksa hasil akhir sebelum mengunduh.

## ADR-006: Percepatan Massal Berfokus pada Variasi Uraian Otomatis
- **Status:** Accepted
- **Konteks:** Dalam pekerjaan borongan, menulis ulang uraian berbeda-beda untuk 10–30 kunjungan dengan konteks kegiatan serupa adalah beban terbesar.
- **Keputusan:** Menjadikan fitur **Isi uraian serentak dengan variasi otomatis** (konteks sama, narasi berbeda) sebagai aksi percepatan massal utama yang mudah dijangkau (discoverable) tanpa terasa tersembunyi.
- **Konsekuensi:** Aksi seleksi & isi uraian variasi harus muncul mulus dan jelas perannya, lengkap dengan umpan balik jumlah laporan yang terisi.

## ADR-007: Spreadsheet Horizontal sebagai Permukaan Kerja Utama
- **Status:** Accepted
- **Konteks:** Pengguna terbiasa mengisi daftar laporan secara cepat dan berurutan untuk 3 field inti (Tanggal, Lokasi, Uraian). Membuka panel detail untuk setiap baris terasa lambat.
- **Keputusan:** Daftar kunjungan di desktop memakai format **Spreadsheet Horizontal** di mana kolom Seleksi, Dokumentasi (Foto), Tanggal/Hari, Lokasi, Uraian Kegiatan, dan Status/Aksi berjajar ke samping seperti tabel Excel, mendukung navigasi keyboard `Tab` lintas sel dan baris.
- **Konsekuensi:** Seluruh data wajib terlihat dan dapat diedit dalam satu sapuan mata. Pengelolaan lebar kolom dan ketinggian sel Uraian harus dirancang cermat agar tetap rapi untuk 1 hingga 50+ baris.

## ADR-008: Panel Preview & Detail Lanjutan Tertutup (Collapsed) secara Default
- **Status:** Accepted
- **Konteks:** Dengan format Spreadsheet Horizontal, ruang horizontal penuh sangat berharga agar kolom Lokasi dan Uraian lega dibaca dan diketik.
- **Keputusan:** Panel Kanan (Pratinjau Foto, Pratinjau A4, dan Isian Lanjutan) **tertutup secara default** saat workspace terbuka. Tombol "Pratinjau & Detail" selalu siaga di kanan atas dan tiap baris memiliki pemicu pratinjau cepat.
- **Konsekuensi:** Area spreadsheet mendapatkan 100% lebar layar selama tahap pengisian data.

## ADR-009: Arah Visual "Fresh Civic Utility" (Stripe / Wise Inspired)
- **Status:** Accepted
- **Konteks:** Desain lama (*Framed sheet* monokrom zinc tanpa animasi/bayangan) terasa kaku, dingin, dan seperti formulir sistem lama.
- **Keputusan:** Mengadopsi arah visual **Fresh Civic Utility**: permukaan bersih cerah berenergi, aksen warna kontras yang ramah dan berwibawa (biru cerah/indigo sebagai aksi utama & fokus, emerald hidup untuk kesiapan/sukses, amber hangat untuk perhatian), sudut membulat lebih ramah, elevasi halus, dan tipografi berhierarki tegas.
- **Konsekuensi:** Menggantikan aturan lama di `DESIGN.md` yang melarang bayangan, transisi, dan kehangatan visual. Kontras aksesibilitas tetap dijaga minimal 4,5:1.

## ADR-010: Dukungan Tema Light & Dark Mode
- **Status:** Accepted
- **Konteks:** Pengguna menginginkan fleksibilitas bekerja di kondisi pencahayaan berbeda dengan tampilan modern.
- **Keputusan:** Menyediakan **Light Mode dan Dark Mode** lengkap dengan tombol toggle di header yang tersimpan di `localStorage`. Menggunakan CSS custom properties (semantic design tokens) untuk seluruh permukaan, teks, border, dan aksen. Kertas pratinjau A4 tetap menampilkan halaman putih bersih sebagai representasi fisik dokumen cetak.
- **Konsekuensi:** Semua komponen (termasuk modal pengaturan photostamp, dropdown lokasi, kalender, dan floating toast) wajib menggunakan semantic tokens agar konsisten di kedua tema.

## ADR-011: Slide-over Drawer untuk Panel Preview & Detail Lanjutan
- **Status:** Accepted
- **Konteks:** Pada format Spreadsheet Horizontal, mendorong/menyempitkan tabel saat panel kanan dibuka akan membuat kolom Lokasi dan Uraian terhimpit atau menimbulkan lompatan layout.
- **Keputusan:** Panel Kanan menggunakan pola **Slide-over Drawer** yang meluncur halus dari sisi kanan dengan backdrop ringan (dapat ditutup dengan klik luar, tombol tutup, atau `Esc`), dilengkapi tombol navigasi `← Sebelumnya / Berikutnya →` di footer drawer untuk berpindah antar-kunjungan tanpa menutup drawer.
- **Konsekuensi:** Geometri kolom spreadsheet tetap 100% stabil setiap saat.

## ADR-012: Sel Uraian "Compact Auto-Expand" dengan Preset Cepat In-Cell
- **Status:** Accepted
- **Konteks:** Narasi uraian perjadin terdiri dari beberapa kalimat. Menampilkan penuh semua baris membuat tabel terlalu panjang untuk 20–30 kunjungan, sedangkan menyembunyikan total menghambat edit cepat.
- **Keputusan:** Kolom Uraian di spreadsheet memakai **Compact Auto-Expand**: ringkas ~2 baris saat tidak fokus, otomatis melebar saat difokuskan/diketik, dan memiliki tombol cepat pilih preset/variasi tepat di sudut sel.
- **Konsekuensi:** Menyeimbangkan keterbacaan daftar massal dengan kecepatan mengetik dan memilih preset langsung di baris.

## ADR-013: Paket Microinteractions & Feedback Loops
- **Status:** Accepted
- **Konteks:** Versi sebelumnya terasa mati dan minim umpan balik (tanpa highlight drag-over, notifikasi menggeser layout, penghapusan tanpa undo, tidak ada sinyal progres kesiapan).
- **Keputusan:** Menerapkan 4 feedback loop utama (tetap menghormati `prefers-reduced-motion`):
  1. **Drag-and-Drop Magnetik:** Menyeret file ke mana saja di window menampilkan drop overlay animatif yang tegas.
  2. **Progress Bar Kesiapan Live:** Bar progres di area workspace (`X dari Y siap`) yang terisi halus dan memberi micro-celebration centang hijau saat mencapai 100% siap unduh.
  3. **Floating Toast + Undo Hapus:** Toast mengambang tanpa layout shift (auto-dismiss 3s, pause/reset saat interaksi; 5s khusus Undo hapus) dengan kemampuan mengembalikan item yang terhapus (termasuk mempertahankan resource sampai jendela Undo berakhir).
  4. **Row Completion Pulse & Smart Jump:** Umpan balik visual halus saat baris berubah dari belum lengkap menjadi Siap, ditambah tombol 1-klik *"Lompat ke yang belum lengkap"* yang langsung scroll & memfokuskan kursor ke field kosong pertama.
- **Konsekuensi:** Memerlukan pengelolaan lifecycle resource (`thumbUrl` / `File`) yang menunda `URL.revokeObjectURL` sampai jendela Undo 5 detik benar-benar selesai agar Undo selalu memulihkan thumbnail dengan utuh.

## ADR-014: Responsive Stacked Cards di Perangkat Mobile (≤640px)
- **Status:** Accepted
- **Konteks:** Spreadsheet horizontal tidak ergonomis pada layar ponsel sempit.
- **Keputusan:** Pada viewport `≤640px`, setiap baris kunjungan beradaptasi otomatis menjadi **Stacked Card** vertikal yang lega (Header kartu: Checkbox + Thumbnail + Nama file + Status & tombol Preview; Isi kartu: Tanggal/Hari, Lokasi, dan Uraian tersusun vertikal). Panel Preview/Detail Lanjutan terbuka sebagai sheet layar penuh.
- **Konsekuensi:** Menjaga seluruh 3 isian utama tetap nyaman diketik di layar sentuh minimal target 44px tanpa scroll horizontal.

## ADR-015: Inline Session Bar untuk Konteks Kegiatan & Surat Tugas
- **Status:** Accepted
- **Konteks:** Nama Kegiatan dan Nomor/Tanggal ST berubah-ubah antar-batch atau antar-ST. Menyembunyikannya di balik tombol "Ubah" meningkatkan risiko pengguna lupa mengganti ST saat membuat batch baru.
- **Keputusan:** Menyediakan **Inline Session Bar** 1 baris yang rapi tepat di atas area kerja: berisi input langsung `Nama Kegiatan` dan kontrol inline/chip untuk `Nomor ST` & `Tanggal ST` (opsional). Pengguna dapat langsung mengetik tanpa menekan tombol "Ubah", dan field otomatis tersorot serta difokuskan apabila masih kosong saat ekspor.
- **Konsekuensi:** Konteks tugas selalu terlihat jelas di setiap sesi, terpisah dari Smart Profile Pill (Identitas Pelaksana) di header atas.

## ADR-016: Split Action Button untuk Ekspor Utama & Opsi Tambahan
- **Status:** Accepted
- **Konteks:** Aksi ekspor paling umum adalah mengunduh dokumen Word gabungan (`.docx`). Menyembunyikannya di balik dropdown 2-klik memperlambat alur selesai kerja.
- **Keputusan:** Menggunakan **Split Action Button** sebagai CTA utama di toolbar: tombol utama 1-klik **Unduh Word (.docx)** (disertai label cakupan bila ada seleksi, mis. `Unduh Word (5)`), dengan tombol chevron di sebelahnya untuk membuka menu **ZIP Word terpisah (.zip)** dan **Cetak laporan terpilih**.
- **Konsekuensi:** Memangkas langkah penyelesaian kerja untuk 80%+ kasus penggunaan sambil tetap mempertahankan akses cepat ke ZIP dan Cetak.

## ADR-017: Kontrak Mesin Inti yang Dipertahankan 100%
- **Status:** Accepted
- **Konteks:** Redesign berfokus pada alur, antarmuka, dan UX frontend tanpa merusak keandalan pemrosesan lokal yang sudah terbukti.
- **Keputusan:** Tetap mempertahankan seluruh kontrak mesin inti:
  1. 100% client-side di browser (tanpa backend, tanpa upload foto/Excel ke server).
  2. Unit kerja: 1 kunjungan = 1 hari = 1 foto = 1 laporan (dapat mengalir >1 halaman A4).
  3. Mesin DOCX A4 (210×297mm, margin 10mm/567 twips, Times New Roman 12pt) & Cetak terisolasi.
  4. Mesin Photostamp (5 tata letak, 6 paket cepat, proporsional untuk foto <700px, modal pengaturan, `laper_stamp_config_v2`).
  5. Pencarian wilayah hierarkis (`hierarchy.json`, lazy-loaded `boundaries/{kdkec}.json` & `regions/{kdkec}.json`), verifikasi point-in-polygon, dan format label desa/kecamatan/SLS/SubSLS.
  6. Impor gambar/Excel/CSV gabungan, draf tanpa foto, pencocokan foto tanpa kehilangan metadata, dan disiplin memori (thumbnail ≤150px, decode aktif & sekuensial saat ekspor).
- **Konsekuensi:** Dokumen acuan aktif (`PRD.md`, `DESIGN.md`, `AGENTS.md`) diperbarui agar selaras dengan keputusan UX/UI baru (ADR-001 s.d. ADR-016) sambil mempertahankan seluruh kontrak mesin inti.

## ADR-018: Standar Kualitas Aksesibilitas WCAG 2.2 AA & Operate Craft (Hasil Audit)
- **Status:** Accepted
- **Konteks:** Audit rencana redesign dengan `addyosmani/web-quality-skills` (`accessibility`) dan `pbakaus/impeccable` (`operate`, `craft-floor`, `critique-rubric`) menemukan beberapa celah kontras warna, focus management, clipping dropdown dalam tabel scrollable, jendela Undo terlalu singkat, risiko refresh tak sengaja, dan thumb-zone mobile.
- **Keputusan:**
  1. **Token Kontras Terverifikasi WCAG AA:** Memisahkan token fill/ikon vs teks semantik (`--success-text`, `--warning-text`, `--danger-text`, `--accent-text`) dan menambah `--border-input` agar seluruh teks ≥4,5:1 dan batas input/fokus ≥3:1 pada Light & Dark Mode.
  2. **Overlay Portal & Auto-Flip:** Autocomplete Lokasi, In-cell Preset Popover, dan menu mengambang dirender lewat React Portal (`position: fixed`) agar tidak pernah terpotong oleh container `overflow: auto` dan menghilangkan hack `padding-bottom: 240px`.
  3. **Focus Management & ARIA Lengkap:** Skip link ke daftar kunjungan; `scroll-margin-top`/`bottom` untuk mencegah Focus Not Obscured (WCAG 2.4.11); Slide-over Drawer menggunakan focus trap + restore focus saat tutup; Segmented Tabs memakai WAI-ARIA `tablist`/`tab`/`tabpanel` dengan panah kiri/kanan; input invalid memakai `aria-invalid` + `aria-describedby`.
  4. **Undo Ramah Aksesibilitas (8 detik + Pause + `Ctrl/Cmd+Z`):** Memperpanjang jendela Undo menjadi `8000ms`, menjeda timer saat hover/`focus-within`, dan mendukung pintasan `Ctrl/Cmd+Z` selama buffer Undo aktif.
  5. **Perlindungan Kerja & Navigasi Ergonomis:** Menambahkan `beforeunload` guard saat ada kunjungan aktif; mempertahankan urutan `Tab` alami yang menjangkau tombol Preset + shortcut `Ctrl/Cmd+ArrowUp/ArrowDown` antar-baris; memberi label teks ringkas pada tombol utama (`Stempel`, `Pratinjau`, `Preset`); serta menambahkan **Sticky Bottom Action Bar** pada mobile (`≤640px`).
  6. **Browser Surfaces & FOUC Prevention:** Men-styling `::selection`, `caret-color`, `accent-color`, scrollbar, serta menyetel `data-theme` lewat inline script di `index.html` sebelum render pertama.
- **Konsekuensi:** Implementasi frontend langsung memenuhi standar WCAG 2.2 AA dan disiplin mode Operate sejak iterasi pertama.
