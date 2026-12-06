import React, { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';
import { modalSpring, smoothTween } from '../motionPresets';

interface ShortcutHelpModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutRow {
  keys: string[];
  label: string;
  note?: string;
}

interface ShortcutGroup {
  title: string;
  items: ShortcutRow[];
}

export function ShortcutHelpModal({ open, onClose }: ShortcutHelpModalProps) {
  const uid = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const isMac =
    typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.platform || '');
  const mod = isMac ? '⌘' : 'Ctrl';

  const groups: ShortcutGroup[] = [
    {
      title: 'Navigasi & Isi Tabel',
      items: [
        { keys: [mod, 'Enter'], label: 'Pindah ke baris berikutnya', note: '+ Shift untuk baris atas' },
        { keys: [mod, '↑ / ↓'], label: 'Lompat vertikal pada kolom sama' },
        { keys: ['Alt', 'J'], label: 'Smart Jump ke field belum lengkap' },
        { keys: ['Alt', 'R'], label: 'Rapikan Uraian baris aktif', note: 'Berbasis AI / preset cadangan' },
        { keys: [mod, 'D'], label: 'Fill Down dari baris tepat di atasnya', note: 'Di sel Tanggal, Lokasi, Uraian' },
        { keys: ['Esc'], label: 'Keluar input / batal pilih semua' },
      ],
    },
    {
      title: 'Seleksi & Hapus Baris',
      items: [
        { keys: [mod, 'Space'], label: 'Centang / lepas centang baris aktif', note: 'Aktif juga saat mengetik' },
        { keys: ['Shift', 'Klik'], label: 'Pilih rentang baris pada checkbox' },
        { keys: ['Alt', 'Shift', 'R'], label: 'Rapikan Uraian massal', note: 'Untuk baris terpilih' },
        { keys: ['Alt', 'Shift', 'P'], label: 'Buka Preset serentak', note: 'Untuk baris terpilih' },
        { keys: [mod, 'A'], label: 'Pilih semua kunjungan', note: 'Di luar input teks' },
        { keys: [mod, 'Delete'], label: 'Hapus baris aktif', note: 'Aktif juga saat mengetik' },
        { keys: [mod, 'Z'], label: 'Urungkan (Undo) hapus', note: 'Dalam jendela 8 detik' },
      ],
    },
    {
      title: 'Pratinjau & Drawer',
      items: [
        { keys: ['Alt', 'P'], label: 'Pratinjau foto baris aktif', note: 'Atau P di luar input' },
        { keys: ['Alt', 'A'], label: 'Pratinjau laporan A4 baris aktif' },
        { keys: ['← / →'], label: 'Kunjungan sebelumnya / berikutnya', note: 'Saat drawer terbuka' },
        { keys: ['1 / 2 / 3'], label: 'Pindah tab Foto / A4 / Detail', note: 'Saat drawer terbuka' },
      ],
    },
    {
      title: 'Impor, Ekspor & Bantuan',
      items: [
        { keys: [mod, 'O'], label: 'Tambah foto kunjungan (pilih file)' },
        { keys: [mod, 'V'], label: 'Tempel (paste) foto dari clipboard' },
        { keys: [mod, 'S'], label: 'Unduh Word gabungan (.docx)' },
        { keys: [mod, 'P'], label: 'Cetak laporan terpilih (A4 putih)' },
        { keys: [mod, '/'], label: 'Buka / tutup daftar shortcut', note: 'Atau ? di luar input' },
      ],
    },
  ];

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const raf = window.requestAnimationFrame(() => closeRef.current?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown, true);
      const prev = returnFocusRef.current;
      if (prev && document.contains(prev)) {
        window.requestAnimationFrame(() => prev.focus());
      }
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="shortcut-modal-backdrop"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={smoothTween}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="shortcut-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`shortcut-title-${uid}`}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.14 } }}
            transition={modalSpring}
          >
            <header className="shortcut-modal-header">
              <div className="shortcut-modal-title-wrap">
                <Keyboard size={18} aria-hidden="true" />
                <div>
                  <h2 id={`shortcut-title-${uid}`}>Daftar Shortcut Keyboard</h2>
                  <p>Aksi cepat untuk input massal, pratinjau, dan ekspor laporan.</p>
                </div>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="btn-icon-close"
                aria-label="Tutup daftar shortcut"
                onClick={onClose}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <div className="shortcut-modal-grid">
              {groups.map((group) => (
                <section key={group.title} className="shortcut-group">
                  <h3>{group.title}</h3>
                  <ul className="shortcut-list">
                    {group.items.map((item) => (
                      <li key={item.label} className="shortcut-row">
                        <div className="shortcut-copy">
                          <span className="shortcut-label">{item.label}</span>
                          {item.note && <span className="shortcut-note">{item.note}</span>}
                        </div>
                        <span className="shortcut-keys" aria-label={item.keys.join(' + ')}>
                          {item.keys.map((k, i) => (
                            <React.Fragment key={`${item.label}-${k}`}>
                              {i > 0 && <span className="shortcut-plus" aria-hidden="true">+</span>}
                              <kbd>{k}</kbd>
                            </React.Fragment>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
