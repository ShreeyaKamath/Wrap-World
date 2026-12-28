# Release checklist

- [ ] Run `npm ci`, `npm test` and `npm run build`. Review campaign and daily solver results.
- [ ] Serve the build under a nested path and check the manifest, worker, relative links and 3D assets.
- [ ] Open the game online, wait for offline setup, disconnect, reload and complete a move. Install a changed build and confirm updates wait until Home. Simulate a failed install and confirm the previous version still plays.
- [ ] On a notched phone, check portrait, landscape, safe-area controls, keyboard zoom behavior, tap paths and swipe. Confirm a quick swipe moves the piece without scrolling the page.
- [ ] Follow the [screen reader checklist](A11Y.md) on NVDA and VoiceOver.
- [ ] Start with a fresh profile for the human onboarding test. Start a stopwatch when the player sees Home. Give no control hints. Stop at the first cylinder wrap and record the elapsed time and where the player hesitated.
- [ ] Copy a campaign result and a daily result. Paste both into a plain-text editor. Verify the board, moves and stars are correct and no personal data is included.
- [ ] Verify the installed app opens in standalone mode and inspect the network log for unexpected requests.
- [ ] Review the [M7 evidence](M7-NOTES.md) and unresolved real-device checks before manually dispatching the Pages deployment on main.
