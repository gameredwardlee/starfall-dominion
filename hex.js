/* 六角格座標系統（axial coordinates, pointy-top）
 * q = 行方向, r = 斜列方向。相鄰方向索引 0..5 依序為：
 * 0:東 1:東南 2:西南 3:西 4:西北 5:東北
 */
(function () {
  'use strict';

  const DIRS = [
    { q: +1, r: 0 }, { q: +1, r: -1 }, { q: 0, r: -1 },
    { q: -1, r: 0 }, { q: -1, r: +1 }, { q: 0, r: +1 }
  ];

  const DIR_NAMES = ['東', '東北', '西北', '西', '西南', '東南'];

  function key(q, r) { return q + ',' + r; }
  function parseKey(k) { const p = k.split(','); return { q: +p[0], r: +p[1] }; }

  function add(a, b) { return { q: a.q + b.q, r: a.r + b.r }; }
  function sub(a, b) { return { q: a.q - b.q, r: a.r - b.r }; }
  function eq(a, b) { return a.q === b.q && a.r === b.r; }

  function neighbor(h, dir) { return add(h, DIRS[((dir % 6) + 6) % 6]); }

  function neighbors(h) { return DIRS.map(d => add(h, d)); }

  /* 立方座標距離 */
  function distance(a, b) {
    const dq = a.q - b.q, dr = a.r - b.r;
    return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
  }

  /* 由 a 指向 b 的主要方向索引（0..5）；同格回傳 -1
   * 像素角度以 toPixel 的實際比例計算（x = √3·(q + r/2), y = 1.5·r），
   * 畫面 y 軸向下，故角度順時針遞增；DIRS 的排列方向相反，需反轉。
   */
  function directionTo(a, b) {
    if (eq(a, b)) return -1;
    const d = sub(b, a);
    const px = Math.sqrt(3) * (d.q + d.r / 2);
    const py = 1.5 * d.r;
    let ang = Math.atan2(py, px) * 180 / Math.PI;
    if (ang < 0) ang += 360;
    const bucket = Math.round(ang / 60) % 6;
    return (6 - bucket) % 6;
  }

  /* 兩個朝向之間的夾角差（0=正面, 1=斜前, 2=斜後, 3=正背） */
  function facingDelta(facing, incomingDir) {
    let d = Math.abs((((incomingDir - facing) % 6) + 6) % 6);
    if (d > 3) d = 6 - d;
    return d;
  }

  /* 攻擊面向分類：front / flank / rear
   * attackerDir = 由防守方指向攻擊方的方向
   */
  function hitFacet(defenderFacing, attackerDir) {
    const d = facingDelta(defenderFacing, attackerDir);
    if (d === 0) return 'front';
    if (d === 3) return 'rear';
    return d === 1 ? 'front-quarter' : 'flank';
  }

  /* 半徑 n 的範圍 */
  function range(center, n) {
    const out = [];
    for (let dq = -n; dq <= n; dq++) {
      const lo = Math.max(-n, -dq - n), hi = Math.min(n, -dq + n);
      for (let dr = lo; dr <= hi; dr++) out.push({ q: center.q + dq, r: center.r + dr });
    }
    return out;
  }

  /* 環（恰好距離 n） */
  function ring(center, n) {
    if (n === 0) return [{ q: center.q, r: center.r }];
    const out = [];
    let h = add(center, { q: DIRS[4].q * n, r: DIRS[4].r * n });
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < n; j++) { out.push({ q: h.q, r: h.r }); h = neighbor(h, i); }
    }
    return out;
  }

  /* 直線插值（用於射線／視線） */
  function lerp(a, b, t) { return a + (b - a) * t; }
  function cubeRound(x, y, z) {
    let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
    const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
    if (dx > dy && dx > dz) rx = -ry - rz;
    else if (dy > dz) ry = -rx - rz;
    else rz = -rx - ry;
    return { q: rx, r: rz };
  }
  function lineTo(a, b) {
    const N = distance(a, b);
    if (N === 0) return [{ q: a.q, r: a.r }];
    const ax = a.q, az = a.r, ay = -ax - az;
    const bx = b.q, bz = b.r, by = -bx - bz;
    const out = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      out.push(cubeRound(lerp(ax, bx, t), lerp(ay, by, t), lerp(az, bz, t)));
    }
    return out;
  }

  /* 像素轉換（pointy-top） */
  function toPixel(h, size) {
    return {
      x: size * Math.sqrt(3) * (h.q + h.r / 2),
      y: size * 1.5 * h.r
    };
  }
  function fromPixel(x, y, size) {
    const q = (Math.sqrt(3) / 3 * x - y / 3) / size;
    const r = (2 / 3 * y) / size;
    return cubeRound(q, -q - r, r);
  }

  /* 角點（繪製用） */
  function corners(h, size) {
    const c = toPixel(h, size), pts = [];
    for (let i = 0; i < 6; i++) {
      const ang = Math.PI / 180 * (60 * i - 90);
      pts.push({ x: c.x + size * Math.cos(ang), y: c.y + size * Math.sin(ang) });
    }
    return pts;
  }

  /* A* 尋路，costFn(hex) 回傳移動成本，null/Infinity 表示不可通行 */
  function findPath(start, goal, costFn, maxCost) {
    const startK = key(start.q, start.r), goalK = key(goal.q, goal.r);
    const frontier = [{ h: start, pri: 0 }];
    const cameFrom = { [startK]: null };
    const costSoFar = { [startK]: 0 };

    while (frontier.length) {
      frontier.sort((a, b) => a.pri - b.pri);
      const cur = frontier.shift();
      const curK = key(cur.h.q, cur.h.r);
      if (curK === goalK) break;
      for (const nb of neighbors(cur.h)) {
        const c = costFn(nb);
        if (c === null || c === undefined || !isFinite(c)) continue;
        const nk = key(nb.q, nb.r);
        const nc = costSoFar[curK] + c;
        if (maxCost !== undefined && nc > maxCost) continue;
        if (!(nk in costSoFar) || nc < costSoFar[nk]) {
          costSoFar[nk] = nc;
          cameFrom[nk] = cur.h;
          frontier.push({ h: nb, pri: nc + distance(nb, goal) });
        }
      }
    }
    if (!(goalK in cameFrom)) return null;
    const path = [];
    let c = goal;
    while (c) { path.unshift(c); c = cameFrom[key(c.q, c.r)]; }
    return { path, cost: costSoFar[goalK] };
  }

  /* 可達範圍（Dijkstra, 回傳 key -> cost） */
  function reachable(start, budget, costFn) {
    const startK = key(start.q, start.r);
    const dist = { [startK]: 0 };
    const q = [{ h: start, c: 0 }];
    while (q.length) {
      q.sort((a, b) => a.c - b.c);
      const cur = q.shift();
      for (const nb of neighbors(cur.h)) {
        const c = costFn(nb);
        if (c === null || c === undefined || !isFinite(c)) continue;
        const nc = cur.c + c;
        if (nc > budget) continue;
        const nk = key(nb.q, nb.r);
        if (!(nk in dist) || nc < dist[nk]) { dist[nk] = nc; q.push({ h: nb, c: nc }); }
      }
    }
    return dist;
  }

  window.Hex = {
    DIRS, DIR_NAMES, key, parseKey, add, sub, eq, neighbor, neighbors,
    distance, directionTo, facingDelta, hitFacet, range, ring, lineTo,
    toPixel, fromPixel, corners, findPath, reachable
  };
})();
