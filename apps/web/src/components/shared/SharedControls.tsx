'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import './system-states.css';
import { useSharedLanguage } from './useSharedLanguage';

export function SharedPagination({ page, pageSize, total, onPageChange }: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void }) {
  const english = useSharedLanguage();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total ? (page - 1) * pageSize + 1 : 0;
  const last = Math.min(page * pageSize, total);
  const shown = Array.from({ length: Math.min(3, pages) }, (_, i) => Math.min(Math.max(page - 1, 1), Math.max(1, pages - 2)) + i);
  return <div className="shared-pagination" dir={english ? 'ltr' : 'rtl'}><span>{english ? `Showing ${first}–${last} of ${total} results` : `عرض ${first}–${last} من ${total} نتيجة`}</span><nav aria-label={english ? 'Pagination' : 'ترقيم الصفحات'}>
    <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label={english ? 'Previous page' : 'الصفحة السابقة'}>{english ? '‹' : '›'}</button>
    {shown.map((value) => <button type="button" key={value} aria-current={page === value ? 'page' : undefined} onClick={() => onPageChange(value)}>{value}</button>)}
    <button type="button" disabled={page >= pages} onClick={() => onPageChange(page + 1)} aria-label={english ? 'Next page' : 'الصفحة التالية'}>{english ? '›' : '‹'}</button>
  </nav></div>;
}
export function SharedMenu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <div className="shared-menu" ref={ref}><button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{label}<span className="material-symbols-outlined" aria-hidden="true">expand_more</span></button>
    {open && <div role="menu" className="shared-menu-options" onClick={() => setOpen(false)}>{children}</div>}
  </div>;
}
export function SharedSearchFilters({ query, onQuery, filters, selected, onSelect, placeholder, placeholderEnglish }: {
  query: string; onQuery: (value: string) => void; filters: { key: string; label: string; englishLabel?: string }[];
  selected: string; onSelect: (key: string) => void; placeholder: string; placeholderEnglish?: string;
}) {
  const english = useSharedLanguage();
  const shownPlaceholder = english && placeholderEnglish ? placeholderEnglish : placeholder;
  return <div className="shared-search"><label><span className="material-symbols-outlined" aria-hidden="true">search</span><input type="search" value={query} onChange={(event) => onQuery(event.target.value)} placeholder={shownPlaceholder} aria-label={shownPlaceholder} /></label>
    <div>{filters.map((filter) => <button type="button" key={filter.key} aria-pressed={selected === filter.key} onClick={() => onSelect(filter.key)}>{english ? filter.englishLabel ?? filter.label : filter.label}</button>)}</div>
  </div>;
}
