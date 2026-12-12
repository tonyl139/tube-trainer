"""Compute a tube-style (octilinear) schematic layout for data/network.js.

Starts from real geography (magnified in the centre), then repeatedly:
  - bends every track edge towards the nearest 0/45/90 degree direction at a set length,
  - straightens lines through ordinary stations,
  - pushes stations that are too close apart,
  - keeps a weak pull back to geography so the map stays recognisable.
Writes x,y into each station. Our own layout: not traced from any published map.
"""
import json, math, re, sys
import numpy as np

PATH = 'data/network.js'
src = open(PATH).read()
net = json.loads(re.search(r'window\.NETWORK = (.*);\s*$', src, re.S).group(1))
names = sorted(net['stations'])
ix = {n: i for i, n in enumerate(names)}
lat0, lon0 = 51.512, -0.115
k = math.cos(math.radians(lat0))
P0 = np.array([[(net['stations'][n]['lon'] - lon0) * k, -(net['stations'][n]['lat'] - lat0)] for n in names])
d = np.linalg.norm(P0, axis=1); R = d.max()
P0 = P0 * ((np.maximum(d, 1e-9) / R) ** 0.5 * R / np.maximum(d, 1e-9))[:, None]

edges, triples = set(), set()
for l in net['lines']:
    for seg in l['segments']:
        ids = [ix[s] for s in seg]
        for a, b in zip(ids, ids[1:]): edges.add((min(a, b), max(a, b)))
        for a, b, c in zip(ids, ids[1:], ids[2:]): triples.add((a, b, c))
E = np.array(sorted(edges)); T = np.array(sorted(triples))
deg = np.zeros(len(names)); np.add.at(deg, E[:, 0], 1); np.add.at(deg, E[:, 1], 1)
L = np.median(np.linalg.norm(P0[E[:, 1]] - P0[E[:, 0]], axis=1))
P0 = P0 / L  # target edge length = 1
P = P0.copy()
DIRS = math.pi / 4
T2 = T[deg[T[:, 1]] <= 2]
straight_w = np.where(deg[T[:, 1]] <= 2, 0.25, 0.08)

ITER = 5000
GAP, ANCHOR, STRAIGHT = 0.85, 0.004, 0.0
for it in range(ITER):
    t = it / ITER
    lr = 0.5 * (1 - t) + 0.05
    # 1) snap edge directions to 0/45/90 degrees
    v = P[E[:, 1]] - P[E[:, 0]]
    ang = np.arctan2(v[:, 1], v[:, 0])
    snap = np.round(ang / DIRS) * DIRS
    ln = np.clip(np.linalg.norm(v, axis=1), 1.0, 1.0)[:, None]  # keep each edge's own length (within limits)
    target = np.stack([np.cos(snap), np.sin(snap)], 1) * ln
    corr = (target - v) * 0.5 * lr * (0.3 + 0.7 * t)
    np.add.at(P, E[:, 0], -corr / 2); np.add.at(P, E[:, 1], corr / 2)
    # 2) straighten through stations
    mid = (P[T[:, 0]] + P[T[:, 2]]) / 2
    np.add.at(P, T[:, 1], (mid - P[T[:, 1]]) * straight_w[:, None] * lr)
    # 2b) ordinary stations: make a-b and b-c follow one 0/45/90 direction (no zigzags)
    ac = P[T2[:, 2]] - P[T2[:, 0]]
    sa = np.round(np.arctan2(ac[:, 1], ac[:, 0]) / DIRS) * DIRS
    dvec = np.stack([np.cos(sa), np.sin(sa)], 1)
    ab = np.linalg.norm(P[T2[:, 1]] - P[T2[:, 0]], axis=1)[:, None]
    np.add.at(P, T2[:, 1], (P[T2[:, 0]] + dvec * ab - P[T2[:, 1]]) * STRAIGHT * (0.3 + 0.7 * t))
    # 3) repel stations closer than GAP
    diff = P[:, None, :] - P[None, :, :]
    dist = np.linalg.norm(diff, axis=2) + np.eye(len(P)) * 9
    push = np.clip(GAP - dist, 0, None)
    P += (diff / dist[:, :, None] * push[:, :, None]).sum(1) * 0.3 * lr
    # 4) weak pull back to geography
    P += (P0 - P) * ANCHOR

# report how octilinear we got
v = P[E[:, 1]] - P[E[:, 0]]
ang = np.degrees(np.arctan2(v[:, 1], v[:, 0]))
off = np.abs(((ang + 22.5) % 45) - 22.5)
print('edges', len(E), 'mean angle error', round(off.mean(), 2), 'max', round(off.max(), 1),
      'min station gap', round(np.min(np.linalg.norm(P[:, None] - P[None], axis=2) + np.eye(len(P)) * 9), 2))

P -= P.min(0); P = P * 34 + 30  # ~34 px per edge
for n in names:
    net['stations'][n]['x'] = round(float(P[ix[n], 0]), 1)
    net['stations'][n]['y'] = round(float(P[ix[n], 1]), 1)
# ---- label placement (greedy, avoids dots, track and other labels) ----
CH, FH, R0 = 5.4, 10.0, 7.0   # px per character, label height, gap from dot (map units = px)
pts = []
for a, b in E:
    for f in np.linspace(0, 1, 7): pts.append(P[a] * (1 - f) + P[b] * f)
pts = np.array(pts)
def base(n): return re.sub(r' \((Bakerloo|Circle, District, H&C|H&C and Circle|District and Piccadilly|Central|Weaver)\)$', '', n)
order = sorted(names, key=lambda n: -deg[ix[n]])
placed = []
CANDS = [(1, 0), (-1, 0), (0, -1), (0, 1), (1, -1), (1, 1), (-1, -1), (-1, 1)]
for n in order:
    x, y = P[ix[n]]; w = len(base(n)) * CH; best = None
    for ci, (cx, cy) in enumerate(CANDS):
        if cx == 1: x0 = x + R0
        elif cx == -1: x0 = x - R0 - w
        else: x0 = x - w / 2
        y0 = y - FH / 2 if cy == 0 else (y - R0 - FH if cy == -1 else y + R0)
        box = (x0, y0, x0 + w, y0 + FH)
        inside = (pts[:, 0] > box[0] - 2) & (pts[:, 0] < box[2] + 2) & (pts[:, 1] > box[1] - 2) & (pts[:, 1] < box[3] + 2)
        score = inside.sum() * 3 + ci * 0.3
        for bx in placed:
            ox = max(0, min(box[2], bx[2]) - max(box[0], bx[0])); oy = max(0, min(box[3], bx[3]) - max(box[1], bx[1]))
            score += ox * oy * 0.5
        if best is None or score < best[0]: best = (score, box, cx, cy)
    _, box, cx, cy = best; placed.append(box)
    net['stations'][n]['lx'] = round(float(box[0] - x), 1); net['stations'][n]['ly'] = round(float(box[3] - y - 2), 1)

with open(PATH, 'w') as f:
    f.write('// Generated by tools/build_data.py + tools/layout.py - do not edit by hand\n')
    f.write('window.NETWORK = ' + json.dumps(net, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('size', P.max(0).round())
