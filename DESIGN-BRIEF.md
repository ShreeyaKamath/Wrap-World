# The Paper World Diorama

Each puzzle is a clay-tile miniature suspended in a sky. The board is the largest object on screen. A compact dock holds the run controls, while a low-opacity paired edge and warm beacon show where the player can go.

| Chapter | Biome | Sky | Clay | Beacon |
| --- | --- | --- | --- | --- |
| 1 | Dawn Meadow | #263f37 | #8ac397 | #ffd486 |
| 2 | Paper Ocean | #244c66 | #75b6cf | #ffcc93 |
| 3 | Ink Forest | #263b29 | #91a968 | #ffe19a |
| 4 | Lantern Night | #432935 | #d08c81 | #ffd27d |
| 5 | Snow Fold | #354b62 | #a9c6df | #ffc293 |
| 6 | Ember Canyon | #6a332c | #db9472 | #ffdc8a |
| 7 | Glass Garden | #254d49 | #81bbac | #ffcb9a |
| 8 | Moss Archive | #3b482a | #b1bc77 | #ffd18a |
| 9 | Rose Cloud | #633448 | #d998a8 | #ffd8a0 |
| 10 | Star Atlas | #38374b | #aaa5c7 | #ffe49f |

Fraunces for titles and counters. Atkinson Hyperlegible Next for labels and instructions. Both ship locally. Dark sky surfaces use soft-white text, and dark ink sits on the warm primary button.

## Layout

```text
HOME                   PLAY                    MAP
┌─────────────────┐    ┌───────────────────┐    ┌──────────────────┐
│ Logo       menu │    │ Level · thread · ☰│    │ 10 biome stops   │
│                 │    │                   │    │       ●──●       │
│    miniature    │    │     diorama       │    │   ●───╯  ╰─○     │
│     + Mochi     │    │                   │    │                   │
│      PLAY       │    │ topology · moves  │    │ selected region  │
│ map · side modes│    │     thumb dock    │    │ puzzles + stars   │
└─────────────────┘    └───────────────────┘    └──────────────────┘
```

The Home miniature is separate from the primary action's hit area. Play keeps the board centered at short heights. The map pairs the scenic view with a keyboard-accessible list.

## Motion

Controls react within 120 ms. Seam exits and entries are paired, and page folds use a 340 ms transition. Atmosphere drifts slowly behind the puzzle. Reduced-motion settings remove the spatial motion. The existing Web Audio cues remain available behind the persisted mute switch.
