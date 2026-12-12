# Design Bible v1.1

## Vision
A little life-simulation RPG that works exceptionally well as a website. Daily start page, public portfolio, personal blog, internet launcher and living virtual home. Design pillars: utility, warmth, exploration, playful autonomy, identity, discovery and longevity. No forced animation, audio, dialogue or customization.

## Art contract
Canonical reference: assets/reference/master-approved.png (verified in repository). Warm twilight colors, elevated three-quarter isometric cutaway, glass observatory, detailed cozy furniture, vegetation, layered architecture and calm cosmic scenery. Original retro RPG/life-simulation aesthetic. Avoid oversaturation, excessive gold and glow, generic cyberpunk, indistinct clutter and overwhelming brown. Maintain pixel scale, perspective, readable silhouettes and open walkways. Distinguish flattened concept from separable production art.

## World
| Area | Purpose and interactions |
|---|---|
| Lounge | Start page, search globe, sofa, cat, coffee, books |
| Kitchen | Chef robot, cooking, coffee maker, fridge |
| Observatory | Science, ideas, future, telescope, orrery |
| Workstation | Projects, professional experience, résumé |
| Greenhouse | Plant care, gardening robot, harvesting |
| Terrace and pond | Fish, waterfalls, relaxing micro-interactions |
| Basement lab | Technical demos, servers, experiments, maintenance |
| Portal | External links, fast travel |
| Future expansion | Blog/library, research/teaching, office, arcade |

## Inhabitants
Nate: relaxed, curious, witty host, occasional guide, independent activities. Visitor: click-to-move avatar, optional following and customization. Orbit: expressive companion, navigation and banter. Working robot names: Dusty cleaner, Sprout gardener, Byte maintenance, Courier delivery, Scribble archive, Atlas portals, Gizmo inventor, Bubbles window cleaning, Index search, Patch systems, Beacon notifications, unnamed chef. Cat and koi add quiet ambient life.

Data-driven states: idle, roam, work, social, guide, play, react and travel. Bounded actions, cooldowns and input priority. No interruptions while reading or searching. Real site events may manifest as book deliveries, release packages or new portals. Start with lightweight deterministic local logic, not LLM calls. Autonomous idle activities and optional play with visitor are core requirements.

## Navigation and dialogue
Direct routes, room map/fast travel, click-to-move, spatial transitions by stairs/doors/scroll. Search and key recruiter links available immediately. Meaningful click responses for nearly every recognizable object; static art can use hit regions. RPG text boxes, portraits, speech bubbles, optional typewriter effect; skippable, concise and humorous. Voice optional later. Mute and reduced-motion controls, keyboard accessibility, mobile alternative and semantic HTML routes.

## Engineering
Candidate frameworks: TypeScript, React/Next.js or simpler static framework; evaluate DOM layering, canvas and PixiJS. Data-driven room manifests, sprite atlas/anchors, walkable regions, occlusion masks, behavior logic, dialogue, hotspots and content registry. Keep public and private content separate; no secrets client-side. Prefer minimal backend, no mandatory paid services, test visibility/performance/accessibility. The first prototype uses dependency-free HTML/CSS/JS and a waypoint graph; final rendering framework and deployment remain undecided.

## Roadmap
Approved concept → clean plate candidate → Orbit prototype → cleaner prototype → one-room interactive slice → homepage search and portfolio/blog → additional rooms and idle play → polish and public deployment after approval.
