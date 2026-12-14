/* 戰術 AI
 * 與原本的貪婪式逐艦決策不同，這個 AI 每回合會：
 *   1. 建立威脅圖（敵方下回合能打到哪裡、打多重）
 *   2. 對每艘艦枚舉「移動格 × 目標 × 陣型」的候選行動
 *   3. 以收益 − 風險 − 教義偏好評分，並推演一層對手反擊
 *   4. 以 softmax 機率抽樣而非固定取最高分 → 每次對戰走向不同
 *   5. 依指揮官教義（突擊／迂迴／消耗／固守）改變權重
 */
(function () {
  'use strict';

  const H = window.Hex;
  const { FORMATIONS, SHIP_CLASSES, CHARACTERS } = window.GAMEDATA;

  /* ── 教義設定 ────────────────────────────
   * gain      火力收益權重
   * risk      受擊風險趨避
   * flank     側背迂迴偏好
   * cohesion  與友艦保持密集的偏好
   * supply    補給線重視度
   * temp      決策溫度（越高越隨機）
   */
  const DOCTRINES = {
    aggressive: { gain: 1.25, risk: 0.45, flank: 0.8, cohesion: 0.5, supply: 0.4, temp: 0.75,
      prefForm: 'wedge', name: '強攻' },
    flanker:    { gain: 1.00, risk: 0.80, flank: 1.75, cohesion: 0.4, supply: 0.7, temp: 0.70,
      prefForm: 'wedge', name: '迂迴' },
    attrition:  { gain: 0.85, risk: 1.45, flank: 1.00, cohesion: 0.8, supply: 1.5, temp: 0.65,
      prefForm: 'crescent', name: '消耗' },
    garrison:   { gain: 0.95, risk: 1.15, flank: 0.7, cohesion: 1.2, supply: 0.6, temp: 0.55,
      prefForm: 'square', name: '固守' },
    balanced:   { gain: 1.00, risk: 1.00, flank: 1.10, cohesion: 0.7, supply: 0.8, temp: 0.80,
      prefForm: 'line', name: '均衡' }
  };

  /* 依指揮官與關卡目標推斷教義 */
  function pickDoctrine(battle, side) {
    const units = battle.units.filter(u => !u.dead && u.side === side);
    const cmdrs = units.map(u => u.commander).filter(Boolean);
    if (cmdrs.includes('kessler')) return 'aggressive';
    if (cmdrs.includes('vest')) return 'attrition';
    if (cmdrs.includes('horst')) return 'flanker';
    if (cmdrs.includes('dalmar')) return 'aggressive';

    const v = (battle.scn.victory || {}).type;
    // 玩家要撤離／生存 → 敵方必須壓上
    if (side === 'enemy' && (v === 'escape' || v === 'survive')) return 'aggressive';
    // 玩家要守區 → 敵方強攻
    if (side === 'enemy' && v === 'holdZone') return 'aggressive';
    // 我方有要塞 → 固守
    if (units.some(u => u.cls === 'fortress')) return 'garrison';
    return 'balanced';
  }

  class TacticalAI {
    constructor(battle, side) {
      this.b = battle;
      this.side = side;
      this.foeSide = side === 'enemy' ? 'player' : 'enemy';
      this.doc = DOCTRINES[pickDoctrine(battle, side)];
      this.docId = pickDoctrine(battle, side);
      this._threatTurn = -1;
      this._threat = {};
      this.lastReason = '';
    }

    foes() { return this.b.living(this.foeSide); }
    allies() { return this.b.living(this.side); }

    /* ── 威脅圖：每格預期會承受的傷害 ───────── */
    threatMap() {
      const b = this.b;
      if (this._threatTurn === b.turn) return this._threat;
      const map = {};
      this.foes().forEach(f => {
        const st = b.stats(f);
        const span = st.rng + (f.cls === 'fortress' ? 0 : st.mv);
        H.range(f, span).forEach(h => {
          if (!b.inBounds(h)) return;
          const d = H.distance(f, h);
          // 本回合就打得到的格子威脅最高
          const imm = d <= st.rng ? 1.0 : 0.6;
          const k = H.key(h.q, h.r);
          map[k] = (map[k] || 0) + st.atk * imm;
        });
      });
      this._threat = map;
      this._threatTurn = b.turn;
      return map;
    }

    threatAt(h) { return this.threatMap()[H.key(h.q, h.r)] || 0; }

    /* 一艘艦的「價值」：殘存戰力 + 角色加成 */
    unitValue(u) {
      let v = (u.hp / u.maxHp) * (u.atk + 10) * 1.0;
      if (u.isFlagship) v *= 1.9;
      if (u.objective === 'target') v *= 2.2;
      if (u.cls === 'fortress') v *= 1.3;
      if (u.commander) v *= 1.15;
      return v;
    }

    /* 目標優先度 */
    targetPriority(t) {
      let p = this.unitValue(t);
      // 殘血目標優先（可擊沉）
      p *= 1 + (1 - t.hp / t.maxHp) * 0.9;
      // 士氣瀕臨崩潰者優先（可觸發連鎖）
      if (t.morale / t.maxMorale < 0.35) p *= 1.25;
      return p;
    }

    /* 關卡目標帶來的位置價值 */
    objectiveBonus(u, h) {
      const b = this.b, v = b.scn.victory || {};
      let s = 0;
      // 敵方（AI）要阻止玩家撤離 → 佔住撤離區附近
      if (this.side === 'enemy' && v.type === 'escape' && v.zone) {
        let best = Infinity;
        v.zone.forEach(c => { best = Math.min(best, H.distance(h, { q: c[0], r: c[1] })); });
        s += Math.max(0, 40 - best * 7);
      }
      // 敵方要突入我方守備區
      if (this.side === 'enemy' && v.type === 'holdZone' && v.zone) {
        let best = Infinity;
        v.zone.forEach(c => { best = Math.min(best, H.distance(h, { q: c[0], r: c[1] })); });
        s += Math.max(0, 55 - best * 8);
      }
      return s;
    }

    /* 凝聚度：與友艦的平均距離（太散易被各個擊破） */
    cohesionScore(u, h) {
      const mates = this.allies().filter(x => x !== u);
      if (!mates.length) return 0;
      let sum = 0;
      mates.forEach(m => { sum += H.distance(h, m); });
      const avg = sum / mates.length;
      return Math.max(0, 22 - Math.abs(avg - 2.4) * 8);
    }

    /* ── 候選行動枚舉與評分 ───────────────── */
    /* 決戰壓力：回合越後，指揮官越被迫交戰；
     * 若本回合全軍都打不到敵人，壓力額外上升，避免雙方互相盤旋形成僵局。 */
    pressure() {
      const b = this.b;
      const base = Math.min(1, Math.max(0, (b.turn - 1) / 9));
      const anyContact = this.allies().some(a => b.targetsFor(a).length > 0);
      const v = b.scn.victory || {};
      // 限時關卡壓力更大
      const limit = v.turnLimit || v.limit || v.turns;
      const clock = limit ? Math.min(1, b.turn / limit) : 0;
      return Math.min(1.35, base + (anyContact ? 0 : 0.45) + clock * 0.5);
    }

    candidates(u) {
      const b = this.b;
      const out = [];
      const p = this.pressure();
      const doc = {
        gain: this.doc.gain * (1 + 0.40 * p),
        risk: this.doc.risk * Math.max(0.30, 1 - 0.60 * p),
        flank: this.doc.flank,
        cohesion: this.doc.cohesion,
        supply: this.doc.supply,
        prefForm: this.doc.prefForm
      };
      const st = b.stats(u);
      const foes = this.foes();
      if (!foes.length) return out;

      // 可達格（含原地）
      const reach = b.reachableFor(u);
      reach[H.key(u.q, u.r)] = 0;

      const cells = Object.keys(reach).map(k => {
        const h = H.parseKey(k);
        h._cost = reach[k];
        return h;
      });

      cells.forEach(h => {
        const threat = this.threatAt(h);
        const terr = b.terrainAt(h);
        const posBase =
          + this.objectiveBonus(u, h)
          + doc.cohesion * this.cohesionScore(u, h)
          + (terr.cover || 0) * 30
          - (this.outOfSupplyAt(u, h) ? doc.supply * 45 : 0);

        // A. 移動後射擊
        let fired = false;
        foes.forEach(t => {
          const d = H.distance(h, t);
          if (d > st.rng) return;
          if (!b.hasLineOfSight(h, t, st.rng)) return;

          const dmg = b.estimateDamage(u, t, h);
          const kill = dmg >= t.hp;
          const facet = H.hitFacet(t.facing, H.directionTo(t, h));
          const flankBonus = (facet === 'flank' ? 28 : facet === 'rear' ? 52 : facet === 'front-quarter' ? 10 : 0);

          // 射擊後我方朝向會對著目標 → 估算下回合受擊風險
          const faceAfter = H.directionTo(h, t);
          const risk = this.riskAt(u, h, faceAfter, threat);

          const gain =
            doc.gain * (dmg / Math.max(1, t.maxHp)) * this.targetPriority(t) * 1.5
            + (kill ? this.unitValue(t) * 1.1 : 0)
            + doc.flank * flankBonus;

          out.push({
            kind: 'fire', unit: u, cell: h, target: t,
            score: gain - doc.risk * risk + posBase,
            info: { dmg: Math.round(dmg), facet, kill }
          });
          fired = true;
        });

        // B. 只移動（找掩護位／迂迴位／撤退）
        {
          // 預估下回合能打到誰：朝最近敵人
          let near = foes[0], nd = Infinity;
          foes.forEach(f => { const d = H.distance(h, f); if (d < nd) { nd = d; near = f; } });
          const faceAfter = H.directionTo(h, near);
          const risk = this.riskAt(u, h, faceAfter, threat);

          // 接近獎勵：進入射程邊緣最佳。壓力越大，越不惜代價縮短距離
          let approach = 0;
          if (nd <= st.rng) approach = 34 * (1 + p);
          else approach = Math.max(0, 30 - (nd - st.rng) * 9) + (1 + p) * 26 / (1 + nd * 0.5);

          // 迂迴：下回合可取得側背的格子加分
          let flankPot = 0;
          foes.forEach(f => {
            if (H.distance(h, f) > st.rng + st.mv) return;
            const facet = H.hitFacet(f.facing, H.directionTo(f, h));
            if (facet === 'rear') flankPot = Math.max(flankPot, 38);
            else if (facet === 'flank') flankPot = Math.max(flankPot, 22);
          });

          out.push({
            kind: 'move', unit: u, cell: h, target: null,
            score: approach + doc.flank * flankPot - doc.risk * risk + posBase
              - (fired ? 25 : 0),   // 有射擊選項時，純移動略降權
            info: {}
          });
        }
      });

      // C. 變換陣型（原地）
      Object.keys(FORMATIONS).forEach(fid => {
        if (fid === u.formation) return;
        const f = FORMATIONS[fid];
        const threat = this.threatAt(u);
        // 受威脅大 → 方陣；想輸出 → 橫陣／錐形；想拉距 → 半月
        let s = 0;
        if (fid === 'square') s = threat * 0.09 - 8;
        if (fid === 'wedge') s = (u.hp / u.maxHp) * 26 - threat * 0.05;
        if (fid === 'line') s = 14 - threat * 0.03;
        if (fid === 'crescent') s = (this.docId === 'attrition' ? 26 : 8);
        if (fid === this.doc.prefForm) s += 16;
        // 低血不要用錐形
        if (fid === 'wedge' && u.hp / u.maxHp < 0.45) s -= 40;
        out.push({ kind: 'formation', unit: u, cell: null, target: null, formation: fid,
          score: s - 6, info: { form: f.name } });
      });

      // D. 接舷
      b.boardTargets(u).forEach(t => {
        const weak = 1 - t.hp / t.maxHp;
        const s = 40 + weak * 130 + (t.isFlagship ? 50 : 0)
          + (u.cls === 'marine' ? 35 : 0) + (u.commander === 'dalmar' ? 25 : 0);
        out.push({ kind: 'board', unit: u, cell: null, target: t, score: s, info: {} });
      });

      // D2. 發艦：空母在敵方進入中距離時放出艦載機
      if (b.canLaunch && b.canLaunch(u)) {
        let nearest = Infinity;
        foes.forEach(t => { nearest = Math.min(nearest, H.distance(u, t)); });
        const enemySq = foes.filter(t => t.squadron).length;
        // 敵方已有艦載機 → 放攔截機；否則放攻擊機打艦
        const type = enemySq > 0 ? 'interceptor' : 'attacker';
        const worth = (nearest <= 7 ? 70 : 20) + enemySq * 45
          + (type === 'attacker' ? 25 : 0) - (u.launched || 0) * 30;
        out.push({ kind: 'launch', unit: u, cell: null, target: null, launchType: type,
          score: worth, info: { type } });
      }

      // D3. 空戰：艦載機對艦載機
      if (u.squadron && b.dogfightTargets) {
        b.dogfightTargets(u).forEach(t => {
          // 攔截機樂於纏鬥，攻擊機應避免
          const base = u.squadron === 'interceptor' ? 120 : 30;
          const s = base + (1 - t.hp / t.maxHp) * 60
            + (t.squadron === 'attacker' ? 40 : 0);
          out.push({ kind: 'dogfight', unit: u, cell: null, target: t, score: s, info: {} });
        });
      }

      // E. 待命（回復士氣）
      out.push({ kind: 'hold', unit: u, cell: null, target: null,
        score: (1 - u.morale / u.maxMorale) * 42 - 14, info: {} });

      return out;
    }

    outOfSupplyAt(u, h) {
      const lim = (this.b.scn.supplyRange || {})[u.side];
      if (!lim) return false;
      const srcs = (this.b.scn.supply || {})[u.side] || [];
      if (!srcs.length) return false;
      let best = Infinity;
      srcs.forEach(s => { best = Math.min(best, H.distance(h, { q: s[0], r: s[1] })); });
      return best > lim;
    }

    /* 推演一層：站在 h、朝向 face 時，下回合預期承受的傷害 */
    riskAt(u, h, face, threatRaw) {
      const b = this.b;
      let worst = 0, total = 0;
      this.foes().forEach(f => {
        const st = b.stats(f);
        const span = st.rng + (f.cls === 'fortress' ? 0 : st.mv);
        const d = H.distance(f, h);
        if (d > span) return;
        // 對手會挑最好的角度打，這裡以「對手取得側背」的可能性估算
        const facet = H.hitFacet(face, H.directionTo({ q: h.q, r: h.r, facing: face }, f));
        const dmgNow = b.estimateDamage(f, Object.assign({}, u, { q: h.q, r: h.r, facing: face }), f);
        const w = d <= st.rng ? 1.0 : 0.55;
        const dd = dmgNow * w;
        total += dd;
        worst = Math.max(worst, dd);
      });
      // 以總傷害相對於自身耐久的比例計分，低血時風險感受放大
      const frac = total / Math.max(1, u.hp);
      const fragile = u.hp / u.maxHp < 0.4 ? 1.6 : 1.0;
      return (frac * 90 + worst * 0.25) * fragile;
    }

    /* softmax 抽樣：避免每次都走同一條線 */
    pick(cands) {
      if (!cands.length) return null;
      cands.sort((a, b) => b.score - a.score);
      const top = cands.slice(0, Math.min(6, cands.length));
      const best = top[0].score;
      const temp = Math.max(0.2, this.doc.temp) * 26;
      const weights = top.map(c => Math.exp((c.score - best) / temp));
      const sum = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * sum;
      for (let i = 0; i < top.length; i++) {
        r -= weights[i];
        if (r <= 0) return top[i];
      }
      return top[0];
    }

    /* 決定本回合先動哪艘：機會最大者先行（擒賊先擒王／先手搶側背） */
    orderUnits() {
      const pending = this.b.units.filter(u =>
        !u.dead && !u.routed && u.side === this.side && !u.acted);
      return pending.map(u => {
        const c = this.candidates(u);
        c.sort((a, b) => b.score - a.score);
        return { u, best: c.length ? c[0].score : -Infinity, cands: c };
      }).sort((a, b) => b.best - a.best);
    }

    /* ── 執行一個行動 ───────────────────── */
    step() {
      const b = this.b;
      const ordered = this.orderUnits();
      if (!ordered.length) return false;

      const { u, cands } = ordered[0];
      if (!cands.length) { b.hold(u); this.lastReason = `${u.name}：無可行動作，原地待命`; return true; }

      const choice = this.pick(cands);
      if (!choice) { b.hold(u); return true; }

      switch (choice.kind) {
        case 'fire': {
          if (choice.cell && !(choice.cell.q === u.q && choice.cell.r === u.r)) {
            b.moveUnit(u, choice.cell);
          }
          const ok = b.canFire(u, choice.target);
          if (ok) {
            const res = b.fire(u, choice.target);
            this.lastReason = `${u.name} → ${choice.target.name}（${res ? res.facetLabel : ''}，預估 ${choice.info.dmg}）`
              + (choice.info.kill ? '：判斷可擊沉' : '');
          } else { b.hold(u); this.lastReason = `${u.name}：射擊受阻，轉為待命`; }
          return true;
        }
        case 'move': {
          if (choice.cell && !(choice.cell.q === u.q && choice.cell.r === u.r)) {
            b.moveUnit(u, choice.cell);
          }
          // 移動後若恰好能射，順勢開火
          const tg = b.targetsFor(u);
          if (tg.length) {
            let best = tg[0], bs = -Infinity;
            tg.forEach(t => {
              const s = b.estimateDamage(u, t) * this.targetPriority(t) / Math.max(1, t.maxHp);
              if (s > bs) { bs = s; best = t; }
            });
            const res = b.fire(u, best);
            this.lastReason = `${u.name}：機動佔位後射擊 ${best.name}（${res ? res.facetLabel : ''}）`;
          } else {
            const near = this.foes()[0];
            if (near) u.facing = H.directionTo(u, near) >= 0 ? H.directionTo(u, near) : u.facing;
            u.acted = true;
            this.lastReason = `${u.name}：機動佔位，準備下回合迂迴`;
          }
          return true;
        }
        case 'formation': {
          b.changeFormation(u, choice.formation);
          this.lastReason = `${u.name}：變換為${choice.info.form}`;
          return true;
        }
        case 'board': {
          b.requestBoarding(u, choice.target);
          this.lastReason = `${u.name}：對 ${choice.target.name} 發動接舷`;
          return 'board';
        }
        case 'launch': {
          const sq = b.launchSquadron(u, choice.launchType);
          this.lastReason = `${u.name}：發艦——${choice.info.type === 'interceptor' ? '攔截機' : '攻擊機'}中隊出擊`;
          return sq ? true : (b.hold(u), true);
        }
        case 'dogfight': {
          b.requestDogfight(u, choice.target);
          this.lastReason = `${u.name}：與 ${choice.target.name} 交纏，轉入空戰`;
          return 'dogfight';
        }
        default: {
          b.hold(u);
          this.lastReason = `${u.name}：整備待命，回復士氣`;
          return true;
        }
      }
    }
  }

  window.TacticalAI = TacticalAI;
  window.AI_DOCTRINES = DOCTRINES;
})();
