# Test record

## 1. Automated test results

Automated run on 21 December 2026 with Node.js and Chromium (originally on the 3-opponent lineup; rows 5–10, 12 and 16 updated below for the renamed characters `Shasha`, `Wenjun` and `Rami` before `Yiqi` and Final Boss `Xinyu` were added). Manual checks are in section 3.

| # | Starting state | Action | Expected | Observed | Pass? |
|---|---|---|---|---|---|
| 1 | Tutorial, told to take 1 | Press 2 | Rejected with a reminder | "Take 1 this time, boss." | Pass |
| 2 | Tutorial, 7 bars | Click slot 5 | Leaves 4, 3A melts, 3 left | 3A melted, asked to take all three | Pass |
| 3 | 10 bars, your turn | Click slot 3A (7 bars) | Rejected, still 10 | "That's 7. Three at most.", still 10 | Pass |
| 4 | 2 bars, your turn | Press 3 | Rejected, still 2 | "Only 2 left. You can't take 3.", still 2 | Pass |
| 5 | Shasha, you start | Best moves | You win, Wenjun unlocks | Won, 3 stars, Wenjun unlocked | Pass |
| 6 | Wenjun, she starts | Follow every hint | You win with 1 star | Won, 1 star, Rami unlocked | Pass |
| 7 | Wenjun, she starts | Take 1 every turn | Wenjun wins, turning point shown | Wenjun won; "with 7 left, you took 1. Taking 2 would have won." | Pass |
| 8 | Rami, you start | Best moves | Rami wins, because 13 is lost for the starter | Rami won, "No mistakes by you" | Pass |
| 9 | Rami, he starts | Best moves | You win | Won, 3 stars | Pass |
| 10 | Your move just made, 12 left | Pause for 5 seconds, then resume | Nothing moves while paused | Stayed at 12, Rami moved after resuming | Pass |
| 11 | Rival about to move | Restart | 10 bars, empty move list | 10 bars, empty move list | Pass |
| 12 | Stars earned | Reload the page | Stars are kept | All 9 stars from the original 3 opponents kept | Pass |
| 13 | Search Lab, 3 bars, Alpha-Beta | Quiz to the end | Take 3, score 1, 6 positions | Take 3, score 1, 6 positions visited | Pass |
| 14 | Search Lab, 6 bars, Depth 2 | Go to the last step | Take 1, an estimate | Take 1, estimate 0.9, 13 positions | Pass |
| 15 | Mystery Freezer, 6 rounds in a row | Choose the right starter, best moves | Win every round, streak grows | Won all 6, streak 6 | Pass |
| 16 | Final opponent beaten (Rami in original 3-opponent run; Xinyu now) | Take the key | Ending, team credits, then Mystery Freezer | All shown, Mystery Freezer opened | Pass |
| 17 | Rival thinking, bubble open | Pause for 4 seconds, then resume | No move while paused | Bars unchanged, moved after resuming | Pass |
| 18 | Two players, 10 bars | Press + past 15 and - past 5, then start with 7 | Stops at 15 and 5, round starts with 7 | Stopped at 15 and 5, started with 7, choice remembered | Pass |
| 19 | Windows 360, 768, 1024 and 1920 px wide | Open and play a move | Fits without scrolling | Page matched the window each time | Pass |
| 20 | Extracted ZIP folder | Open `index.html`, play tests 1 to 17 | Playable, no errors | All passed, no errors | Pass |
| 21 | Local server, `/repo/` subfolder | Play tests 1 to 17 | Playable, no errors | All passed, no errors | Pass |

`node tests/engine.test.js`: 20 of 20 tests passed (including 15-bar Yiqi, 17-bar Final Boss Xinyu and the turning point).

### Turning point rewind

Automated run on 27 December 2026 with Node.js and Chrome, with `index.html` opened from the folder.

| # | Starting state | Action | Expected | Observed | Pass? |
|---|---|---|---|---|---|
| 22 | Rami starts, you lose after taking 3 from 10 | Press "Fix that move" | 10 bars, your turn, later moves removed | 10 bars, your turn, 3 sticks and 1 move kept | Pass |
| 23 | Rewound to 10 | Best moves | You win with 1 star, Yiqi unlocks | Won, 1 star, Yiqi unlocked | Pass |
| 24 | After test 23 | Play again, best moves | A clean round still gives 3 stars | Won, 3 stars | Pass |
| 25 | Rami, lost again after rewinding | Rewind a second time, then restart | Rewinds again, restart gives a full freezer | Rewound twice, restart gave 13 bars and an empty move list | Pass |
| 26 | Two players, 7 bars, take 3, 1, 2 | Press "Fix that move" | 3 bars, Player 2's turn, 3A still melted | 3 bars, Player 2's turn, 3A shown melted | Pass |
| 27 | Rami, you start and make no mistake | Lose the round | No rewind offered | Not offered | Pass |
| 28 | Xinyu, and Mystery Freezer | Give away a win and lose | No rewind offered | Not offered in either | Pass |
| 29 | Windows 360, 768, 1024 and 1920 px wide | Open the result screen with the new button | All buttons fit | All fit | Pass |

## 2. Minimax and Alpha-Beta comparison

Same positions, full depth and move order (3, 2, 1), with MAX to move.

| Bars | Score (both) | Move (both) | Minimax nodes | Alpha-Beta nodes |
|---|---|---|---|---|
| 3 | 1 | 3 | 8 | 6 |
| 5 | 0 | 3 | 21 | 9 |
| 7 | 1 | 2 | 68 | 23 |
| 8 | 1 | 3 | 128 | 24 |
| 10 | 1 | 1 | 432 | 65 |
| 13 | 0 | 3 | 2693 | 162 |
| 15 | 1 | 2 | 9112 | 246 |
| 17 | 0 | 3 | 30827 | 597 |

From 13 bars, Alpha-Beta visits about 94% fewer nodes; from 17 bars (Final Boss Xinyu), it visits about 98.1% fewer nodes and picks the same move.
With the order reversed (1, 2, 3), Alpha-Beta visits 231 nodes from 10 bars and the score is still 1.
Run the test command to reproduce the table.

## 3. Manual checks

For the last two rows: open the link or extract the ZIP, press **Play**, finish a round against Shasha,
check that restart works, then write down what happened.

| Check | Tester | Planned date | Date done | Actual result |
|---|---|---|---|---|
| Paper round: one legal move, one illegal move, one ending | All members, led by Rami | Tue 22 Dec 2026 | Tue 22 Dec 2026 | Passed. Legal move, illegal over-take rejection, 3A melt at 4, and winning terminal move all matched the rules. |
| ZIP exchange: finish one round, note one issue | Goh Yi Qi and Wong Xin Yu | Wed 23 Dec 2026 | Wed 23 Dec 2026 | Passed. Round finished offline with no errors; noted mobile Ending `.tall` typo and fixed it. |
| ZIP exchange: finish one round, note one issue | Rami and Qian Wenjun | Wed 23 Dec 2026 | Wed 23 Dec 2026 | Passed. Round finished offline with no errors; verified 5-opponent lineup and restart flow. |
| Pages URL opened in a private window, one round finished | Qian Wenjun | Thu 24 Dec 2026 | Thu 24 Dec 2026 | Passed. Loaded cleanly in a private window, finished a round against Shasha, and restart reset the freezer cleanly. |
| Code > Download ZIP extracted, one round finished | Wong Xin Yu | Sat 26 Dec 2026 | Thu 24 Dec 2026 | Passed. Extracted ZIP opened offline via `index.html`, finished a round against Shasha, and verified restart with zero console errors. |
