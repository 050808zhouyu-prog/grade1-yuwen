import json, re

tables = json.load(open('tools/tables_source.json', encoding='utf-8'))

META = {
 '上': [
  {'unit': 1, 'name': '第一单元 · 识字', 'lessons': [
    {'key': '识字1', 'title': '天地人'},
    {'key': '识字2', 'title': '金木水火土'},
    {'key': '识字3', 'title': '口耳目手足'},
    {'key': '识字4', 'title': '日月山川'},
    {'key': '园地一', 'title': '语文园地一'}]},
  {'unit': 2, 'name': '第二单元 · 汉语拼音', 'lessons': [
    {'key': '拼音1', 'title': 'a o e'},
    {'key': '拼音2', 'title': 'i u ü'},
    {'key': '拼音3', 'title': 'b p m f'},
    {'key': '拼音4', 'title': 'd t n l'},
    {'key': '园地二', 'title': '语文园地二'}]},
  {'unit': 3, 'name': '第三单元 · 汉语拼音', 'lessons': [
    {'key': '拼音5', 'title': 'g k h'},
    {'key': '拼音6', 'title': 'j q x'},
    {'key': '拼音7', 'title': 'z c s'},
    {'key': '拼音8', 'title': 'zh ch sh r'},
    {'key': '拼音9', 'title': 'y w'},
    {'key': '园地三', 'title': '语文园地三'}]},
  {'unit': 4, 'name': '第四单元 · 汉语拼音', 'lessons': [
    {'key': '拼音10', 'title': 'ai ei ui'},
    {'key': '拼音11', 'title': 'ao ou iu'},
    {'key': '拼音12', 'title': 'ie üe er'},
    {'key': '拼音13', 'title': 'an en in un ün'},
    {'key': '拼音14', 'title': 'ang eng ing ong'},
    {'key': '园地四', 'title': '语文园地四'}]},
  {'unit': 5, 'name': '第五单元 · 阅读', 'lessons': [
    {'key': '阅读1', 'title': '秋天'},
    {'key': '阅读2', 'title': '江南'},
    {'key': '阅读3', 'title': '雪地里的小画家'},
    {'key': '阅读4', 'title': '四季'},
    {'key': '园地五', 'title': '语文园地五'}]},
  {'unit': 6, 'name': '第六单元 · 识字', 'lessons': [
    {'key': '识字5', 'title': '对韵歌'},
    {'key': '识字6', 'title': '日月明'},
    {'key': '识字7', 'title': '小书包'},
    {'key': '识字8', 'title': '升国旗'},
    {'key': '园地六', 'title': '语文园地六'}]},
  {'unit': 7, 'name': '第七单元 · 阅读', 'lessons': [
    {'key': '阅读5', 'title': '小小的船'},
    {'key': '阅读6', 'title': '影子'},
    {'key': '阅读7', 'title': '两件宝'},
    {'key': '园地七', 'title': '语文园地七'}]},
  {'unit': 8, 'name': '第八单元 · 阅读', 'lessons': [
    {'key': '阅读8', 'title': '比尾巴'},
    {'key': '阅读9', 'title': '乌鸦喝水'},
    {'key': '阅读10', 'title': '雨点儿'},
    {'key': '园地八', 'title': '语文园地八'}]},
 ],
 '下': [
  {'unit': 1, 'name': '第一单元 · 识字', 'lessons': [
    {'key': '识字1', 'title': '春夏秋冬'},
    {'key': '识字2', 'title': '姓氏歌'},
    {'key': '识字3', 'title': '小青蛙'},
    {'key': '识字4', 'title': '猜字谜'},
    {'key': '园地一', 'title': '语文园地一'}]},
  {'unit': 2, 'name': '第二单元 · 阅读', 'lessons': [
    {'key': '阅读1', 'title': '热爱中国共产党'},
    {'key': '阅读2', 'title': '吃水不忘挖井人'},
    {'key': '阅读3', 'title': '我多想去看看'},
    {'key': '园地二', 'title': '语文园地二'}]},
  {'unit': 3, 'name': '第三单元 · 阅读', 'lessons': [
    {'key': '阅读4', 'title': '小公鸡和小鸭子'},
    {'key': '阅读5', 'title': '树和喜鹊'},
    {'key': '阅读6', 'title': '怎么都快乐'},
    {'key': '园地三', 'title': '语文园地三'}]},
  {'unit': 4, 'name': '第四单元 · 阅读', 'lessons': [
    {'key': '阅读7', 'title': '静夜思'},
    {'key': '阅读8', 'title': '夜色'},
    {'key': '阅读9', 'title': '端午粽'},
    {'key': '园地四', 'title': '语文园地四'}]},
  {'unit': 5, 'name': '第五单元 · 识字', 'lessons': [
    {'key': '识字5', 'title': '动物儿歌'},
    {'key': '识字6', 'title': '古对今'},
    {'key': '识字7', 'title': '操场上'},
    {'key': '识字8', 'title': '人之初'},
    {'key': '园地五', 'title': '语文园地五'}]},
  {'unit': 6, 'name': '第六单元 · 阅读', 'lessons': [
    {'key': '阅读10', 'title': '古诗二首（池上 · 小池）'},
    {'key': '阅读11', 'title': '浪花'},
    {'key': '阅读12', 'title': '荷叶圆圆'},
    {'key': '阅读13', 'title': '要下雨了'},
    {'key': '园地六', 'title': '语文园地六'}]},
  {'unit': 7, 'name': '第七单元 · 阅读', 'lessons': [
    {'key': '阅读14', 'title': '文具的家'},
    {'key': '阅读15', 'title': '一分钟'},
    {'key': '阅读16', 'title': '动物王国开大会'},
    {'key': '阅读17', 'title': '小猴子下山'},
    {'key': '园地七', 'title': '语文园地七'}]},
  {'unit': 8, 'name': '第八单元 · 阅读', 'lessons': [
    {'key': '阅读18', 'title': '棉花姑娘'},
    {'key': '阅读19', 'title': '咕咚'},
    {'key': '阅读20', 'title': '小壁虎借尾巴'},
    {'key': '园地八', 'title': '语文园地八'}]},
 ],
}

def marker_to_key(section, marker):
    if marker.startswith('语文园地'):
        return '园地' + marker[-1]
    prefix = {'识字': '识字', '汉语拼音': '拼音', '阅读': '阅读'}[section]
    return prefix + marker

def lesson_lookup(meta):
    m = {}
    for u in meta:
        for l in u['lessons']:
            m[l['key']] = (u, l)
    return m

WRITE_MAP = {
 '上': [  # left column then right column? build in printed pairing order below
 ],
}

def build_volume(vol):
    meta = META[vol]
    lut = lesson_lookup(meta)
    read_rows = tables[vol]['识字表']
    write_rows = tables[vol]['写字表']
    result = {'id': 'v1' if vol=='上' else 'v2', 'name': f'一年级{vol}册', 'units': []}
    outlut = {}
    for u in meta:
        unit = {'unit': u['unit'], 'name': u['name'], 'lessons': []}
        for i, l in enumerate(u['lessons']):
            les = {'id': f"{result['id']}-u{u['unit']}-l{i+1}", 'key': l['key'], 'title': l['title'],
                   'read': [], 'write': []}
            unit['lessons'].append(les)
            outlut[l['key']] = les
        result['units'].append(unit)

    # 识字表 assignment
    for r in read_rows:
        key = marker_to_key(r['section'], r['marker'])
        if key not in outlut: raise SystemExit(f'no lesson {key} in {vol}')
        outlut[key]['read'] += list(r['chars'])

    # 写字表 assignment
    if vol == '下':
        seq = []
        for u in meta:
            for l in u['lessons']:
                seq.append(l['key'])
        # 写字表 rows are in same order as lessons that have writing chars; map sequentially by order
        keys_order = [k for k in seq]
        # rows order markers should match subsequence of keys_order
        rows = list(write_rows)
        idx = 0
        for r in rows:
            marker = r['marker']
            cand = ('园地'+marker[-1]) if marker.startswith('语文园地') else None
            if cand is None:
                # find first remaining key in keys_order with matching numeric suffix and plausible section
                pass
        # simpler: match each row sequentially to next lesson whose marker type matches
        def key_for_marker(marker, start):
            for j in range(start, len(keys_order)):
                k = keys_order[j]
                if k.startswith('园地'):
                    if k == '园地'+marker[-1] if marker.startswith('语文园地') else False:
                        return j, k
                else:
                    if not marker.startswith('语文园地') and re.sub(r'\D','',k) == marker:
                        return j, k
            return None, None
        cur = 0
        used = set()
        for r in rows:
            j, k = key_for_marker(r['marker'], 0)
            # choose the first matching key not used and >= cur
            j = cur
            found = None
            while j < len(keys_order):
                kk = keys_order[j]
                if kk in used:
                    j += 1; continue
                ok = (kk == '园地'+r['marker'][-1]) if r['marker'].startswith('语文园地') else (not kk.startswith('园地') and re.sub(r'\D','',kk)==r['marker'])
                if ok:
                    found = (j, kk); break
                j += 1
            if not found: raise SystemExit(f'cannot map write row {r} in {vol}')
            cur, kk = found
            used.add(kk)
            outlut[kk]['write'] += list(r['chars'])
    else:
        left = [
          ('识字2','一二三上'),('识字3','口耳目手'),('识字4','日火田禾'),('园地一','六七八十'),
          ('园地二','九王'),('园地三','午下'),('园地四','个去'),('阅读1','了子大人'),
          ('阅读2','可叶东西'),('阅读3','竹马牙用几'),('阅读4','四小鸟是天'),('园地五','女开关先')]
        right = [
          ('识字5','云雨虫山水'),('识字6','力男土木心'),('识字7','尺本刀不少'),('识字8','中五风立正'),
          ('园地六','工厂门卫'),('阅读5','月儿头里见'),('阅读6','在我左右'),('阅读7','和也又才'),
          ('园地七','爸妈'),('阅读8','比巴长公'),('阅读9','只多办石出'),('阅读10','来半你有'),
          ('园地八','牛羊爪白')]
        # verify against parsed rows (multiset of (marker,chars))
        parsed = sorted((r['marker'], r['chars']) for r in write_rows)
        manual = sorted([(k.split('地')[-1] if False else ('语文园地'+k[-1] if k.startswith('园地') else re.sub(r'\D','',k)), c) for k,c in left+right])
        if parsed != manual:
            print('MISMATCH 上 write rows')
            print('parsed-only', [x for x in parsed if x not in manual])
            print('manual-only', [x for x in manual if x not in parsed])
            raise SystemExit(1)
        for k, c in left+right:
            outlut[k]['write'] += list(c)

    # clean + unique per lesson, mark write as also read? keep separate flags
    for u in result['units']:
        for les in u['lessons']:
            les['read'] = list(dict.fromkeys(les['read']))
            les['write'] = list(dict.fromkeys(les['write']))
    return result

vols = [build_volume('上'), build_volume('下')]
for v in vols:
    rc = [c for u in v['units'] for l in u['lessons'] for c in l['read']]
    wc = [c for u in v['units'] for l in u['lessons'] for c in l['write']]
    print(v['name'], 'read entries', len(rc), 'unique', len(set(rc)), '| write entries', len(wc), 'unique', len(set(wc)))
    empty_r = [(l['key'], l['title']) for u in v['units'] for l in u['lessons'] if not l['read'] and not l['write']]
    print('  lessons with no chars:', empty_r)
json.dump({'volumes': vols}, open('data/curriculum_raw.json','w',encoding='utf-8'), ensure_ascii=False, indent=1)
print('written')
