import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import curriculum from '../data/curriculum.json';
import mathData from '../data/mathvocab.json';
import pinyinData from '../data/pinyin.json';
import mathCardsData from '../data/mathcards.json';
import blendData from '../data/blend.json';
import scenesData from '../data/scenes.json';
import JigsawBoard from './Jigsaw.jsx';
import { drawScene, drawGlyph } from './jigsaw.js';
import HanziWriter from 'hanzi-writer';

/* ---------------- utils ---------------- */
const PKEY = 'grade1-yuwen-progress-v1';
const EMPTY = { done: {}, math: {}, settings: { allUnlocked: false, sound: true }, collection: [], unitChallenge: {}, randomBest: 0 };
const ANIMALS = [
  ['🐣', '小鸡'], ['🐰', '小兔'], ['🐼', '熊猫'], ['🦊', '小狐狸'], ['🐯', '小老虎'], ['🦁', '小狮子'],
  ['🐸', '小青蛙'], ['🐵', '小猴'], ['🐨', '考拉'], ['🦉', '猫头鹰'], ['🐬', '海豚'], ['🦄', '独角兽'],
  ['🐲', '小龙'], ['🦋', '蝴蝶'], ['🐤', '小鸭'], ['🐷', '小猪'],
];
const ANIMAL_NAME = Object.fromEntries(ANIMALS);

function loadProgress() {
  try {
    const raw = localStorage.getItem(PKEY);
    if (!raw) return { ...EMPTY };
    const p = JSON.parse(raw);
    return {
      ...EMPTY, ...p,
      collection: Array.isArray(p.collection) ? p.collection : [],
      unitChallenge: p.unitChallenge || {},
      randomBest: p.randomBest || 0,
      settings: { ...EMPTY.settings, ...(p.settings || {}) },
    };
  } catch {
    return { ...EMPTY };
  }
}
function saveProgress(p) {
  try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch {}
}
function hashStr(str) { let h = 0; for (const ch of String(str)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h || 1; }
function dedupeChars(list) {
  const seen = new Set();
  return list.filter((x) => { if (seen.has(x.c)) return false; seen.add(x.c); return true; });
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
let unlockedAudio = false;
function unlockAudio() {
  if (unlockedAudio) return;
  unlockedAudio = true;
  try {
    const a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=');
    a.play().catch(() => {});
  } catch {}
}
let currentAudio = null;
function playAudio(audio, rate = 1) {
  if (!audio) return;
  try {
    if (currentAudio) currentAudio.pause();
    const a = new Audio(new URL('audio/' + audio, document.baseURI).href);
    a.playbackRate = rate;
    currentAudio = a;
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
  } catch {}
}

let voiceAudio = null;
function playVoice(file) {
  if (!file) return;
  try {
    voiceAudio = new Audio(new URL('audio/' + file + '.m4a', document.baseURI).href);
    voiceAudio.volume = 0.95;
    const p = voiceAudio.play();
    if (p && p.catch) p.catch(() => {});
  } catch {}
}
function randomPraise() { return 'p' + Math.floor(Math.random() * 4); }

let soundEnabled = true;
let audioCtx = null;
function tone(kind) {
  if (!soundEnabled) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    const now = audioCtx.currentTime;
    if (kind === 'ok') {
      o.type = 'sine'; o.frequency.setValueAtTime(660, now); o.frequency.setValueAtTime(880, now + 0.09);
      g.gain.setValueAtTime(0.12, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      o.start(now); o.stop(now + 0.26);
    } else if (kind === 'win') {
      o.type = 'triangle'; o.frequency.setValueAtTime(523, now); o.frequency.setValueAtTime(659, now + 0.12); o.frequency.setValueAtTime(784, now + 0.24);
      g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      o.start(now); o.stop(now + 0.52);
    } else {
      o.type = 'sawtooth'; o.frequency.setValueAtTime(180, now);
      g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      o.start(now); o.stop(now + 0.21);
    }
  } catch {}
}

/* ---------------- data prep ---------------- */
const VOLUMES = curriculum.volumes.map((v) => {
  const flat = [];
  const units = v.units.map((u) => {
    const lessons = u.lessons.map((l) => {
      const item = { id: l.id, key: l.key, title: l.title, chars: l.chars, unitName: u.name, unit: u.unit, volId: v.id };
      flat.push(item);
      return item;
    });
    return { ...u, lessons };
  });
  const pool = flat.flatMap((l) => l.chars);
  return { ...v, units, flat, pool };
});
const VOL_BY_ID = Object.fromEntries(VOLUMES.map((v) => [v.id, v]));
const MATH_GROUPS = mathData.groups.map((g) => ({
  ...g,
  items: g.words.map((w) => ({ c: w.w, p: w.p, audio: w.audio })),
}));
const PINYIN_GROUPS = pinyinData.groups;
const MATH_CARDS = mathCardsData.cards;
const SCENES = scenesData.scenes;
const BLEND_GROUPS = blendData.groups;
const BLEND_BY_LESSON = blendData.byLesson;
const INITIAL_POOL = ['b','p','m','f','d','t','n','l','g','k','h','j','q','x','zh','ch','sh','r','z','c','s','y','w'];
const FINAL_POOL = ['a','o','e','i','u','ü','ai','ei','ui','ao','ou','iu','ie','üe','er','an','en','in','un','ün','ang','eng','ing','ong','ua','uo','iao','ian','iang','uan','uang','üan','uai','iong','ia'];

function lessonUnlocked(volId, lessonId, progress) {
  if (progress.settings.allUnlocked) return true;
  const flat = VOL_BY_ID[volId].flat;
  const idx = flat.findIndex((l) => l.id === lessonId);
  if (idx <= 0) return true;
  return !!progress.done[flat[idx - 1].id] || !!progress.done[lessonId];
}

/* ---------------- shared small components ---------------- */
function TopBar({ title, onBack, right }) {
  return (
    <header className="topbar">
      {onBack ? (
        <button className="icon-btn" onPointerDown={onBack} aria-label="返回">←</button>
      ) : <span className="icon-btn ghost" />}
      <h1 className="topbar-title">{title}</h1>
      <div className="topbar-right">{right}</div>
    </header>
  );
}

function Stars({ n = 0, max = 3, size = 'md' }) {
  return (
    <span className={`stars ${size}`} aria-label={`${n}颗星`}>
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} className={i < n ? 'star on' : 'star'}>★</span>
      ))}
    </span>
  );
}

/* ---------------- Home ---------------- */
function Home({ progress, onOpenLesson, onOpenMath, onOpenPinyin, onOpenBlend, onOpenChallenge, onOpenCollection, onOpenParent }) {
  const [volId, setVolId] = useState('v1');
  const vol = VOL_BY_ID[volId];
  const doneCount = vol.flat.filter((l) => progress.done[l.id]).length;
  const playableCount = vol.flat.filter((l) => l.chars.length > 0).length;
  const unitIcons = ['🌱', '🔤', '🔤', '🔤', '📖', '✏️', '📖', '📖'];

  return (
    <div className="page home">
      <div className="hero">
        <div className="hero-emoji">🐣</div>
        <div>
          <h1 className="hero-title">语文乐园</h1>
          <p className="hero-sub">统编版一年级 · 认字 · 读拼音</p>
        </div>
        <button className="parent-btn" onPointerDown={onOpenParent}>家长</button>
      </div>

      <div className="vol-tabs">
        {VOLUMES.map((v) => (
          <button key={v.id} className={v.id === volId ? 'vol-tab active' : 'vol-tab'} onPointerDown={() => setVolId(v.id)}>
            {v.id === 'v1' ? '一年级上册' : '一年级下册'}
          </button>
        ))}
      </div>
      <div className="vol-progress">已学 {doneCount} / {playableCount} 课</div>

      <button className="math-card" onPointerDown={onOpenMath}>
        <span className="math-card-icon">🧮</span>
        <span>
          <strong>数学读题字</strong>
          <small>认识题目里的字：数一数、一共、还剩、比一比…</small>
        </span>
        <span className="chev">›</span>
      </button>

      <button className="pinyin-card" onPointerDown={onOpenPinyin}>
        <span className="pinyin-card-icon">🔡</span>
        <span>
          <strong>拼音字母表</strong>
          <small>声母 · 韵母 · 整体认读 · 四声，点一点听读音</small>
        </span>
        <span className="chev">›</span>
      </button>

      <button className="blend-card" onPointerDown={onOpenBlend}>
        <span className="blend-card-icon">🧩</span>
        <span>
          <strong>拼读小火车</strong>
          <small>拖动声母车厢、韵母车厢和声调帽，拼出音节</small>
        </span>
        <span className="chev">›</span>
      </button>

      <div className="mini-row">
        <button className="mini-card random" onPointerDown={onOpenChallenge ? () => onOpenChallenge({ kind: 'random' }) : undefined}>
          <span>🎲 随机大乱斗</span>
          {progress.randomBest ? <Stars n={progress.randomBest} size="sm" /> : <small>混合复习</small>}
        </button>
        <button className="mini-card collection" onPointerDown={onOpenCollection}>
          <span>🏅 伙伴图鉴</span>
          <small>{(progress.collection || []).length} / {ANIMALS.length}</small>
        </button>
      </div>

      <div className="units">
        {vol.units.map((u, ui) => (
          <section key={u.unit} className="unit-card">
            <div className="unit-head">
              <span className="unit-icon">{unitIcons[ui] || '📘'}</span>
              <span className="unit-name">{u.name}</span>
              {(() => {
                const playable = u.lessons.filter((l) => l.chars.length > 0);
                const allDone = playable.length > 0 && playable.every((l) => progress.done[l.id]);
                const can = allDone || progress.settings.allUnlocked;
                return (
                  <button className="unit-challenge" disabled={!can} onPointerDown={() => can && onOpenChallenge({ kind: 'unit', volId, unit: u.unit })}>
                    🎲 单元挑战{can ? '' : ' 🔒'}
                  </button>
                );
              })()}
            </div>
            <div className="lesson-grid">
              {u.lessons.map((l) => {
                const d = progress.done[l.id];
                const unlocked = lessonUnlocked(volId, l.id, progress);
                const empty = l.chars.length === 0;
                return (
                  <button
                    key={l.id}
                    className={`lesson-btn ${d ? 'done' : ''} ${!unlocked ? 'locked' : ''}`}
                    disabled={!unlocked}
                    onPointerDown={() => unlocked && onOpenLesson(l)}
                  >
                    <span className="lesson-title">{l.title}</span>
                    <span className="lesson-meta">
                      {empty ? '字母点读' : `${l.chars.length} 字`}
                      {d ? <Stars n={d.stars} size="sm" /> : (!unlocked ? '🔒' : '')}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <footer className="foot-note">内容依据 2024 统编版一年级语文上、下册生字表</footer>
    </div>
  );
}

/* ---------------- Lesson page ---------------- */
function LessonPage({ lesson, vol, nextLesson, progress, onBack, onOpenLesson, onComplete, onHatch }) {
  const [tab, setTab] = useState('cards');
  const chars = lesson.chars;
  const writeChars = chars.filter((c) => c.write);
  const hasWrite = writeChars.length > 0;
  const blendItems = BLEND_BY_LESSON[lesson.id] || [];
  const showBlend = lesson.unitName.includes('汉语拼音') && blendItems.length > 0;
  const done = progress.done[lesson.id];
  const tabs = [
    { id: 'cards', label: '字卡' },
    { id: 'whack', label: '打地鼠' },
    { id: 'puzzle', label: '拼图' },
    ...(showBlend ? [{ id: 'blend', label: '小火车' }] : []),
    ...(hasWrite ? [{ id: 'write', label: '描红' }] : []),
    { id: 'match', label: '选拼音' },
  ];

  return (
    <div className="page">
      <TopBar title={lesson.title} onBack={onBack} right={done ? <Stars n={done.stars} size="sm" /> : null} />
      <div className="sub-info">{lesson.unitName} · 认 {chars.filter(c=>c.read).length} 字 · 写 {writeChars.length} 字</div>
      <div className={`tabs ${tabs.length >= 5 ? 'dense' : ''}`}>
        {tabs.map((t) => (
          <button key={t.id} className={tab === t.id ? 'tab active' : 'tab'} onPointerDown={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      {tab === 'cards' && <CardsTab chars={chars} onStart={() => setTab('whack')} />}
      {tab === 'whack' && (
        <WhackGame
          targets={chars}
          pool={chars.length >= 2 ? chars : vol.pool}
          onExit={() => setTab('cards')}
          nextLesson={nextLesson}
          onNext={(n) => onOpenLesson(n)}
          onComplete={(s) => onComplete(lesson.id, s)}
          onHatch={onHatch}
        />
      )}
      {tab === 'puzzle' && (
        <PuzzleTab
          lesson={lesson}
          scene={SCENES[lesson.id]}
          nextLesson={nextLesson}
          onNext={(n) => onOpenLesson(n)}
          onExit={() => setTab('cards')}
          onComplete={(s) => onComplete(lesson.id, s)}
          onHatch={onHatch}
        />
      )}
      {tab === 'match' && (
        <FindGame
          mode="pinyin"
          targets={chars}
          pool={chars.length >= 2 ? chars : vol.pool}
          accent="sky"
          prompt="看汉字，选出正确的拼音"
          onExit={() => setTab('cards')}
          nextLesson={nextLesson}
          onNext={(n) => onOpenLesson(n)}
          onComplete={(s) => onComplete(lesson.id, s)}
          onHatch={onHatch}
        />
      )}
      {tab === 'blend' && (
        <TrainBlendGame
          items={blendItems}
          onExit={() => setTab('cards')}
          nextLesson={nextLesson}
          onNext={(n) => onOpenLesson(n)}
          onComplete={(s) => onComplete(lesson.id, s)}
          onHatch={onHatch}
        />
      )}
      {tab === 'write' && (
        <WriteTab lesson={lesson} writeChars={writeChars} nextLesson={nextLesson} onNext={(n) => onOpenLesson(n)} onComplete={(s) => onComplete(lesson.id, s)} onHatch={onHatch} />
      )}
    </div>
  );
}

function CardsTab({ chars, onStart }) {
  const [active, setActive] = useState(null);
  return (
    <div className="cards-tab">
      <p className="hint">点一个字，听一听，跟着读一读</p>
      <div className="char-grid">
        {chars.map((c) => (
          <button
            key={c.c}
            className={`char-card ${active === c.c ? 'active' : ''}`}
            onPointerDown={() => { setActive(c.c); playAudio(c.audio); }}
          >
            <span className="char-big">{c.c}</span>
            <span className="char-py">{c.p}</span>
            {c.write && <span className="write-badge">写</span>}
          </button>
        ))}
      </div>
      <button className="cta" onPointerDown={onStart}>▶ 开始闯关</button>
    </div>
  );
}

/* ---------------- Shared game pieces ---------------- */
function EggProgress({ done, total }) {
  const pct = total ? Math.min(1, done / total) : 0;
  return (
    <div className="egg-wrap" aria-label={`孵化进度 ${done}/${total}`}>
      <span className={`egg-emoji ${pct > 0 && pct < 1 ? 'wobble' : ''}`}>{pct >= 1 ? '🐣' : '🥚'}</span>
      <div className="egg-bar"><div className="egg-fill" style={{ width: `${Math.round(pct * 100)}%` }} /></div>
      <span className="egg-count">{done}/{total}</span>
    </div>
  );
}

function GameResult({ stars, animal, emoji = '🎉', title = '闯关成功！', line, actions }) {
  return (
    <div className="game result pink">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 16 }).map((_, i) => (
          <span key={i} className={`cf c${i % 5}`} style={{ left: `${(i * 13 + 5) % 96}%`, animationDelay: `${(i % 7) * 0.13}s` }} />
        ))}
      </div>
      <div className={`result-emoji ${animal ? 'hatch-anim' : ''}`}>{animal || emoji}</div>
      {animal && <div className="hatch-badge">🥚 孵化成功！获得伙伴：{ANIMAL_NAME[animal]}</div>}
      <div className="result-title">{title}</div>
      <Stars n={stars} size="lg" />
      {line && <p className="result-line">{line}</p>}
      <div className="result-actions">{actions}</div>
    </div>
  );
}

/* ---------------- Find game (listen / pinyin / mixed / math) ---------------- */
function buildRounds(targets, rounds = 8, mode = 'listen') {
  const base = shuffle(targets);
  const out = [];
  let i = 0;
  while (out.length < rounds) {
    const t = base[i % base.length];
    const sub = mode === 'mixed' ? (Math.random() < 0.5 ? 'listen' : 'pinyin') : mode;
    out.push({ t, sub });
    i++;
  }
  return out;
}

function makeOptions(target, pool, mode) {
  const keyOf = (x) => (mode === 'pinyin' ? x.p : x.c);
  const others = pool.filter((x) => keyOf(x) !== keyOf(target));
  const picked = [];
  const seen = new Set([keyOf(target)]);
  for (const o of shuffle(others)) {
    if (seen.has(keyOf(o))) continue;
    seen.add(keyOf(o));
    picked.push(o);
    if (picked.length === 3) break;
  }
  return shuffle([target, ...picked]);
}

function FindGame({ targets, pool, mode = 'listen', prompt, accent = 'pink', onExit, onComplete, onHatch, nextLesson, onNext }) {
  const [rounds, setRounds] = useState(() => buildRounds(targets, 8, mode));
  const [idx, setIdx] = useState(0);
  const [firstTry, setFirstTry] = useState(true);
  const [wrongKeys, setWrongKeys] = useState([]);
  const [shakeKey, setShakeKey] = useState(null);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [correctRounds, setCorrectRounds] = useState(0);
  const [finished, setFinished] = useState(false);
  const [stars, setStars] = useState(0);
  const [hatched, setHatched] = useState(null);
  const [doneIds, setDoneIds] = useState([]);
  const lockRef = useRef(false);
  const solvedRef = useRef(false);
  const isLetterFlags = useRef(false);

  const round = rounds[Math.min(idx, rounds.length - 1)];
  const target = round?.t;
  const sub = round?.sub || mode;
  const options = useMemo(() => (target ? makeOptions(target, pool, sub) : []), [target, pool, sub]);
  const keyOf = (x) => (sub === 'pinyin' ? x.p : x.c);

  const speakTarget = useCallback(() => { if (target) playAudio(target.audio); }, [target]);

  useEffect(() => {
    if (finished || !target) return;
    if (sub === 'listen' || sub === 'word') {
      const t = setTimeout(() => playAudio(target.audio), 320);
      return () => clearTimeout(t);
    }
  }, [idx, finished, target, sub]);

  useEffect(() => {
    lockRef.current = false; solvedRef.current = false;
    setFirstTry(true); setWrongKeys([]);
  }, [idx]);

  const onPick = (opt) => {
    if (solvedRef.current || lockRef.current) return;
    const correct = keyOf(opt) === keyOf(target);
    if (correct) {
      solvedRef.current = true;
      lockRef.current = true;
      tone('ok');
      if (sub === 'listen' || sub === 'word') playAudio(target.audio);
      if (firstTry && Math.random() < 0.45) playVoice(randomPraise());
      const newFirst = firstTryCorrect + (firstTry ? 1 : 0);
      setFirstTryCorrect(newFirst);
      setCorrectRounds((n) => n + 1);
      setDoneIds((d) => [...d, keyOf(target)]);
      setTimeout(() => {
        if (idx + 1 >= rounds.length) {
          const ratio = newFirst / rounds.length;
          const s = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
          setStars(s); setFinished(true); tone('win');
          const animal = onHatch ? onHatch() : null;
          setHatched(animal);
          setTimeout(() => playVoice('p6'), 250);
          onComplete({ stars: s, total: rounds.length, firstTry: newFirst });
        } else {
          setIdx(idx + 1);
        }
      }, 720);
    } else {
      if (firstTry) { setFirstTry(false); if (Math.random() < 0.35) playVoice('p4'); }
      setShakeKey(keyOf(opt));
      setWrongKeys((w) => (w.includes(keyOf(opt)) ? w : [...w, keyOf(opt)]));
      tone('no');
      setTimeout(() => setShakeKey(null), 500);
    }
  };

  const restart = () => {
    setRounds(buildRounds(targets, 8, mode));
    setIdx(0); setFirstTry(true); setWrongKeys([]); setFirstTryCorrect(0); setCorrectRounds(0);
    setFinished(false); setDoneIds([]); setHatched(null);
  };

  if (finished) {
    return (
      <GameResult
        stars={stars}
        animal={hatched}
        emoji="🎉"
        title="闯关成功！"
        line={`一次答对 ${firstTryCorrect} / ${rounds.length} 题`}
        actions={
          <>
            <button className="btn secondary" onPointerDown={restart}>再玩一次</button>
            {nextLesson && <button className="btn primary" onPointerDown={() => onNext(nextLesson)}>下一关 →</button>}
            <button className="btn ghost" onPointerDown={onExit}>返回</button>
          </>
        }
      />
    );
  }

  const dynamicPrompt = sub === 'pinyin' ? '看汉字，选出正确的拼音' : sub === 'word' ? '听一听，点出这个词' : prompt;

  return (
    <div className={`game ${accent}`}>
      <div className="game-top">
        <button className="small-ghost" onPointerDown={onExit}>← 返回</button>
        <EggProgress done={correctRounds} total={rounds.length} />
        <span className="round-num">{idx + 1}/{rounds.length}</span>
      </div>
      <p className="prompt">{dynamicPrompt}</p>
      {sub === 'pinyin' ? (
        <button className="big-char-box" onPointerDown={() => playAudio(target.audio)}>
          <span className="big-char">{target.c}</span>
          <span className="tap-tip">点一点听读音</span>
        </button>
      ) : (
        <button className="speaker-btn" onPointerDown={speakTarget}>
          <span className="speaker-emoji">🔊</span>
          <span>{sub === 'word' ? '再听一遍词语' : '再听一遍'}</span>
        </button>
      )}
      <div className="mole-grid">
        {options.map((o) => {
          const k = keyOf(o);
          const wrong = wrongKeys.includes(k);
          const justDone = doneIds.includes(k) && solvedRef.current;
          const isLetter = sub === 'pinyin' || /^[a-zA-Züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/.test(k);
          return (
            <button
              key={k}
              className={`mole ${shakeKey === k ? 'shake' : ''} ${wrong ? 'wrong' : ''} ${justDone ? 'hit' : ''}`}
              onPointerDown={() => onPick(o)}
              disabled={wrong}
            >
              <span className="mole-face">🐹</span>
              <span className={`mole-text ${isLetter ? 'py' : ''}`}>{k}</span>
            </button>
          );
        })}
      </div>
      <p className="hint small">点对的小地鼠就过关 · 点错了再听一次</p>
    </div>
  );
}

/* ---------------- Write tab (hanzi-writer) ---------------- */
function WriteTab({ lesson, writeChars, onComplete, onHatch, nextLesson, onNext }) {
  const [idx, setIdx] = useState(0);
  const [written, setWritten] = useState(false);
  const [allDone, setAllDone] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hatched, setHatched] = useState(null);
  const [size, setSize] = useState(300);
  const wrapRef = useRef(null);
  const writerRef = useRef(null);
  const current = writeChars[idx];

  useEffect(() => {
    const resize = () => {
      const w = Math.min(window.innerWidth - 72, 340);
      setSize(Math.max(220, w));
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    if (!current || !wrapRef.current) return;
    const el = wrapRef.current;
    el.innerHTML = '';
    writerRef.current = null;
    const writer = HanziWriter.create(el, current.c, {
      width: size,
      height: size,
      padding: 10,
      showOutline: true,
      showCharacter: false,
      strokeColor: '#334155',
      outlineColor: '#cbd5e1',
      radicalColor: '#f472b6',
      highlightColor: '#f59e0b',
      drawingColor: '#0ea5e9',
      drawingWidth: 22,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 350,
      charDataLoader: (char, onLoad) => {
        fetch(new URL(`hanzi-data/${char}.json`, document.baseURI).href)
          .then((r) => r.json())
          .then(onLoad)
          .catch(() => {});
      },
    });
    writerRef.current = writer;
    writer.animateCharacter();
    setWritten(false);
    setMistakes(0);
    return () => { try { writer.cancelQuiz && writer.cancelQuiz(); } catch {} el.innerHTML = ''; writerRef.current = null; };
  }, [idx, current?.c, size]);

  if (!current) return <div className="hint">本课没有要求会写的字，去玩听音找字吧。</div>;

  const showStroke = () => { if (writerRef.current) writerRef.current.animateCharacter(); };
  const startQuiz = () => {
    if (!writerRef.current) return;
    writerRef.current.quiz({
      showHintAfterMisses: 2,
      leniency: 1.2,
      onCorrectStroke: () => tone('ok'),
      onMistake: () => { tone('no'); setMistakes((m) => m + 1); },
      onComplete: () => {
        setWritten(true); tone('win'); playAudio(current.audio);
        setAllDone((prevAll) => {
          return prevAll;
        });
      },
    });
  };
  const next = () => {
    if (idx + 1 >= writeChars.length) {
      setAllDone(true);
      const animal = onHatch ? onHatch() : null;
      setHatched(animal);
      tone('win');
      setTimeout(() => playVoice('p6'), 250);
      onComplete({ stars: 3, total: writeChars.length, firstTry: writeChars.length });
    } else {
      setIdx(idx + 1);
    }
  };

  if (allDone) {
    return (
      <GameResult
        stars={3}
        animal={hatched}
        emoji="✍️"
        title="描红完成！"
        line="这一课会写的字都练过啦"
        actions={nextLesson ? <button className="btn primary" onPointerDown={() => onNext(nextLesson)}>下一关 →</button> : null}
      />
    );
  }

  return (
    <div className="write-tab">
      <div className="write-head">
        <span className="write-count">{idx + 1} / {writeChars.length}</span>
        <span className="write-pinyin">{current.p}</span>
        <button className="speaker-mini" onPointerDown={() => playAudio(current.audio)}>🔊</button>
      </div>
      <div className="write-canvas" ref={wrapRef} />
      {written && <div className="write-ok">✅ 写对啦！{mistakes > 0 ? `（错了 ${mistakes} 次）` : ''}</div>}
      <div className="write-actions">
        <button className="btn secondary" onPointerDown={showStroke}>看笔顺</button>
        <button className="btn primary" onPointerDown={startQuiz}>我来写</button>
        {written && <button className="btn green" onPointerDown={next}>{idx + 1 >= writeChars.length ? '完成' : '下一个字 →'}</button>}
      </div>
      <p className="hint small">手指按住蓝色小圆点，按笔顺写出这个字</p>
    </div>
  );
}

/* ---------------- Whack-a-mole game (真打地鼠) ---------------- */
function WhackGame({ targets, pool, onExit, onComplete, onHatch, nextLesson, onNext }) {
  const [rounds, setRounds] = useState(() => buildRounds(targets, 8, 'mixed'));
  const [idx, setIdx] = useState(0);
  const [slots, setSlots] = useState(Array(9).fill(null));
  const [wrongIds, setWrongIds] = useState([]);
  const [hitId, setHitId] = useState(null);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [firstTry, setFirstTry] = useState(true);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [correctRounds, setCorrectRounds] = useState(0);
  const [finished, setFinished] = useState(false);
  const [stars, setStars] = useState(0);
  const [hatched, setHatched] = useState(null);
  const [hammer, setHammer] = useState(null);
  const solvedRef = useRef(false);
  const containerRef = useRef(null);
  const round = rounds[Math.min(idx, rounds.length - 1)];
  const target = round?.t;
  const sub = round?.sub || 'listen';
  const options = useMemo(() => (target ? makeOptions(target, pool, sub) : []), [target, pool, sub]);
  const keyOf = (x) => (sub === 'pinyin' ? x.p : x.c);

  useEffect(() => {
    if (finished || !target) return;
    solvedRef.current = false;
    setFirstTry(true);
    setWrongIds([]); setHitId(null);
    let alive = true;
    const spawn = () => {
      if (!alive || solvedRef.current) return;
      const cells = shuffle([...Array(9).keys()]).slice(0, options.length);
      const next = Array(9).fill(null);
      options.forEach((o, i) => { next[cells[i]] = { ...o, key: keyOf(o), uid: `${idx}-${Date.now()}-${i}-${Math.random()}` }; });
      setSlots(next);
    };
    spawn();
    const iv = setInterval(spawn, 2400);
    const auto = setTimeout(() => { if (sub !== 'pinyin') playAudio(target.audio); }, 320);
    return () => { alive = false; clearInterval(iv); clearTimeout(auto); };
  }, [idx, finished, target, sub, options]);

  useEffect(() => () => {}, []);

  const finish = (nf) => {
    const ratio = nf / rounds.length;
    const s = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
    setStars(s); setFinished(true); tone('win');
    const animal = onHatch ? onHatch() : null;
    setHatched(animal);
    setTimeout(() => playVoice('p6'), 250);
    onComplete({ stars: s, total: rounds.length, firstTry: nf });
  };

  const whack = (e, slot) => {
    if (!slot || solvedRef.current || finished) return;
    const rect = containerRef.current.getBoundingClientRect();
    const hk = Date.now();
    setHammer({ x: e.clientX - rect.left, y: e.clientY - rect.top, k: hk });
    setTimeout(() => setHammer((h) => (h && h.k === hk ? null : h)), 420);
    const correct = slot.key === keyOf(target);
    if (correct) {
      solvedRef.current = true;
      setHitId(slot.uid);
      tone('ok');
      if (sub !== 'pinyin') playAudio(target.audio);
      const newCombo = combo + 1;
      setCombo(newCombo);
      setBestCombo((b) => Math.max(b, newCombo));
      if (newCombo >= 3 || (firstTry && Math.random() < 0.4)) playVoice(randomPraise());
      const nf = firstTryCorrect + (firstTry ? 1 : 0);
      setFirstTryCorrect(nf);
      setCorrectRounds((n) => n + 1);
      setTimeout(() => {
        if (idx + 1 >= rounds.length) finish(nf);
        else setIdx(idx + 1);
      }, 720);
    } else {
      if (firstTry) { setFirstTry(false); setCombo(0); }
      setWrongIds((w) => (w.includes(slot.uid) ? w : [...w, slot.uid]));
      tone('no');
      setTimeout(() => setWrongIds((w) => w.filter((x) => x !== slot.uid)), 520);
    }
  };

  const restart = () => {
    setRounds(buildRounds(targets, 8, 'mixed'));
    setIdx(0); setSlots(Array(9).fill(null)); setWrongIds([]); setHitId(null);
    setCombo(0); setBestCombo(0); setFirstTry(true); setFirstTryCorrect(0); setCorrectRounds(0);
    setFinished(false); setHatched(null);
  };

  if (finished) {
    return (
      <GameResult
        stars={stars}
        animal={hatched}
        emoji="🐹"
        title="地鼠大作战通关！"
        line={`一次敲对 ${firstTryCorrect} / ${rounds.length} 只 · 最高连击 x${bestCombo}`}
        actions={
          <>
            <button className="btn secondary" onPointerDown={restart}>再玩一次</button>
            {nextLesson && <button className="btn primary" onPointerDown={() => onNext(nextLesson)}>下一关 →</button>}
            <button className="btn ghost" onPointerDown={onExit}>返回</button>
          </>
        }
      />
    );
  }

  return (
    <div className="game whack-game" ref={containerRef}>
      <div className="game-top">
        <button className="small-ghost" onPointerDown={onExit}>← 返回</button>
        <EggProgress done={correctRounds} total={rounds.length} />
        <span className="round-num">{idx + 1}/{rounds.length}</span>
      </div>
      <p className="prompt">{sub === 'pinyin' ? '看汉字，敲对拼音的地鼠！' : '听一听，敲对字的地鼠！'}</p>
      {sub === 'pinyin' ? (
        <button className="big-char-box" onPointerDown={() => playAudio(target.audio)}>
          <span className="big-char">{target.c}</span>
          <span className="tap-tip">点一点听读音</span>
        </button>
      ) : (
        <button className="speaker-btn" onPointerDown={() => playAudio(target.audio)}>
          <span className="speaker-emoji">🔊</span>
          <span>再听一遍</span>
        </button>
      )}
      {combo >= 2 && <div className="combo-badge">🔥 连击 x{combo}</div>}
      <div className="whack-grid">
        {slots.map((slot, i) => (
          <div key={i} className="hole">
            {slot ? (
              <button
                key={slot.uid}
                className={`mole2 ${hitId === slot.uid ? 'bonked' : ''} ${wrongIds.includes(slot.uid) ? 'bad' : ''}`}
                onPointerDown={(e) => whack(e, slot)}
              >
                <span className="mole2-emoji">{hitId === slot.uid ? '😵' : '🐹'}</span>
                <span className={`mole2-text ${sub === 'pinyin' || /^[a-zA-Züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/.test(slot.key) ? 'py' : ''}`}>
                  {slot.key}
                </span>
              </button>
            ) : null}
            <div className="hole-dirt" />
          </div>
        ))}
      </div>
      {hammer && <span key={hammer.k} className="hammer" style={{ left: hammer.x, top: hammer.y }}>🔨</span>}
      <p className="hint small">地鼠会冒出来又缩回去，看准了再敲 · 敲错会扣连击</p>
    </div>
  );
}

/* ---------------- Jigsaw puzzle tab (图片拼图 + 字形拼图) ---------------- */
function PuzzleTab({ lesson, scene, nextLesson, onNext, onExit, onComplete, onHatch }) {
  const sc = useMemo(() => {
    if (scene) return scene;
    return {
      title: lesson.title,
      palette: 'sky',
      emojis: ['📚', '✨'],
      words: lesson.chars.slice(0, 6).map((c) => ({ c: c.c, p: c.p, audio: c.audio })),
      writeChars: lesson.chars.filter((c) => c.write).map((c) => ({ c: c.c, p: c.p, audio: c.audio })),
    };
  }, [lesson, scene]);
  const [ptype, setPtype] = useState('scene');
  const glyphs = sc.writeChars && sc.writeChars.length ? sc.writeChars : lesson.chars.slice(0, 1).map((c) => ({ c: c.c, p: c.p, audio: c.audio }));
  const [gIdx, setGIdx] = useState(0);
  const [seed, setSeed] = useState(() => hashStr(lesson.id) % 100000 + 1);
  const [done, setDone] = useState(false);
  const [hatched, setHatched] = useState(null);
  const [toast, setToast] = useState(null);
  const glyph = glyphs[Math.min(gIdx, glyphs.length - 1)] || { c: lesson.chars[0]?.c || '字', p: '' };
  const isSix = ptype === 'scene' && lesson.unit >= 5 && (sc.words ? sc.words.length : 0) >= 6;
  const cols = ptype === 'scene' && isSix ? 3 : 2;
  const rows = 2;
  const draw = useCallback((canvas) => {
    if (ptype === 'scene') drawScene(canvas, sc);
    else drawGlyph(canvas, glyph.c, glyph.p);
  }, [ptype, sc, glyph]);
  const drawKey = `${lesson.id}-${ptype}-${glyph.c}-${seed}`;

  const handleSnap = (i) => {
    tone('ok');
    const w = sc.words && sc.words.length ? sc.words[i % sc.words.length] : lesson.chars[i % lesson.chars.length];
    if (w) {
      playAudio(w.audio);
      setToast(`${w.c}  ${w.p}`);
      setTimeout(() => setToast(null), 950);
    }
  };

  const handleComplete = () => {
    setDone(true); tone('win');
    const animal = onHatch ? onHatch() : null;
    setHatched(animal);
    setTimeout(() => playVoice('p6'), 220);
    onComplete({ stars: 3, total: cols * rows, firstTry: cols * rows });
  };

  const restart = () => { setDone(false); setSeed((s) => s + 1); setHatched(null); };

  if (done) {
    return (
      <GameResult
        stars={3}
        animal={hatched}
        emoji="🧩"
        title="拼图完成！"
        line={`拼好了 ${cols * rows} 块拼图`}
        actions={
          <>
            <button className="btn secondary" onPointerDown={restart}>再拼一次</button>
            {nextLesson && <button className="btn primary" onPointerDown={() => onNext(nextLesson)}>下一关 →</button>}
            <button className="btn ghost" onPointerDown={onExit}>返回本课</button>
          </>
        }
      />
    );
  }

  return (
    <div className="puzzle-tab">
      <div className="tabs small-tabs">
        <button className={ptype === 'scene' ? 'tab active' : 'tab'} onPointerDown={() => setPtype('scene')}>图片拼图</button>
        <button className={ptype === 'glyph' ? 'tab active' : 'tab'} onPointerDown={() => setPtype('glyph')}>字形拼图</button>
      </div>
      {ptype === 'glyph' && glyphs.length > 1 && (
        <div className="glyph-chips">
          {glyphs.map((g, i) => (
            <button key={g.c} className={i === gIdx ? 'chip active' : 'chip'} onPointerDown={() => setGIdx(i)}>{g.c}</button>
          ))}
        </div>
      )}
      <p className="hint">把下面的拼图块拖进上面的拼板，靠近就自动吸附</p>
      <JigsawBoard
        key={drawKey}
        draw={draw}
        drawKey={drawKey}
        cols={cols}
        rows={rows}
        seed={seed + cols * 7}
        onSnap={handleSnap}
        onComplete={handleComplete}
      />
      {toast && <div className="puzzle-toast">{toast}</div>}
    </div>
  );
}

/* ---------------- Blend game (拼读) ---------------- */
function finalDisplay(it) { return (it.medial || '') + it.final; }

function buildBlendRound(item) {
  const ivals = shuffle([item.initial, ...shuffle(INITIAL_POOL.filter((x) => x !== item.initial)).slice(0, 3)]);
  const fdisp = finalDisplay(item);
  const fvals = shuffle([fdisp, ...shuffle(FINAL_POOL.filter((x) => x !== fdisp)).slice(0, 3)]);
  return { item, ivals, fvals };
}

function buildBlendRounds(items, n = 6) {
  const base = shuffle(items);
  const out = [];
  let i = 0;
  while (out.length < n) { out.push(buildBlendRound(base[i % base.length])); i++; }
  return out;
}

function TrainBlendGame({ items, onExit, onComplete, onHatch, nextLesson, onNext }) {
  const [rounds, setRounds] = useState(() => buildBlendRounds(items, 6));
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState({ initial: null, final: null, tone: null });
  const [wrong, setWrong] = useState([]);
  const [shake, setShake] = useState(null);
  const [mistakes, setMistakes] = useState(0);
  const [finished, setFinished] = useState(false);
  const [stars, setStars] = useState(0);
  const [hatched, setHatched] = useState(null);
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  const slotRefs = useRef([]);
  const cur = rounds[Math.min(idx, rounds.length - 1)];
  const it = cur?.item;

  useEffect(() => {
    if (finished || !it) return;
    const t = setTimeout(() => playAudio(it.charAudio), 420);
    return () => clearTimeout(t);
  }, [idx, finished]);

  const wrongPick = (k) => {
    setShake(k);
    setWrong((w) => (w.includes(k) ? w : [...w, k]));
    setMistakes((m) => m + 1);
    tone('no');
    if (Math.random() < 0.3) playVoice('p4');
    setTimeout(() => setShake(null), 480);
  };

  const pickInitial = (v) => {
    if (step !== 0) return;
    if (v !== it.initial) return wrongPick('i_' + v);
    tone('ok');
    playAudio(it.initialAudio);
    setChosen((c) => ({ ...c, initial: v }));
    setStep(1);
  };

  const pickFinal = (v) => {
    if (step !== 1) return;
    if (v !== finalDisplay(it)) return wrongPick('f_' + v);
    tone('ok');
    setChosen((c) => ({ ...c, final: v }));
    if (it.medialAudio) {
      playAudio(it.medialAudio);
      setTimeout(() => playAudio(it.finalAudio), 480);
      setTimeout(() => setStep(2), 1000);
    } else {
      playAudio(it.finalAudio);
      setTimeout(() => setStep(2), 560);
    }
  };

  const pickTone = (t) => {
    if (step !== 2) return;
    if (t !== it.tone) return wrongPick('t_' + t);
    tone('ok');
    setChosen((c) => ({ ...c, tone: t }));
    setStep(3);
    const seq = [it.initialAudio, ...(it.medialAudio ? [it.medialAudio] : []), it.finalAudio];
    seq.forEach((a, i) => setTimeout(() => playAudio(a), 220 + i * 520));
    setTimeout(() => { playAudio(it.charAudio); playVoice(randomPraise()); }, 220 + seq.length * 520 + 140);
  };

  const startDrag = (e, kind, value, key, label) => {
    if (wrong.includes(key)) return;
    e.preventDefault();
    const d = { kind, value, key, label, x: e.clientX, y: e.clientY };
    dragRef.current = d;
    setDrag(d);
  };

  useEffect(() => {
    if (!drag) return;
    const onMove = (e) => {
      if (!dragRef.current) return;
      const d = { ...dragRef.current, x: e.clientX, y: e.clientY };
      dragRef.current = d;
      setDrag(d);
    };
    const onUp = (e) => {
      const d = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!d) return;
      const el = slotRefs.current[d.kind];
      if (!el) return;
      const r = el.getBoundingClientRect();
      const pad = 26;
      const inside = e.clientX >= r.left - pad && e.clientX <= r.right + pad && e.clientY >= r.top - pad && e.clientY <= r.bottom + pad;
      if (!inside) return;
      if (d.kind === 0) pickInitial(d.value);
      else if (d.kind === 1) pickFinal(d.value);
      else pickTone(d.value);
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag !== null, step, idx]);

  const restart = () => {
    setRounds(buildBlendRounds(items, 6));
    setIdx(0); setStep(0); setChosen({ initial: null, final: null, tone: null });
    setWrong([]); setMistakes(0); setFinished(false); setHatched(null); setDrag(null); dragRef.current = null;
  };

  const nextRound = () => {
    if (idx + 1 >= rounds.length) {
      const s = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
      setStars(s); setFinished(true); tone('win');
      const animal = onHatch ? onHatch() : null;
      setHatched(animal);
      setTimeout(() => playVoice('p6'), 250);
      onComplete({ stars: s, total: rounds.length, firstTry: Math.max(0, rounds.length - mistakes) });
    } else {
      setIdx(idx + 1); setStep(0); setChosen({ initial: null, final: null, tone: null });
      setWrong([]); setShake(null);
    }
  };

  if (finished) {
    return (
      <GameResult
        stars={stars}
        animal={hatched}
        emoji="🚂"
        title="拼读小火车通关！"
        line={`拼出了 ${rounds.length} 个音节 · 拼错 ${mistakes} 次`}
        actions={
          <>
            <button className="btn secondary" onPointerDown={restart}>再玩一次</button>
            {nextLesson && <button className="btn primary" onPointerDown={() => onNext(nextLesson)}>下一关 →</button>}
            <button className="btn ghost" onPointerDown={onExit}>返回</button>
          </>
        }
      />
    );
  }

  const jqXU = ['j', 'q', 'x'].includes(it.initial) && finalDisplay(it).startsWith('ü');
  const finalShown = chosen.tone ? it.tones[chosen.tone - 1] : null;

  const renderTray = () => {
    if (step === 0) {
      return cur.ivals.map((v) => {
        const k = 'i_' + v;
        return (
          <button key={k} className={`tile tile-letter ${shake === k ? 'shake' : ''} ${wrong.includes(k) ? 'wrong' : ''}`}
            onPointerDown={(e) => startDrag(e, 0, v, k, v)}>{v}</button>
        );
      });
    }
    if (step === 1) {
      return cur.fvals.map((v) => {
        const k = 'f_' + v;
        return (
          <button key={k} className={`tile tile-letter ${shake === k ? 'shake' : ''} ${wrong.includes(k) ? 'wrong' : ''}`}
            onPointerDown={(e) => startDrag(e, 1, v, k, v)}>{v}</button>
        );
      });
    }
    return it.tones.map((tv, i) => {
      const t = i + 1;
      const k = 't_' + t;
      return (
        <button key={k} className={`tile tile-tone ${shake === k ? 'shake' : ''} ${wrong.includes(k) ? 'wrong' : ''}`}
          onPointerDown={(e) => startDrag(e, 2, t, k, tv)}>
          <span className="tone-mark">{tv}</span>
          <span className="tone-name">{['一声', '二声', '三声', '四声'][i]}</span>
        </button>
      );
    });
  };

  return (
    <div className="game train-game">
      <div className="game-top">
        <button className="small-ghost" onPointerDown={onExit}>← 返回</button>
        <EggProgress done={idx + (step === 3 ? 1 : 0)} total={rounds.length} />
        <span className="round-num">{idx + 1}/{rounds.length}</span>
      </div>
      <p className="prompt">拖动车厢，拼出音节</p>
      <button className="train-target" onPointerDown={() => playAudio(it.charAudio)}>
        <span className="blend-char">{it.c}</span>
        <span className="tap-tip">🔊 点一点听读音</span>
      </button>

      <div className="train-track">
        <div className="locomotive">🚂</div>
        <div
          ref={(el) => { slotRefs.current[0] = el; }}
          className={`wagon-slot ${step === 0 ? 'active' : ''} ${chosen.initial ? 'filled' : ''}`}
          onPointerDown={() => chosen.initial && playAudio(it.initialAudio)}
        >
          <span className="wagon-label">声母车厢</span>
          <span className="wagon-val">{chosen.initial || '?'}</span>
        </div>
        <div
          ref={(el) => { slotRefs.current[1] = el; }}
          className={`wagon-slot ${step === 1 ? 'active' : ''} ${chosen.final ? 'filled' : ''}`}
          onPointerDown={() => chosen.final && playAudio(it.medialAudio || it.finalAudio)}
        >
          <span className="wagon-label">韵母车厢</span>
          <span className="wagon-val">{chosen.final || '?'}</span>
        </div>
        <div
          ref={(el) => { slotRefs.current[2] = el; }}
          className={`hat-slot ${step === 2 ? 'active' : ''} ${chosen.tone ? 'filled' : ''}`}
          onPointerDown={() => chosen.tone && playAudio(it.finalAudio)}
        >
          <span className="wagon-label">声调帽</span>
          <span className="wagon-val">{finalShown || '?'}</span>
        </div>
        <div className={`syllable-card ${step === 3 ? 'filled pop' : ''}`}>
          <span className="wagon-label">音节</span>
          <span className="wagon-val">{step === 3 ? it.p : '?'}</span>
        </div>
      </div>

      <p className="step-prompt">
        {step === 0 ? '第一步：把声母车厢拖到火车头后面' : step === 1 ? '第二步：把韵母车厢拖过来拼上' : step === 2 ? '第三步：给音节戴上声调帽' : '拼好啦！跟着读一遍'}
      </p>
      {step === 1 && jqXU && <p className="hint small">ü 碰到 j q x，两点要去掉，写成 u</p>}

      {step === 3 ? (
        <div className="blend-done">
          <div className="blend-formula">
            <span>{it.initial}</span>
            <span className="bf-dash">—</span>
            <span>{it.medial || ''}{it.tones[it.tone - 1]}</span>
            <span className="bf-arrow">→</span>
            <b>{it.p}</b>
          </div>
          <p className="hint">跟着大声拼一遍：{it.initial} — {finalDisplay(it)} — {it.p}</p>
          <button className="cta" onPointerDown={nextRound}>{idx + 1 >= rounds.length ? '完成，孵化！' : '下一节车厢 →'}</button>
        </div>
      ) : (
        <div className="tile-grid tray">{renderTray()}</div>
      )}

      {drag && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }}>{drag.label}</div>
      )}
    </div>
  );
}

function BlendPage({ initialGroup, onBack, onHatch, onComplete }) {
  const [gid, setGid] = useState(initialGroup || BLEND_GROUPS[0].id);
  const [playing, setPlaying] = useState(false);
  const group = BLEND_GROUPS.find((g) => g.id === gid) || BLEND_GROUPS[0];
  if (playing) {
    return (
      <div className="page">
        <TopBar title={`拼读小火车 · ${group.name}`} onBack={() => setPlaying(false)} />
        <TrainBlendGame items={group.items} onExit={() => setPlaying(false)} onComplete={onComplete || (() => {})} onHatch={onHatch} />
      </div>
    );
  }
  return (
    <div className="page">
      <TopBar title="拼读小火车" onBack={onBack} />
      <p className="hint">拖动声母车厢、韵母车厢和声调帽，一步一步拼出音节</p>
      <div className="tabs scroll">
        {BLEND_GROUPS.map((g) => (
          <button key={g.id} className={g.id === gid ? 'tab active' : 'tab'} onPointerDown={() => setGid(g.id)}>{g.name}</button>
        ))}
      </div>
      <div className="math-grid">
        {group.items.slice(0, 24).map((it) => (
          <button key={it.c + it.p + it.lessonId} className="math-word blend-word" onPointerDown={() => playAudio(it.charAudio)}>
            <span className="math-py">{it.p}</span>
            <span className="math-char">{it.c}</span>
          </button>
        ))}
      </div>
      <div className="cta-wrap">
        <button className="cta orange" onPointerDown={() => setPlaying(true)}>▶ 开动小火车</button>
      </div>
      <p className="hint small">点字听读音。开始后按顺序拖：声母车厢 → 韵母车厢 → 声调帽，每一步都会读出声音</p>
    </div>
  );
}

/* ---------------- Math reading cards ---------------- */
function ReadingCards() {
  const [hint, setHint] = useState(null);
  return (
    <div className="reading-list">
      <p className="hint">点红色词看提示，点「读题目」听整句</p>
      {MATH_CARDS.map((c, ci) => (
        <article className="reading-card" key={c.id}>
          <div className="reading-head">
            <span className="reading-idx">第 {ci + 1} 题</span>
            <button className="read-btn" onPointerDown={() => playAudio(c.audio)}>🔊 读题目</button>
          </div>
          <div className="reading-sentence">
            {c.tokens.map((tk, i) => {
              if (!tk.mark) {
                return (
                  <span key={i} className="r-token">
                    <span className="r-py">{tk.p}</span>
                    <span className="r-char">{tk.t}</span>
                  </span>
                );
              }
              const active = hint && hint.card === c.id;
              return (
                <button
                  key={i}
                  className={`r-token keyword ${active && hint.w === tk.mark.w ? 'active' : ''}`}
                  onPointerDown={() => {
                    const k = c.keys.find((x) => x.w === tk.mark.w);
                    playAudio(k?.audio);
                    setHint({ card: c.id, w: tk.mark.w, hint: tk.mark.hint });
                  }}
                >
                  <span className="r-py">{tk.p}</span>
                  <span className="r-char">{tk.t}</span>
                </button>
              );
            })}
          </div>
          {hint && hint.card === c.id && (
            <div className="hint-bubble">💡 关键词「{hint.w}」：{hint.hint}</div>
          )}
        </article>
      ))}
    </div>
  );
}

/* ---------------- Pinyin alphabet page ---------------- */
function PinyinPage({ initialGroup, onBack }) {
  const [gid, setGid] = useState(initialGroup || 'shengmu');
  const [active, setActive] = useState(null);
  const [playing, setPlaying] = useState(false);
  const group = PINYIN_GROUPS.find((g) => g.id === gid) || PINYIN_GROUPS[0];
  const items = group.items.map((it) => ({ c: it.label, p: it.label, audio: it.audio }));

  if (playing) {
    return (
      <div className="page">
        <TopBar title={`听音找字母 · ${group.name}`} onBack={() => setPlaying(false)} />
        <FindGame
          mode="listen"
          targets={items}
          pool={items.length >= 4 ? items : PINYIN_GROUPS.flatMap((g) => g.items.map((it) => ({ c: it.label, p: it.label, audio: it.audio })))}
          accent="sky"
          prompt="听一听，点出这个字母"
          onExit={() => setPlaying(false)}
          onComplete={() => {}}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <TopBar title="拼音字母表" onBack={onBack} />
      <p className="hint">点一下字母听读音，再跟着大声读一读</p>
      <div className="tabs scroll">
        {PINYIN_GROUPS.map((g) => (
          <button key={g.id} className={g.id === gid ? 'tab active' : 'tab'} onPointerDown={() => { setGid(g.id); setActive(null); }}>{g.name}</button>
        ))}
      </div>
      <div className="pinyin-grid">
        {group.items.map((it) => (
          <button
            key={it.label}
            className={`letter-card ${active === it.label ? 'active' : ''}`}
            onPointerDown={() => { setActive(it.label); playAudio(it.audio); }}
          >
            <span className="letter-text">{it.label}</span>
          </button>
        ))}
      </div>
      {group.id === 'shengmu' && <p className="hint small">声母按小学呼读音：b 玻、p 坡、m 摸、f 佛、d 得、t 特…</p>}
      {group.id === 'sidiao' && <p className="hint small">四声：mā 妈（一声）、má 麻（二声）、mǎ 马（三声）、mà 骂（四声）</p>}
      {group.id === 'danyunmu' && <p className="hint small">a o e i u ü 是单韵母，其中 ü 读“迂”</p>}
      <div className="cta-wrap">
        <button className="cta blue" onPointerDown={() => setPlaying(true)}>▶ 听音找字母</button>
      </div>
    </div>
  );
}

/* ---------------- Math page ---------------- */
function MathPage({ progress, onBack, onSaveMath }) {
  const [modeTab, setModeTab] = useState('words');
  const [groupId, setGroupId] = useState(MATH_GROUPS[0].id);
  const [playing, setPlaying] = useState(false);
  const group = MATH_GROUPS.find((g) => g.id === groupId);
  const best = progress.math[groupId];

  if (playing) {
    return (
      <div className="page">
        <TopBar title={`听音找词 · ${group.name}`} onBack={() => setPlaying(false)} />
        <FindGame
          mode="word"
          targets={group.items}
          pool={group.items.length >= 4 ? group.items : MATH_GROUPS.flatMap((g) => g.items)}
          accent="amber"
          prompt="听一听，点出这个词"
          onExit={() => setPlaying(false)}
          onComplete={(s) => onSaveMath(groupId, s)}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <TopBar title="数学读题字" onBack={onBack} right={best ? <Stars n={best.stars} size="sm" /> : null} />
      <div className="tabs">
        <button className={modeTab === 'words' ? 'tab active' : 'tab'} onPointerDown={() => setModeTab('words')}>读题词</button>
        <button className={modeTab === 'cards' ? 'tab active' : 'tab'} onPointerDown={() => setModeTab('cards')}>读题卡</button>
      </div>
      {modeTab === 'cards' ? (
        <ReadingCards />
      ) : (
        <>
          <p className="hint">读题先认字：点词听读音，看拼音读一读</p>
          <div className="tabs scroll">
            {MATH_GROUPS.map((g) => (
              <button key={g.id} className={g.id === groupId ? 'tab active' : 'tab'} onPointerDown={() => setGroupId(g.id)}>{g.name}</button>
            ))}
          </div>
          <div className="math-grid">
            {group.items.map((it) => (
              <button key={it.c} className="math-word" onPointerDown={() => playAudio(it.audio)}>
                <span className="math-py">{it.p}</span>
                <span className="math-char">{it.c}</span>
              </button>
            ))}
          </div>
          <div className="cta-wrap">
            <button className="cta" onPointerDown={() => setPlaying(true)}>▶ 听音找词</button>
          </div>
          <p className="hint small">对照人教版一年级上册数学：数一数、比一比、5 以内、6~10、11~20、立体图形、20 以内进位加法</p>
        </>
      )}
    </div>
  );
}

/* ---------------- Collection page ---------------- */
function CollectionPage({ collection, onBack }) {
  const owned = new Set(collection || []);
  return (
    <div className="page">
      <TopBar title="伙伴图鉴" onBack={onBack} />
      <p className="hint">每闯完一关，蛋里就会孵出一位新伙伴 · 已收集 {owned.size}/{ANIMALS.length}</p>
      <div className="collection-grid">
        {ANIMALS.map(([emoji, name]) => {
          const has = owned.has(emoji);
          return (
            <div key={emoji} className={`col-card ${has ? 'owned' : 'locked'}`}>
              <span className="col-emoji">{has ? emoji : '🥚'}</span>
              <span className="col-name">{has ? name : '？？？'}</span>
            </div>
          );
        })}
      </div>
      <p className="hint small">继续闯关，把剩下的伙伴都孵出来吧！</p>
    </div>
  );
}

/* ---------------- Challenge page (unit / random mixed review) ---------------- */
function ChallengePage({ title, items, accent = 'pink', best, onBack, onComplete, onHatch }) {
  return (
    <div className="page">
      <TopBar title={title} onBack={onBack} right={best ? <Stars n={best} size="sm" /> : null} />
      <FindGame
        mode="mixed"
        targets={items}
        pool={items}
        accent={accent}
        prompt="听一听，找出正确的字"
        onExit={onBack}
        onComplete={onComplete}
        onHatch={onHatch}
      />
    </div>
  );
}

/* ---------------- Parent page ---------------- */
function ParentPage({ progress, setProgress, onBack, onReset }) {
  const stats = useMemo(() => {
    const res = { v1: 0, v2: 0, stars: 0, chars: new Set() };
    for (const v of VOLUMES) {
      const playable = v.flat.filter((l) => l.chars.length > 0);
      for (const l of playable) {
        const d = progress.done[l.id];
        if (d) {
          res[v.id]++;
          res.stars += d.stars || 0;
          l.chars.forEach((c) => res.chars.add(c.c));
        }
      }
    }
    return res;
  }, [progress]);

  const totalPlayable = (v) => v.flat.filter((l) => l.chars.length > 0).length;

  const toggleAll = () => setProgress((p) => ({ ...p, settings: { ...p.settings, allUnlocked: !p.settings.allUnlocked } }));
  const toggleSound = () => {
    setProgress((p) => {
      const next = !p.settings.sound;
      soundEnabled = next;
      return { ...p, settings: { ...p.settings, sound: next } };
    });
  };

  return (
    <div className="page parent">
      <TopBar title="家长中心" onBack={onBack} />
      <div className="stat-grid">
        <div className="stat"><b>{stats.v1}/{totalPlayable(VOLUMES[0])}</b><span>上册已学课</span></div>
        <div className="stat"><b>{stats.v2}/{totalPlayable(VOLUMES[1])}</b><span>下册已学课</span></div>
        <div className="stat"><b>{stats.chars.size}</b><span>已认字</span></div>
        <div className="stat"><b>{stats.stars}</b><span>累计星星</span></div>
        <div className="stat"><b>{(progress.collection || []).length}/{ANIMALS.length}</b><span>伙伴图鉴</span></div>
      </div>

      <section className="panel">
        <h3>设置</h3>
        <label className="switch-row">
          <span>全部解锁（不按顺序也能玩）</span>
          <input type="checkbox" checked={!!progress.settings.allUnlocked} onChange={toggleAll} />
        </label>
        <label className="switch-row">
          <span>音效</span>
          <input type="checkbox" checked={progress.settings.sound !== false} onChange={toggleSound} />
        </label>
        <button className="btn danger" onClick={() => { if (window.confirm('确定清空所有学习进度吗？')) onReset(); }}>清空学习进度</button>
      </section>

      <section className="panel">
        <h3>怎么用</h3>
        <p>1. 在 iPad 上用 Safari 打开网址，点「分享」→「添加到主屏幕」，就能全屏、离线玩。</p>
        <p>2. 家长可在「设置 → 辅助功能 → 引导式访问」里打开，孩子就不会点到别的 App。</p>
        <p>3. 每天 1–2 课，学完一课自动解锁下一课。拼音课有「拼一拼」：先选声母、再选韵母、最后选声调，边拼边听，不要直接读整个音节。</p>
        <p>4. 新学按单元逐课走；复习用「单元挑战」和「随机大乱斗」，随机混合听音找字、看字选拼音。</p>
        <p>5. 每闯完一关孵出一位伙伴，可在首页「伙伴图鉴」查看。</p>
      </section>
      <section className="panel">
        <h3>教材依据</h3>
        <p>语文：统编版一年级上册、下册（2024 修订版）课后识字表、写字表，按单元逐课编排。下册共 8 个单元、36 课。</p>
        <p>数学读题字：对应人教版一年级上册数学的指令、数量、比较、加减、方位、图形、量词。</p>
      </section>
      <p className="foot-note">进度仅保存在本机浏览器，不上传、无账号。</p>
    </div>
  );
}

/* ---------------- App ---------------- */
export default function App() {
  const [progress, setProgress] = useState(loadProgress);
  const [view, setView] = useState({ name: 'home' });
  const progressRef = useRef(progress);

  useEffect(() => { soundEnabled = progress.settings.sound !== false; }, [progress.settings.sound]);
  useEffect(() => { progressRef.current = progress; saveProgress(progress); }, [progress]);

  const awardAnimal = useCallback(() => {
    const owned = progressRef.current.collection || [];
    const unowned = ANIMALS.map((a) => a[0]).filter((e) => !owned.includes(e));
    const pick = unowned.length
      ? unowned[Math.floor(Math.random() * unowned.length)]
      : ANIMALS[Math.floor(Math.random() * ANIMALS.length)][0];
    if (!owned.includes(pick)) {
      progressRef.current = { ...progressRef.current, collection: [...owned, pick] };
      setProgress((prev) => (prev.collection.includes(pick) ? prev : { ...prev, collection: [...prev.collection, pick] }));
    }
    return pick;
  }, []);

  const completeLesson = useCallback((lessonId, s) => {
    setProgress((prev) => {
      const old = prev.done[lessonId];
      return {
        ...prev,
        done: {
          ...prev.done,
          [lessonId]: {
            stars: Math.max(old?.stars || 0, s.stars),
            best: Math.max(old?.best || 0, s.firstTry || 0),
            total: s.total,
            date: Date.now(),
          },
        },
      };
    });
  }, []);

  const saveMath = useCallback((groupId, s) => {
    setProgress((prev) => {
      const old = prev.math[groupId];
      return { ...prev, math: { ...prev.math, [groupId]: { stars: Math.max(old?.stars || 0, s.stars), date: Date.now() } } };
    });
  }, []);

  const reset = () => setProgress({ ...EMPTY, settings: { ...progress.settings } });

  let content;
  if (view.name === 'home') {
    content = (
      <Home
        progress={progress}
        onOpenLesson={(lesson) => setView({ name: 'lesson', lessonId: lesson.id })}
        onOpenMath={() => setView({ name: 'math' })}
        onOpenPinyin={() => setView({ name: 'pinyin', groupId: 'shengmu' })}
        onOpenBlend={() => setView({ name: 'blend', groupId: null })}
        onOpenCollection={() => setView({ name: 'collection' })}
        onOpenChallenge={(cfg) => {
          if (cfg.kind === 'unit') {
            const vol = VOL_BY_ID[cfg.volId];
            const unit = vol.units.find((u) => u.unit === cfg.unit);
            const items = dedupeChars(unit.lessons.flatMap((l) => l.chars));
            setView({ name: 'challenge', kind: 'unit', key: `${cfg.volId}-u${cfg.unit}`, title: `${unit.name} · 单元挑战`, items, accent: 'pink' });
          } else {
            const doneIds = new Set(Object.keys(progress.done));
            let pool = [];
            for (const v of VOLUMES) for (const l of v.flat) if (doneIds.has(l.id)) pool.push(...l.chars);
            if (pool.length < 4) pool = VOLUMES[0].pool;
            setView({ name: 'challenge', kind: 'random', key: 'random', title: '随机大乱斗', items: dedupeChars(pool), accent: 'sky' });
          }
        }}
        onOpenParent={() => setView({ name: 'parent' })}
      />
    );
  } else if (view.name === 'lesson') {
    const vol = VOLUMES.find((v) => v.flat.some((l) => l.id === view.lessonId));
    const flat = vol.flat;
    const idx = flat.findIndex((l) => l.id === view.lessonId);
    const lesson = flat[idx];
    if (lesson.chars.length === 0) {
      content = <PinyinPage initialGroup="danyunmu" onBack={() => setView({ name: 'home' })} />;
    } else {
      const nextLesson = flat.slice(idx + 1).find((l) => l.chars.length > 0) || null;
      content = (
        <LessonPage
          key={lesson.id}
          lesson={lesson}
          vol={vol}
          nextLesson={nextLesson}
          progress={progress}
          onBack={() => setView({ name: 'home' })}
          onOpenLesson={(l) => setView({ name: 'lesson', lessonId: l.id })}
          onComplete={completeLesson}
          onHatch={awardAnimal}
        />
      );
    }
  } else if (view.name === 'math') {
    content = <MathPage progress={progress} onBack={() => setView({ name: 'home' })} onSaveMath={saveMath} />;
  } else if (view.name === 'pinyin') {
    content = <PinyinPage initialGroup={view.groupId} onBack={() => setView({ name: 'home' })} />;
  } else if (view.name === 'blend') {
    content = <BlendPage initialGroup={view.groupId} onBack={() => setView({ name: 'home' })} onHatch={awardAnimal} />;
  } else if (view.name === 'collection') {
    content = <CollectionPage collection={progress.collection} onBack={() => setView({ name: 'home' })} />;
  } else if (view.name === 'challenge') {
    const best = view.kind === 'unit' ? progress.unitChallenge[view.key] : progress.randomBest;
    content = (
      <ChallengePage
        title={view.title}
        items={view.items}
        accent={view.accent}
        best={best}
        onBack={() => setView({ name: 'home' })}
        onHatch={awardAnimal}
        onComplete={(s) => {
          setProgress((prev) => {
            if (view.kind === 'unit') {
              return { ...prev, unitChallenge: { ...prev.unitChallenge, [view.key]: Math.max(prev.unitChallenge[view.key] || 0, s.stars) } };
            }
            return { ...prev, randomBest: Math.max(prev.randomBest || 0, s.stars) };
          });
        }}
      />
    );
  } else if (view.name === 'parent') {
    content = <ParentPage progress={progress} setProgress={setProgress} onBack={() => setView({ name: 'home' })} onReset={reset} />;
  }

  return (
    <div className="app" onPointerDownCapture={() => { unlockAudio(); if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } }}>
      {content}
    </div>
  );
}
