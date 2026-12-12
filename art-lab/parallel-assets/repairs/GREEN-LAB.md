# Greenhouse and laboratory — first reconstruction
Native source: 1670×941 house-clean-v1.png, blob 509a091455ee5793f4953cdd67c9f688a36d6a18.
| Asset | x,y | Size | Replacement pixels |
|---|---|---|---|
| greenhouse-bed.png | 1220,220 | 400×115 | 10453 |
| lab-reactor.png | 1025,695 | 80×75 | 3138 |
| lab-screens.png | 1105,680 | 165×100 | 3344 |

Binary alpha patches. All pixels outside each mask are unchanged. Two interior greenhouse bays are partly cleared; glass color and soil are estimated. Remaining vegetation near rail, outer bed and roof vines is intentional; some interior fruit/leaves remain at boundaries, so place replacement sprites over the repaired bays before judging. Do not present this as a fully empty greenhouse. Fixed glass posts and front rail are retained where traced; independent foreground frame remains future work.

The reactor patch replaces the bright interior with sampled dark rear wall, leaving fixed rings, plinth and floor glow; seams and residual cyan edges are visible. Overlay an independently animated core at the original cylinder coordinates. Four central lab screen faces are darkened, preserving frames and shelves; thin residual edge pixels remain. Add screen sprites within those faces. Workbench props, side monitors and server racks are unchanged; rejected workbench repair not committed.

Layer order: base → patches → plant sprites or reactor/screen animation → separate foreground rails/structural frame where overlapping. Do not enable legacy baked-object animation simultaneously. Review each patch individually; keep homepage unchanged until acceptance. Generated greenhouse concept was not registered to source and was not used as the actual patch.