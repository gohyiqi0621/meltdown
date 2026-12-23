/* Meltdown: the Search Lab. Replays the steps reported by engine.js. */
(function () {
  "use strict";
  const G = window.Meltdown;
  const $ = (id) => document.getElementById(id);
  const show = (n) => (n === Infinity ? "∞" : n === -Infinity ? "-∞" : String(n));
  const key = (path) => path.join("-") || "root";
  const barsText = (n) => `${n} ${n === 1 ? "bar" : "bars"} left`;

  const DEPTH = 2; // the same limit Auntie uses
  let start = G.createState(3), algo = "ab", steps, at, timer = null, asking = false, note = "", right = 0, asked = 0;
  let nodes; // every node of the full tree, with its position on the page

  /* ---------- layout ---------- */
  function build() {
    steps = [];
    const onStep = (s) => steps.push(s);
    if (algo === "ab") G.alphaBeta(start, { onStep });
    else if (algo === "dl") G.depthLimited(start, DEPTH, { onStep });
    else G.minimax(start, { onStep });

    nodes = [];
    let column = 0;
    const layoutTree = algo === "dl" ? G.depthLimited(start, DEPTH).tree : G.minimax(start).tree;
    const stepX = algo === "dl" ? 68 : 56;
    (function place(n, parent) {
      const node = { ...n, id: key(n.path), parent, y: 34 + n.path.length * 84 };
      nodes.push(node);
      const kids = n.children.map((c) => place(c, node));
      node.x = kids.length ? (kids[0].x + kids[kids.length - 1].x) / 2 : 34 + column++ * stepX;
      return node;
    })(layoutTree, null);

    stop();
    at = 0; asking = false; note = ""; right = asked = 0;
    $("scrub").max = steps.length - 1;
    press("treeBars", String(start.bars));
    press("treeAlgo", algo);
    $("legendCut").hidden = algo !== "dl";
    if (algo === "dl") $("quiz").checked = false;
    $("quiz").disabled = algo === "dl";
    draw();
  }

  /* ---------- draw the tree as it stands at step `at` ---------- */
  function draw() {
    const seen = new Map(), cut = [];
    let visited = 0;
    for (const s of steps.slice(0, at + 1)) {
      if (["enter", "leaf", "cutoff"].includes(s.type)) visited += 1;
      if (s.type === "prune") s.rest.forEach((t) => cut.push(key([...s.path, t])));
      seen.set(key(s.path), "value" in s ? s.value : seen.get(key(s.path)));
    }
    const now = steps[at], last = at === steps.length - 1;
    const isCut = (id) => cut.some((c) => id === c || id.startsWith(c + "-"));

    let edges = "", shapes = "", labels = "";
    for (const n of nodes) {
      const fresh = n.id === key(now.path) && ["enter", "leaf", "cutoff"].includes(now.type) ? " fresh" : "";
      const status = isCut(n.id) ? "cut" : seen.has(n.id) ? "" : "wait";
      const best = last && now.move && n.id === String(now.move) ? " best" : "";
      if (n.parent) {
        const p = n.parent, mx = (p.x + n.x) / 2, my = (p.y + n.y) / 2;
        // cut mark: a short line across the edge, just below the parent
        const len = Math.hypot(n.x - p.x, n.y - p.y), ux = (n.x - p.x) / len, uy = (n.y - p.y) / len;
        const cx = p.x + ux * 26, cy = p.y + uy * 26;
        const melt = p.bars - n.take === G.UNSTABLE;
        edges += `<g class="${status}${best}${fresh}"><line class="edge" pathLength="1" x1="${p.x}" y1="${p.y}" x2="${n.x}" y2="${n.y}"/>` +
          (cut.includes(n.id) ? `<line class="snip" x1="${cx - uy * 7}" y1="${cy + ux * 7}" x2="${cx + uy * 7}" y2="${cy - ux * 7}"/>` : "") + "</g>";
        labels += `<g class="${status}"><text class="take" x="${mx}" y="${my + 4}">${n.take}${melt ? `<tspan class="melt-tag" x="${mx}" dy="12">melt</tspan>` : ""}</text></g>`;
      }
      const value = seen.get(n.id);
      const shape = n.turn === "MAX"
        ? `<rect class="shape" x="${n.x - 15}" y="${n.y - 15}" width="30" height="30"/>`
        : `<circle class="shape" cx="${n.x}" cy="${n.y}" r="16"/>`;
      const cutCls = n.cutoff ? " cutoff" : "";
      const kb = !$("quiz").checked && status === ""
        ? ` tabindex="0" role="button" aria-label="${barsText(n.bars)}, ${n.turn} to move${value !== undefined ? `, value ${value}` : ""}"`
        : "";
      shapes += `<g data-id="${n.id}"${kb} class="${fresh} ${n.turn} ${n.bars ? "" : "leaf"}${cutCls} ${status} ${n.id === key(now.path) ? "here" : ""}">${shape}` +
        `<text x="${n.x}" y="${n.y + 5}">${value ?? (status ? "" : "?")}</text></g>`;
      if (n.bars) labels += `<g class="${status}"><text class="left" x="${n.x + 28}" y="${n.y + 5}">${n.bars}</text></g>`;
    }
    const hasCutoff = algo === "dl" && nodes.some((n) => n.cutoff);
    const w = Math.max(hasCutoff ? 260 : 0, ...nodes.map((n) => n.x)) + 44, h = Math.max(...nodes.map((n) => n.y)) + (hasCutoff ? 58 : 34);
    const cutY = 34 + DEPTH * 84 + 26;
    const cutGuide = hasCutoff ? `<line class="cutoff-line" x1="12" y1="${cutY}" x2="${w - 12}" y2="${cutY}"/><text class="cutoff-tag" x="${w / 2}" y="${cutY + 18}">Depth ${DEPTH} limit — stop &amp; estimate</text>` : "";
    const box = $("tree"), phone = Boolean(box.closest(".tall"));
    const fits = Math.min(1.7, (box.clientWidth - 24) / w, (box.clientHeight - 24) / h);
    const zoom = phone ? Math.max(1.5, fits) : Math.max(0.72, fits); // scroll rather than shrinking text unreadable
    box.innerHTML = `<svg width="${w * zoom}" height="${h * zoom}" viewBox="0 0 ${w} ${h}" role="group" aria-label="Search tree diagram"><filter id="chalk" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter><g class="rough">${edges}${shapes}</g>${cutGuide}${labels}</svg>`;

    if (phone) { const here = nodes.find((n) => n.id === key(now.path)); box.scrollTo(here.x * zoom - box.clientWidth / 2, here.y * zoom - box.clientHeight / 2); }

    // Uncle explains his own searches, Auntie explains the depth limit.
    const pose = !asking && (now.type === "prune" || last) ? "happy" : "think";
    $("teacher").src = `assets/${algo === "dl" ? "auntie" : "uncle"}-${pose}.webp`;

    $("alpha").textContent = algo === "ab" ? show(now.alpha) : "–";
    $("beta").textContent = algo === "ab" ? show(now.beta) : "–";
    $("visited").textContent = visited;
    $("explain").textContent = (note ? note + " " : "") + explain(now, last, visited);
    $("scrub").value = at;
    $("scrub").disabled = $("quiz").checked;
    $("back").disabled = at === 0 || $("quiz").checked;
    $("next").disabled = asking;
    $("auto").disabled = asking || $("quiz").checked;
    $("next").textContent = last ? "Start over" : "Next step";
    $("question").hidden = !asking;
  }

  function explain(s, last, visited) {
    const side = s.turn, ab = algo === "ab";
    if (s.type === "enter") {
      return s.path.length === 0
        ? `Start with ${barsText(s.bars)} and ${side} to move.` + (ab ? " Nothing is known yet, so α is -∞ and β is ∞." : "")
        : `${barsText(s.bars)}, ${side} to move.` + (ab ? ` α and β are passed down from the parent.` : "");
    }
    if (s.type === "leaf") return `Freezer empty. ${s.value ? "MAX" : "MIN"} took the last bar, so this is worth ${s.value}.`;
    if (s.type === "cutoff") {
      return `Depth limit reached with ${barsText(s.bars)}, so stop and estimate. ` + (s.bars <= 3
        ? `${side} could take them all next, so the estimate is ${s.value}.` : "No clear winner yet, so the estimate is 0.5.");
    }
    if (s.type === "update") {
      const keep = `Taking ${s.take} came back as ${s.childValue}. ${side} keeps the ${side === "MAX" ? "largest" : "smallest"} value, now ${s.best}.`;
      if (!ab) return keep;
      return `${keep} So ${side === "MAX" ? "α" : "β"} is ${show(side === "MAX" ? s.alpha : s.beta)}. Is α ≥ β? ${show(s.alpha)} ≥ ${show(s.beta)} is ${s.alpha >= s.beta ? "true" : "false"}.`;
    }
    if (s.type === "prune") {
      const skipped = s.rest.map((t) => `taking ${t}`).join(" and ");
      return `Cut. ${side} can already get ${side === "MAX" ? s.alpha : s.beta} here, and ${side === "MAX" ? "MIN" : "MAX"} is sure of ${side === "MAX" ? s.beta : s.alpha} on another branch. ` +
        `This position can't improve the answer, so ${skipped} is never checked.`;
    }
    if (last) {
      if (algo === "dl") return `Answer: take ${s.move}. The best estimate is ${s.value} after ${visited} positions. It is a good guess, not a proof.`;
      return `Answer: take ${s.move}. The score is ${s.value}, so ${s.value ? "MAX" : "MIN"} can force a win. ${visited} positions visited.` +
        (asked ? ` You got ${right} of ${asked} right.` : "");
    }
    return `Done here. This position is worth ${s.value}, and that goes up to the parent.`;
  }

  /* ---------- quiz: decide before the step is shown ---------- */
  function questionFor(s) {
    if (s.type !== "update") return null;
    if (algo === "ab" && s.rest.length) {
      const parent = steps.slice(0, at + 1).filter((x) => key(x.path) === key(s.path)).pop();
      return {
        text: `${s.turn} gets ${s.childValue} back from taking ${s.take}. Before this, α was ${show(parent.alpha)} and β was ${show(parent.beta)}. What now?`,
        options: ["Keep looking", "Cut the rest"], answer: s.alpha >= s.beta ? 1 : 0,
        why: `α is ${show(s.alpha)} and β is ${show(s.beta)}.`,
      };
    }
    if (s.rest.length) return null;
    return { text: `All branches of this ${s.turn} position are back. What is it worth?`, options: ["0", "1"], answer: s.best, why: "" };
  }

  function next() {
    if (at === steps.length - 1) return build();
    const q = $("quiz").checked && questionFor(steps[at + 1]);
    note = "";
    if (!q) { at += 1; return draw(); }
    asking = true;
    const box = $("question");
    box.innerHTML = "<p></p><div></div>";
    box.firstChild.textContent = q.text;
    q.options.forEach((label, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "plate";
      b.textContent = label;
      b.addEventListener("click", () => {
        asked += 1;
        if (i === q.answer) right += 1;
        note = (i === q.answer ? "Right." : `Not quite, it's "${q.options[q.answer]}".`) + (q.why ? " " + q.why : "");
        asking = false;
        at += 1;
        draw();
        $("next").focus();
      });
      box.lastChild.append(b);
    });
    draw();
    box.querySelector("button").focus({ preventScroll: true });
  }

  function stop() { clearInterval(timer); timer = null; $("auto").textContent = "Play"; }
  function toggleAuto() {
    if (timer) return stop();
    if (at === steps.length - 1) at = 0;
    $("auto").textContent = "Pause";
    timer = setInterval(() => { at += 1; draw(); if (at >= steps.length - 1) stop(); }, 1500);
    draw();
  }

  /* ---------- effort table ---------- */
  const SIZES = [3, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  function effort(orderText) {
    press("order", orderText);
    const order = [...orderText].map(Number), most = G.minimax(G.createState(SIZES[SIZES.length - 1])).visited;
    const body = $("effort").tBodies[0];
    SIZES.forEach((n, i) => {
      const s = G.createState(n), mm = G.minimax(s, { order }), ab = G.alphaBeta(s, { order });
      const row = body.rows[i] || body.insertRow();
      if (!row.cells.length) row.innerHTML = '<td></td><td><div class="track"><i></i><i></i></div></td><td></td><td></td><td></td>';
      const [bars, chart, a, b, score] = row.cells;
      bars.textContent = n; a.textContent = mm.visited; b.textContent = ab.visited; score.textContent = ab.score;
      const [back, front] = chart.querySelectorAll("i");
      back.style.setProperty("--w", `${(mm.visited / most) * 100}%`);
      front.style.setProperty("--w", `${(ab.visited / most) * 100}%`);
    });
  }

  /* ---------- controls ---------- */
  function press(group, value) {
    $(group).querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === value)));
  }
  function group(id, fn) {
    $(id).addEventListener("click", (e) => { if (e.target.dataset.v) fn(e.target.dataset.v); });
  }
  group("treeBars", (v) => { start = G.createState(Number(v)); build(); });
  group("treeAlgo", (v) => { algo = v; build(); });
  group("order", effort);
  $("quiz").addEventListener("change", build);
  $("next").addEventListener("click", () => { stop(); next(); });
  $("back").addEventListener("click", () => { stop(); at = Math.max(0, at - 1); draw(); });
  $("auto").addEventListener("click", toggleAuto);
  // Click or press Enter/Space on any visited position to jump to when it was visited.
  function jumpToNode(target) {
    const node = target.closest("[data-id]");
    if (!node || $("quiz").checked) return;
    const found = steps.findIndex((s) => key(s.path) === node.dataset.id);
    if (found >= 0) { stop(); note = ""; at = found; draw(); }
  }
  $("tree").addEventListener("click", (e) => jumpToNode(e.target));
  $("tree").addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-id]")) { e.preventDefault(); jumpToNode(e.target); }
  });
  $("scrub").addEventListener("input", (e) => { stop(); at = Number(e.target.value); draw(); });

  function tab(name) {
    press("labTabs", name);
    $("tabSteps").hidden = name !== "steps";
    $("tabEffort").hidden = name !== "effort";
    if (name === "steps") draw(); else stop();
  }
  group("labTabs", tab);

  window.Lab = {
    open(position, method) {
      if (position) { start = position; algo = method; $("quiz").checked = false; }
      else { start = G.createState(3); algo = "ab"; }
      build();
      tab("steps");
    },
    redraw: () => draw(),
    stop,
  };
  build();
  effort("321");
})();
