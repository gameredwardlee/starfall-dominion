/* 白刃戰：接舷後的艦內小隊戰
 * 方格地圖（走廊／艙室），與艦隊戰的六角格區隔。
 * 機制：掩體、艙門爆破與封鎖、破艙真空殺傷、奪取艦橋。
 */
(function () {
  'use strict';

  const { TROOP_CLASSES } = window.GAMEDATA;

  const T = {
    WALL: 0, FLOOR: 1, COVER: 2, DOOR: 3, BRIDGE: 4, AIRLOCK: 5, VACUUM: 6, HULL: 7
  };

  class Boarding {
    constructor(opts) {
      this.w = 13; this.h = 17;
      this.attackerSide = opts.attackerSide || 'player';
      this.defenderName = opts.defenderName || '敵艦';
      this.mode = opts.mode || 'assault';     // assault（我方攻） / defend（我方守）
      this.bonus = opts.bonus || 0;
      this.turn = 1;
      this.side = 'attacker';
      this.over = null;
      this.log = [];
      this.holdTurns = opts.holdTurns || 6;
      this._uid = 0;

      this.grid = [];
      this.doors = {};
      this._genShip(opts.seed || Math.floor(Math.random() * 99999));
      this.troops = [];
      this._spawn(opts);
      this._startTurn();
    }

    idx(x, y) { return y * this.w + x; }
    at(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return T.WALL;
      return this.grid[this.idx(x, y)];
    }
    set(x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.grid[this.idx(x, y)] = v; }

    /* 程序化生成艦內構造：中央主幹走廊 + 側艙 + 艦橋 + 氣閘 */
    _genShip(seed) {
      let s = seed >>> 0;
      const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

      this.grid = new Array(this.w * this.h).fill(T.WALL);

      const cx = Math.floor(this.w / 2);
      // 主幹走廊（縱向）
      for (let y = 1; y < this.h - 1; y++) {
        this.set(cx - 1, y, T.FLOOR); this.set(cx, y, T.FLOOR); this.set(cx + 1, y, T.FLOOR);
      }
      // 橫向支廊
      const branches = [3, 6, 9, 12];
      branches.forEach(by => {
        for (let x = 2; x < this.w - 2; x++) this.set(x, by, T.FLOOR);
        // 支廊端點艙室
        for (let dx of [-1, 1]) {
          const rx = dx < 0 ? 1 : this.w - 2;
          this.set(rx, by, T.FLOOR);
          this.set(rx, by - 1, rnd() > 0.5 ? T.COVER : T.FLOOR);
        }
      });
      // 艙門：支廊與主幹交會處
      branches.forEach(by => {
        [cx - 2, cx + 2].forEach(dx => {
          if (this.at(dx, by) === T.FLOOR) {
            this.set(dx, by, T.DOOR);
            this.doors[dx + ',' + by] = { hp: 40, open: false, sealed: false };
          }
        });
      });
      // 掩體（走廊中的管線/貨櫃）
      for (let i = 0; i < 14; i++) {
        const x = 1 + Math.floor(rnd() * (this.w - 2));
        const y = 2 + Math.floor(rnd() * (this.h - 4));
        if (this.at(x, y) === T.FLOOR) this.set(x, y, T.COVER);
      }
      // 艦橋（上方）
      for (let x = cx - 2; x <= cx + 2; x++) {
        for (let y = 1; y <= 2; y++) this.set(x, y, T.BRIDGE);
      }
      this.bridge = [];
      for (let x = cx - 2; x <= cx + 2; x++) for (let y = 1; y <= 2; y++) this.bridge.push(x + ',' + y);
      // 氣閘（下方，攻方進入點）
      for (let x = cx - 1; x <= cx + 1; x++) this.set(x, this.h - 2, T.AIRLOCK);
      // 外殼（可被工兵破壞 → 真空）
      for (let x = 0; x < this.w; x++) { this.set(x, 0, T.HULL); this.set(x, this.h - 1, T.HULL); }
      for (let y = 0; y < this.h; y++) { this.set(0, y, T.HULL); this.set(this.w - 1, y, T.HULL); }
    }

    _spawn(opts) {
      const cx = Math.floor(this.w / 2);
      const mk = (cls, side, x, y, name) => {
        const c = TROOP_CLASSES[cls];
        this.troops.push({
          id: 't' + (++this._uid), cls, side, name: name || c.name,
          hp: c.hp, maxHp: c.hp, atk: c.atk, rng: c.rng, mv: c.mv,
          x, y, mvLeft: 0, acted: false, dead: false,
          morale: 100
        });
      };

      // 攻方：自氣閘突入
      const aComp = opts.attackers || ['marine', 'marine', 'rifle', 'sapper', 'officer'];
      const aStart = [[cx, this.h - 2], [cx - 1, this.h - 2], [cx + 1, this.h - 2], [cx, this.h - 3], [cx - 1, this.h - 3]];
      aComp.forEach((cls, i) => {
        const p = aStart[i] || aStart[0];
        mk(cls, 'attacker', p[0], p[1]);
      });
      // 突擊加成
      if (this.bonus > 0) {
        this.troops.filter(t => t.side === 'attacker').forEach(t => {
          t.hp = t.maxHp = Math.round(t.maxHp * (1 + 0.12 * this.bonus));
          t.morale = Math.min(120, t.morale + 20 * this.bonus);
        });
      }

      // 守方：艦橋與走廊
      const dComp = opts.defenders || ['guard', 'guard', 'rifle', 'marine', 'officer'];
      const dStart = [[cx, 2], [cx - 2, 2], [cx + 2, 2], [cx, 5], [cx + 1, 1]];
      dComp.forEach((cls, i) => {
        const p = dStart[i] || dStart[0];
        mk(cls, 'defender', p[0], p[1]);
      });
      if (opts.defenderBonus) {
        Object.values(this.doors).forEach(d => { d.hp = Math.round(d.hp * 1.5); });
      }
    }

    /* 我方 = 視 mode 而定 */
    mySide() { return this.mode === 'assault' ? 'attacker' : 'defender'; }
    foeSide() { return this.mode === 'assault' ? 'defender' : 'attacker'; }

    troopAt(x, y) { return this.troops.find(t => !t.dead && t.x === x && t.y === y); }
    livingOf(side) { return this.troops.filter(t => !t.dead && t.side === side); }

    passable(x, y) {
      const v = this.at(x, y);
      if (v === T.WALL || v === T.HULL) return false;
      if (v === T.DOOR) {
        const d = this.doors[x + ',' + y];
        return d && d.open;
      }
      return true;
    }

    moveCost(x, y) {
      if (!this.passable(x, y)) return null;
      if (this.troopAt(x, y)) return null;
      const v = this.at(x, y);
      if (v === T.COVER) return 2;
      if (v === T.VACUUM) return 2;
      return 1;
    }

    reachable(t) {
      if (t.acted) return {};
      const dist = { [t.x + ',' + t.y]: 0 };
      const q = [{ x: t.x, y: t.y, c: 0 }];
      while (q.length) {
        q.sort((a, b) => a.c - b.c);
        const cur = q.shift();
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const nx = cur.x + dx, ny = cur.y + dy;
          const c = this.moveCost(nx, ny);
          if (c === null) return;
          const nc = cur.c + c;
          if (nc > t.mvLeft) return;
          const k = nx + ',' + ny;
          if (!(k in dist) || nc < dist[k]) { dist[k] = nc; q.push({ x: nx, y: ny, c: nc }); }
        });
      }
      return dist;
    }

    /* 視線：直線上不得有牆或關閉艙門 */
    los(ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay;
      const n = Math.max(Math.abs(dx), Math.abs(dy));
      if (n === 0) return true;
      for (let i = 1; i < n; i++) {
        const x = Math.round(ax + dx * i / n), y = Math.round(ay + dy * i / n);
        const v = this.at(x, y);
        if (v === T.WALL || v === T.HULL) return false;
        if (v === T.DOOR && !(this.doors[x + ',' + y] || {}).open) return false;
      }
      return true;
    }

    dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

    canAttack(t, target) {
      if (t.acted || t.dead || target.dead) return false;
      if (t.side === target.side) return false;
      if (this.dist(t, target) > t.rng) return false;
      return this.los(t.x, t.y, target.x, target.y);
    }
    attackTargets(t) { return this.troops.filter(x => !x.dead && this.canAttack(t, x)); }

    attack(t, target) {
      if (!this.canAttack(t, target)) return null;
      let dmg = t.atk;
      // 掩體
      if (this.at(target.x, target.y) === T.COVER) dmg *= 0.65;
      if (target.cls === 'guard' && this.at(target.x, target.y) === T.COVER) dmg *= 0.8;
      // 近身：槍兵被貼身受罰
      if (this.dist(t, target) === 1 && target.cls === 'rifle') dmg *= 1.35;
      if (this.dist(t, target) === 1 && t.cls === 'marine') dmg *= 1.25;
      // 指揮官光環
      if (this._hasOfficerNear(t)) dmg *= 1.12;
      dmg = Math.max(1, Math.round(dmg * (0.85 + Math.random() * 0.3)));
      target.hp -= dmg;
      t.acted = true; t.mvLeft = 0;

      const res = { dmg, target, attacker: t, killed: false };
      if (target.hp <= 0) {
        target.hp = 0; target.dead = true; res.killed = true;
        this.logMsg(`${target.name} 被擊倒。`, 'kill');
        if (target.cls === 'officer') {
          this.livingOf(target.side).forEach(x => { x.morale = Math.max(0, x.morale - 25); });
          this.logMsg(`指揮官倒下——全隊士氣動搖。`, 'rout');
        }
      } else {
        this.logMsg(`${t.name} 命中 ${target.name}（${dmg}）。`, 'hit');
      }
      this._checkOver();
      return res;
    }

    _hasOfficerNear(t) {
      return this.troops.some(o => !o.dead && o.side === t.side && o.cls === 'officer'
        && this.dist(o, t) <= 1 && o !== t);
    }

    /* 艙門：工兵爆破 / 封鎖；其他兵種可射擊破壞 */
    doorActions(t) {
      const out = [];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const k = (t.x + dx) + ',' + (t.y + dy);
        if (this.doors[k]) out.push({ key: k, door: this.doors[k], x: t.x + dx, y: t.y + dy });
      });
      return out;
    }

    breachDoor(t, key) {
      const d = this.doors[key];
      if (!d || t.acted || d.open) return false;
      const power = t.cls === 'sapper' ? 999 : t.atk;
      d.hp -= power;
      t.acted = true; t.mvLeft = 0;
      if (d.hp <= 0) {
        d.open = true; d.sealed = false;
        this.logMsg(t.cls === 'sapper' ? '工兵炸開了艙門。' : '艙門被擊毀。', 'info');
      } else {
        this.logMsg(`艙門受損（剩餘 ${d.hp}）。`, 'info');
      }
      return true;
    }

    sealDoor(t, key) {
      const d = this.doors[key];
      if (!d || t.acted || t.cls !== 'sapper') return false;
      d.open = false; d.sealed = true; d.hp = Math.max(d.hp, 60);
      t.acted = true; t.mvLeft = 0;
      this.logMsg('艙門已焊死封鎖。', 'info');
      return true;
    }

    /* 破艙：工兵炸開外殼 → 該走廊段真空化，範圍內單位受重傷 */
    breachHull(t) {
      if (t.cls !== 'sapper' || t.acted) return false;
      let hullAdj = null;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        if (this.at(t.x + dx, t.y + dy) === T.HULL) hullAdj = { x: t.x + dx, y: t.y + dy };
      });
      if (!hullAdj) return false;

      t.acted = true; t.mvLeft = 0;
      this.logMsg('外殼被炸穿——艙段失壓！', 'rout');

      // 以破口為中心 2 格內：真空化並造成傷害
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const x = hullAdj.x + dx, y = hullAdj.y + dy;
          if (Math.abs(dx) + Math.abs(dy) > 2) continue;
          const v = this.at(x, y);
          if (v === T.FLOOR || v === T.COVER) this.set(x, y, T.VACUUM);
          const occ = this.troopAt(x, y);
          if (occ) {
            const d = Math.max(1, Math.round(28 - (Math.abs(dx) + Math.abs(dy)) * 7));
            occ.hp -= d;
            if (occ.hp <= 0) { occ.hp = 0; occ.dead = true; this.logMsg(`${occ.name} 被吸出艦外。`, 'kill'); }
          }
        }
      }
      this._checkOver();
      return true;
    }

    moveTroop(t, x, y) {
      if (t.acted) return false;
      const reach = this.reachable(t);
      const k = x + ',' + y;
      if (!(k in reach)) return false;
      t.x = x; t.y = y;
      t.mvLeft -= reach[k];
      // 真空區持續傷害
      if (this.at(x, y) === T.VACUUM) {
        t.hp -= 6;
        if (t.hp <= 0) { t.hp = 0; t.dead = true; this.logMsg(`${t.name} 在失壓艙段中倒下。`, 'kill'); }
      }
      return true;
    }

    hold(t) {
      t.acted = true; t.mvLeft = 0;
      t.morale = Math.min(120, t.morale + 10);
    }

    _startTurn() {
      this.troops.forEach(t => {
        if (t.dead) return;
        t.acted = false;
        t.mvLeft = t.side === this.side ? t.mv : 0;
      });
    }

    endTurn() {
      if (this.over) return;
      this.side = this.side === 'attacker' ? 'defender' : 'attacker';
      if (this.side === 'attacker') this.turn++;
      this._startTurn();
      this._checkOver();
    }

    bridgeHeldBy() {
      const occ = this.bridge.map(k => {
        const [x, y] = k.split(',').map(Number);
        return this.troopAt(x, y);
      }).filter(Boolean);
      if (!occ.length) return null;
      const a = occ.filter(t => t.side === 'attacker').length;
      const d = occ.filter(t => t.side === 'defender').length;
      if (a > 0 && d === 0) return 'attacker';
      if (d > 0 && a === 0) return 'defender';
      return null;
    }

    _checkOver() {
      if (this.over) return;
      const att = this.livingOf('attacker'), def = this.livingOf('defender');
      if (!att.length) { this.over = this.mode === 'assault' ? 'lose' : 'win'; return; }
      if (!def.length) { this.over = this.mode === 'assault' ? 'win' : 'lose'; return; }
      // 攻方佔領艦橋即勝
      if (this.bridgeHeldBy() === 'attacker') {
        this.over = this.mode === 'assault' ? 'win' : 'lose'; return;
      }
      // 超過回合數 → 守方勝
      if (this.turn > this.holdTurns) {
        this.over = this.mode === 'assault' ? 'lose' : 'win';
      }
    }

    logMsg(text, kind) {
      this.log.push({ text, kind: kind || 'info' });
      if (this.log.length > 60) this.log.shift();
    }

    /* ── AI ───────────────────────────── */
    /* 預設操作敵方；可指定陣營以供自動戰鬥模式代打我方 */
    aiStep(side) {
      side = side || this.foeSide();
      const enemyOf = side === 'attacker' ? 'defender' : 'attacker';
      if (this.side !== side) return false;
      const actors = this.troops.filter(t => !t.dead && t.side === side && !t.acted);
      if (!actors.length) return false;
      const t = actors[0];
      const foes = this.livingOf(enemyOf);
      if (!foes.length) { t.acted = true; return true; }

      // 可攻擊 → 打最脆的
      const tg = this.attackTargets(t);
      if (tg.length) {
        tg.sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
        this.attack(t, tg[0]);
        return true;
      }

      // 工兵：優先炸門開路（攻方）
      if (t.cls === 'sapper' && side === 'attacker') {
        const da = this.doorActions(t).filter(d => !d.door.open);
        if (da.length) { this.breachDoor(t, da[0].key); return true; }
      }

      // 守方固守艦橋
      let goal;
      if (side === 'defender') {
        const held = this.bridgeHeldBy();
        if (held === 'attacker' || this.troops.some(x => !x.dead && x.side === 'attacker' && x.y <= 4)) {
          const [bx, by] = this.bridge[Math.floor(this.bridge.length / 2)].split(',').map(Number);
          goal = { x: bx, y: by };
        } else {
          let nd = Infinity; goal = foes[0];
          foes.forEach(f => { const d = this.dist(t, f); if (d < nd) { nd = d; goal = f; } });
        }
      } else {
        const [bx, by] = this.bridge[Math.floor(this.bridge.length / 2)].split(',').map(Number);
        goal = { x: bx, y: by };
      }

      const reach = this.reachable(t);
      let best = null, bs = -Infinity;
      Object.keys(reach).forEach(k => {
        const [x, y] = k.split(',').map(Number);
        let s = -(Math.abs(x - goal.x) + Math.abs(y - goal.y)) * 10;
        if (this.at(x, y) === T.COVER) s += 12;
        if (this.at(x, y) === T.VACUUM) s -= 30;
        // 想辦法進入射程
        foes.forEach(f => {
          const d = Math.abs(x - f.x) + Math.abs(y - f.y);
          if (d <= t.rng && this.los(x, y, f.x, f.y)) s += 45;
        });
        if (s > bs) { bs = s; best = { x, y }; }
      });
      if (best && !(best.x === t.x && best.y === t.y)) this.moveTroop(t, best.x, best.y);

      const tg2 = this.attackTargets(t);
      if (tg2.length) { tg2.sort((a, b) => a.hp - b.hp); this.attack(t, tg2[0]); }
      else t.acted = true;
      return true;
    }
  }

  window.Boarding = Boarding;
  window.BTILE = T;
})();
