/* Meltdown: screens, menus and matches. All rules and search come from engine.js. */
(function () {
  "use strict";
  const G = window.Meltdown, FX = window.FX, Sound = window.Sound;
  const $ = (id) => document.getElementById(id);
  const stage = $("stage");

  /* ---------- opponents ---------- */
  const LEVELS = {
    adik: { name: "Adik", night: "sunset", bars: 10, about: "10 bars. Picks at random, because he only cares about the flavours.",
      start: "I want the corn one!", think: ["Hmm, this one?", "Eeny, meeny..."], took: ["Yum. Your turn!", "I like this one. You go!"],
      ahead: ["Yum. Your turn!", "Hehe. You go!"], behind: ["Your turn!", "Wait, why are you smiling?"], melt: "Ahh! It melted!", won: "I got the last one!", lost: "Not fair. One more!" },
    auntie: { name: "Auntie", night: "rain", bars: 10, about: "10 bars. Looks 2 moves ahead with depth-limited Minimax, then guesses the rest.",
      start: "Quick, quick. I have a stall to run.", think: ["Two steps ahead, always.", "Let me see..."], took: ["Go on, your turn.", "Your move, dear."],
      ahead: ["I can see how this ends.", "Careful now, dear."], behind: ["Eh? Who taught you this?", "Hmm. I didn't see that."], melt: "Four left! Aiyo, 3A again.", won: "Experience, dear.", lost: "Cannot be. Count again!" },
    uncle: { name: "Uncle", night: "midnight", bars: 13, about: "13 bars. Searches to the very end with Alpha-Beta, so he never makes a mistake. Think hard about who should start.",
      start: "Thirteen tonight. Choose carefully, boss.", think: ["Let me count.", "Every ending, I check."], took: ["Your turn, boss.", "Take your time."],
      ahead: ["Your turn, boss. No rush.", "I know this one already."], behind: ["Eh. You've done this before.", "Wah. Good move."], melt: "Four left. There goes 3A.", won: "Forty years at this freezer, boss.", lost: "You beat my freezer. Respect." },
  };
  const ORDER = ["adik", "auntie", "uncle"];
  const FLAVOURS = ["redbean", "durian", "yam", "pandan", "rose", "corn", "redbean", "durian", "yam", "rose", "corn", "redbean", "durian", "yam", "rose"]; // slot 3A is always pandan
  const COLORS = { redbean: "#a9474c", durian: "#f3dc82", yam: "#a58bc0", pandan: "#7fb653", rose: "#ea8a9d", corn: "#f0a33a" };

  // One new message is found on the stick after each win.
  const LUCKY = [
    "α never goes down.", "β never goes up.", "α ≥ β? Stop looking.",
    "MAX takes the biggest, MIN takes the smallest.", "Pruning changes the work, never the answer.", "Try good moves first and you cut more.",
    "Leave them with 5 or 9 and you can win.", "A depth limit gives a guess, not a proof.", "Thirteen is unlucky for whoever starts.",
  ];
  const TALE = [
    "Forty years I've stood at this freezer. Adik only wants corn. Auntie only looks two moves ahead.",
    "You looked all the way to the end, boss. Nobody has done that to me before.",
    "So take the key. The freezer is yours now. Just remember: never trust four.",
  ];

  /* ---------- saved progress ---------- */
  const save = { stars: {}, sticks: [], best: 0, friendBars: 10, music: 5, sfx: 7, unlock: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem("meltdown")) || {}); } catch { /* private mode: play without saving */ }
  function store() { try { localStorage.setItem("meltdown", JSON.stringify(save)); } catch { /* same */ } }
  const mysteryOpen = () => save.unlock || save.stars.uncle > 0;
  const isOpen = (id) => save.unlock || id === "adik" || save.stars[ORDER[ORDER.indexOf(id) - 1]] > 0;

  /* ---------- stage: fills the window and scales like a game canvas ---------- */
  let W = 1600, H = 900, scale = 1, screen = "", labFrom = "title";
  const art = { x: 0, y: 0, w: 0, h: 0 };
  function fit() {
    const vw = innerWidth, vh = innerHeight, tall = vw / vh < 0.95;
    if (tall) { W = 900; H = Math.min(2000, Math.max(1420, Math.round(900 * vh / vw))); }
    else { H = 900; W = Math.min(2200, Math.max(1360, Math.round(900 * vw / vh))); }
    scale = Math.min(vw / W, vh / H);
    stage.classList.toggle("tall", tall);
    stage.classList.toggle("narrow", !tall && W < 1500);
    stage.style.cssText = `width:${W}px;height:${H}px;transform:translate(${(vw - W * scale) / 2}px,${(vh - H * scale) / 2}px) scale(${scale})`;
    FX.resize(W, H);
    paint();
    if (screen === "lab") window.Lab.redraw();
  }

  // Place the painted background and tell the effects where its bulbs are.
  function paint() {
    const isTitle = screen === "title" || screen === "ending", tall = stage.classList.contains("tall"), ratio = 16 / 9;
    if (isTitle && tall) { art.w = 1980; art.h = 1114; art.x = screen === "ending" ? -930 : -1010; art.y = H - art.h; }
    else {
      const zoom = isTitle ? 1.03 : 1.06;
      art.w = Math.max(W, H * ratio) * zoom; art.h = art.w / ratio;
      art.x = (W - art.w) * (isTitle ? 0.8 : 0.5); art.y = H - art.h + (isTitle ? 12 : 0);
    }
    $("backdrop").classList.toggle("sky", isTitle && tall);
    const scene = screen === "ending" ? "bgEnding" : isTitle ? "bgTitle" : "bgStall";
    for (const img of [$("bgTitle"), $("bgEnding"), $("bgStall")]) {
      img.hidden = img.id !== scene;
      img.style.cssText = `left:${art.x}px;top:${art.y}px;width:${art.w}px;height:${art.h}px`;
    }
    stage.style.setProperty("--counter", H - art.y - art.h * 0.762 + "px"); // top edge of the painted counter
    const f = $("freezer"), inMatch = screen === "match";
    const opening = inMatch ? { x: f.offsetLeft + f.offsetWidth * 0.08, y: f.offsetTop + f.offsetHeight * 0.12, w: f.offsetWidth * 0.84 } : null;
    FX.scene(screen === "lab" ? "" : screen === "ending" ? "ending" : isTitle ? "title" : "stall", (u, v) => [art.x + u * art.w, art.y + v * art.h], art.w / 1600, opening);
  }

  const preloaded = new Set();
  function preloadPoses(id) {
    if (preloaded.has(id)) return;
    preloaded.add(id);
    for (const pose of ["think", "happy", "upset"]) new Image().src = `assets/${id}-${pose}.webp`;
  }
  let returnStack = [], titleOrigin = null;
  function syncInert() {
    const visible = [...document.querySelectorAll(".overlay")].filter((o) => !o.hidden);
    const top = visible[visible.length - 1] || null;
    $("main").inert = Boolean(top);
    document.querySelectorAll(".overlay").forEach((o) => { o.inert = o !== top; });
  }
  function go(name) {
    if (screen === "lab" && name !== "lab") window.Lab?.stop();
    if (screen === "title" && name !== "title" && document.activeElement?.closest("#title")) titleOrigin = document.activeElement;
    screen = name;
    returnStack = [];
    document.querySelectorAll(".screen").forEach((s) => { s.hidden = s.id !== name; });
    document.querySelectorAll(".overlay").forEach((o) => { o.hidden = true; });
    stage.dataset.screen = name;
    $("mysteryItem").hidden = !mysteryOpen();
    setNight(name === "select" ? LEVELS[chosen].night : name === "match" && versus() ? LEVELS[rival].night : "");
    FX.clear();
    stage.dataset.overlay = "";
    syncInert();
    paint();
    const restore = name === "title" && titleOrigin && titleOrigin.isConnected && !titleOrigin.hidden ? titleOrigin : null;
    const first = restore || $(name).querySelector(name === "select" ? "#startMatch" : name === "match" ? "[data-take]" : name === "ending" ? "#taleNext" : "button");
    if (first) first.focus({ preventScroll: true });
  }
  function setNight(name) { stage.dataset.night = name; FX.night(name); Sound.rain(name === "rain"); }
  function open(id) {
    returnStack = returnStack.filter((x) => x.id !== id);
    returnStack.push({ id, back: document.activeElement });
    stage.dataset.overlay = id;
    $(id).hidden = false;
    syncInert();
    $(id).querySelector("button, input").focus({ preventScroll: true });
  }
  function close(id) {
    $(id).hidden = true;
    const idx = returnStack.findIndex((x) => x.id === id);
    const entry = idx >= 0 ? returnStack.splice(idx, 1)[0] : null;
    const prev = returnStack[returnStack.length - 1];
    stage.dataset.overlay = prev ? prev.id : "";
    syncInert();
    if (entry?.back && entry.back.isConnected && !entry.back.closest("[hidden]")) entry.back.focus({ preventScroll: true });
  }
  const covered = () => [...document.querySelectorAll(".overlay")].some((o) => !o.hidden);

  /* ---------- choose opponent ---------- */
  let chosen = "adik", first = "you";
  function showSelect() {
    if (!isOpen(chosen)) chosen = "adik";
    $("lineup").replaceChildren(...ORDER.map((id) => {
      const b = document.createElement("button"), won = save.stars[id] || 0, unlocked = isOpen(id);
      b.type = "button";
      b.className = "rival" + (unlocked ? "" : " locked");
      b.dataset.id = id;
      b.innerHTML = `<img alt="" src="assets/${id}-think.webp"><span class="tag">${unlocked ? LEVELS[id].name : "Beat " + LEVELS[ORDER[ORDER.indexOf(id) - 1]].name + " first"}</span>`;
      if (unlocked) b.lastChild.append(starRow(won));
      b.addEventListener("click", () => {
        if (!unlocked) { Sound.play("no"); return; }
        chosen = id; Sound.play("pick"); choose();
      });
      return b;
    }));
    go("select");
    choose();
  }
  function choose() {
    setNight(LEVELS[chosen].night);
    document.querySelectorAll(".rival").forEach((b) => {
      const on = b.dataset.id === chosen;
      b.setAttribute("aria-pressed", String(on));
      b.firstChild.src = `assets/${b.dataset.id}-${on ? "happy" : "think"}.webp`;
    });
    $("chosenName").textContent = LEVELS[chosen].name;
    $("chosenText").textContent = LEVELS[chosen].about;
    $("startToggle").lastElementChild.textContent = LEVELS[chosen].name;
    $("startToggle").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === first)));
  }
  function starRow(n) {
    const s = document.createElement("span");
    s.className = "starrow";
    s.setAttribute("role", "img");
    s.setAttribute("aria-label", `${n} of 3 stars`);
    s.innerHTML = [1, 2, 3].map((i) => `<svg viewBox="0 0 40 40" aria-hidden="true" class="${i <= n ? "on" : ""}"><path d="M20 3l5 11.5 12 1.3-9 8.2 2.6 12L20 30l-10.6 6 2.6-12-9-8.2 12-1.3z"/></svg>`).join("");
    return s;
  }

  /* ---------- match ---------- */
  const takeButtons = [...document.querySelectorAll("[data-take]")];
  let mode, rival, state, human, busy = true, moves, hints, slips, timers = [], pausedAnims = [], lesson = 0, turnCount, paused = false, streak = 0, choosing = false;
  const versus = () => mode === "solo" || mode === "mystery";
  const LESSONS = [
    { take: 1, say: "Welcome to my freezer. Take the last ice cream on the right. Click it, or press 1." },
    { take: 3, say: "Good. You may take up to three. Click slot 5, choose Take 3, or press 3." },
    { take: 3, say: "That left four, and four is unlucky here. The one in 3A always melts. Now take all three." },
  ];

  // Timers and animations that stop while the game is paused
  function later(fn, ms) {
    const t = { fn, left: ms, at: performance.now(), id: 0 };
    t.id = setTimeout(() => { timers = timers.filter((x) => x !== t); fn(); }, ms);
    timers.push(t);
  }
  function freeze() {
    paused = true;
    stage.classList.add("paused");
    FX.pause(true);
    timers.forEach((t) => { clearTimeout(t.id); t.left -= performance.now() - t.at; });
    pausedAnims = $("match").getAnimations ? $("match").getAnimations({ subtree: true }).filter((a) => a.playState === "running") : [];
    pausedAnims.forEach((a) => a.pause());
  }
  function thaw() {
    paused = false;
    stage.classList.remove("paused");
    FX.pause(false);
    pausedAnims.forEach((a) => { if (a.playState === "paused") a.play(); });
    pausedAnims = [];
    const old = timers; timers = []; old.forEach((t) => later(t.fn, Math.max(0, t.left)));
  }
  function clearTimers() {
    timers.forEach((t) => clearTimeout(t.id)); timers = []; paused = false;
    stage.classList.remove("paused");
    FX.pause(false);
    pausedAnims = [];
  }

  const other = (side) => (side === "MAX" ? "MIN" : "MAX");
  const isHuman = (side) => !versus() || side === human;
  const nameOf = (side) => mode === "friend" ? (side === "MAX" ? "Player 1" : "Player 2") : side === human ? "You" : LEVELS[rival].name;
  const canWin = (s, side) => G.alphaBeta(s).score === (side === "MAX" ? 1 : 0);
  const myTurn = () => screen === "match" && !busy && !paused && !covered() && !G.isTerminal(state) && isHuman(state.turn);
  const line = (list) => list[turnCount % list.length];

  function say(text, pose) {
    $("speech").textContent = text;
    if (!pose) return;
    const src = `assets/${rival}-${pose}.webp`;
    if (!$("figure").src.endsWith(src)) {
      $("figure").src = src;
      if (!FX.still) $("figure").animate([{ scale: "1.03 .95" }, { scale: ".985 1.025" }, { scale: "1 1" }], { duration: 320, easing: "ease-out" });
    }
  }

  function startMatch(kind, id, starter) {
    clearTimers();
    preloadPoses(id);
    mode = kind; rival = id;
    human = starter === "you" ? "MAX" : "MIN"; // whoever starts is MAX
    choosing = kind === "mystery" || kind === "friend";
    // Mystery rounds: about half start from a lost size (9 or 13), so "always go first" fails.
    const surprise = Math.random() < 0.5 ? [9, 13][Math.floor(Math.random() * 2)] : [8, 10, 11, 12, 14, 15][Math.floor(Math.random() * 6)];
    state = G.createState(kind === "mystery" ? surprise : kind === "friend" ? save.friendBars : kind === "lesson" ? 8 : LEVELS[id].bars);
    moves = []; hints = 0; slips = 0; lesson = 0; turnCount = 0; lifted = 0; busy = true;
    buildBars(state.bars);
    document.querySelectorAll(".sticks").forEach((s) => s.replaceChildren());
    $("log").replaceChildren();
    $("think").hidden = true;
    $("thought").hidden = true;
    $("hint").hidden = kind === "lesson" || choosing;
    $("choose").hidden = kind !== "mystery";
    $("setup").hidden = kind !== "friend";
    $("takes").hidden = choosing;
    go("match");
    render();
    if (!FX.still) $("figure").animate([{ translate: "0 260px" }, { translate: "0 0" }], { duration: 520, easing: "cubic-bezier(.22,1,.36,1)" });
    if (kind === "friend") {
      say("Two customers. How many ice creams tonight?", "happy");
      resize(0);
      $("setupStart").focus({ preventScroll: true });
      return;
    }
    if (choosing) {
      say(`${state.bars} tonight. Look carefully, then tell me who goes first.`, "think");
      $("choose").firstElementChild.focus({ preventScroll: true });
      return;
    }
    say(kind === "lesson" ? LESSONS[0].say : LEVELS[id].start, "happy");
    later(() => { busy = false; render(); if (!isHuman(state.turn)) rivalTurn(); }, isHuman("MAX") ? 500 : 1500);
  }
  /* Two players choose the freezer size before the round starts. */
  const FEWEST = 5, MOST = 15;
  function resize(change) {
    if (!choosing || mode !== "friend" || paused) return;
    const n = Math.min(MOST, Math.max(FEWEST, state.bars + change));
    if (change && n !== state.bars) {
      state = G.createState(n);
      save.friendBars = n;
      store();
      buildBars(n);
      // only the new ice cream drops in, the others stay put
      slots().forEach((s, i) => { if (change < 0 || i < n - 1) s.querySelector(".bar").style.animation = "none"; });
      Sound.play("pick");
      render();
    }
    $("fewer").setAttribute("aria-disabled", String(n === FEWEST));
    $("more").setAttribute("aria-disabled", String(n === MOST));
  }
  function startFriends() {
    if (!choosing || mode !== "friend" || paused || covered()) return;
    choosing = false;
    busy = false;
    $("setup").hidden = true;
    $("takes").hidden = false;
    Sound.play("pick");
    render();
    say(`${state.bars} it is. Player 1 goes first.`, "happy");
    takeButtons[0].focus({ preventScroll: true });
  }
  function chooseFirst(who) {
    if (!choosing || mode !== "mystery" || paused || covered()) return;
    choosing = false;
    human = who === "you" ? "MAX" : "MIN";
    $("choose").hidden = true;
    $("takes").hidden = false;
    Sound.play("pick");
    busy = false;
    render();
    say(who === "you" ? "You first. Go on." : "Me first? Hmm. Interesting.", who === "you" ? "happy" : "think");
    takeButtons[0].focus({ preventScroll: true });
    if (!isHuman(state.turn)) { busy = true; render(); later(rivalTurn, 900); }
  }
  const again = () => {
    if (mode === "mystery" && state && !G.isTerminal(state) && moves.length > 0) streak = 0;
    startMatch(mode, rival, human === "MAX" ? "you" : "them");
  };

  function buildBars(n) {
    $("bars").style.setProperty("--n", n);
    $("bars").replaceChildren(...Array.from({ length: n }, (_, i) => {
      const slot = document.createElement("div");
      slot.className = "slot" + (i === 3 ? " unlucky" : "");
      slot.innerHTML = `<div class="bar"><img alt="" draggable="false" src="assets/bar-${FLAVOURS[i]}.webp"></div>${i === 3 ? '<div class="melt"></div>' : ""}<b>${i === 3 ? "3A" : i + 1}</b>`;
      slot.style.setProperty("--i", i);
      slot.addEventListener("pointerenter", () => { if (myTurn()) lift(state.bars - i); });
      slot.addEventListener("click", () => {
        const take = state.bars - i;
        if (take < 1) return;
        tryTake(take);
      });
      return slot;
    }));
  }
  const slots = () => [...$("bars").children];

  let lifted = 0;
  function lift(take) {
    const n = take >= 1 && take <= 3 && take <= state.bars ? take : 0;
    if (n && n !== lifted) Sound.play("move");
    lifted = n;
    slots().forEach((s, i) => s.classList.toggle("up", n > 0 && i < state.bars && i >= state.bars - n));
  }

  function render() {
    const over = G.isTerminal(state);
    $("count").textContent = state.bars;
    const left = versus() ? human : "MAX"; // you are always on the left
    for (const [box, side] of [[$("sideLeft"), left], [$("sideRight"), other(left)]]) {
      box.dataset.side = side;
      box.hidden = mode === "lesson" && side === "MIN";
      box.classList.toggle("now", !over && !choosing && state.turn === side && mode !== "lesson");
      box.children[0].textContent = nameOf(side);
      box.children[1].textContent = choosing ? "" : side + (side === "MAX" ? ", started" : "");
    }
    const ready = myTurn();
    takeButtons.forEach((b) => {
      const take = Number(b.dataset.take);
      b.classList.remove("hinted");
      b.setAttribute("aria-disabled", String(!ready || !G.isLegal(state, take) || (mode === "lesson" && take !== LESSONS[lesson].take)));
    });
    slots().forEach((s, i) => s.classList.toggle("off", i >= state.bars));
  }

  // The ice cream flies to whoever took it and leaves its stick there.
  function fly(slot, side, order, flavour) {
    const pile = document.querySelector(`.side[data-side="${side}"] .sticks`), bar = slot.querySelector(".bar");
    const a = bar.getBoundingClientRect(), b = pile.getBoundingClientRect();
    const dx = (b.left + b.width / 2 - a.left - a.width / 2) / scale, dy = (b.top - a.top) / scale;
    const land = () => {
      const stick = document.createElement("i");
      stick.style.setProperty("--c", COLORS[flavour]);
      stick.style.rotate = ((pile.children.length * 7) % 13) - 6 + "deg";
      pile.append(stick);
    };
    slot.classList.add("gone");
    if (FX.still) return land();
    FX.burst((a.left + a.width / 2 - stage.getBoundingClientRect().left) / scale, (a.top + a.height / 2 - stage.getBoundingClientRect().top) / scale, "#e8f7fb", 9, 200);
    const flight = bar.animate([
      { transform: "translate(0,-34px)", opacity: 1 },
      { transform: `translate(${dx * 0.25}px, ${Math.min(-190, dy * 0.4 - 120)}px) rotate(${dx < 0 ? -14 : 14}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${dx < 0 ? -40 : 40}deg) scale(.35)`, opacity: 0.6 },
    ], { duration: 620, delay: order * 90, easing: "cubic-bezier(.4,0,.5,1)", fill: "backwards" });
    flight.onfinish = land;
  }

  function play(take) {
    const before = state, side = state.turn;
    state = G.applyMove(before, take);
    const melted = before.bars - take === G.UNSTABLE;
    if (isHuman(side) && canWin(before, side) && !canWin(state, side)) slips += 1;
    busy = true;
    turnCount += 1;
    moves.push({ before, take, side });
    lift(0);
    for (let i = 0; i < take; i += 1) {
      const at = before.bars - 1 - i;
      fly(slots()[at], side, i, FLAVOURS[at]);
      later(() => Sound.play("take"), i * 90);
    }
    const item = document.createElement("li");
    item.textContent = `${nameOf(side)}: ${take}${melted ? ", 3A melts" : ""}, ${state.bars} left`;
    $("log").append(item);
    render();
    if (melted) later(() => meltDown(), 700);
    later(() => { busy = false; nextTurn(melted, side); }, melted ? 2700 : 950);
  }

  function meltDown() {
    const slot = slots()[3];
    slot.classList.add("melting");
    say(versus() ? LEVELS[rival].melt : LEVELS.uncle.melt, "upset");
    Sound.play("melt");
    const box = slot.getBoundingClientRect(), root = stage.getBoundingClientRect();
    const x = (box.left + box.width / 2 - root.left) / scale, y = (box.bottom - root.top) / scale - 90;
    [300, 750, 1200].forEach((ms) => later(() => FX.burst(x, y, COLORS.pandan, 8, 170), ms));
    if (!FX.still) $("shake").animate([0, -7, 6, -4, 3, 0].map((n) => ({ transform: `translate(${n}px, ${-n / 2}px)` })), { duration: 380 });
  }

  function nextTurn(melted, side) {
    render();
    if (G.isTerminal(state)) return finish();
    if (mode === "lesson") { lesson += 1; render(); return say(LESSONS[lesson].say, lesson === 2 ? "think" : "happy"); }
    if (mode === "friend") return say(`${nameOf(state.turn)}, your turn.`, "happy");
    if (!isHuman(state.turn)) return rivalTurn();
    if (side === human) return;
    const L = LEVELS[rival];
    if (rival === "adik") say(line(L.took), "happy");
    else if (canWin(state, human)) say(line(L.behind), "upset");
    else say(line(L.ahead), "happy");
  }

  /* Adik guesses, Auntie looks 2 moves ahead, Uncle searches to the end. */
  function decide() {
    if (rival === "adik") {
      const legal = G.legalMoves(state);
      return { move: legal[Math.floor(Math.random() * legal.length)] };
    }
    return rival === "auntie" ? G.depthLimited(state, 2) : G.alphaBeta(state);
  }

  /* The thought bubble shows the first two moves of the search that is really running. */
  function showThought(choice) {
    const box = $("thought");
    if (!choice.tree) {
      const pick3 = [...Object.keys(COLORS)].sort(() => Math.random() - 0.5).slice(0, 3);
      box.innerHTML = pick3.map((f, i) => `<img alt="" src="assets/bar-${f}.webp" style="animation-delay:${i * 160}ms">`).join("");
      box.className = "thought craving";
      box.hidden = false;
      return 1000;
    }
    const kids = choice.tree.children, room = kids.map((c) => Math.max(1, c.children.length + c.pruned.length));
    const total = room.reduce((a, b) => a + b, 0), gap = 340 / total;
    let col = 0, order = 0, back = "", front = "", cuts = [];
    const dot = (x, y, side, big, text, cls, delay) => (side === "MAX"
      ? `<rect class="${side} ${cls}" x="${x - big}" y="${y - big}" width="${big * 2}" height="${big * 2}" rx="3" style="animation-delay:${delay}ms"/>`
      : `<circle class="${side} ${cls}" cx="${x}" cy="${y}" r="${big}" style="animation-delay:${delay}ms"/>`) +
      (text === "" ? "" : `<text x="${x}" y="${y + 6}" style="animation-delay:${delay + 200}ms">${text}</text>`);
    kids.forEach((c, i) => {
      const x = 20 + (col + room[i] / 2) * gap, at = 150 + 110 * order;
      order += 1;
      back += `<path class="${c.take === choice.move ? "goes" : ""}" pathLength="1" d="M190 34L${x} 100" style="animation-delay:${at}ms"/>`;
      front += dot(x, 100, c.turn, 17, c.value, "", at);
      [...c.children.map((k) => k.turn), ...c.pruned.map(() => null)].forEach((turn, j) => {
        const kx = 20 + (col + j + 0.5) * gap, when = 150 + 110 * order;
        order += 1;
        if (turn === null) {
          cuts.push(when);
          back += `<g class="snap" style="animation-delay:${when + 250}ms"><path class="cut" pathLength="1" d="M${x} 116L${kx} 172" style="animation-delay:${when}ms"/>${dot(kx, 176, c.turn === "MAX" ? "MIN" : "MAX", 9, "", "cut", when)}</g>`;
        } else {
          back += `<path pathLength="1" d="M${x} 100L${kx} 172" style="animation-delay:${when}ms"/>`;
          front += dot(kx, 176, turn, 9, "", "", when);
        }
      });
      col += room[i];
    });
    box.className = "thought";
    const length = 150 + 110 * order;
    box.style.setProperty("--done", length + 200 + "ms");
    box.innerHTML = `<svg viewBox="0 0 380 200">${back}${dot(190, 28, choice.tree.turn, 18, "", "", 0)}${front}</svg>`;
    box.hidden = false;
    cuts.forEach((ms) => later(() => Sound.play("snap"), ms + 250));
    return length + 700;
  }

  function rivalTurn() {
    busy = true;
    render();
    const from = state, choice = decide();
    $("think").hidden = true;
    later(() => {
      say(line(LEVELS[rival].think), "think");
      const ms = showThought(choice);
      later(() => { slots().forEach((s, i) => s.classList.toggle("up", i < state.bars && i >= state.bars - choice.move)); Sound.play("move"); }, ms);
      later(() => {
        $("thought").hidden = true;
        play(choice.move);
        if (!choice.visited) return;
        $("think").hidden = false;
        $("think").firstElementChild.textContent = rival === "auntie"
          ? `Auntie checked ${choice.visited} positions, 2 moves deep.`
          : `Uncle checked ${choice.visited} positions. Plain Minimax needs ${G.minimax(from).visited}.`;
        $("inspect").hidden = from.bars > 6 || from.bars < 2;
        $("inspect").onclick = () => { if (!busy) showLab("match", from, rival === "auntie" ? "dl" : "ab"); };
      }, ms + 600);
    }, 250);
  }

  function tryTake(take) {
    if (covered() || screen !== "match" || paused) return;
    if (G.isTerminal(state)) return;
    if (choosing) return refuse(mode === "friend" ? "Choose how many, then press Start." : "Tell me who goes first, boss.");
    if (!myTurn()) return refuse("Wait, not your turn yet.");
    if (take > 3) return refuse(`That's ${take}. Three at most.`);
    if (!G.isLegal(state, take)) return refuse(`Only ${state.bars} left. You can't take ${take}.`);
    if (mode === "lesson" && take !== LESSONS[lesson].take) return refuse(`Take ${LESSONS[lesson].take} this time, boss.`);
    play(take);
  }
  function refuse(text) {
    say(text); Sound.play("no");
    if (!FX.still) $("speech").animate([0, -8, 8, -5, 0].map((x) => ({ translate: x + "px 0" })), { duration: 260 });
  }

  function hint() {
    if (!myTurn() || mode === "lesson" || mode === "mystery" || mode === "friend") return;
    hints += 1;
    const best = G.alphaBeta(state).move;
    lift(best);
    takeButtons.forEach((b) => b.classList.toggle("hinted", Number(b.dataset.take) === best));
    const cap = hints === 1 && mode === "solo" ? " Using a hint caps this round at 1 star." : "";
    say((canWin(state, state.turn) ? `Take ${best}. You can win from here.` : `Take ${best} and hope. Perfect play beats you from here.`) + cap);
  }

  /* ---------- result ---------- */
  function finish() {
    const side = G.winner(state), solo = versus(), mystery = mode === "mystery", won = !solo || side === human;
    busy = true;
    if (mode === "lesson") {
      say("Last one is yours, so you win. In a real round we take turns.", "happy");
      Sound.play("win"); FX.sticks(Object.values(COLORS));
      later(() => showResult("You win", "That's the whole game: take 1, 2 or 3, watch out for four, and grab the last one.", 0, "Choose opponent", showSelect), 2600);
      return;
    }
    say(solo ? (won ? LEVELS[rival].lost : LEVELS[rival].won) : "Good round. Another one?", solo && won ? "upset" : "happy");
    Sound.play(won ? "win" : "lose");
    if (won) FX.sticks(Object.values(COLORS));
    const earned = mode === "solo" && won ? 1 + (hints === 0 ? 1 : 0) + (hints === 0 && slips === 0 ? 1 : 0) : 0;
    const wasOpen = ORDER.filter(isOpen).length;
    if (earned > (save.stars[rival] || 0)) { save.stars[rival] = earned; store(); }
    const next = mode === "solo" && won ? ORDER[ORDER.indexOf(rival) + 1] : null;
    let text = review(other(side));
    if (mode === "solo" && won && earned < 3) text += hints ? " Win without hints for more stars." : " Win without a single slip for the third star.";
    if (solo && ORDER.filter(isOpen).length > wasOpen) text = `${LEVELS[next].name} wants to play you now. ` + text;
    if (mode === "solo" && won && rival === "uncle") text = "You beat the whole stall. " + text;
    if (mystery) {
      streak = won ? streak + 1 : 0;
      save.best = Math.max(save.best, streak);
      text += ` Streak: ${streak}. Best: ${save.best}.`;
    }
    const found = solo && won ? LUCKY.map((_, i) => i).filter((i) => !save.sticks.includes(i)) : [];
    const lucky = found.length ? found[Math.floor(Math.random() * found.length)] : -1;
    if (lucky >= 0) save.sticks.push(lucky);
    store();
    const title = solo ? (won ? "You win" : `${LEVELS[rival].name} wins`) : `${nameOf(side)} wins`;
    let label, onNext;
    if (mystery) [label, onNext] = ["Next freezer", again];
    else if (!solo) [label, onNext] = ["Play again", again];
    else if (!won) [label, onNext] = ["Try again", again];
    else if (next) [label, onNext] = [`Play ${LEVELS[next].name}`, () => { chosen = next; showSelect(); }];
    else [label, onNext] = ["Take the key", showEnding];
    later(() => showResult(title, text, solo && won ? earned : 0, label, onNext, lucky), 1500);
  }

  // Find the last move where the loser still had a win.
  function review(loser) {
    const who = nameOf(loser) === "You" ? "you" : nameOf(loser);
    let slip = -1;
    moves.forEach((m, i) => { if (m.side === loser && canWin(m.before, loser) && !canWin(G.applyMove(m.before, m.take), loser)) slip = i; });
    if (slip >= 0) {
      const m = moves[slip];
      $("log").children[slip].classList.add("slip");
      return `Turning point: with ${m.before.bars} left, ${who} took ${m.take}. Taking ${G.alphaBeta(m.before).move} would have won.`;
    }
    const n = moves[0].before.bars, starts = canWin(G.createState(n), "MAX");
    return `No mistakes by ${who}. With ${n} bars, whoever goes ${starts ? "first" : "second"} can always win.`;
  }

  function showResult(title, text, earned, nextLabel, onNext, lucky = -1) {
    $("lucky").hidden = lucky < 0;
    $("lucky").textContent = lucky < 0 ? "" : LUCKY[lucky];
    $("resultTitle").textContent = title;
    $("resultText").textContent = text;
    $("stars").replaceChildren(...(earned ? [starRow(earned)] : []));
    $("stars").hidden = !earned;
    $("log").hidden = mode === "lesson";
    $("resultNext").textContent = nextLabel;
    $("resultNext").onclick = onNext;
    $("resultRetry").hidden = / again$|^Next freezer/.test(nextLabel);
    open("result");
    for (let i = 0; i < earned; i += 1) later(() => Sound.play("star"), 500 + i * 220);
  }

  /* ---------- lucky sticks and ending ---------- */
  function showSticks() {
    $("stickCount").textContent = `${save.sticks.length} of ${LUCKY.length} found. Win a round to read a new one.`;
    $("stickList").replaceChildren(...LUCKY.map((text, i) => {
      const li = document.createElement("li"), has = save.sticks.includes(i);
      li.className = has ? "" : "blank";
      li.textContent = has ? text : "Not found yet";
      return li;
    }));
    go("sticks");
  }

  let page = 0;
  function showEnding() { clearTimers(); page = 0; go("ending"); tell(); Sound.play("win"); }
  function tell() {
    const last = page >= TALE.length;
    $("taleText").textContent = last ? "Meltdown was made by" : TALE[page];
    $("credits").hidden = !last;
    $("taleLeave").hidden = !last;
    $("taleNext").textContent = last ? "Open the Mystery Freezer" : page === TALE.length - 1 ? "Take the key" : "Next";
  }
  $("taleNext").addEventListener("click", () => {
    Sound.play("pick");
    if (page >= TALE.length) return startMatch("mystery", "uncle", "you");
    page += 1;
    tell();
  });

  /* ---------- search lab ---------- */
  function showLab(from, position, method) {
    labFrom = from;
    if (from === "match") freeze();
    go("lab");
    window.Lab.open(position, method);
  }
  function leaveLab() {
    window.Lab.stop();
    if (labFrom !== "match") return go(labFrom);
    go("match"); thaw(); render();
  }

  /* ---------- controls ---------- */
  const actions = { title: () => { clearTimers(); go("title"); }, play: showSelect, mystery: () => { streak = 0; startMatch("mystery", "uncle", "you"); }, sticks: showSticks, tutorial: () => startMatch("lesson", "uncle", "you"),
    friend: () => startMatch("friend", "uncle", "you"), lab: () => showLab("title"), settings: () => open("settings") };
  document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => { Sound.play("pick"); actions[b.dataset.go](); }));
  document.querySelectorAll(".menu button").forEach((b) => b.addEventListener("pointerenter", () => Sound.play("move")));

  takeButtons.forEach((b) => {
    const take = Number(b.dataset.take);
    b.addEventListener("click", () => tryTake(take));
    b.addEventListener("pointerenter", () => { if (myTurn()) lift(take); });
    b.addEventListener("focus", () => { if (myTurn() && b.matches(":focus-visible")) lift(take); });
    for (const e of ["pointerleave", "blur"]) b.addEventListener(e, () => { if (myTurn()) lift(0); });
  });
  $("bars").addEventListener("pointerleave", () => { if (myTurn()) lift(0); });
  $("startToggle").addEventListener("click", (e) => { if (e.target.dataset.v) { first = e.target.dataset.v; Sound.play("pick"); choose(); } });
  $("choose").addEventListener("click", (e) => { if (e.target.dataset.first) chooseFirst(e.target.dataset.first); });
  $("fewer").addEventListener("click", () => resize(-1));
  $("more").addEventListener("click", () => resize(1));
  $("setupStart").addEventListener("click", startFriends);
  $("startMatch").addEventListener("click", () => { Sound.play("pick"); startMatch("solo", chosen, first); });
  $("hint").addEventListener("click", hint);

  function pause() { if (screen === "match" && !covered()) { freeze(); render(); open("pause"); } }
  function resume() { close("pause"); thaw(); render(); }
  function leave() { clearTimers(); mode === "solo" ? showSelect() : go("title"); }
  $("pauseBtn").addEventListener("click", pause);
  $("resume").addEventListener("click", resume);
  $("restart").addEventListener("click", again);
  $("leave").addEventListener("click", leave);
  $("pauseSettings").addEventListener("click", () => open("settings"));
  $("pause").addEventListener("click", (e) => { if (e.target === $("pause")) resume(); });
  $("settings").addEventListener("click", (e) => { if (e.target === $("settings")) closeSettings(); });
  $("resultRetry").addEventListener("click", again);
  $("resultLeave").addEventListener("click", leave);
  $("labBack").addEventListener("click", leaveLab);

  $("music").value = save.music; $("sfx").value = save.sfx; $("unlock").checked = save.unlock;
  Sound.set("music", save.music); Sound.set("sfx", save.sfx);
  for (const kind of ["music", "sfx"]) $(kind).addEventListener("input", (e) => { save[kind] = Number(e.target.value); Sound.set(kind, save[kind]); store(); if (kind === "sfx") Sound.play("pick"); });
  $("unlock").addEventListener("change", (e) => { save.unlock = e.target.checked; store(); $("mysteryItem").hidden = !mysteryOpen(); if (save.unlock) ORDER.forEach(preloadPoses); if (screen === "select") showSelect(); });
  let resetArm = null;
  $("reset").addEventListener("click", () => {
    if (!resetArm) {
      $("reset").textContent = "Tap again to clear";
      $("resetStatus").textContent = "Tap Clear my progress again to confirm.";
      resetArm = setTimeout(() => { resetArm = null; $("reset").textContent = "Clear my progress"; }, 4000);
      return;
    }
    clearTimeout(resetArm); resetArm = null;
    save.stars = {}; save.sticks = []; save.best = 0; save.friendBars = 10; save.unlock = false; streak = 0;
    $("unlock").checked = false;
    store();
    $("mysteryItem").hidden = !mysteryOpen();
    if (screen === "select") showSelect();
    $("reset").textContent = "Cleared";
    $("resetStatus").textContent = "Progress cleared.";
    setTimeout(() => { $("reset").textContent = "Clear my progress"; }, 1500);
  });
  $("fullscreen").addEventListener("click", () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); });
  function closeSettings() {
    if (resetArm) { clearTimeout(resetArm); resetArm = null; $("reset").textContent = "Clear my progress"; }
    close("settings");
  }
  $("settingsClose").addEventListener("click", closeSettings);

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      if (!$("settings").hidden) closeSettings();
      else if (!$("pause").hidden) resume();
      else if (!$("result").hidden) leave();
      else if (screen === "match") pause();
      else if (screen === "lab") leaveLab();
      else if (screen === "select" || screen === "sticks" || screen === "ending") go("title");
      return;
    }
    const isRange = e.target.tagName === "INPUT" && e.target.type === "range";
    if (e.key.startsWith("Arrow") && !e.target.closest("#tree")) {
      if (isRange && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
      const top = [...document.querySelectorAll(".overlay")].filter((o) => !o.hidden).pop() || $(screen);
      const all = [...top.querySelectorAll("button, input")].filter((b) => b.offsetParent && !b.disabled);
      const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
      all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
      e.preventDefault();
      return Sound.play("move");
    }
    if (e.target.tagName === "INPUT") return;
    if (screen !== "match" || covered() || e.repeat) return;
    const key = e.key.toLowerCase();
    if (/^[0-9]$/.test(key)) { if (key >= "1" && key <= "3") tryTake(Number(key)); else refuse("Take 1, 2 or 3 only."); }
    else if (key === "h") hint();
    else if (key === "r") again();
  });

  // Preload poses only for unlocked opponents so first load stays light.
  ORDER.filter(isOpen).forEach(preloadPoses);
  addEventListener("resize", fit);
  screen = "title";
  fit();
  go("title");
})();
