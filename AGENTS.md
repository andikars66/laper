# AGENTS.md — Laper

Pedoman implementasi, modifikasi dan perawatan Laper: Laporan Perjadin Cepat. Diperbarui 5 Desember 2026 (Optimalisasi Uraian AI & Redesign UX/UI).

## 1. Acuan dan cara kerja

- Baca [PRD.md](PRD.md) untuk objektif/perilaku produk, [DESIGN.md](DESIGN.md) untuk spesifikasi visual/interaksi, serta [docs/redesign/ADR.md](docs/redesign/ADR.md), [docs/redesign/GLOSSARY.md](docs/redesign/GLOSSARY.md), dan [docs/redesign/BLUEPRINT.md](docs/redesign/BLUEPRINT.md) untuk keputusan desain aktif. Instruksi pengguna terbaru mengalahkan dokumen ini.
- Perbarui acuan secara konsisten saat keputusan produk berubah; jangan menumpuk catatan revisi yang saling bertentangan. `docs/redesign-uiux-plan.md` bersifat historis.
- Pertahankan stack React 19, TypeScript/ES2022+, Vite dan Tailwind 4. Gunakan state React terisolasi, identitas kunjungan stabil, dan satu sumber metadata bagi semua keluaran.
- Kerjakan perubahan dalam lingkup permintaan. Jangan mengembalikan UI lama atau navigasi Geostamp Satuan/Massal hanya karena kodenya masih ada. Jangan mengklaim pengujian yang belum dijalankan.

## 2. Arsitektur wajib

- Semua parsing, pencarian, stamping, Word/ZIP dan persiapan print berjalan di browser. Dilarang menambahkan backend Express/FastAPI/Django/Flask atau layanan generate dokumen/headless browser server.
- Pengecualian terkendali: fitur opsional **Optimalisasi Uraian AI** memakai satu proxy serverless ringan **Cloudflare Worker** (`worker/`) khusus teks uraian (dilindungi kode akses kantor via token HMAC-SHA256 dan fallback 3 lapis: Gemini API → Groq → OpenRouter, lalu fallback lokal ke Uraian Preset bila seluruh AI tidak tersedia). API key LLM dan kode akses wajib disimpan di Cloudflare Secrets, tidak boleh ditanam di bundle frontend.
- Node/Vite untuk build dan pengembangan lokal diperbolehkan; bukan backend aplikasi yang dikirim ke pengguna.
- Jangan pernah mengirim foto atau file spreadsheet ke server.
- Jangan memuat raw `peta_sls_20260202.geojson` (~23MB) ke bundle/frontend. Data preparation boleh memakai Python/GeoPandas; keluarkan hierarki ringkas serta batas per kecamatan yang lazy-loaded.

## 3. Kontrak produk dan UX redesign yang harus dijaga

- Satu laporan = satu kunjungan = satu hari = satu foto; satu laporan dapat berlanjut ke beberapa halaman A4. Draf boleh belum punya foto.
- Halaman awal menggunakan **Progressive Canvas** (0 data) yang bertransisi ke **Active Spreadsheet Workspace** (≥1 data). Nama tab `Laper: Laporan Perjadin Cepat`, favicon dari `public/favicon.svg`. Tidak ada navigasi Geostamp Satuan/Massal.
- Pisahkan **Identitas Pelaksana** (Nama, Jabatan, Asal Satker via **Smart Profile Pill** di header) dari **Konteks Kegiatan / ST** (Nama Kegiatan, Nomor ST, Tanggal ST via **Inline Session Bar** 1-baris langsung ketik).
- **Spreadsheet Horizontal** (desktop) memakai lebar penuh dengan 3 Isian Utama dapat langsung diisi (`Tanggal / hari`, `Lokasi`, `Uraian kegiatan` Compact Auto-Expand + 2 tombol ikon in-cell tanpa teks: ikon daftar untuk `Preset` sekunder dan ikon kilau `AI` utama, serta shortcut `Alt+R`) dan alur `Tab` berurutan. Di HP (`≤640px`), beradaptasi menjadi **Responsive Stacked Cards**.
- **Slide-over Drawer** (kanan) tertutup secara default dan meluncur di atas sisi kanan tanpa menyempitkan kolom spreadsheet; memuat tab `Foto`, `Laporan A4`, `Detail Lanjutan`, dan navigasi `Sebelumnya/Berikutnya`.
- Hanya thumbnail dokumentasi membuka pemilih foto baris itu; checkbox khusus seleksi; tombol Pratinjau membuka drawer pada baris terkait. Target penggantian dicatat sebelum pemilih terbuka.
- Pencocokan foto: reservasi nama aktual/harapan Excel dahulu; fallback ke kunjungan aktif maksimal sekali per batch; sisanya baris baru. Jangan menimpa berulang atau menghapus metadata saat ganti foto. Bersihkan resource lama.
- **Penghapusan + Undo 8 detik (`Ctrl/Cmd+Z`):** Hapus satu di header drawer; hapus seleksi di toolbar seleksi. Simpan buffer Undo sementara dan tunda `URL.revokeObjectURL` sampai jendela Undo 8 detik berakhir agar pemulihan utuh tanpa thumbnail rusak.
- **Split Export Button:** Klik utama langsung unduh Word gabungan (`.docx`), chevron membuka ZIP Word terpisah & Cetak pilihan. Di HP (`≤640px`), sediakan **Sticky Bottom Action Bar** di thumb-zone.
- Semua preview reaktif tanpa Generate/Terapkan. Aksi unggah, seleksi massal, ekspor dan cetak tetap eksplisit. Tambahkan `beforeunload` guard saat ada ≥1 kunjungan aktif.

## 4. Impor dan integritas state

- Terima gambar atau Excel/CSV sebelum maupun sesudah foto. Area Progressive Canvas dan **Magnetic Drop Overlay** (seluruh jendela) menerima kedua jenis file. Input gabungan: maksimal satu spreadsheet, proses metadata dahulu lalu foto.
- Parser toleran baris kosong, variasi header/tanggal/nama lokasi. Draf tanpa foto menyimpan penanda eksplisit; jangan decode File placeholder atau menganggapnya dokumentasi valid.
- Draf dapat diedit/preview, tetapi ekspor dan cetak memerlukan foto. Pemasangan foto mempertahankan ID, hari/tanggal/jam, lokasi, tujuan, uraian, profil/ST dan switch.
- Pemetaan metadata spreadsheet ke baris yang sudah ada perlu dapat diperiksa. Jangan diam-diam memakai urutan saat nama tidak cocok/ambigu; pemetaan urutan harus eksplisit.
- Hasil async tidak boleh menimpa pilihan lokasi atau edit yang lebih baru. Nonaktifkan hasil spasial lama selama resolusi lokasi baru berlangsung.
- Profil, konteks ST terakhir, tema (`laper_theme`), mode dekorasi musim dingin (`laper_atmosphere_mode`, default `'winter'`), konfigurasi photostamp (`laper_stamp_config_v2`), dan sesi akses AI kantor (`laper_ai_access_v1`) disimpan di `localStorage`. Tanggal default lokal hari ini, waktu 09–15 dengan menit/detik acak; jangan menimpa nilai manual/impor.

## 5. Lokasi dan koordinat

- CRS WGS84 EPSG:4326, geometri [longitude, latitude]; stempel menulis latitude, longitude tepat enam desimal.
- Parse tingkat wilayah dari kecamatan/desa/kelurahan/dusun/SLS/SubSLS, pertahankan konteks. Jangan membuang kata tingkat sehingga makna query berubah.
- ID tepat, nama tepat/konteks, awalan/token, lalu saran typo. Ambiguitas perlu pilihan, bukan kandidat pertama. SLS ditampilkan sekali, SubSLS dapat ditelusuri; daftar hasil memiliki jumlah dan perluasan.
- Pisahkan ID internal, label manusia dan tujuan. Tujuan otomatis berasal dari wilayah terpilih, bukan anak wilayah kebetulan hasil sampling. Tujuan kustom termasuk kosong tetap dipertahankan; kosong gagal validasi. Sediakan reset ke otomatis.
- Verifikasi setiap titik acak dengan point-in-polygon, bukan bbox saja. Setelah maksimal 100 percobaan, gunakan fallback deterministik yang diverifikasi berada dalam poligon; centroid yang jatuh di luar/di lubang bukan fallback valid.
- Desa/kecamatan menampilkan catatan cakupan koordinat acak; jangan mengklaim GPS asli foto.
- Label photostamp desa: `iddesa ● Desa [nama] ● Kec [nama kecamatan]`; kecamatan: `idkec ● Kec [nama]` (ID kecamatan lengkap, contoh 5202010). Mini poligon menampilkan batas gabungan seluruh desa/kecamatan terpilih dari data `regions/{kdkec}.json` yang lazy-loaded, bukan SubSLS hasil sampling. Format SLS/SubSLS tetap.

## 6. Photostamp dan memori

- Switch **Tambah photostamp** berada di tab Detail Lanjutan pada Slide-over Drawer, on secara default; gunakan `role="switch"`, `aria-checked`, keyboard dan fokus terlihat. Dialog pengaturan photostamp dapat dibuka via menu `Setelan` → `Pengaturan Photostamp` di header atas dan di tab Foto/Detail Lanjutan, dengan live preview real-time dan default **Hitam Putih · Poligon Bersih**.
- Pengaturan stempel (style layout, paket cepat warna & font, peta mini wilayah, posisi 4 sudut, ukuran teks, kepekatan latar) tersimpan di `localStorage` (`laper_stamp_config_v2`) dan berlaku konsisten di Foto, A4, Word gabungan, ZIP dan cetak.
- Off memakai isi foto asli pada preview/A4/Word/ZIP/cetak, tanpa overlay baru. Jam/koordinat disembunyikan dan tidak wajib; pencarian lokasi untuk tujuan tidak melakukan sampling atau memuat boundaries.
- Daftar hanya menyimpan `File` dan thumbnail maksimal 150px. Decode preview hanya ketika foto aktif dibutuhkan oleh drawer/preview; tutup bitmap saat berganti/menutup/unmount. Jangan decode semua foto besar sekaligus.
- Ekspor/print: decode satu → render/optimasi → blob/payload terkompresi → tutup bitmap dan kosongkan canvas → berikutnya. Bersihkan object URL saat ganti/hapus (setelah jendela Undo berakhir) dan setelah download tidak lagi dipakai.
- Typography stempel proporsional: `Math.max(14, Math.round(layoutWidth * 0.02))`, dengan `layoutWidth = Math.max(700, canvas.width)`. Untuk foto di bawah 700px, skalakan seluruh overlay kembali ke lebar foto agar batas minimum 14px tidak membesarkan stempel; resolusi foto keluaran tetap.

## 7. Dokumen, preview dan print

- Gunakan docx client-side. A4 210 × 297mm, margin seluruh sisi 10mm/567 twips, Times New Roman 12pt/24 half-points.
- Konten panjang berlanjut secara natural. Jangan memotong teks, memaksa satu halaman, memakai heuristik jumlah karakter saja, atau mengecilkan font untuk menyembunyikan overflow.
- Gambar proporsional, sekitar 9,5cm sesuai layout, maksimal 1200px, JPEG ~85%. Foto asli mengikuti optimasi yang sama tanpa stempel tambahan.
- Nomor/tanggal ST opsional. Jika nomor ada, sebut nomor dan tanggal bila ada; jika kosong gunakan pembuka “Berdasarkan surat tugas sebelumnya bersama ini disampaikan laporan perjalanan dinas kegiatan [Nama Kegiatan] sebagai berikut:”.
- Word gabungan/ZIP memakai seleksi bila ada, semua bila tidak; jelaskan cakupan. Setiap laporan mulai halaman baru, nama file tidak saling menimpa.
- Cetak hanya seleksi; nonaktif tanpa seleksi. Siapkan dokumen terisolasi A4 putih (bebas pengaruh Dark Mode/UI/zoom), margin 10mm tanpa margin ganda; tunggu foto/font/layout siap, buka dialog browser dan bersihkan sesudahnya.
- Validasi foto, identitas, kegiatan, tanggal, tujuan, uraian; mode stempel juga waktu serta hasil lokasi/koordinat. Jangan melewati laporan gagal diam-diam; arahkan fokus pengguna ke kekurangan pertama.
- Preview A4 fit-to-box seluruh halaman secara default, zoom `−/+`, persentase dan jumlah halaman. Kertas preview selalu putih di Light maupun Dark Mode.

## 8. Interaksi, tema, aksesibilitas dan notifikasi

- Ikuti rincian [DESIGN.md](DESIGN.md) dan [docs/redesign/BLUEPRINT.md](docs/redesign/BLUEPRINT.md), termasuk sistem **Fresh Civic Utility**, **Dual Theme (Light/Dark)** via semantic CSS tokens terverifikasi WCAG 2.2 AA, React Portal (`position: fixed` + auto-flip) untuk overlay dalam tabel, popover auto-close, WAI-ARIA Tabs & Drawer focus trap, skip link, `scroll-margin` anti-obscured focus, dan adaptasi Mobile Stacked Cards + Sticky Bottom Bar.
- Hormati `prefers-reduced-motion` untuk semua transisi dan microinteractions (drawer, progress bar, row pulse, drop overlay, floating toast, serta dekorasi musim dingin di menu `Setelan` yang juga otomatis jeda saat sibuk/tab tersembunyi dan terisolasi dari A4/cetak).
- **Floating Toast** bertipe eksplisit (`success` hijau, `warning` kuning, `error` merah; `role="alert"` untuk error) dalam container `aria-live` permanen tanpa layout shift. Auto-dismiss `3500ms` (`8000ms` untuk toast Undo dengan pause saat hover/`focus-within` dan shortcut `Ctrl/Cmd+Z`), tombol tutup menutup langsung. Bersihkan timer pada unmount; jangan klasifikasi lewat regex pesan.
- Progres proses berjalan dan status kelengkapan baris bukan timer toast dan tetap tampil sesuai keadaan aktual.

## 9. Gate verifikasi

- Jalankan `npm run build` dan `git diff --check` untuk perubahan implementasi yang relevan. Dokumentasi saja cukup diperiksa konsistensi/diff/link; jangan mengklaim runtime sudah diuji.
- Periksa build produksi pada 1440/768/390px di **Light Mode dan Dark Mode**, termasuk kontras WCAG AA, skip link, keyboard/fokus (Focus Not Obscured), Portal overlay tanpa clipping, Slide-over Drawer focus trap & restore focus, WAI-ARIA Tabs, Compact Auto-Expand Uraian, Hari dismiss, thumbnail vs tombol pratinjau vs checkbox, Undo hapus 8 detik / `Ctrl+Z`, dan ganti foto tanpa kehilangan metadata.
- Uji foto-first, spreadsheet-first, input gabungan, Magnetic Drop Overlay, nama cocok/fallback aktif/batch, draf belum foto, lokasi ambigu/berkonteks, tujuan otomatis/kustom/kosong.
- Uji switch on/off pada Foto/A4/Word/ZIP/cetak, validasi + Smart Jump, Progress Bar 100%, Floating Toast timer/pause, pagination pendek/panjang dan cetak pilihan (memastikan putih bersih meski sedang Dark Mode).
- Uji 10/50/100 foto termasuk >10MB untuk memori/respons. Catat keterbatasan dan pengujian yang belum dilakukan.
