# Scene inventory (foundation branch)

Real-art reduced-motion desktop capture at 1344 × 756, December 22, 2026.

The room compositor registered **105 visual definitions**, including 101 independently placed boxes and 4 host-linked effects. The complete stage had 302 canvas/image nodes (191 shown at this instant), 18 accessible stage interaction controls, and 128 kitchen sprite parts. Node counts are workload proxies, not FPS. The actual scene includes additional UI shadow-root controls and legacy diagnostic routes.

## Registered visual ownership

Room ownership is distinct from authored draw order. The room catalog now validates ownership by ID; future modules can move the behavior without reordering visual layers.

### Architecture (4)

`deck-underside`, `stair-lamp`, `balcony-light`, `balcony-palm`

### Exterior (6)

`windmill`, `west-isle`, `sky-city`, `east-isle`, `sakura-isle`, `thruster`

### Greenhouse (11)

`garden-glass`, `garden-lamps`, `tomato-bed`, `herb-bed`, `garden-vines`, `garden-carpet`, `garden-table`, `tea-light`, `garden-blooms`, `garden-trail`, `reading-chair`

### Kitchen (2)

`portal-return`, `sun-banner`

### Library (10)

`library-arch`, `library-recess`, `library-ivy`, `library-vine`, `reading-lamp`, `observatory-library`, `library-east`, `lectern`, `open-journal`, `library-dust`

### Lounge (10)

`console-shadow`, `media-console`, `lounge-media-bay`, `lounge-wii-console`, `lounge-snes-console`, `mountain-screen`, `lounge-beanbag`, `napping-cat`, `lounge-books`, `table-light`

### Mailbox (6)

`mail-post`, `mail-garden`, `mailbox`, `mail-door`, `mail-flag`, `mail-letter`

### Observatory (9)

`dome-lights`, `dome-crown`, `dome-harness`, `observatory-rail`, `star-dial`, `orrery`, `star-beam`, `star-projector`, `brass-scope`

### Pond (11)

`pond-lamp`, `pond-balustrade`, `pond-frog`, `water`, `pond-bank-weathering`, `cherry-soil`, `cherry-soil-apron`, `tree-roots`, `pond-turtle`, `pond-petals`, `petals`

### Study (19)

`study-lamp`, `desk-lamp`, `desk-keys`, `study-books`, `desk-mug`, `wall-vault`, `crystal-cabinet`, `cabinet-drawer-0`, `cabinet-drawer-1`, `cabinet-globe`, `study-balustrade`, `study-palm`, `gallery-print`, `hanging-pot`, `desk-keyboard-left`, `study-rug`, `monitor-glow`, `desk-succulent`, `portrait`

### Workshop (17)

`lab-lining`, `lab-mat`, `server-rack`, `lab-shelf`, `lab-vials`, `lab-displays`, `lab-scope`, `lab-core`, `lab-bin`, `lab-shadow`, `lab-drawers`, `lab-bench`, `lab-tools`, `lab-ivy`, `lab-gear`, `lab-planter`, `lab-puppy`

## Accessible stage interactions captured

- Sit on beanbag
- Sit on sofa
- Sit in desk chair
- Sit in greenhouse
- Toggle TV power
- Play guitar riff on left speaker
- Play guitar riff on right speaker
- Load Wii disc and play bowling
- Sit on kitchen stool 1
- Sit on kitchen stool 2
- Sit on kitchen stool 3
- Drink from the left coffee mug
- Drink from the right coffee mug
- Sit beside and pet the cat
- Open mailbox
- Make the pond frog jump into the water
- 3D printer status: Robot printing
- Toggle pond turtle meditation

Daily Dive, mailbox contents, navigation and other authored click regions require their own interaction tests. This list is not exhaustive.

To reproduce: `python tools/build_site.py` and `python tools/inventory_scene.py --root dist`.
