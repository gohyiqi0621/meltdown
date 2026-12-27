# Meltdown

A night market ice cream game. Beat Shasha, Wenjun, Rami, Yiqi and Final Boss Xinyu to the last ice cream, but never trust a freezer with four left.
SCSJ 3353 Artificial Intelligence, Class Activity 4.2.

- **Play online:** https://gohyiqi0621.github.io/meltdown/
- **Repository:** https://github.com/gohyiqi0621/meltdown

## Rules

1. The freezer starts with 10 ice cream bars (Shasha, Wenjun), 13 (Rami), 15 (Yiqi), or 17 against Final Boss Xinyu.
2. On your turn, take 1, 2 or 3 bars. You cannot take more than remain.
3. **Meltdown (our original mechanic):** if a move leaves exactly 4 bars, the one in slot 3A melts and 3 remain.
   Four is an unlucky number, so the fourth slot is labelled 3A, as in many Malaysian lifts.
4. Whoever takes the last bar wins. There are no draws.

| Example | Result |
|---|---|
| Legal move | 10 bars, take 1: 9 left |
| Illegal move | 2 bars, take 3: rejected, still 2 bars and the same player's turn |
| Ending | 3 bars, take 3: 0 left, that player wins |
| Edge case | 7 bars, take 3: leaves 4, one melts, 3 left |

## Run it offline

1. On GitHub choose **Code > Download ZIP** and extract it.
2. Open `index.html` in a browser. No installation or internet is needed.

Click an ice cream to take it and everything to its right, use the Take buttons, or press `1` `2` `3`.
`H` gives a hint, `R` restarts, `Esc` pauses and the arrow keys move through menus.

Run the engine tests (needs Node.js): `node tests/engine.test.js`

## Opponents

| Opponent | Bars | How they choose |
|---|---|---|
| Shasha | 10 | A random legal move, no search (warm-up) |
| Wenjun | 10 | Minimax limited to 2 moves ahead, then an estimate |
| Rami | 13 | Alpha-Beta to the end of the game (starter loses from 13) |
| Yiqi | 15 | Alpha-Beta to the end of the game (starter wins with take 2 → 13) |
| Xinyu (Final Boss) | 17 | Alpha-Beta to the end, no hints, randomized tie-breaks in losing positions (starter loses from 17) |

**Uncle** runs the stall tutorial (**How to play**), teaches Minimax & Alpha-Beta in **Search Lab** (with Wenjun teaching Depth 2), and hosts **Two players** and **Mystery Freezer**.

A thought bubble shows the first two moves of the search each opponent is really running, and cut branches
snap off. Beating one opponent unlocks the next. For a demo, **Settings > Unlock every opponent** opens all five.
Stars: one for a win, two for a win without hints or rewinding, three if you also never gave away a winning position.

**Fix that move** appears after a loss if you had a win and gave it away. It puts the round back to that exact
position so you can try another move. Like hints, it limits the win to one star and is not available against
Xinyu or in the Mystery Freezer. Two players can use it too.

**Two players** share one device and choose 5 to 15 bars before the round.

**Mystery Freezer** opens after you beat Final Boss Xinyu. It starts with 8 to 15 bars and you decide who goes first.
The starter loses with 9 or 13 and wins with every other size. **Lucky sticks** collects the 10 messages found after wins.

## How the search works

| Part | In our game |
|---|---|
| State | `{ bars, turn }`, where MAX is the player who moves first |
| Move generator | Take 3, 2 or 1, if enough bars remain (always tried in this order; Xinyu rotates move order when all moves lose) |
| Transition | Subtract the take, melt one if 4 remain, switch turn |
| Terminal test | 0 bars left |
| Score | 1 = MAX wins, 0 = MIN wins |
| Tie-break | Keep the first best move found |

**Why Alpha-Beta:** the game is deterministic, zero-sum, for two players, and the state is fully visible.
Shasha's random choice is only a warm-up opponent and is not part of the search.

**Stopping condition (Rami, Yiqi and Xinyu):** the search reaches the end of the game, so it needs no depth limit.
It leaves a position early when α ≥ β. From 17 bars, Alpha-Beta visits 597 positions instead of 30,827 for plain Minimax (98.1% fewer nodes).

**Depth limit (Wenjun):** the cutoff depth is 2. Terminal states are scored first. At the cutoff, `evaluate()`
estimates from MAX's side: 0.9 if MAX is to move with 1 to 3 bars left, 0.1 if MIN is, and 0.5 if it cannot tell.
From 8 bars this finds the winning move. From 10 bars it does not, which is how Wenjun can be beaten.

**Finding the turning point:** `turningPoint()` walks back through the finished round. It returns the loser's last move
where Alpha-Beta scores the position before it as a win for them and the position after it as a loss.
If there is no such move, the loser never had a win, so there is nothing to rewind to.

**What it guarantees:** Alpha-Beta gives the same score as plain Minimax, the best result against a perfect
opponent. It cannot win from a losing position unless the opponent makes a mistake.

**What affects its effort:** the number of bars (tree depth), the number of legal moves (branching)
and the order moves are tried. From 10 bars, trying 3, 2, 1 visits 65 positions but 1, 2, 3 visits 231,
with the same score.

**Search Lab** replays all three methods step by step with α, β and the cut branches, has a quiz mode,
lets you click any position to jump to it, and compares the effort of Minimax and Alpha-Beta.

## Worked trace: 3 bars, MAX to move

```
                 3 bars, MAX  = max(1, 0, 0) = 1
          /             |              \
      take 3         take 2           take 1
     0 bars = 1    1 bar, MIN = 0    2 bars, MIN = 0
                        |              /        \
                     take 1         take 2     take 1
                   0 bars = 0    0 bars = 0  PRUNED
```

| Step | State | Action | Result | α | β |
|---|---|---|---|---|---|
| 1 | 3, MAX | take 3 | 0 bars, MAX wins, score 1 | 1 | ∞ |
| 2 | 1, MIN | take 1 | 0 bars, MIN wins, score 0 | 1 | 0 |
| 3 | 3, MAX | back up 0 from take 2 | best stays 1 | 1 | ∞ |
| 4 | 2, MIN | take 2 | 0 bars, MIN wins, score 0 | 1 | 0 |
| 5 | 2, MIN | α ≥ β (1 ≥ 0) | skip take 1 | 1 | 0 |
| 6 | 3, MAX | back up 0 from take 1 | choose **take 3**, score 1 | 1 | ∞ |

At step 2, α ≥ β also holds, but there are no moves left to skip.
Minimax visits 8 nodes and Alpha-Beta visits 6. In the game, open **Search Lab** and choose **3** bars to step through it.

## Release checklist

1. Commit every file in this folder, with `index.html` and `README.md` at the top level.
2. In **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
3. Open the Pages URL in a private window and play a round.
4. Use **Code > Download ZIP**, extract it, open `index.html` and play a round.
5. Record both results in `TESTING.md`.

## Files

| File | Purpose |
|---|---|
| `engine.js` | Rules and all three searches, with no interface code |
| `app.js` | Screens, menus and matches |
| `notebook.js` | Search Lab |
| `fx.js`, `audio.js` | Mist, lights and bursts; generated music and sounds |
| `index.html`, `style.css` | Page and styling |
| `assets/` | Pictures the game uses |
| `fonts/` | Bungee, Barlow and Playpen Sans, SIL Open Font License |
| `tests/engine.test.js` | Automated engine tests |
| `TESTING.md` | Test results, node comparison and release checks |

## Team contributions

| Member | Role | Responsible for | Commit |
|---|---|---|---|
| Rami Abbas Mothamedahmed Fadlelmula | Rules designer | Game rules, the 3A melt mechanic, legal and illegal examples | `08182b5`, `c8de7eb` |
| Wong Xin Yu | Search engineer | Minimax, Alpha-Beta and depth limit in `engine.js`, worked trace, 5-opponent roster & Final Boss | `762bdcc`, `e348d95`, `38c87f2` |
| Goh Yi Qi | GUI developer | Screens, art, animation and Search Lab | `7b1ecbd`, `bfdcd0d`, `87d5482` |
| Qian Wenjun | Tester and release lead | Test record, ZIP exchange, live site and download checks, `audio.js` | `9bde5d7` |

Pictures generated with Nano Banana. Fonts: Bungee, Barlow and Playpen Sans (SIL Open Font License).
