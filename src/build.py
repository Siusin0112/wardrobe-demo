#!/usr/bin/env python3
"""把 src/ 的模板 + data/ 的样例数据，构建成单文件 index.html。

用法：python3 src/build.py
输入：src/app_head.html、src/app_body.js、data/items.json、data/checks.json
输出：index.html（项目根目录）

单品主图默认没有真实图片，这里按「颜色 + 编号 + 品牌」生成一张 SVG 占位卡，
换成真图时只要给 items.json 里的 img 填 data URI 或 base64 即可。
"""
import json, os, re, urllib.parse
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
DATA = os.path.join(ROOT, 'data')

# 颜色 -> 色块，按你的实际配色改就行
COLOR_HEX = {
    '白': '#F3EFE7', '米': '#E5DAC8', '黑': '#2E2E2C', '灰': '#9A9A94',
    '蓝': '#5A7A9E', '深蓝': '#33475E', '棕': '#8A6A4E', '咖': '#6B5442',
    '黄': '#D9B85C', '绿': '#6E8264', '紫': '#7A6A8C', '红': '#A65A4E',
    '卡其': '#B7A182', '粉': '#D9A9A2',
}


def placeholder(it):
    """没有主图时的占位卡：色块 + 编号 + 品牌 + 名称。"""
    code = (it.get('c') or '?')
    brand = (it.get('b') or '')[:14]
    name = (it.get('n') or '')[:13]
    base = COLOR_HEX.get(it.get('cl') or '', '#E9E4DA')
    # 深色底用浅字，浅色底用深字
    dark = it.get('cl') in ('黑', '深蓝', '蓝', '棕', '咖', '紫', '红', '绿')
    fg = '#F2EDE6' if dark else '#8C8071'
    sub = '#D9D0C2' if dark else '#B7A794'
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320">
<rect width="240" height="320" fill="{base}"/>
<text x="120" y="150" font-size="32" fill="{fg}" text-anchor="middle" font-family="Georgia,serif" letter-spacing="2">{code}</text>
<line x1="92" y1="168" x2="148" y2="168" stroke="{sub}" opacity=".55"/>
<text x="120" y="194" font-size="13" fill="{sub}" text-anchor="middle" font-family="sans-serif">{brand}</text>
<text x="120" y="215" font-size="13" fill="{sub}" text-anchor="middle" font-family="sans-serif">{name}</text>
</svg>'''
    return 'data:image/svg+xml;charset=utf-8,' + urllib.parse.quote(svg)


ITEMS = json.load(open(os.path.join(DATA, 'items.json'), encoding='utf-8'))
CHECKS = json.load(open(os.path.join(DATA, 'checks.json'), encoding='utf-8'))

# 穿着次数以打卡为准：打卡里出现过几次就是几次
cnt = Counter()
for x in CHECKS:
    for r in (x.get('ids') or []):
        cnt[r] += 1
for it in ITEMS:
    try:
        old = int(float(str(it.get('w') or 0)))
    except Exception:
        old = 0
    it['w'] = max(old, cnt.get(it.get('i'), 0))

# 主图：没填 img 就生成占位卡
for it in ITEMS:
    if not it.get('img'):
        it['img'] = placeholder(it)
    it.setdefault('s2', [])

head = open(os.path.join(SRC, 'app_head.html'), encoding='utf-8').read()
body = open(os.path.join(SRC, 'app_body.js'), encoding='utf-8').read()
items_j = json.dumps(ITEMS, ensure_ascii=False)
checks_j = json.dumps(CHECKS, ensure_ascii=False)

# demo 不带种子包，SEED 给空对象，逻辑照常走
# demo 没有真实待购数据：__WISH_BASE__ 注入空对象，避免前端 ReferenceError
html = (head.replace('__ITEMS__', items_j).replace('__CHECKS__', checks_j)
        + body.replace('__ITEMS__', items_j).replace('__CHECKS__', checks_j)
              .replace('__SEED__', '{}').replace('__WISH_BASE__', '{}'))

out = os.path.join(ROOT, 'index.html')
with open(out, 'w', encoding='utf-8') as f:
    f.write(html)
print('built', out, round(len(html) / 1024, 1), 'KB')
