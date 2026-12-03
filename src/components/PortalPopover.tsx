import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface PortalPopoverProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  align?: 'start' | 'end';
  minWidth?: number;
  maxWidth?: number;
  matchAnchorWidth?: boolean;
  offset?: number;
  className?: string;
  role?: string;
  id?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

/**
 * Renders an overlay in document.body using position: fixed with automatic
 * viewport clamping and vertical flip so popovers inside scrollable tables
 * never get clipped.
 */
export function PortalPopover({
  open,
  anchorRef,
  onClose,
  align = 'start',
  minWidth = 220,
  maxWidth = 380,
  matchAnchorWidth = false,
  offset = 6,
  className = '',
  role,
  id,
  ariaLabel,
  children,
}: PortalPopoverProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<React.CSSProperties>({
    position: 'fixed',
    top: -9999,
    left: -9999,
    opacity: 0,
  });

  const updatePosition = () => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel) return;

    const rect = anchor.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;

    const targetWidth = Math.min(
      vw - margin * 2,
      Math.max(matchAnchorWidth ? rect.width : minWidth, minWidth),
      maxWidth
    );

    const panelHeight = panel.offsetHeight || 240;
    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const flipUp = spaceBelow < Math.min(panelHeight, 260) && spaceAbove > spaceBelow;

    let top = flipUp ? rect.top - panelHeight - offset : rect.bottom + offset;
    top = Math.max(margin, Math.min(top, vh - panelHeight - margin));

    let left = align === 'end' ? rect.right - targetWidth : rect.left;
    left = Math.max(margin, Math.min(left, vw - targetWidth - margin));

    setStyle({
      position: 'fixed',
      top: Math.round(top),
      left: Math.round(left),
      width: Math.round(targetWidth),
      opacity: 1,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, align, minWidth, maxWidth, matchAnchorWidth, offset]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      onClose();
    };

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      onClose();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  return createPortal(
    <div
      ref={panelRef}
      id={id}
      role={role}
      aria-label={ariaLabel}
      className={`portal-popover ${className}`.trim()}
      style={style}
    >
      {children}
    </div>,
    document.body
  );
}
