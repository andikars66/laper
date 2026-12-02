import React from 'react';
import { UploadCloud } from 'lucide-react';

interface MagneticDropOverlayProps {
  visible: boolean;
}

export function MagneticDropOverlay({ visible }: MagneticDropOverlayProps) {
  if (!visible) return null;

  return (
    <div className="magnetic-drop-overlay" role="presentation" aria-hidden="true">
      <div className="magnetic-drop-card">
        <div className="magnetic-drop-icon">
          <UploadCloud size={36} strokeWidth={1.8} />
        </div>
        <p className="magnetic-drop-title">Lepas untuk menambahkan foto atau Excel/CSV</p>
        <p className="magnetic-drop-sub">
          Gambar langsung menjadi kunjungan; spreadsheet membentuk draf yang siap dilengkapi.
        </p>
      </div>
    </div>
  );
}
