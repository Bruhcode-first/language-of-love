import { useMemo, useState } from 'react';

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Search by language name ("japanese") or by the phrase itself ("te amo"). */
export function LanguageSearch({ langs, onSelect, busy }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const matches = useMemo(() => {
    const n = norm(q.trim());
    if (!n) return [];
    const scored = [];
    langs.forEach((l, i) => {
      const name = norm(l.lang), text = norm(l.text);
      let score = -1;
      if (name.startsWith(n)) score = 0;
      else if (name.includes(n)) score = 1;
      else if (text.includes(n)) score = 2;
      if (score >= 0) scored.push({ ...l, i, score });
    });
    return scored.sort((a, b) => a.score - b.score || a.lang.localeCompare(b.lang)).slice(0, 6);
  }, [q, langs]);

  const choose = (m) => {
    if (!m || busy) return;
    setQ(m.lang);
    setOpen(false);
    onSelect(m.i);
  };

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, matches.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(matches[active]); e.currentTarget.blur(); }
    else if (e.key === 'Escape') { setOpen(false); e.currentTarget.blur(); }
  };

  return (
    <div className="search" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <input
        type="search"
        value={q}
        placeholder="find a language…"
        aria-label="Find a language"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKey}
      />
      {open && matches.length > 0 && (
        <ul className="search-list" role="listbox">
          {matches.map((m, k) => (
            <li
              key={m.i}
              role="option"
              aria-selected={k === active}
              className={k === active ? 'on' : ''}
              onMouseEnter={() => setActive(k)}
              onMouseDown={(e) => { e.preventDefault(); choose(m); }}
            >
              <span className="s-lang">{m.lang}</span>
              <span className="s-text">{m.text}</span>
            </li>
          ))}
        </ul>
      )}
      {open && q.trim() && matches.length === 0 && <div className="search-empty">no language matches “{q.trim()}”</div>}
    </div>
  );
}
