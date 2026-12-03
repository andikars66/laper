# Glossary — Laper Motion System

Status: Finalized (hasil sesi `grill-with-docs` · 2 Desember 2026).

| Istilah | Definisi |
| --- | --- |
| **Hybrid Motion Personality** | Pembagian karakter gerak menjadi dua lapis: *Expressive* untuk transisi makro antar-state/panel besar dan *Snappy* untuk interaksi mikro berulang di dalam tabel. |
| **Shared-Element Morph (`layoutId`)** | Transisi Framer Motion yang memindahkan dan mengubah ukuran elemen secara kontinu antar dua tampilan berbeda (khususnya `SessionContextBar` dari lebar ringkas State 0 ke lebar penuh State ≥1 dan sebaliknya). |
| **Anticipation Beat** | Gerakan awal singkat (~250ms, sedikit menyempit `scaleX: 0.94`) pada `SessionContextBar` sebelum mekar melebar ke workspace penuh, mengikuti prinsip animasi klasik *anticipation* agar morph terasa hidup dan teatrikal. |
| **Loading Bridge** | Jembatan visual animatif di antara klik/drop/paste file hingga data kunjungan siap tampil, sehingga perpindahan State 0 → State ≥1 tidak terasa kaget atau berkedip. |
| **Choreographed Stagger** | Urutan masuk komponen yang saling menyusul singkat (`30–60ms`)—misalnya `SessionContextBar` morph lebih dulu, lalu Action Bar, lalu baris-baris tabel. |
| **Smart Performance Threshold** | Batas adaptif (`≤ 20` baris untuk stagger/FLIP penuh, otomatis disederhanakan pada `> 20` baris) agar animasi tetap 60fps pada batch 50–100 foto. |
| **Reduced Motion Compliance** | Pengaturan global `<MotionConfig reducedMotion="user">` yang mematikan pergeseran/spring berlebih saat pengguna mengaktifkan *Reduce Motion* di sistem operasi. |
| **FLIP Layout Reorder** | Teknik *First-Last-Invert-Play* (`layout="position"`) yang membuat baris tabel meluncur mulus ke posisi baru saat disortir atau saat baris di atasnya dihapus. |
| **Sliding Tab Pill** | Indikator tab aktif berbasis `layoutId` yang meluncur secara kontinu antar tab `Foto`, `Laporan A4`, dan `Detail Lanjutan` di Slide-over Drawer. |
| **Directional Content Slide** | Pergeseran pratinjau Foto/A4 mengikuti arah navigasi kunjungan (`Sebelumnya` vs `Berikutnya`) agar orientasi urutan kunjungan terasa natural. |
| **Toast Countdown Bar** | Garis progres tipis di tepi bawah Floating Toast yang menunjukkan sisa waktu auto-dismiss (3,5 dtk / 8 dtk Undo) dan ikut berhenti saat hover/`focus-within`. |
| **Cell Fill Flash** | Kilau sorotan singkat pada sel Tanggal, Lokasi, atau Uraian setelah diisi otomatis via *Fill Down (`Ctrl+D`)* atau *Preset* agar perubahan langsung tertangkap mata. |

