import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { TagColor } from '../../config/site';
import { TagChip } from './Badges';
import { Icon } from './Icon';
import './combobox.css';
import './field.css';

export interface ComboOption {
  id: string;
  label: string;
  color?: TagColor;
}

interface ComboboxProps {
  label: string;
  options: ComboOption[];
  /** Selected option ids. */
  value: string[];
  onChange: (ids: string[]) => void;
  /** When set, typing an unknown name offers "Create …". Return the new option. */
  onCreate?: (label: string) => Promise<ComboOption>;
  placeholder?: string;
  hint?: string;
  /** Pick at most one option (e.g. a related post). */
  single?: boolean;
}

type Row = { kind: 'option'; option: ComboOption } | { kind: 'create'; label: string };

/** Multi-select with type-ahead and optional inline create (ARIA combobox + listbox). */
export function Combobox({
  label,
  options,
  value,
  onChange,
  onCreate,
  placeholder,
  hint,
  single,
}: ComboboxProps) {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState(false);

  const selected = value
    .map((v) => options.find((o) => o.id === v))
    .filter((o): o is ComboOption => Boolean(o));

  const rows = useMemo<Row[]>(() => {
    const q = query.trim().toLowerCase();
    const matches = options
      .filter((o) => o.label.toLowerCase().includes(q))
      .map((option): Row => ({ kind: 'option', option }));
    const exact = options.some((o) => o.label.toLowerCase() === q);
    return onCreate && q && !exact
      ? [...matches, { kind: 'create', label: query.trim() }]
      : matches;
  }, [options, query, onCreate]);

  const toggle = (optionId: string) => {
    if (single) {
      onChange(value.includes(optionId) ? [] : [optionId]);
      setOpen(false);
      return;
    }
    onChange(value.includes(optionId) ? value.filter((v) => v !== optionId) : [...value, optionId]);
  };

  async function choose(row: Row | undefined) {
    if (!row) return;
    if (row.kind === 'option') {
      toggle(row.option.id);
      setQuery('');
      return;
    }
    if (!onCreate || creating) return;
    setCreating(true);
    try {
      const created = await onCreate(row.label);
      onChange([...value, created.id]);
      setQuery('');
    } finally {
      setCreating(false);
      inputRef.current?.focus();
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, rows.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      void choose(rows[active]);
    } else if (e.key === 'Escape' && open) {
      // Close only the list; inside a <dialog> Escape would otherwise close the whole dialog.
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Backspace' && query === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  const activeId = open && rows[active] ? `${id}-opt-${active}` : undefined;

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="combobox">
        <div className="combobox__control" onClick={() => inputRef.current?.focus()}>
          {selected.map((o) => (
            <TagChip key={o.id} name={o.label} color={o.color} onRemove={() => toggle(o.id)} />
          ))}
          <input
            ref={inputRef}
            id={id}
            className="combobox__input"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            aria-describedby={hint ? `${id}-hint` : undefined}
            aria-busy={creating || undefined}
            autoComplete="off"
            placeholder={selected.length === 0 ? placeholder : undefined}
            hidden={single && selected.length > 0 && !open}
            value={query}
            onChange={(e) => {
              setQuery(e.currentTarget.value);
              setActive(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
          />
        </div>
        {open && (
          <ul
            className="combobox__list"
            id={listId}
            role="listbox"
            aria-multiselectable={!single}
            aria-label={label}
          >
            {rows.length === 0 && <li className="combobox__empty">No matches</li>}
            {rows.map((row, i) => (
              <li
                key={row.kind === 'option' ? row.option.id : 'create'}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={row.kind === 'option' ? value.includes(row.option.id) : false}
                data-active={i === active}
                className={`combobox__option${row.kind === 'create' ? ' combobox__create' : ''}`}
                // mousedown (not click) so the input doesn't blur first
                onMouseDown={(e) => {
                  e.preventDefault();
                  void choose(row);
                }}
                onMouseEnter={() => setActive(i)}
              >
                {row.kind === 'option' ? (
                  <>
                    {row.option.label}
                    {value.includes(row.option.id) && <Icon name="check" />}
                  </>
                ) : (
                  <span className="combobox__create-label">
                    <Icon name="plus" /> Create <strong>“{row.label}”</strong>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {hint && (
        <span className="field__hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
    </div>
  );
}
