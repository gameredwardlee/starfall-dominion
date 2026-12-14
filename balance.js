/* 平衡量測：以對等 AI 多次模擬，取勝率與殘存兵力差 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = __dirname;
const sandbox = { window: {}, console, performance: { now: () => Date.now() }, Math, Date, JSON };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
for (const f of ['data.js', 'hex.js', 'fleet.js', 'ai.js', 'boarding.js', 'squadron.js', 'story.js'])
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sandbox, { filename: f });
for (const k of Object.keys(sandbox.window)) if (k !== 'window') sandbox[k] = sandbox.window[k];

const W = sandbox.window, STORY = W.STORY, Battle = W.Battle;
const TRIALS = +(process.argv[2] || 15);

function run(m) {
  const b = new Battle(m);
  let guard = 0;
  while (!b.over && guard < 3000) {
    guard++;
    if (b.pendingBoard) { b.resolveBoarding(Math.random() > 0.45); continue; }
    const actors = b.units.filter(u => !u.dead && !u.routed && u.side === b.side && !u.acted);
    if (!actors.length) { b.endTurn(); continue; }
    if (!b.aiStep(b.side)) b.endTurn();
  }
  return {
    won: b.over === 'win',
    pAlive: b.living('player').length,
    eAlive: b.living('enemy').length,
    pTotal: b.units.filter(u => u.side === 'player' || (u.dead && u.side === 'player')).length,
    turns: b.turn
  };
}

console.log('關卡             類型        勝率   殘存(我/敵)  平均回合');
console.log('─'.repeat(64));
const flags = [];
for (const rid of ['empire', 'republic']) {
  STORY[rid].route.forEach((m, idx) => {
    let wins = 0, pa = 0, ea = 0, tt = 0;
    for (let i = 0; i < TRIALS; i++) {
      const r = run(m);
      if (r.won) wins++;
      pa += r.pAlive; ea += r.eAlive; tt += r.turns;
    }
    const wr = wins / TRIALS;
    const type = (m.victory || {}).type || 'annihilate';
    const objective = type !== 'annihilate' && type !== 'killTarget';
    const line = `${(rid.slice(0,3) + '/' + m.id).padEnd(16)} ${type.padEnd(11)} ${(wr * 100).toFixed(0).padStart(4)}%  ` +
      `${(pa / TRIALS).toFixed(1)} / ${(ea / TRIALS).toFixed(1)}`.padEnd(13) + `${(tt / TRIALS).toFixed(1)}`;
    console.log(line + (objective ? '   (目標型：AI 不理解，勝率僅供參考)' : ''));

    if (!objective) {
      const stage = idx + 1;
      const floor = stage <= 4 ? 0.45 : stage <= 11 ? 0.30 : 0.20;
      if (wr < floor) flags.push(`${rid}/${m.id}（第 ${stage} 關）勝率 ${(wr*100).toFixed(0)}% < 門檻 ${(floor*100)}%`);
    }
  });
}
console.log('\n=== 需要調整 ===');
if (!flags.length) console.log('  無');
else flags.forEach(f => console.log('  ⚠ ' + f));
