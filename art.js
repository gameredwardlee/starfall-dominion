/* 程序化美術：原創艦影、人物剪影、宙域地形、星空背景
 * 全部以 Canvas 2D 繪製，無任何外部素材。
 *
 * 艦艇以多層描繪：引擎尾焰 → 艦體漸層 → 裝甲板縫 → 上層結構 →
 * 砲塔 → 陣營徽記 → 邊緣高光。縮到十餘像素時仍以剪影與邊光維持辨識度。
 */
(function () {
  'use strict';

  /* ── 小工具 ─────────────────────────── */
  function poly(ctx, pts, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close !== false) ctx.closePath();
  }
  function mirrorY(pts) { return pts.map(p => [p[0], -p[1]]).reverse(); }
  function hullPath(ctx, half) { poly(ctx, half.concat(mirrorY(half))); }

  /* 由整數座標產生穩定亂數，讓同一格的地形細節每次都一樣 */
  function hash2(a, b) {
    let h = (a * 374761393 + b * 668265263) >>> 0;
    h = ((h ^ (h >>> 13)) * 1274126177) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
  }
  function rngFrom(seed) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }

  /* ── 艦型規格 ────────────────────────
   * half     艦體上半側輪廓（會鏡射成完整艦體），艦首朝 +x
   * tower    上層結構（艦橋）
   * turrets  砲塔 [x, y, 半徑]
   * engines  引擎口 [x, y, 半徑]
   * seams    裝甲板縫 [x1,y1,x2,y2]
   * fins     背鰭／舷外臂
   * 帝國：矛型艦首、背鰭、日輪意象
   * 共和：楔形艦體、環狀結構、雙側舷外臂
   */
  const SHIPS = {
    flagship: {
      empire: {
        half: [[1.05,0],[0.68,0.075],[0.40,0.100],[0.08,0.150],[-0.30,0.165],[-0.56,0.250],[-0.74,0.215],[-0.80,0.095],[-1.00,0.065],[-1.00,0]],
        tower: [[0.06,0],[0.20,0.055],[0.10,0.090],[-0.14,0.085],[-0.22,0.040],[-0.20,0]],
        turrets: [[0.52,0,0.055],[0.26,0.075,0.045],[-0.08,0.105,0.050],[-0.40,0.110,0.045]],
        engines: [[-0.98,0.035,0.055],[-0.98,-0.035,0.055],[-0.86,0.140,0.040]],
        seams: [[0.40,0.090,0.40,-0.090],[0.05,0.140,0.05,-0.140],[-0.34,0.158,-0.34,-0.158]],
        fins: [[[-0.30,0.165],[-0.46,0.330],[-0.62,0.300],[-0.56,0.250]]]
      },
      republic: {
        half: [[1.00,0],[0.74,0.105],[0.42,0.120],[0.06,0.195],[-0.34,0.205],[-0.60,0.150],[-0.82,0.180],[-1.00,0.105],[-1.00,0]],
        tower: [[0.10,0],[0.24,0.070],[0.08,0.105],[-0.16,0.095],[-0.24,0.045],[-0.22,0]],
        turrets: [[0.58,0,0.050],[0.28,0.085,0.045],[-0.10,0.135,0.050],[-0.44,0.130,0.045]],
        engines: [[-0.98,0.050,0.060],[-0.98,-0.050,0.060]],
        seams: [[0.40,0.110,0.40,-0.110],[0.02,0.185,0.02,-0.185],[-0.38,0.195,-0.38,-0.195]],
        rings: [[-0.20,0.42,0.14]]
      }
    },
    battleship: {
      empire: {
        half: [[0.98,0],[0.62,0.085],[0.30,0.110],[-0.06,0.175],[-0.44,0.185],[-0.70,0.130],[-0.95,0.090],[-0.95,0]],
        tower: [[0.00,0],[0.14,0.060],[0.02,0.090],[-0.18,0.082],[-0.22,0.038],[-0.20,0]],
        turrets: [[0.46,0,0.060],[0.14,0.085,0.050],[-0.24,0.120,0.052]],
        engines: [[-0.93,0.045,0.055],[-0.93,-0.045,0.055]],
        seams: [[0.28,0.105,0.28,-0.105],[-0.14,0.178,-0.14,-0.178]],
        fins: [[[-0.44,0.185],[-0.58,0.310],[-0.70,0.280],[-0.66,0.190]]]
      },
      republic: {
        half: [[0.94,0],[0.60,0.115],[0.22,0.130],[-0.12,0.200],[-0.48,0.190],[-0.74,0.215],[-0.92,0.115],[-0.92,0]],
        tower: [[0.02,0],[0.16,0.070],[0.00,0.100],[-0.20,0.090],[-0.24,0.042],[-0.22,0]],
        turrets: [[0.50,0,0.055],[0.12,0.095,0.050],[-0.28,0.130,0.052]],
        engines: [[-0.90,0.055,0.058],[-0.90,-0.055,0.058]],
        seams: [[0.24,0.125,0.24,-0.125],[-0.18,0.198,-0.18,-0.198]],
        rings: [[-0.26,0.38,0.12]]
      }
    },
    cruiser: {
      empire: {
        half: [[0.96,0],[0.54,0.062],[0.16,0.085],[-0.22,0.125],[-0.60,0.110],[-0.90,0.062],[-0.90,0]],
        tower: [[-0.02,0],[0.10,0.045],[-0.02,0.068],[-0.20,0.060],[-0.22,0.028],[-0.20,0]],
        turrets: [[0.42,0,0.048],[0.00,0.072,0.042]],
        engines: [[-0.88,0.032,0.045],[-0.88,-0.032,0.045]],
        seams: [[0.20,0.082,0.20,-0.082],[-0.26,0.122,-0.26,-0.122]],
        fins: [[[-0.46,0.118],[-0.58,0.215],[-0.70,0.190],[-0.66,0.112]]]
      },
      republic: {
        half: [[0.92,0],[0.50,0.085],[0.10,0.095],[-0.28,0.140],[-0.62,0.118],[-0.88,0.078],[-0.88,0]],
        tower: [[0.00,0],[0.12,0.052],[-0.02,0.076],[-0.22,0.066],[-0.24,0.030],[-0.22,0]],
        turrets: [[0.46,0,0.045],[-0.04,0.082,0.042]],
        engines: [[-0.86,0.040,0.048],[-0.86,-0.040,0.048]],
        seams: [[0.16,0.090,0.16,-0.090],[-0.32,0.136,-0.32,-0.136]],
        rings: [[-0.34,0.28,0.10]]
      }
    },
    carrier: {
      empire: {
        half: [[0.76,0],[0.60,0.160],[0.14,0.225],[-0.36,0.240],[-0.74,0.180],[-0.88,0.075],[-0.88,0]],
        tower: [[0.30,0.150],[0.44,0.195],[0.30,0.225],[0.14,0.215],[0.16,0.155]],
        turrets: [[-0.60,0.195,0.040]],
        engines: [[-0.86,0.055,0.055],[-0.86,-0.055,0.055]],
        deck: [-0.56,-0.095,0.95,0.190]
      },
      republic: {
        half: [[0.74,0],[0.58,0.170],[0.10,0.235],[-0.40,0.245],[-0.76,0.185],[-0.88,0.080],[-0.88,0]],
        tower: [[0.28,0.158],[0.42,0.202],[0.28,0.232],[0.12,0.222],[0.14,0.162]],
        turrets: [[-0.62,0.200,0.040]],
        engines: [[-0.86,0.060,0.058],[-0.86,-0.060,0.058]],
        deck: [-0.58,-0.100,0.98,0.200]
      }
    },
    destroyer: {
      empire: {
        half: [[1.00,0],[0.44,0.048],[-0.08,0.070],[-0.56,0.090],[-0.88,0.048],[-0.88,0]],
        tower: [[-0.10,0],[0.00,0.034],[-0.14,0.050],[-0.28,0.044],[-0.28,0]],
        turrets: [[0.34,0,0.038]],
        engines: [[-0.86,0.026,0.040],[-0.86,-0.026,0.040]],
        seams: [[0.08,0.066,0.08,-0.066]]
      },
      republic: {
        half: [[0.98,0],[0.42,0.058],[-0.10,0.078],[-0.58,0.096],[-0.86,0.055],[-0.86,0]],
        tower: [[-0.12,0],[-0.02,0.038],[-0.16,0.054],[-0.30,0.048],[-0.30,0]],
        turrets: [[0.32,0,0.038]],
        engines: [[-0.84,0.030,0.042],[-0.84,-0.030,0.042]],
        seams: [[0.06,0.074,0.06,-0.074]]
      }
    },
    marine: {
      empire: {
        half: [[0.78,0],[0.56,0.115],[0.08,0.180],[-0.40,0.195],[-0.80,0.130],[-0.80,0]],
        tower: [[-0.06,0],[0.08,0.055],[-0.08,0.085],[-0.26,0.075],[-0.28,0.035],[-0.26,0]],
        turrets: [[0.40,0,0.042]],
        engines: [[-0.78,0.045,0.050],[-0.78,-0.045,0.050]],
        clamps: [[0.78,0.045,1.02,0.165],[0.78,-0.045,1.02,-0.165]]
      },
      republic: {
        half: [[0.76,0],[0.54,0.125],[0.04,0.188],[-0.42,0.200],[-0.80,0.138],[-0.80,0]],
        tower: [[-0.08,0],[0.06,0.058],[-0.10,0.088],[-0.28,0.078],[-0.30,0.036],[-0.28,0]],
        turrets: [[0.38,0,0.042]],
        engines: [[-0.78,0.050,0.052],[-0.78,-0.050,0.052]],
        clamps: [[0.76,0.050,1.00,0.172],[0.76,-0.050,1.00,-0.172]]
      }
    }
  };

  /* ── 艦艇渲染 ───────────────────────── */
  function renderShip(ctx, spec, s, fc, detail) {
    ctx.save();
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    /* 1. 引擎尾焰（在艦體之後） */
    if (spec.engines) {
      spec.engines.forEach(([ex, ey, er]) => {
        [ey, -ey].forEach(yy => {
          if (yy !== ey && ey === 0) return;
          const g = ctx.createRadialGradient(ex, yy, 0, ex - er * 2.2, yy, er * 4.2);
          g.addColorStop(0, fc.accent);
          g.addColorStop(0.35, fc.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.ellipse(ex - er * 1.6, yy, er * 3.4, er * 1.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        });
      });
    }

    /* 2. 共和艦的環狀結構（在艦體之後，露出上下緣） */
    if (spec.rings && detail) {
      spec.rings.forEach(([rx, rw, rh]) => {
        ctx.strokeStyle = fc.colorDim;
        ctx.lineWidth = 0.030;
        ctx.beginPath();
        ctx.ellipse(rx, 0, rw, rh, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    /* 3. 背鰭／舷外臂 */
    if (spec.fins) {
      ctx.fillStyle = fc.hull;
      ctx.strokeStyle = fc.colorDim;
      ctx.lineWidth = 0.022;
      spec.fins.forEach(f => {
        [1, -1].forEach(sgn => {
          poly(ctx, f.map(p => [p[0], p[1] * sgn]));
          ctx.fill(); ctx.stroke();
        });
      });
    }

    /* 4. 登艦夾具 */
    if (spec.clamps) {
      ctx.strokeStyle = fc.colorDim;
      ctx.lineWidth = 0.050;
      spec.clamps.forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });
    }

    /* 5. 艦體：頂面受光、底面陰影 */
    const g = ctx.createLinearGradient(0, -0.26, 0, 0.30);
    g.addColorStop(0, fc.accent);
    g.addColorStop(0.42, fc.color);
    g.addColorStop(1, fc.colorDim);
    ctx.fillStyle = g;
    hullPath(ctx, spec.half);
    ctx.fill();

    /* 6. 裝甲板縫 */
    if (spec.seams && detail) {
      ctx.save();
      hullPath(ctx, spec.half);
      ctx.clip();
      ctx.strokeStyle = 'rgba(0,0,0,0.38)';
      ctx.lineWidth = 0.020;
      spec.seams.forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });
      ctx.restore();
    }

    /* 7. 飛行甲板（空母） */
    if (spec.deck) {
      const [dx, dy, dw, dh] = spec.deck;
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(dx, dy, dw, dh);
      if (detail) {
        ctx.strokeStyle = fc.accent;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 0.016;
        ctx.beginPath();
        ctx.moveTo(dx + 0.04, dy + dh / 2); ctx.lineTo(dx + dw - 0.04, dy + dh / 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    /* 8. 上層結構 */
    if (spec.tower) {
      ctx.fillStyle = fc.hull;
      ctx.strokeStyle = fc.accent;
      ctx.lineWidth = 0.018;
      [1, -1].forEach(sgn => {
        poly(ctx, spec.tower.map(p => [p[0], p[1] * sgn]));
        ctx.fill();
        if (detail) ctx.stroke();
      });
    }

    /* 9. 砲塔 */
    if (spec.turrets && detail) {
      spec.turrets.forEach(([tx, ty, tr]) => {
        [ty, -ty].forEach(yy => {
          if (yy !== ty && ty === 0) return;
          ctx.fillStyle = fc.hull;
          ctx.strokeStyle = fc.accent;
          ctx.lineWidth = 0.014;
          ctx.beginPath(); ctx.arc(tx, yy, tr, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          // 砲管
          ctx.strokeStyle = fc.colorDim;
          ctx.lineWidth = 0.022;
          ctx.beginPath();
          ctx.moveTo(tx + tr * 0.6, yy); ctx.lineTo(tx + tr * 2.1, yy);
          ctx.stroke();
        });
      });
    }

    /* 10. 艦體邊緣高光：縮小後主要靠這道邊光維持辨識 */
    ctx.strokeStyle = fc.accent;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 0.030;
    hullPath(ctx, spec.half);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  /* 要塞另行繪製 */
  function renderFortress(ctx, s, fc, detail) {
    ctx.save();
    ctx.scale(s, s);
    const R = 0.82;

    // 外殼
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i;
      const x = Math.cos(a) * R, y = Math.sin(a) * R;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -R, 0, R);
    g.addColorStop(0, fc.accent); g.addColorStop(0.45, fc.color); g.addColorStop(1, fc.colorDim);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = fc.accent; ctx.lineWidth = 0.035; ctx.stroke();

    // 砲座
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i + Math.PI / 6;
      ctx.strokeStyle = fc.colorDim; ctx.lineWidth = 0.075;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34);
      ctx.lineTo(Math.cos(a) * 0.96, Math.sin(a) * 0.96);
      ctx.stroke();
      if (detail) {
        ctx.fillStyle = fc.hull;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.075, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 核心反應爐
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.40);
    rg.addColorStop(0, '#fff6dc'); rg.addColorStop(0.4, fc.accent);
    rg.addColorStop(1, fc.hull);
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = fc.hull; ctx.lineWidth = 0.030; ctx.stroke();
    ctx.restore();
  }

  /* 艦載機中隊：以小編隊呈現，和艦艇明顯區隔 */
  function renderSquadron(ctx, s, fc, kind, detail) {
    ctx.save();
    ctx.scale(s, s);
    const craft = [[0.55, 0], [-0.10, 0.42], [-0.10, -0.42], [-0.70, 0.78], [-0.70, -0.78]];
    const n = kind === 'attacker' ? 4 : 5;
    craft.slice(0, n).forEach(([cxp, cyp]) => {
      // 曳光
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = fc.color;
      ctx.lineWidth = 0.07;
      ctx.beginPath();
      ctx.moveTo(cxp - 0.12, cyp); ctx.lineTo(cxp - 0.52, cyp);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // 機身：攔截機為尖銳三角，攻擊機較厚實
      ctx.fillStyle = fc.accent;
      ctx.strokeStyle = fc.hull;
      ctx.lineWidth = 0.035;
      ctx.beginPath();
      if (kind === 'attacker') {
        ctx.moveTo(cxp + 0.26, cyp);
        ctx.lineTo(cxp - 0.10, cyp + 0.19);
        ctx.lineTo(cxp - 0.20, cyp);
        ctx.lineTo(cxp - 0.10, cyp - 0.19);
      } else {
        ctx.moveTo(cxp + 0.30, cyp);
        ctx.lineTo(cxp - 0.14, cyp + 0.15);
        ctx.lineTo(cxp - 0.06, cyp);
        ctx.lineTo(cxp - 0.14, cyp - 0.15);
      }
      ctx.closePath();
      ctx.fill();
      if (detail) ctx.stroke();
    });
    ctx.restore();
  }

  function drawShip(ctx, unit, px, py, size, fc, opts) {
    opts = opts || {};
    const detail = size > 13;          // 太小就省略細節，避免糊成一團
    ctx.save();
    ctx.translate(px, py);

    // 落在艦體下方的陰影，讓單位自格線中浮起
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(size * 0.10, size * 0.16, size * 0.92, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.rotate((unit.facing || 0) * Math.PI / 3);

    if (opts.glow) {
      ctx.save();
      ctx.shadowColor = fc.accent;
      ctx.shadowBlur = size * 0.95;
      ctx.globalAlpha = 0.85;
      if (unit.cls === 'fortress') renderFortress(ctx, size, fc, false);
      else {
        const sp = (SHIPS[unit.silhouette] || SHIPS.cruiser)[unit.faction] ||
                   (SHIPS[unit.silhouette] || SHIPS.cruiser).empire;
        ctx.fillStyle = fc.accent;
        hullPathAt(ctx, sp.half, size);
      }
      ctx.restore();
    }

    if (unit.squadron) {
      renderSquadron(ctx, size, fc, unit.squadron, detail);
    } else if (unit.cls === 'fortress') {
      renderFortress(ctx, size, fc, detail);
    } else {
      const byClass = SHIPS[unit.silhouette] || SHIPS.cruiser;
      const spec = byClass[unit.faction] || byClass.empire;
      renderShip(ctx, spec, size, fc, detail);
    }
    ctx.restore();
  }

  function hullPathAt(ctx, half, s) {
    ctx.save(); ctx.scale(s, s);
    hullPath(ctx, half); ctx.fill();
    ctx.restore();
  }

  /* 陣營識別標記：帝國＝日輪，共和＝星環 */
  function drawEnsign(ctx, fac, s) {
    ctx.save(); ctx.scale(s, s); ctx.lineWidth = 0.09; ctx.lineCap = 'round';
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

  /* ── 宙域地形 ───────────────────────
   * corners：該格六個角的螢幕座標；cx, cy：格中心；rad：格半徑
   */
  function drawTerrainHex(ctx, type, corners, cx, cy, rad, q, r) {
    if (type === 'void') return;
    ctx.save();
    ctx.beginPath();
    corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
    ctx.clip();

    const rnd = rngFrom(hash2(q + 1000, r + 1000));

    if (type === 'asteroid') {
      ctx.fillStyle = 'rgba(42,37,30,0.55)';
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      const n = 7 + Math.floor(rnd() * 5);
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2;
        const d = rnd() * rad * 0.82;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
        const rr = rad * (0.07 + rnd() * 0.16);
        // 不規則石塊
        ctx.beginPath();
        const pts = 5 + Math.floor(rnd() * 3);
        for (let k = 0; k < pts; k++) {
          const aa = (k / pts) * Math.PI * 2;
          const rrr = rr * (0.68 + rnd() * 0.5);
          const px = x + Math.cos(aa) * rrr, py = y + Math.sin(aa) * rrr;
          k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath();
        const gg = ctx.createLinearGradient(x, y - rr, x, y + rr);
        gg.addColorStop(0, '#8a7f6c');
        gg.addColorStop(1, '#2f2a22');
        ctx.fillStyle = gg;
        ctx.fill();
      }
    } else if (type === 'nebula') {
      const hue = ['#2f5e52', '#2a4f5e', '#3a4f44'][Math.floor(rnd() * 3)];
      for (let i = 0; i < 4; i++) {
        const x = cx + (rnd() - 0.5) * rad * 1.1;
        const y = cy + (rnd() - 0.5) * rad * 1.1;
        const rr = rad * (0.5 + rnd() * 0.75);
        const gg = ctx.createRadialGradient(x, y, 0, x, y, rr);
        gg.addColorStop(0, hue);
        gg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (type === 'gravity') {
      const gg = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
      gg.addColorStop(0, '#120a1c');
      gg.addColorStop(0.55, '#3b2d4a');
      gg.addColorStop(1, 'rgba(59,45,74,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      ctx.strokeStyle = 'rgba(170,140,220,0.40)';
      for (let i = 1; i <= 3; i++) {
        ctx.lineWidth = Math.max(0.6, rad * 0.030);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad * 0.24 * i, rad * 0.10 * i, rnd() * 0.8, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (type === 'corridor') {
      ctx.fillStyle = 'rgba(32,54,66,0.62)';
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      ctx.strokeStyle = 'rgba(120,190,225,0.30)';
      ctx.lineWidth = Math.max(0.8, rad * 0.045);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - rad, cy + i * rad * 0.34);
        ctx.lineTo(cx + rad, cy + i * rad * 0.34);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* ── 人物肖像 ─────────────────────────
   * 以 FACES 的外貌參數繪製正面平塗風格頭像。目標是「看得出是誰」：
   * 髮型、眼色、眉形、表情、軍裝與配章各自不同，而非寫實描繪。
   */
  function drawPortrait(ctx, w, h, palette, seedStr) {
    const FACES = (window.GAMEDATA && window.GAMEDATA.FACES) || {};
    const f = FACES[seedStr] || {
      skin: '#e0b894', shade: '#bd9472', hair: '#3a3028', hairDark: '#241d18',
      style: 'short', eye: '#54606a', browAngle: -0.06, browThick: 1.0, lidHeavy: 0.25,
      mouth: 'flat', jaw: 1.0, age: 0.3, cap: 'none', facial: 'none', scar: false,
      fem: false, collar: palette ? palette[0] : '#8fa88f'
    };
    const [c1, c2, c3] = palette || ['#8fa88f', '#c3d6c3', '#2c352c'];
    const rnd = rngFrom(hash2(
      [...String(seedStr)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7), 41));

    /* 背景 */
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, c3); bg.addColorStop(1, '#06080e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    ctx.translate(w / 2, h * 0.36);
    ctx.globalAlpha = 0.13; ctx.strokeStyle = c1;
    ctx.lineWidth = Math.max(1, w * 0.006);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rnd();
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * w * 1.7, Math.sin(a) * w * 1.7); ctx.stroke();
    }
    ctx.restore();

    /* 幾何 */
    const cx = w * 0.5, cy = h * 0.420;
    const hw = w * 0.232 * (f.jaw || 1), hh = h * 0.222;
    const L = Math.max(1, w * 0.009);          // 線寬基準

    const faceOutline = () => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - hh * 1.02);
      ctx.bezierCurveTo(cx + hw * 0.92, cy - hh * 1.00, cx + hw * 1.02, cy - hh * 0.30,
        cx + hw * 0.99, cy + hh * 0.10);
      ctx.bezierCurveTo(cx + hw * 0.95, cy + hh * 0.52, cx + hw * 0.58, cy + hh * 0.86,
        cx, cy + hh * 1.04);
      ctx.bezierCurveTo(cx - hw * 0.58, cy + hh * 0.86, cx - hw * 0.95, cy + hh * 0.52,
        cx - hw * 0.99, cy + hh * 0.10);
      ctx.bezierCurveTo(cx - hw * 1.02, cy - hh * 0.30, cx - hw * 0.92, cy - hh * 1.00,
        cx, cy - hh * 1.02);
      ctx.closePath();
    };

    /* 後層頭髮（束起、鮑伯、後梳需要） */
    ctx.fillStyle = f.hairDark;
    if (f.style === 'tied') {
      ctx.beginPath();
      ctx.ellipse(cx, cy - hh * 0.30, hw * 1.16, hh * 1.12, 0, Math.PI, 0);
      ctx.fill();
      // 腦後束髮
      ctx.beginPath();
      ctx.ellipse(cx, cy + hh * 0.30, hw * 0.42, hh * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.style === 'bob') {
      ctx.beginPath();
      ctx.moveTo(cx - hw * 1.22, cy - hh * 0.30);
      ctx.quadraticCurveTo(cx - hw * 1.28, cy + hh * 0.95, cx - hw * 0.72, cy + hh * 1.00);
      ctx.lineTo(cx + hw * 0.72, cy + hh * 1.00);
      ctx.quadraticCurveTo(cx + hw * 1.28, cy + hh * 0.95, cx + hw * 1.22, cy - hh * 0.30);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, cy - hh * 0.26, hw * 1.08, hh * 1.06, 0, Math.PI, 0);
      ctx.fill();
    }

    /* 頸 */
    ctx.fillStyle = f.shade;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.30, cy + hh * 0.74);
    ctx.lineTo(cx + hw * 0.30, cy + hh * 0.74);
    ctx.lineTo(cx + hw * 0.38, cy + hh * 1.62);
    ctx.lineTo(cx - hw * 0.38, cy + hh * 1.62);
    ctx.closePath(); ctx.fill();

    /* 臉 */
    ctx.fillStyle = f.skin;
    faceOutline(); ctx.fill();

    /* 側面陰影（光源在左上） */
    ctx.save();
    faceOutline(); ctx.clip();
    const sg = ctx.createLinearGradient(cx - hw, cy - hh, cx + hw * 1.1, cy + hh);
    sg.addColorStop(0, 'rgba(255,255,255,0.10)');
    sg.addColorStop(0.52, 'rgba(0,0,0,0)');
    sg.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = sg;
    ctx.fillRect(cx - hw * 1.3, cy - hh * 1.3, hw * 2.6, hh * 2.6);
    // 顴骨
    ctx.globalAlpha = 0.14; ctx.fillStyle = f.shade;
    ctx.beginPath();
    ctx.ellipse(cx - hw * 0.62, cy + hh * 0.28, hw * 0.26, hh * 0.16, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + hw * 0.62, cy + hh * 0.28, hw * 0.26, hh * 0.16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();

    /* 耳 */
    ctx.fillStyle = f.skin;
    [-1, 1].forEach(s => {
      ctx.beginPath();
      ctx.ellipse(cx + s * hw * 1.00, cy + hh * 0.10, hw * 0.13, hh * 0.20, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    /* 眼睛 */
    const eyeY = cy + hh * 0.06;
    const eyeDX = hw * 0.46, eyeW = hw * 0.33, eyeH = hh * 0.175 * (1 - (f.lidHeavy || 0) * 0.42);
    [-1, 1].forEach(s => {
      const ex = cx + s * eyeDX;
      // 眼白
      ctx.fillStyle = '#f4f1ec';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeW, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();
      // 虹膜
      ctx.save();
      ctx.beginPath(); ctx.ellipse(ex, eyeY, eyeW, eyeH, 0, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = f.eye;
      ctx.beginPath(); ctx.arc(ex, eyeY, eyeH * 0.98, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath(); ctx.arc(ex, eyeY, eyeH * 0.46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(ex - eyeH * 0.34, eyeY - eyeH * 0.34, eyeH * 0.26, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // 上眼瞼
      ctx.strokeStyle = '#1d1713';
      ctx.lineWidth = L * (f.fem ? 1.5 : 1.15);
      ctx.beginPath();
      ctx.moveTo(ex - eyeW, eyeY - eyeH * 0.08);
      ctx.quadraticCurveTo(ex, eyeY - eyeH * 1.5, ex + eyeW, eyeY - eyeH * 0.08);
      ctx.stroke();
      // 下緣
      ctx.globalAlpha = 0.45; ctx.lineWidth = L * 0.7;
      ctx.beginPath();
      ctx.moveTo(ex - eyeW * 0.8, eyeY + eyeH * 0.65);
      ctx.quadraticCurveTo(ex, eyeY + eyeH * 1.15, ex + eyeW * 0.8, eyeY + eyeH * 0.65);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // 眼袋（疲態）
      if (f.eyebag) {
        ctx.strokeStyle = f.shade; ctx.globalAlpha = 0.6; ctx.lineWidth = L * 0.8;
        ctx.beginPath();
        ctx.moveTo(ex - eyeW * 0.7, eyeY + eyeH * 1.5);
        ctx.quadraticCurveTo(ex, eyeY + eyeH * 2.0, ex + eyeW * 0.7, eyeY + eyeH * 1.5);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });

    /* 眉 */
    ctx.strokeStyle = f.hairDark;
    ctx.lineCap = 'round';
    ctx.lineWidth = L * 2.0 * (f.browThick || 1);
    [-1, 1].forEach(s => {
      const bx = cx + s * eyeDX;
      const tilt = (f.browAngle || 0) * hh * s;
      ctx.beginPath();
      ctx.moveTo(bx - s * eyeW * 1.05, cy - hh * 0.26 - tilt * 0.2);
      ctx.quadraticCurveTo(bx, cy - hh * 0.40 - tilt, bx + s * eyeW * 1.00, cy - hh * 0.24 + tilt * 0.6);
      ctx.stroke();
    });

    /* 鼻 */
    ctx.strokeStyle = f.shade;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = L * 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.06, cy + hh * 0.18);
    ctx.quadraticCurveTo(cx - hw * 0.14, cy + hh * 0.46, cx + hw * 0.04, cy + hh * 0.50);
    ctx.stroke();
    ctx.globalAlpha = 1;

    /* 嘴 */
    const my = cy + hh * 0.72, mwd = hw * 0.34;
    ctx.strokeStyle = '#8d5a4e';
    ctx.lineWidth = L * 1.5;
    ctx.beginPath();
    if (f.mouth === 'smirk') {
      ctx.moveTo(cx - mwd, my + hh * 0.04);
      ctx.quadraticCurveTo(cx, my + hh * 0.08, cx + mwd * 1.05, my - hh * 0.06);
    } else if (f.mouth === 'firm') {
      ctx.moveTo(cx - mwd, my);
      ctx.quadraticCurveTo(cx, my + hh * 0.05, cx + mwd, my);
    } else if (f.mouth === 'thin') {
      ctx.moveTo(cx - mwd * 0.9, my);
      ctx.lineTo(cx + mwd * 0.9, my);
    } else if (f.mouth === 'soft') {
      ctx.moveTo(cx - mwd, my);
      ctx.quadraticCurveTo(cx, my + hh * 0.12, cx + mwd, my);
    } else {
      ctx.moveTo(cx - mwd, my);
      ctx.quadraticCurveTo(cx, my + hh * 0.06, cx + mwd, my);
    }
    ctx.stroke();

    /* 鬍 */
    if (f.facial === 'moustache') {
      ctx.fillStyle = f.hairDark;
      ctx.beginPath();
      ctx.ellipse(cx, my - hh * 0.14, mwd * 1.15, hh * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.facial === 'stubble') {
      ctx.save();
      faceOutline(); ctx.clip();
      ctx.globalAlpha = 0.20; ctx.fillStyle = f.hairDark;
      ctx.beginPath();
      ctx.ellipse(cx, cy + hh * 0.80, hw * 0.78, hh * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* 疤 */
    if (f.scar) {
      ctx.strokeStyle = '#a7604f'; ctx.globalAlpha = 0.75; ctx.lineWidth = L * 1.1;
      ctx.beginPath();
      ctx.moveTo(cx + hw * 0.52, cy - hh * 0.30);
      ctx.lineTo(cx + hw * 0.78, cy + hh * 0.34);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /* 年歲紋 */
    if ((f.age || 0) > 0.5) {
      ctx.strokeStyle = f.shade; ctx.globalAlpha = 0.45; ctx.lineWidth = L * 0.7;
      [-1, 1].forEach(s => {
        ctx.beginPath();
        ctx.moveTo(cx + s * hw * 0.80, cy - hh * 0.02);
        ctx.lineTo(cx + s * hw * 0.92, cy + hh * 0.10);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.26, cy - hh * 0.50);
      ctx.lineTo(cx + hw * 0.26, cy - hh * 0.50);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /* 前層頭髮 */
    ctx.fillStyle = f.hair;
    ctx.beginPath();
    if (f.style === 'swept') {
      ctx.moveTo(cx - hw * 1.06, cy - hh * 0.30);
      ctx.bezierCurveTo(cx - hw * 1.00, cy - hh * 1.12, cx + hw * 0.90, cy - hh * 1.20,
        cx + hw * 1.06, cy - hh * 0.22);
      ctx.lineTo(cx + hw * 0.82, cy - hh * 0.34);
      ctx.bezierCurveTo(cx + hw * 0.40, cy - hh * 0.78, cx - hw * 0.20, cy - hh * 0.30,
        cx - hw * 0.74, cy - hh * 0.46);
      ctx.closePath();
    } else if (f.style === 'back') {
      ctx.moveTo(cx - hw * 1.06, cy - hh * 0.34);
      ctx.bezierCurveTo(cx - hw * 0.92, cy - hh * 1.18, cx + hw * 0.92, cy - hh * 1.18,
        cx + hw * 1.06, cy - hh * 0.34);
      ctx.lineTo(cx + hw * 0.84, cy - hh * 0.44);
      ctx.bezierCurveTo(cx + hw * 0.50, cy - hh * 0.74, cx - hw * 0.50, cy - hh * 0.74,
        cx - hw * 0.84, cy - hh * 0.44);
      ctx.closePath();
    } else if (f.style === 'crop') {
      ctx.moveTo(cx - hw * 1.04, cy - hh * 0.26);
      ctx.bezierCurveTo(cx - hw * 1.00, cy - hh * 1.10, cx + hw * 1.00, cy - hh * 1.10,
        cx + hw * 1.04, cy - hh * 0.26);
      ctx.lineTo(cx + hw * 0.88, cy - hh * 0.42);
      ctx.bezierCurveTo(cx + hw * 0.60, cy - hh * 0.62, cx - hw * 0.60, cy - hh * 0.62,
        cx - hw * 0.88, cy - hh * 0.42);
      ctx.closePath();
    } else if (f.style === 'tied' || f.style === 'bob') {
      ctx.moveTo(cx - hw * 1.10, cy - hh * 0.22);
      ctx.bezierCurveTo(cx - hw * 1.04, cy - hh * 1.14, cx + hw * 1.04, cy - hh * 1.14,
        cx + hw * 1.10, cy - hh * 0.22);
      ctx.lineTo(cx + hw * 0.86, cy - hh * 0.36);
      ctx.bezierCurveTo(cx + hw * 0.30, cy - hh * 0.86, cx - hw * 0.30, cy - hh * 0.50,
        cx - hw * 0.86, cy - hh * 0.40);
      ctx.closePath();
    } else {
      ctx.moveTo(cx - hw * 1.04, cy - hh * 0.30);
      ctx.bezierCurveTo(cx - hw * 0.98, cy - hh * 1.12, cx + hw * 0.98, cy - hh * 1.12,
        cx + hw * 1.04, cy - hh * 0.30);
      ctx.lineTo(cx + hw * 0.86, cy - hh * 0.46);
      ctx.bezierCurveTo(cx + hw * 0.45, cy - hh * 0.70, cx - hw * 0.45, cy - hh * 0.70,
        cx - hw * 0.86, cy - hh * 0.46);
      ctx.closePath();
    }
    ctx.fill();
    // 髮絲高光
    ctx.strokeStyle = f.hairDark; ctx.globalAlpha = 0.5; ctx.lineWidth = L * 0.8;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * hw * 0.30, cy - hh * 0.98);
      ctx.quadraticCurveTo(cx + i * hw * 0.42, cy - hh * 0.72, cx + i * hw * 0.34, cy - hh * 0.40);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    /* 軍帽 */
    if (f.cap === 'peaked') {
      ctx.fillStyle = c3; ctx.strokeStyle = c1; ctx.lineWidth = L * 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, cy - hh * 0.72, hw * 1.20, hh * 0.52, 0, Math.PI, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#12161d';
      ctx.beginPath();
      ctx.ellipse(cx, cy - hh * 0.72, hw * 1.42, hh * 0.17, 0, 0, Math.PI);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(cx, cy - hh * 0.90, hw * 0.15, 0, Math.PI * 2); ctx.fill();
    } else if (f.cap === 'side') {
      ctx.fillStyle = c3; ctx.strokeStyle = c1; ctx.lineWidth = L * 1.1;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 1.06, cy - hh * 0.62);
      ctx.quadraticCurveTo(cx, cy - hh * 1.42, cx + hw * 1.06, cy - hh * 0.62);
      ctx.quadraticCurveTo(cx, cy - hh * 0.86, cx - hw * 1.06, cy - hh * 0.62);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(cx + hw * 0.62, cy - hh * 0.82, hw * 0.11, 0, Math.PI * 2); ctx.fill();
    }

    /* 制服：肩線、領口、階級章 */
    ctx.save();
    const shoulderTop = h * 0.760;
    const ug = ctx.createLinearGradient(0, shoulderTop - h * 0.06, 0, h);
    ug.addColorStop(0, c3); ug.addColorStop(1, '#080b11');
    ctx.fillStyle = ug;
    ctx.strokeStyle = f.collar || c1; ctx.lineWidth = L * 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.02, h);
    ctx.quadraticCurveTo(w * 0.12, shoulderTop, cx - hw * 0.52, shoulderTop - h * 0.015);
    ctx.lineTo(cx + hw * 0.52, shoulderTop - h * 0.015);
    ctx.quadraticCurveTo(w * 0.88, shoulderTop, w * 0.98, h);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // 翻領
    ctx.fillStyle = f.collar || c1;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.56, shoulderTop - h * 0.018);
    ctx.lineTo(cx, shoulderTop + h * 0.070);
    ctx.lineTo(cx - hw * 0.96, shoulderTop + h * 0.048);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + hw * 0.56, shoulderTop - h * 0.018);
    ctx.lineTo(cx, shoulderTop + h * 0.070);
    ctx.lineTo(cx + hw * 0.96, shoulderTop + h * 0.048);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;

    // 肩章與階級條
    ctx.fillStyle = f.collar || c1;
    ctx.fillRect(w * 0.085, shoulderTop + h * 0.028, w * 0.135, h * 0.026);
    ctx.fillRect(w * 0.780, shoulderTop + h * 0.028, w * 0.135, h * 0.026);
    const bars = 1 + Math.round((f.age || 0.3) * 2);
    ctx.fillStyle = '#f2e6c8';
    for (let i = 0; i < bars; i++) {
      ctx.fillRect(w * 0.098 + i * w * 0.040, shoulderTop + h * 0.033, w * 0.026, h * 0.014);
      ctx.fillRect(w * 0.793 + i * w * 0.040, shoulderTop + h * 0.033, w * 0.026, h * 0.014);
    }
    ctx.restore();

    /* 暗角與外框 */
    const vg = ctx.createRadialGradient(cx, cy, w * 0.16, cx, h * 0.5, w * 0.82);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.58)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = c1; ctx.globalAlpha = 0.7;
    ctx.lineWidth = Math.max(1, w * 0.013);
    ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
    ctx.globalAlpha = 1;
  }
  /* ── 星空／星雲背景 ─────────────────── */
  function makeStarfield(w, h, seedStr) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const rnd = rngFrom(hash2(
      [...String(seedStr || 'sf')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11), 7));

    const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    g.addColorStop(0, '#060910');
    g.addColorStop(0.55, '#080b14');
    g.addColorStop(1, '#04060c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // 深層星雲
    for (let i = 0; i < 6; i++) {
      const cx = rnd() * w, cy = rnd() * h, rad = (0.22 + rnd() * 0.40) * Math.min(w, h);
      const hue = ['#1b3a5e', '#2a2252', '#123c44', '#3a2440', '#153050'][i % 5];
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      rg.addColorStop(0, hue); rg.addColorStop(0.6, hue + '55'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.30; ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
    }
    // 雲氣：以拉長的放射漸層疊出，不用粗線條（粗線條邊緣生硬，會變成色帶）
    for (let i = 0; i < 30; i++) {
      const x = rnd() * w, y = rnd() * h;
      const len = (0.10 + rnd() * 0.26) * Math.min(w, h);
      const a = rnd() * Math.PI;
      const tint = ['#2a5478', '#413566', '#1d5050', '#35406e'][Math.floor(rnd() * 4)];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.scale(1, 0.22 + rnd() * 0.18);
      const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
      cg.addColorStop(0, tint);
      cg.addColorStop(0.45, tint + '66');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.16 + rnd() * 0.12;
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(0, 0, len, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // 星點（三層，營造景深）
    const layers = [
      { n: (w * h) / 5200, r: [0.3, 0.9], a: [0.18, 0.45] },
      { n: (w * h) / 7000, r: [0.6, 1.5], a: [0.35, 0.75] },
      { n: (w * h) / 26000, r: [1.1, 2.4], a: [0.65, 1.0] }
    ];
    layers.forEach(L => {
      for (let i = 0; i < L.n; i++) {
        const x = rnd() * w, y = rnd() * h;
        const r = L.r[0] + rnd() * (L.r[1] - L.r[0]);
        const a = L.a[0] + rnd() * (L.a[1] - L.a[0]);
        const tint = rnd();
        ctx.globalAlpha = a;
        ctx.fillStyle = tint > 0.90 ? '#ffd9a8' : (tint > 0.80 ? '#a8c8ff' : '#ffffff');
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        // 亮星加十字芒
        if (r > 1.8) {
          ctx.globalAlpha = a * 0.5;
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(x - r * 3, y); ctx.lineTo(x + r * 3, y);
          ctx.moveTo(x, y - r * 3); ctx.lineTo(x, y + r * 3);
          ctx.stroke();
        }
      }
    });
    ctx.globalAlpha = 1;

    // 遠方恆星
    const sx = rnd() * w, sy = rnd() * h * 0.5;
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.min(w, h) * 0.20);
    sg.addColorStop(0, 'rgba(255,245,220,0.55)');
    sg.addColorStop(0.15, 'rgba(255,215,160,0.18)');
    sg.addColorStop(1, 'rgba(255,200,140,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(sx, sy, Math.min(w, h) * 0.20, 0, Math.PI * 2); ctx.fill();

    return cv;
  }

  window.Art = { SHIPS, drawShip, drawEnsign, drawPortrait, drawTerrainHex, makeStarfield, poly };
})();
