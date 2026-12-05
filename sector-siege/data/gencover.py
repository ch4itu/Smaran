#!/usr/bin/env python3
"""Writes sector-siege/data/cover.json: new solid cover for each map, in that map's own setting.

The original maps hold about 16 pieces each on a 480 m square, so they read as open and plain. This adds buildings and
low cover walls of the kinds each map already draws (an industrial district, a harbour, a spaceport, a canyon), placed
with four-fold rotational symmetry so every base in a 4-pilot match gets the same terrain. Nothing is placed where it
would change how the game plays out: pieces keep clear of the squads' lanes and roads, of the straight lines between
bases (where some squads drive), of turrets, outposts, crates, hazards, spawns, water, ramps and overpasses.

The page reads cover.json (build.py puts it in SS_COVER; options.js adds the pieces to the maps before the game
starts) and so does the arena program (genmaps.py adds them to maps.rs), so a wall blocks shots in both.
usage: python3 sector-siege/data/gencover.py [--png DIR]
"""
import json, math, pathlib, random, sys

HERE = pathlib.Path(__file__).resolve().parent
D = json.loads((HERE / 'game-data.json').read_text())
LIMIT = 214  # keep inside the outer wall

# what each setting is built from: (kind, w, h, d), the first ones are the big landmarks
THEMES = {
    'ironworks': [('compound', 18, 11, 14), ('substation', 14, 9, 12), ('silo', 12, 14, 12), ('containers', 14, 7.2, 10),
                  ('relay', 10, 7.2, 10)],
    'canals': [('containers', 14, 7.2, 10), ('crane', 12, 15, 12), ('compound', 16, 9, 12), ('containers', 10, 7.2, 14),
               ('substation', 12, 8, 12)],
    'spaceport': [('shuttle', 18, 6, 12), ('silo', 12, 14, 12), ('relay', 10, 7.2, 10), ('containers', 14, 7.2, 10),
                  ('shuttle', 14, 5, 10)],
    'canyon': [('canyon_rock', 16, 14, 14), ('canyon_rock', 12, 10, 18), ('canyon_rock', 18, 12, 12), ('substation', 12, 8, 12),
               ('canyon_rock', 10, 16, 10)],
}
WALL = ('barricade', 10, 2.8, 2.2)  # low cover: blocks shots, a mech can not walk through it
LANDMARKS, WALLS = 5, 6             # per quarter; each is placed four times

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
    for lanes in (m['blueLanes'], m['redLanes']):
        for lane in lanes:
            pts = [(p['x'], p['z']) for p in lane]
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

    theme = THEMES[mid]
    for i in range(LANDMARKS):
        place(*theme[i % len(theme)], lane_gap=14)
    for _ in range(WALLS):
        place(*WALL, lane_gap=9)
    return placed


def main():
    out = {}
    for mid in D['maps']:
        out[mid] = plan(mid, random.Random(f'sector-siege-cover-{mid}'))
        print(f'{mid}: {len(out[mid])} pieces ({sum(o["kind"] != "barricade" for o in out[mid])} buildings)')
    (HERE / 'cover.json').write_text(json.dumps(out, indent=1) + '\n')
    if '--png' in sys.argv:
        draw(out, pathlib.Path(sys.argv[sys.argv.index('--png') + 1]))


def draw(out, folder):
    from PIL import Image, ImageDraw
    folder.mkdir(parents=True, exist_ok=True)
    S = 2
    P = lambda x, z: ((x + 240) * S, (z + 240) * S)
    for mid, extra in out.items():
        m = D['maps'][mid]
        im = Image.new('RGB', (480 * S, 480 * S), (40, 38, 34))
        g = ImageDraw.Draw(im)
        for lanes, col in ((m['blueLanes'], (60, 140, 220)), (m['redLanes'], (220, 70, 70))):
            for lane in lanes:
                g.line([P(p['x'], p['z']) for p in lane], fill=col, width=14 * S // 2)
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
