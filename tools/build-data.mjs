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

fs.writeFileSync('data/curriculum_raw.json', fs.readFileSync('data/curriculum_raw.json')); // keep
fs.writeFileSync('data/curriculum.json', JSON.stringify({ volumes }, null, 1));
fs.writeFileSync('data/mathvocab.json', JSON.stringify({ groups: mathVocab }, null, 1));
fs.writeFileSync('data/audio-manifest.json', JSON.stringify(audioItems, null, 1));
console.log('volumes', volumes.map(v => [v.name, v.units.length, v.units.reduce((n,u)=>u.lessons.length+n,0)]));
console.log('audio items', audioItems.length);
console.log('math words', mathGroups.reduce((n,g)=>n+g.words.length,0));
