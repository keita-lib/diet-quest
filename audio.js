// 効果音と BGM を Web Audio でその場で合成する（音源ファイルなし）。
// iOS は最初のタップまで音を出せないので、unlock() をユーザー操作から呼ぶ。
window.Sound = (function(){
  let ctx = null, master = null, bgmBus = null, seBus = null;
  let opts = {bgm: true, se: true};
  let timer = null, nextTime = 0, step = 0, unlocked = false, silent = null;

  // 無音の audio 要素を再生しておくと、iOS でマナーモード中でも鳴りやすくなる
  const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAABErAAABAAgAZGF0YQAAAAA=";

  function ensure(){
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    bgmBus = ctx.createGain(); bgmBus.gain.value = 0.0; bgmBus.connect(master);
    seBus = ctx.createGain(); seBus.gain.value = 0.5; seBus.connect(master);
    // BGM 用のやわらかい残響（フィードバックディレイ + ローパス）
    const dly = ctx.createDelay(1.0); dly.delayTime.value = 0.36;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400;
    dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(master);
    bgmBus.connect(dly);
    return ctx;
  }

  const hz = m => 440 * Math.pow(2, (m - 69) / 12); // MIDI ノート番号 → Hz

  // 1 音を鳴らす
  function note(bus, when, midi, dur, o){
    o = o || {};
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || "sine"; osc.frequency.value = hz(midi);
    if (o.det) osc.detune.value = o.det;
    const v = o.vol == null ? 0.2 : o.vol, a = o.atk || 0.01;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(v, when + a);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g); g.connect(bus);
    osc.start(when); osc.stop(when + dur + 0.05);
  }

  // ---------- 効果音 ----------
  const SE = {
    tap(t){ note(seBus, t, 84, 0.07, {type: "sine", vol: 0.25}); },
    on(t){ note(seBus, t, 88, 0.08, {type: "triangle", vol: 0.28}); },
    off(t){ note(seBus, t, 76, 0.08, {type: "triangle", vol: 0.22}); },
    chime(t){ note(seBus, t, 91, 0.5, {vol: 0.22}); note(seBus, t + 0.09, 98, 0.7, {vol: 0.2}); note(seBus, t + 0.2, 103, 0.9, {vol: 0.12}); },
    save(t){ [72, 76, 79, 84].forEach((m, i) => note(seBus, t + i * 0.08, m, 0.35, {type: "triangle", vol: 0.26})); },
    xp(t){ note(seBus, t, 96, 0.12, {vol: 0.18}); note(seBus, t + 0.07, 103, 0.25, {vol: 0.18}); },
    levelup(t){
      [72, 76, 79, 84, 88].forEach((m, i) => note(seBus, t + i * 0.1, m, 0.4, {type: "triangle", vol: 0.28}));
      [72, 79, 84, 88].forEach(m => note(seBus, t + 0.55, m, 1.2, {type: "triangle", vol: 0.16, atk: 0.03}));
    },
    stage(t){
      [67, 71, 74, 79, 83, 86, 91].forEach((m, i) => note(seBus, t + i * 0.09, m, 0.5, {vol: 0.24}));
      [55, 62, 67, 71].forEach(m => note(seBus, t + 0.7, m, 1.6, {type: "triangle", vol: 0.15, atk: 0.04}));
    },
    warn(t){ note(seBus, t, 67, 0.25, {type: "triangle", vol: 0.2}); note(seBus, t + 0.18, 62, 0.4, {type: "triangle", vol: 0.2}); }
  };

  // ---------- BGM ----------
  // テンポ 78、C - Am - F - G のやさしい循環。1 小節 = 4 拍、8 分音符単位で 8 ステップ。
  const BPM = 78, EIGHTH = 60 / BPM / 2;
  const CHORDS = [
    {root: 48, tones: [60, 64, 67]},   // C
    {root: 45, tones: [57, 60, 64]},   // Am
    {root: 41, tones: [57, 60, 65]},   // F
    {root: 43, tones: [55, 59, 62]}    // G
  ];
  // 旋律（小節ごと 8 ステップ、0 は休み。C メジャーペンタ中心）
  const MELODY = [
    [76, 0, 79, 0, 81, 79, 0, 76],
    [76, 0, 72, 0, 76, 0, 79, 0],
    [77, 0, 81, 0, 79, 77, 0, 72],
    [74, 0, 79, 0, 78, 79, 0, 0]
  ];
  function scheduleStep(i, when){
    const bar = Math.floor(i / 8) % 4, s = i % 8, ch = CHORDS[bar];
    if (s === 0){
      ch.tones.forEach(m => note(bgmBus, when, m, EIGHTH * 8.2, {type: "triangle", vol: 0.07, atk: 0.5, det: (m % 3 - 1) * 4}));
      note(bgmBus, when, ch.root, EIGHTH * 4, {type: "sine", vol: 0.16, atk: 0.03});
    }
    if (s === 4) note(bgmBus, when, ch.root + 7, EIGHTH * 3, {type: "sine", vol: 0.1, atk: 0.03});
    // アルペジオ（鈴のような音）
    if (s % 2 === 1){ note(bgmBus, when, ch.tones[(s >> 1) % 3] + 12, EIGHTH * 2.5, {vol: 0.045}); }
    const m = MELODY[bar][s];
    if (m) note(bgmBus, when, m, EIGHTH * 3, {type: "sine", vol: 0.11, atk: 0.02});
  }
  function pump(){
    if (!ctx || ctx.state !== "running") return;
    while (nextTime < ctx.currentTime + 0.25){ scheduleStep(step, nextTime); nextTime += EIGHTH; step++; }
  }
  function startBgm(){
    if (!ensure() || timer) return;
    if (ctx.state === "suspended") ctx.resume();
    nextTime = ctx.currentTime + 0.1; step = 0;
    bgmBus.gain.cancelScheduledValues(ctx.currentTime);
    bgmBus.gain.setValueAtTime(bgmBus.gain.value, ctx.currentTime);
    bgmBus.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 1.5); // フェードイン
    timer = setInterval(pump, 50);
  }
  function stopBgm(){
    if (timer){ clearInterval(timer); timer = null; }
    if (ctx){
      bgmBus.gain.cancelScheduledValues(ctx.currentTime);
      bgmBus.gain.setValueAtTime(bgmBus.gain.value, ctx.currentTime);
      bgmBus.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.5);
    }
  }

  function applyBgm(){ if (unlocked && opts.bgm && !document.hidden) startBgm(); else stopBgm(); }

  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden){ stopBgm(); ctx.suspend(); if (silent) silent.pause(); }
    else { ctx.resume(); if (silent) silent.play().catch(() => {}); applyBgm(); }
  });

  return {
    // 最初のユーザー操作で呼ぶ
    unlock(){
      if (unlocked) return;
      if (!ensure()) return;
      unlocked = true;
      ctx.resume();
      try { silent = new Audio(SILENT); silent.loop = true; silent.play().catch(() => {}); } catch (e) {}
      applyBgm();
    },
    se(name){
      if (!opts.se || !unlocked || !ctx || !SE[name]) return;
      if (ctx.state === "suspended") ctx.resume();
      SE[name](ctx.currentTime + 0.01);
    },
    set(o){ Object.assign(opts, o || {}); applyBgm(); },
    get(){ return Object.assign({}, opts); }
  };
})();
