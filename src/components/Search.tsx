import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, CornerDownLeft, MapPin, Search as SearchIcon, X } from 'lucide-react';
import { countryName, searchCities } from '../cities';
import type { City } from '../types';
interface Props { selected: string[]; onSelect: (city: City) => void }
export default function Search({ selected, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [composing, setComposing] = useState(false);
  const root = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const results = useMemo(() => searchCities(query), [query]);
  useEffect(() => {
    const pointer = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) { e.preventDefault(); input.current?.focus(); }
    };
    document.addEventListener('pointerdown', pointer); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', pointer); document.removeEventListener('keydown', key); };
  }, []);
  const choose = (city: City) => { onSelect(city); setQuery(''); setOpen(false); setActive(0); input.current?.blur(); };
  return <div className={`search-wrap ${open ? 'is-open' : ''}`} ref={root}>
    <div className="search-field">
      <SearchIcon size={20} strokeWidth={1.6} />
      <input ref={input} value={query} placeholder="도시나 나라를 검색하세요" aria-label="도시 또는 국가 검색" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId} aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
        onFocus={() => setOpen(true)} onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
        onKeyDown={e => {
          if (composing || e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(i => Math.min(i + 1, results.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
          if (e.key === 'Enter' && results[active]) { e.preventDefault(); choose(results[active]); }
          if (e.key === 'Escape') { setOpen(false); input.current?.blur(); }
        }} />
      {query ? <button className="icon-button" aria-label="검색어 지우기" onClick={() => { setQuery(''); input.current?.focus(); }}><X size={16} /></button> : <kbd>/</kbd>}
    </div>
    {open && <div className="search-results">
      <div className="search-caption">{query ? '장소 검색' : '어디의 시간이 궁금하세요?'}<span>도시를 선택해 시계 추가</span></div>
      <ul role="listbox" id={listId} aria-label="도시 검색 결과">
        {results.map((city, i) => <li key={city.id} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? 'active' : ''} onPointerMove={() => setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(city)}>
          <span className="search-pin"><MapPin size={17} strokeWidth={1.5} /></span>
          <span className="result-name">{city.ko}<small>{city.name}</small></span>
          <span className="result-country">{countryName(city.country)}</span>
          {selected.includes(city.id) ? <Check size={16} className="result-check" /> : <CornerDownLeft size={15} className="result-enter" />}
        </li>)}
      </ul>
      {!results.length && <div className="no-results">일치하는 장소가 없어요.<small>다른 도시 이름이나 국가명을 한글 또는 영어로 입력해 보세요.</small></div>}
      <div className="search-footer"><span>↑ ↓ 선택</span><span>↵ 시계 추가</span><span>ESC 닫기</span></div>
    </div>}
  </div>;
}
