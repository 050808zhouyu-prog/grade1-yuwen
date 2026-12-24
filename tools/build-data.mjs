import fs from 'node:fs';
import { pinyin } from 'pinyin-pro';

const raw = JSON.parse(fs.readFileSync('data/curriculum_raw.json', 'utf8'));

// Reading overrides where the textbook reading differs from pinyin-pro default
const OVERRIDES = {
  'v1-阅读1': { '了': { pinyin: 'le', say: '了，好了的了' } },
  'v1-阅读9': { '着': { pinyin: 'zháo', say: '着，着急的着' } },
  'v1-阅读10': { '数': { pinyin: 'shǔ', say: '数，数一数的数' }, '长': { pinyin: 'zhǎng', say: '长，长大的长' } },
  'v2-阅读4': { '得': { pinyin: 'de', say: '得，跑得快的得' } },
  'v2-阅读5': { '种': { pinyin: 'zhòng', say: '种，种树的种' } },
  'v2-阅读8': { '觉': { pinyin: 'jiào', say: '觉，睡觉的觉' } },
  'v2-识字6': { '朝': { pinyin: 'zhāo', say: '朝，朝霞的朝' } },
  'v2-阅读9': { '了': { pinyin: 'le', say: '了，好了的了' } },
  'v2-阅读14': { '仔': { pinyin: 'zǐ', say: '仔，仔细的仔' } },
  'v2-阅读16': { '兴': { pinyin: 'xìng', say: '兴，高兴的兴' } },
  'v2-阅读17': { '结': { pinyin: 'jiē', say: '结，结果的结' } },
  'v2-阅读18': { '干': { pinyin: 'gàn', say: '干，树干的干' } },
};

const audioItems = []; // {key, text, file}
const audioIndex = new Map();
function registerAudio(key, text) {
  if (audioIndex.has(key)) return audioIndex.get(key);
  const idx = audioItems.length;
  const file = `a${String(idx).padStart(4, '0')}.m4a`;
  audioItems.push({ key, text, file });
  audioIndex.set(key, file);
  return file;
}

function charPinyin(ch) {
  return pinyin(ch, { toneType: 'symbol', type: 'string' });
}

const volumes = raw.volumes.map(v => ({
  ...v,
  units: v.units.map(u => ({
    ...u,
    lessons: u.lessons.map(l => {
      const shortId = `${v.id}-${l.key}`;
      const readSet = new Set(l.read);
      const writeSet = new Set(l.write);
      const ordered = [...l.read, ...l.write.filter(c => !readSet.has(c))];
      const chars = ordered.map(ch => {
        const ov = OVERRIDES[shortId]?.[ch];
        const p = ov?.pinyin ?? charPinyin(ch);
        const say = ov?.say ?? `${ch}，${ch}`;
        const audio = registerAudio(`${ch}|${p}`, say);
        return { c: ch, p, write: writeSet.has(ch), read: readSet.has(ch), audio };
      });
      return { id: l.id, key: l.key, title: l.title, chars };
    })
  }))
}));

// ---- Math reading vocabulary (人教版一年级上册 + 通用读题词) ----
const mathGroups = [
  { id: 'cmd', name: '题目指令', words: ['数一数','比一比','圈一圈','画一画','填一填','连一连','写一写','算一算','涂一涂','找一找','分一分','排一排','照样子','按顺序'] },
  { id: 'qty', name: '数量和提问', words: ['几个','第几','一共','还剩','原来','还有','多少','一半','全部','同样多'] },
  { id: 'cmp', name: '比较大小', words: ['大','小','多','少','高','矮','长','短','最多','最少','更大','更小','一样'] },
  { id: 'calc', name: '加法和减法', words: ['加','减','加法','减法','和','差','得数','算式','又来了','拿走了','飞走了','合起来','分成'] },
  { id: 'pos', name: '方位和顺序', words: ['上','下','左','右','前','后','里','外','中间','旁边','相邻','前面','后面','上面','下面','从左往右','从右往左','从前往后'] },
  { id: 'shape', name: '图形', words: ['图形','圆形','正方形','三角形','长方体','正方体','圆柱','球'] },
  { id: 'count', name: '量词', words: ['个','只','条','张','本','支','朵','棵','块','片','瓶','头','匹','辆'] },
];
const MATH_PINYIN = { '数一数': 'shǔ yi shǔ', '差': 'chā' };
const mathVocab = mathGroups.map(g => ({
  ...g,
  words: g.words.map(w => {
    const p = MATH_PINYIN[w] ?? pinyin(w, { toneType: 'symbol', type: 'string' });
    const key = `math|${w}`;
    const audio = registerAudio(key, w);
    return { w, p, audio };
  })
}));


// ---- Pinyin alphabet (声母/韵母/整体认读/四声) ----
const PY_GROUPS = [
  { id: 'shengmu', name: '声母 (23)', items: [
    ['b','玻'],['p','坡'],['m','摸'],['f','佛'],['d','得'],['t','特'],['n','讷'],['l','勒'],
    ['g','哥'],['k','科'],['h','喝'],['j','基'],['q','欺'],['x','希'],['zh','知'],['ch','吃'],
    ['sh','诗'],['r','日'],['z','资'],['c','次'],['s','思'],['y','衣'],['w','乌']] },
  { id: 'danyunmu', name: '单韵母 (6)', items: [
    ['a','啊'],['o','喔'],['e','鹅'],['i','衣'],['u','乌'],['ü','迂']] },
  { id: 'fuyunmu', name: '复韵母 (9)', items: [
    ['ai','哀'],['ei','诶'],['ui','威'],['ao','熬'],['ou','欧'],['iu','优'],['ie','耶'],['üe','约'],['er','儿']] },
  { id: 'biyunmu', name: '鼻韵母 (9)', items: [
    ['an','安'],['en','恩'],['in','音'],['un','温'],['ün','晕'],['ang','昂'],['eng','鞥'],['ing','英'],['ong','嗡']] },
  { id: 'zhengti', name: '整体认读 (16)', items: [
    ['zhi','知'],['chi','吃'],['shi','诗'],['ri','日'],['zi','资'],['ci','次'],['si','思'],['yi','衣'],
    ['wu','乌'],['yu','鱼'],['ye','椰'],['yue','约'],['yuan','圆'],['yin','音'],['yun','晕'],['ying','鹰']] },
  { id: 'sidiao', name: '四声', items: [['mā','妈'],['má','麻'],['mǎ','马'],['mà','骂']] },
];
const pinyinGroups = PY_GROUPS.map(g => ({
  id: g.id,
  name: g.name,
  items: g.items.map(([label, text]) => {
    const audio = registerAudio(`py|${label}`, text);
    return { label, audio };
  }),
}));

// ---- Math reading cards (sentence + pinyin + keyword hints) ----
const MATH_CARDS = [
  { id: 'c1', s: '数一数，图中有几个苹果？', keys: [['数一数','题目指令：一个一个数清楚'],['几个','问数量，数一数有多少']] },
  { id: 'c2', s: '比一比，谁最高？谁最矮？', keys: [['比一比','比较大小、高矮、多少'],['最高','高矮比较，找最高的'],['最矮','高矮比较，找最矮的']] },
  { id: 'c3', s: '从左往右数，圈出第三个。', keys: [['从左往右','看清方向：从左边开始往右数'],['第三个','数到第 3 个，不是一共 3 个'],['圈','题目指令：画一个圈']] },
  { id: 'c4', s: '一共有五只小鸟，飞走了两只，还剩几只？', keys: [['一共','合起来，用加法'],['飞走了','走掉了，用减法'],['还剩','剩下的，用减法']] },
  { id: 'c5', s: '原来有四个气球，又来了三个，现在有多少个？', keys: [['原来','一开始有多少'],['又来了','变多了，用加法'],['现在','现在还有多少']] },
  { id: 'c6', s: '把下面的数按从小到大的顺序排列。', keys: [['从小到大','先写最小的数，再写大的数'],['顺序','按先后次序排好'],['排列','排一排']] },
  { id: 'c7', s: '在多的后面画勾，在少的后面画圈。', keys: [['多','数量多的一行'],['少','数量少的一行'],['后面','方位词']] },
  { id: 'c8', s: '下面哪些是长方体？哪些是球？', keys: [['哪些','问有哪些东西'],['长方体','立体图形：长长方方的'],['球','立体图形：圆圆的，能滚动']] },
  { id: 'c9', s: '十五里面有几个十和几个一？', keys: [['里面','这个数里藏着几个十、几个一'],['几个','问数量']] },
  { id: 'c10', s: '看图列式，再算一算。', keys: [['列式','写出加法或减法算式'],['算一算','算出得数']] },
  { id: 'c11', s: '把得数相同的算式连一连。', keys: [['得数','算式算出来的结果'],['相同','一样'],['算式','加法或减法式子'],['连一连','用线把两个东西连起来']] },
  { id: 'c12', s: '照样子填一填，再读一读。', keys: [['照样子','照着给出的例子做'],['填一填','把空填上']] },
];
const SENTENCE_FIX = { '数一数': ['shǔ','yi','shǔ'] };
const mathCards = MATH_CARDS.map(card => {
  let toks = pinyin(card.s, { type: 'all', toneType: 'symbol' }).map(t => ({ t: t.origin, p: t.pinyin || '' }));
  if (SENTENCE_FIX['数一数'] && card.s.startsWith('数一数')) {
    SENTENCE_FIX['数一数'].forEach((py, i) => { if (toks[i]) toks[i].p = py; });
  }
  const marks = new Array(toks.length).fill(null);
  let offset = 0;
  const starts = [];
  for (const tk of toks) { starts.push(offset); offset += tk.t.length; }
  for (const [w, hint] of card.keys) {
    let from = 0, pos;
    while ((pos = card.s.indexOf(w, from)) !== -1) {
      for (let i = 0; i < toks.length; i++) {
        const a = starts[i], b = a + toks[i].t.length;
        if (b > pos && a < pos + w.length && !marks[i]) marks[i] = { w, hint, group: w };
      }
      from = pos + w.length;
    }
  }
  const keys = card.keys.map(([w, hint]) => {
    const key = `math|${w}`;
    const audio = audioIndex.get(key) || registerAudio(key, w);
    return { w, hint, audio };
  });
  const audio = registerAudio(`mathcard|${card.id}`, card.s);
  return { id: card.id, sentence: card.s, tokens: toks.map((tk, i) => ({ ...tk, mark: marks[i] ? { w: marks[i].w, hint: marks[i].hint } : null })), keys, audio };
});


// ---- Blend data (拼读: 声母 + 韵母 [+ 介母] + 声调) ----
const PY_AUDIO = {};
for (const g of pinyinGroups) for (const it of g.items) PY_AUDIO[it.label] = it.audio;
const INITIALS = new Set(PY_GROUPS.find(g => g.id === 'shengmu').items.map(([l]) => l));
const FINAL_POOL = [...PY_GROUPS.find(g => g.id === 'danyunmu').items,
  ...PY_GROUPS.find(g => g.id === 'fuyunmu').items,
  ...PY_GROUPS.find(g => g.id === 'biyunmu').items].map(([l]) => l);
const FINALS_SET = new Set(FINAL_POOL);
const WHOLE = new Set(['zhi','chi','shi','ri','zi','ci','si','yi','wu','yu','ye','yue','yuan','yin','yun','ying']);
const TONE_MAP = {
  'a': ['ā','á','ǎ','à'], 'o': ['ō','ó','ǒ','ò'], 'e': ['ē','é','ě','è'],
  'i': ['ī','í','ǐ','ì'], 'u': ['ū','ú','ǔ','ù'], 'ü': ['ǖ','ǘ','ǚ','ǜ'],
};
function applyTone(base, tone) {
  let idx = -1;
  if (base.includes('a')) idx = base.indexOf('a');
  else if (base.includes('o')) idx = base.indexOf('o');
  else if (base.includes('e')) idx = base.indexOf('e');
  else if (base.endsWith('iu')) idx = base.length - 1;
  else if (base.endsWith('ui')) idx = base.length - 1;
  else { for (let i = 0; i < base.length; i++) if ('iuü'.includes(base[i])) { idx = i; break; } }
  if (idx < 0) return base;
  const ch = base[idx];
  return base.slice(0, idx) + TONE_MAP[ch][tone - 1] + base.slice(idx + 1);
}
const TONE_CHARS = {
  'ā':['a',1],'á':['a',2],'ǎ':['a',3],'à':['a',4],
  'ē':['e',1],'é':['e',2],'ě':['e',3],'è':['e',4],
  'ī':['i',1],'í':['i',2],'ǐ':['i',3],'ì':['i',4],
  'ō':['o',1],'ó':['o',2],'ǒ':['o',3],'ò':['o',4],
  'ū':['u',1],'ú':['u',2],'ǔ':['u',3],'ù':['u',4],
  'ǖ':['ü',1],'ǘ':['ü',2],'ǚ':['ü',3],'ǜ':['ü',4],
};
const INITIALS_SORTED = [...INITIALS].sort((a, b) => b.length - a.length);
function analyzePinyin(p) {
  let plain = '', tone = 0;
  for (const ch of p) {
    const t = TONE_CHARS[ch];
    if (t) { plain += t[0]; tone = t[1]; } else plain += ch;
  }
  return { plain, tone };
}
function decompose(c, lessonPinyin) {
  const p = lessonPinyin;
  const { plain, tone } = analyzePinyin(p);
  if (!plain || !tone || WHOLE.has(plain)) return null;
  let initial = '';
  for (const ini of INITIALS_SORTED) {
    if (plain.startsWith(ini)) { initial = ini; break; }
  }
  if (!initial || !INITIALS.has(initial)) return null;
  let fin = plain.slice(initial.length);
  if (!fin) return null;
  if (['j','q','x'].includes(initial) && fin.startsWith('u')) fin = 'ü' + fin.slice(1);
  let medial = '';
  if (!FINALS_SET.has(fin)) {
    const first = fin[0];
    const rest = fin.slice(1);
    if ('iuü'.includes(first) && FINALS_SET.has(rest)) { medial = first; fin = rest; }
    else return null;
  }
  if (!PY_AUDIO[initial] || !PY_AUDIO[fin] || (medial && !PY_AUDIO[medial])) return null;
  return {
    initial, medial, final: fin, tone,
    initialAudio: PY_AUDIO[initial],
    medialAudio: medial ? PY_AUDIO[medial] : null,
    finalAudio: PY_AUDIO[fin],
    tones: [1,2,3,4].map(t => applyTone(fin, t)),
    full: p,
    plain,
  };
}
const blendByLesson = {};
const allBlendItems = [];
for (const v of volumes) for (const u of v.units) for (const l of u.lessons) {
  const items = [];
  for (const ch of l.chars) {
    const d = decompose(ch.c, ch.p);
    if (!d) continue;
    const item = { c: ch.c, p: ch.p, ...d, charAudio: ch.audio, lessonId: l.id, lessonKey: l.key, unit: u.unit };
    items.push(item); allBlendItems.push(item);
  }
  if (items.length) blendByLesson[l.id] = items;
}
// Groups: pair consecutive pinyin lessons in volume 1
const v1 = volumes.find(v => v.id === 'v1');
const pinyinLessons = v1.units.flatMap(u => u.lessons).filter(l => l.key.startsWith('拼音'));
const blendGroups = [];
for (let i = 0; i < pinyinLessons.length; i += 2) {
  const pair = pinyinLessons.slice(i, i + 2);
  const items = pair.flatMap(l => blendByLesson[l.id] || []);
  if (!items.length) continue;
  blendGroups.push({ id: 'bg' + (blendGroups.length + 1), name: pair.map(l => l.title).join(' · '), items });
}
blendGroups.push({ id: 'bg-all', name: '混合拼读', items: allBlendItems });


// ---- Puzzle scenes (图片拼图 + 字形拼图) ----
const SCENE_META = {
  'v1-识字1': { palette: 'sky', emojis: ['🧑','🌏','☁️'] },
  'v1-识字2': { palette: 'sunset', emojis: ['🪙','🌳','💧','🔥'] },
  'v1-识字3': { palette: 'pink', emojis: ['👀','👂','🤚','🦶'] },
  'v1-识字4': { palette: 'sky', emojis: ['☀️','🌙','⛰️','🌊'] },
  'v1-园地一': { palette: 'green', emojis: ['🔢','🌈','🍃'] },
  'v1-拼音3': { palette: 'pink', emojis: ['👨','👩','👶'] },
  'v1-拼音4': { palette: 'green', emojis: ['🚗','🛣️','🌳'] },
  'v1-拼音5': { palette: 'pink', emojis: ['🎨','🌸','🧑'] },
  'v1-拼音6': { palette: 'autumn', emojis: ['♟️','🧱','🧩'] },
  'v1-拼音7': { palette: 'sky', emojis: ['📖','✏️','📝'] },
  'v1-拼音8': { palette: 'green', emojis: ['📚','🪑','🗒️'] },
  'v1-拼音9': { palette: 'sky', emojis: ['🐟','🦆','🐦'] },
  'v1-拼音10': { palette: 'green', emojis: ['🥬','🍉','🍎'] },
  'v1-拼音11': { palette: 'sky', emojis: ['🌉','🌊','🌿'] },
  'v1-拼音12': { palette: 'night', emojis: ['❄️','🌙','⭐'] },
  'v1-拼音13': { palette: 'sky', emojis: ['☁️','🌾','🐑'] },
  'v1-拼音14': { palette: 'winter', emojis: ['🧊','🚲','❄️'] },
  'v1-园地二': { palette: 'sky', emojis: ['🏫','📚','👦'] },
  'v1-园地三': { palette: 'sky', emojis: ['📅','📖','✏️','🔢'] },
  'v1-园地四': { palette: 'night', emojis: ['🌙','☀️','📅'] },
  'v1-园地五': { palette: 'pink', emojis: ['👦','👧','🚪'] },
  'v1-园地六': { palette: 'sky', emojis: ['👩‍🏫','🏫','🏥'] },
  'v1-园地七': { palette: 'pink', emojis: ['👴','👵','👧'] },
  'v1-园地八': { palette: 'green', emojis: ['🐮','🐑','🐾'] },
  'v1-阅读1': { palette: 'autumn', emojis: ['🍂','🌾','🦆'] },
  'v1-阅读2': { palette: 'green', emojis: ['🪷','🐟','🚣'] },
  'v1-阅读3': { palette: 'winter', emojis: ['❄️','🐶','🐔'] },
  'v1-阅读4': { palette: 'green', emojis: ['🌸','🌞','🍁','⛄'] },
  'v1-识字5': { palette: 'sky', emojis: ['☁️','🌧️','🌸','🦋'] },
  'v1-识字6': { palette: 'sunset', emojis: ['☀️','🌙','🌳'] },
  'v1-识字7': { palette: 'sky', emojis: ['🎒','📚','✏️'] },
  'v1-识字8': { palette: 'sunset', emojis: ['🇨🇳','🚩','🏫'] },
  'v1-阅读5': { palette: 'night', emojis: ['🌙','⭐','🚣'] },
  'v1-阅读6': { palette: 'night', emojis: ['🧍','🌑','💡'] },
  'v1-阅读7': { palette: 'pink', emojis: ['🙌','🧠','👐'] },
  'v1-阅读8': { palette: 'green', emojis: ['🐒','🐟','🐦'] },
  'v1-阅读9': { palette: 'sky', emojis: ['🐦','🪨','💧'] },
  'v1-阅读10': { palette: 'sky', emojis: ['🌧️','💧','🌱'] },
};
const PALETTES = ['sky','green','pink','autumn','night','winter','sunset'];
const scenes = {};
let pi = 0;
for (const v of volumes) for (const u of v.units) for (const l of u.lessons) {
  const key = `${v.id}-${l.key}`;
  const meta = SCENE_META[key] || { palette: PALETTES[pi % PALETTES.length], emojis: ['📚', '✨'] };
  pi++;
  scenes[l.id] = {
    lessonId: l.id,
    title: l.title,
    palette: meta.palette,
    emojis: meta.emojis,
    words: l.chars.slice(0, 6).map(c => ({ c: c.c, p: c.p, audio: c.audio })),
    writeChars: l.chars.filter(c => c.write).map(c => ({ c: c.c, p: c.p, audio: c.audio })),
  };
}

fs.writeFileSync('data/curriculum_raw.json', fs.readFileSync('data/curriculum_raw.json')); // keep
fs.writeFileSync('data/curriculum.json', JSON.stringify({ volumes }, null, 1));
fs.writeFileSync('data/mathvocab.json', JSON.stringify({ groups: mathVocab }, null, 1));
fs.writeFileSync('data/audio-manifest.json', JSON.stringify(audioItems, null, 1));
fs.writeFileSync('data/pinyin.json', JSON.stringify({ groups: pinyinGroups }, null, 1));
fs.writeFileSync('data/mathcards.json', JSON.stringify({ cards: mathCards }, null, 1));
fs.writeFileSync('data/blend.json', JSON.stringify({ groups: blendGroups, byLesson: blendByLesson }, null, 1));
fs.writeFileSync('data/scenes.json', JSON.stringify({ scenes }, null, 1));
console.log('scenes', Object.keys(scenes).length);
console.log('blend items', allBlendItems.length, 'groups', blendGroups.map(g=>g.name+':'+g.items.length).join(' | '));
console.log('pinyin letters', pinyinGroups.reduce((n,g)=>n+g.items.length,0), 'math cards', mathCards.length);
console.log('volumes', volumes.map(v => [v.name, v.units.length, v.units.reduce((n,u)=>u.lessons.length+n,0)]));
console.log('audio items', audioItems.length);
console.log('math words', mathGroups.reduce((n,g)=>n+g.words.length,0));
