(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  let W = 0, H = 0, DPR = 1;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cvs.width = Math.floor(W * DPR);
    cvs.height = Math.floor(H * DPR);
    cvs.style.width = W + 'px';
    cvs.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const G_BASE = 1600;
  const FLAP_BASE = 540;
  const MAX_INT = 1.25;
  const PIPE_W = 72;

  const G = {
    bird: { x: 0, y: 0, vy: 0, r: 19, rot: 0, wing: 0 },
    pipes: [], trail: [], rings: [], particles: [],
    score: 0, intensity: 0, lastFlap: -999, time: 0,
    spawnTimer: 0, speed: 230, dead: false, deadTime: 0,
    shake: 0, started: false, idle: true, haTexts: [],
    wake: 0, voicing: false, mode: 'pipes', survive: 0,
  };

  const stars = [];
  for (let i = 0; i < 70; i++) {
    stars.push({ x: Math.random(), y: Math.random() * 0.75, r: Math.random() * 1.8 + 0.5, p: Math.random() * 6.28 });
  }

  function reset() {
    G.bird.x = Math.max(150, W * 0.24);
    G.bird.y = H * 0.45;
    G.bird.vy = 0; G.bird.rot = 0; G.bird.wing = 0;
    G.pipes = []; G.trail = []; G.rings = []; G.particles = [];
    G.score = 0; G.intensity = 0; G.lastFlap = -999; G.time = 0;
    G.spawnTimer = 0.7; G.speed = 230; G.dead = false; G.deadTime = 0;
    G.shake = 0; G.started = false; G.idle = true; G.haTexts = [];
    G.wake = 0; G.voicing = false; G.survive = 0;
  }
  reset();

  function startGame() {
    G.idle = false;
    G.wake = 0;
    G.started = true;
    G.spawnTimer = 1.0;
    G.bird.vy = -FLAP_BASE * 0.95;
    G.bird.wing = 1;
    G.rings.push({ x: G.bird.x, y: G.bird.y, r: G.bird.r, a: 0.9, v: 260 });
    G.haTexts.push({ life: 1, x: G.bird.x + 36, y: G.bird.y - 28 });
    playHa();
  }

  function pipeGap() {
    return Math.max(170, Math.min(H * 0.30, 250) - G.score * 1.6);
  }

  function spawnPipe() {
    const gap = pipeGap();
    const margin = 70;
    const minC = margin + gap / 2;
    const maxC = H - 90 - gap / 2;
    const cy = minC + Math.random() * Math.max(10, maxC - minC);
    G.pipes.push({ x: W + 60, cy, gap, scored: false, hue: 148 + Math.random() * 55 });
  }

  function flap(scale) {
    scale = scale || 1;
    if (G.dead) {
      if (G.time - G.deadTime > 0.55) { reset(); } else { return; }
    }
    if (G.idle) { startGame(); return; }
    G.started = true;
    const now = G.time;
    const dt = now - G.lastFlap;
    if (dt < 0.34) {
      G.intensity = Math.min(MAX_INT, G.intensity + 0.40 * scale);
    } else {
      G.intensity = Math.min(MAX_INT, G.intensity * 0.55 + 0.08);
    }
    G.lastFlap = now;
    const impulse = FLAP_BASE * (1 + G.intensity * 0.90) * scale;
    G.bird.vy = -impulse;
    G.bird.wing = 1;
    G.rings.push({ x: G.bird.x, y: G.bird.y, r: G.bird.r, a: 0.85, v: 230 + 260 * G.intensity });
    G.haTexts.push({ life: 1, x: G.bird.x + 36, y: G.bird.y - 28 });
    playHa();
  }

  function die() {
    if (G.dead) return;
    G.dead = true;
    G.deadTime = G.time;
    G.shake = 1;
    for (let i = 0; i < 16; i++) {
      G.particles.push({
        x: G.bird.x, y: G.bird.y,
        vx: (Math.random() - 0.5) * 560,
        vy: (Math.random() - 0.75) * 560,
        life: 1, size: 13 + Math.random() * 17,
        rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 6,
        char: Math.random() < 0.7 ? '哈' : '!'
      });
    }
  }

  function update(dt) {
    G.time += dt;
    G.shake = Math.max(0, G.shake - dt * 2.4);
    G.intensity *= Math.exp(-dt / 0.55);
    if (G.time - G.lastFlap > 0.5) G.intensity *= Math.exp(-dt / 0.30);

    const b = G.bird;

    if (G.idle) {
      b.y = H * 0.45 + Math.sin(G.time * 2.2) * 11;
      b.vy = 0; b.rot = 0;
      b.wing = Math.max(0, b.wing - dt * 4.5);
      G.intensity *= 0.90;
      if (G.voicing) G.wake = Math.min(1, G.wake + dt / 2.0);
      else G.wake = Math.max(0, G.wake - dt / 10.0);
      if (G.wake >= 1) startGame();
    } else if (!G.dead) {
      const g = G_BASE * (1 + G.intensity * 1.20);
      b.vy += g * dt;
      b.y += b.vy * dt;

      // 顶部软反弹：允许你笑到飞起，但会把你甩回来
      if (b.y < b.r + 8) {
        b.y = b.r + 8;
        b.vy = Math.abs(b.vy) * 0.42;
        if (Math.abs(b.vy) > 220) G.shake = Math.max(G.shake, 0.28);
      }
      if (b.y > H - 66) die();

      b.rot += ((Math.max(-0.42, Math.min(1.25, b.vy / 900))) - b.rot) * Math.min(1, dt * 12);
      b.wing = Math.max(0, b.wing - dt * 4.5);

      if (G.mode === 'pipes') {
        G.spawnTimer -= dt;
        if (G.spawnTimer <= 0) {
          spawnPipe();
          G.spawnTimer = Math.max(0.92, 1.62 - G.score * 0.012);
        }

        for (const p of G.pipes) {
          p.x -= G.speed * dt;
          if (!p.scored && p.x + PIPE_W < b.x) { p.scored = true; G.score++; }
          const topH = p.cy - p.gap / 2;
          const botY = p.cy + p.gap / 2;
          if (b.x + b.r > p.x && b.x - b.r < p.x + PIPE_W) {
            if (b.y - b.r < topH || b.y + b.r > botY) die();
          }
        }
        G.pipes = G.pipes.filter(p => p.x + PIPE_W > -40);
        G.speed = 230 + Math.min(120, G.score * 3.5);
      } else {
        G.survive += dt;
        G.score = Math.floor(G.survive);
      }

      G.trail.push({ x: b.x, y: b.y });
      if (G.trail.length > 48) G.trail.shift();
    } else {
      b.vy += G_BASE * dt;
      b.y += b.vy * dt;
      if (b.y > H - 58) { b.y = H - 58; b.vy = 0; }
      b.rot = Math.min(1.6, b.rot + dt * 4);
      if (G.time - G.deadTime > 0.7) { reset(); }
    }

    for (const r of G.rings) { r.r += r.v * dt; r.a -= dt * 1.9; }
    G.rings = G.rings.filter(r => r.a > 0);

    for (const p of G.particles) {
      p.vy += 900 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.life -= dt * 0.85; p.rot += p.spin * dt;
    }
    G.particles = G.particles.filter(p => p.life > 0);

    for (const t of G.haTexts) { t.y -= 34 * dt; t.life -= dt * 1.4; }
    G.haTexts = G.haTexts.filter(t => t.life > 0);
  }

  function lerpColor(a, b, t) {
    return Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
           Math.round(a[1] + (b[1] - a[1]) * t) + ',' +
           Math.round(a[2] + (b[2] - a[2]) * t);
  }

  function roundRect(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawLaughWave() {
    const baseY = H - 44;
    const amp = 4 + G.intensity * 36;
    const path = () => {
      ctx.beginPath();
      for (let x = 0; x <= W + 6; x += 6) {
        const y = baseY
          + Math.sin(x * 0.012 + G.time * 5) * amp
          + Math.sin(x * 0.031 - G.time * 3.2) * amp * 0.4;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    };
    path();
    ctx.lineTo(W + 6, H); ctx.lineTo(0, H); ctx.closePath();
    const grd = ctx.createLinearGradient(0, baseY - amp * 2, 0, H);
    grd.addColorStop(0, 'rgba(255,196,120,' + (0.10 + G.intensity * 0.22) + ')');
    grd.addColorStop(1, 'rgba(120,80,200,0)');
    ctx.fillStyle = grd;
    ctx.fill();

    path();
    ctx.strokeStyle = 'rgba(255,222,165,' + (0.32 + G.intensity * 0.5) + ')';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawPipe(p) {
    const topH = p.cy - p.gap / 2;
    const botY = p.cy + p.gap / 2;
    const grd = ctx.createLinearGradient(p.x, 0, p.x + PIPE_W, 0);
    grd.addColorStop(0, 'hsl(' + p.hue + ',52%,40%)');
    grd.addColorStop(0.5, 'hsl(' + p.hue + ',58%,55%)');
    grd.addColorStop(1, 'hsl(' + p.hue + ',52%,36%)');
    ctx.fillStyle = grd;
    roundRect(p.x, -12, PIPE_W, topH + 12, 9); ctx.fill();
    roundRect(p.x, botY, PIPE_W, H - botY + 12, 9); ctx.fill();
    ctx.fillStyle = 'hsl(' + p.hue + ',62%,61%)';
    roundRect(p.x - 6, topH - 26, PIPE_W + 12, 26, 7); ctx.fill();
    roundRect(p.x - 6, botY, PIPE_W + 12, 26, 7); ctx.fill();
  }

  function drawBird() {
    const b = G.bird;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);

    const wingA = Math.sin(G.time * 22) * 0.5 * (0.18 + b.wing) - 0.18;
    ctx.save();
    ctx.translate(-4, 2);
    ctx.rotate(wingA);
    ctx.fillStyle = '#ffb24a';
    ctx.beginPath();
    ctx.ellipse(-8, 5, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const bodyG = ctx.createRadialGradient(-6, -6, 3, 0, 0, b.r + 4);
    bodyG.addColorStop(0, '#fff6c4');
    bodyG.addColorStop(0.5, '#ffd44a');
    bodyG.addColorStop(1, '#f2a01e');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();

    const open = 0.15 + Math.min(1, G.intensity) * 0.85;
    ctx.fillStyle = '#ff7043';
    ctx.beginPath();
    ctx.moveTo(b.r * 0.52, -2);
    ctx.quadraticCurveTo(b.r * 1.32, -6 - open * 10, b.r * 1.26, 2 + open * 7);
    ctx.quadraticCurveTo(b.r * 0.9, 4 + open * 11, b.r * 0.5, 6);
    ctx.closePath();
    ctx.fill();

    if (G.intensity > 0.35) {
      ctx.strokeStyle = '#3a2a10';
      ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(2, -6); ctx.quadraticCurveTo(8, -10.5, 13, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, 1.5); ctx.quadraticCurveTo(8, -3, 13, 1.5); ctx.stroke();
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(7, -6, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(7, 3, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a2010';
      ctx.beginPath(); ctx.arc(8.6, -6, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8.6, 3, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawTrail() {
    const n = G.trail.length;
    if (n < 2) return;
    for (let i = 1; i < n; i++) {
      const a = i / n;
      const t0 = G.trail[i - 1], t1 = G.trail[i];
      const x0 = t0.x - (n - 1 - (i - 1)) * 7;
      const x1 = t1.x - (n - 1 - i) * 7;
      ctx.beginPath();
      ctx.moveTo(x0, t0.y);
      ctx.lineTo(x1, t1.y);
      ctx.strokeStyle = 'rgba(255,220,150,' + (a * 0.45) + ')';
      ctx.lineWidth = a * 5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function drawHUD() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '700 46px -apple-system,"PingFang SC",sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.94)';
    ctx.shadowColor = 'rgba(0,0,0,.4)';
    ctx.shadowBlur = 14;
    ctx.fillText(G.score, W / 2, Math.max(18, H * 0.03));
    ctx.shadowBlur = 0;
    ctx.font = '400 12px -apple-system,"PingFang SC",sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillText(G.mode === 'pipes' ? '穿过管道' : '存活秒数', W / 2, Math.max(18, H * 0.03) + 50);

    const bw = 170, bh = 8, bx = 26, by = 30;
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    roundRect(bx, by, bw, bh, 4); ctx.fill();
    const lvl = Math.min(1, G.intensity / MAX_INT);
    const gg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    gg.addColorStop(0, '#ffd166'); gg.addColorStop(1, '#ff5c7a');
    ctx.fillStyle = gg;
    if (lvl > 0.01) { roundRect(bx, by, bw * lvl, bh, 4); ctx.fill(); }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.font = '600 11px -apple-system,sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.62)';
    ctx.fillText('笑浪强度', bx, by - 7);

    if (G.idle && !G.dead) {
      const cx = W / 2, cy = H * 0.62, rr = 50;
      ctx.lineWidth = 9;
      ctx.strokeStyle = 'rgba(255,255,255,.14)';
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();

      const wake = Math.min(1, G.wake);
      if (wake > 0.003) {
        const wg = ctx.createLinearGradient(cx - rr, cy - rr, cx + rr, cy + rr);
        wg.addColorStop(0, '#ffd166'); wg.addColorStop(1, '#ff5c7a');
        ctx.strokeStyle = wg;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * wake);
        ctx.stroke();
      }

      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 30px -apple-system,"PingFang SC",sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.fillText((wake * 2).toFixed(1), cx, cy - 5);
      ctx.font = '500 12px -apple-system,"PingFang SC",sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText('秒 / 2s', cx, cy + 22);

      ctx.font = '600 18px -apple-system,"PingFang SC",sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.fillText('持续发出声音约 2 秒，把它笑醒', cx, cy + rr + 42);
      ctx.font = '400 14px -apple-system,"PingFang SC",sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText('或按 空格 / 点击 直接开始', cx, cy + rr + 68);
      if (!micOn) {
        ctx.fillStyle = 'rgba(255,205,125,.9)';
        ctx.font = '500 13px -apple-system,"PingFang SC",sans-serif';
        ctx.fillText('（想用声音开始，请先点右上角开启麦克风）', cx, cy + rr + 94);
      }
    }

    // 笑崩后短暂飘散，随即自动回到待机状态（与未开始一致）
    if (G.dead) {
      const k = Math.max(0, 1 - (G.time - G.deadTime) / 0.7);
      if (k > 0.02) {
        ctx.save();
        ctx.globalAlpha = k * 0.9;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '700 34px -apple-system,"PingFang SC",sans-serif';
        ctx.fillStyle = '#ffd166';
        ctx.fillText('笑 崩 了 !', W / 2, H * 0.40);
        ctx.restore();
      }
    }

    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.font = '500 11px -apple-system,sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.fillText('哈哈鸟 · 笑浪实验 v0.1', 26, H - 18);
  }

  function draw() {
    ctx.save();
    if (G.shake > 0.01) {
      const s = G.shake * 11;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    const warm = Math.min(1, G.intensity / 1.1);
    const g0 = lerpColor([16, 22, 40], [66, 26, 46], warm);
    const g1 = lerpColor([28, 42, 76], [212, 106, 72], warm);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgb(' + g0 + ')');
    bg.addColorStop(1, 'rgb(' + g1 + ')');
    ctx.fillStyle = bg;
    ctx.fillRect(-30, -30, W + 60, H + 60);

    for (const s of stars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(G.time * 2 + s.p));
      ctx.fillStyle = 'rgba(255,255,255,' + (tw * (0.25 + warm * 0.5)) + ')';
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    drawLaughWave();

    for (const p of G.pipes) drawPipe(p);

    for (const r of G.rings) {
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,222,160,' + r.a + ')';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    drawTrail();
    drawBird();

    for (const t of G.haTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, t.life);
      ctx.fillStyle = '#fff0b8';
      ctx.font = '700 20px -apple-system,"PingFang SC",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('哈!', t.x, t.y);
      ctx.restore();
    }

    for (const p of G.particles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = 'rgba(255,214,130,' + Math.max(0, p.life) + ')';
      ctx.font = 'bold ' + p.size + 'px -apple-system,"PingFang SC",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.char, 0, 0);
      ctx.restore();
    }

    ctx.restore();
    drawHUD();
  }

  // ---------- 音频引擎 ----------
  const micBtn = document.getElementById('mic');
  const bgmBtn = document.getElementById('bgm');
  const levelBar = document.getElementById('levelBar');
  const levelWrap = document.getElementById('level');
  let ac = null, masterGain = null, noiseBuf = null, bgmTimer = null;
  let analyser = null, byteFreq = null, micOn = false, bgmMuted = false;
  let duckUntil = 0;

  function ensureAudio() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    ac = new AC();
    masterGain = ac.createGain();
    masterGain.gain.value = 0.8;
    masterGain.connect(ac.destination);
    const len = Math.floor(ac.sampleRate * 0.4);
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let k = 0; k < len; k++) nd[k] = Math.random() * 2 - 1;
    startBGM();
    if (ac.state === 'suspended') ac.resume();
  }

  // —— 全部低频/高频，刻意避开 500-3000Hz 人声检测频段 ——
  function playBass(t, freq) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.30);
    o.connect(g); g.connect(masterGain);
    o.start(t); o.stop(t + 0.32);
  }
  function playKick(t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(135, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.26, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(masterGain);
    o.start(t); o.stop(t + 0.18);
  }
  function playHat(t) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.04, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(hp); hp.connect(g); g.connect(masterGain);
    src.start(t); src.stop(t + 0.06);
  }
  function playHa() {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime;
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1050, t);
    bp.frequency.exponentialRampToValueAtTime(760, t + 0.07);
    bp.Q.value = 1.1;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    src.connect(bp); bp.connect(g); g.connect(masterGain);
    src.start(t); src.stop(t + 0.10);
    // 自己发声时短暂屏蔽检测，防自激
    duckUntil = performance.now() + 120;
  }

  const BASS_NOTES = [98, 110, 123.47, 98, 87.31, 98, 123.47, 130.81];
  function startBGM() {
    if (bgmTimer) return;
    let step = 0;
    bgmTimer = setInterval(() => {
      if (!ac || ac.state !== 'running' || bgmMuted) return;
      const t = ac.currentTime + 0.02;
      playBass(t, BASS_NOTES[step % BASS_NOTES.length]);
      if (step % 2 === 0) playKick(t);
      if (step % 2 === 1) playHat(t);
      step++;
    }, 300);
  }

  bgmBtn.addEventListener('click', () => {
    ensureAudio();
    bgmMuted = !bgmMuted;
    bgmBtn.classList.toggle('off', bgmMuted);
    bgmBtn.textContent = bgmMuted ? '♪ BGM 关' : '♪ BGM 开';
    bgmBtn.blur();
  });

  micBtn.addEventListener('click', async () => {
    ensureAudio();
    if (micOn) {
      micOn = false; G.voicing = false;
      micBtn.classList.remove('on');
      levelWrap.classList.remove('show');
      micBtn.innerHTML = '<span class="dot"></span>开启麦克风，真的哈';
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false }
      });
      const src = ac.createMediaStreamSource(stream);
      analyser = ac.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.35;
      src.connect(analyser);
      byteFreq = new Uint8Array(analyser.frequencyBinCount);
      micOn = true;
      micBtn.classList.add('on');
      levelWrap.classList.add('show');
      micBtn.innerHTML = '<span class="dot"></span>麦克风已开 · 哈！';
    } catch (err) {
      console.error('mic error', err);
      const isFile = location.protocol === 'file:';
      micBtn.innerHTML = '<span class="dot"></span>' + (isFile ? '请用 http://localhost 打开' : '麦克风被拒绝/不可用');
      setTimeout(() => { micBtn.innerHTML = '<span class="dot"></span>开启麦克风，真的哈'; }, 2600);
    }
  });

  // 只统计 500-3000Hz 的人声频段，低频 BGM 天然进不来
  const MIC_MIN_HZ = 500, MIC_MAX_HZ = 3000;
  let prevBand = 0, baseBand = 8, lastVoiceMs = 0;
  let aboveSince = 0, onsetRise = 0, onsetPeak = 0;
  let pendingFlap = false, pendingSince = 0;

  // 灵敏度三档：阈值下限 / 发声判定系数 / 起音幅度倍数
  const SENS_LEVELS = ['low', 'mid', 'high'];
  const SENS_LABEL = { low: '低', mid: '中', high: '高' };
  const SENS = {
    low:  { thMin: 34, voice: 0.75, rise: 1.75 },
    mid:  { thMin: 24, voice: 0.65, rise: 1.45 },
    high: { thMin: 17, voice: 0.55, rise: 1.30 }
  };
  let sensIdx = 1; // 默认“中”

  function bandLevel() {
    analyser.getByteFrequencyData(byteFreq);
    const nyq = ac.sampleRate / 2;
    const binHz = nyq / byteFreq.length;
    let sum = 0, n = 0;
    for (let k = 0; k < byteFreq.length; k++) {
      const hz = k * binHz;
      if (hz >= MIC_MIN_HZ && hz <= MIC_MAX_HZ) { sum += byteFreq[k]; n++; }
    }
    return n ? sum / n : 0;
  }

  function micUpdate() {
    if (!micOn || !analyser) return;

    // 真正待机时清掉排队输入（死亡态除外，允许发声重开）
    if (G.idle && !G.dead) pendingFlap = false;

    const band = bandLevel();
    if (levelBar) levelBar.style.width = Math.min(100, band * 0.9) + '%';

    if (band < baseBand + 12) baseBand = baseBand * 0.985 + band * 0.015;
    baseBand = Math.max(3, Math.min(30, baseBand));

    const S = SENS[SENS_LEVELS[sensIdx]];
    // 下坠越快，越愿意响应
    const falling = (!G.idle && !G.dead && G.bird.vy > 260);
    let th = Math.max(S.thMin, baseBand * 1.5 + 14);
    if (falling) th *= 0.85;
    G.voicing = band > th * S.voice;

    const nowMs = performance.now();
    if (nowMs < duckUntil) { prevBand = band; aboveSince = 0; return; }

    // 记录起音起点与峰值：能量第一次跨过阈值的那一帧
    if (band > th) {
      if (aboveSince === 0) { aboveSince = nowMs; onsetRise = prevBand; onsetPeak = band; }
      else if (band > onsetPeak) onsetPeak = band;
    } else {
      aboveSince = 0;
    }

    // 下坠时只需 40ms，平时 50ms（原 80ms）
    const minSustain = falling ? 40 : 50;
    const sustained = aboveSince > 0 && (nowMs - aboveSince) >= minSustain;
    const strongRise = onsetPeak > onsetRise * S.rise;
    const canFlap = (!G.idle || G.dead);

    // 先入队，不丢弃冷却期里的“哈”
    if (canFlap && sustained && strongRise && !pendingFlap) {
      pendingFlap = true;
      pendingSince = nowMs;
    }

    // 冷却一结束就兑现排队输入（220ms 内有效）
    const cooldown = falling ? 100 : 120;
    if (pendingFlap) {
      if (nowMs - pendingSince > 220) {
        pendingFlap = false;
      } else if (nowMs - lastVoiceMs > cooldown) {
        pendingFlap = false;
        lastVoiceMs = nowMs;
        aboveSince = 0;
        flap(1);
        if (levelBar) {
          levelBar.classList.add('hit');
          setTimeout(() => levelBar && levelBar.classList.remove('hit'), 90);
        }
      }
    }
    prevBand = band;
  }

  const sensBtn = document.getElementById('sens');
  sensBtn.addEventListener('click', () => {
    sensIdx = (sensIdx + 1) % SENS_LEVELS.length;
    sensBtn.textContent = '灵敏度：' + SENS_LABEL[SENS_LEVELS[sensIdx]];
    sensBtn.blur();
  });

  // ---------- 模式 ----------
  const modeBtn = document.getElementById('mode');
  function toggleMode() {
    G.mode = (G.mode === 'pipes') ? 'endless' : 'pipes';
    modeBtn.textContent = '模式：' + (G.mode === 'pipes' ? '管道' : '无管道');
    reset();
  }
  modeBtn.addEventListener('click', () => { toggleMode(); modeBtn.blur(); });

  // ---------- 输入 ----------
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') { toggleMode(); return; }
    if (e.code === 'Space' || e.key === ' ' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (e.repeat) return;
      ensureAudio();
      flap(1);
    }
  });
  cvs.addEventListener('pointerdown', (e) => { e.preventDefault(); ensureAudio(); flap(1); });
  micBtn.addEventListener('click', () => micBtn.blur());

  // ---------- 主循环 ----------
  let lastT = performance.now();
  function loop(now) {
    let dt = (now - lastT) / 1000;
    lastT = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    micUpdate();
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
