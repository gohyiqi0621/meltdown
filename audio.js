/* Meltdown sound. Everything is generated here, so there are no audio files. */
(function () {
  "use strict";
  let raining = false, rainBus = null;
  let ctx = null, musicBus, sfxBus, timer = null, step = 0, nextAt = 0;
  const level = { music: 5, sfx: 7 };

  function wake() { // browsers only allow sound after a click or key press
    if (ctx) { if (ctx.state === "suspended" && !document.hidden) ctx.resume(); return; }
    try { ctx = new AudioContext(); } catch { return; }
    musicBus = ctx.createGain(); sfxBus = ctx.createGain();
    musicBus.connect(ctx.destination); sfxBus.connect(ctx.destination);
    makeRain();
    apply();
    nextAt = ctx.currentTime + 0.2;
    timer = setInterval(schedule, 120);
  }
  function apply() {
    if (!ctx) return;
    musicBus.gain.value = level.music * 0.022;
    sfxBus.gain.value = level.sfx * 0.05;
    rainBus.gain.setTargetAtTime(raining ? level.sfx * 0.006 : 0, ctx.currentTime, 0.6);
  }

  // Rain on a canvas roof: looped noise with the harsh top taken off
  function makeRain() {
    const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource(), soft = ctx.createBiquadFilter();
    source.buffer = noise; source.loop = true;
    soft.type = "lowpass"; soft.frequency.value = 1400;
    rainBus = ctx.createGain(); rainBus.gain.value = 0;
    source.connect(soft).connect(rainBus).connect(ctx.destination);
    source.start();
  }

  function note(bus, freq, at, length, type = "triangle", gain = 1, slideTo = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + length);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(bus);
    o.start(at); o.stop(at + length + 0.02);
  }

  /* A slow night market tune: plucked pentatonic notes over a soft bass. */
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  const tune = [4, , 2, , 5, , 4, 2, 1, , 2, , 0, , , , 4, , 5, , 7, , 5, 4, 2, , 1, , 2, , , ,
    5, , 4, , 7, , 5, 4, 2, , 4, , 1, , , , 2, , 1, , 0, , 2, 4, 1, , 0, , 0, , , ,];
  const bass = [0, 9, 7, 7, 0, 9, 7, 0];
  const pitch = (semi) => 261.63 * 2 ** (semi / 12);
  function schedule() {
    if (!ctx || ctx.state !== "running") return;
    if (!level.music) { nextAt = ctx.currentTime + 0.2; return; }
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
    while (nextAt < ctx.currentTime + 0.4) {
      const n = tune[step % 64];
      if (n !== undefined) {
        note(musicBus, pitch(scale[n]), nextAt, 1.1, "triangle", 0.7);
        note(musicBus, pitch(scale[n] + 12), nextAt, 0.35, "sine", 0.25);
      }
      if (step % 8 === 0) note(musicBus, pitch(bass[(step / 8) % 8] - 24), nextAt, 1.9, "sine", 0.9);
      if (step % 8 === 4) note(musicBus, 1900, nextAt, 0.04, "sine", 0.12);
      step += 1;
      nextAt += 0.21;
    }
  }

  const effects = {
    move: (t) => note(sfxBus, 420, t, 0.05, "sine", 0.4),
    pick: (t) => note(sfxBus, 620, t, 0.07, "triangle", 0.8, 780),
    take: (t) => { note(sfxBus, 300, t, 0.13, "triangle", 1, 900); note(sfxBus, 1500, t + 0.05, 0.12, "sine", 0.3); },
    melt: (t) => { note(sfxBus, 520, t, 1.1, "sine", 1, 70); [0.5, 0.8, 1.15].forEach((d) => note(sfxBus, 900, t + d, 0.09, "sine", 0.6, 380)); },
    no: (t) => { note(sfxBus, 190, t, 0.12, "square", 0.3); note(sfxBus, 150, t + 0.12, 0.16, "square", 0.3); },
    win: (t) => [523, 659, 784, 1047].forEach((f, i) => note(sfxBus, f, t + i * 0.13, 0.5, "triangle", 0.9)),
    lose: (t) => [392, 349, 311, 262].forEach((f, i) => note(sfxBus, f, t + i * 0.2, 0.5, "triangle", 0.8)),
    snap: (t) => { note(sfxBus, 900, t, 0.05, "square", 0.25, 300); },
    star: (t) => { note(sfxBus, 1047, t, 0.3, "sine", 0.7); note(sfxBus, 1568, t + 0.06, 0.3, "sine", 0.5); },
  };

  document.addEventListener("visibilitychange", () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
  for (const e of ["pointerdown", "keydown"]) document.addEventListener(e, wake, { capture: true });

  window.Sound = {
    play(name) { if (ctx && level.sfx) effects[name](ctx.currentTime + 0.01); },
    rain(on) { raining = on; apply(); },
    set(kind, value) { level[kind] = value; apply(); },
  };
})();
