/* 艦隊戰：規則模型 + 渲染 + 觸控操作
 * 回合制六角戰場。核心機制：陣型、朝向側背、士氣崩潰、補給線、地形。
 */
(function () {
  'use strict';

  const { SHIP_CLASSES, FORMATIONS, TERRAIN, FACTIONS, CHARACTERS } = window.GAMEDATA;
  const H = window.Hex;

  /* 側背受擊倍率 */
  const FACET_MULT = { 'front': 1.00, 'front-quarter': 1.15, 'flank': 1.45, 'rear': 1.80 };
  const FACET_LABEL = { 'front': '正面', 'front-quarter': '斜前', 'flank': '側面', 'rear': '背後' };

  /* ─────────────────────────────────────────
   *  戰場模型
   * ───────────────────────────────────────── */
  class Battle {
    constructor(scenario) {
      this.scn = scenario;
      this.width = scenario.width;
      this.height = scenario.height;
      this.terrain = {};
      this.units = [];
      this.turn = 1;
      this.side = 'player';          // player / enemy
      this.log = [];
      this.over = null;              // null / 'win' / 'lose'
      this.focusTargets = {};        // 集火指揮用：targetId -> 本回合被攻擊次數
      this.pendingBoard = null;      // 待進行的白刃戰
      this._uid = 0;

      this._buildTerrain();
      this._placeUnits();
    }

    /* 地圖以平行四邊形排列，再依腳本塗上地形 */
    _buildTerrain() {
      for (let r = 0; r < this.height; r++) {
        for (let q = -Math.floor(r / 2); q < this.width - Math.floor(r / 2); q++) {
          this.terrain[H.key(q, r)] = 'void';
        }
      }
      (this.scn.terrain || []).forEach(t => {
        (t.cells || []).forEach(c => {
          const k = H.key(c[0], c[1]);
          if (k in this.terrain) this.terrain[k] = t.type;
        });
      });
    }

    _placeUnits() {
      (this.scn.units || []).forEach(u => {
        const cls = SHIP_CLASSES[u.cls];
        const cmdr = u.commander ? CHARACTERS[u.commander] : null;
        /* enemyScale：關卡難度校準係數（由 tune.js 量測後寫入） */
        const eb = u.side === 'enemy' ? (this.scn.enemyScale || 1) : 1;
        const scale = (u.scale || 1) * eb;
        this.units.push({
          id: 'u' + (++this._uid),
          side: u.side,
          faction: u.faction,
          cls: u.cls,
          silhouette: cls.silhouette,
          name: u.name || (cmdr ? cmdr.name.split('·').pop() + '艦隊' : cls.name),
          commander: u.commander || null,
          hp: Math.round(cls.hp * scale), maxHp: Math.round(cls.hp * scale),
          atk: Math.round(cls.atk * scale),
          rng: cls.rng, mv: cls.mv,
          morale: cls.morale, maxMorale: cls.morale,
          q: u.q, r: u.r,
          facing: u.facing === undefined ? (u.side === 'player' ? 0 : 3) : u.facing,
          formation: u.formation || 'line',
          mvLeft: 0, acted: false, routed: false, dead: false,
          isFlagship: u.cls === 'flagship',
          squadron: cls.squadron || null,     // 'interceptor' / 'attacker'：此單位是艦載機中隊
          sorties: cls.squadron ? 4 : 0,      // 滯空回合數，耗盡即返艦
          objective: u.objective || null
        });
      });
      this._startTurn();
    }

    inBounds(h) { return H.key(h.q, h.r) in this.terrain; }
    terrainAt(h) { return TERRAIN[this.terrain[H.key(h.q, h.r)] || 'void']; }
    unitAt(h) { return this.units.find(u => !u.dead && u.q === h.q && u.r === h.r); }
    living(side) { return this.units.filter(u => !u.dead && !u.routed && u.side === side); }

    /* 單位的有效數值（含陣型） */
    stats(u) {
      const f = FORMATIONS[u.formation];
      const terr = this.terrainAt(u);
      const corridor = terr.id === 'corridor';
      return {
        atk: u.atk * (corridor ? 1 : f.atk) * this._moraleFactor(u) * this._supplyFactor(u),
        defMult: corridor ? 1.2 : f.def,
        flankResist: corridor ? 1.3 : f.flankResist,
        rng: u.rng + (corridor ? 0 : f.rngBonus) + (u.commander === 'reuss' ? 1 : 0),
        mv: Math.max(1, u.mv + (corridor ? 0 : f.mv))
      };
    }

    _moraleFactor(u) {
      const ratio = u.morale / u.maxMorale;
      if (ratio > 0.75) return 1.0;
      if (ratio > 0.5) return 0.92;
      if (ratio > 0.25) return 0.80;
      return 0.65;
    }

    /* 補給線：距離我方補給源越遠，戰力衰減 */
    supplyDistance(u) {
      const srcs = (this.scn.supply || {})[u.side] || [];
      if (!srcs.length) return 0;
      let best = Infinity;
      srcs.forEach(s => { best = Math.min(best, H.distance(u, { q: s[0], r: s[1] })); });
      return best;
    }
    _supplyFactor(u) {
      const lim = (this.scn.supplyRange || {})[u.side];
      if (!lim) return 1;
      const d = this.supplyDistance(u);
      if (d <= lim) return 1;
      return Math.max(0.6, 1 - (d - lim) * 0.08);
    }
    outOfSupply(u) {
      const lim = (this.scn.supplyRange || {})[u.side];
      return lim ? this.supplyDistance(u) > lim : false;
    }

    /* 移動成本 */
    moveCost(u, h) {
      if (!this.inBounds(h)) return null;
      const occ = this.unitAt(h);
      if (occ) return null;
      return this.terrainAt(h).move;
    }

    reachableFor(u) {
      if (u.acted || u.routed || u.dead) return {};
      return H.reachable(u, u.mvLeft, h => this.moveCost(u, h));
    }

    /* 視線：星雲遮蔽遠距鎖定 */
    hasLineOfSight(from, to, rng) {
      const d = H.distance(from, to);
      if (d <= 2) return true;
      const line = H.lineTo(from, to);
      for (let i = 1; i < line.length - 1; i++) {
        if (this.terrainAt(line[i]).id === 'nebula') return false;
      }
      return true;
    }

    canFire(u, target) {
      if (u.acted || u.routed || u.dead || target.dead) return false;
      if (target.side === u.side) return false;
      const st = this.stats(u);
      const d = H.distance(u, target);
      if (d > st.rng) return false;
      return this.hasLineOfSight(u, target, st.rng);
    }

    targetsFor(u) {
      return this.units.filter(t => !t.dead && this.canFire(u, t));
    }

    /* ── 傷害計算（純函式，供 AI 評估與實際開火共用） ──
     * from：攻擊者假想所在格（預設為其現在位置）
     * defFacing：防守方假想朝向（預設為現在朝向）
     */
    damageCalc(u, target, from, defFacing) {
      from = from || u;
      defFacing = defFacing === undefined ? target.facing : defFacing;
      const stA = this.stats(u);
      const stD = this.stats(target);
      const dir = H.directionTo(target, from);        // 由防守方指向攻擊方
      const facet = H.hitFacet(defFacing, dir);
      let facetMult = FACET_MULT[facet];
      if (facet === 'flank' || facet === 'rear') {
        facetMult = 1 + (facetMult - 1) * stD.flankResist;
        if (u.commander === 'oyelaran') facetMult *= 1.10;
      }

      const cover = this.terrainAt(target).cover || 0;
      let dmg = stA.atk * facetMult / stD.defMult * (1 - cover);
      dmg *= this.crossTypeMult(u, target);

      // 集火指揮（霍斯特）
      if (u.side === 'player' && this.scn.playerCommander === 'horst') {
        const hits = this.focusTargets[target.id] || 0;
        if (hits >= 1) dmg *= 1.15;
      }
      // 距離衰減
      const d = H.distance(from, target);
      if (d > 1) dmg *= (1 - (d - 1) * 0.06);

      return { dmg: Math.max(1, dmg), facet, facetMult };
    }

    /* 艦種相剋：艦載機與艦艇之間的攻擊效率差異
     * 攻擊機掛載對艦兵器 → 對艦有效、對機無力
     * 攔截機專打艦載機 → 對機有效、對艦幾乎無效
     * 艦砲難以命中高速小目標；空母與驅逐艦的對空火力較佳
     */
    crossTypeMult(a, t) {
      const aSq = a.squadron, tSq = t.squadron;
      if (aSq && !tSq) return aSq === 'attacker' ? 1.00 : 0.40;
      if (aSq && tSq) return aSq === 'interceptor' ? 1.60 : 0.60;
      if (!aSq && tSq) {
        if (a.cls === 'carrier' || a.cls === 'destroyer') return 0.85;
        if (a.cls === 'fortress') return 0.70;
        return 0.45;
      }
      return 1;
    }

    /* 自假想格射擊的期望傷害（不含隨機項），供 AI 使用 */
    estimateDamage(u, target, from) {
      return this.damageCalc(u, target, from).dmg;
    }

    /* ── 砲擊 ───────────────────────────── */
    fire(u, target) {
      if (!this.canFire(u, target)) return null;
      const calc = this.damageCalc(u, target);
      const facet = calc.facet;
      let dmg = Math.max(1, Math.round(calc.dmg * (0.9 + Math.random() * 0.2)));
      target.hp -= dmg;
      this.focusTargets[target.id] = (this.focusTargets[target.id] || 0) + 1;

      // 士氣：被側背擊中更傷士氣
      const moraleHit = Math.round(dmg * (facet === 'rear' ? 0.55 : facet === 'flank' ? 0.42 : 0.26));
      target.morale = Math.max(0, target.morale - moraleHit);

      u.acted = true;
      u.mvLeft = 0;

      const res = { dmg, facet, facetLabel: FACET_LABEL[facet], target, attacker: u, killed: false, routed: false };
      this.lastFire = res;   // 供 UI 播放開火動畫（我方與敵方共用同一條路徑）

      if (target.hp <= 0) {
        target.hp = 0; target.dead = true; res.killed = true;
        this.logMsg(`${target.name} 被擊沉。`, 'kill');
        if (target.isFlagship) this._flagshipLost(target);
      } else if (target.morale <= 0) {
        target.routed = true; res.routed = true;
        this.logMsg(`${target.name} 士氣崩潰，脫離戰線。`, 'rout');
        this._moraleShock(target, 2, 12);
      } else {
        this.logMsg(`${u.name} 自${FACET_LABEL[facet]}命中 ${target.name}，損傷 ${dmg}。`, 'hit');
      }
      this._checkVictory();
      return res;
    }

    _flagshipLost(fs) {
      const chain = fs.commander === 'kessler' ? 4 : 3;
      this.logMsg(`旗艦失去——周圍艦隊士氣連鎖崩潰。`, 'rout');
      this._moraleShock(fs, chain, 40);
    }

    _moraleShock(center, radius, amount) {
      this.units.forEach(u => {
        if (u.dead || u.routed || u.side !== center.side || u === center) return;
        const d = H.distance(u, center);
        if (d <= radius) {
          const drop = Math.round(amount * (1 - d / (radius + 1)));
          u.morale = Math.max(0, u.morale - drop);
          if (u.morale <= 0) { u.routed = true; this.logMsg(`${u.name} 連鎖潰走。`, 'rout'); }
        }
      });
    }

    /* ── 接舷／白刃戰 ───────────────────── */
    canBoard(u, target) {
      if (u.acted || u.routed || u.dead) return false;
      if (!['destroyer', 'marine', 'cruiser'].includes(u.cls)) return false;
      if (target.side === u.side || target.dead) return false;
      if (target.cls === 'fortress') return false;
      return H.distance(u, target) === 1;
    }
    boardTargets(u) {
      return this.units.filter(t => !t.dead && this.canBoard(u, t));
    }
    /* 由 UI 呼叫，進入白刃戰場景 */
    requestBoarding(u, target) {
      if (!this.canBoard(u, target)) return null;
      u.acted = true; u.mvLeft = 0;
      this.pendingBoard = {
        attacker: u, defender: target,
        attackerSide: u.side,
        bonus: (u.cls === 'marine' ? 1 : 0) + (u.commander === 'dalmar' ? 1 : 0)
      };
      return this.pendingBoard;
    }
    /* 白刃戰結果回傳 */
    resolveBoarding(won) {
      const pb = this.pendingBoard;
      if (!pb) return;
      this.pendingBoard = null;
      const { attacker, defender } = pb;
      if (won) {
        this.logMsg(`白刃戰勝利——${defender.name} 的艦橋已被制壓。`, 'kill');
        if (defender.isFlagship) {
          defender.dead = true;
          this._flagshipLost(defender);
        } else {
          // 俘獲：轉為我方單位
          defender.side = attacker.side;
          defender.faction = attacker.faction;
          defender.hp = Math.max(1, Math.round(defender.maxHp * 0.45));
          defender.morale = Math.round(defender.maxMorale * 0.5);
          defender.routed = false;
          defender.acted = true;
          defender.name = defender.name + '（鹵獲）';
          this.logMsg(`${defender.name} 已編入我方戰列。`, 'kill');
        }
      } else {
        this.logMsg(`突擊隊被擊退，${attacker.name} 損失慘重。`, 'rout');
        attacker.hp = Math.max(1, Math.round(attacker.hp * 0.55));
        attacker.morale = Math.max(0, attacker.morale - 30);
        if (attacker.morale <= 0) attacker.routed = true;
      }
      this._checkVictory();
    }

    /* ── 艦載機 ───────────────────────── */
    canLaunch(u) {
      if (u.acted || u.routed || u.dead) return false;
      if (u.cls !== 'carrier') return false;
      if ((u.launched || 0) >= 2) return false;        // 每艘空母最多同時維持兩個中隊
      return this._freeNeighbor(u) !== null;
    }

    _freeNeighbor(u) {
      for (const h of H.neighbors(u)) {
        if (this.inBounds(h) && !this.unitAt(h)) return h;
      }
      return null;
    }

    launchSquadron(carrier, type) {
      if (!this.canLaunch(carrier)) return null;
      const spot = this._freeNeighbor(carrier);
      if (!spot) return null;
      const clsId = type === 'interceptor' ? 'interceptorSq' : 'attackerSq';
      const cls = SHIP_CLASSES[clsId];
      const sq = {
        id: 'u' + (++this._uid),
        side: carrier.side, faction: carrier.faction,
        cls: clsId, silhouette: 'squadron',
        name: cls.name,
        commander: null,
        hp: cls.hp, maxHp: cls.hp, atk: cls.atk, rng: cls.rng, mv: cls.mv,
        morale: cls.morale, maxMorale: cls.morale,
        q: spot.q, r: spot.r,
        facing: carrier.facing,
        formation: 'line',
        mvLeft: 0, acted: true, routed: false, dead: false,
        isFlagship: false, squadron: cls.squadron, sorties: 4,
        parent: carrier.id, objective: null
      };
      this.units.push(sq);
      carrier.launched = (carrier.launched || 0) + 1;
      carrier.acted = true; carrier.mvLeft = 0;
      this.logMsg(`${carrier.name} 發艦——${cls.name}出擊。`, 'info');
      return sq;
    }

    /* 艦載機對艦載機 → 轉入空戰畫面 */
    canDogfight(u, t) {
      if (u.acted || u.routed || u.dead || t.dead) return false;
      if (!u.squadron || !t.squadron) return false;
      if (t.side === u.side) return false;
      return H.distance(u, t) <= 1;
    }
    dogfightTargets(u) {
      return this.units.filter(t => !t.dead && this.canDogfight(u, t));
    }
    requestDogfight(u, t) {
      if (!this.canDogfight(u, t)) return null;
      u.acted = true; u.mvLeft = 0;
      this.pendingDogfight = { attacker: u, defender: t, attackerSide: u.side };
      return this.pendingDogfight;
    }
    resolveDogfight(won) {
      const pd = this.pendingDogfight;
      if (!pd) return;
      this.pendingDogfight = null;
      const { attacker, defender } = pd;
      const winner = won ? attacker : defender;
      const loser = won ? defender : attacker;
      loser.hp = Math.max(0, Math.round(loser.maxHp * 0.12));
      if (loser.hp <= 0 || Math.random() < 0.75) {
        loser.dead = true;
        this._releaseParent(loser);
        this.logMsg(`${loser.name} 在空戰中被殲滅。`, 'kill');
      } else {
        loser.morale = Math.max(0, loser.morale - 40);
        this.logMsg(`${loser.name} 殘存機返艦。`, 'rout');
      }
      winner.hp = Math.max(1, Math.round(winner.hp * 0.72));
      this._checkVictory();
    }

    _releaseParent(sq) {
      if (!sq.parent) return;
      const c = this.units.find(x => x.id === sq.parent);
      if (c) c.launched = Math.max(0, (c.launched || 1) - 1);
    }

    /* ── 行動 ───────────────────────────── */
    moveUnit(u, to) {
      if (u.acted || u.routed || u.dead) return false;
      const res = H.findPath(u, to, h => this.moveCost(u, h), u.mvLeft);
      if (!res) return false;
      const prev = res.path[res.path.length - 2] || u;
      u.facing = H.directionTo(prev, to) >= 0 ? H.directionTo(prev, to) : u.facing;
      u.q = to.q; u.r = to.r;
      u.mvLeft -= res.cost;
      return true;
    }

    setFacing(u, dir) {
      if (u.routed || u.dead) return false;
      u.facing = ((dir % 6) + 6) % 6;
      return true;
    }

    changeFormation(u, fid) {
      if (u.acted || u.routed || u.dead) return false;
      if (!FORMATIONS[fid]) return false;
      u.formation = fid;
      u.acted = true; u.mvLeft = 0;
      this.logMsg(`${u.name} 變換為${FORMATIONS[fid].name}。`, 'info');
      return true;
    }

    hold(u) {
      if (u.dead) return;
      u.acted = true; u.mvLeft = 0;
      u.morale = Math.min(u.maxMorale, u.morale + 8);
    }

    /* ── 回合 ───────────────────────────── */
    _startTurn() {
      this.focusTargets = {};
      this.units.forEach(u => {
        if (u.dead) return;
        u.acted = false;
        const st = this.stats(u);
        u.mvLeft = u.side === this.side ? st.mv : 0;
        if (u.side === this.side) {
          // 艦載機滯空時間有限，耗盡即返艦
          if (u.squadron) {
            u.sorties -= 1;
            if (u.sorties <= 0) {
              u.dead = true;
              this._releaseParent(u);
              this.logMsg(`${u.name} 燃料耗盡，返艦。`, 'info');
              return;
            }
          }
          // 補給內回復士氣
          if (!this.outOfSupply(u)) u.morale = Math.min(u.maxMorale, u.morale + 4);
          else {
            u.morale = Math.max(0, u.morale - 6);
            if (u.morale <= 0) { u.routed = true; this.logMsg(`${u.name} 補給斷絕，失去戰意。`, 'rout'); }
          }
          // 薇斯特特性
          if (this.scn.playerCommander === 'vest' && u.side === 'player' && !this.outOfSupply(u))
            u.morale = Math.min(u.maxMorale, u.morale + 5);
          // 指揮官光環：凱斯勒
          if (u.commander === 'kessler') u.morale = Math.min(u.maxMorale + 10, u.morale + 6);
        }
      });
    }

    endTurn() {
      if (this.over) return;
      this.side = this.side === 'player' ? 'enemy' : 'player';
      if (this.side === 'player') this.turn++;
      this._startTurn();
      this._checkVictory();
    }

    logMsg(text, kind) {
      this.log.push({ text, kind: kind || 'info', turn: this.turn });
      if (this.log.length > 80) this.log.shift();
    }

    /* ── 勝敗 ───────────────────────────── */
    _checkVictory() {
      if (this.over) return;
      const v = this.scn.victory || { type: 'annihilate' };
      // 勝敗以艦艇為準：艦載機會自行耗盡返艦，不應左右勝負判定
      const pl = this.living('player').filter(u => !u.squadron);
      const en = this.living('enemy').filter(u => !u.squadron);

      if (!pl.length) { this.over = 'lose'; return; }

      switch (v.type) {
        case 'annihilate':
          if (!en.length) this.over = 'win';
          break;
        case 'killTarget': {
          const t = this.units.find(u => u.objective === 'target');
          if (t && (t.dead || t.routed || t.side === 'player')) this.over = 'win';
          else if (!en.length) this.over = 'win';
          break;
        }
        case 'survive':
          if (this.turn > v.turns) this.over = 'win';
          else if (!en.length) this.over = 'win';
          break;
        case 'escape': {
          const zone = v.zone.map(c => H.key(c[0], c[1]));
          const escaped = this.units.filter(u => !u.dead && u.side === 'player' && zone.includes(H.key(u.q, u.r)));
          const need = v.count || 1;
          if (escaped.length >= need) this.over = 'win';
          else if (this.turn > (v.limit || 99)) this.over = 'lose';
          break;
        }
        case 'holdZone': {
          const zone = v.zone.map(c => H.key(c[0], c[1]));
          const enemyIn = this.units.filter(u => !u.dead && u.side === 'enemy' && zone.includes(H.key(u.q, u.r)));
          if (this.turn > v.turns && !enemyIn.length) this.over = 'win';
          else if (enemyIn.length >= (v.breach || 2)) this.over = 'lose';
          break;
        }
      }
      if (!this.over && v.turnLimit && this.turn > v.turnLimit) this.over = 'lose';
    }

    /* ── AI ───────────────────────────────
     * 委派給 TacticalAI：威脅圖評估、候選行動枚舉、一層反擊推演、
     * 教義權重與 softmax 抽樣。每個陣營各自保有一個 AI 實例。
     */
    aiStep(side) {
      side = side || 'enemy';
      this._ais = this._ais || {};
      if (!this._ais[side]) {
        if (!window.TacticalAI) return this._aiFallback(side);
        this._ais[side] = new window.TacticalAI(this, side);
      }
      const ai = this._ais[side];
      const r = ai.step();
      this.lastAIReason = ai.lastReason;
      this.lastAIDoctrine = ai.docId;
      return r;
    }

    /* 萬一 ai.js 未載入時的最小後備（僅保證不卡住） */
    _aiFallback(side) {
      const actors = this.units.filter(u => !u.dead && !u.routed && u.side === side && !u.acted);
      if (!actors.length) return false;
      const u = actors[0];
      const tg = this.targetsFor(u);
      if (tg.length) { this.fire(u, tg[0]); return true; }
      this.hold(u);
      return true;
    }
  }

  window.Battle = Battle;
  window.FACET_MULT = FACET_MULT;
  window.FACET_LABEL = FACET_LABEL;
})();
