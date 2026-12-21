/* Meltdown: screens, menus and matches. All rules and search come from engine.js. */
(function () {
  "use strict";
  const G = window.Meltdown, FX = window.FX, Sound = window.Sound;
  const $ = (id) => document.getElementById(id);
  const stage = $("stage");

  /* ---------- opponents ---------- */
  const LEVELS = {
    adik: { name: "Adik", bars: 10, about: "10 bars. Picks at random, because he only cares about the flavours.",
      start: "I want the corn one!", think: ["Hmm, this one?", "Eeny, meeny..."], took: ["Yum. Your turn!", "I like this one. You go!"],
      ahead: ["Yum. Your turn!", "Hehe. You go!"], behind: ["Your turn!", "Wait, why are you smiling?"], melt: "Ahh! It melted!", won: "I got the last one!", lost: "Not fair. One more!" },
    auntie: { name: "Auntie", bars: 10, about: "10 bars. Looks 2 moves ahead with depth-limited Minimax, then guesses the rest.",
      start: "Quick, quick. I have a stall to run.", think: ["Two steps ahead, always.", "Let me see..."], took: ["Go on, your turn.", "Your move, dear."],
      ahead: ["I can see how this ends.", "Careful now, dear."], behind: ["Eh? Who taught you this?", "Hmm. I didn't see that."], melt: "Four left! Aiyo, 3A again.", won: "Experience, dear.", lost: "Cannot be. Count again!" },
    uncle: { name: "Uncle", bars: 13, about: "13 bars. Searches to the very end with Alpha-Beta, so he never makes a mistake. Think hard about who should start.",
      start: "Thirteen tonight. Choose carefully, boss.", think: ["Let me count.", "Every ending, I check."], took: ["Your turn, boss.", "Take your time."],
      ahead: ["Your turn, boss. No rush.", "I know this one already."], behind: ["Eh. You've done this before.", "Wah. Good move."], melt: "Four left. There goes 3A.", won: "Forty years at this freezer, boss.", lost: "You beat my freezer. Respect." },
  };
  const ORDER = ["adik", "auntie", "uncle"];
  const FLAVOURS = ["redbean", "durian", "yam", "pandan", "rose", "corn", "redbean", "durian", "yam", "rose", "corn", "redbean", "durian"]; // slot 3A is always pandan
  const COLORS = { redbean: "#a9474c", durian: "#f3dc82", yam: "#a58bc0", pandan: "#7fb653", rose: "#ea8a9d", corn: "#f0a33a" };

  /* ---------- saved progress ---------- */
  const save = { stars: {}, music: 5, sfx: 7, unlock: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem("meltdown")) || {}); } catch { /* private mode: play without saving */ }
  function store() { try { localStorage.setItem("meltdown", JSON.stringify(save)); } catch { /* same */ } }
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
    stage.style.cssText = `width:${W}px;height:${H}px;transform:translate(${(vw - W * scale) / 2}px,${(vh - H * scale) / 2}px) scale(${scale})`;
    FX.resize(W, H);
    paint();
    if (screen === "lab") window.Lab.redraw();
  }

  // Place the painted background and tell the effects where its bulbs are.
  function paint() {
    const isTitle = screen === "title", tall = stage.classList.contains("tall"), ratio = 16 / 9;
    if (isTitle && tall) { art.w = 1980; art.h = 1114; art.x = -1010; art.y = H - art.h; }
    else {
      const zoom = isTitle ? 1.03 : 1.06;
      art.w = Math.max(W, H * ratio) * zoom; art.h = art.w / ratio;
      art.x = (W - art.w) * (isTitle ? 0.8 : 0.5); art.y = H - art.h + (isTitle ? 12 : 0);
    }
    $("backdrop").classList.toggle("sky", isTitle && tall);
    for (const img of [$("bgTitle"), $("bgStall")]) {
      img.hidden = (img.id === "bgTitle") !== isTitle;
      img.style.cssText = `left:${art.x}px;top:${art.y}px;width:${art.w}px;height:${art.h}px`;
    }
    stage.style.setProperty("--counter", H - art.y - art.h * 0.762 + "px"); // top edge of the painted counter
    const f = $("freezer"), inMatch = screen === "match";
    const opening = inMatch ? { x: f.offsetLeft + f.offsetWidth * 0.08, y: f.offsetTop + f.offsetHeight * 0.12, w: f.offsetWidth * 0.84 } : null;
    FX.scene(screen === "lab" ? "" : isTitle ? "title" : "stall", (u, v) => [art.x + u * art.w, art.y + v * art.h], art.w / 1600, opening);
  }

  function go(name) {
    screen = name;
    document.querySelectorAll(".screen").forEach((s) => { s.hidden = s.id !== name; });
    document.querySelectorAll(".overlay").forEach((o) => { o.hidden = true; });
    stage.dataset.screen = name;
    FX.clear();
    paint();
    const first = $(name).querySelector(name === "select" ? "#startMatch" : name === "match" ? "[data-take]" : "button");
    if (first) first.focus({ preventScroll: true });
  }
  let returnTo = null;
  function open(id) { returnTo = document.activeElement; $(id).hidden = false; $(id).querySelector("button, input").focus({ preventScroll: true }); }
  function close(id) { $(id).hidden = true; if (returnTo && returnTo.isConnected) returnTo.focus({ preventScroll: true }); }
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
    s.innerHTML = [1, 2, 3].map((i) => `<svg viewBox="0 0 40 40" class="${i <= n ? "on" : ""}"><path d="M20 3l5 11.5 12 1.3-9 8.2 2.6 12L20 30l-10.6 6 2.6-12-9-8.2 12-1.3z"/></svg>`).join("");
    return s;
  }

  /* ---------- match ---------- */
  const takeButtons = [...document.querySelectorAll("[data-take]")];
  let mode, rival, state, human, busy = true, moves, hints, slips, timers = [], lesson = 0, turnCount, paused = false;
  const LESSONS = [
    { take: 1, say: "Welcome to my freezer. Take the last ice cream on the right. Click it, or press 1." },
    { take: 3, say: "Good. You may take up to three. Click slot 5 to take it and everything to its right." },
    { take: 3, say: "That left four, and four is unlucky here. The one in 3A always melts. Now take all three." },
  ];

  // Timers that stop while the game is paused
  function later(fn, ms) {
    const t = { fn, left: ms, at: performance.now(), id: 0 };
    t.id = setTimeout(() => { timers = timers.filter((x) => x !== t); fn(); }, ms);
    timers.push(t);
  }
  function freeze() { paused = true; timers.forEach((t) => { clearTimeout(t.id); t.left -= performance.now() - t.at; }); }
  function thaw() { paused = false; const old = timers; timers = []; old.forEach((t) => later(t.fn, Math.max(0, t.left))); }
  function clearTimers() { timers.forEach((t) => clearTimeout(t.id)); timers = []; paused = false; }

  const other = (side) => (side === "MAX" ? "MIN" : "MAX");
  const isHuman = (side) => mode !== "solo" || side === human;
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
    mode = kind; rival = id;
    human = starter === "you" ? "MAX" : "MIN"; // whoever starts is MAX
    state = G.createState(kind === "lesson" ? 8 : kind === "friend" ? G.START_BARS : LEVELS[id].bars);
    moves = []; hints = 0; slips = 0; lesson = 0; turnCount = 0; busy = true;
    buildBars(state.bars);
    document.querySelectorAll(".sticks").forEach((s) => s.replaceChildren());
    $("log").replaceChildren();
    $("think").hidden = true;
    $("hint").hidden = kind === "lesson";
    go("match");
    render();
    if (!FX.still) $("figure").animate([{ translate: "0 260px" }, { translate: "0 0" }], { duration: 520, easing: "cubic-bezier(.22,1,.36,1)" });
    say(kind === "lesson" ? LESSONS[0].say : kind === "friend" ? "Two customers! Player 1 goes first." : LEVELS[id].start, "happy");
    later(() => { busy = false; render(); if (!isHuman(state.turn)) rivalTurn(); }, isHuman("MAX") ? 500 : 1500);
  }
  const again = () => startMatch(mode, rival, human === "MAX" ? "you" : "them");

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
        if (take > 3) return refuse(`That's ${take}. Three at most.`);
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
    const left = mode === "solo" ? human : "MAX"; // you are always on the left
    for (const [box, side] of [[$("sideLeft"), left], [$("sideRight"), other(left)]]) {
      box.dataset.side = side;
      box.hidden = mode === "lesson" && side === "MIN";
      box.classList.toggle("now", !over && state.turn === side && mode !== "lesson");
      box.children[0].textContent = nameOf(side);
      box.children[1].textContent = side + (side === "MAX" ? ", started" : "");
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
    say(mode === "solo" ? LEVELS[rival].melt : LEVELS.uncle.melt, "upset");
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

  function rivalTurn() {
    busy = true;
    render();
    const from = state, choice = decide();
    later(() => say(line(LEVELS[rival].think), "think"), 250);
    later(() => { slots().forEach((s, i) => s.classList.toggle("up", i < state.bars && i >= state.bars - choice.move)); Sound.play("move"); }, 1250);
    later(() => {
      play(choice.move);
      if (!choice.visited) return;
      $("think").hidden = false;
      $("think").firstElementChild.textContent = rival === "auntie"
        ? `Auntie checked ${choice.visited} positions, 2 moves deep.`
        : `Uncle checked ${choice.visited} positions. Plain Minimax needs ${G.minimax(from).visited}.`;
      $("inspect").hidden = from.bars > 6 || from.bars < 2;
      $("inspect").onclick = () => { if (!busy) showLab("match", from, rival === "auntie" ? "dl" : "ab"); };
    }, 1850);
  }

  function tryTake(take) {
    if (covered() || screen !== "match" || paused) return;
    if (G.isTerminal(state)) return;
    if (!myTurn()) return refuse("Wait, not your turn yet.");
    if (!G.isLegal(state, take)) return refuse(`Only ${state.bars} left. You can't take ${take}.`);
    if (mode === "lesson" && take !== LESSONS[lesson].take) return refuse(`Take ${LESSONS[lesson].take} this time, boss.`);
    play(take);
  }
  function refuse(text) {
    say(text); Sound.play("no");
    if (!FX.still) $("speech").animate([0, -8, 8, -5, 0].map((x) => ({ translate: x + "px 0" })), { duration: 260 });
  }

  function hint() {
    if (!myTurn() || mode === "lesson") return;
    hints += 1;
    const best = G.alphaBeta(state).move;
    lift(best);
    takeButtons.forEach((b) => b.classList.toggle("hinted", Number(b.dataset.take) === best));
    say(canWin(state, state.turn) ? `Take ${best}. You can win from here.` : `Take ${best} and hope. Perfect play beats you from here.`);
  }

  /* ---------- result ---------- */
  function finish() {
    const side = G.winner(state), solo = mode === "solo", won = !solo || side === human;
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
    const earned = solo && won ? 1 + (hints === 0 ? 1 : 0) + (hints === 0 && slips === 0 ? 1 : 0) : 0;
    const wasOpen = ORDER.filter(isOpen).length;
    if (earned > (save.stars[rival] || 0)) { save.stars[rival] = earned; store(); }
    const next = solo && won ? ORDER[ORDER.indexOf(rival) + 1] : null;
    let text = review(other(side));
    if (solo && won && earned < 3) text += hints ? " Win without hints for more stars." : " Win without a single slip for the third star.";
    if (solo && ORDER.filter(isOpen).length > wasOpen) text = `${LEVELS[next].name} wants to play you now. ` + text;
    if (solo && won && rival === "uncle") text = "You beat the whole stall. " + text;
    const title = solo ? (won ? "You win" : `${LEVELS[rival].name} wins`) : `${nameOf(side)} wins`;
    later(() => showResult(title, text, solo && won ? earned : 0, !solo ? "Play again" : !won ? "Try again" : next ? `Play ${LEVELS[next].name}` : "Choose opponent",
      () => { if (!solo || !won) return again(); if (next) chosen = next; showSelect(); }), 1500);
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

  function showResult(title, text, earned, nextLabel, onNext) {
    $("resultTitle").textContent = title;
    $("resultText").textContent = text;
    $("stars").replaceChildren(...(earned ? [starRow(earned)] : []));
    $("stars").hidden = !earned;
    if (earned) $("stars").setAttribute("aria-label", `${earned} of 3 stars`);
    $("log").hidden = mode === "lesson";
    $("resultNext").textContent = nextLabel;
    $("resultNext").onclick = onNext;
    $("resultRetry").hidden = / again$/.test(nextLabel);
    open("result");
    for (let i = 0; i < earned; i += 1) setTimeout(() => Sound.play("star"), 500 + i * 220);
  }

  /* ---------- search lab ---------- */
  function showLab(from, position, method) {
    labFrom = from;
    if (from === "match") freeze();
    go("lab");
    window.Lab.open(position, method);
  }
  function leaveLab() {
    if (labFrom !== "match") return go(labFrom);
    go("match"); thaw(); render();
  }

  /* ---------- controls ---------- */
  const actions = { title: () => { clearTimers(); go("title"); }, play: showSelect, tutorial: () => startMatch("lesson", "uncle", "you"),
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
  $("startMatch").addEventListener("click", () => { Sound.play("pick"); startMatch("solo", chosen, first); });
  $("hint").addEventListener("click", hint);

  function pause() { if (screen === "match" && !covered()) { freeze(); render(); open("pause"); } }
  function resume() { close("pause"); thaw(); render(); }
  function leave() { clearTimers(); mode === "solo" ? showSelect() : go("title"); }
  $("pauseBtn").addEventListener("click", pause);
  $("resume").addEventListener("click", resume);
  $("restart").addEventListener("click", again);
  $("leave").addEventListener("click", leave);
  $("pauseSettings").addEventListener("click", () => { $("settings").hidden = false; $("settingsClose").focus(); });
  $("resultRetry").addEventListener("click", again);
  $("resultLeave").addEventListener("click", leave);
  $("labBack").addEventListener("click", leaveLab);

  $("music").value = save.music; $("sfx").value = save.sfx; $("unlock").checked = save.unlock;
  Sound.set("music", save.music); Sound.set("sfx", save.sfx);
  for (const kind of ["music", "sfx"]) $(kind).addEventListener("input", (e) => { save[kind] = Number(e.target.value); Sound.set(kind, save[kind]); store(); if (kind === "sfx") Sound.play("pick"); });
  $("unlock").addEventListener("change", (e) => { save.unlock = e.target.checked; store(); if (screen === "select") showSelect(); });
  $("reset").addEventListener("click", () => { save.stars = {}; store(); $("reset").textContent = "Stars cleared"; setTimeout(() => { $("reset").textContent = "Clear my stars"; }, 1500); });
  $("fullscreen").addEventListener("click", () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); });
  function closeSettings() {
    if (!$("pause").hidden) { $("settings").hidden = true; $("resume").focus(); } else close("settings");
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
      else if (screen === "select") go("title");
      return;
    }
    if (e.target.tagName === "INPUT") return;
    if (e.key.startsWith("Arrow") && !e.target.closest("#tree")) {
      const top = [...document.querySelectorAll(".overlay")].filter((o) => !o.hidden).pop() || $(screen);
      const all = [...top.querySelectorAll("button, input")].filter((b) => b.offsetParent && !b.disabled);
      const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
      all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
      e.preventDefault();
      return Sound.play("move");
    }
    if (screen !== "match" || covered() || e.repeat) return;
    const key = e.key.toLowerCase();
    if (/^[0-9]$/.test(key)) { if (key >= "1" && key <= "3") tryTake(Number(key)); else refuse("Take 1, 2 or 3 only."); }
    else if (key === "h") hint();
    else if (key === "r") again();
  });

  // Fetch the poses early so characters never blink when they change.
  for (const id of ORDER) for (const pose of ["think", "happy", "upset"]) new Image().src = `assets/${id}-${pose}.webp`;
  addEventListener("resize", fit);
  screen = "title";
  fit();
  go("title");
})();
