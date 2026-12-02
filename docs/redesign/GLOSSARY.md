# Glossary — Laper Frontend Redesign

Status: Finalized (hasil sesi `grill-with-docs` · 2 Desember 2026).

## Entitas Domain Inti

| Istilah | Definisi | Cakupan / Persistensi |
| --- | --- | --- |
| **Kunjungan (Visit / Report Item)** | Unit kerja terkecil: **1 kunjungan = 1 hari = 1 foto dokumentasi = 1 laporan perjadin** (dapat meluas ke >1 halaman A4 bila uraian panjang). | Sesi kerja aktif (in-memory) |
| **Draf Kunjungan (Draft Visit)** | Kunjungan yang dibentuk dari impor Excel/CSV dan belum memiliki foto dokumentasi. Dapat diedit dan dipratinjau, tetapi belum memenuhi syarat ekspor/cetak. | Sesi kerja aktif |
| **Identitas Pelaksana (Profil Pegawai)** | Data permanen pemilik perangkat: `Nama lengkap & gelar`, `Jabatan`, `Asal Satker`. Jarang berubah antar-laporan. | Persisten di `localStorage` |
| **Konteks Kegiatan / Surat Tugas (Batch Context)** | Data lingkup kegiatan saat ini: `Nama Kegiatan`, `Nomor ST` (opsional), `Tanggal ST` (opsional). Satu ST dapat mencakup 1 atau banyak kunjungan, dan sering berubah antar-sesi/batch. | Default sesi aktif (tersimpan sebagai terakhir dipakai, selalu mudah diganti per sesi; dapat di-override per kunjungan lewat impor) |
| **Photostamp** | Overlay metadata visual (tanggal/jam, koordinat, label wilayah, peta mini poligon) yang dirender ke atas foto dokumentasi di browser. Dapat diaktifkan/nonaktifkan per kunjungan. | Pengaturan gaya persisten di `localStorage` (`laper_stamp_config_v2`); status on/off per kunjungan |
| **Wilayah Spasial & Tujuan** | Wilayah administratif (Kecamatan → Desa/Kelurahan → SLS → SubSLS) dari hierarki lokal yang menghasilkan titik acak valid (point-in-polygon) dan saran otomatis teks `Tujuan perjalanan`. | Per kunjungan |
| **Kesiapan Laporan (Readiness)** | Status kelengkapan syarat wajib ekspor/cetak (foto, identitas, kegiatan, tanggal, tujuan, uraian; ditambah waktu & koordinat/wilayah saat photostamp aktif). | Dihitung reaktif per kunjungan |
| **Isian Utama (Primary Fields)** | 3 data yang hampir selalu diisi manual oleh pengguna pada tiap kunjungan: **Tanggal**, **Lokasi**, dan **Uraian Kegiatan**. | Per kunjungan (harus selalu mudah & cepat diakses) |
| **Isian Lanjutan (Secondary / Fine-tuning Fields)** | Metadata yang sudah memiliki default pintar atau jarang diubah: **Jam (WITA)**, **Override Hari**, **Koordinat manual**, **Tujuan kustom**, dan **Switch Photostamp per foto**. | Per kunjungan (disimpan di panel lanjutan agar tidak memenuhi ruang utama) |

## Istilah Pola UI / UX

| Istilah | Definisi |
| --- | --- |
| **Progressive Canvas** | Layar awal yang fokus dan tenang (hanya satu titik masuk unggah foto/Excel + konteks ringkas) yang bertransformasi halus menjadi workspace kerja lengkap setelah data pertama masuk. |
| **Smart Profile Pill** | Chip/pil ringkas di header untuk Identitas Pelaksana. Menyorot halus bila belum diisi; setelah tersimpan, tetap ringkas dan dapat diklik untuk membuka popover/modal edit. |
| **Inline Session Bar** | Baris konteks 1-baris tepat di atas area kerja untuk langsung mengetik `Nama Kegiatan` serta mengatur `Nomor ST` & `Tanggal ST` opsional tanpa harus membuka dialog terpisah. |
| **Collapsible Inspector / Preview Panel** | Panel sisi kanan yang dapat dibuka-tutup oleh pengguna untuk melihat pratinjau Foto berstempel, pratinjau Laporan A4, dan mengatur Isian Lanjutan, tanpa memaksa ruang layar terus terbagi dua. |
| **Variasi Uraian Otomatis** | Pengisian narasi serentak ke banyak kunjungan terpilih memakai satu konteks skenario yang sama, tetapi dengan variasi kalimat berbeda per kunjungan agar laporan tidak identik satu sama lain. |
| **Spreadsheet Horizontal** | Layout daftar kunjungan desktop di mana seluruh kolom kerja utama (`Seleksi · Foto · Tanggal/Hari · Lokasi · Uraian · Status/Aksi`) berjajar horizontal layaknya tabel Excel untuk pengisian berurutan yang cepat. |
| **Fresh Civic Utility** | Arah visual yang cerah, berenergi, kontras tegas namun ramah (ala Stripe/Wise), dengan sudut lebih membulat, aksen warna hidup, dan hierarki yang sangat jelas. |
| **Dual Theme (Light & Dark)** | Dukungan tema terang dan gelap yang dapat diganti langsung dari header (tersimpan lokal), sambil menjaga kertas pratinjau A4 tetap berwarna putih fisik sebagaimana hasil cetak. |
| **Slide-over Drawer** | Panel kanan mengambang yang meluncur masuk di atas sisi kanan spreadsheet sehingga lebar kolom tabel tetap stabil saat pratinjau/detail lanjutan dibuka. |
| **Compact Auto-Expand Cell** | Sel uraian pada spreadsheet yang default-nya tampil ringkas (2 baris), otomatis memanjang saat difokuskan/diketik, disertai pemicu preset cepat di dalam sel. |
| **Magnetic Drop Overlay** | Lapisan tangkap drag-and-drop seluruh jendela yang muncul animatif begitu pengguna menyeret gambar atau Excel/CSV ke atas aplikasi. |
| **Floating Toast + Undo** | Notifikasi mengambang non-destruktif (tidak menggeser layout) yang mendukung aksi *Urungkan (Undo)* selama 5 detik setelah penghapusan kunjungan. |
| **Split Export Button** | Tombol aksi ekspor terpadu: klik bagian utama langsung mengunduh Word gabungan (`.docx`), sedangkan chevron di sampingnya membuka opsi ZIP Word terpisah & Cetak pilihan. |
| **Responsive Stacked Cards** | Adaptasi otomatis spreadsheet horizontal pada layar HP (≤640px) menjadi kartu vertikal lega dengan urutan Foto/Status → Tanggal → Lokasi → Uraian. |
