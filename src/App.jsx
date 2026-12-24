import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import curriculum from '../data/curriculum.json';
import mathData from '../data/mathvocab.json';
import pinyinData from '../data/pinyin.json';
import mathCardsData from '../data/mathcards.json';
import HanziWriter from 'hanzi-writer';

/* ---------------- utils ---------------- */
const PKEY = 'grade1-yuwen-progress-v1';
const EMPTY = { done: {}, math: {}, settings: { allUnlocked: false, sound: true } };

function loadProgress() {
  try {
    const raw = localStorage.getItem(PKEY);
    if (!raw) return { ...EMPTY };
    const p = JSON.parse(raw);
    return { ...EMPTY, ...p, settings: { ...EMPTY.settings, ...(p.settings || {}) } };
  } catch {
    return { ...EMPTY };
  }
}
function saveProgress(p) {
  try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch {}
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
function Home({ progress, onOpenLesson, onOpenMath, onOpenPinyin, onOpenParent }) {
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

      <div className="units">
        {vol.units.map((u, ui) => (
          <section key={u.unit} className="unit-card">
            <div className="unit-head">
              <span className="unit-icon">{unitIcons[ui] || '📘'}</span>
              <span className="unit-name">{u.name}</span>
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
function LessonPage({ lesson, vol, nextLesson, progress, onBack, onOpenLesson, onComplete }) {
  const [tab, setTab] = useState('cards');
  const chars = lesson.chars;
  const writeChars = chars.filter((c) => c.write);
  const hasWrite = writeChars.length > 0;
  const done = progress.done[lesson.id];
  const tabs = [
    { id: 'cards', label: '字卡' },
    { id: 'listen', label: '听音找字' },
    { id: 'match', label: '看字选拼音' },
    ...(hasWrite ? [{ id: 'write', label: '描红' }] : []),
  ];

  return (
    <div className="page">
      <TopBar title={lesson.title} onBack={onBack} right={done ? <Stars n={done.stars} size="sm" /> : null} />
      <div className="sub-info">{lesson.unitName} · 认 {chars.filter(c=>c.read).length} 字 · 写 {writeChars.length} 字</div>
      <div className="tabs">
        {tabs.map((t) => (
          <button key={t.id} className={tab === t.id ? 'tab active' : 'tab'} onPointerDown={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      {tab === 'cards' && <CardsTab chars={chars} onStart={() => setTab('listen')} />}
      {tab === 'listen' && (
        <FindGame
          mode="listen"
          targets={chars}
          pool={chars.length >= 2 ? chars : vol.pool}
          accent="pink"
          prompt="听一听，点出这个字"
          onExit={() => setTab('cards')}
          nextLesson={nextLesson}
          onNext={(n) => onOpenLesson(n)}
          onComplete={(s) => onComplete(lesson.id, s)}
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
        />
      )}
      {tab === 'write' && (
        <WriteTab lesson={lesson} writeChars={writeChars} nextLesson={nextLesson} onNext={(n) => onOpenLesson(n)} onComplete={(s) => onComplete(lesson.id, s)} />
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

/* ---------------- Find game (listen / pinyin / math) ---------------- */
function buildRounds(targets, rounds = 8) {
  const base = shuffle(targets);
  const out = [];
  let i = 0;
  while (out.length < rounds) {
    out.push(base[i % base.length]);
    i++;
    if (i % base.length === 0) {
      // reshuffle after each cycle, keep first cycle order random
    }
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

function FindGame({ targets, pool, mode = 'listen', prompt, accent = 'pink', onExit, onComplete, nextLesson, onNext }) {
  const [rounds, setRounds] = useState(() => buildRounds(targets, 8));
  const [idx, setIdx] = useState(0);
  const [firstTry, setFirstTry] = useState(true);
  const [wrongKeys, setWrongKeys] = useState([]);
  const [shakeKey, setShakeKey] = useState(null);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  const [stars, setStars] = useState(0);
  const [doneIds, setDoneIds] = useState([]);
  const lockRef = useRef(false);
  const solvedRef = useRef(false);

  const target = rounds[Math.min(idx, rounds.length - 1)];
  const options = useMemo(() => {
    if (!target) return [];
    return makeOptions(target, pool, mode);
  }, [target, pool, mode]);

  const keyOf = (x) => (mode === 'pinyin' ? x.p : x.c);

  const speakTarget = useCallback(() => { if (target) playAudio(target.audio); }, [target]);

  useEffect(() => {
    if (finished || !target) return;
    if (mode === 'listen' || mode === 'word') {
      const t = setTimeout(() => playAudio(target.audio), 320);
      return () => clearTimeout(t);
    }
  }, [idx, finished, target, mode]);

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
      if (mode === 'listen' || mode === 'word') playAudio(target.audio);
      const newFirst = firstTryCorrect + (firstTry ? 1 : 0);
      setFirstTryCorrect(newFirst);
      setDoneIds((d) => [...d, keyOf(target)]);
      setTimeout(() => {
        if (idx + 1 >= rounds.length) {
          const ratio = newFirst / rounds.length;
          const s = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
          setStars(s); setFinished(true); tone('win');
          onComplete({ stars: s, total: rounds.length, firstTry: newFirst });
        } else {
          setIdx(idx + 1);
        }
      }, 720);
    } else {
      if (firstTry) setFirstTry(false);
      setShakeKey(keyOf(opt));
      setWrongKeys((w) => (w.includes(keyOf(opt)) ? w : [...w, keyOf(opt)]));
      tone('no');
      setTimeout(() => setShakeKey(null), 500);
    }
  };

  const restart = () => {
    setRounds(buildRounds(targets, 8));
    setIdx(0); setFirstTry(true); setWrongKeys([]); setFirstTryCorrect(0); setFinished(false); setDoneIds([]);
  };

  if (finished) {
    return (
      <div className={`game result ${accent}`}>
        <div className="result-emoji">🎉</div>
        <div className="result-title">闯关成功！</div>
        <Stars n={stars} size="lg" />
        <p className="result-line">一次答对 {firstTryCorrect} / {rounds.length} 题</p>
        <div className="result-actions">
          <button className="btn secondary" onPointerDown={restart}>再玩一次</button>
          {nextLesson && <button className="btn primary" onPointerDown={() => onNext(nextLesson)}>下一关 →</button>}
          <button className="btn ghost" onPointerDown={onExit}>返回本课</button>
        </div>
      </div>
    );
  }

  return (
    <div className={`game ${accent}`}>
      <div className="game-top">
        <button className="small-ghost" onPointerDown={onExit}>← 返回</button>
        <div className="dots">
          {rounds.map((_, i) => <span key={i} className={i < idx ? 'dot done' : i === idx ? 'dot now' : 'dot'} />)}
        </div>
        <span className="round-num">{idx + 1}/{rounds.length}</span>
      </div>
      <p className="prompt">{prompt}</p>
      {mode === 'pinyin' ? (
        <button className="big-char-box" onPointerDown={() => playAudio(target.audio)}>
          <span className="big-char">{target.c}</span>
          <span className="tap-tip">点一点听读音</span>
        </button>
      ) : (
        <button className="speaker-btn" onPointerDown={speakTarget}>
          <span className="speaker-emoji">🔊</span>
          <span>{mode === 'word' ? '再听一遍词语' : '再听一遍'}</span>
        </button>
      )}
      <div className="mole-grid">
        {options.map((o) => {
          const k = keyOf(o);
          const wrong = wrongKeys.includes(k);
          const justDone = doneIds.includes(k) && solvedRef.current;
          return (
            <button
              key={k}
              className={`mole ${shakeKey === k ? 'shake' : ''} ${wrong ? 'wrong' : ''} ${justDone ? 'hit' : ''}`}
              onPointerDown={() => onPick(o)}
              disabled={wrong}
            >
              <span className="mole-face">🐹</span>
              <span className={`mole-text ${mode === 'pinyin' || /^[a-zA-Züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/.test(k) ? 'py' : ''}`}>{k}</span>
            </button>
          );
        })}
      </div>
      <p className="hint small">点对的小地鼠就过关 · 点错了再听一次</p>
    </div>
  );
}

/* ---------------- Write tab (hanzi-writer) ---------------- */
function WriteTab({ lesson, writeChars, onComplete, nextLesson, onNext }) {
  const [idx, setIdx] = useState(0);
  const [written, setWritten] = useState(false);
  const [allDone, setAllDone] = useState(false);
  const [mistakes, setMistakes] = useState(0);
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
      onComplete({ stars: 3, total: writeChars.length, firstTry: writeChars.length });
    } else {
      setIdx(idx + 1);
    }
  };

  if (allDone) {
    return (
      <div className="game result pink">
        <div className="result-emoji">✍️</div>
        <div className="result-title">描红完成！</div>
        <Stars n={3} size="lg" />
        <p className="result-line">这一课会写的字都练过啦</p>
        <div className="result-actions">
          {nextLesson && <button className="btn primary" onPointerDown={() => onNext(nextLesson)}>下一关 →</button>}
        </div>
      </div>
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
        <p>3. 每天 1–2 课，学完一课自动解锁下一课；答错会留下错题，可以再玩一次。</p>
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

  useEffect(() => { soundEnabled = progress.settings.sound !== false; }, [progress.settings.sound]);
  useEffect(() => saveProgress(progress), [progress]);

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
        />
      );
    }
  } else if (view.name === 'math') {
    content = <MathPage progress={progress} onBack={() => setView({ name: 'home' })} onSaveMath={saveMath} />;
  } else if (view.name === 'pinyin') {
    content = <PinyinPage initialGroup={view.groupId} onBack={() => setView({ name: 'home' })} />;
  } else if (view.name === 'parent') {
    content = <ParentPage progress={progress} setProgress={setProgress} onBack={() => setView({ name: 'home' })} onReset={reset} />;
  }

  return (
    <div className="app" onPointerDownCapture={() => { unlockAudio(); if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } }}>
      {content}
    </div>
  );
}
