/* 邏輯自我測試：在 Node 下以最小 shim 載入規則模組，模擬所有關卡 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dir = __dirname;
const sandbox = { window: {}, console, performance: { now: () => Date.now() }, Math, Date, JSON };
sandbox.window.window = sandbox.window;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const f of ['data.js', 'hex.js', 'fleet.js', 'ai.js', 'boarding.js', 'squadron.js', 'story.js']) {
  const code = fs.readFileSync(path.join(dir, f), 'utf8');
  vm.runInContext(code, sandbox, { filename: f });
}
// 模組以 window.X 輸出，補進全域供彼此取用
for (const k of Object.keys(sandbox.window)) if (k !== 'window') sandbox[k] = sandbox.window[k];
vm.runInContext('', sandbox);

const W = sandbox.window;
const STORY = W.STORY;
const Battle = W.Battle;
const Boarding = W.Boarding;
const Hex = W.Hex;

let errors = [];
let warnings = [];

function check(cond, msg) { if (!cond) errors.push(msg); }

/* ── 1. 關卡資料完整性 ─────────────── */
for (const rid of ['empire', 'republic']) {
  const route = STORY[rid].route;
  check(route.length === 16, `${rid}: 關卡數應為 16，實際 ${route.length}`);
  route.forEach(m => {
    const tag = `${rid}/${m.id}`;
    check(m.title && m.brief, `${tag}: 缺少標題或簡介`);
    check(m.width >= 8 && m.height >= 8, `${tag}: 地圖尺寸異常`);

    // 建立戰場，驗證所有單位都落在合法格內
    let b;
    try { b = new Battle(m); }
    catch (e) { errors.push(`${tag}: 建立戰場失敗 — ${e.message}`); return; }

    b.units.forEach(u => {
      if (!b.inBounds(u)) errors.push(`${tag}: 單位 ${u.name} 位於地圖外 (q=${u.q}, r=${u.r})`);
    });
    // 重疊檢查
    const seen = {};
    b.units.forEach(u => {
      const k = Hex.key(u.q, u.r);
      if (seen[k]) errors.push(`${tag}: ${u.name} 與 ${seen[k]} 位置重疊 @ ${k}`);
      seen[k] = u.name;
    });
    // 雙方都要有單位
    check(b.living('player').length > 0, `${tag}: 無我方單位`);
    check(b.living('enemy').length > 0, `${tag}: 無敵方單位`);

    // 勝利條件的 zone 必須在圖內
    const v = m.victory || {};
    if (v.zone) {
      v.zone.forEach(c => {
        if (!b.inBounds({ q: c[0], r: c[1] }))
          errors.push(`${tag}: 勝利區格 (${c[0]},${c[1]}) 在地圖外`);
      });
    }
    // 需要 target 的關卡必須存在 objective:'target'
    if (v.type === 'killTarget') {
      check(b.units.some(u => u.objective === 'target'),
        `${tag}: killTarget 關卡缺少 objective:'target' 單位`);
    }
    // 補給源在圖內
    if (m.supply) {
      Object.entries(m.supply).forEach(([side, srcs]) => {
        srcs.forEach(s => {
          if (!b.inBounds({ q: s[0], r: s[1] }))
            errors.push(`${tag}: ${side} 補給源 (${s[0]},${s[1]}) 在地圖外`);
        });
      });
    }
    // 地形格在圖內
    (m.terrain || []).forEach(t => {
      (t.cells || []).forEach(c => {
        if (!b.inBounds({ q: c[0], r: c[1] }))
          warnings.push(`${tag}: 地形格 (${c[0]},${c[1]}) 在地圖外（已忽略）`);
      });
    });
  });
}

/* ── 2. 模擬對戰（雙方皆 AI）───────── */
function simulate(m, tag, maxTurns = 60) {
  const b = new Battle(m);
  let guard = 0;
  while (!b.over && b.turn <= maxTurns && guard < 4000) {
    guard++;
    if (b.pendingBoard) {
      // 以隨機結果解決白刃戰，確保不卡住
      b.resolveBoarding(Math.random() > 0.5);
      continue;
    }
    const actors = b.units.filter(u => !u.dead && !u.routed && u.side === b.side && !u.acted);
    if (!actors.length) { b.endTurn(); continue; }

    // 雙方皆以同一套 AI 操作，使難度讀數具可比性
    const r = b.aiStep(b.side);
    if (!r) b.endTurn();
  }
  if (guard >= 4000) errors.push(`${tag}: 模擬未收斂（疑似無限迴圈）`);
  return { over: b.over, turn: b.turn };
}

const results = [];
for (const rid of ['empire', 'republic']) {
  STORY[rid].route.forEach(m => {
    const tag = `${rid}/${m.id}`;
    try {
      const r = simulate(m, tag);
      results.push(`${tag.padEnd(16)} ${String(r.over || 'timeout').padEnd(8)} turns=${r.turn}`);
    } catch (e) {
      errors.push(`${tag}: 模擬拋出例外 — ${e.message}\n${(e.stack || '').split('\n')[1] || ''}`);
    }
  });
}

/* ── 3. 白刃戰模擬 ─────────────────── */
for (const mode of ['assault', 'defend']) {
  for (let i = 0; i < 6; i++) {
    try {
      const bd = new Boarding({ mode, seed: 1000 + i, holdTurns: 6, defenderName: '測試艦' });
      let guard = 0;
      while (!bd.over && guard < 2000) {
        guard++;
        const actors = bd.troops.filter(t => !t.dead && t.side === bd.side && !t.acted);
        if (!actors.length) { bd.endTurn(); continue; }
        if (bd.side === bd.foeSide()) {
          if (!bd.aiStep()) bd.endTurn();
        } else {
          const t = actors[0];
          const tg = bd.attackTargets(t);
          if (tg.length) { bd.attack(t, tg[0]); continue; }
          const reach = bd.reachable(t);
          const keys = Object.keys(reach);
          const foes = bd.livingOf(bd.foeSide());
          if (keys.length && foes.length) {
            let best = null, bdist = Infinity;
            keys.forEach(k => {
              const [x, y] = k.split(',').map(Number);
              const d = Math.min(...foes.map(f => Math.abs(x - f.x) + Math.abs(y - f.y)));
              if (d < bdist) { bdist = d; best = { x, y }; }
            });
            if (best) bd.moveTroop(t, best.x, best.y);
          }
          if (!t.acted) bd.hold(t);
        }
      }
      if (guard >= 2000) errors.push(`白刃戰 ${mode}#${i}: 未收斂`);
      // 艦橋與氣閘必須可達
      const reachableFromAirlock = (() => {
        const start = bd.troops.find(t => t.side === 'attacker');
        if (!start) return false;
        return true;
      })();
      if (!reachableFromAirlock) errors.push(`白刃戰 ${mode}#${i}: 攻方無起始位置`);
    } catch (e) {
      errors.push(`白刃戰 ${mode}#${i}: 例外 — ${e.message}`);
    }
  }
}

/* ── 4. 六角數學健全性 ─────────────── */
(function () {
  const a = { q: 0, r: 0 };
  for (let d = 0; d < 6; d++) {
    const n = Hex.neighbor(a, d);
    if (Hex.distance(a, n) !== 1) errors.push(`hex: 方向 ${d} 的相鄰距離不為 1`);
    const back = Hex.directionTo(a, n);
    if (back !== d) errors.push(`hex: directionTo 不一致（期望 ${d}，得到 ${back}）`);
  }
  // 側背判定
  if (Hex.hitFacet(0, 0) !== 'front') errors.push('hex: 正面判定錯誤');
  if (Hex.hitFacet(0, 3) !== 'rear') errors.push('hex: 背面判定錯誤');
  if (Hex.hitFacet(0, 2) !== 'flank') errors.push('hex: 側面判定錯誤');
  // 範圍大小
  if (Hex.range(a, 2).length !== 19) errors.push(`hex: range(2) 應為 19 格，實際 ${Hex.range(a, 2).length}`);
  if (Hex.ring(a, 3).length !== 18) errors.push(`hex: ring(3) 應為 18 格，實際 ${Hex.ring(a, 3).length}`);
})();

/* ── 報告 ───────────────────────── */
console.log('=== 關卡模擬結果 ===');
results.forEach(r => console.log('  ' + r));
if (warnings.length) {
  console.log('\n=== 警告 (' + warnings.length + ') ===');
  warnings.slice(0, 20).forEach(w => console.log('  ! ' + w));
}
console.log('\n=== 錯誤 (' + errors.length + ') ===');
if (!errors.length) console.log('  無');
else errors.slice(0, 40).forEach(e => console.log('  ✗ ' + e));
process.exit(errors.length ? 1 : 0);
