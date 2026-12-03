import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { UploadCloud } from 'lucide-react';
import { modalSpring, smoothTween } from '../motionPresets';

interface MagneticDropOverlayProps {
  visible: boolean;
}

export function MagneticDropOverlay({ visible }: MagneticDropOverlayProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="magnetic-drop-overlay"
          role="presentation"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={smoothTween}
        >
          <motion.div
            className="magnetic-drop-card"
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={modalSpring}
          >
            <motion.div
              className="magnetic-drop-icon"
              animate={{ y: [0, -6, 0], scale: [1, 1.05, 1] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <UploadCloud size={36} strokeWidth={1.8} />
            </motion.div>
            <p className="magnetic-drop-title">Lepas untuk menambahkan foto atau Excel/CSV</p>
            <p className="magnetic-drop-sub">
              Gambar langsung menjadi kunjungan; spreadsheet membentuk draf yang siap dilengkapi.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
