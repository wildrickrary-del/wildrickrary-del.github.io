// 罐子层(2026-12-15):12 个特殊抓法小样共用。每页先定义 window.GAME,再引这个文件。
// 只放用户 12-15 定过的规矩:
//   1. 罐子捕宠物;限量;每扔一次扣一个,失败也扣。
//   2. 高级罐只提高捕捉概率(×1.5,倍数自拟);不自动换罐,用哪种由玩家点下面的键。
//   3. 捕捉失败 → 播逃脱画面 → 这一只不能再抓。
// 一局 = 来一只帕萌,用这一系的抓法抓它;抓到或逃走就结束,点"下一只"再来。
// 自拟的数:普通罐 10 个、高级罐 3 个、罐子收住的概率 60%(高级 ×1.5 = 90%)、罐子摇 3 下(每下 0.8 秒)。
// 12-15 统一时限(用户把"不操作要不要到点就逃"交给我们定):每种抓法 GAME.limit 秒 = 正常一局 + 约 5 秒(自拟);
//   左上角倒计时,最后 3 秒变红、每秒"滴";到点还没出结果算逃走(没扔罐就跑的不扣罐)。GAME.ownTimer = 自己画了倒计时的,不再画这个圈。
// 12-15 用户:"玩法3C需要体现心跳和概率":概率一直看得见;罐子摇 3 下、每下震屏带声音,最后一下才揭晓。抓法做得好坏不改概率(还没定)。
(function () {
  const W = 420, H = 740, BAR = 676;
  const CFG = window.JARCFG = Object.assign({ normal: 10, great: 3, p: 0.6, greatK: 1.5, shakeN: 3, shakeOne: 0.8 }, window.JARCFG || {});
  const G = window.GAME;
  CFG.shake = CFG.shakeN * CFG.shakeOne;
  // ---------- 声音(第一次点屏幕后才能响) ----------
  let AC = null;
  function snd(f, d, type, vol, f2) { if (!AC) return; try { const o = AC.createOscillator(), v = AC.createGain(), t = AC.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    v.gain.setValueAtTime(vol || 0.25, t); v.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(v); v.connect(AC.destination); o.start(t); o.stop(t + d); } catch (e) {} }
  const SFX = { thump: () => { snd(120, 0.18, 'sine', 0.5, 60); snd(900, 0.05, 'square', 0.06); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => snd(f, 0.22, 'triangle', 0.25), i * 90)),
    boom: () => { snd(200, 0.4, 'sawtooth', 0.35, 40); snd(80, 0.5, 'sine', 0.5, 30); },
    di: () => snd(1320, 0.08, 'square', 0.12),                    // "嘀":窗口到了(给各抓法用)
    pu: () => { snd(180, 0.12, 'triangle', 0.3, 90); snd(600, 0.04, 'sawtooth', 0.05); },      // "噗":沙尘冒出
    // 12-15 补"动作本身的声音"(小样差距_新抓法.md 共有第 4 条),各抓法按动作调
    whoosh: () => noise(0.18, 0.25, 900, 2400),                   // 扔出去(扔罐时自动响)
    hit: () => { snd(1600, 0.12, 'triangle', 0.22, 700); noise(0.08, 0.2, 3000); },      // 打中那一下
    splash: () => noise(0.35, 0.3, 500, 1500),                    // 水花
    net: () => { noise(0.3, 0.25, 1200, 300); snd(300, 0.2, 'triangle', 0.15, 150); },      // 网落下"哗"
    click: () => { snd(2200, 0.03, 'square', 0.18); snd(140, 0.08, 'square', 0.2, 90); },      // "咔"
    zap: () => { snd(900, 0.12, 'sawtooth', 0.12, 2400); noise(0.1, 0.12, 4000); },      // 放电
    hum: () => snd(110, 0.5, 'sawtooth', 0.15, 90),               // "嗡"
    charge: k => snd(300 + 900 * k, 0.06, 'triangle', 0.08),      // 蓄力,k 0~1 越来越高
    flap: () => { noise(0.08, 0.2, 700); setTimeout(() => noise(0.08, 0.2, 700), 90); },      // "扑棱"
    twang: () => { snd(520, 0.18, 'triangle', 0.22, 260); noise(0.1, 0.12, 2500); },      // 弓弦
    step: () => noise(0.05, 0.08, 400),                           // 脚步
    reel: () => snd(1800, 0.025, 'square', 0.05),                 // 收线咔哒
    fire: () => noise(0.3, 0.22, 600, 200),                       // 火"呼"
    pop: () => { snd(500, 0.06, 'square', 0.12, 1200); } };       // "啪"
  function noise(d, vol, f1, f2) { if (!AC) return; try { const t = AC.currentTime, n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource(), bq = AC.createBiquadFilter(), v = AC.createGain(); src.buffer = b; bq.type = 'bandpass'; bq.frequency.setValueAtTime(f1, t); if (f2) bq.frequency.exponentialRampToValueAtTime(f2, t + d);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + d); src.connect(bq); bq.connect(v); v.connect(AC.destination); src.start(t); src.stop(t + d); } catch (e) {} }
  const cv = document.getElementById('c'), g = cv.getContext('2d'); cv.width = W; cv.height = H;
  const R = window.R = { W, H, g, CFG, t: 0, phase: 'ready', n: CFG.normal, gr: CFG.great, useGreat: false,
    got: 0, lost: 0, thrown: 0, anims: [], quake: 0, bits: [], fly: [], msg: null, final: false, endWait: 0, round: null,
    flashes: [], me: { x: 210, y: 634 }, cam: { x: W / 2, y: H / 2, z: 1 }, camTo: { x: W / 2, y: H / 2, z: 1 }, arm: 0 };

  R.sfx = SFX;      // 各抓法可调 R.sfx.di() / R.sfx.pu()
  // ---------- 画图小工具(给各抓法用) ----------
  R.blob = function (x, y, r, color, face, alpha) {
    g.save(); if (alpha != null) g.globalAlpha = alpha; g.fillStyle = color;
    g.beginPath(); g.arc(x - r * 0.55, y - r * 0.75, r * 0.38, 0, 7); g.arc(x + r * 0.55, y - r * 0.75, r * 0.38, 0, 7); g.fill();
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    if (face !== false) { g.fillStyle = '#222'; g.beginPath(); g.arc(x - r * 0.33, y - r * 0.1, r * 0.11, 0, 7); g.arc(x + r * 0.33, y - r * 0.1, r * 0.11, 0, 7); g.fill(); }
    g.restore();
  };
  R.label = function (s, x, y, size, color, stroke, align) {
    g.font = 'bold ' + size + 'px "Microsoft YaHei","PingFang SC",sans-serif'; g.textAlign = align || 'center'; g.textBaseline = 'middle';
    if (stroke !== false) { g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(s, x, y); }
    g.fillStyle = color || '#fff'; g.fillText(s, x, y);
  };
  R.jar = function (x, y, s, great, rot) {      // 画一个罐子
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
    g.fillStyle = great ? '#f2c14e' : '#d9e2e8'; g.strokeStyle = '#333'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(-14, -12, 28, 26, 8); g.fill(); g.stroke();
    g.fillStyle = great ? '#b8860b' : '#5b8bd6'; g.fillRect(-14, -2, 28, 6);
    g.fillStyle = '#8a6a45'; g.beginPath(); g.roundRect(-10, -19, 20, 8, 3); g.fill(); g.stroke();
    g.restore();
  };
  R.fit = function (s, max, size) {      // 字太长就缩小字号,免得出画面
    let z = size; g.font = 'bold ' + z + 'px "Microsoft YaHei","PingFang SC",sans-serif';
    while (z > 10 && g.measureText(s).width > max) { z--; g.font = 'bold ' + z + 'px "Microsoft YaHei","PingFang SC",sans-serif'; }
    return z;
  };
  // 玩家"我":脚站在 (x, y);扔罐时抬手。各抓法画自己的人时调它,没调的由 jar.js 画在默认位置(共有第 1 条)
  R.person = function (x, y, opt) {
    opt = opt || {}; R.me = { x, y }; R.meDrawn = true;
    g.save(); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y, 13, 4, 0, 0, 7); g.fill();
    g.strokeStyle = '#2b4a7a'; g.lineWidth = 4; g.lineCap = 'round';
    const st = opt.walk ? Math.sin(R.t * 14) * 4 : 0;
    g.beginPath(); g.moveTo(x - 4, y - 12); g.lineTo(x - 5 + st, y); g.moveTo(x + 4, y - 12); g.lineTo(x + 5 - st, y); g.stroke();
    g.fillStyle = '#4d96ff'; g.beginPath(); g.roundRect(x - 9, y - 30, 18, 20, 6); g.fill();
    const up = opt.aim || R.arm > 0, to = opt.aim || R.armTo || [x, y - 100], d = R.dist(x, y - 26, to[0], to[1]) || 1;
    g.strokeStyle = '#4d96ff'; g.lineWidth = 5; g.beginPath();
    if (up) { g.moveTo(x, y - 26); g.lineTo(x + (to[0] - x) / d * 20, y - 26 + (to[1] - y + 26) / d * 20); }
    else { g.moveTo(x - 8, y - 26); g.lineTo(x - 12, y - 14); g.moveTo(x + 8, y - 26); g.lineTo(x + 12, y - 14); }
    g.stroke(); g.fillStyle = '#ffd9b0'; g.beginPath(); g.arc(x, y - 38, 9, 0, 7); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(x - 3, y - 39, 1.4, 0, 7); g.arc(x + 3, y - 39, 1.4, 0, 7); g.fill(); g.restore();
    if (opt.tag !== false) R.label('你', x, y - 56, 11, '#cfe3ff');
  };
  // 镜头:各抓法设 R.camTo = {x, y, z} 推近,出结果时自动拉回;R.bump 推一下再回来
  R.camReset = () => { R.camTo = { x: W / 2, y: H / 2, z: 1 }; };
  R.bump = (x, y, z) => { R.cam = { x, y, z: z || 1.12 }; R.camReset(); };
  R.say = function (s, color) { R.msg = { s, color: color || '#fff', life: 1.4 }; };
  R.dist = (a, b, c, d) => Math.hypot(a - c, b - d);
  R.rnd = (a, b) => a + Math.random() * (b - a);
  R.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- 规矩 ----------
  // 扔一个罐子:扣当前选中的那种;没了就不让扔(不自动换另一种)
  R.throwJar = function (x, y) {
    if (R.phase !== 'play') return false;
    if (R.useGreat ? R.gr <= 0 : R.n <= 0) { R.say(R.useGreat ? '高级罐用完了' : '普通罐用完了', '#ff8a80'); return false; }
    const great = R.useGreat;
    if (great) { R.gr--; if (R.gr <= 0) R.useGreat = false; } else R.n--;
    R.thrown++; R.round.thrown++; R.lastGreat = great;
    R.fly.push({ x0: R.me.x, y0: R.me.y - 30, x, y, t: 0, great });      // 从人身上飞出(共有第 2 条)
    R.arm = 0.35; R.armTo = [x, y]; SFX.whoosh();
    return true;
  };
  // 这一下的结果:items = [{x, y, ok, why, color, jar}]。ok = 抓法做对了,罐子落到它身上,再看罐子收不收得住;
  // ok=false = 抓法没做对,直接逃走。jar=false 表示没扔罐子它就跑了(不扣罐)。final=false 表示这一局还没完(一次放出几只的抓法)
  R.result = function (items, final) {
    let i = 0, said = false;      // 一次逃走好几只时,"逃走了"只写一遍,免得字叠在一起
    for (const it of items) {
      const great = it.jar === false ? false : R.lastGreat;
      const a = { x: it.x, y: it.y, color: it.color || G.color, great, jar: it.jar !== false, t: -0.35 * i, why: it.why || '' };
      if (it.ok) { a.type = 'shake'; a.p = Math.min(1, CFG.p * (great ? CFG.greatK : 1)); a.win = Math.random() < a.p;
        R.flashes.push({ x: it.x, y: it.y, t: a.t, c: G.flashColor || '#fff', big: G.flashBig }); i++; }      // 打中闪一下(共有第 3 条),不改摇罐时长
      else { a.type = 'flee'; a.quiet = said; said = true; }
      R.anims.push(a);
    }
    if (final !== false) { R.final = true; R.camReset(); if (R.phase === 'play') R.phase = 'judge'; }
  };
  R.flee = function (x, y, why, color) { R.result([{ x, y, ok: false, why, color, jar: false }]); };

  function timeUp() {      // 到点:还没出结果的算逃走;这一只扔过罐子的,罐子已经扣了
    if (G.timeout) { G.timeout(R); if (R.final) return; }
    const S = G.S || {}, x = S.x != null ? S.x : S.bx != null ? S.bx : S.px != null ? S.px : W / 2, y = S.y != null ? S.y : S.by != null ? S.by : 320;
    if (S.ph) S.ph = 'gone';
    R.result([{ x, y, ok: false, why: '时间到,它跑了', jar: false }]);
  }
  function start() {
    if (R.n <= 0 && R.gr <= 0) return;
    R.phase = 'play'; R.t = 0; R.anims = []; R.fly = []; R.final = false; R.endWait = 0; R.msg = null;
    R.round = { thrown: 0, got: 0, lost: 0 }; R.lastBeep = null;
    R.flashes = []; R.me = G.me ? { x: G.me.x, y: G.me.y } : { x: 210, y: 634 };      // G.me:抓法自定"你"站的默认位置 R.arm = 0; R.armTo = null; R.cam = { x: W / 2, y: H / 2, z: 1 }; R.camReset();
    G.init(R);
  }
  function refill() { R.n = CFG.normal; R.gr = CFG.great; R.useGreat = false; }

  function update(dt) {
    if (R.msg) { R.msg.life -= dt; if (R.msg.life <= 0) R.msg = null; }
    for (const f of R.fly) f.t += dt; R.fly = R.fly.filter(f => f.t < 0.25);
    R.arm = Math.max(0, R.arm - dt);
    for (const f of R.flashes) { if (!f.s && f.t >= 0) { f.s = 1; SFX.hit(); } f.t += dt; } R.flashes = R.flashes.filter(f => f.t < 0.4);
    const ck = Math.min(1, dt * 7); for (const k of ['x', 'y', 'z']) R.cam[k] += (R.camTo[k] - R.cam[k]) * ck;
    if (R.phase === 'play' || R.phase === 'judge') { R.t += dt; G.update(dt, R); }
    if (R.phase === 'play' && !R.final && G.limit) {
      const left = G.limit - R.t, sec = Math.ceil(left);
      if (left <= 3 && left > 0 && sec !== R.lastBeep) { R.lastBeep = sec; SFX.di(); }
      if (left <= 0) timeUp();
    }
    for (const a of R.anims) {
      a.t += dt;
      if (a.type === 'shake') { const k = a.t < 0 ? -1 : Math.floor(a.t / CFG.shakeOne);
        if (k > (a.k == null ? -1 : a.k) && k < CFG.shakeN) { a.k = k; SFX.thump(); R.quake = Math.max(R.quake, 0.12 + 0.06 * k); } }
      if (a.type === 'shake' && a.t >= CFG.shake) { a.type = a.win ? 'caught' : 'flee'; a.t = 0;
        if (a.win) { SFX.win(); for (let i = 0; i < 40; i++) R.bits.push({ x: a.x, y: a.y, vx: R.rnd(-260, 260), vy: R.rnd(-420, -120), c: ['#ffe066', '#ff7eb6', '#7ee081', '#6ec3ff'][i % 4], l: 1.4, s: 5 }); }
        else { a.why = '罐子炸开了'; a.boom = 1; SFX.boom(); R.quake = 0.35; for (let i = 0; i < 12; i++) R.bits.push({ x: a.x, y: a.y, vx: R.rnd(-300, 300), vy: R.rnd(-380, -60), c: a.great ? '#f2c14e' : '#d9e2e8', l: 0.9, s: 7 }); } }
      if (a.type === 'caught' && !a.counted) { a.counted = 1; R.got++; R.round.got++; }
      if (a.type === 'flee' && !a.counted && a.t >= 0) { a.counted = 1; R.lost++; R.round.lost++; a.dir = a.x < W / 2 ? -1 : 1; }
    }
    R.quake = Math.max(0, R.quake - dt);
    for (const b of R.bits) { b.l -= dt; b.vy += 600 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } R.bits = R.bits.filter(b => b.l > 0);
    if (R.final && R.anims.every(a => a.type === 'caught' ? a.t > 1.3 : a.type === 'flee' ? a.t > 1.3 : false)) {
      R.endWait += dt; if (R.endWait > 0.3) R.phase = 'done';
    }
  }

  function drawAnims() {
    for (const a of R.anims) {
      if (a.t < 0 && a.type !== 'shake') continue;
      if (a.type === 'shake') {
        const t = Math.max(0, a.t), k = Math.min(CFG.shakeN - 1, Math.floor(t / CFG.shakeOne)), ph = (t % CFG.shakeOne) / CFG.shakeOne;
        const rot = ph < 0.45 ? Math.sin(ph / 0.45 * Math.PI * 2) * (0.3 + 0.1 * k) : 0;      // 摇一下,停一下
        R.jar(a.x, a.y + (ph < 0.45 ? -Math.sin(ph / 0.45 * Math.PI) * 6 : 0), 1.3, a.great, rot);
        if (a.t >= 0) R.label('第 ' + (k + 1) + ' 下', a.x, a.y - 44, 18, k === CFG.shakeN - 1 ? '#ffb4a2' : '#fff');
        if (a.t >= 0) R.label(Math.round(a.p * 100) + '%', a.x, a.y + 38, 14, '#ffe9a8');
      } else if (a.type === 'caught') {
        const pop = 1.3 + Math.max(0, 0.3 - a.t) * 1.5;
        g.fillStyle = 'rgba(255,230,100,' + Math.max(0, 0.5 - a.t * 0.4) + ')'; g.beginPath(); g.arc(a.x, a.y, 40 + a.t * 60, 0, 7); g.fill();
        R.jar(a.x, a.y, pop, a.great, 0);
        for (let i = 0; i < 5; i++) { const an = i * 1.256 + a.t * 2, r = 30 + a.t * 30; g.fillStyle = '#ffe066'; g.beginPath(); g.arc(a.x + Math.cos(an) * r, a.y + Math.sin(an) * r, 4, 0, 7); g.fill(); }
        R.label('抓到了!', a.x, a.y - 46, 24, '#ffe066');
      } else if (a.type === 'flee') {      // 逃脱画面:有罐子的,罐子蹦开、帕萌跳出来;跑出画面
        const t = a.t, jump = Math.min(1, t / 0.35);
        if (a.jar && !a.boom) { R.jar(a.x - 26 * jump, a.y + 10 * jump, 1.2, a.great, -1.2 * jump); }
        if (a.boom && t < 0.25) { g.fillStyle = 'rgba(255,255,255,' + (1 - t / 0.25) + ')'; g.beginPath(); g.arc(a.x, a.y, 30 + t * 200, 0, 7); g.fill(); }
        const ex = a.x + a.dir * Math.max(0, t - 0.3) * 420, ey = a.y - Math.sin(jump * Math.PI) * 40 + Math.sin(t * 30) * 2;
        R.blob(ex, ey, 22, a.color, true, Math.max(0, 1 - Math.max(0, t - 0.9) / 0.5));
        if (t < 0.9) R.label('!', a.x + 18, a.y - 44, 26, '#ff5252');
        if (!a.quiet) R.label('逃走了', a.x, a.y - 66, 24, '#ff8a80');
        if (!a.quiet) R.label(a.why + ' · 这只不能再抓', a.x < 130 ? 140 : a.x > 290 ? 280 : a.x, a.y - 40, 14, '#ffd0c8');
      }
    }
    for (const b of R.bits) { g.fillStyle = b.c; g.globalAlpha = Math.min(1, b.l * 2); g.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s); g.globalAlpha = 1; }
    for (const f of R.fly) { const k = f.t / 0.25; R.jar(f.x0 + (f.x - f.x0) * k, f.y0 + (f.y - f.y0) * k - Math.sin(k * Math.PI) * 80, 0.9, f.great, k * 6); }
  }

  const BTN = [120, 470, 180, 54];
  const KN = [12, BAR, 190, 56], KG = [218, BAR, 190, 56];
  function btn(b, s, c) { g.fillStyle = c || '#ffb703'; g.beginPath(); g.roundRect(...b, 14); g.fill(); R.label(s, b[0] + b[2] / 2, b[1] + b[3] / 2, 20, '#222', false); }
  function draw() {
    g.fillStyle = G.bg || '#5f8f5a'; g.fillRect(0, 0, W, H);
    g.save(); if (R.quake > 0) g.translate(R.rnd(-1, 1) * R.quake * 40, R.rnd(-1, 1) * R.quake * 40);
    const c = R.cam; g.translate(W / 2, H / 2); g.scale(c.z, c.z); g.translate(-c.x, -c.y);
    R.meDrawn = false; G.draw(g, R);
    if (!R.meDrawn && !G.noMe && R.phase !== 'ready') R.person(R.me.x, R.me.y);
    if (R.phase !== 'done') drawAnims();      // 结果页不再叠逃走的字
    for (const f of R.flashes) if (f.t >= 0 && f.t < 0.3) { const k = f.t / 0.3; g.strokeStyle = f.c; g.globalAlpha = Math.max(0, 1 - k); g.lineWidth = 8 * (1 - k) + 2;
      g.beginPath(); g.arc(f.x, f.y, 20 + 90 * k, 0, 7); g.stroke(); g.fillStyle = f.c; g.beginPath(); g.arc(f.x, f.y, 34 * (1 - k), 0, 7); g.fill(); g.globalAlpha = 1; }
    g.restore();
    for (const f of R.flashes) if (f.t >= 0 && f.t < 0.22) { g.fillStyle = f.c; g.globalAlpha = (f.big ? 0.85 : 0.3) * (1 - f.t / 0.22); g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    // 顶部:名字 + 心跳在哪
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, W, 64);
    R.label(G.sys + ' · ' + G.name, W / 2, 20, 18, '#fff');
    R.label('心跳:' + G.beat, W / 2, 46, R.fit('心跳:' + G.beat, 404, 13), '#ffe9a8');
    R.label('抓到 ' + R.got + '  逃走 ' + R.lost, W - 8, 84, 12, '#fff', true, 'right');
    if (G.limit && !G.ownTimer && (R.phase === 'play' || R.phase === 'judge')) {      // 倒计时圈
      const left = Math.max(0, G.limit - R.t), red = left <= 3 && !R.final, k = left / G.limit, pulse = red ? 1 + 0.15 * Math.abs(Math.sin(performance.now() / 160)) : 1;
      g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(36, 113, 22 * pulse, 0, 7); g.fill();
      g.strokeStyle = red ? '#ff5252' : '#9ad1ff'; g.lineWidth = 4; g.beginPath(); g.arc(36, 113, 19 * pulse, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); g.stroke();
      R.label(String(Math.ceil(left)), 36, 114, red ? 20 : 16, red ? '#ff5252' : '#fff');
      R.label('限时自拟', 36, 144, 9, '#bbb');
    }
    // 捕捉概率:一直显示;切高级罐当场跳成 ×1.5;罐子摇的时候闪
    const judging = R.anims.some(a => a.type === 'shake' && a.t >= 0), pr = Math.min(1, CFG.p * (R.useGreat ? CFG.greatK : 1));
    const shown = judging ? R.anims.find(a => a.type === 'shake' && a.t >= 0).p : pr;
    R.pfl = R.useGreat !== R.pug ? 0.6 : Math.max(0, (R.pfl || 0) - 1 / 60); R.pug = R.useGreat;
    const PB = [70, 96, 280, 34], fl = judging ? 0.5 + 0.5 * Math.sin(performance.now() / 70) : 1;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(...PB, 10); g.fill();
    g.globalAlpha = fl; g.fillStyle = R.useGreat || (judging && shown > CFG.p) ? '#f2c14e' : '#5fd38a'; g.beginPath(); g.roundRect(PB[0], PB[1], PB[2] * shown, PB[3], 10); g.fill(); g.globalAlpha = 1;
    R.label((judging ? '判定中 · ' : '捕捉概率 ') + Math.round(shown * 100) + '%' + (R.useGreat && !judging ? '(高级罐 ×' + CFG.greatK + ')' : ''), W / 2, PB[1] + PB[3] / 2, 17 + (R.pfl > 0 ? 5 * R.pfl : 0), '#fff');
    R.label('自拟', PB[0] + PB[2] + 6, PB[1] + PB[3] / 2, 11, '#ccc', true, 'left');
    if (R.msg && R.phase === 'play') R.label(R.msg.s, W / 2, 150, 18, R.msg.color);
    if (R.phase === 'play' && G.tip) { const tp = G.tip(R); R.label(tp, W / 2, 648, R.fit(tp, 404, 15), '#fff'); }
    // 底部:两种罐子(点一下选用哪种,不自动换)
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, BAR - 8, W, H - BAR + 8);
    const on = (b, sel, c) => { g.fillStyle = sel ? c : 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect(...b, 10); g.fill(); if (sel) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); } };
    on(KN, !R.useGreat, '#3b6fb6'); on(KG, R.useGreat, '#a07410');
    R.jar(KN[0] + 24, KN[1] + 30, 0.8, false); R.jar(KG[0] + 24, KG[1] + 30, 0.8, true);
    R.label('普通罐 ×' + R.n, KN[0] + 46, KN[1] + 19, 16, R.n > 0 ? '#fff' : '#ff8a80', true, 'left');
    R.label(R.useGreat ? '' : '正在用', KN[0] + 46, KN[1] + 40, 12, '#cfe3ff', true, 'left');
    R.label('高级罐 ×' + R.gr, KG[0] + 46, KG[1] + 19, 16, R.gr > 0 ? '#fff' : '#ff8a80', true, 'left');
    R.label(R.useGreat ? '正在用 · 概率 ×' + CFG.greatK : '点一下用 · 概率 ×' + CFG.greatK, KG[0] + 46, KG[1] + 40, 12, '#ffe9a8', true, 'left');
    R.label('罐子数、收住概率 ' + Math.round(CFG.p * 100) + '%、×' + CFG.greatK + ' 都是自拟', W / 2, H - 4 - 2, 10, '#aaa', false);
    if (R.phase === 'ready' || R.phase === 'done') {
      g.fillStyle = 'rgba(10,16,30,.72)'; g.fillRect(0, 64, W, BAR - 72);
      if (R.phase === 'ready') {
        (G.how || []).forEach((s, i) => R.label(s, W / 2, 300 + i * 28, R.fit(s, 396, 16), '#fff'));
        R.label('扔一次扣一个罐子,失败也扣;没抓住它就逃走,这只不能再抓', W / 2, 420, R.fit('扔一次扣一个罐子,失败也扣;没抓住它就逃走,这只不能再抓', 400, 13), '#ffd0c8');
        R.label('罐子落到它身上后摇 3 下,按上面的捕捉概率揭晓', W / 2, 442, 13, '#ffe9a8');
      } else {
        const r = R.round;
        R.label(r.got && !r.lost ? '抓到了!' : r.got ? '抓到 ' + r.got + ' 只,逃走 ' + r.lost + ' 只' : '逃走了,这只不能再抓', W / 2, 330, 22, r.got ? '#ffe066' : '#ff8a80');
        R.label('这一只扔了 ' + r.thrown + ' 个罐子 · 用时 ' + R.t.toFixed(1) + ' 秒', W / 2, 372, 15, '#fff');
      }
      if (R.n <= 0 && R.gr <= 0) { R.label('罐子用完了', W / 2, 430, 18, '#ff8a80'); btn(BTN, '补满罐子(试玩用)', '#9ad1ff'); }
      else btn(BTN, R.phase === 'ready' ? '来一只' : '下一只');
    }
  }

  function pos(ev) { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * W, (ev.clientY - r.top) / r.height * H]; }
  const world = (x, y) => [(x - W / 2) / R.cam.z + R.cam.x, (y - H / 2) / R.cam.z + R.cam.y];      // 镜头推近时换回场景坐标
  const inb = (b, x, y) => x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3];
  let down = false;
  cv.addEventListener('pointerdown', ev => {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    const [x, y] = pos(ev);
    if (inb(KN, x, y)) { R.useGreat = false; return; }
    if (inb(KG, x, y)) { if (R.gr > 0) R.useGreat = !R.useGreat; else R.say('高级罐用完了', '#ff8a80'); return; }
    if (R.phase === 'ready' || R.phase === 'done') { if (inb(BTN, x, y)) { if (R.n <= 0 && R.gr <= 0) refill(); else start(); } return; }
    if (R.phase !== 'play' || y > BAR - 10) return;
    down = true; try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
    const [wx, wy] = world(x, y); G.down && G.down(wx, wy, R);
  });
  cv.addEventListener('pointermove', ev => { if (R.phase !== 'play') return; const [x, y] = pos(ev); const [wx, wy] = world(x, Math.min(y, BAR - 12)); G.move && G.move(wx, wy, R, down); });
  const up = ev => { if (!down) return; down = false; if (R.phase !== 'play') return; const [x, y] = pos(ev); const [wx, wy] = world(x, Math.min(y, BAR - 12)); G.up && G.up(wx, wy, R); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  R.start = start; R.refill = refill;

  let last = performance.now();
  function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); draw(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
})();
