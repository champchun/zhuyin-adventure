# 把 assets-src/side/*.png（外部美術的整張圖）切成遊戲用的單張貼圖，輸出到 public/v2/side-art/。
# 用法：python tools/slice-side-art.py   （需要 pillow、numpy）
import numpy as np
from PIL import Image
S = 'assets-src/side/'; O = 'public/v2/side-art/'

def runs(mask, mingap=3):
    r = []; s = None; gap = 0; e = 0
    for i, v in enumerate(mask):
        if v:
            if s is None: s = i
            gap = 0; e = i
        elif s is not None:
            gap += 1
            if gap > mingap: r.append((s, e + 1)); s = None
    if s is not None: r.append((s, e + 1))
    return r

def alpha(im, th=40): return np.array(im)[:, :, 3] > th

def clean(im, th=28):
    """去掉幾乎透明的雜點（縮圖後留下的髒邊）。"""
    a = np.array(im); a[a[:, :, 3] < th] = 0
    return Image.fromarray(a)

def fit(frames, scale, cell, out_names):
    """frames: 已裁好的 RGBA 圖；縮放後放進 cell(w,h) 的透明格，腳底對齊底邊、水平置中。"""
    for im, name in zip(frames, out_names):
        w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale))
        r = clean(im.resize((w, h), Image.LANCZOS))
        c = Image.new('RGBA', cell, (0, 0, 0, 0))
        c.alpha_composite(r, ((cell[0] - w) // 2, cell[1] - h))
        c.save(O + name + '.png')

def crop_box(im, box): return im.crop(box)

# 主角：一排 10 格（待機×2、跑×4、跳、落、射擊、受傷）；統一比例，以最高格為準。
im = Image.open(S + 'player.png').convert('RGBA'); a = alpha(im)
cols = runs(a.any(0), 4)
fr = []
for c0, c1 in cols:
    ys = np.where(a[:, c0:c1].any(1))[0]
    fr.append(im.crop((c0, ys.min(), c1, ys.max() + 1)))
names = ['idle0', 'idle1', 'run0', 'run1', 'run2', 'run3', 'jump', 'fall', 'shoot', 'hurt']
fit(fr, 30 / 100, (36, 34), ['player_' + n for n in names])

# 頭目：4 欄（待機×2、受傷、被打倒）× 3 列（石、布、剪）
im = Image.open(S + 'bosses.png').convert('RGBA'); a = alpha(im)
rows = runs(a.any(1), 10)
for (r0, r1), who in zip(rows, ['rock', 'cloth', 'scissors']):
    fr = []
    for c0, c1 in runs(a[r0:r1].any(0), 8):
        sub = a[r0:r1, c0:c1]; ys = np.where(sub.any(1))[0]
        fr.append(im.crop((c0, r0 + ys.min(), c1, r0 + ys.max() + 1)))
    fit(fr, 72 / 215, (84, 80), [f'boss_{who}_{n}' for n in ['idle0', 'idle1', 'hurt', 'down']])

# 道具表：刺蝟小怪×2、注音方塊×1（閃爍格）、愛心×2、檢查點旗×2
im = Image.open(S + 'props.png').convert('RGBA')
fit([im.crop((39, 108, 118, 168)), im.crop((138, 108, 217, 168))], 0.27, (24, 22), ['foe_hog0', 'foe_hog1'])
fit([im.crop((139, 248, 213, 322)), im.crop((235, 248, 309, 322))], 0.30, (26, 26), ['block0', 'block1'])
fit([im.crop((40, 709, 82, 750)), im.crop((94, 709, 136, 750))], 0.4, (18, 18), ['heart_full', 'heart_empty'])
fit([im.crop((299, 719, 355, 790)), im.crop((380, 719, 444, 790))], 0.5, (34, 36), ['flag0', 'flag1'])

# 場景：3 列（關卡 1～3）。左邊 448 寬是地形（平台 3 塊在上、地面條在下），右邊是遠景。
im = Image.open(S + 'stages.png').convert('RGBA')
H = im.height // 3
for i in range(3):
    row = im.crop((0, i * H, im.width, (i + 1) * H))
    bg = row.crop((448, 0, 448 + 448, H)).convert('RGB')  # 原圖右半是同一張遠景左右各一份，中間有接縫，只取一份
    bg = bg.resize((round(bg.width * 270 / H), 270), Image.LANCZOS)
    # 左右鏡射拼成雙倍寬：接縫處天生連續（交叉淡化會出現重影的雲，不用）
    m = Image.new('RGB', (bg.width * 2, bg.height)); m.paste(bg, (0, 0)); m.paste(bg.transpose(Image.FLIP_LEFT_RIGHT), (bg.width, 0))
    m.save(O + f'bg{i + 1}.png')
    left = row.crop((0, 0, 448, H)); a = alpha(left)
    ys = np.where(a.any(1))[0]
    # 地面條：從最下面連續有東西的那一大段（最高那列以下）
    gy0 = [y for y in range(H) if a[y].sum() > 400][0]
    ground = left.crop((0, gy0, 448, H))
    clean(ground.resize((round(448 * 0.45), round(ground.height * 0.45)), Image.LANCZOS)).save(O + f'ground{i + 1}.png')
    # 平台：上方 3 塊，取中間那塊
    top = a[:gy0 - 2]
    pcols = runs(top.any(0), 6)
    p0, p1 = pcols[len(pcols) // 2]
    # 只取最上面那一整塊（上下間隔 >4 列就視為另一堆，把底下零星的草屑雜點切掉）
    y0, y1 = runs(top[:, p0:p1].any(1), 4)[0]
    plat = left.crop((p0, y0, p1, y1))
    clean(plat.resize((round(plat.width * 0.45), round(plat.height * 0.45)), Image.LANCZOS)).save(O + f'plat{i + 1}.png')
print('done')
