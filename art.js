/* 程序化美術：原創艦影、人物剪影、星空背景
 * 全部以 Canvas 2D 繪製，無任何外部素材。
 */
(function () {
  'use strict';

  /* ── 工具 ─────────────────────────────── */
  function poly(ctx, pts, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close !== false) ctx.closePath();
  }

  function mirrorY(pts) {
    return pts.map(p => [p[0], -p[1]]).reverse();
  }

  /* 以中線點集構成左右對稱艦體 */
  function hullPath(ctx, half) {
    poly(ctx, half.concat(mirrorY(half)));
  }

  /* ── 原創艦影 ─────────────────────────────
   * 帝國：矛型艦首 + 背鰭 + 日輪環（赫利俄斯＝太陽意象）
   * 共和：楔形艦體 + 雙側舷外伸臂 + 環狀結構（環星意象）
   */
  const SILHOUETTES = {
    /* 旗艦：最長、艦橋塔明顯 */
    flagship(ctx, s, fac) {
      const half = fac === 'empire'
        ? [[1.00,0],[0.62,0.10],[0.34,0.13],[0.05,0.20],[-0.30,0.22],[-0.52,0.34],[-0.72,0.30],[-0.78,0.12],[-1.00,0.08],[-1.00,0]]
        : [[0.98,0],[0.70,0.14],[0.36,0.16],[0.02,0.26],[-0.34,0.28],[-0.58,0.20],[-0.80,0.24],[-1.00,0.14],[-1.00,0]];
      ctx.save(); ctx.scale(s, s);
      hullPath(ctx, half); ctx.fill(); ctx.stroke();
      // 艦橋塔
      ctx.beginPath();
      ctx.moveTo(-0.18, 0); ctx.lineTo(-0.02, -0.40); ctx.lineTo(0.14, -0.36); ctx.lineTo(0.10, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.18, 0); ctx.lineTo(-0.02, 0.40); ctx.lineTo(0.14, 0.36); ctx.lineTo(0.10, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    },
    battleship(ctx, s, fac) {
      const half = fac === 'empire'
        ? [[0.95,0],[0.58,0.12],[0.24,0.15],[-0.10,0.24],[-0.46,0.26],[-0.70,0.18],[-0.95,0.12],[-0.95,0]]
        : [[0.90,0],[0.56,0.16],[0.18,0.18],[-0.16,0.28],[-0.50,0.26],[-0.74,0.30],[-0.92,0.16],[-0.92,0]];
      ctx.save(); ctx.scale(s, s);
      hullPath(ctx, half); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.10, -0.26); ctx.lineTo(0.06, -0.30);
      ctx.lineTo(0.06, 0.30); ctx.lineTo(-0.10, 0.26); ctx.closePath(); ctx.fill();
      ctx.restore();
    },
    cruiser(ctx, s, fac) {
      const half = fac === 'empire'
        ? [[0.92,0],[0.50,0.09],[0.12,0.12],[-0.26,0.18],[-0.62,0.16],[-0.90,0.09],[-0.90,0]]
        : [[0.88,0],[0.46,0.12],[0.06,0.13],[-0.32,0.20],[-0.64,0.17],[-0.88,0.11],[-0.88,0]];
      ctx.save(); ctx.scale(s, s);
      hullPath(ctx, half); ctx.fill(); ctx.stroke();
      ctx.restore();
    },
    carrier(ctx, s, fac) {
      ctx.save(); ctx.scale(s, s);
      const half = [[0.72,0],[0.56,0.22],[0.10,0.30],[-0.40,0.32],[-0.74,0.24],[-0.86,0.10],[-0.86,0]];
      hullPath(ctx, half); ctx.fill(); ctx.stroke();
      // 飛行甲板開口
      ctx.save(); ctx.globalAlpha = 0.45;
      ctx.fillRect(-0.55, -0.12, 0.95, 0.24);
      ctx.restore();
      ctx.restore();
    },
    destroyer(ctx, s, fac) {
      ctx.save(); ctx.scale(s, s);
      const half = [[0.95,0],[0.40,0.07],[-0.10,0.10],[-0.56,0.13],[-0.88,0.07],[-0.88,0]];
      hullPath(ctx, half); ctx.fill(); ctx.stroke();
      ctx.restore();
    },
    marine(ctx, s, fac) {
      ctx.save(); ctx.scale(s, s);
      const half = [[0.74,0],[0.52,0.16],[0.06,0.24],[-0.40,0.26],[-0.80,0.18],[-0.80,0]];
      hullPath(ctx, half); ctx.fill(); ctx.stroke();
      // 登艦夾具
      ctx.beginPath();
      ctx.moveTo(0.74, -0.05); ctx.lineTo(0.98, -0.16);
      ctx.moveTo(0.74, 0.05); ctx.lineTo(0.98, 0.16);
      ctx.lineWidth = 0.06; ctx.stroke();
      ctx.restore();
    },
    fortress(ctx, s, fac) {
      ctx.save(); ctx.scale(s, s);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 3 * i;
        const x = Math.cos(a) * 0.78, y = Math.sin(a) * 0.78;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 0.34, 0, Math.PI * 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // 砲口
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 3 * i;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34);
        ctx.lineTo(Math.cos(a) * 0.92, Math.sin(a) * 0.92);
        ctx.lineWidth = 0.10; ctx.stroke();
      }
      ctx.restore();
    }
  };

  /* 陣營識別標記：帝國＝日輪，共和＝星環 */
  function drawEnsign(ctx, fac, s) {
    ctx.save(); ctx.scale(s, s); ctx.lineWidth = 0.09;
    if (fac === 'empire') {
      ctx.beginPath(); ctx.arc(0, 0, 0.42, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 4 * i;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 0.55, Math.sin(a) * 0.55);
        ctx.lineTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86);
        ctx.stroke();
      }
    } else if (fac === 'republic') {
      ctx.beginPath(); ctx.ellipse(0, 0, 0.84, 0.30, -0.4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 0.26, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-0.7, 0.3); ctx.lineTo(0, -0.6); ctx.lineTo(0.7, 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* 繪製一支艦隊單位 */
  function drawShip(ctx, unit, px, py, size, facColors, opts) {
    opts = opts || {};
    const fn = SILHOUETTES[unit.silhouette] || SILHOUETTES.cruiser;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((unit.facing || 0) * Math.PI / 3);

    if (opts.glow) {
      ctx.save();
      ctx.shadowColor = facColors.color;
      ctx.shadowBlur = size * 0.7;
      ctx.fillStyle = facColors.color;
      ctx.globalAlpha = 0.5;
      fn(ctx, size, unit.faction);
      ctx.restore();
    }

    const g = ctx.createLinearGradient(0, -size * 0.4, 0, size * 0.45);
    g.addColorStop(0, facColors.accent);
    g.addColorStop(0.55, facColors.color);
    g.addColorStop(1, facColors.colorDim);   // 收在中間調而非最深的艦體色，避免整艘艦看起來發褐
    ctx.fillStyle = g;
    ctx.strokeStyle = facColors.hull;
    ctx.lineWidth = Math.max(1, size * 0.045);
    ctx.lineJoin = 'round';
    fn(ctx, size, unit.faction);
    ctx.restore();
  }

  /* ── 人物剪影（原創、幾何抽象） ───────────── */
  function drawPortrait(ctx, w, h, palette, seedStr) {
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    const [c1, c2, c3] = palette;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, c3); bg.addColorStop(1, '#0a0c10');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // 背景放射線
    ctx.save();
    ctx.translate(w / 2, h * 0.42);
    ctx.globalAlpha = 0.18; ctx.strokeStyle = c1; ctx.lineWidth = Math.max(1, w * 0.008);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + rnd();
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * w, Math.sin(a) * w); ctx.stroke();
    }
    ctx.restore();

    // 肩線
    ctx.save();
    ctx.translate(w / 2, h);
    ctx.fillStyle = c3;
    ctx.strokeStyle = c1; ctx.lineWidth = Math.max(1, w * 0.012);
    ctx.beginPath();
    ctx.moveTo(-w * 0.46, 0);
    ctx.quadraticCurveTo(-w * 0.34, -h * 0.26, -w * 0.13, -h * 0.30);
    ctx.lineTo(w * 0.13, -h * 0.30);
    ctx.quadraticCurveTo(w * 0.34, -h * 0.26, w * 0.46, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 肩章
    ctx.fillStyle = c1;
    ctx.fillRect(-w * 0.40, -h * 0.20, w * 0.13, h * 0.035);
    ctx.fillRect(w * 0.27, -h * 0.20, w * 0.13, h * 0.035);
    ctx.restore();

    // 頭部剪影 + 軍帽（以種子決定帽型與配章，讓每位人物有別）
    const capStyle = Math.floor(rnd() * 3);
    ctx.save();
    ctx.translate(w / 2, h * 0.70);
    ctx.fillStyle = '#0d1016';
    ctx.strokeStyle = c2; ctx.lineWidth = Math.max(1, w * 0.014);

    // 頸與衣領
    ctx.beginPath();
    ctx.moveTo(-w * 0.058, -h * 0.055); ctx.lineTo(w * 0.058, -h * 0.055);
    ctx.lineTo(w * 0.075, h * 0.005); ctx.lineTo(-w * 0.075, h * 0.005);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // 頭
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.205, w * 0.142, h * 0.182, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // 軍帽
    ctx.fillStyle = c3;
    ctx.strokeStyle = c1;
    if (capStyle === 0) {
      // 大盤帽
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.300, w * 0.175, h * 0.072, 0, Math.PI, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.300, w * 0.215, h * 0.026, 0, 0, Math.PI);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (capStyle === 1) {
      // 船形帽
      ctx.beginPath();
      ctx.moveTo(-w * 0.155, -h * 0.292);
      ctx.quadraticCurveTo(0, -h * 0.400, w * 0.155, -h * 0.292);
      ctx.quadraticCurveTo(0, -h * 0.330, -w * 0.155, -h * 0.292);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      // 無帽：額前髮際線
      ctx.beginPath();
      ctx.moveTo(-w * 0.140, -h * 0.292);
      ctx.quadraticCurveTo(0, -h * 0.385, w * 0.140, -h * 0.292);
      ctx.quadraticCurveTo(0, -h * 0.318, -w * 0.140, -h * 0.292);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // 帽章／領章
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.arc(0, -h * 0.318, w * 0.022, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 暗角，讓人物自背景中浮出
    const vg = ctx.createRadialGradient(w / 2, h * 0.45, w * 0.18, w / 2, h * 0.5, w * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    // 邊框
    ctx.strokeStyle = c1; ctx.globalAlpha = 0.8;
    ctx.lineWidth = Math.max(1, w * 0.016);
    ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
    ctx.globalAlpha = 1;
  }

  /* ── 星空／星雲背景（離屏快取） ───────────── */
  function makeStarfield(w, h, seedStr) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    let seed = 1234;
    for (let i = 0; i < (seedStr || '').length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    g.addColorStop(0, '#070a12');
    g.addColorStop(0.55, '#090c15');
    g.addColorStop(1, '#05070d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // 星雲團塊
    for (let i = 0; i < 5; i++) {
      const cx = rnd() * w, cy = rnd() * h, rad = (0.2 + rnd() * 0.35) * Math.min(w, h);
      const hue = ['#1d3a5c', '#2a2250', '#143c43', '#3a2440'][i % 4];
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      rg.addColorStop(0, hue); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.33; ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 星點
    const n = Math.round((w * h) / 2600);
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, r = rnd() * 1.5 + 0.25;
      const a = 0.25 + rnd() * 0.75;
      ctx.globalAlpha = a;
      ctx.fillStyle = rnd() > 0.88 ? '#ffd9a8' : (rnd() > 0.8 ? '#a8c8ff' : '#ffffff');
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    return cv;
  }

  window.Art = { SILHOUETTES, drawShip, drawEnsign, drawPortrait, makeStarfield, poly };
})();
