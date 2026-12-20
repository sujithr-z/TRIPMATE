# TripMate 3D Diorama Models (`.glb`)

Place Draco-compressed `.glb` dioramas exported from Blender + Blosm + Trellis2 here, named by lowercase stop slug:

- `kochi.glb`
- `varkala.glb`
- `alleppey.glb`

`DestinationScene.tsx` automatically loads `/models/<slug>.glb` when present, and falls back to the labeled **Illustrative 3D preview** when a file is not yet available.
