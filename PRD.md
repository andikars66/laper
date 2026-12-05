# PRD — Laper (Laporan Perjadin)

Status: spesifikasi produk aktif · Diperbarui: 5 Desember 2026 (Optimalisasi Uraian AI & Redesign UX/UI).

## 1. Objektif dan pengguna

Laper membantu pengguna menyelesaikan laporan perjalanan dinas—baik satuan cepat (1–3 laporan) maupun borongan/massal (10–30+ laporan)—dari foto dokumentasi atau data Excel/CSV dalam satu workspace lokal di browser. Pengguna terutama bekerja melalui laptop/PC dan sesekali HP; bahan awal umumnya foto saja.

**Unit kerja: 1 laporan = 1 kunjungan = 1 hari = 1 foto dokumentasi.** Dua foto dengan tanggal sama tetap dua kunjungan. Sebuah laporan boleh memiliki beberapa halaman A4 bila kontennya panjang. Draf dari Excel boleh belum memiliki foto, tetapi belum siap diekspor atau dicetak.

Identitas produk: **Laper: Laporan Perjadin Cepat**, favicon dokumen hitam-putih. Halaman awal langsung mengarah ke pengalaman kerja Laporan Perjadin tanpa navigasi Geostamp Satuan/Massal.

## 2. Batas produk dan acuan

- Aplikasi statis client-side: React 19, TypeScript, Vite, Tailwind CSS 4, lucide-react; docx, JSZip, XLSX dan Turf untuk pengolahan lokal.
- Foto, spreadsheet, stamping, pencarian wilayah, pembuatan Word/ZIP, dan persiapan cetak tidak dikirim ke backend. Fitur opsional perapi teks **Uraian kegiatan dengan AI** menggunakan proxy ringan Cloudflare Worker (`worker/`) yang dilindungi kode akses tim sekali masuk (`laper_ai_access_v1`) dengan rantai fallback Gemini API → Groq → OpenRouter, serta fallback otomatis ke Uraian Preset lokal disertai peringatan bila seluruh penyedia AI tidak tersedia.
- [DESIGN.md](DESIGN.md) mengatur desain, tema, dan interaksi; [AGENTS.md](AGENTS.md) mengatur pelaksanaan teknis serta verifikasi; [docs/redesign/ADR.md](docs/redesign/ADR.md), [docs/redesign/GLOSSARY.md](docs/redesign/GLOSSARY.md), dan [docs/redesign/BLUEPRINT.md](docs/redesign/BLUEPRINT.md) mencatat keputusan desain redesign.
- Rencana di `docs/redesign-uiux-plan.md` adalah riwayat audit historis, bukan spesifikasi aktif.
- Kode alat stamping lama bukan destinasi produk saat ini. Ekspor JPEG mandiri bukan alasan untuk mengembalikan navigasi Geostamp.

## 3. Alur utama (Progressive Canvas → Spreadsheet Workspace)

1. Pengguna membuka Laper. Identitas pegawai tersimpan ditampilkan sebagai **Smart Profile Pill** ringkas di header; jika belum diisi, pil menyorot halus agar mudah dilengkapi.
2. Saat belum ada kunjungan, pengguna disambut **Progressive Canvas** yang bersih: **Inline Session Bar** untuk `Nama Kegiatan` & `Nomor/Tanggal ST` opsional serta satu area unggah/seret gambar atau Excel/CSV. Jenis file dikenali otomatis; drag-and-drop juga aktif di seluruh jendela melalui **Magnetic Drop Overlay**.
3. Begitu gambar atau Excel/CSV masuk, antarmuka bertransisi ke **Active Spreadsheet Workspace**. Gambar membentuk atau melengkapi kunjungan; spreadsheet dapat membentuk draf terlebih dahulu tanpa foto.
4. Pengguna melengkapi **3 Isian Utama** per kunjungan langsung di baris Spreadsheet Horizontal: **Tanggal**, **Lokasi**, dan **Uraian Kegiatan** (didukung optimalisasi poin ke narasi formal 80–120 kata dengan **AI**, tombol ikon **Preset** in-cell, serta aksi massal di toolbar seleksi).
5. Pengguna dapat membuka **Slide-over Drawer** (tertutup secara default) kapan saja untuk memeriksa pratinjau **Foto**, pratinjau **Laporan A4**, atau mengatur **Isian Lanjutan** (Jam, Override Hari, Koordinat, Tujuan Kustom, Switch Photostamp). Semua pratinjau reaktif tanpa tombol Generate/Terapkan.
6. Pengguna memantau **Progress Bar Kesiapan Live** (dengan aksi **Lompat ke yang belum lengkap** bila masih ada kekurangan), lalu mengekspor lewat **Split Export Button** (1-klik **Unduh Word (.docx)**, atau menu **ZIP Word terpisah** dan **Cetak pilihan**).

## 4. Pemisahan domain profil vs kegiatan & workspace

- **Identitas Pelaksana (Profil Pegawai):** `Nama lengkap & gelar`, `Jabatan`, `Asal Satker` jarang berubah sehingga disimpan di `localStorage` dan dikelola lewat **Smart Profile Pill** di header (popover/dialog).
- **Konteks Kegiatan / Surat Tugas (Batch Context):** `Nama Kegiatan`, `Nomor ST` (opsional), dan `Tanggal ST` (opsional) sering berubah antar-surat tugas. Keduanya tampil permanen dalam **Inline Session Bar** 1-baris tepat di atas area kerja agar langsung terlihat dan dapat diketik tanpa membuka dialog pengaturan profil.
- **Toolbar kerja & kesiapan:** Memuat `+ Tambah foto`, menu popover `Impor excel` (auto-close), **Progress Bar Kesiapan Live** (`X dari Y siap` + tombol **Lompat ke yang belum lengkap** bila belum 100%), tombol **Pratinjau & Detail** untuk membuka Slide-over Drawer, serta **Split Export Button** (`Unduh Word` + chevron opsi ZIP/Cetak).
- **Spreadsheet Horizontal (Desktop):** Berjalan 100% lebar layar saat drawer tertutup, dengan kolom: Checkbox seleksi, **Dokumentasi** (thumbnail aksi 56×56px, nama file, penanda foto asli bila stempel off), **Tanggal / hari** (input tanggal type-able + nama hari), **Lokasi** (combobox autocomplete wilayah), **Uraian kegiatan** (sel **Compact Auto-Expand** 2 baris default yang melebar saat fokus + tombol preset/variasi cepat in-cell), serta **Status & Aksi** (badge `Siap`/`Lengkapi` + tombol ikon Pratinjau).
  - Navigasi keyboard `Tab` bergerak mulus: `Tanggal baris N` → `Lokasi baris N` → `Uraian baris N` → `Tanggal baris N+1`.
  - **Hanya thumbnail** membuka pemilih/pengganti foto baris itu. Thumbnail kosong bertuliskan **Tambah foto**. Checkbox hanya mengatur seleksi. Tombol ikon Pratinjau atau aksi klik pada header/identitas baris membuka Slide-over Drawer.
- **Selection Toolbar kontekstual:** Muncul saat ≥1 baris dicentang, memuat jumlah terpilih, aksi utama **Rapikan AI (batch)** untuk merapikan poin kunjungan terpilih sekaligus, pemilih sekunder **Preset serentak**, **Hapus N terpilih** (dengan Undo 8 detik), dan **Batal pilih**.
- **Penghapusan + Undo:** Penghapusan tunggal ada di header Slide-over Drawer; penghapusan massal ada di toolbar seleksi. Setiap penghapusan memunculkan Floating Toast berisi aksi **Urungkan (Undo)** selama 5 detik yang memulihkan kunjungan beserta seluruh metadata dan thumbnail-nya.
- **Mobile (≤640px):** Spreadsheet otomatis beradaptasi menjadi **Responsive Stacked Cards** vertikal (Header kartu: Checkbox + Thumbnail + Nama file + Status + Pratinjau; Isi kartu: Tanggal/Hari, Lokasi, Uraian tersusun lega ke bawah). Slide-over Drawer tampil layar penuh.

## 5. Impor, draf, dan pemasangan foto

Format input: gambar yang didukung browser (utama JPG, PNG, WebP), XLSX, XLS, CSV. Tombol unggah di Progressive Canvas dan drag-and-drop seluruh jendela (**Magnetic Drop Overlay**) menerima gambar dan Excel/CSV. Satu proses gabungan menerima satu spreadsheet dan beberapa gambar: metadata diproses dahulu, lalu foto dipasangkan. Beberapa spreadsheet sekaligus ditolak dengan pesan jelas.

Impor ke daftar kosong membentuk satu draf per baris yang dikenali. Baris kosong diabaikan; variasi header/tanggal/nama wilayah ditangani. Draf tanpa foto dapat diedit dan dipratinjau A4 dengan placeholder, tidak didecode sebagai gambar.

| Kolom | Makna |
| --- | --- |
| nama_foto | Nama file untuk pencocokan, opsional |
| tanggal, jam | Tanggal kunjungan dan waktu foto |
| lokasi | Nama/konteks wilayah atau ID |
| koordinat, catatan | Koordinat khusus dan catatan foto, opsional |
| uraian / uraian_kegiatan, tujuan, nama_kegiatan | Narasi, tujuan khusus, kegiatan |
| nomor_st, tanggal_st, nama_pelaksana, jabatan | Nilai khusus per kunjungan |

Pemasangan foto berikutnya:

1. Reservasi kecocokan nama aktual atau nama yang diharapkan dari Excel, case-insensitive, dengan/tanpa ekstensi.
2. Foto tanpa kecocokan dipasang ke kunjungan aktif di preview. Fallback aktif dipakai maksimal sekali per batch agar tidak menimpa berulang.
3. Foto sisanya menjadi kunjungan baru. Bila belum ada kunjungan aktif sebelumnya, gunakan kunjungan pertama yang tersedia sebagai fallback.
4. Penggantian dari thumbnail/panel Foto selalu menargetkan ID yang ditangkap sebelum pemilih file dibuka.

Pertahankan ID, metadata, narasi, tujuan kustom dan switch photostamp saat foto diganti. Perbarui file, nama, dimensi, thumbnail, status foto; lepaskan resource lama.

Pemetaan baris spreadsheet ke kunjungan yang sudah ada perlu tetap dapat diperiksa. Target keamanan pemetaan: nama tidak cocok/ambigu tidak boleh diam-diam menimpa foto lain; pemetaan urutan harus eksplisit.

## 6. Slide-over Drawer, detail lanjutan, dan perlakuan foto

Panel kanan (**Slide-over Drawer**) tertutup secara default agar spreadsheet mendapat lebar penuh, dan meluncur di atas sisi kanan layar saat dibuka (tanpa menggeser/menyempitkan tabel). Drawer memuat tab **Foto · Laporan A4 · Detail Lanjutan** dan navigasi footer `← Sebelumnya / Berikutnya →`.

- Tanggal, waktu dan hari dapat diketik atau dipilih dari ikon di dalam input. Popup kalender/jam mengikuti sisi kiri box terkait.
- Hari otomatis mengikuti perubahan tanggal, tetapi dapat dioverride manual pada Detail Lanjutan. Nilai efektif digunakan konsisten di daftar, stempel, A4 dan Word. Dropdown Hari menutup saat memilih, klik/fokus keluar atau Escape.
- Switch **Tambah photostamp** berada di Detail Lanjutan. On adalah default; off menggunakan foto asli tanpa overlay tambahan.
- Pilihan gaya photostamp: Tersedia 5 tata letak stempel (Kartu Modern, Banner Bawah, Formal Kedinasan, Teks Minimalis, Kapsul Ringkas) dengan default **Hitam Putih · Poligon Bersih**. Pengaturan dapat diakses lewat tombol ikon gear di header atas serta di tab Foto/Detail Lanjutan, menggunakan dialog `<dialog>` ringkas dengan pratinjau langsung.
- Paket cepat & kustomisasi komponen: Pengguna dapat memilih 6 paket cepat (Hitam Putih · Poligon sebagai default, Hitam Putih · Serif, Hijau Emerald, Biru Safir, Emas Kedinasan, Monospace Teknis) atau mengatur tata letak, warna, huruf (Plus Jakarta Sans, Times New Roman, JetBrains Mono, System UI), dan bentuk peta mini wilayah (Poligon Bersih, Lingkaran Radar, Garis Bidik, Pin Lokasi, atau sembunyikan).
- Parameter penempatan dan ukuran: posisi stempel 4 sudut (kiri bawah, kanan bawah, kiri atas, kanan atas), ukuran teks (Kecil 85%, Standar 100%, Besar 115%), dan kepekatan latar (50%, 68%, 85%).
- Proporsi stempel mengikuti lebar foto, termasuk foto kecil dari WhatsApp. Foto di bawah 700px memakai layout acuan 700px lalu seluruh overlay diskalakan kembali; resolusi foto tidak dinaikkan. Tanggal/jam, koordinat dan teks wilayah membungkus sesuai ruang yang tersedia.
- Pengaturan stempel tersimpan persisten di localStorage (`laper_stamp_config_v2`) dan diterapkan konsisten ke tab Foto, tab Laporan A4, dokumen Word gabungan, file ZIP, serta dialog Cetak.
- Mode foto asli menyembunyikan jam/koordinat, tidak mewajibkannya, dan tidak melakukan sampling batas wilayah. Resize/JPEG untuk dokumen tetap diperbolehkan; stempel yang sudah ada tidak dihapus.
- Preview Foto juga merupakan kontrol untuk mengganti dokumentasi, dapat diakses lewat keyboard.
- Optimalisasi AI & Preset uraian: Pengguna dapat menuliskan poin singkat hasil pengawasan/pendataan lalu menekan tombol ikon kilau **AI** (`Alt+R`) untuk merekonstruksinya menjadi 1 paragraf formal 80–120 kata secara langsung (dengan opsi *Buat ulang* dan *Kembalikan poin awal*). Bila seluruh penyedia AI tidak siap, sistem otomatis mengisi variasi preset paling relevan disertai toast peringatan kuning. Preset manual tetap tersedia sebagai aksi ikon sekunder per baris, di Detail Lanjutan, maupun secara massal.

## 7. Lokasi dan tujuan perjalanan

Sumber hierarki `public/data/hierarchy.json`; batas `public/data/boundaries/{kdkec}.json` dan `public/data/regions/{kdkec}.json` dimuat saat diperlukan. Data persiapan berasal dari `peta_sls_20260202.geojson`; file mentah tidak masuk bundle frontend. Koordinat WGS84 [longitude, latitude], format stempel latitude, longitude enam desimal.

- Kata kecamatan/desa/kelurahan/dusun/SLS/SubSLS menjadi petunjuk tingkat wilayah. Jangan membuang konteks sehingga Desa Kopang berubah menjadi pencarian SLS bernama Kopang.
- ID tepat diprioritaskan, lalu nama tepat pada tingkat/konteks yang diminta, awalan/token, kemudian saran typo yang perlu dipilih. Nama ambigu tidak diputuskan dari kandidat pertama.
- Dropdown menyediakan kecamatan, desa, SLS, SubSLS. SLS ditampilkan sekali dengan jumlah SubSLS; tersedia penelusuran dalam induk dan Lihat hasil lainnya.
- ID internal dipisahkan dari label manusia serta tujuan laporan. Saat lokasi baru diproses, metadata wilayah lama tidak boleh tetap dianggap valid.
- Tujuan otomatis berasal dari nama/hierarki **wilayah terpilih**, bukan ID maupun SLS kebetulan tempat titik acak jatuh. Tujuan kustom, termasuk kosong, dipertahankan sampai Gunakan tujuan dari lokasi dipilih. Kosong tetap gagal validasi.
- Koordinat acak diverifikasi point-in-polygon. Pilihan desa/kecamatan memiliki catatan bahwa koordinat diacak dalam cakupan desa/kelurahan atau kecamatan dan bukan GPS asli foto.
- Label photostamp desa: `iddesa ● Desa [nama] ● Kec [nama kecamatan]`; kecamatan: `idkec ● Kec [nama]` (ID kecamatan lengkap, contoh 5202010). Mini poligon menampilkan batas gabungan seluruh desa/kecamatan terpilih dari data `regions/{kdkec}.json` yang lazy-loaded, bukan SubSLS hasil sampling. Format SLS/SubSLS tetap; berlaku di preview dan seluruh keluaran.
- Mode foto asli tetap dapat memilih lokasi untuk tujuan otomatis tanpa sampling koordinat. Tujuan juga dapat diketik langsung tanpa lokasi spasial.

## 8. Profil, dokumen, dan keluaran

Profil Nama, Jabatan, Asal Satker dan konteks ST terakhir disimpan lokal; default satker BPS Kabupaten Lombok Tengah. Jangan mengisi identitas/kegiatan contoh seolah data pengguna. Default tanggal adalah tanggal lokal perangkat; jam default 09–15 dengan menit/detik acak. Default tidak menimpa nilai manual/impor.

Dokumen: A4 210 × 297mm, margin 10mm/567 twips seluruh sisi, Times New Roman 12pt. Laporan ringkas satu halaman; konten panjang mengalir ke halaman berikutnya tanpa pemotongan atau pengecilan font di bawah standar. Setiap laporan baru mulai pada halaman baru.

Struktur: judul LAPORAN PERJALANAN DINAS; perihal dan Praya/tanggal; tujuan surat kepada Kepala BPS Kabupaten Lombok Tengah; pembuka ST; rincian Nama, Jabatan, Asal Satker, Tujuan, Hari/Tanggal, Uraian, Dokumentasi; tanda tangan pelaksana.

ST opsional. Jika nomor tersedia, pembuka menyebut nomor dan tanggal bila tersedia. Jika nomor kosong, gunakan: “Berdasarkan surat tugas sebelumnya bersama ini disampaikan laporan perjalanan dinas kegiatan [Nama Kegiatan] sebagai berikut:”.

Gambar dokumen proporsional, lebar sekitar 9,5cm sesuai layout, maksimal 1200px dan JPEG sekitar 85%. Ini terpisah dari ekspor foto mandiri yang harus mempertahankan resolusi asli bila fitur itu digunakan.

**Split Export Button**:

- Tombol utama **Unduh Word (.docx)**: langsung mengunduh Word gabungan (memakai seleksi bila ada, atau semua laporan bila tidak ada seleksi).
- Menu chevron: **ZIP Word terpisah (.zip)** (seleksi atau semua), **Cetak laporan terpilih** (hanya yang dicentang; nonaktif tanpa seleksi), serta ringkasan cakupan.
- Cetak menyiapkan dokumen terisolasi dari UI/zoom/tema preview, A4 putih tanpa margin ganda, lalu membuka dialog cetak browser dan membersihkan sesudahnya.
- Validasi foto, identitas, kegiatan, tanggal, tujuan dan uraian; mode stempel juga memerlukan waktu serta lokasi/koordinat valid. Bila gagal validasi, aplikasi langsung mengarahkan fokus ke field/baris yang bermasalah disertai penjelasan yang jelas.

Preview A4 menggunakan tinggi konten terukur untuk pagination, jumlah halaman, persentase zoom, zoom masuk/keluar dan default fit-to-box seluruh halaman. Kesetaraan halaman browser dengan Word/WPS tidak boleh diasumsikan tanpa uji.

## 9. Notifikasi, tema, dan performa

- **Floating Toast:** Bertipe eksplisit — hijau berhasil, kuning peringatan/berhasil dengan catatan, merah gagal/validasi — mengambang dalam container `aria-live` permanen tanpa menggeser layout. Auto-dismiss `3500ms` (dan `8000ms` untuk toast beraksi **Urungkan / Undo** dengan pause saat hover/`focus-within` serta pintasan `Ctrl/Cmd+Z`); tombol tutup menutup langsung. Progres proses aktif dan status kelengkapan baris tidak memakai timer toast.
- **Proteksi Sesi:** Peringatan `beforeunload` aktif selama terdapat ≥1 kunjungan agar data sesi tidak hilang karena refresh tak sengaja.
- **Tema Light & Dark:** Pengguna dapat beralih antara Light Mode dan Dark Mode melalui tombol di header (tersimpan lokal, tanpa FOUC). Kertas pratinjau A4 dan keluaran cetak/DOCX selalu tetap putih fisik.
- **Disiplin Memori:** Daftar menyimpan `File` dan thumbnail maksimal 150px. Hanya foto aktif saat drawer/pratinjau dibuka yang didecode; ekspor/print menyiapkan foto sekuensial dan melepaskan bitmap/canvas tiap giliran. Saat penghapusan mendukung Undo 8 detik, `URL.revokeObjectURL` ditunda hingga jendela Undo berakhir agar pemulihan utuh.
- Target update metadata preview aktif <30ms setelah foto/data siap. Upload/decode/fetch/ekspor asinkron dengan indikator progres.

## 10. Kriteria penerimaan

- Progressive Canvas (kosong) bertransisi halus ke Active Spreadsheet Workspace (≥1 data) tanpa tombol unggah ganda atau panel kanan mati.
- Profil Pegawai (Smart Profile Pill) terpisah jelas dari Konteks Kegiatan/ST (Inline Session Bar).
- 3 Isian Utama (Tanggal, Lokasi, Uraian) dapat diisi cepat di Spreadsheet Horizontal dengan urutan `Tab` alami + `Ctrl/Cmd+ArrowUp/Down`, Compact Auto-Expand Uraian, dan preset in-cell via Portal maupun massal (variasi otomatis).
- Slide-over Drawer tertutup secara default, terbuka halus tanpa menggeser kolom spreadsheet, memakai focus trap + WAI-ARIA Tabs (`Foto`, `Laporan A4`, `Detail Lanjutan`) + navigasi Sebelumnya/Berikutnya.
- Microinteractions (Magnetic Drop Overlay, Progress Bar Kesiapan Live, Row Completion Pulse, Smart Jump, Floating Toast + Undo 8 detik / `Ctrl+Z`, Mobile Sticky Bottom Bar, `beforeunload` guard) serta Light/Dark Mode terverifikasi WCAG 2.2 AA bekerja konsisten dan menghormati `prefers-reduced-motion`.
- Foto-first, spreadsheet-first, input gabungan, draf tanpa foto, pencocokan foto, pencarian wilayah berkonteks, photostamp on/off, DOCX/ZIP valid, dan cetak pilihan tetap lulus seluruh verifikasi.
