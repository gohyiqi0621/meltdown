(function () {
  "use strict";

  const Audio = window.AudioContext || window.webkitAudioContext;

  const level = {
    music: 5,
    sfx: 7
  };

  const modes = [
    "menu", "playing", "danger",
    "paused", "win", "lose"
  ];

  let mode = "playing";
  let raining = false;
  let intensity = 1;

  let ctx, musicBus, sfxBus, rainBus;
  let tone, duck, noise;

  let timer = null;
  let nextAt = 0;
  let step = 0;
  let away = false;

  let beds = [];
  let stopRainAt = Infinity;
  let nextDrop = 0;

  const lastPlay = new Map();

  const random = (a, b) =>
    a + Math.random() * (b - a);

  const vary = (hz, amount = 0.03) =>
    hz * random(1 - amount, 1 + amount);

  const ended = () =>
    mode === "win" || mode === "lose";

  const hidden = () =>
    away || document.hidden;

  function number(value, max) {
    if (
      typeof value !== "number" &&
      typeof value !== "string"
    ) return null;

    const n = Number(value);

    return Number.isFinite(n)
      ? Math.max(0, Math.min(max, n))
      : null;
  }

 

  function gain(value, output) {
    const node = ctx.createGain();

    node.gain.value = value;

    if (output) node.connect(output);

    return node;
  }

  function filter(type, frequency, q = 0.6) {
    const node = ctx.createBiquadFilter();

    node.type = type;

    node.frequency.value = Math.min(
      frequency,
      ctx.sampleRate * 0.48
    );

    node.Q.value = q;

    return node;
  }

  function smooth(param, value, time = 0.025) {
    param.setTargetAtTime(
      value,
      ctx.currentTime,
      time
    );
  }

 

  function buildMixer() {
    const compressor =
      ctx.createDynamicsCompressor();

    compressor.threshold.value = -12;
    compressor.knee.value = 10;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.18;

    compressor.connect(ctx.destination);

    const master = gain(0.84, compressor);

    sfxBus = gain(level.sfx * 0.05, master);
    rainBus = gain(0, sfxBus);

    tone = filter("lowpass", 5600);
    tone.connect(master);

    duck = gain(1, tone);
    musicBus = gain(0, duck);

   

    const echo = filter("lowpass", 2300);

    musicBus.connect(echo);

    for (const [seconds, volume] of [
      [0.095, 0.12],
      [0.21, 0.065]
    ]) {
      const delay = ctx.createDelay(0.3);

      delay.delayTime.value = seconds;

      echo.connect(delay);

      delay.connect(gain(volume, duck));
    }
  }



  function route(node, bus, pan) {
    if (!pan || !ctx.createStereoPanner) {
      node.connect(bus);
      return null;
    }

    const stereo = ctx.createStereoPanner();

    stereo.pan.value = pan;

    node.connect(stereo);
    stereo.connect(bus);

    return stereo;
  }

  
  function note(
    bus,
    hz,
    at,
    length,
    type,
    peak,
    slide = 0,
    body = 0,
    pan = 0
  ) {
    const osc = ctx.createOscillator();
    const env = gain(0);

    const end = at + length;

    osc.type = type;

    osc.frequency.setValueAtTime(hz, at);

    if (slide > 0) {
      osc.frequency.exponentialRampToValueAtTime(
        slide,
        end
      );
    }

    const amp = env.gain;

    amp.setValueAtTime(0, at);

    amp.linearRampToValueAtTime(
      peak,
      at + Math.min(0.008, length * 0.16)
    );

    if (body) {
      amp.exponentialRampToValueAtTime(
        peak * 0.25,
        at + length * body
      );
    }

    amp.exponentialRampToValueAtTime(
      0.0001,
      end
    );

    amp.linearRampToValueAtTime(
      0,
      end + 0.005
    );

    osc.connect(env);

    const stereo = route(env, bus, pan);

    osc.onended = () => {
      osc.disconnect();
      env.disconnect();

      if (stereo) stereo.disconnect();
    };

    osc.start(at);
    osc.stop(end + 0.01);
  }

 
  function startRain() {
    if (!noise) {
      noise = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * 4),
        ctx.sampleRate
      );

      const data = noise.getChannelData(0);

      for (let i = 0; i < data.length; i++) {
        data[i] = random(-1, 1);
      }
    }

    function layer(
      type,
      frequency,
      volume,
      pan,
      offset,
      rate
    ) {
      const source = ctx.createBufferSource();

      const color = filter(
        type,
        frequency,
        0.75
      );

      const mix = gain(volume);

      const stereo = route(
        mix,
        rainBus,
        pan
      );

      source.buffer = noise;
      source.loop = true;

      source.playbackRate.value = rate;

      source.connect(color);
      color.connect(mix);

      source.onended = () => {
        source.disconnect();
        color.disconnect();
        mix.disconnect();

        if (stereo) stereo.disconnect();
      };

      source.start(ctx.currentTime, offset);

      beds.push(source);
    }

 
    layer(
      "lowpass",
      1150,
      0.92,
      -0.28,
      0,
      1
    );

  
    layer(
      "bandpass",
      2450,
      0.38,
      0.35,
      1.7,
      0.917
    );

    nextDrop =
      ctx.currentTime + random(0.15, 0.65);
  }

  const rainActive = () =>
    raining &&
    intensity > 0 &&
    level.sfx > 0;

 
  function apply() {
    if (!ctx || ctx.state === "closed") {
      return;
    }

    const music = {
      menu: 0.75,
      playing: 1,
      danger: 1,
      paused: 0.28,
      win: 0,
      lose: 0
    };

    smooth(
      musicBus.gain,
      level.music * 0.022 * music[mode],
      ended() ? 0.07 : 0.03
    );

    smooth(
      tone.frequency,
      mode === "paused" ? 680 : 5600,
      0.07
    );

    smooth(
      sfxBus.gain,
      level.sfx * 0.05
    );

    if (rainActive()) {
      if (!beds.length) startRain();

      stopRainAt = Infinity;

      const amount =
        mode === "win"
          ? 0.35
          : mode === "paused"
            ? 0.55
            : 1;

      smooth(
        rainBus.gain,
        0.12 * intensity * amount,
        0.38
      );

    } else if (
      beds.length &&
      stopRainAt === Infinity
    ) {
      smooth(rainBus.gain, 0, 0.16);

      stopRainAt = ctx.currentTime + 1.25;
    }
  }

  

  function scheduleRain(now, until) {
    if (now >= stopRainAt) {
      for (const source of beds) {
        source.stop();
      }

      beds = [];

      stopRainAt = Infinity;
    }

    if (!rainActive() || nextDrop > until) {
      return;
    }

    const t = Math.max(
      now + 0.01,
      nextDrop
    );

    const hz = random(620, 1300);
    const pan = random(-0.85, 0.85);

    note(
      rainBus,
      hz,
      t,
      0.065,
      "sine",
      random(0.09, 0.2),
      hz * 0.58,
      0.22,
      pan
    );

    nextDrop =
      t + random(0.17, 0.92) /
      (0.45 + intensity);
  }

  
  const scale = [
    0, 2, 4, 7, 9, 12, 14, 16
  ];

  const tune = [
    4, -1, 2, -1, 5, -1, 4, 2,
    1, -1, 2, -1, 0, -1, -1, -1,

    4, -1, 5, -1, 7, -1, 5, 4,
    2, -1, 1, -1, 2, -1, -1, -1,

    5, -1, 4, -1, 7, -1, 5, 4,
    2, -1, 4, -1, 1, -1, -1, -1,

    2, -1, 1, -1, 0, -1, 2, 4,
    1, -1, 0, -1, 0, -1, -1, -1
  ];

  const bass = [
    0, 9, 7, 7, 0, 9, 7, 0
  ];

  const pitch = semi =>
    261.63 * 2 ** (semi / 12);

  const cycle = tune.length * 4;



  function musicStep(index, t) {
    if (!level.music || ended()) {
      return;
    }

    const pos = index % tune.length;

    const part = Math.floor(
      index / tune.length
    );

    const beat = pos % 8;

    const bar = Math.floor(pos / 8);

    const quiet =
      mode === "menu" ||
      mode === "paused";

    const sparse = quiet || part === 3;

    let n = tune[pos];

 
    if (
      part === 2 &&
      n >= 0 &&
      beat === 2
    ) {
      n = n < 6 ? n + 1 : n - 1;
    }

  
    if (
      n >= 0 &&
      (!sparse || beat % 4 === 0)
    ) {
      const f = pitch(scale[n]);

      const v =
        random(0.86, 1) *
        (beat === 0 ? 1 : 0.89);

     

      note(
        musicBus,
        f,
        t,
        0.94,
        "triangle",
        0.58 * v,
        0,
        0.18,
        -0.09
      );

     
      note(
        musicBus,
        f * 2,
        t,
        0.28,
        "sine",
        0.21 * v,
        0,
        0,
        0.12
      );

    

      if (
        part === 2 &&
        beat === 4 &&
        !quiet
      ) {
        note(
          musicBus,
          f * 2,
          t + 0.045,
          0.58,
          "sine",
          0.12,
          0,
          0.3,
          0.36
        );
      }
    }


    const root = bass[bar % bass.length];

    if (
      beat === 0 &&
      !quiet &&
      (!sparse || bar % 2 === 0)
    ) {
      note(
        musicBus,
        pitch(root - 24),
        t,
        1.56,
        "sine",
        0.72,
        0,
        0.46
      );
    }

    

    if (
      part === 1 &&
      !quiet &&
      beat === 4
    ) {
      note(
        musicBus,
        pitch(root - 12),
        t,
        0.66,
        "triangle",
        0.29,
        0,
        0.28,
        0.18
      );
    }

  
    if (
      mode === "danger" &&
      beat % 2 === 0
    ) {
      note(
        musicBus,
        125,
        t,
        0.24,
        "sine",
        beat % 4 ? 0.3 : 0.48,
        60,
        0.36
      );
    }
  }

 
  function schedule() {
    if (
      ctx.state !== "running" ||
      hidden()
    ) return;

    const now = ctx.currentTime;

    const until = now + 0.16;

    const duration =
      mode === "danger" ? 0.18 : 0.21;

    scheduleRain(now, until);

   

    if (nextAt < now) {
      const missed = Math.ceil(
        (now - nextAt) / duration
      );

      step = (step + missed) % cycle;

      nextAt += missed * duration;
    }

    while (nextAt < until) {
      musicStep(step, nextAt);

      step = (step + 1) % cycle;

      nextAt += duration;
    }
  }


  const effects = {

   

    move(t) {
      note(
        sfxBus,
        vary(420),
        t,
        0.052,
        "sine",
        0.29
      );
    },

    // 拾取

    pick(t) {
      const f = vary(620);

      note(
        sfxBus, f, t,
        0.095, "triangle",
        0.6, 820, 0.35
      );

      note(
        sfxBus, f * 2, t + 0.024,
        0.09, "sine", 0.16
      );
    },

    // 收取物品

    take(t) {
      note(
        sfxBus, 300, t,
        0.145, "triangle",
        0.68, 900, 0.5
      );

      note(
        sfxBus, 1500, t + 0.056,
        0.18, "sine",
        0.24, 0, 0.24
      );
    },

   

    melt(t) {
   
      note(
        sfxBus, 480, t,
        1.2, "sine",
        0.57, 75, 0.8
      );

    

      note(
        sfxBus, 180, t,
        0.9, "triangle",
        0.18, 65, 0.65
      );

    

      for (const d of [
        0.15, 0.32, 0.48, 0.68
      ]) {
        const f = random(300, 550);

        note(
          sfxBus,
          f,
          t + d,
          0.11,
          "sine",
          0.2,
          f * 1.8,
          0.58,
          random(-0.28, 0.28)
        );
      }

    
      [0.65, 0.95, 1.28].forEach(
        (d, i) => {
          note(
            sfxBus,
            vary(950, 0.12),
            t + d,
            0.15,
            "sine",
            0.32 - i * 0.07,
            400,
            0.42
          );
        }
      );
    },


    no(t) {
      note(
        sfxBus, 220, t,
        0.12, "triangle",
        0.43, 180, 0.5
      );

      note(
        sfxBus, 165, t + 0.1,
        0.18, "triangle",
        0.35, 130, 0.48
      );
    },



    win(t) {
      [523, 659, 784, 1047].forEach(
        (f, i) => {
          note(
            sfxBus,
            f,
            t + i * 0.13,
            i === 3 ? 0.87 : 0.43,
            "triangle",
            0.6,
            0,
            0.38
          );
        }
      );

  
      for (const f of [523, 659, 784]) {
        note(
          sfxBus,
          f,
          t + 0.4,
          0.96,
          "sine",
          0.18,
          0,
          0.48
        );
      }
    },

    // 失败

    lose(t) {
      [392, 349, 311, 262].forEach(
        (f, i) => {
          note(
            sfxBus,
            f,
            t + i * 0.235,
            i === 3 ? 0.92 : 0.5,
            "triangle",
            0.54,
            0,
            0.36
          );
        }
      );
    },

    // 冰块碎裂

    snap(t) {
      note(
        sfxBus,
        vary(940),
        t,
        0.052,
        "square",
        0.15,
        300,
        0.25
      );

      note(
        sfxBus,
        1730,
        t,
        0.035,
        "sine",
        0.17,
        710
      );
    },

    // 获得星星

    star(t) {
      note(
        sfxBus,
        1047,
        t,
        0.32,
        "sine",
        0.54,
        0,
        0.25
      );

      note(
        sfxBus,
        1568,
        t + 0.06,
        0.38,
        "sine",
        0.39,
        0,
        0.24
      );
    }
  };



  function play(name) {
    if (
      !ctx ||
      ctx.state === "closed" ||
      hidden() ||
      !level.sfx
    ) return;

    if (
      typeof name !== "string" ||
      !Object.prototype.hasOwnProperty.call(
        effects,
        name
      )
    ) return;

    const now = ctx.currentTime;

    const result =
      name === "win" || name === "lose";

    const gap = result
      ? 0.45
      : name === "melt"
        ? 0.14
        : name === "move"
          ? 0.045
          : 0.02;

    if (
      lastPlay.has(name) &&
      now - lastPlay.get(name) < gap
    ) return;

    lastPlay.set(name, now);


    if (result) {
      duck.gain.cancelScheduledValues(now);

      smooth(duck.gain, 0.28, 0.025);

      duck.gain.setTargetAtTime(
        1,
        now + 1.18,
        0.21
      );
    }

    effects[name](now + 0.009);
  }


  function syncClock() {
    if (
      ctx.state === "running" &&
      !hidden()
    ) {
      if (timer === null) {
        schedule();

        timer = window.setInterval(
          schedule,
          50
        );
      }

    } else if (timer !== null) {
      window.clearInterval(timer);

      timer = null;
    }
  }

  
  function wake() {
    if (!Audio || hidden()) return;

    if (!ctx) {
      try {
        ctx = new Audio();
      } catch (_) {
        return;
      }

      buildMixer();

      apply();

      nextAt = ctx.currentTime + 0.09;

      ctx.onstatechange = syncClock;
    }

    if (
      ctx.state === "suspended" ||
      ctx.state === "interrupted"
    ) {
      ctx.resume()
        .then(syncClock)
        .catch(() => {});
    }

    syncClock();
  }

 
  function visibility() {
    if (!ctx || ctx.state === "closed") {
      return;
    }

    if (hidden()) {
      syncClock();

      ctx.suspend()
        .then(() => {
          if (
            !hidden() &&
            ctx.state === "suspended"
          ) {
            wake();
          }
        })
        .catch(() => {});

    } else {
      wake();
    }
  }

  for (const event of [
    "pointerdown",
    "keydown",
    "touchend",
    "click"
  ]) {
    window.addEventListener(
      event,
      wake,
      {
        capture: true,
        passive: true
      }
    );
  }

  document.addEventListener(
    "visibilitychange",
    visibility
  );

  window.addEventListener(
    "pagehide",
    () => {
      away = true;
      visibility();
    }
  );

  window.addEventListener(
    "pageshow",
    () => {
      away = false;
      visibility();
    }
  );

  // ==============================
  // 对外接口
  // 完全兼容原有 Sound 调用
  // ==============================

  window.Sound = {

    play,

    rain(on) {
      raining = Boolean(on);

      apply();
    },

    set(kind, value) {
      if (
        kind !== "music" &&
        kind !== "sfx"
      ) return;

      const n = number(value, 10);

      if (n === null) return;

      level[kind] = n;

      apply();
    },

    rainIntensity(value) {
      const n = number(value, 1);

      if (n === null) return;

      intensity = n;

      apply();
    },

    state(value) {
      if (value === "pause") {
        value = "paused";
      }

      if (
        !modes.includes(value) ||
        mode === value
      ) return;

      const restart = ended();

      mode = value;

      if (ctx && restart && !ended()) {
        step = 0;

        nextAt = ctx.currentTime + 0.06;

        duck.gain.cancelScheduledValues(
          ctx.currentTime
        );

        smooth(duck.gain, 1, 0.06);
      }

      apply();

      if (ended()) play(mode);
    }
  };

})();
