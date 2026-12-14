/* 畫面管理、渲染與觸控操作 */
(function () {
  'use strict';

  const { LORE, FACTIONS, CHARACTERS, SHIP_CLASSES, FORMATIONS, TERRAIN, TROOP_CLASSES } = window.GAMEDATA;
  const H = window.Hex, Art = window.Art, T = window.BTILE;
  const SAVE_KEY = 'starfall_save_v1';

  /* ── 狀態 ───────────────────────────── */
  const G = {
    screen: 'title',
    routeId: null,
    missionIdx: 0,
    battle: null,
    boarding: null,
    sel: null,
    mode: 'move',          // move / fire / board / formation
    reach: {},
    cam: { x: 0, y: 0, z: 1 },
    fx: [],
    dlgQueue: [],
    dlgIdx: 0,
    pendingAfterDlg: null,
    starfield: null,
    progress: {}           // routeId -> 已通關關數
  };

  /* ── DOM ────────────────────────────── */
  const $ = id => document.getElementById(id);
  const screens = {};
  let cv, ctx, dpr = 1;

  function show(name) {
    G.screen = name;
    Object.keys(screens).forEach(k => screens[k].classList.toggle('active', k === name));
  }

  /* ── 存檔 ───────────────────────────── */
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ progress: G.progress }));
    } catch (e) { /* 隱私模式下忽略 */ }
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) { const d = JSON.parse(raw); G.progress = d.progress || {}; }
    } catch (e) { G.progress = {}; }
  }

  /* 依實際顯示尺寸與螢幕密度配置畫布，確保肖像不被拉伸且邊緣清晰 */
  function drawPortraitFitted(canvas, palette, seed) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const w = Math.round(r.width || canvas.width || 170);
    const h = Math.round(r.height || canvas.height || 190);
    const d = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    const c = canvas.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    Art.drawPortrait(c, w, h, palette, seed);
  }

  /* ── 畫布 ───────────────────────────── */
  function resize() {
    if (!cv) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = cv.parentElement.getBoundingClientRect();
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    cv.style.width = r.width + 'px';
    cv.style.height = r.height + 'px';
    G.starfield = Art.makeStarfield(cv.width, cv.height,
      (G.routeId || 'sf') + ':' + (G.battle ? G.battle.scn.id : ''));
    G._slKey = null;                      // 畫布尺寸改變，地形快取失效
    draw();
  }

  /* ══════════════════════════════════════
   *  標題與選單
   * ══════════════════════════════════════ */
  function buildTitle() {
    const el = screens.title;
    el.innerHTML = `
      <div class="title-wrap">
        <div class="title-mark"><canvas id="titleEnsign" width="120" height="120"></canvas></div>
        <h1>${LORE.title}</h1>
        <div class="title-en">${LORE.subtitle}</div>
        <div class="title-era">${LORE.era}</div>
        <div class="title-intro">${LORE.intro.map(l => `<p>${l}</p>`).join('')}</div>
        <button class="btn primary" id="btnStart">選擇陣營</button>
        <button class="btn ghost" id="btnCodex">設定資料</button>
        <div class="title-foot">原創世界觀作品 · 與任何既有著作無關</div>
      </div>`;
    const tc = $('titleEnsign').getContext('2d');
    tc.translate(60, 60); tc.strokeStyle = '#d9a441'; tc.fillStyle = '#d9a441';
    Art.drawEnsign(tc, 'empire', 55);
    $('btnStart').onclick = () => { buildFactionSelect(); show('faction'); };
    $('btnCodex').onclick = () => { buildCodex(); show('codex'); };
  }

  function buildFactionSelect() {
    const el = screens.faction;
    const cards = ['empire', 'republic'].map(fid => {
      const f = FACTIONS[fid];
      const heroId = window.STORY[fid].hero;
      const hero = CHARACTERS[heroId];
      const done = G.progress[fid] || 0;
      return `
        <div class="fcard" data-f="${fid}" style="--fc:${f.color};--fa:${f.accent}">
          <canvas class="fportrait" width="180" height="200" data-hero="${heroId}"></canvas>
          <div class="fbody">
            <div class="fname">${f.name}</div>
            <div class="fmotto">${f.motto}</div>
            <div class="fhero">${hero.rank}<br><b>${hero.name}</b> <span class="tag">${hero.tag}</span></div>
            <div class="fbio">${hero.bio}</div>
            <div class="ftrait"><b>${hero.traitName}</b>：${hero.traitDesc}</div>
            <div class="fprog">進度 ${done} / 16</div>
            <button class="btn primary sel-f" data-f="${fid}">以此陣營出擊</button>
          </div>
        </div>`;
    }).join('');
    el.innerHTML = `<div class="scroll"><h2 class="shead">選擇陣營</h2>${cards}
      <button class="btn ghost" id="btnBackTitle">返回</button></div>`;
    el.querySelectorAll('.fportrait').forEach(c => {
      const hero = CHARACTERS[c.dataset.hero];
      drawPortraitFitted(c, hero.palette, hero.id);
    });
    el.querySelectorAll('.sel-f').forEach(b => {
      b.onclick = () => { G.routeId = b.dataset.f; buildMap(); show('map'); };
    });
    $('btnBackTitle').onclick = () => show('title');
  }

  function buildCodex() {
    const el = screens.codex;
    const secFaction = Object.values(FACTIONS).map(f =>
      `<div class="cx" style="--fc:${f.color}"><h3>${f.name}<span>${f.enName}</span></h3>
       <div class="cxmotto">「${f.motto}」</div>${f.brief.map(b => `<p>${b}</p>`).join('')}</div>`).join('');
    const secShip = Object.values(SHIP_CLASSES).map(s =>
      `<div class="cxrow"><b>${s.name}</b><span class="cxstat">耐久 ${s.hp} · 火力 ${s.atk} · 射程 ${s.rng} · 機動 ${s.mv}</span>
       <div class="cxdesc">${s.desc}</div></div>`).join('');
    const secForm = Object.values(FORMATIONS).map(f =>
      `<div class="cxrow"><b>${f.icon} ${f.name}</b><div class="cxdesc">${f.desc}</div></div>`).join('');
    const secTerr = Object.values(TERRAIN).filter(t => t.desc).map(t =>
      `<div class="cxrow"><b>${t.name}</b><div class="cxdesc">${t.desc}</div></div>`).join('');
    const secTroop = Object.values(TROOP_CLASSES).map(t =>
      `<div class="cxrow"><b>${t.name}</b><span class="cxstat">耐久 ${t.hp} · 火力 ${t.atk} · 射程 ${t.rng} · 移動 ${t.mv}</span>
       <div class="cxdesc">${t.desc}</div></div>`).join('');
    const people = Object.values(CHARACTERS).map(c =>
      `<div class="cxrow"><b>${c.name}</b> <span class="tag">${c.tag}</span>
       <div class="cxstat">${c.rank}</div><div class="cxdesc">${c.bio}</div></div>`).join('');

    el.innerHTML = `<div class="scroll"><h2 class="shead">設定資料</h2>
      ${secFaction}
      <h3 class="cxhead">艦種</h3>${secShip}
      <h3 class="cxhead">陣型</h3>${secForm}
      <h3 class="cxhead">宙域地形</h3>${secTerr}
      <h3 class="cxhead">白刃戰兵種</h3>${secTroop}
      <h3 class="cxhead">人物</h3>${people}
      <button class="btn ghost" id="btnCodexBack">返回</button></div>`;
    $('btnCodexBack').onclick = () => show('title');
  }

  /* ══════════════════════════════════════
   *  戰役星圖
   * ══════════════════════════════════════ */
  function buildMap() {
    const route = window.STORY[G.routeId].route;
    const done = G.progress[G.routeId] || 0;
    const f = FACTIONS[G.routeId];
    const hero = CHARACTERS[window.STORY[G.routeId].hero];

    const items = route.map((m, i) => {
      const state = i < done ? 'done' : (i === done ? 'open' : 'lock');
      return `<div class="mrow ${state}" data-i="${i}">
        <div class="mno">${String(m.no).padStart(2, '0')}</div>
        <div class="mbody">
          <div class="mtitle">${m.title}</div>
          <div class="msub">${m.subtitle}</div>
        </div>
        <div class="mstate">${state === 'done' ? '✔' : state === 'open' ? '▶' : '🔒'}</div>
      </div>`;
    }).join('');

    screens.map.innerHTML = `<div class="scroll">
      <div class="maphead" style="--fc:${f.color}">
        <div class="mh-f">${f.name}</div>
        <div class="mh-h">${hero.name}</div>
        <div class="mh-p">戰役進度 ${done} / ${route.length}</div>
      </div>
      ${items}
      <button class="btn ghost" id="btnMapBack">更換陣營</button>
      <button class="btn ghost danger" id="btnReset">重置本線進度</button>
    </div>`;

    screens.map.querySelectorAll('.mrow').forEach(r => {
      r.onclick = () => {
        const i = +r.dataset.i;
        if (i > (G.progress[G.routeId] || 0)) return;
        G.missionIdx = i;
        startBriefing();
      };
    });
    $('btnMapBack').onclick = () => { buildFactionSelect(); show('faction'); };
    $('btnReset').onclick = () => {
      if (confirm('確定重置此路線進度？')) { G.progress[G.routeId] = 0; save(); buildMap(); }
    };
  }

  /* ══════════════════════════════════════
   *  任務簡報與對白
   * ══════════════════════════════════════ */
  function startBriefing() {
    const m = window.STORY[G.routeId].route[G.missionIdx];
    const f = FACTIONS[G.routeId];
    screens.brief.innerHTML = `<div class="scroll">
      <div class="bhead" style="--fc:${f.color}">
        <div class="bno">MISSION ${String(m.no).padStart(2, '0')}</div>
        <h2>${m.title}</h2>
        <div class="bsub">${m.subtitle}</div>
      </div>
      <p class="bbrief">${m.brief}</p>
      ${m.tutorial ? `<div class="btut"><b>操作要點</b><ul>${m.tutorial.map(t => `<li>${t}</li>`).join('')}</ul></div>` : ''}
      <div class="bobj"><b>勝利條件</b><div>${objectiveText(m.victory)}</div></div>
      <button class="btn primary" id="btnGo">進入戰場</button>
      <button class="btn ghost" id="btnBriefBack">返回星圖</button>
    </div>`;
    $('btnGo').onclick = () => {
      if (m.dialogue && m.dialogue.length) playDialogue(m.dialogue, () => beginBattle(m));
      else beginBattle(m);
    };
    $('btnBriefBack').onclick = () => { buildMap(); show('map'); };
    show('brief');
  }

  function objectiveText(v) {
    if (!v) return '殲滅敵軍';
    switch (v.type) {
      case 'annihilate': return '殲滅所有敵軍' + (v.turnLimit ? `（限 ${v.turnLimit} 回合）` : '');
      case 'killTarget': return '擊破或俘獲指定目標艦' + (v.turnLimit ? `（限 ${v.turnLimit} 回合）` : '');
      case 'survive': return `支撐至第 ${v.turns} 回合結束`;
      case 'escape': return `讓 ${v.count} 支艦隊抵達指定脫離區（限 ${v.limit} 回合）`;
      case 'holdZone': return `守住防衛區至第 ${v.turns} 回合（敵軍 ${v.breach} 支突入即失敗）`;
      default: return '殲滅敵軍';
    }
  }

  function playDialogue(lines, done) {
    G.dlgQueue = lines; G.dlgIdx = 0; G.pendingAfterDlg = done;
    renderDialogue(); show('dialogue');
  }

  function renderDialogue() {
    const l = G.dlgQueue[G.dlgIdx];
    if (!l) { const cb = G.pendingAfterDlg; G.pendingAfterDlg = null; if (cb) cb(); return; }
    const c = CHARACTERS[l.who] || { name: '通訊', palette: ['#8fa88f', '#c3d6c3', '#20262a'], rank: '' };
    screens.dialogue.innerHTML = `
      <div class="dlg">
        <canvas class="dportrait" width="200" height="230"></canvas>
        <div class="dmeta"><div class="dname">${c.name}</div><div class="drank">${c.rank || ''}</div></div>
        <div class="dtext">${l.text}</div>
        <div class="dhint">點擊繼續　${G.dlgIdx + 1} / ${G.dlgQueue.length}</div>
      </div>`;
    drawPortraitFitted(screens.dialogue.querySelector('.dportrait'), c.palette, l.who || 'x');
    screens.dialogue.onclick = () => { G.dlgIdx++; renderDialogue(); };
  }

  /* ══════════════════════════════════════
   *  艦隊戰
   * ══════════════════════════════════════ */
  function beginBattle(m) {
    G.battle = new window.Battle(m);
    G.sel = null; G.mode = 'move'; G.reach = {}; G.fx = [];
    G.cam = { x: 0, y: 0, z: 1 };
    G._slKey = null; G._sl = null;        // 換關卡，地形與星空都要重建
    show('battle');
    requestAnimationFrame(() => { resize(); centerCamera(); draw(); });

    // 強制白刃戰關卡
    if (m.forceBoarding) {
      setTimeout(() => startBoarding(Object.assign({ defenderName: '我艦' }, m.forceBoarding)), 400);
    }
  }

  /* HUD 覆蓋在畫布上方與下方，置中時必須扣掉，否則底部的我方艦隊會被遮住 */
  function viewInsets() {
    const topEl = $('hudTop'), botEl = $('hudBot');
    const t = topEl ? topEl.getBoundingClientRect().height : 60;
    const bt = botEl ? botEl.getBoundingClientRect().height : 150;
    return { top: (t + 10) * dpr, bottom: (bt + 10) * dpr };
  }

  function centerCamera() {
    const b = G.battle; if (!b || !cv) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    Object.keys(b.terrain).forEach(k => {
      const h = H.parseKey(k), p = H.toPixel(h, HEXSZ);
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    });
    const ins = viewInsets();
    const availW = cv.width;
    const availH = Math.max(120, cv.height - ins.top - ins.bottom);
    const w = maxX - minX + HEXSZ * 2.4, hh = maxY - minY + HEXSZ * 2.4;
    G.cam.z = Math.max(0.3, Math.min(2.2, Math.min(availW / w, availH / hh)));
    G.cam.x = availW / 2 - (minX + maxX) / 2 * G.cam.z;
    G.cam.y = ins.top + availH / 2 - (minY + maxY) / 2 * G.cam.z;
  }

  const HEXSZ = 40;
  function worldToScreen(p) { return { x: p.x * G.cam.z + G.cam.x, y: p.y * G.cam.z + G.cam.y }; }
  function screenToWorld(x, y) { return { x: (x - G.cam.x) / G.cam.z, y: (y - G.cam.y) / G.cam.z }; }

  /* 星空 + 地形的離屏快取。鏡頭、畫布尺寸或戰場改變時才重建。 */
  function staticLayer(b) {
    const key = [cv.width, cv.height, Math.round(G.cam.x), Math.round(G.cam.y),
      G.cam.z.toFixed(3), b.scn.id].join('|');
    if (G._slKey === key && G._sl) return G._sl;

    const off = G._sl && G._sl.width === cv.width && G._sl.height === cv.height
      ? G._sl : document.createElement('canvas');
    off.width = cv.width; off.height = cv.height;
    const o = off.getContext('2d');

    o.clearRect(0, 0, off.width, off.height);
    if (G.starfield) o.drawImage(G.starfield, 0, 0);

    const rad = HEXSZ * G.cam.z;
    Object.keys(b.terrain).forEach(k => {
      const h = H.parseKey(k);
      const c = worldToScreen(H.toPixel(h, HEXSZ));
      // 視野外略過
      if (c.x < -rad * 2 || c.y < -rad * 2 || c.x > off.width + rad * 2 || c.y > off.height + rad * 2) return;
      const pts = H.corners(h, HEXSZ).map(worldToScreen);

      // 格底：極淡的深藍，讓戰場自背景中界定出來
      o.beginPath();
      pts.forEach((p, i) => i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y));
      o.closePath();
      o.fillStyle = 'rgba(18,28,42,0.34)';
      o.fill();

      Art.drawTerrainHex(o, b.terrain[k], pts, c.x, c.y, rad, h.q, h.r);

      o.beginPath();
      pts.forEach((p, i) => i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y));
      o.closePath();
      o.strokeStyle = 'rgba(145,180,210,0.17)';
      o.lineWidth = 1;
      o.stroke();
    });

    G._sl = off; G._slKey = key;
    return off;
  }

  function draw() {
    if (!ctx || !cv) return;
    if (G.boarding) { drawBoarding(); return; }
    const b = G.battle;
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!b) { if (G.starfield) ctx.drawImage(G.starfield, 0, 0); return; }

    // 星空與地形不隨單位變動，快取為離屏圖層，只在鏡頭或尺寸改變時重畫
    ctx.drawImage(staticLayer(b), 0, 0);

    // 勝利／脫離區
    const vz = (b.scn.victory && b.scn.victory.zone) || null;
    if (vz) {
      vz.forEach(c => {
        const pts = H.corners({ q: c[0], r: c[1] }, HEXSZ).map(worldToScreen);
        ctx.beginPath();
        pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.closePath();
        ctx.fillStyle = 'rgba(120,220,170,0.14)'; ctx.fill();
        ctx.strokeStyle = 'rgba(120,220,170,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      });
    }

    // 可移動範圍
    if (G.sel && G.mode === 'move') {
      Object.keys(G.reach).forEach(k => {
        const h = H.parseKey(k);
        const pts = H.corners(h, HEXSZ).map(worldToScreen);
        ctx.beginPath();
        pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.closePath();
        ctx.fillStyle = 'rgba(100,180,255,0.18)'; ctx.fill();
      });
    }

    // 射程標示
    if (G.sel && G.mode === 'fire') {
      b.targetsFor(G.sel).forEach(t => {
        const p = worldToScreen(H.toPixel(t, HEXSZ));
        ctx.beginPath(); ctx.arc(p.x, p.y, HEXSZ * G.cam.z * 0.82, 0, Math.PI * 2);
        ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2.5; ctx.stroke();
      });
    }
    if (G.sel && G.mode === 'board') {
      b.boardTargets(G.sel).forEach(t => {
        const p = worldToScreen(H.toPixel(t, HEXSZ));
        ctx.beginPath(); ctx.arc(p.x, p.y, HEXSZ * G.cam.z * 0.82, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.stroke();
        ctx.setLineDash([]);
      });
    }

    // 單位
    b.units.forEach(u => {
      if (u.dead) return;
      const p = worldToScreen(H.toPixel(u, HEXSZ));
      const fc = FACTIONS[u.faction];
      const size = HEXSZ * G.cam.z * 0.70;   // 艦體輪廓已收窄，可放大仍不致相鄰重疊

      if (u.routed) ctx.globalAlpha = 0.35;
      Art.drawShip(ctx, u, p.x, p.y, size, fc, { glow: u === G.sel });
      ctx.globalAlpha = 1;

      // 耐久條
      const bw = size * 1.5, bh = Math.max(3, size * 0.11);
      const bx = p.x - bw / 2, by = p.y + size * 0.78;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = u.side === 'player' ? '#5ad67d' : '#e0564f';
      ctx.fillRect(bx, by, bw * (u.hp / u.maxHp), bh);
      // 士氣條
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx, by + bh + 1, bw, bh * 0.7);
      ctx.fillStyle = '#6aa9e0';
      ctx.fillRect(bx, by + bh + 1, bw * (u.morale / u.maxMorale), bh * 0.7);

      // 已行動
      if (u.acted && u.side === b.side) {
        ctx.fillStyle = 'rgba(10,14,20,0.45)';
        ctx.beginPath(); ctx.arc(p.x, p.y, size * 0.95, 0, Math.PI * 2); ctx.fill();
      }
      // 補給外標記
      if (b.outOfSupply(u)) {
        ctx.fillStyle = '#ffb703'; ctx.font = `bold ${Math.max(9, size * 0.42)}px system-ui`;
        ctx.textAlign = 'center'; ctx.fillText('⛽', p.x + size * 0.9, p.y - size * 0.6);
      }
      // 選取框
      if (u === G.sel) {
        ctx.strokeStyle = fc.accent; ctx.lineWidth = 2.5;
        const pts = H.corners(u, HEXSZ).map(worldToScreen);
        ctx.beginPath();
        pts.forEach((pt, i) => i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y));
        ctx.closePath(); ctx.stroke();
      }
    });

    // 特效
    drawFx();
    renderHUD();
  }

  function drawFx() {
    const now = performance.now();
    G.fx = G.fx.filter(f => now - f.t0 < f.dur);
    G.fx.forEach(f => {
      const k = (now - f.t0) / f.dur;
      if (f.kind === 'beam') {
        const a = worldToScreen(H.toPixel(f.from, HEXSZ));
        const b2 = worldToScreen(H.toPixel(f.to, HEXSZ));
        const rad = HEXSZ * G.cam.z;
        // 光束分三層：外暈 → 主幹 → 白熱核心
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = (1 - k) * 0.35;
        ctx.strokeStyle = f.color; ctx.lineWidth = rad * 0.34 * (1 - k * 0.5);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();

        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = f.color; ctx.lineWidth = rad * 0.14 * (1 - k * 0.4);
        ctx.shadowColor = f.color; ctx.shadowBlur = rad * 0.5;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.globalAlpha = (1 - k) * 0.95;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, rad * 0.05 * (1 - k));
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();

        // 命中閃光
        const fr = rad * 0.42 * (0.4 + k);
        const fg = ctx.createRadialGradient(b2.x, b2.y, 0, b2.x, b2.y, fr);
        fg.addColorStop(0, 'rgba(255,255,255,' + (1 - k) + ')');
        fg.addColorStop(0.4, f.color);
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(b2.x, b2.y, fr, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (f.kind === 'boom') {
        const p = worldToScreen(H.toPixel(f.at, HEXSZ));
        const rad = HEXSZ * G.cam.z;
        ctx.save();
        // 衝擊波環
        ctx.globalAlpha = (1 - k) * 0.7;
        ctx.strokeStyle = '#ffd9a0';
        ctx.lineWidth = rad * 0.08 * (1 - k);
        ctx.beginPath(); ctx.arc(p.x, p.y, rad * (0.2 + k * 1.5), 0, Math.PI * 2); ctx.stroke();

        // 火球
        const r = rad * (0.30 + k * 0.95);
        ctx.globalAlpha = 1 - k;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, '#fffbe8');
        g.addColorStop(0.25, '#ffd16a');
        g.addColorStop(0.55, '#ff7a2c');
        g.addColorStop(1, 'rgba(180,40,10,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();

        // 碎片
        if (!f.debris) {
          f.debris = [];
          for (let i = 0; i < 12; i++) {
            const a = Math.random() * Math.PI * 2;
            f.debris.push({ a, v: 0.8 + Math.random() * 1.5, s: 0.5 + Math.random() });
          }
        }
        ctx.globalAlpha = Math.max(0, 1 - k * 1.3);
        ctx.fillStyle = '#ffcf8a';
        f.debris.forEach(d => {
          const dist = rad * d.v * k * 1.6;
          const x = p.x + Math.cos(d.a) * dist, y = p.y + Math.sin(d.a) * dist;
          const sz = Math.max(0.8, rad * 0.055 * d.s * (1 - k));
          ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.fill();
        });
        ctx.restore();
      } else if (f.kind === 'text') {
        const p = worldToScreen(H.toPixel(f.at, HEXSZ));
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = f.color; ctx.font = `bold ${16 + 6 * (1 - k)}px system-ui`;
        ctx.textAlign = 'center';
        ctx.fillText(f.text, p.x, p.y - 30 - k * 26);
        ctx.globalAlpha = 1;
      }
    });
    if (G.fx.length) requestAnimationFrame(draw);
  }

  /* HUD */
  function renderHUD() {
    const b = G.battle;
    const m = window.STORY[G.routeId].route[G.missionIdx];
    const top = $('hudTop');
    const docName = (window.AI_DOCTRINES && G.aiDoctrine && window.AI_DOCTRINES[G.aiDoctrine])
      ? window.AI_DOCTRINES[G.aiDoctrine].name : '';
    top.innerHTML = `<div class="hud-l"><b>${m.title}</b><span>第 ${b.turn} 回合 · ${b.side === 'player' ? '我方行動' : '敵方行動'}</span></div>
      <div class="hud-r"><span class="hud-obj">${objectiveText(b.scn.victory)}</span></div>
      ${b.side === 'enemy' && G.aiThought
        ? `<div class="ai-think"><span class="ai-doc">敵方指揮 · ${docName}</span><span class="ai-line">${G.aiThought}</span></div>`
        : ''}`;

    const bot = $('hudBot');
    const u = G.sel;
    if (!u) {
      const mine = b.living('player').length, foe = b.living('enemy').length;
      bot.innerHTML = `<div class="hud-empty">我方 ${mine} 支 · 敵方 ${foe} 支<br><span>點選我方艦隊以下達命令</span></div>
        <div class="hud-actions"><button class="btn primary" id="btnEnd">結束回合</button>
        <button class="btn ghost" id="btnLog">戰報</button></div>`;
    } else {
      const st = b.stats(u);
      const cm = u.commander ? CHARACTERS[u.commander] : null;
      const canAct = u.side === 'player' && b.side === 'player' && !u.acted && !u.routed;
      bot.innerHTML = `
        <div class="hud-unit">
          <div class="hu-name">${u.name} <span class="hu-cls">${SHIP_CLASSES[u.cls].name}</span></div>
          ${cm ? `<div class="hu-cmdr">${cm.name} · ${cm.traitName}</div>` : ''}
          <div class="hu-stats">
            耐久 ${u.hp}/${u.maxHp} · 士氣 ${u.morale}/${u.maxMorale}<br>
            火力 ${Math.round(st.atk)} · 射程 ${st.rng} · 移動 ${u.mvLeft}/${st.mv}<br>
            陣型 ${FORMATIONS[u.formation].icon} ${FORMATIONS[u.formation].name} · 朝向 ${H.DIR_NAMES[u.facing]}
            ${b.outOfSupply(u) ? '<br><span class="warn">補給線外——戰力衰減中</span>' : ''}
            ${u.routed ? '<br><span class="warn">已潰走</span>' : ''}
          </div>
        </div>
        <div class="hud-actions">
          ${canAct ? `
            <button class="btn ${G.mode === 'move' ? 'primary' : 'ghost'}" id="aMove">移動</button>
            <button class="btn ${G.mode === 'fire' ? 'primary' : 'ghost'}" id="aFire">砲擊</button>
            ${b.boardTargets(u).length ? `<button class="btn ${G.mode === 'board' ? 'primary' : 'ghost'}" id="aBoard">接舷</button>` : ''}
            <button class="btn ghost" id="aForm">變陣</button>
            <button class="btn ghost" id="aHold">待命</button>` : ''}
          <button class="btn primary" id="btnEnd">結束回合</button>
        </div>`;
      if (canAct) {
        $('aMove').onclick = () => { G.mode = 'move'; G.reach = b.reachableFor(u); draw(); };
        $('aFire').onclick = () => { G.mode = 'fire'; draw(); };
        const ab = $('aBoard'); if (ab) ab.onclick = () => { G.mode = 'board'; draw(); };
        $('aForm').onclick = () => openFormationPicker(u);
        $('aHold').onclick = () => { b.hold(u); G.sel = null; afterPlayerAction(); };
      }
    }
    const be = $('btnEnd'); if (be) be.onclick = endPlayerTurn;
    const bl = $('btnLog'); if (bl) bl.onclick = showLog;
  }

  function openFormationPicker(u) {
    const b = G.battle;
    const html = Object.values(FORMATIONS).map(f =>
      `<button class="fmbtn ${u.formation === f.id ? 'cur' : ''}" data-f="${f.id}">
        <b>${f.icon} ${f.name}</b><span>${f.desc}</span></button>`).join('');
    openModal('變換陣型', html + '<p class="modal-note">變陣會消耗本回合行動。</p>', el => {
      el.querySelectorAll('.fmbtn').forEach(btn => {
        btn.onclick = () => {
          if (btn.dataset.f !== u.formation) { b.changeFormation(u, btn.dataset.f); G.sel = null; }
          closeModal(); afterPlayerAction();
        };
      });
    });
  }

  function showLog() {
    const b = G.battle;
    const html = b.log.slice().reverse().map(l =>
      `<div class="logrow ${l.kind}">[${l.turn}] ${l.text}</div>`).join('') || '<div class="logrow">（尚無紀錄）</div>';
    openModal('戰報', `<div class="loglist">${html}</div>`);
  }

  /* 觸控／點擊 */
  function onCanvasTap(sx, sy) {
    if (G.boarding) return onBoardingTap(sx, sy);
    const b = G.battle;
    if (!b || b.over || b.side !== 'player') return;
    const w = screenToWorld(sx, sy);
    const h = H.fromPixel(w.x, w.y, HEXSZ);
    const u = b.unitAt(h);

    if (G.sel && G.mode === 'fire' && u && b.canFire(G.sel, u)) {
      const res = b.fire(G.sel, u);
      if (res) {
        G.fx.push({ kind: 'beam', from: { q: G.sel.q, r: G.sel.r }, to: { q: u.q, r: u.r },
          color: FACTIONS[G.sel.faction].accent, t0: performance.now(), dur: 320 });
        G.fx.push({ kind: 'text', at: { q: u.q, r: u.r }, text: `${res.facetLabel} -${res.dmg}`,
          color: res.facet === 'rear' ? '#ff6b6b' : res.facet === 'flank' ? '#ffb703' : '#e8e8e8',
          t0: performance.now(), dur: 900 });
        if (res.killed) G.fx.push({ kind: 'boom', at: { q: u.q, r: u.r }, t0: performance.now(), dur: 650 });
      }
      G.sel = null; afterPlayerAction(); return;
    }

    if (G.sel && G.mode === 'board' && u && b.canBoard(G.sel, u)) {
      const pb = b.requestBoarding(G.sel, u);
      G.sel = null;
      if (pb) {
        startBoarding({ mode: 'assault', defenderName: u.name, bonus: pb.bonus,
          attackers: pb.attacker.cls === 'marine'
            ? ['marine', 'marine', 'marine', 'sapper', 'officer']
            : ['marine', 'rifle', 'rifle', 'sapper', 'officer'] });
      }
      return;
    }

    if (G.sel && G.mode === 'move' && !u) {
      const k = H.key(h.q, h.r);
      if (k in G.reach) {
        b.moveUnit(G.sel, h);
        G.reach = b.reachableFor(G.sel);
        draw(); return;
      }
    }

    if (u && u.side === 'player') {
      G.sel = u; G.mode = 'move'; G.reach = b.reachableFor(u); draw(); return;
    }
    if (u) { G.sel = u; G.mode = 'none'; draw(); return; }
    G.sel = null; draw();
  }

  function afterPlayerAction() {
    const b = G.battle;
    draw();
    if (b.over) return finishBattle();
    // 全部單位行動完畢 → 自動結束回合
    const rest = b.units.filter(u => !u.dead && !u.routed && u.side === 'player' && !u.acted);
    if (!rest.length) setTimeout(endPlayerTurn, 450);
  }

  function endPlayerTurn() {
    const b = G.battle;
    if (!b || b.over || b.side !== 'player') return;
    G.sel = null; G.reach = {};
    G.aiThought = '敵方指揮部正在評估戰場……';
    b.endTurn();
    draw();
    if (b.over) return finishBattle();
    runAI();
  }

  function runAI() {
    const b = G.battle;
    const step = () => {
      if (!b || b.over) return finishBattle();
      if (b.side !== 'enemy') { draw(); return; }
      const before = b.units.map(u => ({ id: u.id, hp: u.hp }));
      const r = b.aiStep();
      G.aiThought = b.lastAIReason || '';
      G.aiDoctrine = b.lastAIDoctrine || '';

      if (r === 'board') {
        // 敵方發動接舷 → 我方防守
        const pb = b.pendingBoard;
        draw();
        setTimeout(() => startBoarding({ mode: 'defend', defenderName: pb.defender.name,
          bonus: pb.bonus, holdTurns: 6,
          attackers: ['marine', 'marine', 'rifle', 'sapper', 'officer'],
          defenders: ['guard', 'guard', 'rifle', 'marine', 'officer'] }), 300);
        return;
      }

      // 視覺化敵方攻擊
      before.forEach(st => {
        const u = b.units.find(x => x.id === st.id);
        if (u && u.hp < st.hp) {
          G.fx.push({ kind: 'text', at: { q: u.q, r: u.r }, text: `-${st.hp - u.hp}`,
            color: '#ff8a7a', t0: performance.now(), dur: 800 });
          if (u.dead) G.fx.push({ kind: 'boom', at: { q: u.q, r: u.r }, t0: performance.now(), dur: 650 });
        }
      });
      draw();

      if (r) setTimeout(step, 420);
      else { b.endTurn(); draw(); if (b.over) finishBattle(); }
    };
    setTimeout(step, 350);
  }

  /* ══════════════════════════════════════
   *  白刃戰
   * ══════════════════════════════════════ */
  function startBoarding(opts) {
    G.boarding = new window.Boarding(opts);
    G.bSel = null;
    G.bReach = {};
    G.bMode = 'move';
    openModal('白刃戰 — 接舷突入',
      `<p>${opts.mode === 'assault' ? '突擊隊已突入敵艦氣閘。奪取艦橋即可俘獲該艦。'
        : '敵突擊隊已突入本艦。守住艦橋至第 ' + (opts.holdTurns || 6) + ' 回合。'}</p>
       <ul class="mlist">
         <li>掩體後方受擊減傷 35%</li>
         <li>工兵可爆破／封鎖艙門，亦可炸穿外殼造成真空殺傷</li>
         <li>指揮官倒下會使全隊士氣驟降</li>
       </ul>`, null, () => { draw(); });
  }

  const BCELL = 34;
  function bOrigin() {
    const b = G.boarding;
    const w = b.w * BCELL, h2 = b.h * BCELL;
    const s = Math.min(cv.width / (w + 40), cv.height / (h2 + 40));
    return { s, ox: (cv.width - w * s) / 2, oy: (cv.height - h2 * s) / 2 };
  }

  function drawBoarding() {
    const b = G.boarding;
    const { s, ox, oy } = bOrigin();
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (G.starfield) ctx.drawImage(G.starfield, 0, 0);

    // 艦體底板
    ctx.fillStyle = 'rgba(14,18,24,0.92)';
    ctx.fillRect(ox - 8, oy - 8, b.w * BCELL * s + 16, b.h * BCELL * s + 16);

    for (let y = 0; y < b.h; y++) {
      for (let x = 0; x < b.w; x++) {
        const v = b.at(x, y);
        const px = ox + x * BCELL * s, py = oy + y * BCELL * s, sz = BCELL * s;
        let fill = null, stroke = 'rgba(120,150,175,0.10)';
        if (v === T.WALL) fill = '#151a21';
        else if (v === T.HULL) fill = '#0d1116';
        else if (v === T.FLOOR) fill = '#1e2730';
        else if (v === T.COVER) fill = '#2f3d44';
        else if (v === T.BRIDGE) fill = '#243a46';
        else if (v === T.AIRLOCK) fill = '#2a2438';
        else if (v === T.VACUUM) fill = '#080a0d';
        else if (v === T.DOOR) {
          const d = b.doors[x + ',' + y];
          fill = d && d.open ? '#1e2730' : (d && d.sealed ? '#5a3a2a' : '#46382a');
        }
        if (fill) { ctx.fillStyle = fill; ctx.fillRect(px, py, sz, sz); }
        ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.strokeRect(px, py, sz, sz);

        if (v === T.COVER) {
          ctx.strokeStyle = 'rgba(160,200,220,0.35)'; ctx.lineWidth = 2;
          ctx.strokeRect(px + sz * 0.22, py + sz * 0.22, sz * 0.56, sz * 0.56);
        }
        if (v === T.BRIDGE) {
          ctx.fillStyle = 'rgba(120,200,230,0.18)'; ctx.fillRect(px, py, sz, sz);
        }
        if (v === T.VACUUM) {
          ctx.fillStyle = 'rgba(120,160,255,0.10)'; ctx.fillRect(px, py, sz, sz);
        }
        if (v === T.DOOR) {
          const d = b.doors[x + ',' + y];
          if (d && !d.open) {
            ctx.fillStyle = '#c99a4a'; ctx.font = `${sz * 0.5}px system-ui`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(d.sealed ? '⛔' : '▤', px + sz / 2, py + sz / 2);
          }
        }
      }
    }

    // 艦橋標示
    ctx.fillStyle = 'rgba(150,220,245,0.85)';
    ctx.font = `bold ${13 * s}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const bc = b.bridge[Math.floor(b.bridge.length / 2)].split(',').map(Number);
    ctx.fillText('艦 橋', ox + (bc[0] + 0.5) * BCELL * s, oy + (bc[1] + 0.5) * BCELL * s);

    // 可移動範圍
    if (G.bSel && G.bMode === 'move') {
      Object.keys(G.bReach).forEach(k => {
        const [x, y] = k.split(',').map(Number);
        ctx.fillStyle = 'rgba(100,180,255,0.22)';
        ctx.fillRect(ox + x * BCELL * s, oy + y * BCELL * s, BCELL * s, BCELL * s);
      });
    }
    if (G.bSel && G.bMode === 'fire') {
      b.attackTargets(G.bSel).forEach(t => {
        ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2.5;
        ctx.strokeRect(ox + t.x * BCELL * s + 2, oy + t.y * BCELL * s + 2, BCELL * s - 4, BCELL * s - 4);
      });
    }

    // 兵員
    b.troops.forEach(t => {
      if (t.dead) return;
      const px = ox + (t.x + 0.5) * BCELL * s, py = oy + (t.y + 0.5) * BCELL * s;
      const mine = t.side === b.mySide();
      const col = mine ? '#5ad67d' : '#e0564f';
      const r = BCELL * s * 0.33;

      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = mine ? 'rgba(40,90,60,0.95)' : 'rgba(90,40,38,0.95)';
      ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = t === G.bSel ? 3.5 : 2; ctx.stroke();

      const icon = { marine: '斧', rifle: '槍', sapper: '工', officer: '指', guard: '衛' }[t.cls] || '兵';
      ctx.fillStyle = '#eef3f6'; ctx.font = `bold ${r * 1.05}px system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(icon, px, py);

      // 血條
      const bw = BCELL * s * 0.78, bh = Math.max(2.5, BCELL * s * 0.09);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(px - bw / 2, py + r + 2, bw, bh);
      ctx.fillStyle = col;
      ctx.fillRect(px - bw / 2, py + r + 2, bw * (t.hp / t.maxHp), bh);

      if (t.acted && t.side === b.side) {
        ctx.fillStyle = 'rgba(8,12,18,0.5)';
        ctx.beginPath(); ctx.arc(px, py, r + 1, 0, Math.PI * 2); ctx.fill();
      }
    });

    drawFx();
    renderBoardingHUD();
  }

  function renderBoardingHUD() {
    const b = G.boarding;
    $('hudTop').innerHTML = `<div class="hud-l"><b>白刃戰 · ${b.defenderName}</b>
      <span>第 ${b.turn} / ${b.holdTurns} 回合 · ${b.side === b.mySide() ? '我方行動' : '敵方行動'}</span></div>
      <div class="hud-r"><span class="hud-obj">${b.mode === 'assault' ? '奪取艦橋' : '守住艦橋'}</span></div>`;

    const t = G.bSel;
    const bot = $('hudBot');
    if (!t) {
      bot.innerHTML = `<div class="hud-empty">我方 ${b.livingOf(b.mySide()).length} · 敵方 ${b.livingOf(b.foeSide()).length}
        <br><span>點選我方兵員以下達命令</span></div>
        <div class="hud-actions"><button class="btn primary" id="bEnd">結束回合</button></div>`;
    } else {
      const canAct = t.side === b.mySide() && b.side === b.mySide() && !t.acted;
      const doors = b.doorActions(t);
      bot.innerHTML = `
        <div class="hud-unit">
          <div class="hu-name">${t.name} <span class="hu-cls">${TROOP_CLASSES[t.cls].name}</span></div>
          <div class="hu-stats">耐久 ${t.hp}/${t.maxHp} · 火力 ${t.atk} · 射程 ${t.rng} · 移動 ${t.mvLeft}/${t.mv}</div>
        </div>
        <div class="hud-actions">
          ${canAct ? `
            <button class="btn ${G.bMode === 'move' ? 'primary' : 'ghost'}" id="bMove">移動</button>
            <button class="btn ${G.bMode === 'fire' ? 'primary' : 'ghost'}" id="bFire">攻擊</button>
            ${doors.length ? `<button class="btn ghost" id="bDoor">艙門</button>` : ''}
            ${t.cls === 'sapper' ? `<button class="btn ghost" id="bHull">破艙</button>` : ''}
            <button class="btn ghost" id="bHold">待命</button>` : ''}
          <button class="btn primary" id="bEnd">結束回合</button>
        </div>`;
      if (canAct) {
        $('bMove').onclick = () => { G.bMode = 'move'; G.bReach = b.reachable(t); draw(); };
        $('bFire').onclick = () => { G.bMode = 'fire'; draw(); };
        const bd = $('bDoor');
        if (bd) bd.onclick = () => {
          const html = doors.map((d, i) =>
            `<button class="fmbtn" data-i="${i}"><b>${d.door.open ? '已開啟' : (d.door.sealed ? '已封鎖' : '艙門 耐久 ' + d.door.hp)}</b>
             <span>${t.cls === 'sapper' ? (d.door.open ? '可封鎖' : '工兵可一次爆破') : '射擊破壞'}</span></button>`).join('');
          openModal('艙門操作', html, el => {
            el.querySelectorAll('.fmbtn').forEach(btn => {
              btn.onclick = () => {
                const d = doors[+btn.dataset.i];
                if (d.door.open && t.cls === 'sapper') b.sealDoor(t, d.key);
                else b.breachDoor(t, d.key);
                closeModal(); G.bSel = null; afterBoardingAction();
              };
            });
          });
        };
        const bh = $('bHull');
        if (bh) bh.onclick = () => {
          if (b.breachHull(t)) { G.bSel = null; afterBoardingAction(); }
          else openModal('破艙', '<p>必須緊鄰艦體外殼才能進行破艙作業。</p>');
        };
        $('bHold').onclick = () => { b.hold(t); G.bSel = null; afterBoardingAction(); };
      }
    }
    const be = $('bEnd'); if (be) be.onclick = endBoardingTurn;
  }

  function onBoardingTap(sx, sy) {
    const b = G.boarding;
    if (!b || b.over || b.side !== b.mySide()) return;
    const { s, ox, oy } = bOrigin();
    const x = Math.floor((sx - ox) / (BCELL * s));
    const y = Math.floor((sy - oy) / (BCELL * s));
    if (x < 0 || y < 0 || x >= b.w || y >= b.h) { G.bSel = null; draw(); return; }
    const t = b.troopAt(x, y);

    if (G.bSel && G.bMode === 'fire' && t && b.canAttack(G.bSel, t)) {
      const res = b.attack(G.bSel, t);
      if (res) {
        G.fx.push({ kind: 'btext', at: { x, y }, text: `-${res.dmg}`, color: '#ff8a7a', t0: performance.now(), dur: 700 });
      }
      G.bSel = null; afterBoardingAction(); return;
    }
    if (G.bSel && G.bMode === 'move' && !t) {
      if ((x + ',' + y) in G.bReach) { b.moveTroop(G.bSel, x, y); G.bReach = b.reachable(G.bSel); draw(); return; }
    }
    if (t && t.side === b.mySide()) { G.bSel = t; G.bMode = 'move'; G.bReach = b.reachable(t); draw(); return; }
    if (t) { G.bSel = t; G.bMode = 'none'; draw(); return; }
    G.bSel = null; draw();
  }

  function afterBoardingAction() {
    const b = G.boarding;
    draw();
    if (b.over) return finishBoarding();
    const rest = b.troops.filter(t => !t.dead && t.side === b.mySide() && !t.acted);
    if (!rest.length) setTimeout(endBoardingTurn, 400);
  }

  function endBoardingTurn() {
    const b = G.boarding;
    if (!b || b.over || b.side !== b.mySide()) return;
    G.bSel = null; G.bReach = {};
    b.endTurn(); draw();
    if (b.over) return finishBoarding();
    runBoardingAI();
  }

  function runBoardingAI() {
    const b = G.boarding;
    const step = () => {
      if (!b || b.over) return finishBoarding();
      if (b.side === b.mySide()) { draw(); return; }
      const r = b.aiStep();
      draw();
      if (r) setTimeout(step, 340);
      else { b.endTurn(); draw(); if (b.over) finishBoarding(); }
    };
    setTimeout(step, 320);
  }

  function finishBoarding() {
    const b = G.boarding;
    const won = b.over === 'win';
    const forced = window.STORY[G.routeId].route[G.missionIdx].forceBoarding;
    G.boarding = null;

    openModal(won ? '白刃戰 — 制壓成功' : '白刃戰 — 失敗',
      `<p>${won
        ? (b.mode === 'assault' ? '艦橋已被我方制壓。' : '敵突擊隊已被肅清，本艦守住了。')
        : (b.mode === 'assault' ? '突擊隊被擊退，損失慘重。' : '艦橋失守。')}</p>`,
      null, () => {
        if (forced) {
          // 劇本指定的白刃戰即為本關勝敗
          if (G.battle) { G.battle.over = won ? 'win' : 'lose'; }
          finishBattle();
        } else if (G.battle) {
          G.battle.resolveBoarding(b.mode === 'assault' ? won : !won);
          draw();
          if (G.battle.over) finishBattle();
          else if (G.battle.side === 'enemy') runAI();
        }
      });
  }

  /* ══════════════════════════════════════
   *  結算
   * ══════════════════════════════════════ */
  function finishBattle() {
    const b = G.battle;
    if (!b || !b.over) return;
    const won = b.over === 'win';
    const m = window.STORY[G.routeId].route[G.missionIdx];
    const route = window.STORY[G.routeId].route;

    if (won) {
      const cur = G.progress[G.routeId] || 0;
      if (G.missionIdx >= cur) { G.progress[G.routeId] = Math.min(route.length, G.missionIdx + 1); save(); }
    }

    const afterOutro = () => {
      const lost = b.units.filter(u => u.side === 'player' && u.dead).length;
      const killed = b.units.filter(u => u.side === 'enemy' && u.dead).length;
      screens.result.innerHTML = `<div class="scroll">
        <div class="rhead ${won ? 'win' : 'lose'}">
          <div class="rtag">${won ? 'VICTORY' : 'DEFEAT'}</div>
          <h2>${won ? '作戰成功' : '作戰失敗'}</h2>
          <div class="rsub">${m.title}</div>
        </div>
        <div class="rstats">
          <div><span>擊破敵艦</span><b>${killed}</b></div>
          <div><span>我方損失</span><b>${lost}</b></div>
          <div><span>耗費回合</span><b>${b.turn}</b></div>
        </div>
        ${won && G.missionIdx + 1 < route.length
          ? `<button class="btn primary" id="rNext">前進下一關：${route[G.missionIdx + 1].title}</button>` : ''}
        ${won && G.missionIdx + 1 >= route.length
          ? `<div class="rfin">本路線全 ${route.length} 關已完成。</div>` : ''}
        <button class="btn ghost" id="rRetry">${won ? '重打本關' : '再次挑戰'}</button>
        <button class="btn ghost" id="rMap">返回星圖</button>
      </div>`;
      const rn = $('rNext');
      if (rn) rn.onclick = () => { G.missionIdx++; startBriefing(); };
      $('rRetry').onclick = () => startBriefing();
      $('rMap').onclick = () => { buildMap(); show('map'); };
      show('result');
    };

    if (won && m.outro && m.outro.length) setTimeout(() => playDialogue(m.outro, afterOutro), 600);
    else setTimeout(afterOutro, 600);
  }

  /* ══════════════════════════════════════
   *  Modal
   * ══════════════════════════════════════ */
  let modalOnClose = null;
  function openModal(title, html, onBuild, onClose) {
    modalOnClose = onClose || null;
    const m = $('modal');
    m.innerHTML = `<div class="modal-box"><h3>${title}</h3><div class="modal-body">${html}</div>
      <button class="btn primary" id="modalOk">確定</button></div>`;
    m.classList.add('active');
    if (onBuild) onBuild(m);
    $('modalOk').onclick = closeModal;
  }
  function closeModal() {
    $('modal').classList.remove('active');
    $('modal').innerHTML = '';
    const cb = modalOnClose; modalOnClose = null;
    if (cb) cb();
  }

  /* ══════════════════════════════════════
   *  啟動
   * ══════════════════════════════════════ */
  function init() {
    ['title', 'faction', 'codex', 'map', 'brief', 'dialogue', 'battle', 'result'].forEach(n => {
      screens[n] = $('scr-' + n);
    });
    cv = $('cv'); ctx = cv.getContext('2d');
    load();
    buildTitle();
    show('title');

    // 觸控／滑鼠
    let dragging = false, moved = false, lastX = 0, lastY = 0, pinch = 0;
    const pos = e => {
      const r = cv.getBoundingClientRect();
      const t = e.touches ? e.touches[0] : e;
      return { x: (t.clientX - r.left) * dpr, y: (t.clientY - r.top) * dpr };
    };
    cv.addEventListener('touchstart', e => {
      if (e.touches.length === 2) {
        pinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
        return;
      }
      dragging = true; moved = false;
      const p = pos(e); lastX = p.x; lastY = p.y;
    }, { passive: true });
    cv.addEventListener('touchmove', e => {
      if (e.touches.length === 2 && pinch) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
        const k = d / pinch;
        if (Math.abs(k - 1) > 0.02 && !G.boarding) {
          const nz = Math.max(0.35, Math.min(2.4, G.cam.z * k));
          G.cam.x = cv.width / 2 - (cv.width / 2 - G.cam.x) * (nz / G.cam.z);
          G.cam.y = cv.height / 2 - (cv.height / 2 - G.cam.y) * (nz / G.cam.z);
          G.cam.z = nz; pinch = d; moved = true; draw();
        }
        e.preventDefault(); return;
      }
      if (!dragging) return;
      const p = pos(e);
      const dx = p.x - lastX, dy = p.y - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (!G.boarding) { G.cam.x += dx; G.cam.y += dy; }
      lastX = p.x; lastY = p.y;
      if (moved) draw();
      e.preventDefault();
    }, { passive: false });
    cv.addEventListener('touchend', e => {
      pinch = 0;
      if (dragging && !moved) {
        const r = cv.getBoundingClientRect();
        const t = e.changedTouches[0];
        onCanvasTap((t.clientX - r.left) * dpr, (t.clientY - r.top) * dpr);
      }
      dragging = false;
    }, { passive: true });

    cv.addEventListener('mousedown', e => { dragging = true; moved = false; const p = pos(e); lastX = p.x; lastY = p.y; });
    cv.addEventListener('mousemove', e => {
      if (!dragging) return;
      const p = pos(e); const dx = p.x - lastX, dy = p.y - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (!G.boarding) { G.cam.x += dx; G.cam.y += dy; }
      lastX = p.x; lastY = p.y; if (moved) draw();
    });
    cv.addEventListener('mouseup', e => {
      if (dragging && !moved) { const p = pos(e); onCanvasTap(p.x, p.y); }
      dragging = false;
    });
    cv.addEventListener('wheel', e => {
      if (G.boarding) return;
      const nz = Math.max(0.35, Math.min(2.4, G.cam.z * (e.deltaY < 0 ? 1.12 : 0.89)));
      G.cam.x = cv.width / 2 - (cv.width / 2 - G.cam.x) * (nz / G.cam.z);
      G.cam.y = cv.height / 2 - (cv.height / 2 - G.cam.y) * (nz / G.cam.z);
      G.cam.z = nz; draw(); e.preventDefault();
    }, { passive: false });

    window.addEventListener('resize', () => { if (G.screen === 'battle') resize(); });
  }

  document.addEventListener('DOMContentLoaded', init);
  window.__G = G;
})();
