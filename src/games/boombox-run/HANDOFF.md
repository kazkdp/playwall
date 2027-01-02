# Bop’s Adventures

PlayWall room board at order 261. Keep the stable registration ID `boombox-run`.
The main wall shows Bop. Each available adventure appears inside a bubble.
The home ring goes from the adventure to the bubbles and then to the main wall.

- index.js registers five places. Only **Swim, Swim, Zoom!** is available.
- game.js builds the bubbles and asks PlayWall to open the selected ride.
  The board parks during play. PlayWall handles loading, retry, return and disposal.
- selection.js anchors the row to the initial eye position. Swipe tests use the
  wall’s filtered SDK palm, fingertip and controller samples so they work with
  the existing ring exclusion and cover motion between frames. No new XR listeners.
- To add a world, create a self-contained game folder with a unique ID and
  `board: 'boombox-run'`, a unique order from 2 to 5, a title, icon and preview.
  Use a lightweight procedural preview. Keep game logic and assets behind
  `load: () => import('./game.js')`. The board discovers and lays out the rides.
- The [first adventure](../swim-swim-zoom/HANDOFF.md) owns the song, fish and tests.
  See its [Quest checklist](../swim-swim-zoom/PLAY-REVIEW.md) for a complete run.

On hardware, check seated reach and one-handed return before adding more worlds.
