/* Meltdown: rules and search. No GUI code in this file.
 * State: { bars: number, turn: "MAX" | "MIN" }. MAX is whoever moves first.
 * Works as a plain <script> (window.Meltdown) and in Node (require).
 */
(function (root) {
  "use strict";

  const START_BARS = 10;
  const UNSTABLE = 4;            // a move that leaves exactly this many melts one more
  const MOVE_ORDER = [3, 2, 1];  // fixed order, so ties always break the same way

  function createState(bars = START_BARS, turn = "MAX") {
    return { bars, turn };
  }

  function legalMoves(state) {
    return MOVE_ORDER.filter((take) => take <= state.bars);
  }

  function isLegal(state, take) {
    return legalMoves(state).includes(take);
  }

  // Transition. Returns a new state and never changes the old one.
  function applyMove(state, take) {
    if (!isLegal(state, take)) {
      throw new Error("Illegal move: take " + take + " from " + state.bars);
    }
    let bars = state.bars - take;
    if (bars === UNSTABLE) bars -= 1;
    return { bars, turn: state.turn === "MAX" ? "MIN" : "MAX" };
  }

  function isTerminal(state) {
    return state.bars === 0;
  }

  // The player who took the last bar wins, so the player now to move has lost.
  function winner(state) {
    if (!isTerminal(state)) return null;
    return state.turn === "MAX" ? "MIN" : "MAX";
  }

  // 1 = MAX wins, 0 = MIN wins (same labels as the lecture slides).
  function utility(state) {
    return winner(state) === "MAX" ? 1 : 0;
  }

  /* Estimate for a position the depth-limited search is not allowed to finish.
   * Always from MAX's point of view, between 0 (MIN wins) and 1 (MAX wins).
   * With 1 to 3 bars left, the player to move can take them all and win.
   */
  function evaluate(state) {
    if (isTerminal(state)) return utility(state);
    if (state.bars <= 3) return state.turn === "MAX" ? 0.9 : 0.1;
    return 0.5; // cannot tell from here
  }

  /* One search for all three methods. prune=false is plain Minimax,
   * prune=true is Alpha-Beta. Without a depth it stops only at terminal states.
   * options.depth   stop after this many moves and use evaluate() instead
   * options.order   order in which moves are tried (default 3, 2, 1)
   * options.onStep  called with each step, so the GUI can replay the search
   * Returns { move, score, visited, tree }.
   */
  function search(state, prune, options = {}) {
    const order = options.order || MOVE_ORDER;
    const onStep = options.onStep || (() => {});
    const depth = options.depth ?? Infinity;
    let visited = 0;

    // path is the list of takes from the root, for example [2, 1]
    function visit(node, alpha, beta, path) {
      visited += 1;
      const info = { bars: node.bars, turn: node.turn, path, children: [], pruned: [] };
      const step = (type, extra) =>
        onStep({ type, path, bars: node.bars, turn: node.turn, alpha, beta, ...extra });

      if (isTerminal(node)) {
        info.value = utility(node);
        step("leaf", { value: info.value });
        return info;
      }
      // Terminal states were handled above, so this is a real cutoff.
      if (path.length >= depth) {
        info.value = evaluate(node);
        info.cutoff = true;
        step("cutoff", { value: info.value });
        return info;
      }
      step("enter");

      const isMax = node.turn === "MAX";
      const moves = order.filter((take) => isLegal(node, take));
      let best = isMax ? -Infinity : Infinity;

      for (let i = 0; i < moves.length; i += 1) {
        const child = visit(applyMove(node, moves[i]), alpha, beta, [...path, moves[i]]);
        child.take = moves[i];
        info.children.push(child);

        // Strict comparison: on a tie, keep the earlier move.
        if (isMax ? child.value > best : child.value < best) {
          best = child.value;
          info.move = moves[i];
        }
        if (isMax) alpha = Math.max(alpha, best); // MAX only updates alpha
        else beta = Math.min(beta, best);         // MIN only updates beta

        const rest = moves.slice(i + 1);
        step("update", { take: moves[i], childValue: child.value, best, rest });

        if (prune && alpha >= beta) {
          info.pruned = rest;
          if (rest.length) step("prune", { rest });
          break;
        }
      }
      info.value = best;
      info.alpha = alpha;
      info.beta = beta;
      step("done", { value: best, move: info.move });
      return info;
    }

    const tree = visit(state, -Infinity, Infinity, []);
    return { move: tree.move ?? null, score: tree.value, visited, tree };
  }

  const minimax = (state, options) => search(state, false, options);
  const alphaBeta = (state, options) => search(state, true, options);
  const depthLimited = (state, depth, options) => search(state, false, { ...options, depth });

  // True if this side wins from here with perfect play.
  const canWin = (state, side) => alphaBeta(state).score === (side === "MAX" ? 1 : 0);

  /* The last move where `loser` still had a win and gave it away, or -1 if there was none.
   * moves is the round so far: [{ before: state, take, side }].
   */
  function turningPoint(moves, loser) {
    for (let i = moves.length - 1; i >= 0; i -= 1) {
      const { before, take, side } = moves[i];
      if (side === loser && canWin(before, loser) && !canWin(applyMove(before, take), loser)) return i;
    }
    return -1;
  }

  const api = {
    START_BARS, UNSTABLE, createState, legalMoves, isLegal, applyMove,
    isTerminal, winner, utility, evaluate, minimax, alphaBeta, depthLimited,
    canWin, turningPoint,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Meltdown = api;
})(typeof window !== "undefined" ? window : globalThis);
