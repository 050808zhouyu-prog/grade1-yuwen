import { useEffect, useMemo, useRef, useState } from 'react';
import { IMG_W, IMG_H, buildPieces } from './jigsaw.js';

export default function JigsawBoard({ draw, drawKey, cols = 2, rows = 2, seed = 1, onSnap, onComplete }) {
  const [img, setImg] = useState(null);
  const [scale, setScale] = useState(0.7);
  const [pieceGeom, setPieceGeom] = useState([]);
  const [positions, setPositions] = useState({});
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  const posRef = useRef({});
  const placedRef = useRef(new Set());
  const doneRef = useRef(false);
  const containerRef = useRef(null);
  const boardW = Math.round(IMG_W * scale);
  const boardH = Math.round(IMG_H * scale);

  // responsive board width
  useEffect(() => {
    const resize = () => {
      const w = Math.min(Math.max(260, window.innerWidth - 72), 430);
      setScale(w / IMG_W);
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  // draw image
  useEffect(() => {
    const c = document.createElement('canvas');
    c.width = IMG_W; c.height = IMG_H;
    draw(c);
    setImg(c.toDataURL('image/png'));
  }, [drawKey]);

  // build pieces & tray layout
  useEffect(() => {
    const ps = buildPieces(cols, rows, seed);
    setPieceGeom(ps);
    placedRef.current = new Set();
    doneRef.current = false;
    const trayScale = scale * 0.56;
    const trayCols = cols;
    const trayRows = Math.ceil(ps.length / trayCols);
    const cellW = boardW / trayCols;
    const maxBhTray = Math.max(...ps.map((p) => p.bh)) * trayScale;
    const trayTop = boardH + 14;
    const shuffled = ps.map((p) => p.id).sort(() => Math.random() - 0.5);
    const init = {};
    shuffled.forEach((id, slot) => {
      const p = ps.find((x) => x.id === id);
      const sc = slot % trayCols, sr = Math.floor(slot / trayCols);
      init[id] = {
        x: sc * cellW + cellW / 2,
        y: trayTop + sr * (maxBhTray + 6) + maxBhTray / 2,
        placed: false,
      };
    });
    posRef.current = init;
    setPositions(init);
    setDrag(null);
    dragRef.current = null;
  }, [cols, rows, seed, scale, boardW, boardH]);

  const trayScale = scale * 0.56;
  const trayRows = Math.ceil(pieceGeom.length / cols);
  const maxBhTray = pieceGeom.length ? Math.max(...pieceGeom.map((p) => p.bh)) * trayScale : 0;
  const containerH = boardH + 14 + trayRows * (maxBhTray + 6) + 10;
  const threshold = Math.min(IMG_W / cols, IMG_H / rows) * scale * 0.42;

  const targetCenter = (p) => ({ x: p.cx * scale, y: p.cy * scale });

  useEffect(() => {
    if (!drag) return;
    const onMove = (e) => {
      const d = dragRef.current;
      if (!d) return;
      const rect = containerRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      const next = { ...posRef.current, [d.id]: { x: px - d.offX, y: py - d.offY, placed: false } };
      posRef.current = next;
      setPositions(next);
    };
    const onUp = () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      setDrag(null);
      const p = pieceGeom.find((x) => x.id === d.id);
      if (!p) return;
      const cur = posRef.current[d.id];
      const tc = targetCenter(p);
      const dist = Math.hypot(cur.x - tc.x, cur.y - tc.y);
      if (dist <= threshold) {
        placedRef.current.add(d.id);
        const next = { ...posRef.current, [d.id]: { x: tc.x, y: tc.y, placed: true } };
        posRef.current = next;
        setPositions(next);
        const idx = pieceGeom.findIndex((x) => x.id === d.id);
        onSnap && onSnap(idx);
        if (placedRef.current.size >= pieceGeom.length && !doneRef.current) {
          doneRef.current = true;
          setTimeout(() => onComplete && onComplete(), 420);
        }
      } else {
        const init = { ...posRef.current, [d.id]: { ...d.home } };
        posRef.current = init;
        setPositions(init);
      }
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag, pieceGeom, scale, threshold]);

  // store tray home in dragRef per piece
  const startDrag = (e, p) => {
    if (positions[p.id]?.placed) return;
    e.preventDefault();
    const rect = containerRef.current.getBoundingClientRect();
    const cur = positions[p.id];
    dragRef.current = {
      id: p.id,
      offX: e.clientX - rect.left - cur.x,
      offY: e.clientY - rect.top - cur.y,
      home: { x: cur.x, y: cur.y },
    };
    setDrag({ id: p.id });
  };

  if (!img) return <div className="jigsaw-loading">拼图准备中…</div>;

  return (
    <div ref={containerRef} className="jigsaw-container" style={{ width: boardW, height: containerH }}>
      <div className="jigsaw-board" style={{ width: boardW, height: boardH }} />
      {pieceGeom.map((p, i) => {
        const cur = positions[p.id];
        if (!cur) return null;
        const isDragging = drag?.id === p.id;
        const sc = cur.placed || isDragging ? scale : trayScale;
        const left = cur.x - (p.bw * sc) / 2;
        const top = cur.y - (p.bh * sc) / 2;
        const clipId = `clip-${seed}-${cols}-${rows}-${p.id}`;
        return (
          <svg
            key={p.id}
            data-pid={p.id}
            data-tx={p.cx * scale}
            data-ty={p.cy * scale}
            className={`jigsaw-piece ${cur.placed ? 'placed' : ''} ${isDragging ? 'dragging' : ''}`}
            viewBox={`${p.bx} ${p.by} ${p.bw} ${p.bh}`}
            width={p.bw * sc}
            height={p.bh * sc}
            style={{
              left, top,
              transition: isDragging ? 'none' : 'left .28s cubic-bezier(.34,1.3,.64,1), top .28s cubic-bezier(.34,1.3,.64,1), width .18s, height .18s',
              zIndex: isDragging ? 30 : cur.placed ? 2 : 5,
            }}
            onPointerDown={(e) => startDrag(e, p)}
          >
            <defs>
              <clipPath id={clipId}>
                <path d={p.d} />
              </clipPath>
            </defs>
            <image href={img} x="0" y="0" width={IMG_W} height={IMG_H} clipPath={`url(#${clipId})`} preserveAspectRatio="none" />
            <path d={p.d} fill="none" stroke="#ffffff" strokeWidth="5" strokeLinejoin="round" />
            <path d={p.d} fill="none" stroke="rgba(120,80,40,.28)" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        );
      })}
    </div>
  );
}
