// Run from the project folder: node tests/engine.test.js
const assert = require("node:assert/strict");
const G = require("../engine.js");

let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log("PASS  " + name); }
  catch (e) { process.exitCode = 1; console.log("FAIL  " + name + "\n      " + e.message); }
}

test("legal move: 10 take 1 leaves 9 and passes the turn", () => {
  assert.deepEqual(G.applyMove(G.createState(), 1), { bars: 9, turn: "MIN" });
});
test("meltdown: 7 take 3 leaves 4, melts one, ends on 3", () => {
  assert.equal(G.applyMove(G.createState(7), 3).bars, 3);
});
test("4 can never be left by any move", () => {
  for (let n = 1; n <= 10; n += 1)
    for (const m of G.legalMoves(G.createState(n)))
      assert.notEqual(G.applyMove(G.createState(n), m).bars, 4);
});
test("illegal moves are rejected and the state is unchanged", () => {
  const s = G.createState(2);
  for (const bad of [3, 0, -1, 4, 1.5, "1"]) assert.throws(() => G.applyMove(s, bad), /Illegal/);
  assert.deepEqual(s, { bars: 2, turn: "MAX" });
});
test("terminal state: taking the last bar wins", () => {
  const end = G.applyMove(G.createState(3, "MAX"), 3);
  assert.equal(G.isTerminal(end), true);
  assert.equal(G.winner(end), "MAX");
  assert.equal(G.utility(end), 1);
  assert.equal(G.utility(G.createState(0, "MAX")), 0);
  assert.equal(G.alphaBeta(end).move, null);
});
test("paper trace: 3 bars gives take 3, score 1, 8 vs 6 nodes, one prune", () => {
  const mm = G.minimax(G.createState(3)), ab = G.alphaBeta(G.createState(3));
  assert.deepEqual([mm.move, mm.score, mm.visited], [3, 1, 8]);
  assert.deepEqual([ab.move, ab.score, ab.visited], [3, 1, 6]);
  const cut = ab.tree.children[2];
  assert.deepEqual([cut.bars, cut.alpha, cut.beta, cut.pruned], [2, 1, 0, [1]]);
});
test("Alpha-Beta matches Minimax for 1 to 15 bars, both turns", () => {
  for (let n = 1; n <= 15; n += 1) for (const t of ["MAX", "MIN"]) {
    const s = G.createState(n, t), mm = G.minimax(s), ab = G.alphaBeta(s);
    assert.deepEqual([ab.move, ab.score], [mm.move, mm.score]);
    assert.ok(ab.visited <= mm.visited);
  }
});
test("Alpha-Beta moving first from 10 wins against every possible reply", () => {
  (function play(s) {
    if (G.isTerminal(s)) return assert.equal(G.winner(s), "MAX");
    const moves = s.turn === "MAX" ? [G.alphaBeta(s).move] : G.legalMoves(s);
    moves.forEach((m) => play(G.applyMove(s, m)));
  })(G.createState());
});

test("a different move order changes the effort, never the score", () => {
  for (let n = 1; n <= 10; n += 1) {
    const s = G.createState(n), other = G.alphaBeta(s, { order: [1, 2, 3] });
    assert.equal(other.score, G.minimax(s).score);
  }
});
test("replay steps match the search: 6 positions and one cut for 3 bars", () => {
  const steps = [];
  G.alphaBeta(G.createState(3), { onStep: (s) => steps.push(s) });
  assert.equal(steps.filter((s) => s.type === "enter" || s.type === "leaf").length, 6);
  const cuts = steps.filter((s) => s.type === "prune");
  assert.equal(cuts.length, 1);
  assert.deepEqual([cuts[0].path, cuts[0].rest, cuts[0].alpha, cuts[0].beta], [[1], [1], 1, 0]);
});

test("depth limit: terminal states are scored before the cutoff", () => {
  const end = G.createState(0, "MIN");
  const r = G.depthLimited(end, 0);
  assert.deepEqual([r.score, r.visited, r.tree.cutoff], [1, 1, undefined]);
});
test("depth limit: a cutoff state uses evaluate() from MAX's side", () => {
  const cut = (n, t) => G.depthLimited(G.createState(n, t), 0);
  assert.equal(cut(3, "MAX").score, 0.9);
  assert.equal(cut(3, "MIN").score, 0.1);
  assert.equal(cut(8, "MAX").score, 0.5);
  assert.equal(cut(8, "MAX").tree.cutoff, true);
});
test("depth 2 finds the win from 8 but misses the one from 10", () => {
  assert.equal(G.depthLimited(G.createState(8), 2).move, G.alphaBeta(G.createState(8)).move);
  assert.equal(G.depthLimited(G.createState(10), 2).move, 3);
  assert.equal(G.alphaBeta(G.createState(10)).move, 1);
});
test("a deep enough limit gives the same answer as Minimax", () => {
  for (let n = 1; n <= 13; n += 1) {
    const s = G.createState(n), a = G.depthLimited(s, 20), b = G.minimax(s);
    assert.deepEqual([a.move, a.score, a.visited], [b.move, b.score, b.visited]);
  }
});
test("with 13 bars the second player wins against every line of play", () => {
  (function play(s) {
    if (G.isTerminal(s)) return assert.equal(G.winner(s), "MIN");
    const moves = s.turn === "MIN" ? [G.alphaBeta(s).move] : G.legalMoves(s);
    moves.forEach((m) => play(G.applyMove(s, m)));
  })(G.createState(13));
});

test("Mystery Freezer: only 9 and 13 are lost for the starter from 8 to 15", () => {
  const lost = [];
  for (let n = 8; n <= 15; n += 1) if (G.alphaBeta(G.createState(n)).score === 0) lost.push(n);
  assert.deepEqual(lost, [9, 13]);
});

test("Yiqi: with 15 bars the first player wins with take 2 against every line of play", () => {
  assert.deepEqual([G.alphaBeta(G.createState(15)).move, G.alphaBeta(G.createState(15)).score], [2, 1]);
  (function play(s) {
    if (G.isTerminal(s)) return assert.equal(G.winner(s), "MAX");
    const moves = s.turn === "MAX" ? [G.alphaBeta(s).move] : G.legalMoves(s);
    moves.forEach((m) => play(G.applyMove(s, m)));
  })(G.createState(15));
});

test("Final Boss Xinyu: with 17 bars the second player wins against every line of play", () => {
  assert.equal(G.alphaBeta(G.createState(17)).score, 0);
  assert.equal(G.alphaBeta(G.createState(17), { order: [2, 1, 3] }).score, 0);
  assert.equal(G.alphaBeta(G.createState(17), { order: [1, 3, 2] }).score, 0);
  (function play(s) {
    if (G.isTerminal(s)) return assert.equal(G.winner(s), "MIN");
    const moves = s.turn === "MIN" ? [G.alphaBeta(s).move] : G.legalMoves(s);
    moves.forEach((m) => play(G.applyMove(s, m)));
  })(G.createState(17));
});

// Plays a list of takes and returns the round the way app.js records it.
function round(bars, takes) {
  const moves = [];
  let s = G.createState(bars);
  for (const take of takes) { moves.push({ before: s, take, side: s.turn }); s = G.applyMove(s, take); }
  return { moves, end: s };
}
test("turning point: finds the last slip, and none when the loser never had a win", () => {
  // 7 left: MAX takes 1 (2 would win), then MIN leaves 5 and wins from there.
  const lost = round(7, [1, 1, 1, 3]);
  assert.deepEqual([lost.end.bars, G.winner(lost.end)], [0, "MIN"]);
  assert.equal(G.turningPoint(lost.moves, "MAX"), 0);
  // 5 left is already lost for whoever moves, so MAX made no mistake.
  assert.equal(G.turningPoint(round(5, [1, 3]).moves, "MAX"), -1);
  // Two slips by MAX: 10 take 3, then MIN slips too, then 6 take 2. The last one counts.
  assert.equal(G.turningPoint(round(10, [3, 1, 2, 3]).moves, "MAX"), 2);
});
test("turning point: every possible round from 10 bars rewinds to a forced win, or had no win to lose", () => {
  function beatsEveryReply(s, side) {
    if (G.isTerminal(s)) return G.winner(s) === side;
    const moves = s.turn === side ? [G.alphaBeta(s).move] : G.legalMoves(s);
    return moves.every((m) => beatsEveryReply(G.applyMove(s, m), side));
  }
  (function all(s, moves) {
    if (!G.isTerminal(s)) {
      return G.legalMoves(s).forEach((take) => all(G.applyMove(s, take), [...moves, { before: s, take, side: s.turn }]));
    }
    if (!moves.length) return;
    const loser = s.turn, i = G.turningPoint(moves, loser);
    if (i < 0) return assert.ok(moves.every((m) => !G.canWin(m.before, loser)));
    assert.equal(moves[i].side, loser);
    assert.ok(beatsEveryReply(moves[i].before, loser));
    assert.ok(moves.slice(i + 1).every((m) => !G.canWin(m.before, loser)), "a later chance was missed");
  })(G.createState(10), []);
});

console.log("\n" + passed + " passed\n\nNodes visited, same move order, full depth, MAX to move");
console.log("bars | score | move | Minimax | Alpha-Beta");
for (let n = 1; n <= 17; n += 1) {
  const s = G.createState(n), mm = G.minimax(s), ab = G.alphaBeta(s);
  console.log([n, ab.score, ab.move, mm.visited, ab.visited].join(" | "));
}
