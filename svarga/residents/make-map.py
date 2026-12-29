#!/usr/bin/env python3
"""Works out the residents' walking routes on Svarga's own ground and writes map.js.

usage: python3 make-map.py <grid.json> <city.json>
grid.json: which 1-unit squares can be walked, read from the running city with its own collision rules (its buildings,
trees and ground), 0.55 units clear of every wall. city.json: the places. Only needed again when the city's plan changes.
"""
import json, sys, pathlib
import numpy as np
from scipy.ndimage import binary_dilation, label
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
g = json.load(open(sys.argv[1])); P = json.load(open(sys.argv[2]))['pl']
X0, Z0 = g['x0'], g['z0']; A = np.array([[c == '.' for c in r] for r in g['out']])
# keep off the two game tables in the plaza, and the spot where players arrive
for x, z, r in [(2.9, 11.5, 3), (-3.6, 10.4, 3), (0, 22, 2)]:
    j, i = np.ogrid[:A.shape[0], :A.shape[1]]; A &= (i + X0 - x) ** 2 + (j + Z0 - z) ** 2 > r * r
L, _ = label(A); A = L == np.bincount(L.ravel())[1:].argmax() + 1
HOMES = ['steampunk-w', 'cyberpunk-e', 'retropunk-w', 'dieselpunk-w']
WORK = 'cityhall bank cafe shop carshowcase post employment shopping carpet furniture library finearts blackmarket jail fleamarket theatre club gameshow stadium funpark ne_game themepark pool beach campus largeitems arcade'.split()
MEET = [('enter', -7, 6), ('enter', 8, 5), ('enter', -9, 17), ('enter', 9, 18), ('enter', 0, -8), ('cafe', 0, 0), ('bank', 0, 0), ('shop', 0, 0), ('walk-clock', 0, 0), ('walk-produce', 0, 0), ('walk-glass', 0, 0), ('walk-sun', 0, 0), ('walk-books', 0, 0), ('walk-stage', 0, 0)]
wide = ~binary_dilation(~A, iterations=2)
def near(x, z, room=True):
    j, i = np.nonzero(A & wide if room else A); k = ((i + X0 - x) ** 2 + (j + Z0 - z) ** 2).argmin(); return int(i[k]), int(j[k])
nodes = {}
for h in HOMES: nodes['h' + str(HOMES.index(h))] = near(P[h]['p'][0], P[h]['p'][2])
for w in WORK: nodes['w' + str(WORK.index(w))] = near(P[w]['p'][0], P[w]['p'][2])
for n, (p, dx, dz) in enumerate(MEET):
    b = P[p]['p'] if p != 'enter' else [0, 0, 0]; nodes['m' + str(n)] = near(b[0] + dx, b[2] + dz)
cost = np.where(A, 1.0, np.inf); cost[A & ~wide] = 3.0
road = np.zeros_like(A)
for l in g['links']:
    for x, z in l['pts']:
        i, j = round(x - X0), round(z - Z0)
        if 0 <= i < A.shape[1] and 0 <= j < A.shape[0]: road[max(0, j - 3):j + 4, max(0, i - 3):i + 4] = True
cost[A & wide & road] = .7
idx = np.full(A.shape, -1); idx[A] = np.arange(A.sum()); R, C, V = [], [], []
H, W = A.shape
for dj, di, d in [(0, 1, 1), (1, 0, 1), (1, 1, 1.4142), (1, -1, 1.4142)]:
    a = (slice(0, H - dj), slice(max(0, -di), W - max(0, di))); b = (slice(dj, H), slice(max(0, di), W + min(0, di)))
    ok = A[a] & A[b]
    if di and dj: # never cut a corner
        ok &= A[(a[0], b[1])] & A[(b[0], a[1])]
    R.append(idx[a][ok]); C.append(idx[b][ok]); V.append(((cost[a][ok] + cost[b][ok]) / 2) * d)
G = coo_matrix((np.concatenate(V), (np.concatenate(R), np.concatenate(C))), shape=(A.sum(),) * 2).tocsr()
cells = np.argwhere(A)
def clear(p, q):
    n = int(max(abs(q[0] - p[0]), abs(q[1] - p[1])) * 4) + 1
    x = np.linspace(p[0], q[0], n + 1); y = np.linspace(p[1], q[1], n + 1)
    return all(A[np.clip(np.round(y + b).astype(int), 0, H - 1), np.clip(np.round(x + a).astype(int), 0, W - 1)].all() for a, b in ((0, 0), (.3, .3), (-.3, .3), (.3, -.3), (-.3, -.3)))
def straight(p):
    out = [p[0]]; i = 0
    while i < len(p) - 1:
        j = min(len(p) - 1, i + 60)
        while j > i + 1 and not clear(p[i], p[j]): j -= 1
        out.append(p[j]); i = j
    return out
names = list(nodes); src = [idx[nodes[n][1], nodes[n][0]] for n in names]; routes = {}
for s, n in enumerate(names):
    want = [t for t in range(s + 1, len(names)) if (n[0], names[t][0]) not in {('h', 'h'), ('w', 'w')}]
    if not want: continue
    _, pre = dijkstra(G, directed=False, indices=src[s], return_predecessors=True)
    for t in want:
        k = src[t]; p = []
        while k != src[s]: p.append((int(cells[k][1]), int(cells[k][0]))); k = pre[k]
        p.append(nodes[n]); p.reverse(); routes[n + names[t]] = straight(p)
def spots(i, j, count, far):
    """open squares around a door that a straight step reaches, well apart"""
    o = []
    for r in range(2, far + 1):
        for a in range(24):
            q = (round(i + r * np.cos(a * np.pi / 12)), round(j + r * np.sin(a * np.pi / 12)))
            if 0 <= q[0] < W and 0 <= q[1] < H and A[q[1], q[0]] and wide[q[1], q[0]] and clear((i, j), q) and all((q[0] - u) ** 2 + (q[1] - v) ** 2 > 7 for u, v in o): o.append(q)
            if len(o) == count: return o
    return o or [(i, j)]
at = {n: [(int(x) + X0, int(z) + Z0) for x, z in ([nodes[n]] + (spots(*nodes[n], 4, 7) if n[0] == 'w' else []))] for n in names}
pack = lambda p: ' '.join(f'{a},{b}' for a, b in [(p[0][0] + X0, p[0][1] + Z0)] + [(b[0] - a[0], b[1] - a[1]) for a, b in zip(p, p[1:])])
out = dict(homes=[[P[h]['name'], P[h]['d']] for h in HOMES], work={w: 'w' + str(i) for i, w in enumerate(WORK)}, names={w: P[w]['name'] for w in WORK}, meet=[P[p]['name'] for p, *_ in MEET], at=at, routes={k: pack(v) for k, v in routes.items()})
pathlib.Path(__file__).with_name('map.js').write_text('// Made by make-map.py from the city\'s own ground. Do not edit by hand.\nconst RESIDENT_MAP = ' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n', encoding='utf-8')
ln = lambda p: sum(((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5 for a, b in zip(p, p[1:]))
bad = sum(not clear(a, b) for r in routes.values() for a, b in zip(r, r[1:]))
print(len(routes), 'routes; longest', round(max(map(ln, routes.values()))), 'steps through a wall:', bad, 'points avg', sum(map(len, routes.values())) / len(routes))
