# Fold Atlas player copy

This review sheet covers the active Fold Atlas campaign. Words in braces are filled in during play.

## First crossing

- Help Mochi find a way home through maps sewn together at the edges.
- A topology puzzle starts with a simple question: where does this edge lead?
- Move right onto the beacon.
- Step off the left edge to reach the beacon on the right.
- Step off the top edge to cross the torus.

## Cues, hints, and feedback

- Guide Mochi to the beacon.
- Your echo lags three steps. Let it stand on the outlined plate to open the lock.
- Cross the twisted thread and check which hand your glove shows.
- Test the edges, then name the surface before moving.
- Return to your starting tile with a reversed glove or a non-contractible loop, then find the beacon.
- Make {count} {direction} laps and return to your start before the beacon.
- Take two laps around the striped side seam, return to the start, then reach the beacon.
- Re-stitch into a {surface}, then reach the beacon. Your echo must hold the outlined plate.
- Reach the beacon where its beam can cross the seam to the receiver.
- Look for an open tile leading toward the beacon.
- Match the letters on the sewn edges.
- A lap comes back to the starting tile.
- Try moving {direction}.
- Try this edit: {stitch}.
- No route from here. Try Undo or Restart.
- Follow the dotted route. Tap the beacon to take it.
- That way is blocked.
- Move undone.
- Mochi is at column {column}, row {row}.
- Wrapped {side} to {side} through seam {label}. Mochi’s glove flipped.
- Mochi traced a {loop}.
- That surface predicts {result}. You observed {clue}. Try again.
- More than one surface fits. Try another edge probe before choosing.
- Correct: {surface}. The revealed stitch labels match the recorded landings.
- Beacon reached. {stars} of 3 stars. {moves} moves.

## Navigation, save, and recovery

- Continue · Atlas · Field guide · Stats · Settings · About · Legacy archive
- Daily chart · Offline preset · Recommended next · Preview
- Pause · Resume · Restart · Return to atlas
- Map · Split · 3D view · Flatten · Refold · Back to map · Skip fold
- Copy result · Result copied. · Next board
- Import replaces your Fold Atlas progress and settings.
- To reset progress, type RESET to confirm.
- Save exported. · Save imported. · This file is not valid JSON. · This is not a supported Fold Atlas save.
- The saved game could not be read. A backup is available. · Restore backup
- Progress is available for this session. Browser storage is unavailable or full.
- The game hit a snag. You can keep playing with the paper map and sound off.
- Continue in simple mode · Copy diagnostics · Update available
- The update did not finish. Your current version is still available.

## Campaign lessons

In these lessons, winding counts how many times a route goes around a surface. A non-contractible loop is one you cannot shrink to a dot while staying on the surface. Winding parity tells you whether the lap count is odd or even.

An edge coordinate is a position along an edge. A generator is a basic loop you can repeat or combine with others. A quotient is the shape you get when you join the marked edges of a chart. A 3D embedding shows a shape in space without letting it pass through itself.

### Flat Land

- **flat-01** — A step moves between neighboring tiles.
- **flat-02** — An open edge ends the map.
- **flat-03** — A wall changes the shortest available route.
- **flat-04** — Two nearby tiles can be separated by a wall.
- **flat-05** — A route can turn while staying on a flat map.
- **flat-06** — Counting steps distinguishes routes that look equally long.
- **flat-07** — A doorway connects parts of the same map.
- **flat-08** — An open boundary never provides a shortcut.

### The Cylinder

- **cyl-01** — The right and left edges meet on a cylinder.
- **cyl-02** — A seam crossing can replace several ordinary steps.
- **cyl-03** — The two directions through a seam undo each other.
- **cyl-04** — An ordinary seam returns you in the same row.
- **cyl-05** — A wall beside one landing can send you to another row.
- **cyl-06** — A cylinder has two open boundary circles.
- **cyl-07** — Crossing back through the seam returns you to the original side.
- **cyl-08** — A straight beam keeps heading after crossing an ordinary seam.
- **cyl-09** — A loop around a cylinder cannot shrink to a point.
- **cyl-10** — A cylinder route can be traced across copies of the flat map.

### The Torus

- **tor-01** — A torus joins the top and bottom as well as the left and right.
- **tor-02** — A torus can wrap in either coordinate direction.
- **tor-03** — The better seam depends on your destination.
- **tor-04** — A return to the same tile can carry a nonzero winding.
- **tor-05** — A horizontal lap cannot be shrunk to a point.
- **tor-06** — Vertical winding is independent of horizontal winding.
- **tor-07** — Your echo follows the tiles you left three steps ago.
- **tor-08** — A past position can hold a plate while you move.
- **tor-09** — The plate releases when the echo moves on.
- **tor-10** — The beam returns in the same row on an ordinary seam.
- **tor-11** — A straight beam can cross a seam without changing direction.
- **tor-12** — Unrolling the torus shows where a seam-crossing beam will go.

### The Twist

- **twist-01** — A twisted seam reverses your handedness.
- **twist-02** — A mirrored glove opens a door marked for that hand.
- **twist-03** — A half twist reverses the order of landing tiles.
- **twist-04** — Crossing back through a twisted seam restores your handedness.
- **twist-05** — A handedness lock checks which way your glove faces.
- **twist-06** — Either direction through the same twisted seam flips the glove.
- **twist-07** — Two reversals restore your original handedness.
- **twist-08** — The beam arrives in the mirrored row after a twisted crossing.
- **twist-09** — A plate reads occupancy even when its traveller is mirrored.
- **twist-10** — A lap can return you to the same tile with a flipped glove.
- **twist-11** — Two laps restore the glove while still winding around the strip.
- **twist-12** — Handedness and winding measure different facts about a path.

### The Bottle

- **bottle-01** — A Klein bottle joins both pairs of edges and twists one.
- **bottle-02** — One of the Klein bottle's two seam pairs flips the traveller.
- **bottle-03** — A route on a closed surface can use an ordinary seam and a reversing seam.
- **bottle-04** — A beam carries its heading through a seam.
- **bottle-05** — A closed path with flipped handedness cannot shrink to a point.
- **bottle-06** — Two reversing laps on a Klein bottle keep a nonzero winding.
- **bottle-07** — An echo can occupy a tile on either side of a twisted seam.
- **bottle-08** — The projective plane pairs both axes with a twist.
- **bottle-09** — A beam on the projective plane lands at the reversed edge coordinate.
- **bottle-10** — A single projective-plane lap reverses handedness.
- **bottle-11** — Two laps around the projective generator cancel in its winding parity.
- **bottle-12** — A projective seam can return a straight beam to the opposite side of the chart.

### The Stitcher

- **stitch-01** — Sewing the open sides of a cylinder can make a closed surface.
- **stitch-02** — An ordinary second join makes a torus.
- **stitch-03** — Reversing a seam changes its effect on handedness.
- **stitch-04** — One twisted pair and one ordinary pair make a Klein bottle.
- **stitch-05** — Undo can restore the previous quotient and return the stitch.
- **stitch-06** — You can walk before or after spending a stitch.
- **stitch-07** — Changing a seam changes which tiles become neighbors.
- **stitch-08** — A ray follows the new identifications after a stitch.
- **stitch-09** — A new connection gives your echo a route across the map.
- **stitch-10** — Closing and twisting a pair are different edits.
- **stitch-11** — Two edits can turn a cylinder into a Klein bottle.
- **stitch-12** — Twisting both pairs of a closed chart changes the quotient again.

### Cartographer’s Exam

- **exam-01** — A cylinder has one joined pair of edges and one open pair.
- **exam-02** — A torus has two ordinary joins.
- **exam-03** — A Möbius strip has one twisted join and an open boundary.
- **exam-04** — A Klein bottle has one ordinary join and one twisted join.
- **exam-05** — Two twisted joins distinguish the projective plane in this atlas.
- **exam-06** — A useful probe separates surfaces that agree on other crossings.

## Field Guide

### Plane

The chart is a flat disk with an open boundary. No edge takes you back into the map.

Gluing word `. . . .` · Euler characteristic 1 · Orientable

### Cylinder

Join left to right without a twist. The top and bottom edges stay open, like the ends of a tube.

Gluing word `. a . a^-1` · Euler characteristic 0 · Orientable

### Torus

Both edge pairs are sewn without twists. You can make two independent laps and return with the same glove.

Gluing word `a b a^-1 b^-1` · Euler characteristic 0 · Orientable

### Möbius strip

Join one pair with a half twist. One lap along the middle brings you back with the opposite glove.

Gluing word `. a . a` · Euler characteristic 0 · Non-orientable

### Klein bottle

Both pairs are joined, and one is twisted. A drawing in 3D must pass through itself. That intersection is not a seam.

Gluing word `a b a^-1 b` · Euler characteristic 0 · Non-orientable

### Projective plane

Both pairs reverse their edge coordinates on this chart. Two laps of the same kind cancel. This stitched diagram shows the joins without claiming a 3D embedding.

Gluing word `a b a b` · Euler characteristic 1 · Non-orientable

### Sphere

Join the two arcs of a two-sided chart, matching the poles at the tips. There is no boundary and no twist.

Gluing word `a a^-1 (digon)` · Euler characteristic 2 · Orientable

### Glossary

- **Seam** — An edge you cross to arrive at a matched edge.
- **Gluing word** — A list of edge labels in order. Matching letters are sewn together, and their signs say how.
- **Handedness** — Which glove fits your traveller. Some seams swap left and right.
- **Loop** — A route that ends where it started. Some loops can shrink to a dot while staying on the surface.
- **Geodesic** — A route that keeps going as straight as it can on the surface.
- **Euler characteristic** — Vertices minus edges plus faces, counting joined parts only once. The result helps identify a surface.
