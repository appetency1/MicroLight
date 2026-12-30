# 数据集分析：用 145,828 份真实作答校准我们的题库与阈值
# 运行：python tools/analyze_riasec.py
import csv, sys, statistics
from array import array

DIMS = ['R', 'I', 'A', 'S', 'E', 'C']
PATH = 'data/RIASEC_data12Dec2018/data.csv'

# ---------- 读数据 ----------
cols = {d: [] for d in DIMS}       # 每维 8 列
for d in DIMS:
    for k in range(1, 9):
        cols[d].append(array('b'))

elapse = array('d')
n_read = 0
n_valid = 0

with open(PATH, newline='', encoding='utf-8', errors='ignore') as f:
    rd = csv.reader(f, delimiter='\t')
    header = next(rd)
    idx = {}
    for d in DIMS:
        for k in range(1, 9):
            name = f'{d}{k}'
            idx[name] = header.index(name)
    i_elapse = header.index('testelapse')

    for row in rd:
        n_read += 1
        try:
            vals = []
            ok = True
            for d in DIMS:
                for k in range(1, 9):
                    v = int(row[idx[f'{d}{k}']])
                    if v < 1 or v > 5:
                        ok = False
                        break
                    vals.append(v)
                if not ok:
                    break
            if not ok:
                continue
            n_valid += 1
            p = 0
            for d in DIMS:
                for k in range(8):
                    cols[d][k].append(vals[p] - 3)   # 中心化，省一次遍历
                    p += 1
            try:
                elapse.append(float(row[i_elapse]))
            except Exception:
                elapse.append(0.0)
        except Exception:
            continue

print(f'读取 {n_read} 行，有效（48 题全部 1~5）{n_valid} 行\n')

# ---------- 协方差 + α ----------
def moments(cols8):
    n = len(cols8[0])
    s = [0.0] * 8
    ss = [[0.0] * 8 for _ in range(8)]
    for k in range(8):
        ck = cols8[k]
        s[k] = sum(ck)
    for i in range(8):
        ci = cols8[i]
        for j in range(i, 8):
            cj = cols8[j]
            ss[i][j] = sum(a * b for a, b in zip(ci, cj))
    mean = [s[i] / n for i in range(8)]
    cov = [[0.0] * 8 for _ in range(8)]
    for i in range(8):
        for j in range(i, 8):
            c = ss[i][j] / n - mean[i] * mean[j]
            cov[i][j] = c
            cov[j][i] = c
    return mean, cov

def alpha(cov, sub):
    k = len(sub)
    if k < 2:
        return float('nan')
    var_items = sum(cov[i][i] for i in sub)
    total = var_items + 2 * sum(cov[sub[a]][sub[b]] for a in range(k) for b in range(a + 1, k))
    if total <= 0:
        return float('nan')
    return k / (k - 1) * (1 - var_items / total)

print('=== 1. 每维信度：8 题基准 vs 只用 3 题 ===')
print(f'{"维":<4}{"α(8题)":>9}{"α(3题,中位)":>14}{"α(3题,范围)":>18}{"8题里最好3题":>14}')
best3 = {}
for d in DIMS:
    mean, cov = moments(cols[d])
    a8 = alpha(cov, list(range(8)))
    from itertools import combinations
    subs = list(combinations(range(8), 3))
    a3s = [alpha(cov, list(s)) for s in subs]
    a3s = [x for x in a3s if x == x]
    best = max(zip(a3s, subs))
    best3[d] = best[1]
    print(f'{d:<4}{a8:>9.3f}{statistics.median(a3s):>14.3f}{min(a3s):>8.3f}~{max(a3s):<9.3f}{best[0]:>14.3f}')

# ---------- 排序一致性：8 题 vs 3 题 ----------
print('\n=== 2. 只用 3 题，维度排序会错多少 ===')
# 重新遍历一次，算每人 8 题得分与 3 题得分
scores8 = {d: array('d') for d in DIMS}
scores3 = {d: array('d') for d in DIMS}
with open(PATH, newline='', encoding='utf-8', errors='ignore') as f:
    rd = csv.reader(f, delimiter='\t')
    header = next(rd)
    idx = {f'{d}{k}': header.index(f'{d}{k}') for d in DIMS for k in range(1, 9)}
    for row in rd:
        try:
            ok = True
            per = {}
            for d in DIMS:
                v8 = 0
                v3 = 0
                for k in range(1, 9):
                    v = int(row[idx[f'{d}{k}']])
                    if v < 1 or v > 5:
                        ok = False
                        break
                    v8 += v
                    if (k - 1) in best3[d]:
                        v3 += v
                if not ok:
                    break
                per[d] = (v8, v3)
            if not ok:
                continue
            for d in DIMS:
                scores8[d].append(per[d][0])
                scores3[d].append(per[d][1])
        except Exception:
            continue

n = len(scores8['R'])
same_top1 = 0
same_top2 = 0
for i in range(n):
    r8 = sorted(DIMS, key=lambda d: -scores8[d][i])
    r3 = sorted(DIMS, key=lambda d: -scores3[d][i])
    if r8[0] == r3[0]:
        same_top1 += 1
    if set(r8[:2]) == set(r3[:2]):
        same_top2 += 1
print(f'样本 {n}')
print(f'最强维一致率：{same_top1 / n * 100:.1f}%')
print(f'最强两维（不分先后）一致率：{same_top2 / n * 100:.1f}%')

# ---------- 响应风格基线 ----------
print('\n=== 3. 响应风格基线（用来定我们的检测阈值）===')
def longest_run(vals):
    best = cur = 1
    prev = vals[0]
    for v in vals[1:]:
        if v == prev:
            cur += 1
        else:
            cur = 1
            prev = v
        if cur > best:
            best = cur
    return best

run_hist = {}
extreme_ratio = []
for i in range(n):
    vals = [int(scores8[d][i]) for d in DIMS]  # 占位，下面用原始题重算不准，改用近似
    break

# 用原始 48 题重算直线与极端比例（需要再读一次，代价可接受）
runs = []
ext = []
with open(PATH, newline='', encoding='utf-8', errors='ignore') as f:
    rd = csv.reader(f, delimiter='\t')
    header = next(rd)
    order = [header.index(f'{d}{k}') for d in DIMS for k in range(1, 9)]
    for row in rd:
        try:
            vals = [int(row[c]) for c in order]
            if any(v < 1 or v > 5 for v in vals):
                continue
            runs.append(longest_run(vals))
            ext.append(sum(1 for v in vals if v in (1, 5)) / 48)
        except Exception:
            continue

runs_sorted = sorted(runs)
def pct(lst, p):
    return lst[min(len(lst) - 1, int(len(lst) * p))]
print(f'最长连续同选：中位 {pct(runs_sorted, .5)} / P90 {pct(runs_sorted, .9)} / P99 {pct(runs_sorted, .99)} / max {runs_sorted[-1]}')
print(f'  连续 ≥8 的比例：{sum(1 for r in runs if r >= 8) / len(runs) * 100:.2f}%')
print(f'  连续 ≥10 的比例：{sum(1 for r in runs if r >= 10) / len(runs) * 100:.2f}%')
print(f'极端作答（选 1 或 5）占比：中位 {statistics.median(ext) * 100:.1f}% / P90 {pct(sorted(ext), .9) * 100:.1f}%')
print(f'  极端占比 ≥80% 的比例：{sum(1 for x in ext if x >= 0.8) / len(ext) * 100:.2f}%')

el = [e for e in elapse if 0 < e < 7200]
el.sort()
print(f'\n48 题总用时（秒）：中位 {pct(el, .5):.0f} / P10 {pct(el, .1):.0f} / P90 {pct(el, .9):.0f}')
print(f'  每题中位用时：{pct(el, .5) / 48:.1f} 秒')
