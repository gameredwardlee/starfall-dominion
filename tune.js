/* 難度校準：為每一關搜尋適當的 enemyScale
 * 純戰鬥關卡 → 以勝率為目標
 * 目標型關卡（escape / survive / holdZone）→ 以我方殘存率為目標
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = __dirname;

function loadSandbox() {
  const sb = { window: {}, console, performance: { now: () => Date.now() }, Math, Date, JSON };
  sb.window.window = sb.window;
  vm.createContext(sb);
  for (const f of ['data.js', 'hex.js', 'fleet.js', 'ai.js', 'boarding.js', 'squadron.js', 'story.js'])
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sb, { filename: f });
  for (const k of Object.keys(sb.window)) if (k !== 'window') sb[k] = sb.window[k];
  return sb;
}
const W = loadSandbox().window;
const STORY = W.STORY, Battle = W.Battle;

const TRIALS = +(process.env.TRIALS || 24);
const ONLY = process.env.ROUTE || '';

function sim(m, scale) {
  const scn = Object.assign({}, m, { enemyScale: scale });
  const b = new Battle(scn);
  let guard = 0;
  while (!b.over && guard < 3000) {
    guard++;
    if (b.pendingBoard) { b.resolveBoarding(Math.random() > 0.45); continue; }
    const actors = b.units.filter(u => !u.dead && !u.routed && u.side === b.side && !u.acted);
    if (!actors.length) { b.endTurn(); continue; }
    if (!b.aiStep(b.side)) b.endTurn();
  }
  const pStart = b.units.filter(u => u.side === 'player').length
    + b.units.filter(u => u.dead && u.side === 'player').length * 0;
  return {
    won: b.over === 'win',
    survRate: pStart ? b.living('player').length / pStart : 0
  };
}

function measure(m, scale) {
  let wins = 0, surv = 0;
  for (let i = 0; i < TRIALS; i++) {
    const r = sim(m, scale);
    if (r.won) wins++;
    surv += r.survRate;
  }
  return { wr: wins / TRIALS, sr: surv / TRIALS };
}

/* 以勝率（或殘存率）對 scale 單調遞減的特性做二分搜尋 */
function tune(m, stage, objective) {
  const targetWR = stage <= 4 ? 0.62 : stage <= 11 ? 0.50 : 0.42;
  const targetSR = stage <= 4 ? 0.60 : stage <= 11 ? 0.50 : 0.42;
  const score = s => {
    const r = measure(m, s);
    return objective ? r.sr : r.wr;
  };
  const target = objective ? targetSR : targetWR;

  let lo = 0.35, hi = 1.60;
  // 先確認區間
  if (score(lo) < target) return { scale: lo, note: '已達下限仍偏難' };
  if (score(hi) > target) return { scale: hi, note: '已達上限仍偏易' };

  for (let i = 0; i < 6; i++) {
    const mid = (lo + hi) / 2;
    if (score(mid) > target) lo = mid; else hi = mid;
  }
  return { scale: Math.round(((lo + hi) / 2) * 100) / 100, note: '' };
}

const out = {};
console.log('關卡             目標型  校準後 scale   驗證勝率/殘存   備註');
console.log('─'.repeat(72));
for (const rid of (ONLY ? [ONLY] : ['empire', 'republic'])) {
  STORY[rid].route.forEach((m, idx) => {
    const type = (m.victory || {}).type || 'annihilate';
    const objective = type !== 'annihilate' && type !== 'killTarget';
    const t = tune(m, idx + 1, objective);
    const v = measure(m, t.scale);
    out[m.id] = t.scale;
    console.log(
      `${(rid.slice(0,3) + '/' + m.id).padEnd(16)} ${(objective ? 'Y' : 'N').padEnd(7)} ` +
      `${String(t.scale).padEnd(14)} ${(v.wr * 100).toFixed(0)}% / ${(v.sr * 100).toFixed(0)}%`.padEnd(16) +
      ` ${t.note}`);
  });
}
fs.writeFileSync(path.join(dir, 'tuning' + (ONLY ? '-' + ONLY : '') + '.json'), JSON.stringify(out, null, 2));
console.log('\n已寫出 tuning.json');
