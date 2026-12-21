/* Meltdown effects: bulb flicker, mist, rain rings and bursts, on one canvas. */
(function () {
  "use strict";
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.getElementById("fx"), g = canvas.getContext("2d");
  let W = 0, H = 0, scene = "", place = (u, v) => [u, v], unit = 1, mist = [], rings = [], bits = [], mouth = null, running = false;

  // Positions of the bulbs in the paintings, as fractions of the picture
  const BULBS = {
    title: [[906,150],[968,177],[1038,112],[1172,72],[1282,35],[1203,170],[655,248],[730,230],[813,207],[571,268],[611,268],[672,283],[722,283],[950,268],[1068,180],[1354,198],[1467,193]],
    stall: [[235,75],[368,90],[510,85],[651,60],[851,60],[988,88],[1131,92],[1260,75]],
  };
  const PUDDLES = [[240,540],[720,760],[390,790],[560,655],[380,590]];

  function blob(color, size = 128) {
    const c = document.createElement("canvas"); c.width = c.height = size;
    const x = c.getContext("2d"), r = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    r.addColorStop(0, `rgba(${color},1)`); r.addColorStop(0.4, `rgba(${color},.35)`); r.addColorStop(1, `rgba(${color},0)`);
    x.fillStyle = r; x.fillRect(0, 0, size, size);
    return c;
  }
  const warm = blob("255,196,92"), cold = blob("214,240,248");
  const rand = (a, b) => a + Math.random() * (b - a);

  function puff() {
    if (scene === "title") {
      const spill = Math.random() < 0.4, [x, y] = spill ? place(rand(900, 990) / 1500, 440 / 843) : place(rand(980, 1330) / 1500, rand(390, 425) / 843);
      mist.push({ x, y, vx: rand(-14, 4), vy: spill ? rand(14, 30) : rand(-26, -10), r: rand(60, 130) * unit, life: 0, end: rand(3, 6), a: 0.2 });
    } else if (mouth) {
      mist.push({ x: rand(mouth.x, mouth.x + mouth.w), y: mouth.y + rand(0, 20), vx: rand(-8, 8), vy: rand(-22, -8), r: rand(40, 90), life: 0, end: rand(2.5, 5), a: 0.13 });
    }
  }

  let last = 0, due = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0), t = now / 1000;
    last = now;
    g.clearRect(0, 0, W, H);

    if (!still && scene) {
      g.globalCompositeOperation = "lighter";
      BULBS[scene].forEach(([u, v], i) => {
        const [x, y] = place(u / 1500, v / 843);
        const dip = Math.sin(t * 0.7 + i * 5.3) > 0.985 ? 0.35 : 1; // a tired bulb now and then
        const size = 120 * unit * (1 + 0.06 * Math.sin(t * 2.1 + i));
        g.globalAlpha = (0.3 + 0.07 * Math.sin(t * 3.3 + i * 2)) * dip;
        g.drawImage(warm, x - size, y - size, size * 2, size * 2);
      });
      g.globalCompositeOperation = "source-over";

      due -= dt;
      if (due <= 0) { puff(); due = scene === "title" ? 0.14 : 0.3; }
      mist = mist.filter((p) => (p.life += dt) < p.end);
      for (const p of mist) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        const k = p.life / p.end, r = p.r * (0.7 + k);
        g.globalAlpha = Math.sin(k * Math.PI) * p.a;
        g.drawImage(cold, p.x - r, p.y - r * 0.7, r * 2, r * 1.4);
      }

      if (scene === "title") {
        if (Math.random() < dt * 1.6) { const [u, v] = PUDDLES[Math.floor(Math.random() * PUDDLES.length)]; const [x, y] = place((u + rand(-50, 50)) / 1500, (v + rand(-12, 12)) / 843); rings.push({ x, y, life: 0 }); }
        rings = rings.filter((r) => (r.life += dt) < 1.4);
        g.strokeStyle = "#bfe3ea"; g.lineWidth = 2;
        for (const r of rings) {
          g.globalAlpha = 0.45 * (1 - r.life / 1.4);
          g.beginPath(); g.ellipse(r.x, r.y, 6 + r.life * 44 * unit, 2 + r.life * 12 * unit, 0, 0, 7); g.stroke();
        }
      }
    }

    bits = bits.filter((b) => (b.life += dt) < b.end);
    for (const b of bits) {
      b.vy += b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt;
      g.globalAlpha = Math.min(1, (b.end - b.life) * 2.5);
      g.save(); g.translate(b.x, b.y); g.rotate(b.a);
      if (b.stick) {
        g.fillStyle = "#e3bd84"; g.strokeStyle = "#3b2416"; g.lineWidth = 2.5;
        g.beginPath(); g.roundRect(-6, -34, 12, 68, 6); g.fill(); g.stroke();
        g.fillStyle = b.color; g.beginPath(); g.roundRect(-6, -34, 12, 26, 6); g.fill();
      } else { g.fillStyle = b.color; g.beginPath(); g.ellipse(0, 0, b.r, b.r * 0.8, 0, 0, 7); g.fill(); }
      g.restore();
    }
    g.globalAlpha = 1;
    if (!still || bits.length) requestAnimationFrame(frame); else running = false;
  }
  function run() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  window.FX = {
    still,
    resize(w, h) { W = w; H = h; canvas.width = w; canvas.height = h; },
    scene(name, fn, scale, opening) { if (name !== scene) { mist = []; rings = []; } scene = name; place = fn; unit = scale; mouth = opening; run(); },
    clear() { bits = []; },
    burst(x, y, color, n = 14, power = 260) {
      if (still) return;
      for (let i = 0; i < n; i += 1) { const a = rand(0, 6.3), v = rand(0.3, 1) * power; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.5, r: rand(3, 9), color, life: 0, end: rand(0.5, 1), fall: 900, spin: 0, a: 0 }); }
      run();
    },
    sticks(colors) {
      if (still) return;
      for (let i = 0; i < 46; i += 1) bits.push({ stick: true, x: rand(0, W), y: rand(-600, -40), vx: rand(-40, 40), vy: rand(120, 300), color: colors[i % colors.length], life: 0, end: rand(3, 5), fall: 160, spin: rand(-4, 4), a: rand(0, 6) });
      run();
    },
  };
})();
