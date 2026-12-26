/* ============================================================================
 *  涩谷事变 · 狱门疆夺还战 —— 怀玉级多层视差长卷轴地图库 + 肉鸽构筑数据表
 *  逻辑画布：2520 × 720（mapScale=0.9524 铺开 ≈ 2400px 超长世界，约 2.5 屏卷轴）
 *  ES2018 兼容，暴露全局：window.ShibuyaMaps 与 window.ShibuyaData
 * ============================================================================ */
(function (global) {
  'use strict';

  var SB = { W: 2520, H: 720, GROUND: 632, VIEW_W: 1280, VIEW_H: 720 };

  // ===================== 确定性伪随机与绘图小工具 =====================
  function seedOf(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeGrad(ctx, y0, y1, stops) {
    var g = ctx.createLinearGradient(0, y0, 0, y1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function fillRect(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  }

  // ===================== 4 张 2520×720 涩谷长卷轴地图定义 =====================
  // platforms: { x, y, w, style } —— 地图坐标（y 为可站立顶面，与 TBOSS_PLATS 严格重合）
  var MAPS = [
    {
      id: 'shibuya-cross', theme: 'cross', name: '涩谷十字路口 · 万圣夜黑帐',
      sub: 'SHIBUYA SCRAMBLE · VEIL NIGHT',
      platforms: [
        { x: 340,  y: 500, w: 230, style: 'neon' },
        { x: 740,  y: 416, w: 240, style: 'steel' },
        { x: 1140, y: 502, w: 250, style: 'neon' },
        { x: 1560, y: 418, w: 240, style: 'steel' },
        { x: 1920, y: 505, w: 210, style: 'neon' }
      ]
    },
    {
      id: 'shibuya-arcade', theme: 'arcade', name: '道玄坂地下商街 · 霓虹回廊',
      sub: 'DOGENZAKA ARCADE · NEON CORRIDOR',
      platforms: [
        { x: 300,  y: 492, w: 260, style: 'glass' },
        { x: 680,  y: 396, w: 250, style: 'glass' },
        { x: 1080, y: 496, w: 280, style: 'neon' },
        { x: 1500, y: 400, w: 260, style: 'glass' },
        { x: 1880, y: 496, w: 240, style: 'steel' }
      ]
    },
    {
      id: 'shibuya-b1f', theme: 'b1f', name: '涩谷站 B1F · 副都心线检票厅',
      sub: 'SHIBUYA STATION B1F · CONCOURSE',
      platforms: [
        { x: 380,  y: 496, w: 250, style: 'steel' },
        { x: 840,  y: 412, w: 270, style: 'sign' },
        { x: 1320, y: 498, w: 260, style: 'steel' },
        { x: 1760, y: 416, w: 250, style: 'sign' }
      ]
    },
    {
      id: 'shibuya-b5f', theme: 'b5f', name: 'B5F 副都心线站台 · 封锁死线',
      sub: 'FUKUTOSHIN LINE B5F · LOCKDOWN PLATFORM',
      platforms: [
        { x: 460,  y: 504, w: 230, style: 'steel' },
        { x: 1140, y: 432, w: 250, style: 'sign' },
        { x: 1820, y: 504, w: 230, style: 'steel' }
      ]
    }
  ];

  // ===================== 立体带阴影平台绘制（对标 HuaiyuMaps 工艺） =====================
  function drawPlatformShadow(ctx, p) {
    var h = SB.GROUND - p.y;
    if (h <= 0) return;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 2, 12, 0.34)';
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, SB.GROUND + 4, p.w * 0.46, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlatform(ctx, p, t) {
    var x = p.x, y = p.y, w = p.w, h = 22;
    ctx.save();
    if (p.style === 'neon') {
      // 涩谷高架霓虹广告钢梁平台
      var g1 = ctx.createLinearGradient(0, y, 0, y + h);
      g1.addColorStop(0, '#322456');
      g1.addColorStop(0.5, '#1c1332');
      g1.addColorStop(1, '#0e091b');
      ctx.fillStyle = g1;
      ctx.fillRect(x, y, w, h);
      // 顶面反光踏板 + 粉色/金紫霓虹边条
      fillRect(ctx, x, y, w, 3.5, '#e8d8ff');
      fillRect(ctx, x + 6, y + 6, w - 12, 3, 'rgba(255, 76, 134, 0.78)');
      // 底部向下溢出的柔和霓虹漫反射
      var glow = ctx.createLinearGradient(0, y + h, 0, y + h + 46);
      glow.addColorStop(0, 'rgba(255, 76, 134, 0.24)');
      glow.addColorStop(1, 'rgba(255, 76, 134, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x + 8, y + h, w - 16, 46);
      // 桁架斜撑
      ctx.strokeStyle = 'rgba(186, 152, 255, 0.36)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (var sx = x + 12; sx < x + w - 14; sx += 26) {
        ctx.moveTo(sx, y + h - 2); ctx.lineTo(sx + 13, y + 10); ctx.lineTo(sx + 26, y + h - 2);
      }
      ctx.stroke();
      // 两侧端头警示灯
      var blink = 0.55 + 0.45 * Math.sin(t * 3.5 + x * 0.02);
      ctx.fillStyle = 'rgba(255, 215, 106, ' + blink.toFixed(2) + ')';
      ctx.fillRect(x + 2, y + 4, 4, h - 8);
      ctx.fillRect(x + w - 6, y + 4, 4, h - 8);
    } else if (p.style === 'glass') {
      // 地下商街双层玻璃金属天桥
      var g2 = ctx.createLinearGradient(0, y, 0, y + h);
      g2.addColorStop(0, 'rgba(130, 215, 255, 0.48)');
      g2.addColorStop(0.45, 'rgba(34, 52, 92, 0.84)');
      g2.addColorStop(1, 'rgba(14, 18, 38, 0.94)');
      ctx.fillStyle = g2;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(156, 224, 255, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      fillRect(ctx, x, y, w, 3, '#d4f2ff');
      // 玻璃栏杆微光
      ctx.fillStyle = 'rgba(130, 218, 255, 0.14)';
      ctx.fillRect(x + 4, y - 14, w - 8, 14);
      ctx.strokeStyle = 'rgba(164, 228, 255, 0.36)';
      ctx.beginPath();
      ctx.moveTo(x + 4, y - 14); ctx.lineTo(x + w - 4, y - 14);
      for (var gx = x + 28; gx < x + w - 16; gx += 46) {
        ctx.moveTo(gx, y - 14); ctx.lineTo(gx, y);
      }
      ctx.stroke();
    } else if (p.style === 'sign') {
      // 地铁悬挂式大型导视灯箱平台
      fillRect(ctx, x, y, w, h + 4, '#151026');
      ctx.strokeStyle = 'rgba(255, 215, 106, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h + 3);
      fillRect(ctx, x, y, w, 4, '#f6eeff');
      fillRect(ctx, x + 2, y + 5, w - 4, 4, '#b854ff');
      // 顶部吊杆
      ctx.strokeStyle = 'rgba(120, 112, 152, 0.52)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 24, y); ctx.lineTo(x + 24, Math.max(0, y - 240));
      ctx.moveTo(x + w - 24, y); ctx.lineTo(x + w - 24, Math.max(0, y - 240));
      ctx.stroke();
      // 灯箱上微字
      ctx.fillStyle = 'rgba(255, 232, 168, 0.85)';
      ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('副都心線  ·  B1F / B5F  ·  出口 A8', x + w / 2, y + 20);
    } else {
      // 钢架走道平台
      var g3 = ctx.createLinearGradient(0, y, 0, y + h);
      g3.addColorStop(0, '#3a3254');
      g3.addColorStop(0.5, '#221c36');
      g3.addColorStop(1, '#100d1e');
      ctx.fillStyle = g3;
      ctx.fillRect(x, y, w, h);
      fillRect(ctx, x, y, w, 3, '#d9cdf8');
      fillRect(ctx, x + 6, y + 5, w - 12, 2.5, 'rgba(255, 206, 86, 0.72)');
      ctx.strokeStyle = 'rgba(150, 134, 204, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (var kx = x + 10; kx < x + w - 12; kx += 22) {
        ctx.moveTo(kx, y + h); ctx.lineTo(kx + 11, y + 8); ctx.lineTo(kx + 22, y + h);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ===================== 主题 1：涩谷十字路口 · 万圣夜黑帐 =====================
  function crossSky(ctx, cam, t, vw, vh) {
    ctx.fillStyle = makeGrad(ctx, 0, SB.H, [
      [0, '#05030d'], [0.28, '#100824'], [0.64, '#1d0d34'], [1, '#12091f']
    ]);
    ctx.fillRect(0, 0, vw, vh);

    // 巨大半透明黑色「帐」穹顶压顶弧光
    var vx = vw * 0.5 - cam.x * 0.05;
    var dome = ctx.createRadialGradient(vx, -80, 140, vx, 120, 760);
    dome.addColorStop(0, 'rgba(138, 62, 240, 0.34)');
    dome.addColorStop(0.45, 'rgba(72, 24, 140, 0.16)');
    dome.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = dome;
    ctx.fillRect(0, 0, vw, vh);

    // 帐幕垂落的黑色能量丝带
    ctx.save();
    ctx.strokeStyle = 'rgba(162, 108, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(vx, -260, 780, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 92, 148, 0.12)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(vx, -252, 792, 0.20 * Math.PI, 0.80 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  function crossFar(ctx) {
    var r = rng(seedOf('shibuya-cross-far'));
    // 远景城市摩天楼群（0.22 视差，宽 2000 足够覆盖）
    var x = -40;
    while (x < 2100) {
      var bw = 64 + Math.floor(r() * 88);
      var bh = 210 + Math.floor(r() * 270);
      var by = SB.GROUND - bh;
      var g = makeGrad(ctx, by, SB.GROUND, [[0, '#130c28'], [1, '#0c0819']]);
      fillRect(ctx, x, by, bw, bh, g);
      // 楼顶航空红灯
      if (bh > 350) {
        fillRect(ctx, x + bw / 2 - 1, by - 22, 2, 22, '#2d2248');
        fillRect(ctx, x + bw / 2 - 2.5, by - 24, 5, 5, '#ff4668');
      }
      // 稀疏窗格灯火
      for (var wy = by + 18; wy < SB.GROUND - 110; wy += 18) {
        for (var wx = x + 8; wx < x + bw - 12; wx += 14) {
          var roll = r();
          if (roll < 0.24) {
            var col = roll < 0.08 ? 'rgba(255, 98, 152, 0.26)' : (roll < 0.16 ? 'rgba(110, 206, 255, 0.22)' : 'rgba(255, 224, 148, 0.20)');
            fillRect(ctx, wx, wy, 7, 9, col);
          }
        }
      }
      x += bw + 12 + Math.floor(r() * 26);
    }

    // 标志性 SHIBUYA 109 圆柱塔地标剪影（中段偏左）
    var tx = 780, ty = 138, tw = 112, th = SB.GROUND - ty;
    var tg = ctx.createLinearGradient(tx, 0, tx + tw, 0);
    tg.addColorStop(0, '#160d2d'); tg.addColorStop(0.5, '#2b1b4e'); tg.addColorStop(1, '#110a22');
    fillRect(ctx, tx, ty, tw, th, tg);
    ctx.strokeStyle = 'rgba(255, 96, 158, 0.45)'; ctx.lineWidth = 2;
    ctx.strokeRect(tx + 12, ty + 24, tw - 24, 44);
    ctx.fillStyle = 'rgba(255, 114, 174, 0.78)';
    ctx.font = 'bold 26px Impact, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('109', tx + tw / 2, ty + 55);

    // 远景雨雾带（拉开景深）
    var fog = makeGrad(ctx, 290, SB.GROUND, [
      [0, 'rgba(34, 16, 62, 0)'], [0.6, 'rgba(34, 16, 62, 0.34)'], [1, 'rgba(24, 12, 46, 0.62)']
    ]);
    fillRect(ctx, 0, 290, 2200, SB.GROUND - 290, fog);
  }

  function crossMid(ctx) {
    var r = rng(seedOf('shibuya-cross-mid'));
    var labels = ['渋谷駅', '道玄坂', 'センター街', '東急', 'カラオケ', '24H', 'SHIBUYA', '萬聖夜', '居酒屋', 'GAME'];
    var colors = ['#ff4c86', '#5ad2ff', '#ffd666', '#c57aff', '#5cf0b2'];

    // 中景商业楼立面 + 巨幅 LED 屏幕 + 竖排霓虹招牌（0.55 视差）
    for (var i = 0; i < 14; i++) {
      var bx = 20 + i * 165 + Math.floor(r() * 24);
      var bw = 128 + Math.floor(r() * 44);
      var bh = 280 + Math.floor(r() * 190);
      var by = SB.GROUND - bh;
      fillRect(ctx, bx, by, bw, bh, '#140d26');
      ctx.strokeStyle = 'rgba(140, 108, 206, 0.2)'; ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, bh);

      // 巨型 LED 屏（每隔两栋）
      if (i % 3 === 1) {
        var col = colors[i % colors.length];
        fillRect(ctx, bx + 12, by + 34, bw - 24, 82, 'rgba(18, 12, 34, 0.92)');
        ctx.strokeStyle = col; ctx.lineWidth = 2;
        ctx.strokeRect(bx + 12, by + 34, bw - 24, 82);
        // 屏幕柔和霓虹光晕（注意用半透明 rgba，避免实色圆斑挡住文字）
        var lg = ctx.createRadialGradient(bx + bw / 2, by + 75, 10, bx + bw / 2, by + 75, 120);
        lg.addColorStop(0, 'rgba(196, 122, 255, 0.14)');
        lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lg; ctx.fillRect(bx - 30, by + 4, bw + 60, 150);
        ctx.fillStyle = col;
        ctx.font = 'bold 16px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(labels[i % labels.length], bx + bw / 2, by + 80);
      }

      // 侧挂竖排霓虹招牌
      var sc = colors[(i + 2) % colors.length];
      var sx = bx + bw - 10, sy = by + 70 + Math.floor(r() * 80);
      fillRect(ctx, sx, sy, 22, 92, 'rgba(10, 6, 22, 0.92)');
      ctx.strokeStyle = sc; ctx.lineWidth = 1.6; ctx.strokeRect(sx, sy, 22, 92);
      ctx.fillStyle = sc; ctx.font = 'bold 11px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      var txt = labels[(i + 3) % labels.length];
      for (var k = 0; k < Math.min(4, txt.length); k++) {
        ctx.fillText(txt[k], sx + 11, sy + 18 + k * 21);
      }
    }

    // 斜射聚光灯体积光柱
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var li = 0; li < 6; li++) {
      var lx = 180 + li * 360;
      ctx.beginPath();
      ctx.moveTo(lx, 0); ctx.lineTo(lx + 75, 0);
      ctx.lineTo(lx + 240, SB.GROUND); ctx.lineTo(lx + 110, SB.GROUND);
      ctx.closePath();
      ctx.fillStyle = li % 2 === 0 ? 'rgba(180, 96, 255, 0.055)' : 'rgba(90, 200, 255, 0.045)';
      ctx.fill();
    }
    ctx.restore();
  }

  function crossWorld(ctx) {
    // 近景：涩谷街头路灯、破碎护栏、警车剪影、湿润反光沥青与斑马线
    for (var lx = 140; lx < SB.W - 80; lx += 380) {
      // 倾斜街头路灯杆
      fillRect(ctx, lx, 226, 7, SB.GROUND - 226, '#1f1933');
      fillRect(ctx, lx, 226, 46, 5, '#2b2442');
      fillRect(ctx, lx + 30, 231, 18, 5, '#ffe7a6');
      var cone = ctx.createRadialGradient(lx + 38, 240, 8, lx + 38, 360, 175);
      cone.addColorStop(0, 'rgba(255, 228, 152, 0.22)');
      cone.addColorStop(1, 'rgba(255, 228, 152, 0)');
      ctx.fillStyle = cone;
      ctx.fillRect(lx - 120, 230, 320, 360);
    }

    // 路边铁护栏与警戒线
    ctx.strokeStyle = 'rgba(160, 148, 198, 0.38)'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, SB.GROUND - 34); ctx.lineTo(SB.W, SB.GROUND - 34);
    ctx.moveTo(0, SB.GROUND - 16); ctx.lineTo(SB.W, SB.GROUND - 16);
    for (var rx = 24; rx < SB.W; rx += 64) {
      ctx.moveTo(rx, SB.GROUND - 36); ctx.lineTo(rx, SB.GROUND);
    }
    ctx.stroke();

    // 沥青湿润路面（含霓虹倒影与宽斑马线）
    var road = makeGrad(ctx, SB.GROUND, SB.H, [
      [0, '#1e1633'], [0.22, '#130e22'], [1, '#080510']
    ]);
    fillRect(ctx, 0, SB.GROUND, SB.W, SB.H - SB.GROUND, road);
    fillRect(ctx, 0, SB.GROUND, SB.W, 2.5, 'rgba(218, 198, 255, 0.52)');

    // 涩谷十字路口标志性斜向宽斑马线 + 路面中央虚线 + 精致倒影
    ctx.save();
    ctx.fillStyle = 'rgba(228, 224, 246, 0.22)';
    for (var zx = 120; zx < SB.W - 120; zx += 84) {
      ctx.beginPath();
      ctx.moveTo(zx, SB.GROUND + 14);
      ctx.lineTo(zx + 46, SB.GROUND + 14);
      ctx.lineTo(zx + 22, SB.GROUND + 66);
      ctx.lineTo(zx - 24, SB.GROUND + 66);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 街头自动贩卖机与便利店剪影（贴近路边增加涉谷街头烟火细节）
    for (var vx = 260; vx < SB.W - 220; vx += 620) {
      fillRect(ctx, vx, SB.GROUND - 76, 42, 76, '#1c1532');
      ctx.strokeStyle = 'rgba(130, 210, 255, 0.5)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(vx, SB.GROUND - 76, 42, 76);
      fillRect(ctx, vx + 5, SB.GROUND - 68, 32, 34, 'rgba(110, 216, 255, 0.28)');
      fillRect(ctx, vx + 8, SB.GROUND - 24, 26, 12, 'rgba(255, 110, 150, 0.35)');
    }

    // 雨夜地面积水霓虹倒影条
    var reflCols = ['rgba(255,76,134,0.22)', 'rgba(90,210,255,0.20)', 'rgba(196,122,255,0.20)', 'rgba(255,214,102,0.18)'];
    for (var ri = 0; ri < 18; ri++) {
      var rrx = 80 + ri * 140;
      var rg = ctx.createRadialGradient(rrx, SB.GROUND + 34, 4, rrx, SB.GROUND + 34, 68);
      rg.addColorStop(0, reflCols[ri % reflCols.length]);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rrx - 75, SB.GROUND + 4, 150, 74);
    }
  }

  // ===================== 主题 2：道玄坂地下商街 · 霓虹回廊 =====================
  function arcadeSky(ctx, cam, t, vw, vh) {
    ctx.fillStyle = makeGrad(ctx, 0, SB.H, [
      [0, '#070a1a'], [0.35, '#101630'], [0.75, '#1b1438'], [1, '#0e0b1e']
    ]);
    ctx.fillRect(0, 0, vw, vh);
    // 顶部玻璃拱棚透下的紫青夜光
    var g = ctx.createRadialGradient(vw * 0.5, 0, 60, vw * 0.5, 160, 680);
    g.addColorStop(0, 'rgba(86, 186, 255, 0.20)');
    g.addColorStop(0.6, 'rgba(146, 84, 240, 0.10)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);
  }

  function arcadeFar(ctx) {
    // 远景钢架玻璃拱顶骨架（0.22 视差）
    ctx.strokeStyle = 'rgba(130, 188, 255, 0.16)';
    ctx.lineWidth = 3;
    for (var ax = -80; ax < 2100; ax += 220) {
      ctx.beginPath();
      ctx.moveTo(ax, 240);
      ctx.quadraticCurveTo(ax + 110, 20, ax + 220, 240);
      ctx.stroke();
    }
    fillRect(ctx, 0, 0, 2200, 48, '#090c1c');
    // 远景商铺暖暗轮廓
    for (var bx = 0; bx < 2100; bx += 190) {
      fillRect(ctx, bx + 10, 260, 165, SB.GROUND - 260, '#121228');
      fillRect(ctx, bx + 26, 320, 132, 110, 'rgba(92, 178, 255, 0.08)');
    }
  }

  function arcadeMid(ctx) {
    var shops = [
      { n: '薬・ドラッグ', c: '#58e3ff' }, { n: '渋 谷 麺 処', c: '#ff7066' },
      { n: '万 聖 堂', c: '#ffd666' }, { n: '地下街 B1', c: '#c884ff' },
      { n: '喫茶・黒帳', c: '#66f2b4' }, { n: 'GAME BOX', c: '#ff5298' }
    ];
    for (var i = 0; i < 12; i++) {
      var sx = 30 + i * 200;
      var sh = shops[i % shops.length];
      // 商铺门面框架
      fillRect(ctx, sx, 220, 176, SB.GROUND - 220, '#16132b');
      ctx.strokeStyle = 'rgba(146, 138, 214, 0.25)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(sx, 220, 176, SB.GROUND - 220);
      // 发光灯箱招牌
      fillRect(ctx, sx + 12, 242, 152, 42, 'rgba(10, 8, 22, 0.94)');
      ctx.strokeStyle = sh.c; ctx.lineWidth = 2;
      ctx.strokeRect(sx + 12, 242, 152, 42);
      ctx.fillStyle = sh.c; ctx.font = 'bold 16px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(sh.n, sx + 88, 269);
      // 橱窗玻璃（带斜向反光）
      fillRect(ctx, sx + 16, 310, 144, 210, 'rgba(26, 32, 62, 0.72)');
      ctx.fillStyle = 'rgba(190, 232, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(sx + 16, 310); ctx.lineTo(sx + 76, 310);
      ctx.lineTo(sx + 34, 520); ctx.lineTo(sx + 16, 520);
      ctx.closePath(); ctx.fill();
    }
  }

  function arcadeWorld(ctx) {
    // 近景商街立柱与大理石反光地砖
    for (var px = 110; px < SB.W - 60; px += 420) {
      var pg = ctx.createLinearGradient(px - 22, 0, px + 22, 0);
      pg.addColorStop(0, '#14132a'); pg.addColorStop(0.5, '#2b2852'); pg.addColorStop(1, '#100e20');
      fillRect(ctx, px - 20, 0, 40, SB.GROUND, pg);
      fillRect(ctx, px - 4, 80, 8, 220, 'rgba(110, 214, 255, 0.32)');
    }
    var flr = makeGrad(ctx, SB.GROUND, SB.H, [
      [0, '#262044'], [0.24, '#18142e'], [1, '#0c0918']
    ]);
    fillRect(ctx, 0, SB.GROUND, SB.W, SB.H - SB.GROUND, flr);
    fillRect(ctx, 0, SB.GROUND, SB.W, 2.5, 'rgba(176, 226, 255, 0.62)');
    // 透视棋盘格大理石地砖
    ctx.strokeStyle = 'rgba(166, 188, 255, 0.16)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = 0; gx <= SB.W; gx += 72) {
      ctx.moveTo(gx, SB.GROUND); ctx.lineTo(gx - 38, SB.H);
    }
    ctx.moveTo(0, SB.GROUND + 24); ctx.lineTo(SB.W, SB.GROUND + 24);
    ctx.moveTo(0, SB.GROUND + 56); ctx.lineTo(SB.W, SB.GROUND + 56);
    ctx.stroke();
  }

  // ===================== 主题 3：涩谷站 B1F · 副都心线检票厅 =====================
  function b1fSky(ctx, cam, t, vw, vh) {
    ctx.fillStyle = makeGrad(ctx, 0, SB.H, [
      [0, '#090714'], [0.25, '#151028'], [0.75, '#1c1534'], [1, '#0d0919']
    ]);
    ctx.fillRect(0, 0, vw, vh);
  }

  function b1fFar(ctx) {
    // 远景地下大厅纵深天花板日光灯带（0.22 视差）
    fillRect(ctx, 0, 0, 2200, 120, '#0d0a1a');
    for (var lx = 80; lx < 2100; lx += 240) {
      fillRect(ctx, lx, 86, 130, 8, 'rgba(224, 232, 255, 0.55)');
      var glow = ctx.createRadialGradient(lx + 65, 92, 8, lx + 65, 160, 160);
      glow.addColorStop(0, 'rgba(186, 174, 255, 0.16)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow; ctx.fillRect(lx - 80, 86, 290, 220);
    }
    // 远景上行扶梯斜坡剪影
    for (var ex = 220; ex < 1900; ex += 680) {
      ctx.fillStyle = '#141028';
      ctx.beginPath();
      ctx.moveTo(ex, SB.GROUND); ctx.lineTo(ex + 220, 210);
      ctx.lineTo(ex + 310, 210); ctx.lineTo(ex + 90, SB.GROUND);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 215, 106, 0.25)'; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  function b1fMid(ctx) {
    // 中景：成排自动检票闸机 + 副都心线棕/紫巨型导视灯箱
    for (var bx = 120; bx < 2200; bx += 520) {
      fillRect(ctx, bx, 132, 320, 56, '#141026');
      ctx.strokeStyle = 'rgba(255, 215, 106, 0.6)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(bx, 132, 320, 56);
      fillRect(ctx, bx, 132, 320, 7, '#a855f7');
      fillRect(ctx, bx, 139, 320, 3, '#c77a38');
      ctx.fillStyle = '#f2ebff'; ctx.font = 'bold 18px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('渋 谷 駅   B1F  ·  副 都 心 線', bx + 160, 168);
    }
    // 成排地铁检票闸机
    for (var gx = 60; gx < 2200; gx += 120) {
      fillRect(ctx, gx, SB.GROUND - 92, 46, 92, '#221c38');
      ctx.strokeStyle = 'rgba(176, 164, 226, 0.36)'; ctx.lineWidth = 1.2;
      ctx.strokeRect(gx, SB.GROUND - 92, 46, 92);
      fillRect(ctx, gx + 10, SB.GROUND - 82, 26, 10, '#4be8b0');
      fillRect(ctx, gx + 46, SB.GROUND - 64, 18, 28, 'rgba(255, 86, 118, 0.55)');
    }
  }

  function b1fWorld(ctx) {
    // 近景：地铁厚重承重巨柱 + 副都心线色带 + 反光瓷砖地面与黄色盲道
    for (var px = 180; px < SB.W - 80; px += 460) {
      var pg = ctx.createLinearGradient(px - 34, 0, px + 34, 0);
      pg.addColorStop(0, '#141026'); pg.addColorStop(0.5, '#2b2248'); pg.addColorStop(1, '#100c1e');
      fillRect(ctx, px - 32, 0, 64, SB.GROUND, pg);
      fillRect(ctx, px - 32, 250, 64, 10, '#a855f7');
      fillRect(ctx, px - 32, 260, 64, 4, '#ffd76a');
      fillRect(ctx, px - 5, 90, 10, 140, 'rgba(200, 182, 255, 0.25)');
    }
    var flr = makeGrad(ctx, SB.GROUND, SB.H, [
      [0, '#282042'], [0.22, '#1a142e'], [1, '#0b0816']
    ]);
    fillRect(ctx, 0, SB.GROUND, SB.W, SB.H - SB.GROUND, flr);
    fillRect(ctx, 0, SB.GROUND, SB.W, 3, 'rgba(220, 206, 255, 0.58)');
    // 黄色盲道条
    ctx.fillStyle = 'rgba(255, 208, 68, 0.72)';
    for (var tx = 14; tx < SB.W; tx += 44) {
      ctx.fillRect(tx, SB.GROUND + 12, 28, 8);
    }
    ctx.strokeStyle = 'rgba(166, 146, 232, 0.16)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var bx = 0; bx <= SB.W; bx += 84) {
      ctx.moveTo(bx, SB.GROUND); ctx.lineTo(bx + (bx - SB.W / 2) * 0.06, SB.H);
    }
    ctx.stroke();
  }

  // ===================== 主题 4：B5F 副都心线站台 · 封锁死线（BOSS 战） =====================
  function b5fSky(ctx, cam, t, vw, vh) {
    ctx.fillStyle = makeGrad(ctx, 0, SB.H, [
      [0, '#09030b'], [0.35, '#19081c'], [0.75, '#260b22'], [1, '#100512']
    ]);
    ctx.fillRect(0, 0, vw, vh);
    var pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    var rg = ctx.createRadialGradient(vw * 0.5, SB.GROUND * 0.65, 40, vw * 0.5, SB.GROUND * 0.65, 620);
    rg.addColorStop(0, 'rgba(225, 36, 72, ' + (0.18 + 0.08 * pulse).toFixed(3) + ')');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, vw, vh);
  }

  function b5fFar(ctx) {
    // 远景：黑暗隧道拱顶 + 远端血红警示信号灯
    fillRect(ctx, 0, 0, 2200, 140, '#0a040e');
    for (var tx = 100; tx < 2100; tx += 340) {
      fillRect(ctx, tx, 140, 16, SB.GROUND - 140, '#160b1c');
      fillRect(ctx, tx + 4, 210, 8, 16, '#ff3458');
    }
  }

  function b5fMid(ctx) {
    // 中景：停靠在站台边缘的副都心线电车车厢剪影 + 透明安全屏蔽门
    var trainY = 278, trainH = SB.GROUND - trainY - 38;
    fillRect(ctx, 40, trainY, 2140, trainH, '#161124');
    fillRect(ctx, 40, trainY + 12, 2140, 10, '#b95838'); // 副都心线棕条
    fillRect(ctx, 40, trainY + 24, 2140, 5, '#ffd76a');
    for (var wx = 86; wx < 2120; wx += 140) {
      // 车厢亮着幽暗惨白灯光的车窗
      fillRect(ctx, wx, trainY + 48, 96, 94, 'rgba(218, 206, 255, 0.14)');
      ctx.strokeStyle = 'rgba(176, 150, 218, 0.25)'; ctx.lineWidth = 2;
      ctx.strokeRect(wx, trainY + 48, 96, 94);
    }
    // 站台屏蔽门玻璃
    fillRect(ctx, 0, SB.GROUND - 118, 2200, 118, 'rgba(120, 140, 190, 0.08)');
    ctx.strokeStyle = 'rgba(255, 96, 128, 0.32)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, SB.GROUND - 118); ctx.lineTo(2200, SB.GROUND - 118);
    ctx.stroke();
  }

  function b5fWorld(ctx) {
    // 近景：B5F 承重柱、咒术封印地面刻痕与警示盲道
    for (var px = 220; px < SB.W - 100; px += 520) {
      var pg = ctx.createLinearGradient(px - 36, 0, px + 36, 0);
      pg.addColorStop(0, '#140818'); pg.addColorStop(0.5, '#2c1228'); pg.addColorStop(1, '#100614');
      fillRect(ctx, px - 34, 0, 68, SB.GROUND, pg);
      fillRect(ctx, px - 34, 240, 68, 12, '#ff3458');
      ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 15px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('B5F', px, 214);
    }
    var flr = makeGrad(ctx, SB.GROUND, SB.H, [
      [0, '#2a1224'], [0.25, '#190a18'], [1, '#09030a']
    ]);
    fillRect(ctx, 0, SB.GROUND, SB.W, SB.H - SB.GROUND, flr);
    fillRect(ctx, 0, SB.GROUND, SB.W, 3, 'rgba(255, 108, 138, 0.65)');
    ctx.fillStyle = 'rgba(255, 206, 74, 0.72)';
    for (var tx = 16; tx < SB.W; tx += 44) ctx.fillRect(tx, SB.GROUND + 12, 28, 7);
  }

  // ===================== 离屏静态层缓存（far / mid / world） =====================
  var layerCache = {};
  function getStaticLayer(key, w, h, paintFn) {
    if (layerCache[key]) return layerCache[key];
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var c = cv.getContext('2d');
    paintFn(c);
    layerCache[key] = cv;
    return cv;
  }

  // ===================== 动态粒子（雨幕 / 咒力火星 / 闪烁警灯） =====================
  var rainSeeds = [];
  for (var ri = 0; ri < 72; ri++) {
    rainSeeds.push({ x: (ri * 137) % 1400, y: (ri * 83) % 720, len: 14 + (ri % 4) * 6, spd: 320 + (ri % 3) * 90 });
  }

  function drawAtmosphere(ctx, map, cam, t, vw, vh) {
    ctx.save();
    if (map.theme === 'cross') {
      // 斜飞细雨 + 警车红蓝远程闪光
      ctx.strokeStyle = 'rgba(196, 188, 255, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (var i = 0; i < rainSeeds.length; i++) {
        var r = rainSeeds[i];
        var rx = ((r.x - cam.x * 0.8 - t * 140) % vw + vw) % vw;
        var ry = (r.y + t * r.spd) % SB.GROUND;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + r.len);
      }
      ctx.stroke();
      // 远处警灯红蓝交替漫射
      var redOn = Math.sin(t * 7.5) > 0;
      var sx = redOn ? 220 : vw - 220;
      var sg = ctx.createRadialGradient(sx, SB.GROUND - 40, 12, sx, SB.GROUND - 40, 260);
      sg.addColorStop(0, redOn ? 'rgba(255, 42, 74, 0.18)' : 'rgba(54, 152, 255, 0.18)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, SB.GROUND - 300, vw, 320);
    } else {
      // 漂浮的紫色/赤红咒力微粒
      var col = map.theme === 'b5f' ? 'rgba(255, 86, 118, 0.55)' : 'rgba(182, 146, 255, 0.45)';
      ctx.fillStyle = col;
      for (var j = 0; j < 28; j++) {
        var px = ((j * 173 - cam.x * 0.65 + Math.sin(t + j) * 24) % vw + vw) % vw;
        var py = ((j * 97 - t * (16 + (j % 5) * 6)) % SB.GROUND + SB.GROUND) % SB.GROUND;
        ctx.beginPath(); ctx.arc(px, py, 1.5 + (j % 3) * 0.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // ===================== 主渲染入口（与 HuaiyuMaps.drawScene 同签名） =====================
  function drawScene(ctx, map, cam, t) {
    var vw = SB.VIEW_W, vh = SB.VIEW_H;
    var cx = cam ? cam.x : 0;

    // 1) 天空与穹顶氛围层
    if (map.theme === 'cross') crossSky(ctx, cam, t, vw, vh);
    else if (map.theme === 'arcade') arcadeSky(ctx, cam, t, vw, vh);
    else if (map.theme === 'b1f') b1fSky(ctx, cam, t, vw, vh);
    else b5fSky(ctx, cam, t, vw, vh);

    // 2) 远景层（视差 0.22）
    var farCv = getStaticLayer(map.id + '_far', 2200, SB.H, function (c) {
      if (map.theme === 'cross') crossFar(c);
      else if (map.theme === 'arcade') arcadeFar(c);
      else if (map.theme === 'b1f') b1fFar(c);
      else b5fFar(c);
    });
    ctx.drawImage(farCv, -cx * 0.22, 0);

    // 3) 中景层（视差 0.55）
    var midCv = getStaticLayer(map.id + '_mid', 2350, SB.H, function (c) {
      if (map.theme === 'cross') crossMid(c);
      else if (map.theme === 'arcade') arcadeMid(c);
      else if (map.theme === 'b1f') b1fMid(c);
      else b5fMid(c);
    });
    ctx.drawImage(midCv, -cx * 0.55, 0);

    // 4) 近景世界层（视差 1.0，与人物坐标严格对齐）
    var worldCv = getStaticLayer(map.id + '_world', SB.W, SB.H, function (c) {
      if (map.theme === 'cross') crossWorld(c);
      else if (map.theme === 'arcade') arcadeWorld(c);
      else if (map.theme === 'b1f') b1fWorld(c);
      else b5fWorld(c);
    });
    ctx.save();
    ctx.translate(-cx, 0);
    ctx.drawImage(worldCv, 0, 0);

    // 立体平台 + 投影
    if (map.platforms && map.platforms.length) {
      for (var i = 0; i < map.platforms.length; i++) drawPlatformShadow(ctx, map.platforms[i]);
      for (var j = 0; j < map.platforms.length; j++) drawPlatform(ctx, map.platforms[j], t);
    }
    ctx.restore();

    // 5) 动态雨幕 / 咒力微粒前景氛围
    drawAtmosphere(ctx, map, cam, t, vw, vh);
  }

  function mapById(id) {
    for (var i = 0; i < MAPS.length; i++) if (MAPS[i].id === id) return MAPS[i];
    return MAPS[0];
  }

  // ===================== 肉鸽构筑数据表（全本体角色接入 + 四层构筑） =====================
  // 开放全部本体角色（五条悟被狱门疆封印，首通解封）
  var ROSTER = [
    { id: 'yuji',     img: 'kard/itadori.jpg',  tag: '黑色火花',   color: '#ff8a8a' },
    { id: 'megumi',   img: 'kard/megumi.jpg',   tag: '十种影法术', color: '#6ea4ff' },
    { id: 'todo',     img: 'kard/todo.jpg',     tag: '不义游戏',   color: '#f2bf80' },
    { id: 'miwa',     img: 'kard/kasumi.jpg',   tag: '新阴流',     color: '#8ad8f5' },
    { id: 'yuta',     img: 'kard/okkotsu.jpg',  tag: '纯爱战神',   color: '#a8d8ff' },
    { id: 'toji',     img: 'kard/toji.jpg',     tag: '天与暴君',   color: '#e6e8f6' },
    { id: 'higuruma', img: 'kard/higuruma.jpg', tag: '诛伏赐死',   color: '#f0c674' },
    { id: 'hakari',   img: 'kard/kinji.jpg',    tag: '坐杀博徒',   color: '#72f0a8' },
    { id: 'naoya',    img: 'kard/naoya.jpg',    tag: '投射咒法',   color: '#ffd670' },
    { id: 'yuki',     img: 'kard/yuki.jpg',     tag: '星之怒',     color: '#f6a8ff' },
    { id: 'kashimo',  img: 'kard/kashimo.jpg',  tag: '幻兽琥珀',   color: '#9ecbff' },
    { id: 'choso',    img: 'kard/choso.jpg',    tag: '赤血操术',   color: '#ff667e' },
    { id: 'geto',     img: 'kard/geto.jpg',     tag: '咒灵操术',   color: '#b48eff' },
    { id: 'jogo',     img: 'kard/jogo.jpg',     tag: '火砾虫',     color: '#ff7b4a' },
    { id: 'mahito',   img: 'kard/mahito.jpg',   tag: '无为转变',   color: '#9db8e6' },
    { id: 'uraume',   img: 'kard/uraume.jpg',   tag: '冰凝咒法',   color: '#a8e6ff' }
  ];

  // 五大术式流派
  var SCHOOLS = {
    blackflash: {
      id: 'blackflash', name: '黑闪狂潮', icon: '⚡', color: '#ff5268',
      res2: '【2件共鸣】暴击/黑闪触发时额外造成 25% 冲击波伤害并回 3% 血',
      res4: '【4件极之番·黑色火花】暴击/黑闪率 +18%，触发时立即缩减全部技能冷却 1.2 秒'
    },
    blood: {
      id: 'blood', name: '赤血蚀魂', icon: '🩸', color: '#e63956',
      res2: '【2件共鸣】敌人每层流血使其受到的全伤害 +4%（上限 10 层）',
      res4: '【4件极之番·血爆穿心】敌人叠满 8 层立刻引爆 240 点真实灵魂伤并回复 8% 生命'
    },
    thunder: {
      id: 'thunder', name: '雷霆连携', icon: '🌩️', color: '#a88bff',
      res2: '【2件共鸣】每次命中累积电涌，每 5 次命中向敌人劈落 110 伤特级落雷',
      res4: '【4件极之番·雷神降临】全技能冷却速度 +35%，落雷伤害翻倍并附带 0.6s 麻痹'
    },
    reverse: {
      id: 'reverse', name: '反转不灭', icon: '💚', color: '#58e39d',
      res2: '【2件共鸣】过量回血转化为反转护盾（上限 35% 最大生命）',
      res4: '【4件极之番·逆转裁决】持有护盾时全伤害 +30%，护盾破碎瞬间震伤敌人 180 点'
    },
    domain: {
      id: 'domain', name: '领域支配', icon: '👁️', color: '#6ecbff',
      res2: '【2件共鸣】领域 R 冷却缩减 35%，且领域期间全伤害 +22%',
      res4: '【4件极之番·必中余韵】每击败 1 名遭遇强敌立刻缩减 R 冷却 50% 并刷新小技能'
    }
  };

  var BOONS = [
    // 黑闪狂潮
    { id: 'bf_rate',  school: 'blackflash', rar: 'blue',   name: '火花聚焦',   desc: '全攻击暴击（黑色火花追加伤）率 +16%，暴击倍率 +0.25。', mod: { critAdd: 0.16, critMultAdd: 0.25 } },
    { id: 'bf_heavy', school: 'blackflash', rar: 'white',  name: '迳庭连振',   desc: '所有攻击伤害 +18%，暴击时额外回 3% 最大生命。', mod: { dmgAdd: 0.18, bfHeal: 0.03 } },
    { id: 'bf_zone',  school: 'blackflash', rar: 'purple', name: '120% 极意',  desc: '连击达 5 次进入 120% 潜能：全伤害 +28%、暴击率 +15%。', mod: { zoneDmg: 0.28, zoneCrit: 0.15 } },
    { id: 'bf_cd',    school: 'blackflash', rar: 'blue',   name: '火花回流',   desc: '每次触发暴击/黑闪，立即缩减全部技能冷却 0.6 秒。', mod: { bfCdCut: 36 } },
    // 赤血蚀魂
    { id: 'bl_edge',  school: 'blood',      rar: 'white',  name: '赤血附刃',   desc: '所有攻击命中附加 1 层流血（每秒跳伤），流血伤害 +35%。', mod: { bleedOnHit: 1, bleedDmg: 0.35 } },
    { id: 'bl_vs',    school: 'blood',      rar: 'blue',   name: '血刃沸腾',   desc: '对带有流血的敌人造成的全伤害 +24%，额外叠加 1 层流血。', mod: { vsBleedDmg: 0.24, bleedOnHit: 1 } },
    { id: 'bl_leech', school: 'blood',      rar: 'purple', name: '赤鳞吸血',   desc: '造成伤害的 6% 转化为生命吸取，且结晶获取 +20%。', mod: { lifesteal: 0.06, goldMult: 0.20 } },
    { id: 'bl_exec',  school: 'blood',      rar: 'blue',   name: '血印斩杀',   desc: '敌方生命低于 35% 时，全伤害 +35%。', mod: { execDmg: 0.35 } },
    // 雷霆连携
    { id: 'th_cd',    school: 'thunder',    rar: 'white',  name: '幻兽脉冲',   desc: '全部技能（Q/E/F/瞬移）冷却速度加快 22%。', mod: { cdSpeed: 0.22 } },
    { id: 'th_chain', school: 'thunder',    rar: 'blue',   name: '电弧激荡',   desc: '命中敌人有 32% 概率立刻劈落一道 65 伤天雷。', mod: { boltChance: 0.32 } },
    { id: 'th_fast',  school: 'thunder',    rar: 'blue',   name: '迅雷身法',   desc: '瞬移冷却速度 +40%，开战前 5 秒全伤害 +30%。', mod: { blinkFast: 0.40, openerDmg: 0.30 } },
    { id: 'th_stun',  school: 'thunder',    rar: 'purple', name: '高压麻痹',   desc: '每 7 次命中直接令敌人麻痹 0.7 秒并追加 120 伤。', mod: { stunEvery7: 1 } },
    // 反转不灭
    { id: 'rv_hp',    school: 'reverse',    rar: 'white',  name: '咒力锻体',   desc: '最大生命 +280，并立即回复 280 点生命。', mod: { maxHpAdd: 280 } },
    { id: 'rv_armor', school: 'reverse',    rar: 'blue',   name: '反转护体',   desc: '受到的所有伤害减少 18%，进新房间获得 12% 护盾。', mod: { dmgCut: 0.18, roomShield: 0.12 } },
    { id: 'rv_room',  school: 'reverse',    rar: 'blue',   name: '生生不息',   desc: '每击败 1 名遭遇强敌回复 16% 最大生命。', mod: { killHeal: 0.16 } },
    { id: 'rv_nova',  school: 'reverse',    rar: 'purple', name: '反转反震',   desc: '受到伤害时向敌人反弹 95 点真实伤害并减少后续 2 秒受伤 20%。', mod: { thorns: 95 } },
    // 领域支配
    { id: 'dm_r',     school: 'domain',     rar: 'blue',   name: '杀意蓄域',   desc: '领域 R 冷却速度 +45%，每命中敌人额外缩减 R 冷却 0.4 秒。', mod: { rSpeed: 0.45, hitRCut: 24 } },
    { id: 'dm_all',   school: 'domain',     rar: 'white',  name: '咒力循环',   desc: '全技能冷却速度 +18%，技能伤害 +14%。', mod: { cdSpeed: 0.18, dmgAdd: 0.14 } },
    { id: 'dm_burst', school: 'domain',     rar: 'purple', name: '极意解放',   desc: '每 12 秒下一次命中爆发 +160 额外咒力冲击伤。', mod: { periodicBurst: 160 } },
    { id: 'dm_start', school: 'domain',     rar: 'blue',   name: '先声夺人',   desc: '每进入新房间立即清零 Q/E/F 冷却并缩减 R 冷却 50%。', mod: { roomResetCd: 1 } }
  ];

  var DUO_BOONS = [
    { id: 'duo_soul_bf', req: ['blackflash', 'blood'], rar: 'gold', name: '复合术式 · 魂之黑闪',
      desc: '触发暴击/黑闪时直接引爆目标全部流血层数，造成每层 38 点灵魂爆发！' },
    { id: 'duo_thunder_dom', req: ['thunder', 'domain'], rar: 'gold', name: '复合术式 · 雷域扩张',
      desc: '全技能冷却速度额外 +40%，且每 3 秒自动对敌人劈落 110 伤特级天雷！' },
    { id: 'duo_immortal_bf', req: ['reverse', 'blackflash'], rar: 'gold', name: '复合术式 · 不死火花',
      desc: '每次触发暴击/黑闪立即获得 7% 最大生命的反转护盾，并永久全伤 +18%！' }
  ];

  // 通用术式觉醒（任意角色进入觉醒碑均可三选一质变）
  var AWAKENINGS = [
    { id: 'awk_overclock', name: '咒力超频 · 极速循环', desc: '全部技能 Q/E/F/R 与瞬移冷却速度永久 +45%，战斗节奏大幅飙升！' },
    { id: 'awk_blackspark', name: '被黑闪钟爱之人', desc: '全攻击暴击/黑闪率永久 +25%、暴击伤害 ×2.1，每次暴击回复 4% 生命！' },
    { id: 'awk_reverse_master', name: '反转术式 · 极致掌握', desc: '最大生命 +350，反转血瓶上限 +1 且立刻回满，受伤永久减免 20%！' },
    { id: 'awk_glass_king', name: '特级火力 · 绝对碾压', desc: '所有攻击造成的伤害永久 +45%，对 BOSS 伤害额外 +20%！' },
    { id: 'awk_vampiric', name: '魂之汲取 · 越战越勇', desc: '全部攻击自带 10% 吸血，且每击败 1 名强敌永久叠加 +10% 全伤害！' }
  ];

  var VOWS = [
    { id: 'vow_overtime', name: '时间限制 · 加班', ref: '七海建人',
      cost: '前 3 间房全伤害 -15%', gain: '第 4 间房起与 BOSS 战全伤害 +55%' },
    { id: 'vow_explain', name: '公开术式', ref: '咒术铁律',
      cost: '敌人造成的伤害 +25%', gain: '你的全攻击伤害 +38%、冷却速度 +20%' },
    { id: 'vow_onehand', name: '单手结印', ref: '术式简化',
      cost: '封印 E 技能不可使用', gain: '其余技能冷却速度 +50%、全伤害 +42%' },
    { id: 'vow_lowhp', name: '残血之誓', ref: '死地后生',
      cost: '最大生命上限削减 35%', gain: '暴击/黑闪率 +32%、瞬移冷却减半' },
    { id: 'vow_nohit', name: '无伤之约', ref: '赌命契约',
      cost: '接下来 2 间战斗房若受伤则违约扣 25% 血', gain: '每无伤清 1 间房永久 +24% 全伤（达成保留 +48%）' },
    { id: 'vow_noflask', name: '禁药之誓', ref: '极寒意志',
      cost: '禁止喝反转血瓶（强喝立刻碎裂束缚）', gain: '每击败 1 名敌人回 22% 血，全攻击附带 7% 吸血' },
    { id: 'vow_lone', name: '独行者之缚', ref: '天与咒缚',
      cost: '禁用主动特级咒具槽 [Z]', gain: '全攻击伤害 +45%、受击减伤 15%' },
    { id: 'vow_bloodcast', name: '以命换咒', ref: '咒力超载',
      cost: '每秒损失极微量血量（战斗时 8/s）', gain: '全技能冷却速度 +60%、全伤害 +35%' }
  ];

  var ACTIVE_TOOLS = [
    { id: 'tool_pc',     name: '游云',       rar: 'purple', cd: 420, icon: '棍', color: '#ff7060', desc: '特级三节棍暴击敌方造成 220 伤并击退眩晕 1.2 秒。' },
    { id: 'tool_isoh',   name: '天逆鉾',     rar: 'gold',   cd: 480, icon: '鉾', color: '#8ae8ff', desc: '消除全场敌方弹道，令敌方术式封绝 2.5 秒并造成 160 伤。' },
    { id: 'tool_ssk',    name: '释魂刀',     rar: 'purple', cd: 440, icon: '刀', color: '#e6c8ff', desc: '斩出灵魂重伤 240 点，施加 6 秒「易伤 +35%」与 3 层流血。' },
    { id: 'tool_prison', name: '狱门疆·投影', rar: 'gold',   cd: 600, icon: '狱', color: '#c47dff', desc: '强制定身敌方 2.4 秒，为你创造完美连招/领域输出窗口！' },
    { id: 'tool_pillar', name: '雷电符柱',   rar: 'blue',   cd: 520, icon: '雷', color: '#9ab4ff', desc: '部署 6 秒雷柱，每秒对敌人自动劈落 75 伤高压落雷。' },
    { id: 'tool_scroll', name: '简易领域卷', rar: 'blue',   cd: 540, icon: '卷', color: '#72f0b4', desc: '立刻清除弹道、获得 25% 最大生命护盾并立即刷新小技能冷却！' }
  ];

  var PASSIVE_TOOLS = [
    { id: 'pt_crow',    name: '贪婪乌鸦像',   rar: 'purple', icon: '鸦', color: '#ffd76a', desc: '结晶获取 +40%；每持有 150 结晶，全伤害 +5%（上限 +40%）。' },
    { id: 'pt_glass',   name: '特级玻璃大炮', rar: 'gold',   icon: '破', color: '#ff5278', desc: '造成的全伤害 ×1.45，受到的伤害 ×1.35。' },
    { id: 'pt_phoenix', name: '不死鸟御守',   rar: 'gold',   icon: '羽', color: '#ffaa58', desc: '受到致命伤时免死一次、无敌 2 秒并回复 45% 生命（单局一次）。' },
    { id: 'pt_ring',    name: '绝境指环',     rar: 'blue',   icon: '戒', color: '#c29eff', desc: '生命低于 45% 时全伤害 +25%、冷却速度 +35%。' },
    { id: 'pt_vamp',    name: '咒血挂坠',     rar: 'purple', icon: '血', color: '#e84868', desc: '所有攻击附带 5% 吸血，击败敌人额外回 10% 生命。' },
    { id: 'pt_flask',   name: '硝子急救包',   rar: 'blue',   icon: '药', color: '#68efa8', desc: '反转血瓶回复量升至 65%，喝完 4 秒内减伤 30%。' },
    { id: 'pt_boots',   name: '瞬影木屐',     rar: 'blue',   icon: '靴', color: '#7ee6ff', desc: '瞬移冷却缩减 35%，且暴击率 +10%。' },
    { id: 'pt_bell',    name: '破魔铃铛',     rar: 'white',  icon: '铃', color: '#f4d68c', desc: '受到的所有伤害固定减少 12%，最大生命 +150。' }
  ];

  var EVENTS = [
    {
      id: 'ev_nanami', title: '七海建人的怀表', sub: 'SHIBUYA · 染血残垣',
      desc: '破碎的柱子旁静静躺着一块染血怀表，指针正停在十月三十一日的深夜。',
      choices: [
        { label: '戴上怀表（立下「时间限制·加班」束缚）', tip: '前3房-15%伤，第4房起与BOSS战全伤+55%', action: 'nanami_vow' },
        { label: '擦拭收起并稍作休整', tip: '回复 35% 生命，获得 110 咒力结晶', action: 'nanami_rest' }
      ]
    },
    {
      id: 'ev_todo', title: '东堂葵的灵魂拷问', sub: 'SHIBUYA · 地下扶梯口',
      desc: '一名壮汉抱臂拦在地铁闸门前，目光灼热：「回答我！你喜欢什么类型的女人？！」',
      choices: [
        { label: '「高个子、大屁股的那种！」', tip: '挚友认证！全伤永久 +18%，且所有技能冷却立刻清零', action: 'todo_bro' },
        { label: '「性格温柔就行吧……」', tip: '挨了一记铁肘扣 12% 血，但体术开窍：暴击/黑闪率永久 +12%', action: 'todo_boring' }
      ]
    },
    {
      id: 'ev_vending', title: '故障的涩谷自动贩卖机', sub: 'SHIBUYA · 站台暗角',
      desc: '灯管忽明忽暗的饮料机滋滋冒着紫光，投币口还能塞进咒力结晶。',
      choices: [
        { label: '投入 50 结晶碰碰运气', tip: '随机吐出：回 45% 血 / 被动咒具 / 160 结晶 / 或炸伤 10% 血', action: 'vend_roll' },
        { label: '一拳砸开它！', tip: '必得 100 结晶 + R 冷却清零，但震伤 8% 血', action: 'vend_smash' },
        { label: '不碰诡异的东西，直接走', tip: '安全离开', action: 'leave' }
      ]
    },
    {
      id: 'ev_shoko', title: '家入硝子的紧急手术台', sub: 'SHIBUYA · 帐外医务点',
      desc: '硝子夹着烟在帐边临时支起了简易手术台：「还能站起来吧？选一样处理。」',
      choices: [
        { label: '免费紧急反转包扎', tip: '回复 45% 生命并补满 1 口反转血瓶', action: 'shoko_heal' },
        { label: '接受高危咒力激发针', tip: '扣 15% 当前血，永久获得全伤害 +22%', action: 'shoko_boost' }
      ]
    }
  ];

  global.ShibuyaMaps = {
    SB: SB,
    MAPS: MAPS,
    mapById: mapById,
    drawScene: drawScene
  };
  global.ShibuyaData = {
    ROSTER: ROSTER,
    SCHOOLS: SCHOOLS,
    BOONS: BOONS,
    DUO_BOONS: DUO_BOONS,
    AWAKENINGS: AWAKENINGS,
    VOWS: VOWS,
    ACTIVE_TOOLS: ACTIVE_TOOLS,
    PASSIVE_TOOLS: PASSIVE_TOOLS,
    EVENTS: EVENTS
  };
})(window);
