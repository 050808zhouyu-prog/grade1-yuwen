import fs from 'node:fs';
import { pinyin } from 'pinyin-pro';
const data = JSON.parse(fs.readFileSync('data/curriculum_raw.json','utf8'));
const poly = [];
const seen = new Set();
for (const v of data.volumes) for (const u of v.units) for (const l of u.lessons) {
  for (const [kind, arr] of [['read', l.read], ['write', l.write]]) for (const ch of arr) {
    const one = pinyin(ch, { toneType: 'symbol', type: 'string' });
    const multi = pinyin(ch, { multiple: true, toneType: 'symbol', type: 'array' });
    const key = v.id + ch;
    if (multi.length > 1 && !seen.has(key)) {
      seen.add(key);
      poly.push({ vol: v.name, lesson: l.title, kind, ch, default: one, all: [...new Set(multi)].join('/') });
    }
  }
}
console.log('polyphonic unique per volume:', poly.length);
for (const p of poly) console.log(`${p.vol}\t${p.lesson}\t${p.kind}\t${p.ch}\t${p.default}\t${p.all}`);
