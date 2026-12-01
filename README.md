# as … as!

An interactive lesson game for 6th graders on **as … as** (equality comparison), made for a smart board.
It runs as a static website, so it works on GitHub Pages with no build step.

Live site (after Pages is on): https://rehagorkemeyler.github.io/as-as/

## The three games

| # | Page | What happens |
|---|---|---|
| 1 | `warmup.html` | **The Balance** (whole class). Real things (eggs, a football, a basketball, a bottle of water, a 1 kg weight, a brick, a watermelon, stones, a feather) are spread over the two pans at random. Students tell the teacher what to move, the teacher drags it. **Check!** opens the lock and the scale swings. The sentence is built from what is on the pans (*Seven eggs are as heavy as a football!*). **Sentences** collects the checked sentences so the class can find the pattern: highlight `as … as`, then sort them into *balanced* and *not balanced*. |
| 2 | `guess.html` | **How Many Giraffes?** Everyone guesses from their seat (*Atakule is as tall as ? giraffes.*). The teacher can type the class guess. Reveal: the giraffes stack up while the camera zooms out, then the full sentence, the numbers and a fun fact. 8 rounds, including 2 yes/no rounds. |
| 3 | `race.html` | **As Fast As You Can!** 3D kart race, 5 teams, 6 rounds. Teams pick a colour. Each turn one student answers (Easy +1 / Medium +2 / Hard +3 and a luck card). Only a correct answer rolls the dice. **?** boxes also give a card, but only one card per turn. Teams at the back get stronger cards (As Fast As, Magnet, Comet, Lightning, Tornado...). Shields only last until the team's next turn. Nobody can finish before round 5, and an early leader near the finish slips on oil. The first team to finish sits on the throne, the others race for 2nd and 3rd, the rest are DNF. |

## Teacher controls

* **Space** = main button (reveal / next / roll the dice / "we said it").
* Race: **⚙** (or **T**) opens the teacher panel: move teams ±1, give or remove a shield or freeze, skip a turn, undo the last turn, make this the **last round**, end the race.
* After a wrong answer, **"✓ Count it as correct"** lets the teacher accept a spoken answer.
* The race saves itself after every turn. If the page reloads, press **Continue last race**.
* If the smart board is slow, choose **Graphics: Fast** on the race setup screen.
* Top right on every page: music on/off, sound effects on/off, fullscreen. Under the Home button: **1 2 3** to jump between the games.

## Editing the content

* Race questions: `js/race/data.js` → `QUESTIONS` (easy / medium / hard). Types: `mc`, `tf`, `tiles`, `fix`.
* Luck cards and their sentences: `js/race/data.js` → `CARDS` and `DECKS`.
* Balance things and weights: `KINDS` and `POOL` at the top of `js/warmup.js`.
* Guessing rounds: `ROUNDS` at the top of `js/guess.js`.

## Credits

All photos (Wikimedia Commons), sounds and music (Freesound.org) are real files under free licenses; see `credits.html`.
3D robot: RobotExpressive by Tomás Laulhé (Quaternius), CC0. 3D engine: three.js (MIT). Fonts: Fredoka, Nunito (OFL).
