import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleHelp, Compass, Globe2, Maximize2, Minus, MousePointer2, Pause, Play, Plus, RotateCcw, Sparkles, X } from 'lucide-react';
import Search from './components/Search';
import ClockCard from './components/ClockCard';
import { Globe } from './components/Globe';
import type { GlobeHandle } from './components/Globe';
import { effectiveOffset, getZoneInfo, instantFromLocal, localTime, speedMultiplier } from './time';
import { orbitHalfWidth } from './layout';
import type { City, ClockItem, ProjectedPin } from './types';

const COLORS = ['#e9bd7f', '#9ebce5', '#b4a0de', '#81c6b4', '#d79cae', '#c4cb94', '#dcaa89', '#89c8d4'];
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export default function App() {
  const [clocks, setClocks] = useState<ClockItem[]>([]);
  const [referenceId, setReferenceId] = useState('');
  const [instant, setInstant] = useState(Date.now());
  const timeRef = useRef(instant);
  const [speed, setSpeed] = useState(0), [playing, setPlaying] = useState(true), [custom, setCustom] = useState(false);
  const [help, setHelp] = useState(false), [toast, setToast] = useState('');
  const [viewport, setViewport] = useState({ width: Math.min(1920, document.documentElement.clientWidth), height: window.innerHeight });
  const [pins, setPins] = useState<ProjectedPin[]>([]);
  const [editing, setEditing] = useState<Set<string>>(() => new Set());
  const engine = useRef({ speed, playing, editing, custom }); engine.current = { speed, playing, editing, custom };
  const globe = useRef<GlobeHandle>(null), dialog = useRef<HTMLDialogElement>(null);
  const board = useRef<HTMLElement>(null);
  const colorIndex = useRef(0);
  const mobile = viewport.width < 820;
  const previousMobile = useRef(mobile);
  const sceneHeight = mobile ? Math.min(520, viewport.width * 1.12) : Math.max(530, viewport.height - 180);
  const reference = clocks.find(c => c.city.id === referenceId) || clocks[0];
  const nowLabel = !custom && speed === 0 && playing ? '실시간' : playing ? '시간 여행 중' : '일시 정지';

  useEffect(() => {
    const resize = () => setViewport({ width: Math.min(1920, document.documentElement.clientWidth), height: window.innerHeight });
    const observer = new ResizeObserver(resize); observer.observe(document.documentElement);
    window.addEventListener('resize', resize); return () => { window.removeEventListener('resize', resize); observer.disconnect(); };
  }, []);
  useEffect(() => {
    let last = performance.now(), lastDisplay = last, frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const delta = now - last; last = now;
      const state = engine.current;
      if (!state.playing || state.editing.size) return;
      if (!state.custom && state.speed === 0) timeRef.current = Date.now();
      else timeRef.current += delta * speedMultiplier(state.speed);
      if (now - lastDisplay >= 80) { setInstant(timeRef.current); lastDisplay = now; }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3400); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { if (help) dialog.current?.showModal(); else dialog.current?.close(); }, [help]);
  useEffect(() => {
    const returningToDesktop = previousMobile.current && !mobile;
    previousMobile.current = mobile;
    if (mobile) return;
    setClocks(items => items.map((item, index) => ({ ...item,
      x: returningToDesktop ? (index % 2 ? viewport.width - item.width - 36 : 36) : clamp(item.x, 20, viewport.width - item.width - 20),
      y: returningToDesktop ? Math.max(100, sceneHeight / 2 - 106) + Math.floor(index / 2) * 252 : item.y,
    })));
  }, [viewport.width, mobile]);
  const announce = (message: string) => setToast(message);
  const setEditingFor = (id: string, state: boolean) => setEditing(current => { const next = new Set(current); if (state) next.add(id); else next.delete(id); return next; });
  const onProject = useCallback((next: ProjectedPin[]) => setPins(next), []);
  const addCity = (city: City) => {
    if (clocks.some(c => c.city.id === city.id)) { globe.current?.focus(city); announce(`${city.ko} 시계가 이미 있어요. 지구에서 위치를 보여드릴게요.`); return; }
    const zoneInfo = getZoneInfo(city.zone);
    const index = clocks.length;
    const width = viewport.width < 1100 ? 220 : 248;
    let x = index % 2 === 0 ? 36 : viewport.width - width - 36;
    let y = Math.max(100, sceneHeight / 2 - 106);
    // Search all free side slots, so deleting a clock never causes later additions to overlap.
    let slot = 0;
    do {
      x = slot % 2 === 0 ? 36 : viewport.width - width - 36;
      y = Math.max(100, sceneHeight / 2 - 106) + Math.floor(slot / 2) * 252;
      slot++;
    } while (clocks.some(c => Math.abs(c.x - x) < width - 15 && Math.abs(c.y - y) < 242));
    setClocks(current => [...current, { city, zoneInfo, dst: zoneInfo.currentDst, color: COLORS[colorIndex.current++ % COLORS.length], x, y, width }]);
    if (!clocks.length) setReferenceId(city.id);
    globe.current?.focus(city);
    announce(`${city.ko} 시계를 추가했어요.`);
  };
  const editClock = (item: ClockItem, minutes: number) => {
    const next = instantFromLocal(timeRef.current, effectiveOffset(item), minutes);
    timeRef.current = next; setInstant(next); setReferenceId(item.city.id); setPlaying(false); setCustom(true);
    announce(`${item.city.ko} ${localTime(next, effectiveOffset(item))}에 맞췄어요. 모든 시계가 함께 바뀌었습니다.`);
  };
  const updateClock = (id: string, changes: Partial<ClockItem>) => setClocks(current => current.map(c => c.city.id === id ? { ...c, ...changes } : c));
  const resetTime = () => {
    const now = Date.now(); timeRef.current = now; setInstant(now); setSpeed(0); setPlaying(true); setCustom(false);
    setClocks(current => current.map(c => { const info = getZoneInfo(c.city.zone, now); return { ...c, zoneInfo: info, dst: info.currentDst }; }));
    announce('현재 시간으로 돌아왔어요. 서머타임도 현재 적용 상태로 맞췄습니다.');
  };
  const moveClock = (item: ClockItem, x: number, y: number) => {
    const safeX = clamp(x, 20, viewport.width - item.width - 20);
    const safeY = Math.max(8, y);
    // Keep the clock itself outside the globe and the projected sun's orbit.
    const halfOrbit = orbitHalfWidth(viewport.width, sceneHeight);
    const center = viewport.width / 2;
    const intersects = safeX + item.width > center - halfOrbit && safeX < center + halfOrbit && safeY < sceneHeight / 2 + 180 && safeY + 230 > sceneHeight / 2 - 180;
    const targetX = intersects ? (safeX + item.width / 2 < center ? Math.max(20, center - halfOrbit - item.width - 16) : Math.min(viewport.width - item.width - 20, center + halfOrbit + 16)) : safeX;
    updateClock(item.city.id, { x: targetX, y: safeY });
  };
  const boardHeight = mobile ? undefined : Math.max(sceneHeight, ...clocks.map(c => c.y + 290));
  const speedText = speed === 0 ? '현실과 같은 속도' : (() => { const seconds = 86400 / speedMultiplier(speed); return `하루가 약 ${seconds >= 60 ? `${Math.round(seconds / 60)}분` : `${Math.round(seconds)}초`}에`; })();

  return <div className={`app ${clocks.length ? 'has-clocks' : 'is-empty'}`}>
    <header className="app-header">
      <a className="brand" href="#" onClick={e => { e.preventDefault(); globe.current?.reset(); }} aria-label="ORBIT 지구 시점 초기화"><span className="brand-mark"><span /><i /></span><span>ORBIT<small>같은 순간, 다른 시간</small></span></a>
      <Search selected={clocks.map(c => c.city.id)} onSelect={addCity} />
      <button className="help-button" onClick={() => setHelp(true)}><CircleHelp size={17} strokeWidth={1.5} /><span>사용 방법</span></button>
    </header>

    <main className="world-board" ref={board} style={{ minHeight: boardHeight }}>
      <Globe ref={globe} time={timeRef} clocks={clocks} height={sceneHeight} onProject={onProject} />
      {!clocks.length && <div className="empty-hint" style={{ top: sceneHeight - 65 }}><span className="hint-line" /><p>궁금한 도시를 검색해 보세요.</p><span>당신의 시간과 세계의 시간을 연결합니다.</span></div>}
      {clocks.length > 0 && <>
        <div className="scene-caption"><span className="live-dot" />{nowLabel}<span className="caption-divider" />{clocks.length}개의 도시 · 하나의 순간</div>
        {!mobile && <svg className="wires" width="100%" height={boardHeight} aria-hidden="true">
          {pins.map(pin => {
            const item = clocks.find(c => c.city.id === pin.id); if (!item) return null;
            const right = item.x + item.width / 2 > viewport.width / 2;
            const endX = right ? item.x : item.x + item.width, endY = item.y + 61;
            const elbowX = endX + (right ? -30 : 30);
            return <g key={pin.id} opacity={pin.visible ? .7 : .28}>
              <path d={`M ${pin.x} ${pin.y} L ${elbowX} ${endY} L ${endX} ${endY}`} fill="none" stroke={pin.color} strokeWidth="1" strokeDasharray={pin.visible ? undefined : '3 5'} />
              <circle cx={pin.x} cy={pin.y} r="5.5" fill="#0a0d13" stroke={pin.color} strokeWidth="1" />
              <circle cx={pin.x} cy={pin.y} r="2" fill={pin.color} /><circle cx={endX} cy={endY} r="2.3" fill={pin.color} />
            </g>;
          })}
        </svg>}
        <div className="globe-actions" style={{ top: sceneHeight - 58 }}>
          <span><MousePointer2 size={12} />드래그로 지구 둘러보기</span>
          <div><button aria-label="지구 축소" onClick={() => globe.current?.zoom(-1)}><Minus size={15} /></button><button aria-label="지구 시점 초기화" onClick={() => globe.current?.reset()}><Maximize2 size={14} /></button><button aria-label="지구 확대" onClick={() => globe.current?.zoom(1)}><Plus size={15} /></button></div>
        </div>
        <div className="clock-layer">{clocks.map(item => <ClockCard key={item.city.id} item={item} instant={instant} reference={reference} mobile={mobile}
          onRemove={() => { setClocks(current => current.filter(c => c.city.id !== item.city.id)); setEditingFor(item.city.id, false); announce(`${item.city.ko} 시계를 삭제했어요.`); }}
          onEdit={minutes => editClock(item, minutes)} onDst={() => updateClock(item.city.id, { dst: !item.dst })}
          onMove={(x, y) => moveClock(item, x, y)} onResize={width => { const nextWidth = clamp(width, 220, Math.max(220, Math.min(340, viewport.width / 2 - orbitHalfWidth(viewport.width, sceneHeight) - 44))); const right = item.x + item.width / 2 > viewport.width / 2; updateClock(item.city.id, { width: nextWidth, x: right ? Math.min(item.x, viewport.width - nextWidth - 20) : Math.min(item.x, viewport.width / 2 - orbitHalfWidth(viewport.width, sceneHeight) - nextWidth - 16) }); }}
          onFocus={() => { globe.current?.focus(item.city); board.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
          onReference={() => setReferenceId(item.city.id)} onEditing={state => setEditingFor(item.city.id, state)} />)}</div>
      </>}
    </main>

    {clocks.length > 0 && <footer className="playback-wrap">
      <div className="playback-panel">
        <button className={`play-button ${playing ? 'running' : ''}`} aria-label={playing ? '시간 흐름 일시 정지' : '시간 흐름 재생'} onClick={() => { if (playing) setCustom(true); setPlaying(!playing); }}>{playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
        <div className="speed-control"><label htmlFor="speed"><span>시간의 흐름</span><small>{speedText}</small></label><div className="speed-track"><span>천천히</span><input id="speed" aria-label="시간 흐름 속도" type="range" min="0" max="100" value={speed} style={{ '--progress': `${speed}%` } as React.CSSProperties} onChange={e => { setSpeed(+e.target.value); setCustom(true); }} /><span>빠르게</span></div></div>
        <div className="playback-divider" /><button className="reset-time" onClick={resetTime}><RotateCcw size={15} /><span>지금으로</span></button>
      </div>
      <p className="model-note">지구는 그대로, 태양은 동쪽에서 서쪽으로. 계절을 생략한 시차 모델입니다.</p>
    </footer>}
    <div className={`toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">{toast}</div>

    <dialog ref={dialog} className="help-dialog" onCancel={() => setHelp(false)} onClick={e => { if (e.target === dialog.current) setHelp(false); }}>
      <div className="help-content">
        <button className="icon-button modal-close" aria-label="사용 방법 닫기" onClick={() => setHelp(false)}><X size={20} /></button>
        <span className="eyebrow"><Compass size={15} /> A LITTLE GUIDE</span>
        <h1>시차, 이제 눈으로 이해하세요.</h1><p className="help-intro">각 도시의 시계는 언제나 <strong>같은 순간</strong>을 보여줍니다.</p>
        <div className="help-example"><div><span>서울</span><strong>08:30</strong></div><ArrowRight size={19} /><div><span>방콕</span><strong>06:30</strong></div><b>서울보다 2시간 전</b></div>
        <ol className="help-steps"><li><span>01</span><div><strong>도시를 연결하세요.</strong><p>한글·영어로 도시나 나라를 검색하고 Enter를 누르세요. 여러 시간대가 있는 나라는 도시를 골라 주세요.</p></div></li>
          <li><span>02</span><div><strong>어느 시계든 시간을 바꿔 보세요.</strong><p>숫자를 눌러 00:00–23:59 형식으로 입력하고 Enter 또는 ✓를 누르세요. 편집한 도시가 기준이 되고, 모든 시계와 태양이 함께 바뀝니다. 재생을 누르면 시간이 다시 흐릅니다.</p></div></li>
          <li><span>03</span><div><strong>시간이 흐르는 방향을 살펴보세요.</strong><p>아래 슬라이더로 태양의 속도를 조절하세요. 지구를 드래그하면 다른 대륙이 보이고, 시계 제목을 끌면 위치를, 오른쪽 아래 모서리를 끌면 크기를 바꿀 수 있어요.</p></div></li></ol>
        <div className="direction-guide"><span><ArrowLeft size={15} />서쪽으로 갈수록 대체로 빼기</span><span>동쪽으로 갈수록 대체로 더하기<ArrowRight size={15} /></span></div>
        <p className="help-footnote">정확한 시차는 국경·날짜변경선·서머타임에 따라 달라져요. 시계는 실제 도시 시간대를 사용합니다. 태양과 명암은 계절·실제 일출과 일몰·서머타임에 따른 태양시 차이를 생략한 교육용 표현입니다. 날짜는 표시하지 않지만 자정을 넘어도 시계는 연결됩니다.</p>
        <p className="help-footnote">서머타임 지역은 현재 적용 여부로 시작하며 체크해 직접 비교할 수 있어요. “지금으로”를 누르면 현재 시각과 서머타임 상태로 돌아갑니다. 창을 새로고침하면 빈 지구에서 다시 시작합니다.</p>
        <div className="credits"><Globe2 size={13} /><span>도시 데이터 <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a><br />지구 이미지 NASA / <a href="https://threejs.org/examples/#webgl_materials_normalmap" target="_blank" rel="noreferrer">Three.js</a></span></div>
        <button className="understood" onClick={() => setHelp(false)}><Sparkles size={16} />이해했어요, 시작할게요</button>
      </div>
    </dialog>
  </div>;
}
