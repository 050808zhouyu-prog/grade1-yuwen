export const IMG_W = 600;
export const IMG_H = 450;

export const PALETTES = {
  sky: ['#dff4ff', '#a5dcff', '#7dd3fc', '#f0fdf4'],
  green: ['#e8fbe9', '#bbf7d0', '#86efac', '#fefce8'],
  pink: ['#fff1f6', '#fbcfe8', '#f9a8d4', '#fff7ed'],
  autumn: ['#fff7ed', '#fed7aa', '#fdba74', '#fef3c7'],
  night: ['#312e81', '#1e1b4b', '#4c1d95', '#c7d2fe'],
  winter: ['#f0f9ff', '#dbeafe', '#bfdbfe', '#ffffff'],
  sunset: ['#fff1e6', '#fed7aa', '#fca5a5', '#fff7ed'],
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScene(canvas, scene) {
  const ctx = canvas.getContext('2d');
  const W = IMG_W, H = IMG_H;
  const pal = PALETTES[scene.palette] || PALETTES.sky;
  const night = scene.palette === 'night';
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal[0]); g.addColorStop(0.65, pal[1]); g.addColorStop(1, pal[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // decorative circles / sun / moon / clouds
  ctx.save();
  if (night) {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 24; i++) {
      const x = (i * 137 + 41) % W, y = (i * 89 + 23) % (H * 0.55);
      ctx.globalAlpha = 0.35 + ((i * 7) % 10) / 15;
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = scene.palette === 'winter' ? 'rgba(255,255,255,.75)' : 'rgba(255,236,150,.9)';
    ctx.beginPath(); ctx.arc(W - 92, 82, 48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    [[110, 78, 46], [168, 66, 34], [86, 96, 28], [470, 300, 42], [520, 310, 30]].forEach(([x, y, r]) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
  }
  ctx.restore();

  // hills / ground
  ctx.fillStyle = pal[3];
  ctx.beginPath();
  ctx.moveTo(0, H - 96);
  ctx.quadraticCurveTo(W * 0.22, H - 150, W * 0.48, H - 104);
  ctx.quadraticCurveTo(W * 0.75, H - 60, W, H - 118);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();

  // emojis
  const emojis = scene.emojis && scene.emojis.length ? scene.emojis : ['📚'];
  const layouts = {
    1: [[300, 215, 200]],
    2: [[205, 215, 170], [405, 225, 170]],
    3: [[300, 190, 175], [145, 305, 115], [460, 300, 115]],
    4: [[195, 190, 130], [405, 190, 130], [195, 330, 115], [405, 330, 115]],
  };
  const layout = layouts[Math.min(4, emojis.length)];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  emojis.slice(0, 4).forEach((em, i) => {
    const [x, y, sz] = layout[i];
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
    ctx.font = `${sz}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.fillText(em, x, y);
    ctx.restore();
  });

  // title pill
  const title = scene.title || '';
  ctx.font = 'bold 46px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const tw = ctx.measureText(title).width;
  ctx.fillStyle = 'rgba(255,255,255,.88)';
  roundRect(ctx, 34, 28, tw + 48, 66, 33); ctx.fill();
  ctx.fillStyle = night ? '#312e81' : '#7c2d12';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(title, 58, 63);

  // corner stamp
  ctx.font = 'bold 24px "PingFang SC", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.textAlign = 'right';
  ctx.fillText('一年级语文', W - 30, H - 28);
}

export function drawGlyph(canvas, ch, pinyin) {
  const ctx = canvas.getContext('2d');
  const W = IMG_W, H = IMG_H;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#fff7ed'); g.addColorStop(1, '#fde68a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 田字格
  ctx.strokeStyle = '#f59e0b55'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
  ctx.beginPath(); ctx.moveTo(W / 2, 40); ctx.lineTo(W / 2, H - 40); ctx.moveTo(40, H / 2 + 10); ctx.lineTo(W - 40, H / 2 + 10); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 8;
  roundRect(ctx, 110, 60, W - 220, H - 120, 28); ctx.stroke();
  // pinyin
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px -apple-system, "PingFang SC", sans-serif';
  ctx.fillStyle = '#be185d';
  ctx.fillText(pinyin || '', W / 2, 105);
  // char
  ctx.font = '700 250px "Kaiti SC", "STKaiti", "KaiTi", "PingFang SC", serif';
  ctx.fillStyle = '#1e293b';
  ctx.fillText(ch, W / 2, H / 2 + 42);
}

function rng(seed) {
  let s = (seed >>> 0) || 12345;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function edgeSeg(ax, ay, bx, by, sgn) {
  const dx = bx - ax, dy = by - ay;
  const L = Math.hypot(dx, dy);
  const ux = dx / L, uy = dy / L;
  const nx = -uy, ny = ux;
  const at = (t, off = 0) => [ax + ux * L * t + nx * sgn * off, ay + uy * L * t + ny * sgn * off];
  const a1 = at(0.36), a2 = at(0.64);
  const c1 = at(0.42, 0.28 * L), c2 = at(0.58, 0.28 * L);
  const f = (n) => n.toFixed(1);
  return ` L ${f(a1[0])} ${f(a1[1])} C ${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(a2[0])} ${f(a2[1])} L ${f(bx)} ${f(by)}`;
}

export function buildPieces(cols, rows, seed) {
  const rand = rng(seed);
  const cw = IMG_W / cols, ch = IMG_H / rows;
  const hSign = [];
  for (let r = 0; r <= rows; r++) { hSign[r] = []; for (let c = 0; c < cols; c++) hSign[r][c] = rand() < 0.5 ? -1 : 1; }
  const vSign = [];
  for (let r = 0; r < rows; r++) { vSign[r] = []; for (let c = 0; c <= cols; c++) vSign[r][c] = rand() < 0.5 ? -1 : 1; }
  const pad = 0.34 * Math.max(cw, ch);
  const pieces = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = c * cw, x1 = (c + 1) * cw, y0 = r * ch, y1 = (r + 1) * ch;
    let d = `M ${x0.toFixed(1)} ${y0.toFixed(1)}`;
    // top
    d += r === 0 ? ` L ${x1.toFixed(1)} ${y0.toFixed(1)}` : edgeSeg(x0, y0, x1, y0, hSign[r][c]);
    // right
    d += c === cols - 1 ? ` L ${x1.toFixed(1)} ${y1.toFixed(1)}` : edgeSeg(x1, y0, x1, y1, -vSign[r][c + 1]);
    // bottom (right -> left)
    d += r === rows - 1 ? ` L ${x0.toFixed(1)} ${y1.toFixed(1)}` : edgeSeg(x1, y1, x0, y1, -hSign[r + 1][c]);
    // left (bottom -> top)
    d += c === 0 ? ' Z' : edgeSeg(x0, y1, x0, y0, vSign[r][c]) + ' Z';
    pieces.push({
      id: `${r}-${c}`, r, c, d,
      bx: x0 - pad, by: y0 - pad, bw: cw + pad * 2, bh: ch + pad * 2,
      cx: (x0 + x1) / 2, cy: (y0 + y1) / 2,
    });
  }
  return pieces;
}
