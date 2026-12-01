# as … as!

An interactive lesson game for 6th graders on **as … as** (equality comparison), made for a smart board.
It runs as a static website, so it works on GitHub Pages with no build step.

Live site (after Pages is on): https://rehagorkemeyler.github.io/as-as/

## The three parts

| Stage | Page | What happens |
|---|---|---|
| Warm-up (whole class, ~6 min) | `warmup.html` | **The Balance.** Two real objects drop onto a balance scale. The class guesses: stand up if it will balance, point to the heavier side. Drumroll, the lock opens, the scale swings, and a sentence appears (*A football isn't as heavy as a watermelon.*). After 6 rounds, the "Look at the sentences" screen lets the class discover the pattern by themselves: highlight `as … as`, then sort the sentences into *balanced* and *not balanced*. |
| Pre-stage (individual, ~10 min) | `guess.html` | **How Many Giraffes?** Everyone writes a guess (*Atakule is as tall as ? giraffes.*). One student comes to the board, builds the sentence with word tiles and types the guess. Reveal: the giraffes stack up while the camera zooms out. 8 rounds, including 2 yes/no rounds (*Is Ankara as crowded as Istanbul?*). |
| While-stage (5 teams, ~20 min) | `race.html` | **As Fast As You Can!** A 3D kart race with 5 lanes. Each turn one student answers a question (Easy / Medium / Hard). Only a correct answer rolls the dice. Hard questions and **?** boxes give luck cards (Rocket, Shield, As Fast As, Not As Fast As, Freeze, Snail, Swap, Lightning, Tornado, Oil Slick, Lucky Dice). Teams at the back get stronger cards. Every card has an *as … as* sentence that the team (or the team that got hit) says out loud. The robot drivers wave, punch, dance and tease each other. |

## Teacher controls

* **Space** = main button (reveal / next / roll the dice / "we said it").
* Race: **⚙** (or **T**) opens the teacher panel: move teams ±1, give or remove a shield or freeze, skip a turn, undo the last turn, start the **final round** (one more turn for every team), end the race.
* After a wrong answer, **"✓ Count it as correct"** lets the teacher accept a spoken answer.
* The race saves itself after every turn. If the page reloads, press **Continue last race**.
* If the smart board is slow, choose **Graphics: Fast** on the race setup screen.
* Top right on every page: music on/off, sound effects on/off, fullscreen.

## Editing the content

* Race questions: `js/race/data.js` → `QUESTIONS` (easy / medium / hard). Types: `mc`, `tf`, `tiles`, `fix`.
* Luck cards and their sentences: `js/race/data.js` → `CARDS` and `DECKS`.
* Warm-up rounds: `ROUNDS` at the top of `js/warmup.js`.
* Guessing rounds: `ROUNDS` at the top of `js/guess.js`.

## Credits

All photos (Wikimedia Commons), sounds and music (Freesound.org) are real files under free licenses; see `credits.html`.
3D robot: RobotExpressive by Tomás Laulhé (Quaternius), CC0. 3D engine: three.js (MIT). Fonts: Fredoka, Nunito (OFL).
