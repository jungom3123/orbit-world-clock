import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { Check, GripHorizontal, LocateFixed, Pencil, X } from 'lucide-react';
import { countryName } from '../cities';
import { differenceLabel, differenceNumber, effectiveOffset, localTime, offsetLabel, parseTime } from '../time';
import type { ClockItem } from '../types';
interface Props {
  item: ClockItem; instant: number; reference: ClockItem; mobile: boolean;
  onRemove: () => void; onEdit: (minutes: number) => void; onDst: () => void;
  onMove: (x: number, y: number) => void; onResize: (width: number) => void;
  onFocus: () => void; onReference: () => void; onEditing: (editing: boolean) => void;
}
export default function ClockCard({ item, instant, reference, mobile, onRemove, onEdit, onDst, onMove, onResize, onFocus, onReference, onEditing }: Props) {
  const [editing, setEditing] = useState(false), [draft, setDraft] = useState(''), [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const dragged = useRef(false);
  const offset = effectiveOffset(item), isReference = reference.city.id === item.city.id;
  const difference = offset - effectiveOffset(reference);
  const shown = localTime(instant, offset);
  useEffect(() => { if (editing) { input.current?.focus(); input.current?.select(); } }, [editing]);
  const beginEdit = () => { setDraft(shown); setError(''); setEditing(true); onEditing(true); };
  const finish = (save: boolean) => {
    if (save) {
      const minutes = parseTime(draft);
      if (minutes === null) { setError('00:00부터 23:59 사이로 입력해 주세요.'); input.current?.focus(); return; }
      onEdit(minutes);
    }
    setEditing(false); onEditing(false); setError('');
  };
  const startDrag = (event: PointerEvent<HTMLElement>, resize: boolean) => {
    if (mobile || event.button !== 0 || (!resize && (event.target as HTMLElement).closest('button:not(.city-title)'))) return;
    dragged.current = false;
    event.preventDefault(); const element = event.currentTarget; element.setPointerCapture(event.pointerId);
    const startX = event.clientX, startY = event.clientY, initialX = item.x, initialY = item.y, initialW = item.width;
    const move = (e: globalThis.PointerEvent) => { if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > 4) dragged.current = true; resize ? onResize(initialW + e.clientX - startX) : onMove(initialX + e.clientX - startX, initialY + e.clientY - startY); };
    const end = () => { element.removeEventListener('pointermove', move); element.removeEventListener('pointerup', end); element.removeEventListener('pointercancel', end); };
    element.addEventListener('pointermove', move); element.addEventListener('pointerup', end); element.addEventListener('pointercancel', end);
  };
  return <article className={`clock-card ${isReference ? 'reference-card' : ''}`} aria-label={`${item.city.ko} 시계`} data-city={item.city.name}
    style={{ '--city-color': item.color, left: mobile ? undefined : item.x, top: mobile ? undefined : item.y, width: mobile ? undefined : item.width, '--clock-size': `${Math.min(56, item.width * .2)}px` } as CSSProperties}>
    <header className="card-header" onPointerDown={e => startDrag(e, false)}>
      <span className="city-dot" /><button className="city-title" onClick={() => { if (!dragged.current) onFocus(); dragged.current = false; }} title="지구에서 위치 보기">{item.city.ko}</button>
      <GripHorizontal className="drag-indicator" size={16} />
      <button className="icon-button close-clock" aria-label={`${item.city.ko} 시계 삭제`} onClick={() => { if (editing) onEditing(false); onRemove(); }}><X size={15} /></button>
    </header>
    <div className="card-place"><span>{countryName(item.city.country)}</span><span>{offsetLabel(offset)}</span></div>
    <div className="time-area">
      {editing ? <div className="time-editor"><input ref={input} aria-label={`${item.city.ko} 시간 입력`} inputMode="numeric" maxLength={5} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); }} />
        <button className="icon-button save-time" aria-label="시간 적용" onClick={() => finish(true)}><Check size={19} /></button><button className="icon-button" aria-label="시간 편집 취소" onClick={() => finish(false)}><X size={15} /></button></div>
        : <button className="time-display" aria-label={`${item.city.ko} ${shown}, 시간 수정`} onClick={beginEdit}><span>{shown}</span><Pencil size={14} /></button>}
    </div>
    {error && <div className="time-error" role="alert">{error}</div>}
    <div className="card-comparison">
      {isReference ? <span className="reference-badge"><span />기준 시간</span> : <><span>{reference.city.ko}{difference ? '보다' : '와'} <b>{differenceLabel(difference)}</b></span><span className="difference">{differenceNumber(difference)}</span></>}
      {isReference && <span className="time-format">24시간</span>}
    </div>
    {item.zoneInfo.observesDst && <label className="dst-control"><input type="checkbox" checked={item.dst} onChange={onDst} aria-label={`${item.city.ko} 서머타임`} /><span>서머타임</span><span>+{item.zoneInfo.summer - item.zoneInfo.standard}분</span></label>}
    <footer className="card-footer"><button onClick={onFocus}><LocateFixed size={12} />위치 보기</button>{!isReference && <button onClick={onReference}>기준으로 설정</button>}{isReference && <span>시간을 눌러 바꿔 보세요</span>}</footer>
    {!mobile && <div className="resize-handle" role="slider" aria-label={`${item.city.ko} 시계 크기`} aria-valuemin={220} aria-valuemax={340} aria-valuenow={Math.round(item.width)} tabIndex={0} onPointerDown={e => startDrag(e, true)} onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); onResize(item.width + (e.key === 'ArrowRight' ? 10 : -10)); } }} />}
  </article>;
}
