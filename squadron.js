/* 空戰（戰鬥機 vs 戰鬥機）
 *
 * 與另外兩種戰鬥的區別在於「動量」：戰機每回合必須向前推進，無法原地停留，
 * 且每回合可轉向的角度有限。因此勝負取決於能否繞到對方後方並咬住不放，
 * 而不是像艦隊戰那樣選位置、或像白刃戰那樣爭奪走廊。
 */
(function () {
  'use strict';

  /* 八方位：0 = 東，順時針 */
  const D8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const D8_NAME = ['東', '東南', '南', '西南', '西', '西北', '北', '東北'];

  function angDiff(a, b) {
    let d = Math.abs(((a - b) % 8 + 8) % 8);
    return d > 4 ? 8 - d : d;
  }

  class Dogfight {
    constructor(opts) {
      opts = opts || {};
      this.w = 13; this.h = 13;
      this.mode = opts.mode || 'assault';     // assault：我方為攻方
      this.turn = 1;
      this.maxTurns = opts.maxTurns || 8;
      this.firstSide = opts.firstSide || 'player';
      this.side = this.firstSide;
      this.over = null;
      this.log = [];
      this.fighters = [];
      this._uid = 0;
      this.lastShot = null;
      this.pending = [];   // 本回合登記的命中，於回合結束時同時生效

      const F = window.GAMEDATA.FIGHTER_CLASSES;
      const mk = (cls, side, x, y, facing) => {
        const c = F[cls];
        this.fighters.push({
          id: 'f' + (++this._uid), cls, side,
          name: c.name + ' ' + String.fromCharCode(64 + this._uid),
          hp: c.hp, maxHp: c.hp, atk: c.atk, rng: c.rng,
          spdMin: c.spd[0], spdMax: c.spd[1], turnLimit: c.turn,
          x, y, facing, acted: false, moved: false, dead: false
        });
      };

      const mine = opts.player || ['interceptor', 'attacker', 'heavy'];
      const foe = opts.enemy || ['interceptor', 'attacker', 'heavy'];
      mine.forEach((c, i) => mk(c, 'player', 1 + i, this.h - 2 - i, 7));   // 自左下向東北進場
      foe.forEach((c, i) => mk(c, 'enemy', this.w - 2 - i, 1 + i, 3));     // 自右上向西南進場

      this._startTurn();
    }

    inBounds(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
    at(x, y) { return this.fighters.find(f => !f.dead && f.x === x && f.y === y); }
    livingOf(side) { return this.fighters.filter(f => !f.dead && f.side === side); }
    foeOf(side) { return side === 'player' ? 'enemy' : 'player'; }

    /* 合法機動：在轉向上限內改變航向，並沿新航向前進 spdMin..spdMax 格 */
    moves(f) {
      if (f.acted || f.dead) return [];
      const out = [];
      for (let dt = -f.turnLimit; dt <= f.turnLimit; dt++) {
        const nf = ((f.facing + dt) % 8 + 8) % 8;
        const [dx, dy] = D8[nf];
        for (let d = f.spdMin; d <= f.spdMax; d++) {
          const nx = f.x + dx * d, ny = f.y + dy * d;
          if (!this.inBounds(nx, ny)) continue;
          // 路徑上不得穿越其他戰機
          let blocked = false;
          for (let s = 1; s <= d; s++) {
            const occ = this.at(f.x + dx * s, f.y + dy * s);
            if (occ && occ !== f) { blocked = true; break; }
          }
          if (blocked) continue;
          out.push({ x: nx, y: ny, facing: nf, dist: d, turnCost: Math.abs(dt) });
        }
      }
      return out;
    }

    /* 射界：目標必須落在機首 ±1 方位、射程內 */
    canShoot(f, t) {
      if (f.dead || t.dead || f.side === t.side) return false;
      if (!f.moved) return false;        // 必須先完成本回合機動才能開火
      if (this.turn <= 1) return false;  // 首回合為接敵機動，雙方皆不開火
      const dx = t.x - f.x, dy = t.y - f.y;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      if (dist === 0 || dist > f.rng) return false;
      const dir = this.dirOf(dx, dy);
      if (dir < 0) return false;
      return angDiff(dir, f.facing) <= 1;
    }

    /* 由位移求八方位；非八方向則回傳 -1 */
    dirOf(dx, dy) {
      const sx = Math.sign(dx), sy = Math.sign(dy);
      if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return -1;
      return D8.findIndex(d => d[0] === sx && d[1] === sy);
    }

    targetsFor(f) { return this.fighters.filter(t => !t.dead && this.canShoot(f, t)); }

    /* 咬尾判定：攻擊方位於目標後方 ±1 方位 → 傷害加成 */
    aspectOf(f, t) {
      const dir = this.dirOf(f.x - t.x, f.y - t.y);
      if (dir < 0) return 'side';
      const d = angDiff(dir, t.facing);
      if (d >= 3) return 'rear';      // 攻擊方在目標尾後
      if (d <= 1) return 'head';      // 正面對衝
      return 'side';
    }

    shoot(f, t) {
      if (!this.canShoot(f, t)) return null;
      const aspect = this.aspectOf(f, t);
      const mult = aspect === 'rear' ? 2.2 : aspect === 'head' ? 1.0 : 1.45;
      const dist = Math.max(Math.abs(t.x - f.x), Math.abs(t.y - f.y));
      let dmg = f.atk * mult * (dist === 1 ? 1.15 : 1);
      dmg = Math.max(1, Math.round(dmg * (0.85 + Math.random() * 0.3)));
      f.acted = true;

      const res = {
        dmg, aspect, attacker: f, target: t, killed: false,
        aspectLabel: aspect === 'rear' ? '咬尾' : aspect === 'head' ? '對衝' : '側擊'
      };
      // 傷害不立即生效：登記下來，待雙方都行動完畢後同時結算，
      // 否則先行動的一方可以在對手還擊前就將其擊落，形成壓倒性的先手優勢。
      this.pending.push({ t, dmg });
      this.logMsg(`${f.name} ${res.aspectLabel}命中 ${t.name}（${dmg}）。`, 'hit');
      this.lastShot = res;
      return res;
    }

    move(f, m) {
      if (f.acted || f.dead || f.moved) return false;
      f.x = m.x; f.y = m.y; f.facing = m.facing;
      f.moved = true;
      return true;
    }

    /* 機動後若無射擊機會則結束該機行動 */
    finish(f) { f.acted = true; }

    _startTurn() {
      this.fighters.forEach(f => {
        if (f.dead) return;
        f.acted = f.side !== this.side;
        f.moved = false;
      });
    }

    /* 一個完整回合（雙方各行動一次）結束時，統一結算登記的傷害 */
    _resolvePending() {
      this.pending.forEach(p => {
        if (p.t.dead) return;
        p.t.hp -= p.dmg;
        if (p.t.hp <= 0) {
          p.t.hp = 0; p.t.dead = true;
          this.logMsg(`${p.t.name} 被擊落。`, 'kill');
        }
      });
      this.pending = [];
    }

    endTurn() {
      if (this.over) return;
      this._half = (this._half || 0) + 1;
      if (this._half % 2 === 0) {
        // 一個完整回合（雙方各動一次）結束：結算傷害，並交替主動權。
        // 先機動的一方具有明顯優勢，固定由同一方先動會讓對戰失去公平性。
        this.turn++;
        this._resolvePending();
        this.firstSide = this.firstSide === 'player' ? 'enemy' : 'player';
        this.side = this.firstSide;
      } else {
        this.side = this.side === 'player' ? 'enemy' : 'player';
      }
      this._startTurn();
      this._checkOver();
    }

    _checkOver() {
      if (this.over) return;
      const p = this.livingOf('player'), e = this.livingOf('enemy');
      if (!p.length) { this.over = 'lose'; return; }
      if (!e.length) { this.over = 'win'; return; }
      if (this.turn > this.maxTurns) {
        // 時限到：比總殘存戰力，嚴格較高者才算贏下空域
        const hp = (arr) => arr.reduce((a, f) => a + f.hp, 0);
        this.over = hp(p) > hp(e) ? 'win' : 'lose';
      }
    }

    logMsg(text, kind) {
      this.log.push({ text, kind: kind || 'info' });
      if (this.log.length > 50) this.log.shift();
    }

    /* ── AI ─────────────────────────────
     * 優先咬尾：在所有合法機動中，挑選能取得射擊機會且佔位最佳者。
     */
    aiStep(side) {
      side = side || 'enemy';
      if (this.side !== side) return false;
      const actors = this.fighters.filter(f => !f.dead && f.side === side && !f.acted);
      if (!actors.length) return false;
      const f = actors[0];
      const foes = this.livingOf(this.foeOf(side));
      if (!foes.length) { f.acted = true; return true; }

      // 戰機不能停留：一律先評估機動選項，射擊是機動之後的結果
      const opts = this.moves(f);
      if (!opts.length) { f.acted = true; return true; }
      const scored = [];
      opts.forEach(m => {
        const probe = { x: m.x, y: m.y, facing: m.facing, rng: f.rng, side: f.side, dead: false };
        let s = 0;
        foes.forEach(t => {
          const dx = t.x - m.x, dy = t.y - m.y;
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          const dir = this.dirOf(dx, dy);
          // 能射擊
          if (dir >= 0 && dist <= f.rng && angDiff(dir, m.facing) <= 1) {
            const back = this.dirOf(m.x - t.x, m.y - t.y);
            const rear = back >= 0 && angDiff(back, t.facing) >= 3;
            s += rear ? 160 : 90;
            s += (1 - t.hp / t.maxHp) * 50;
          }
          // 接近並朝向目標尾後
          s -= dist * 6;
          const toT = this.dirOf(dx, dy);
          if (toT >= 0) s -= angDiff(toT, m.facing) * 7;
          // 避免停在對方火線正前方
          const tToMe = this.dirOf(m.x - t.x, m.y - t.y);
          if (tToMe >= 0 && angDiff(tToMe, t.facing) <= 1 && dist <= t.rng) s -= 70;
        });
        s -= m.turnCost * 3;
        scored.push({ m, s });
      });

      // 以 softmax 於前幾名中抽樣，而非固定取最高分：
      // 完全決定論的選擇會讓同一組初始配置每次都走出相同的戰局。
      scored.sort((a, b) => b.s - a.s);
      const top = scored.slice(0, Math.min(5, scored.length));
      const peak = top.length ? top[0].s : 0;
      const temp = 22;
      const wts = top.map(o => Math.exp((o.s - peak) / temp));
      const sum = wts.reduce((a, b) => a + b, 0);
      let roll = Math.random() * sum, best = top.length ? top[0].m : null;
      for (let i = 0; i < top.length; i++) {
        roll -= wts[i];
        if (roll <= 0) { best = top[i].m; break; }
      }

      if (best) this.move(f, best);
      const after = this.targetsFor(f);
      if (after.length) {
        after.sort((a, b) => {
          const va = (this.aspectOf(f, a) === 'rear' ? 2.2 : this.aspectOf(f, a) === 'side' ? 1.45 : 1)
            * (1 - a.hp / a.maxHp + 0.5);
          const vb = (this.aspectOf(f, b) === 'rear' ? 2.2 : this.aspectOf(f, b) === 'side' ? 1.45 : 1)
            * (1 - b.hp / b.maxHp + 0.5);
          return vb - va;
        });
        this.shoot(f, after[0]);
      } else f.acted = true;
      return true;
    }
  }

  window.Dogfight = Dogfight;
  window.D8 = D8;
  window.D8_NAME = D8_NAME;
})();
