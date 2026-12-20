/* 《破阵：秦俑》V2 独立渲染模块：掉落物高辨识、怒目杂兵、全流派披挂、随身血条、四关主题与首领特效 */
(function (global) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function getRouteLevels(skills) {
    return {
      legion: (skills.legion_infantry || 0) + (skills.legion_crossbow || 0) + (skills.legion_banner || 0),
      general: (skills.general_rank || 0) + (skills.general_halberd || 0) + (skills.general_aura || 0),
      mohist: (skills.mohist_turret || 0) + (skills.mohist_kite || 0) + (skills.mohist_mercury || 0)
    };
  }

  function drawTombFloor(ctx, state, stage, camX, camY, w, h) {
    const theme = stage.theme;
    ctx.fillStyle = theme.bg;
    ctx.fillRect(camX - 16, camY - 16, w + 32, h + 32);

    const tile = 64;
    const startX = Math.floor(camX / tile) * tile;
    const startY = Math.floor(camY / tile) * tile;
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x <= camX + w + tile; x += tile) {
      ctx.moveTo(x, camY - tile);
      ctx.lineTo(x, camY + h + tile);
    }
    for (let y = startY; y <= camY + h + tile; y += tile) {
      ctx.moveTo(camX - tile, y);
      ctx.lineTo(camX + w + tile, y);
    }
    ctx.stroke();

    // 地砖纹饰点缀
    for (let x = startX; x <= camX + w; x += tile) {
      for (let y = startY; y <= camY + h; y += tile) {
        const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233 + stage.id * 4.1)) % 1;
        if (hash < 0.09) {
          ctx.fillStyle = theme.accent;
          ctx.fillRect(x + 8, y + 8, tile - 16, tile - 16);
          if (stage.id === 4) {
            ctx.strokeStyle = 'rgba(240, 185, 65, 0.22)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 12, y + 12, tile - 24, tile - 24);
          }
        }
      }
    }

    // 第 3 关：水银暗河带
    if (stage.hazard === 'mercury_river' && state.riverBands) {
      state.riverBands.forEach((band) => {
        const grad = ctx.createLinearGradient(0, band.y - band.halfH, 0, band.y + band.halfH);
        grad.addColorStop(0, 'rgba(34, 139, 230, 0)');
        grad.addColorStop(0.25, 'rgba(77, 171, 247, 0.25)');
        grad.addColorStop(0.5, 'rgba(140, 212, 255, 0.36)');
        grad.addColorStop(0.75, 'rgba(77, 171, 247, 0.25)');
        grad.addColorStop(1, 'rgba(34, 139, 230, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(camX - 20, band.y - band.halfH, w + 40, band.halfH * 2);

        // 水银波纹
        ctx.strokeStyle = 'rgba(180, 230, 255, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const waveOff = state.elapsed * 32;
        for (let wx = startX; wx <= camX + w + tile; wx += 48) {
          const wy = band.y + Math.sin((wx + waveOff) * 0.04) * (band.halfH * 0.38);
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 24, wy);
        }
        ctx.stroke();
      });
    }

    // 第 2 关：地面定时十字暗弩陷阱格
    if (stage.hazard === 'crossbow_traps' && state.traps) {
      state.traps.forEach((tr) => {
        ctx.save();
        ctx.translate(tr.x, tr.y);
        const s = tr.size;
        if (tr.state === 'warn') {
          const blink = 0.3 + 0.35 * Math.sin(state.elapsed * 28);
          ctx.fillStyle = `rgba(255, 80, 60, ${blink})`;
          ctx.strokeStyle = '#ff6b6b';
        } else if (tr.state === 'active') {
          ctx.fillStyle = 'rgba(255, 196, 61, 0.42)';
          ctx.strokeStyle = '#ffe066';
        } else {
          ctx.fillStyle = 'rgba(90, 42, 34, 0.32)';
          ctx.strokeStyle = 'rgba(180, 88, 72, 0.4)';
        }
        ctx.lineWidth = 2;
        ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.strokeRect(-s / 2, -s / 2, s, s);
        // 十字机括符号
        ctx.strokeStyle = tr.state === 'idle' ? 'rgba(180, 90, 75, 0.45)' : '#fff3bf';
        ctx.beginPath();
        ctx.moveTo(-s * 0.3, 0); ctx.lineTo(s * 0.3, 0);
        ctx.moveTo(0, -s * 0.3); ctx.lineTo(0, s * 0.3);
        ctx.stroke();
        ctx.restore();
      });
    }

    // 秦陵大殿封闭青铜石墙边界（±ARENA_HALF_W, ±ARENA_HALF_H）
    const hw = state.arenaHalfW || 460;
    const hh = state.arenaHalfH || 690;
    const wallT = 26;
    // 外侧深渊遮罩
    ctx.fillStyle = 'rgba(4, 3, 2, 0.86)';
    ctx.fillRect(camX - 40, camY - 40, (-hw - wallT) - (camX - 40), h + 80); // 左
    ctx.fillRect(hw + wallT, camY - 40, (camX + w + 40) - (hw + wallT), h + 80); // 右
    ctx.fillRect(-hw - wallT, camY - 40, (hw + wallT) * 2, (-hh - wallT) - (camY - 40)); // 上
    ctx.fillRect(-hw - wallT, hh + wallT, (hw + wallT) * 2, (camY + h + 40) - (hh + wallT)); // 下
    // 石墙主体
    ctx.fillStyle = '#332920';
    ctx.fillRect(-hw - wallT, -hh - wallT, (hw + wallT) * 2, wallT);
    ctx.fillRect(-hw - wallT, hh, (hw + wallT) * 2, wallT);
    ctx.fillRect(-hw - wallT, -hh, wallT, hh * 2);
    ctx.fillRect(hw, -hh, wallT, hh * 2);
    // 城砖垛口纹理
    ctx.fillStyle = 'rgba(138, 108, 72, 0.28)';
    for (let bx = -hw; bx < hw; bx += 44) {
      ctx.fillRect(bx + 2, -hh - wallT + 4, 36, wallT - 8);
      ctx.fillRect(bx + 2, hh + 4, 36, wallT - 8);
    }
    for (let by = -hh; by < hh; by += 44) {
      ctx.fillRect(-hw - wallT + 4, by + 2, wallT - 8, 36);
      ctx.fillRect(hw + 4, by + 2, wallT - 8, 36);
    }
    // 金色青铜内框线
    ctx.strokeStyle = 'rgba(240, 185, 65, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  }

  function drawHazardZones(ctx, state) {
    // 通用圆形/矩形预警区（Boss 砸地、陨落天罚、玄鸟轰炸、铜车马冲锋、剑阵瞄准线）
    if (state.warnZones) {
      state.warnZones.forEach((z) => {
        const p = clamp(1 - z.timer / z.maxTimer, 0, 1);
        ctx.save();
        if (z.kind === 'circle') {
          ctx.fillStyle = `rgba(255, 65, 50, ${0.14 + p * 0.24})`;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
          ctx.fill();
          // 收缩内圈提示命中时机
          ctx.strokeStyle = z.color || '#ffdf6b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `rgba(255, 223, 107, ${0.28 + p * 0.35})`;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.r * p, 0, Math.PI * 2);
          ctx.fill();
        } else if (z.kind === 'line') {
          ctx.strokeStyle = `rgba(255, 92, 77, ${0.45 + p * 0.55})`;
          ctx.lineWidth = 2 + p * 3;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(z.x1, z.y1);
          ctx.lineTo(z.x2, z.y2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      });
    }

    // 铜车马直线红带预警
    state.enemies.forEach((e) => {
      if (e.id === 'boss_chariot' && e.aiState === 'windup') {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.chargeAngle);
        const blink = 0.24 + 0.18 * Math.sin(state.elapsed * 26);
        ctx.fillStyle = `rgba(255, 70, 55, ${blink})`;
        ctx.fillRect(0, -e.radius * 0.9, e.chargeLen, e.radius * 1.8);
        ctx.strokeStyle = 'rgba(255, 110, 90, 0.88)';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -e.radius * 0.9, e.chargeLen, e.radius * 1.8);
        ctx.restore();
      }
    });
  }

  function drawRelics(ctx, state) {
    const isRecruitMode = (state.skills.legion_infantry || 0) > 0;
    const accent = isRecruitMode ? '#ff8e7a' : '#63e6be';

    state.relics.forEach((r) => {
      const pulse = Math.sin(r.pulse);
      const s = r.size + pulse * 1.2;
      ctx.save();
      ctx.translate(r.x, r.y);

      // 脚下脉冲虚线感应圈
      ctx.strokeStyle = isRecruitMode ? 'rgba(255, 142, 122, 0.55)' : 'rgba(99, 230, 190, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.95 + pulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 残俑底座与主体
      ctx.fillStyle = '#6c645a';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.fillStyle = isRecruitMode ? '#ffd6c9' : '#d3f9d8';
      ctx.fillRect(-4.5, -4.5, 9, 9);

      // 常驻清晰文字标签（+回血 / +收编+血）
      const label = isRecruitMode ? '+收编' : '+回血';
      ctx.font = '800 10px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.fillRect(-20, -s / 2 - 17, 40, 13);
      ctx.fillStyle = accent;
      ctx.fillText(label, 0, -s / 2 - 7);

      ctx.restore();
    });
  }

  function drawGemsAndChests(ctx, state) {
    const t = state.elapsed;
    state.gems.forEach((g) => {
      const bob = Math.sin(t * 5.2 + g.x * 0.1) * 2.6;
      ctx.save();
      ctx.translate(g.x, g.y + bob);

      if (g.kind === 'chest') {
        // 黄金虎符匣：旋转光束 + 大号亮金宝箱
        ctx.save();
        ctx.rotate(t * 1.4);
        ctx.fillStyle = 'rgba(255, 223, 107, 0.24)';
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-3, -24, 6, 48);
        }
        ctx.restore();

        ctx.fillStyle = '#f0b941';
        ctx.strokeStyle = '#fff9db';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-13, -10, 26, 20);
        ctx.strokeRect(-13, -10, 26, 20);
        ctx.fillStyle = '#e0533c';
        ctx.fillRect(-13, -2, 26, 4);
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(-3, -4, 6, 8);

        ctx.font = '800 10px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff3bf';
        ctx.fillText('虎符匣', 0, -15);
      } else if (g.kind === 'heal') {
        // 独立回血道具：【大秦醴泉玉爵】（翠绿十字发光玉杯）
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 19);
        glow.addColorStop(0, 'rgba(64, 240, 175, 0.72)');
        glow.addColorStop(1, 'rgba(64, 240, 175, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#185e47';
        ctx.strokeStyle = '#a6ffe0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 醒目白色十字
        ctx.fillStyle = '#e6fff5';
        ctx.fillRect(-2.2, -6, 4.4, 12);
        ctx.fillRect(-6, -2.2, 12, 4.4);

        ctx.font = '800 9px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#b2f2bb';
        ctx.fillText('+玉爵', 0, -13);
      } else {
        // 经验玉 → 发光“秦半两金玉币”（亮金呼吸光晕圆币 + 中心方孔 + 顶部星芒）
        const r = g.r + 1.4;
        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.3);
        glow.addColorStop(0, 'rgba(255, 238, 150, 0.65)');
        glow.addColorStop(1, 'rgba(255, 212, 59, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffd43b';
        ctx.strokeStyle = '#fff9db';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 秦半两中心方孔
        ctx.fillStyle = '#664308';
        ctx.fillRect(-r * 0.34, -r * 0.34, r * 0.68, r * 0.68);

        // 顶部十字微星芒
        const tw = 0.5 + 0.5 * Math.sin(t * 7 + g.y * 0.2);
        if (tw > 0.35) {
          ctx.strokeStyle = `rgba(255, 255, 240, ${tw})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-3.5, -r - 2); ctx.lineTo(3.5, -r - 2);
          ctx.moveTo(0, -r - 5.5); ctx.lineTo(0, -r + 1.5);
          ctx.stroke();
        }
      }

      ctx.restore();
    });
  }

  function drawOffscreenIndicators(ctx, state, camX, camY, w, h) {
    // 屏幕外的黄金虎符匣边缘方向箭头
    state.gems.forEach((g) => {
      if (g.kind !== 'chest') return;
      const sx = g.x - camX;
      const sy = g.y - camY;
      if (sx >= 16 && sx <= w - 16 && sy >= 70 && sy <= h - 16) return;
      const cx = w / 2;
      const cy = h / 2;
      const ang = Math.atan2(sy - cy, sx - cx);
      const pad = 28;
      const ix = clamp(sx, pad, w - pad);
      const iy = clamp(sy, 86, h - pad);

      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#fff9db';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-7, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawEnemy(ctx, state, e) {
    ctx.save();
    ctx.translate(e.x, e.y);

    const fill = e.flash > 0 ? '#ffffff' : e.slowTimer > 0 ? '#5c94d6' : e.color;
    ctx.fillStyle = fill;
    ctx.strokeStyle = e.isBoss ? '#ffdf8a' : '#160d0e';
    ctx.lineWidth = e.isBoss ? 3 : 1.6;

    const angToP = Math.atan2(state.player.y - e.y, state.player.x - e.x);

    if (e.shape === 'beetle') {
      // 尸蟞：暗紫红甲虫 + 前鳌双刺
      ctx.save();
      ctx.rotate(angToP);
      ctx.strokeStyle = '#e08283';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.radius * 0.6, -4); ctx.lineTo(e.radius + 5, -7);
      ctx.moveTo(e.radius * 0.6, 4); ctx.lineTo(e.radius + 5, 7);
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#1b0d12';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, e.radius * 1.15, e.radius * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawEyes(ctx, 4, 3.2, 1.9, e.eyeColor);
      ctx.restore();
    } else if (e.shape === 'hex') {
      // 重盾甲士：深铁褐六边形 + 重盾边
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI * 2) / 6;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.rotate(angToP);
      ctx.fillStyle = '#332824';
      ctx.fillRect(e.radius * 0.55, -8, 4.5, 16);
      drawEyes(ctx, 3, 4.2, 2.2, e.eyeColor);
      ctx.restore();
    } else if (e.shape === 'thrower') {
      // 百戏掷刃俑：暗赤三角袍体 + 飞刀光点
      ctx.save();
      ctx.rotate(angToP);
      ctx.beginPath();
      ctx.moveTo(e.radius + 3, 0);
      ctx.lineTo(-e.radius * 0.85, -e.radius * 0.95);
      ctx.lineTo(-e.radius * 0.55, 0);
      ctx.lineTo(-e.radius * 0.85, e.radius * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawEyes(ctx, 2, 3.5, 2.0, e.eyeColor);
      ctx.restore();
    } else if (e.shape === 'crane') {
      // 青铜飞鹤兽：宽翼掠影
      ctx.save();
      ctx.rotate(angToP);
      const wing = Math.sin(state.elapsed * 16 + e.x) * 4;
      ctx.beginPath();
      ctx.moveTo(e.radius + 5, 0);
      ctx.lineTo(-6, -e.radius - 5 + wing);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-6, e.radius + 5 - wing);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawEyes(ctx, 5, 2.6, 1.8, e.eyeColor);
      ctx.restore();
    } else if (e.shape === 'alchemist') {
      // 炼丹方士：紫袍八卦圆台 + 飘浮鬼火
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius - 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      ctx.rotate(angToP);
      drawEyes(ctx, 3, 4.2, 2.2, e.eyeColor);
      ctx.restore();
    } else if (e.shape === 'pentagon') {
      // 精英：百戏大力士俑
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.rotate(angToP);
      drawEyes(ctx, 7, 7, 3.2, e.eyeColor);
      ctx.restore();
    } else if (e.shape === 'chariot') {
      // Boss 1：秦陵铜车马
      const ang = e.aiState === 'windup' || e.aiState === 'charge' ? e.chargeAngle : angToP;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#5c4324';
      ctx.fillRect(-24, -e.radius - 5, 48, 9);
      ctx.fillRect(-24, e.radius - 4, 48, 9);
      ctx.fillStyle = fill;
      ctx.fillRect(-35, -24, 70, 48);
      ctx.strokeRect(-35, -24, 70, 48);
      ctx.fillStyle = '#209c7e';
      ctx.beginPath();
      ctx.arc(-4, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffdf8a';
      ctx.fillRect(28, -10, 20, 5);
      ctx.fillRect(28, 5, 20, 5);
      drawEyes(ctx, 18, 9, 3.0, '#ff5c4d');
      ctx.restore();
    } else if (e.shape === 'titan') {
      // Boss 2：扛鼎霸王力士俑
      const jumpScale = e.jumpOffset ? 1 + e.jumpOffset * 0.004 : 1;
      ctx.save();
      ctx.translate(0, -(e.jumpOffset || 0));
      ctx.scale(jumpScale, jumpScale);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 双肩扛青铜巨鼎
      ctx.fillStyle = '#3d5a53';
      ctx.strokeStyle = '#ffdf8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -e.radius * 0.55, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff6b4a';
      ctx.beginPath();
      ctx.arc(0, -e.radius * 0.55, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(angToP);
      drawEyes(ctx, 14, 10, 4, e.eyeColor);
      ctx.restore();
    } else if (e.shape === 'bird') {
      // Boss 3：护陵机关玄鸟
      const ang = e.aiState === 'swoop' ? e.chargeAngle : angToP;
      const flap = Math.sin(state.elapsed * 14) * 9;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(e.radius + 16, 0);
      ctx.lineTo(-10, -e.radius - 20 + flap);
      ctx.lineTo(-22, -10);
      ctx.lineTo(-34, 0);
      ctx.lineTo(-22, 10);
      ctx.lineTo(-10, e.radius + 20 - flap);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#74c0fc';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      drawEyes(ctx, 18, 7, 3.2, '#ffe066');
      ctx.restore();
    } else if (e.shape === 'colossus') {
      // 终极 Boss 4：镇陵十二金人 · 玄甲巨神
      const enraged = e.hp < e.maxHp * 0.5;
      if (enraged) {
        const auraR = e.radius + 14 + Math.sin(state.elapsed * 10) * 5;
        ctx.strokeStyle = 'rgba(255, 92, 77, 0.72)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 巨型玄甲肩甲
      ctx.fillStyle = enraged ? '#61251c' : '#4a3a26';
      ctx.strokeStyle = enraged ? '#ff8e7a' : '#f0b941';
      ctx.lineWidth = 3;
      ctx.fillRect(-e.radius, -26, e.radius * 2, 52);
      ctx.strokeRect(-e.radius, -26, e.radius * 2, 52);
      // 核心躯干八边形
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI * 2) / 8 + Math.PI / 8;
        const px = Math.cos(a) * e.radius * 0.85;
        const py = Math.sin(a) * e.radius * 0.85;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 帝王冠冕
      ctx.fillStyle = '#f0b941';
      ctx.fillRect(-22, -e.radius * 0.82, 44, 9);
      ctx.save();
      ctx.rotate(angToP);
      drawEyes(ctx, 14, 12, 4.4, enraged ? '#ff5c4d' : '#ffdf6b');
      ctx.restore();
    }

    // 受伤杂兵与精英迷你血条（Boss 已有顶部加厚大血条）
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = e.isElite ? 44 : 24;
      const bh = e.isElite ? 5 : 3.5;
      const by = -e.radius - (e.isElite ? 12 : 9);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#ff5c4d';
      ctx.fillRect(-bw / 2, by, bw * clamp(e.hp / e.maxHp, 0, 1), bh);
    }

    ctx.restore();
  }

  function drawEyes(ctx, forward, spread, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(forward, -spread, r, 0, Math.PI * 2);
    ctx.arc(forward, spread, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(ctx, state) {
    const p = state.player;
    const lv = p.level || 1;
    const rl = getRouteLevels(state.skills);
    const generalRankLv = state.skills.general_rank || 0;
    const halberdLv = state.skills.general_halberd || 0;
    const isBlink = state.invulnTimer > 0 && Math.floor(state.invulnTimer * 18) % 2 === 0;
    const faceAng = Math.atan2(p.facingY, p.facingX);

    ctx.save();
    ctx.translate(p.x, p.y);
    if (isBlink) ctx.globalAlpha = 0.58;

    // 1. 通用等级大秦阵纹光盘（每升 3 级更华丽）
    if (lv >= 3 || rl.general > 0 || rl.legion > 0 || rl.mohist > 0) {
      const ringR = p.radius + 9 + Math.min(10, Math.floor(lv / 3) * 2.5);
      ctx.save();
      ctx.rotate(state.elapsed * 0.65);
      ctx.strokeStyle = lv >= 9 ? 'rgba(255, 223, 107, 0.62)' : 'rgba(240, 185, 65, 0.36)';
      ctx.lineWidth = lv >= 6 ? 2.2 : 1.5;
      ctx.setLineDash(lv >= 6 ? [10, 5] : [6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2. 墨家流派背饰：旋转青铜齿轮环 + 悬浮水银灵珠
    if (rl.mohist > 0) {
      const gearR = p.radius + 14;
      ctx.save();
      ctx.rotate(-state.elapsed * 1.6);
      ctx.strokeStyle = '#38d9a9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, gearR, 0, Math.PI * 2);
      ctx.stroke();
      const teeth = Math.min(12, 6 + Math.floor(rl.mohist / 2));
      for (let i = 0; i < teeth; i++) {
        const a = (i * Math.PI * 2) / teeth;
        ctx.fillStyle = '#38d9a9';
        ctx.fillRect(Math.cos(a) * gearR - 2.5, Math.sin(a) * gearR - 2.5, 5, 5);
      }
      ctx.restore();

      const orbCount = Math.min(3, 1 + Math.floor(rl.mohist / 4));
      for (let i = 0; i < orbCount; i++) {
        const a = state.elapsed * 2.6 + (i * Math.PI * 2) / orbCount;
        ctx.fillStyle = '#74c0fc';
        ctx.strokeStyle = '#e7f5ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (gearR + 7), Math.sin(a) * (gearR + 7), 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 3. 兵家流派背饰：迎风摆动赤红“秦”字靠背战旗
    if (rl.legion > 0) {
      const flagCount = rl.legion >= 10 ? 3 : rl.legion >= 4 ? 2 : 1;
      const offsets = flagCount === 1 ? [0] : flagCount === 2 ? [-9, 9] : [-12, 0, 12];
      const wave = Math.sin(state.elapsed * 8) * 3.5;
      offsets.forEach((ox, idx) => {
        const h = idx === 1 && flagCount === 3 ? 34 : 26;
        ctx.save();
        ctx.translate(ox, -p.radius * 0.4);
        ctx.strokeStyle = '#ffdf8a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -h);
        ctx.stroke();
        ctx.fillStyle = idx === 1 && flagCount === 3 ? '#f0b941' : '#e0533c';
        ctx.beginPath();
        ctx.moveTo(0, -h);
        ctx.lineTo(14 + wave, -h + 5);
        ctx.lineTo(0, -h + 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }

    // 4. 陶俑双肩披膊护甲 + 躯干圆形
    ctx.save();
    ctx.rotate(faceAng);
    const hasHeavyArmor = rl.general >= 2 || generalRankLv >= 1;
    // 左右肩甲
    ctx.fillStyle = hasHeavyArmor ? '#f0b941' : '#8f522e';
    ctx.strokeStyle = hasHeavyArmor ? '#fff3bf' : '#3a1f10';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-2, -p.radius * 0.85, hasHeavyArmor ? 8.5 : 6, hasHeavyArmor ? 6 : 4, 0, 0, Math.PI * 2);
    ctx.ellipse(-2, p.radius * 0.85, hasHeavyArmor ? 8.5 : 6, hasHeavyArmor ? 6 : 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 身侧实时可见的手持青铜戈实体
    const wepLen = 22 + halberdLv * 7 + (p.radius - p.baseRadius) * 0.6;
    const wepSwing = Math.sin(state.elapsed * 3.5) * 0.08;
    ctx.save();
    ctx.translate(4, p.radius * 0.72);
    ctx.rotate(-0.35 + wepSwing);
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(0, -2, wepLen, 4);
    ctx.fillStyle = halberdLv >= 3 ? '#ffdf6b' : '#b8e0d2';
    ctx.beginPath();
    ctx.moveTo(wepLen - 10, -2);
    ctx.lineTo(wepLen + 7, 0);
    ctx.lineTo(wepLen - 8, 9 + halberdLv * 1.4);
    ctx.closePath();
    ctx.fill();
    if (halberdLv >= 4) {
      ctx.beginPath();
      ctx.moveTo(wepLen - 10, -2);
      ctx.lineTo(wepLen - 6, -11);
      ctx.lineTo(wepLen - 2, -2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();

    // 陶俑本体
    ctx.fillStyle = generalRankLv >= 3 || rl.general >= 8 ? '#e6a62c' : '#d97a40';
    ctx.strokeStyle = rl.general > 0 || lv >= 6 ? '#fff3bf' : '#4a2614';
    ctx.lineWidth = rl.general > 0 ? 2.8 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 朝向战盔额带
    ctx.fillStyle = '#2b170b';
    ctx.beginPath();
    ctx.arc(Math.cos(faceAng) * p.radius * 0.45, Math.sin(faceAng) * p.radius * 0.45, Math.max(2.6, p.radius * 0.16), 0, Math.PI * 2);
    ctx.fill();

    // 5. 头顶军阶冠饰进化（随 generalRank 或通用等级自动进化）
    const crownTier = Math.max(generalRankLv, Math.floor((lv - 1) / 3));
    if (crownTier >= 1) {
      ctx.fillStyle = '#f0b941';
      if (crownTier === 1) {
        ctx.fillRect(-7, -p.radius - 4, 14, 4);
      } else if (crownTier === 2) {
        ctx.fillRect(-9, -p.radius - 5, 18, 5);
        ctx.fillRect(-4, -p.radius - 10, 8, 5);
      } else if (crownTier === 3 || crownTier === 4) {
        ctx.fillRect(-11, -p.radius - 6, 22, 6);
        ctx.fillRect(-9, -p.radius - 13, 5, 7);
        ctx.fillRect(4, -p.radius - 13, 5, 7);
      } else {
        // 满阶大将军：长翎双雉尾鹖冠
        ctx.fillStyle = '#f0b941';
        ctx.fillRect(-13, -p.radius - 6, 26, 6);
        const plumeWave = Math.sin(state.elapsed * 9) * 3;
        ctx.strokeStyle = '#ff5c4d';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-4, -p.radius - 6);
        ctx.quadraticCurveTo(-20, -p.radius - 24, -29, -p.radius - 12 + plumeWave);
        ctx.moveTo(4, -p.radius - 6);
        ctx.quadraticCurveTo(20, -p.radius - 24, 29, -p.radius - 12 - plumeWave);
        ctx.stroke();
      }
    }

    // 6. 主角脚下随身胶囊高亮血条（含白色掉血残影缓冲条）
    const barW = Math.max(46, p.radius * 2.5);
    const barH = 7;
    const barY = p.radius + 9;
    const hpPct = clamp(p.hp / Math.max(1, p.maxHp), 0, 1);
    const ghostPct = clamp((p.hpGhost || p.hp) / Math.max(1, p.maxHp), hpPct, 1);
    const hpColor = hpPct > 0.55 ? '#38d9a9' : hpPct > 0.30 ? '#ffd43b' : '#ff5c4d';

    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
    roundRect(ctx, -barW / 2 - 1.5, barY - 1.5, barW + 3, barH + 3, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 白色残影
    if (ghostPct > hpPct) {
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, -barW / 2, barY, barW * ghostPct, barH, 3);
      ctx.fill();
    }
    // 实时血量
    ctx.fillStyle = hpColor;
    roundRect(ctx, -barW / 2, barY, barW * hpPct, barH, 3);
    ctx.fill();

    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function renderFrame(ctx, state, stage, joystick, w, h) {
    ctx.fillStyle = stage.theme.bg;
    ctx.fillRect(0, 0, w, h);
    if (!state) return;

    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 2 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 2 : 0;
    const camX = state.camera.x - w / 2 + shakeX;
    const camY = state.camera.y - h / 2 + shakeY;

    ctx.save();
    ctx.translate(-camX, -camY);

    drawTombFloor(ctx, state, stage, camX, camY, w, h);

    // 水银毒池
    state.mercuryPools.forEach((m) => {
      const alpha = clamp(m.life / Math.min(1.5, m.maxLife), 0, 1);
      const grad = ctx.createRadialGradient(m.x, m.y, 4, m.x, m.y, m.r);
      grad.addColorStop(0, `rgba(116, 192, 252, ${0.42 * alpha})`);
      grad.addColorStop(0.7, `rgba(34, 139, 230, ${0.26 * alpha})`);
      grad.addColorStop(1, 'rgba(34, 139, 230, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(116, 192, 252, ${0.45 * alpha})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    drawHazardZones(ctx, state);
    drawRelics(ctx, state);
    drawGemsAndChests(ctx, state);

    // 导雷电链
    state.lightningLinks.forEach((ln) => {
      const alpha = clamp(ln.life / 0.14, 0, 1);
      ctx.save();
      ctx.strokeStyle = `rgba(116, 240, 210, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ln.x1, ln.y1);
      ctx.lineTo((ln.x1 + ln.x2) / 2 + (Math.random() - 0.5) * 18, (ln.y1 + ln.y2) / 2 + (Math.random() - 0.5) * 18);
      ctx.lineTo(ln.x2, ln.y2);
      ctx.stroke();
      ctx.restore();
    });

    // 墨家连弩塔
    state.turrets.forEach((t) => {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.fillStyle = '#243a35';
      ctx.strokeStyle = '#38d9a9';
      ctx.lineWidth = 2;
      ctx.fillRect(-12, -12, 24, 24);
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.rotate(t.angle);
      ctx.fillStyle = '#8ff0d2';
      ctx.fillRect(0, -3, 16, 6);
      ctx.restore();
    });

    // 敌人
    state.enemies.forEach((e) => drawEnemy(ctx, state, e));

    // 军团士兵（支持替主挡箭重塑虚影态 & 淬毒秦军锋芒）
    const hasVenom = (state.skills.duo_venom_legion || 0) > 0;
    state.allies.forEach((a) => {
      ctx.save();
      ctx.translate(a.x, a.y);
      if (a.respawnTimer > 0) {
        // 格挡敌弹后化作虚影重塑中
        ctx.globalAlpha = 0.38;
        ctx.strokeStyle = '#8ff0d2';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        return;
      }
      ctx.fillStyle = a.kind === 'crossbow' ? '#ffe066' : '#e0533c';
      ctx.strokeStyle = hasVenom ? '#4dabf7' : '#2a120d';
      ctx.lineWidth = hasVenom ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (a.kind === 'crossbow') {
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(-5, -1.5, 10, 3);
      } else {
        // 步兵俑持小盾提示可挡子弹
        ctx.fillStyle = hasVenom ? '#74c0fc' : '#ffd6c9';
        ctx.fillRect(3, -5, 2.8, 10);
      }
      ctx.restore();
    });

    drawPlayer(ctx, state);

    // 斩击弧光 & 冲击波
    state.slashes.forEach((sl) => {
      const alpha = clamp(sl.life / sl.maxLife, 0, 1);
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = sl.isFull ? 14 : 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, sl.radius - 8, sl.angle - sl.arc / 2, sl.angle + sl.arc / 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff9db';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, sl.radius - 5, sl.angle - sl.arc / 2, sl.angle + sl.arc / 2);
      ctx.stroke();
      ctx.restore();
    });

    state.shockwaves.forEach((sw) => {
      const alpha = clamp(sw.life / sw.maxLife, 0, 1);
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 我方投射物（细长流线型 + 亮金白 / 青铜翠绿 + 机关旋刃）
    state.projectiles.forEach((pr) => {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.kind === 'blade') {
        ctx.rotate(state.elapsed * 22 + pr.x * 0.1);
        ctx.fillStyle = '#38d9a9';
        ctx.strokeStyle = '#ffdf6b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * 3.5, Math.sin(a + Math.PI / 4) * 3.5);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (pr.srcKey === 'mohist_turret') {
        // 墨家翠绿细光梭
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(56, 217, 169, 0.35)';
        ctx.fillRect(-13, -2, 10, 4);
        ctx.fillStyle = '#8ff0d2';
        ctx.beginPath();
        ctx.moveTo(9, 0); ctx.lineTo(-5, -3); ctx.lineTo(-5, 3);
        ctx.closePath();
        ctx.fill();
      } else {
        // 秦弩亮金白细长羽箭
        ctx.rotate(ang);
        ctx.strokeStyle = 'rgba(255, 243, 191, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-14, 0); ctx.lineTo(-5, 0);
        ctx.stroke();
        ctx.fillStyle = '#fff9db';
        ctx.fillRect(-7, -1.6, 13, 3.2);
        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.moveTo(10, 0); ctx.lineTo(4, -3.5); ctx.lineTo(4, 3.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });

    // 敌方危险弹幕（粗纯黑外描边 + 高饱和猩红/妖紫 + 亮白危险内芯）
    state.enemyBullets.forEach((b) => {
      ctx.save();
      ctx.translate(b.x, b.y);
      if (b.kind === 'sword') {
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = '#ff1e38';
        ctx.strokeStyle = '#090304';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(15, 0); ctx.lineTo(-10, -5); ctx.lineTo(-6, 0); ctx.lineTo(-10, 5);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-3, -1.2, 11, 2.4);
      } else if (b.kind === 'saw') {
        // 第 2 关百戏掷刃俑：高速自转黑边猩红十字锯刃飞轮
        ctx.rotate(state.elapsed * 18 + b.x * 0.08);
        ctx.fillStyle = '#ff1e38';
        ctx.strokeStyle = '#080203';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * 3.8, Math.sin(a + Math.PI / 4) * 3.8);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'dart') {
        // 陷阱/铜车马毒矢：黑边绯红尖锥
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = '#ff1e38';
        ctx.strokeStyle = '#080203';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(10, 0); ctx.lineTo(-8, -5.2); ctx.lineTo(-4, 0); ctx.lineTo(-8, 5.2);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(2, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 黑环绯红/妖紫脉冲能量球
        const r = (b.r || 5.8) + 0.8;
        ctx.fillStyle = b.color === '#c084fc' ? '#d946ef' : '#ff1e38';
        ctx.strokeStyle = '#090204';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, r * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // 火油爆弹
    state.bombs.forEach((b) => {
      const p = clamp(b.t / b.dur, 0, 1);
      const bx = b.sx + (b.tx - b.sx) * p;
      const by = b.sy + (b.ty - b.sy) * p - Math.sin(p * Math.PI) * 58;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 146, 43, ${0.32 + p * 0.5})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(b.tx, b.ty, b.r * (0.45 + p * 0.55), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff922b';
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 公输木鸢
    state.kites.forEach((k) => {
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.orbitAngle + Math.PI / 2);
      ctx.fillStyle = '#38d9a9';
      ctx.strokeStyle = '#0f2922';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(11, 8);
      ctx.lineTo(0, 4);
      ctx.lineTo(-11, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // 粒子 & 跳字
    state.particles.forEach((pt) => {
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
      ctx.restore();
    });

    state.floats.forEach((f) => {
      const alpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${f.size}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    });

    ctx.restore();

    // 地宫暗角
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, h * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, stage.theme.vig);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // 屏幕外虎符匣箭头
    drawOffscreenIndicators(ctx, state, camX, camY, w, h);

    // 浮动虚拟摇杆
    if (joystick.active && state.mode === 'playing') {
      ctx.save();
      ctx.fillStyle = 'rgba(240, 185, 65, 0.14)';
      ctx.strokeStyle = 'rgba(240, 185, 65, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joystick.originX, joystick.originY, joystick.maxR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(240, 185, 65, 0.72)';
      ctx.beginPath();
      ctx.arc(joystick.curX, joystick.curY, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  global.QIN_RENDERER = {
    renderFrame,
    getRouteLevels
  };
})(window);
