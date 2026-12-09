#!/usr/bin/env python3
"""Writes yantram/data/cover.json: each map's own layout of solid cover, in that map's own setting.

The original maps hold about 16 pieces each on a 480 m square, so they read as open, plain and alike. This gives each
map a layout of its own (see LAYOUTS) from the kinds it already draws, placed
with four-fold rotational symmetry so every base in a 4-pilot match gets the same terrain. Nothing is placed where it
would change how the game plays out: pieces keep clear of the squads' lanes and roads, of the straight lines between
bases (where some squads drive), of turrets, outposts, crates, hazards, spawns, water, ramps and overpasses.

The page reads cover.json (build.py puts it in YT_COVER; options.js adds the pieces to the maps before the game
starts) and so does the arena program (genmaps.py adds them to maps.rs), so a wall blocks shots in both.
usage: python3 yantram/data/gencover.py [--png DIR]
"""
import json, math, pathlib, random, sys

HERE = pathlib.Path(__file__).resolve().parent
D = json.loads((HERE / 'game-data.json').read_text())
LIMIT = 214  # keep inside the outer wall

# each map's own layout, built from the kinds it already draws. A layout is a list of (count per quarter, choices),
# tried in order; every piece is placed four times (one per quarter, turned), so all bases get the same ground.
#   Ironworks: a dense district of compounds, substations, depots and silos with streets between them
#   Canals: a harbour of warehouses, container yards and cranes along the water (the banks are drawn by options.js)
#   Spaceport: an open apron of hangars, parked shuttles and fuel farms, with long sightlines down the runways
#   Canyon: long rock ridges that make passes and gullies, and loose boulders
LAYOUTS = {
    'ironworks': [(9, [('compound', 20, 11, 15), ('substation', 15, 9, 13), ('containers', 15, 7.2, 10), ('silo', 12, 14, 12),
                       ('relay', 10, 7.2, 10), ('compound', 24, 12, 12)]),
                  (5, [('barricade', 10, 2.8, 2.2)])],
    'canals': [(3, [('compound', 24, 10, 14), ('compound', 18, 9, 16)]),
               (4, [('containers', 20, 7.2, 12), ('containers', 13, 4.8, 12), ('containers', 26, 4.8, 6.4)]),
               (2, [('crane', 12, 15, 12)]),
               (4, [('barricade', 10, 2.8, 2.2)])],
    'spaceport': [(3, [('arched_hangar', 26, 14, 18), ('arched_hangar', 22, 12, 16)]),
                  (3, [('shuttle', 18, 6, 12), ('shuttle', 14, 5, 10)]),
                  (2, [('silo', 10, 12, 10), ('relay', 10, 7.2, 10)]),
                  (3, [('barricade', 12, 2.6, 2.2)])],
    'canyon': [(5, [('canyon_rock', 48, 13, 11), ('canyon_rock', 38, 16, 12), ('canyon_rock', 56, 11, 10)]),
               (5, [('canyon_rock', 12, 9, 11), ('canyon_rock', 9, 7, 9), ('canyon_rock', 15, 11, 13)]),
               (3, [('barricade', 10, 2.8, 2.2)])],
}

# each map's own squad routes (blue's; red's are the same turned half way round). The first and last points stay where
# the bases' gates and the cores are; the middle is the map's own: Ironworks drives a grid of streets, Spaceport a long
# straight runway, Canyon winding passes. Canals keeps its routes over the bridges. Roads are drawn along these.
LANES = {
    'ironworks': [
        [(-196, 138), (-196, 120), (-120, 120), (-120, 64), (-50, 64), (-50, -50), (91, -50), (91, -120), (120, -120), (120, -196), (172, -196), (206, -206)],
        [(-196, 138), (-196, -44), (-150, -44), (-150, -196), (-44, -196), (44, -196), (172, -196), (206, -206)],
        [(-138, 196), (44, 196), (44, 150), (196, 150), (196, 44), (196, -44), (196, -172), (206, -206)],
    ],
    'spaceport': [
        [(-196, 138), (-196, 80), (96, 80), (96, -196), (172, -196), (206, -206)],
        [(-196, 138), (-196, -134), (-186, -196), (-96, -196), (0, -196), (172, -196), (206, -206)],
        [(-138, 196), (0, 196), (96, 196), (186, 196), (196, 134), (196, 0), (196, -172), (206, -206)],
    ],
    # Canyon's passes are routed around its rocks (route() below) through these waypoints, so they wind
    'canyon': [
        [(-196, 138), (-196, 96), (-140, 60), (-120, 20), (-90, -2), (-30, -30), (40, -36), (100, -60), (130, -120), (172, -196), (206, -206)],
        [(-196, 138), (-196, 64), (-170, 20), (-196, -30), (-176, -60), (-196, -130), (-140, -196), (-60, -176), (20, -196), (100, -176), (172, -196), (206, -206)],
        [(-138, 196), (-64, 196), (-20, 176), (30, 196), (90, 176), (150, 196), (196, 140), (176, 60), (196, -20), (176, -100), (196, -172), (206, -206)],
    ],
}
ROUTED = {'canyon'}


def route(mid, pts, cover=(), water=False):
    """a path through the waypoints that keeps 6 m from every rock, wall and roadblock (A* on a 4 m grid),
    smoothed to straight runs where the way is clear; optionally around the added cover and across water
    only on bridges and ramps"""
    import heapq
    m = D['maps'][mid]
    solid = [o for o in m['obstacles'] + list(cover) + m['roadblocks'] if o.get('kind') != 'base_wall']
    dry = m['bridges'] + m['ramps']
    wet = lambda x, z: water and any(abs(x - w['x']) < w['w'] / 2 + 3 and abs(z - w['z']) < w['d'] / 2 + 3 for w in m['canals']) and \
        not any(abs(x - d['x']) < d['w'] / 2 - 2 and abs(z - d['z']) < d['d'] / 2 - 2 for d in dry)
    G = 4
    free = lambda x, z: all(box_gap(x, z, 5, 5, o) >= 0 for o in solid) and not wet(x, z)
    def snap(p):  # a waypoint inside something moves to the nearest free spot (the first and last stay: base gates)
        if free(*p):
            return p
        for rad in range(4, 60, 4):
            for k in range(16):
                t = k * math.pi / 8
                q = (round(p[0] + rad * math.cos(t)), round(p[1] + rad * math.sin(t)))
                if free(*q):
                    return q
        return p
    pts = [pts[0]] + [snap(p) for p in pts[1:-1]] + [pts[-1]]
    def clear(a, b):
        n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 2))
        return all(free(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n + 1))
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        if clear(a, b):
            out.append(b); continue
        sa, sb = (round(a[0] / G), round(a[1] / G)), (round(b[0] / G), round(b[1] / G))
        q, came, cost = [(0, sa)], {sa: None}, {sa: 0}
        while q:
            _, c = heapq.heappop(q)
            if c == sb:
                break
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                nb = (c[0] + dx, c[1] + dz)
                if abs(nb[0] * G) > 212 or abs(nb[1] * G) > 212 or (nb != sb and not free(nb[0] * G, nb[1] * G)):
                    continue
                nc = cost[c] + math.hypot(dx, dz)
                if nc < cost.get(nb, 1e9):
                    cost[nb], came[nb] = nc, c
                    heapq.heappush(q, (nc + math.hypot(sb[0] - nb[0], sb[1] - nb[1]), nb))
        path, c = [], sb
        while c is not None and c in came:
            path.append((c[0] * G, c[1] * G)); c = came[c]
        path = path[::-1][1:-1] + [b]
        # straighten: from each kept point, jump to the farthest point still in clear sight
        i, cur = 0, out[-1]
        while i < len(path):
            j = len(path) - 1
            while j > i and not clear(cur, path[j]):
                j -= 1
            cur = path[j]; out.append(cur); i = j + 1
    return out


def lanes_of(mid):
    """blue's and red's routes as point lists: the map's own, or the game's for Canals"""
    m = D['maps'][mid]
    if mid not in LANES:
        return [[(p['x'], p['z']) for p in l] for l in m['blueLanes']], [[(p['x'], p['z']) for p in l] for l in m['redLanes']]
    blue = [route(mid, lane) for lane in LANES[mid]] if mid in ROUTED else LANES[mid]
    return blue, [[(-x, -z) for x, z in lane] for lane in blue]


def corner_lanes(mid, cover):
    """the third (amber, south-west) and fourth (violet, north-east) corners' routes in a four-pilot room: blue's
    waypoints turned a quarter, then routed around everything on this map, crossing water only on bridges and ramps;
    violet's are amber's through the centre, like red's are blue's"""
    amber = [route(mid, [(-z, x) for x, z in lane], cover, water=True) for lane in lanes_of(mid)[0]]
    return amber, [[(-x, -z) for x, z in lane] for lane in amber]


CORNERS = [(-206, 206), (206, -206), (-206, -206), (206, 206)]


def seg_dist(px, pz, a, b):
    (ax, az), (bx, bz) = a, b
    dx, dz = bx - ax, bz - az
    t = 0 if dx == dz == 0 else max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)))
    return math.hypot(px - ax - t * dx, pz - az - t * dz)


def box_gap(x, z, hw, hd, o):
    """gap between a box at x,z (half sizes hw, hd) and rectangle o (x, z, w, d)"""
    gx = abs(x - o['x']) - hw - o['w'] / 2
    gz = abs(z - o['z']) - hd - o['d'] / 2
    return max(gx, gz)


def rot(x, z, k):
    for _ in range(k):
        x, z = z, -x
    return x, z


def plan(mid, rng):
    m = D['maps'][mid]
    segs = []
    for lanes in lanes_of(mid):
        for pts in lanes:
            segs += list(zip(pts, pts[1:]))
    for i, a in enumerate(CORNERS):
        for b in CORNERS[i + 1:]:
            segs.append((a, b))
        segs.append((a, (0, 0)))
    rects = [o for o in m['obstacles']] + [dict(o, w=o['w'], d=o['d']) for o in m['overpasses']] + m['roadblocks'] \
        + m['canals'] + m['bridges'] + m['ramps']
    points = [(s['x'], s['z'], 16) for s in m['initialStructures']] + [(c['x'], c['z'], 9) for c in m['crateSpawns']] \
        + [(h['x'], h['z'], 9) for h in m['hazards']] + [(p['x'], p['z'], 18) for p in m['spawnPoints']] \
        + [(c[0], c[1], 40) for c in CORNERS]
    for a in m['arenaHazards']:
        points += [(a['padX'], a['padZ'], 10), (a['switchX'], a['switchZ'], 8)]
        rects.append({'x': a['effectX'], 'z': a['effectZ'], 'w': a['effectW'], 'd': a['effectD']})

    placed = []

    def fits(x, z, hw, hd, lane_gap):
        if abs(x) + hw > LIMIT or abs(z) + hd > LIMIT:
            return False
        r = math.hypot(hw, hd)
        if any(seg_dist(x, z, a, b) < r + lane_gap for a, b in segs):
            return False
        if any(box_gap(x, z, hw, hd, o) < 8 for o in rects + placed):
            return False
        return all(math.hypot(x - px, z - pz) >= r + g for px, pz, g in points)

    def place(kind, w, h, d, lane_gap, tries=4000):
        for _ in range(tries):
            x, z = rng.uniform(-LIMIT, LIMIT), rng.uniform(-LIMIT, LIMIT)
            turn = rng.random() < 0.5
            ww, dd = (d, w) if turn else (w, d)
            copies = [rot(x, z, k) for k in range(4)]
            sizes = [(ww, dd) if k % 2 == 0 else (dd, ww) for k in range(4)]
            if all(fits(cx, cz, sw / 2, sd / 2, lane_gap) for (cx, cz), (sw, sd) in zip(copies, sizes)):
                for k, ((cx, cz), (sw, sd)) in enumerate(zip(copies, sizes)):
                    placed.append({'id': f'cv-{mid[:2]}-{len(placed)}', 'x': round(cx, 1), 'y': h / 2, 'z': round(cz, 1),
                                   'w': sw, 'h': h, 'd': sd, 'kind': kind})
                return True
        return False

    for count, choices in LAYOUTS[mid]:
        for _ in range(count):
            kind, w, h, d = rng.choice(choices)
            place(kind, w, h, d, lane_gap=9 if kind == 'barricade' else 13)
    return placed


def check_lanes(mid, cover):
    """every route must be clear of solid things, roadblocks and (outside bridges and ramps) water, 4 m either side"""
    m = D['maps'][mid]
    solid = m['obstacles'] + cover + m['roadblocks']
    dry = m['bridges'] + m['ramps']
    bad = []
    for side, lanes in zip(('blue', 'red', 'amber', 'violet'), lanes_of(mid) + corner_lanes(mid, cover)):
        for li, pts in enumerate(lanes):
            for (ax, az), (bx, bz) in zip(pts, pts[1:]):
                steps = max(1, int(math.hypot(bx - ax, bz - az) / 3))
                for k in range(steps + 1):
                    x, z = ax + (bx - ax) * k / steps, az + (bz - az) * k / steps
                    if any(box_gap(x, z, 4, 4, o) < 0 for o in solid if o.get('faction') is None or True):
                        hit = next(o for o in solid if box_gap(x, z, 4, 4, o) < 0)
                        # the lanes start and end inside the bases' own walls (gates): only report pieces outside them
                        if hit.get('kind') != 'base_wall':
                            bad.append((side, li, round(x), round(z), hit.get('id', hit.get('kind'))))
                    if any(abs(x - w['x']) < w['w'] / 2 and abs(z - w['z']) < w['d'] / 2 for w in m['canals']) and \
                            not any(abs(x - d['x']) < d['w'] / 2 and abs(z - d['z']) < d['d'] / 2 for d in dry):
                        bad.append((side, li, round(x), round(z), 'water'))
    seen, out = set(), []
    for b in bad:
        if b[4] + b[0] + str(b[1]) not in seen:
            seen.add(b[4] + b[0] + str(b[1])); out.append(b)
    return out


# each map's random seed for its cover layout (fixed numbers, so cover.json comes out the same every run)
COVER_SEED = {
    'ironworks': int('736563746f722d73696567652d636f7665722d69726f6e776f726b736afb170529e8035f7ace8ddf6574e7ab0b4b58fb563962a9281004015e5c6992aab003d51ccad343e3d6412e7819820596525d0d0fcf58a8153d06895073abff', 16),
    'canals': int('736563746f722d73696567652d636f7665722d63616e616c739017fa956fc79e0f9353e152222b7c859da4cc3db37fd8bb0fb826dcc5b1de83e3283a78e674acf883c7cba175a0322c77f6730f6d4512f61cab7db1542d354f', 16),
    'spaceport': int('736563746f722d73696567652d636f7665722d7370616365706f72748829fe38050f8095c3e2a5fffd87ca64135b0b77e0a2c860b94f4039d3db54b6d6dc5dccd3170a4e2c0c3b7e58ad4bcae6a37fecaaf4ce8da22a1f7053649692', 16),
    'canyon': int('736563746f722d73696567652d636f7665722d63616e796f6e9085de62023510ae1cddaf8e59e65bf19bbce3f29172f93adedc55d54d6fb709336710418a5507b6f1f9bd0ba4ee1fc99768cb9fd611edcda15cdd85290bed48', 16),
}

def main():
    out = {}
    for mid in D['maps']:
        cover = plan(mid, random.Random(COVER_SEED[mid]))
        entry = {'cover': cover}
        if mid in LANES:
            blue, red = lanes_of(mid)
            entry['blueLanes'] = [[{'x': x, 'z': z} for x, z in lane] for lane in blue]
            entry['redLanes'] = [[{'x': x, 'z': z} for x, z in lane] for lane in red]
        entry['cornerLanes'] = [[{'x': x, 'z': z} for x, z in lane] for side in corner_lanes(mid, cover) for lane in side]
        out[mid] = entry
        print(f'{mid}: {len(cover)} pieces', dict(__import__('collections').Counter(o['kind'] for o in cover)))
        for b in check_lanes(mid, cover):
            print('   route problem', b)
    (HERE / 'cover.json').write_text(json.dumps(out, indent=1) + '\n')
    if '--png' in sys.argv:
        draw(out, pathlib.Path(sys.argv[sys.argv.index('--png') + 1]))


def draw(out, folder):
    from PIL import Image, ImageDraw
    folder.mkdir(parents=True, exist_ok=True)
    S = 2
    P = lambda x, z: ((x + 240) * S, (z + 240) * S)
    for mid, entry in out.items():
        m, extra = D['maps'][mid], entry['cover']
        im = Image.new('RGB', (480 * S, 480 * S), (40, 38, 34))
        g = ImageDraw.Draw(im)
        for lanes, col in zip(lanes_of(mid) + corner_lanes(mid, extra), ((60, 140, 220), (220, 70, 70), (230, 170, 60), (150, 100, 200))):
            for lane in lanes:
                g.line([P(x, z) for x, z in lane], fill=col, width=14 * S // 2)
        for c in m['canals']:
            g.rectangle([P(c['x'] - c['w'] / 2, c['z'] - c['d'] / 2), P(c['x'] + c['w'] / 2, c['z'] + c['d'] / 2)], fill=(40, 90, 120))
        for o in m['obstacles']:
            g.rectangle([P(o['x'] - o['w'] / 2, o['z'] - o['d'] / 2), P(o['x'] + o['w'] / 2, o['z'] + o['d'] / 2)], fill=(150, 150, 150))
        for o in extra:
            col = (240, 170, 60) if o['kind'] != 'barricade' else (240, 230, 120)
            g.rectangle([P(o['x'] - o['w'] / 2, o['z'] - o['d'] / 2), P(o['x'] + o['w'] / 2, o['z'] + o['d'] / 2)], fill=col)
        for s in m['initialStructures']:
            x, z = P(s['x'], s['z'])
            g.ellipse([x - 6, z - 6, x + 6, z + 6], outline=(120, 230, 160), width=2)
        im.save(folder / f'{mid}.png')


if __name__ == '__main__':
    main()
