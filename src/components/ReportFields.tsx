import { CalendarDays, Clock3, ChevronDown, ChevronRight } from 'lucide-react';
import React, { useState, useEffect, useRef, useId } from 'react';
import { toIsoDateValue, toIsoTimeValue } from '../spatial';
import { PortalPopover } from './PortalPopover';
import { searchLocations, type LocationOption } from '../locationSearch';

export type { LocationOption } from '../locationSearch';

export function DateTimeField({
  kind,
  label,
  hideLabel,
  value,
  prefixBadge,
  prefixTitle,
  onChange,
  onFocus,
  onInputKeyDown,
  dataTableInput,
  invalid,
  describedBy,
}: {
  kind: 'date' | 'time';
  label: string;
  hideLabel?: boolean;
  value: string;
  prefixBadge?: string;
  prefixTitle?: string;
  onChange: (v: string) => void;
  onFocus?: () => void;
  onInputKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  dataTableInput?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const hasPrefix = Boolean(prefixBadge?.trim());
  const control = (
    <div className={`typed-picker ${hasPrefix ? 'has-prefix' : ''}`}>
      {hasPrefix && (
        <span
          className="typed-picker-badge"
          title={prefixTitle || prefixBadge}
          aria-label={prefixTitle || prefixBadge}
        >
          {prefixBadge}
        </span>
      )}
      <input
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        data-table-input={dataTableInput}
        type="text"
        value={value}
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder={kind === 'date' ? (hideLabel ? 'YYYY-MM-DD' : 'YYYY-MM-DD atau DD/MM/YYYY') : 'HH:MM:SS'}
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onInputKeyDown}
      />
      <button
        type="button"
        tabIndex={hideLabel ? -1 : undefined}
        aria-label={kind === 'date' ? 'Pilih tanggal dari kalender' : 'Pilih waktu dari jam'}
        onClick={() => {
          onFocus?.();
          try {
            picker.current?.showPicker();
          } catch {
            picker.current?.focus();
          }
        }}
      >
        {kind === 'date' ? <CalendarDays size={16} aria-hidden="true" /> : <Clock3 size={16} aria-hidden="true" />}
      </button>
      <input
        ref={picker}
        tabIndex={-1}
        aria-hidden="true"
        type={kind}
        step={kind === 'time' ? 1 : undefined}
        value={kind === 'date' ? toIsoDateValue(value) : toIsoTimeValue(value)}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
  return hideLabel ? control : <label className="field-label-stack"><span>{label}</span>{control}</label>;
}

export function DayField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={container} className="day-field">
      <label className="field-label-stack">
        <span>Hari</span>
        <div className="typed-picker">
          <input
            aria-label="Hari"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
            }}
          />
          <button
            type="button"
            aria-label="Pilih hari"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
          >
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </div>
      </label>
      {open && (
        <div className="day-options" role="listbox" aria-label="Pilihan hari">
          {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map((day) => (
            <button
              key={day}
              type="button"
              role="option"
              aria-selected={value.toLowerCase() === day.toLowerCase()}
              onClick={() => {
                onChange(day);
                setOpen(false);
              }}
            >
              {day}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function LocationField({
  value,
  resolvedLabel,
  options,
  onChange,
  label = 'Lokasi',
  hideLabel,
  placeholder = 'Cari desa, kecamatan, atau SLS…',
  onFocus,
  onInputKeyDown,
  dataTableInput,
  invalid,
  describedBy,
}: {
  value: string;
  resolvedLabel?: string;
  options: LocationOption[];
  onChange: (v: string) => void;
  label?: string;
  hideLabel?: boolean;
  placeholder?: string;
  onFocus?: () => void;
  onInputKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  dataTableInput?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const uid = useId();
  const listboxId = `location-results-${uid}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const selected = options.find((o) => o.id === value || o.id.split(':')[1] === value);
  const display = selected ? selected.target.displayLabel : resolvedLabel || value;
  const [text, setText] = useState(display);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const [limit, setLimit] = useState(12);
  const [scope, setScope] = useState<LocationOption>();
  const committedRef = useRef(display);
  const interactingWithPortalRef = useRef(false);

  useEffect(() => {
    setText(display);
    committedRef.current = display;
  }, [display]);

  const result = searchLocations(text, options, scope);
  const matches = result.options.slice(0, limit);
  const isResolved = !!selected || !!resolvedLabel;

  const choose = (o: LocationOption) => {
    committedRef.current = o.target.displayLabel;
    setText(o.target.displayLabel);
    setOpen(false);
    setScope(undefined);
    setIndex(-1);
    onChange(o.id);
  };

  const commitTypedText = () => {
    if (text !== committedRef.current) {
      committedRef.current = text;
      onChange(text);
    }
  };

  const inputEl = (
    <input
      ref={inputRef}
      role="combobox"
      aria-label={hideLabel ? label : undefined}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      aria-expanded={open && !!(text || scope)}
      aria-controls={listboxId}
      aria-autocomplete="list"
      aria-activedescendant={index >= 0 ? `location-option-${uid}-${index}` : undefined}
      data-table-input={dataTableInput}
      value={text}
      placeholder={placeholder}
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      onFocus={() => {
        onFocus?.();
        if (!hideLabel || !isResolved) setOpen(true);
      }}
      onChange={(e) => {
        setText(e.target.value);
        setOpen(true);
        setIndex(-1);
        setLimit(12);
      }}
      onBlur={() => {
        if (interactingWithPortalRef.current) {
          interactingWithPortalRef.current = false;
          return;
        }
        setOpen(false);
        commitTypedText();
      }}
      onKeyDown={(e) => {
        if (
          (e.ctrlKey || e.metaKey) &&
          (e.key === 'ArrowDown' ||
            e.key === 'ArrowUp' ||
            e.key === 'Enter' ||
            e.key.toLowerCase() === 'd')
        ) {
          setOpen(false);
          commitTypedText();
          onInputKeyDown?.(e);
          return;
        }
        if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
          if (open && index >= 0 && matches[index]) {
            choose(matches[index]);
          } else {
            setOpen(false);
            commitTypedText();
          }
          onInputKeyDown?.(e);
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setOpen(true);
          setIndex((i) => Math.min(i + 1, matches.length - 1));
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setOpen(true);
          setIndex((i) => Math.max(0, i - 1));
        }
        if (e.key === 'Escape') {
          if (open) {
            e.stopPropagation();
            setOpen(false);
          }
        }
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          if (index >= 0 && matches[index]) {
            choose(matches[index]);
          } else if (matches.length === 1 && !result.suggestion) {
            choose(matches[0]);
          } else {
            setOpen(true);
            if (matches.length > 0) setIndex(0);
          }
        }
      }}
    />
  );

  const shouldShowPopover = open && Boolean(text || scope);

  useEffect(() => {
    if (!shouldShowPopover || index < 0) return;
    const activeOption = document.getElementById(`location-option-${uid}-${index}`);
    activeOption?.scrollIntoView({ block: 'nearest' });
  }, [shouldShowPopover, index, uid]);

  return (
    <div className="location-field">
      {scope && (
        <div className="location-scope">
          <span>Dalam <strong>{scope.label}</strong></span>
          <button
            type="button"
            className="btn-link-sm"
            onMouseDown={(e) => {
              e.preventDefault();
              interactingWithPortalRef.current = true;
            }}
            onClick={() => {
              setScope(undefined);
              setText('');
              setOpen(true);
              inputRef.current?.focus();
            }}
          >
            Hapus filter
          </button>
        </div>
      )}
      {hideLabel ? inputEl : <label className="field-label-stack"><span>{label}</span>{inputEl}</label>}
      <PortalPopover
        open={shouldShowPopover}
        anchorRef={inputRef}
        onClose={() => {
          setOpen(false);
          commitTypedText();
        }}
        minWidth={300}
        maxWidth={400}
        matchAnchorWidth
        className="location-results-popover"
        id={listboxId}
        role="listbox"
        ariaLabel="Hasil pencarian wilayah"
      >
        <div
          className="location-results-inner"
          onMouseDown={() => {
            interactingWithPortalRef.current = true;
          }}
        >
          <p className="location-count">
            {result.suggestion
              ? 'Saran nama — pilih untuk memastikan wilayah'
              : `${result.options.length} wilayah ditemukan`}
          </p>
          {matches.map((o, i) => (
            <div key={o.id} className="location-result-item">
              <button
                type="button"
                role="option"
                aria-selected={i === index}
                id={`location-option-${uid}-${i}`}
                className={`location-option-btn ${i === index ? 'is-active' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(o)}
              >
                <span className="location-option-main">{o.label}</span>
                <span className="location-option-meta">
                  {o.sublabel} ·{' '}
                  {o.level === 'sls'
                    ? `${o.children} SubSLS`
                    : o.level === 'desa'
                      ? 'Desa / kelurahan'
                      : o.level === 'kecamatan'
                        ? 'Kecamatan'
                        : 'SubSLS'}
                </span>
              </button>
              {o.children > 0 && o.level !== 'subsls' && (
                <button
                  type="button"
                  className="browse-location-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setScope(o);
                    setText('');
                    setIndex(-1);
                    setLimit(12);
                    setOpen(true);
                    inputRef.current?.focus();
                  }}
                >
                  <span>
                    {o.level === 'sls' ? 'Lihat SubSLS' : o.level === 'desa' ? 'Lihat SLS' : 'Lihat desa / SLS'}
                  </span>
                  <ChevronRight size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          {!matches.length && (
            <p className="location-empty-msg">
              Wilayah belum ditemukan. Periksa tingkat wilayah atau tambahkan konteks desa/kecamatan.
            </p>
          )}
          {result.options.length > limit && (
            <button
              type="button"
              className="location-more-btn"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setLimit((n) => n + 24)}
            >
              Lihat hasil lainnya ({result.options.length - limit})
            </button>
          )}
        </div>
      </PortalPopover>
    </div>
  );
}
