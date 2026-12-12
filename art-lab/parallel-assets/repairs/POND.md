# Pond and waterfall backing — pass 1

Source: house-clean-v1.png, 1670×941 native reference, blob 509a091455ee5793f4953cdd67c9f688a36d6a18. The original plate remains unchanged.

| File | x,y | Width × height | Opaque pixels |
|---|---|---|---|
| pond-fish.png | 300,680 | 190 × 65 | 2754 |
| pond-falls.png | 120,675 | 375 × 266 | 23308 |

Both PNGs use binary alpha; unchanged source pixels outside their masks are preserved. Fish patch replaces the two conspicuous orange-white koi and fins with inpainted blue water and sampled original texture. Original submerged small colored marks and lily pads remain; some subtle bright/blurred marks persist. Falls patch removes the two foreground waterfalls, reconstructing the exposed rim, cliff and sky from nearby source material. This is an experimental backing under a replacement waterfall sprite, NOT a finished clean standalone cliff. Visible seam/foam traces, duplicated vegetation and reconstructed rock contours need polish. The four distant waterfalls were not removed.

Integration: original plate → fish backing → bounded animated koi below separate foreground lily/plant silhouettes if available → waterfall backing only when both independent foreground falls are drawn → waterfall sprites anchored at their original spill edges, left approximately (155,685), right (445,765) → front plants/rail where needed. Keep baked waterfall effects disabled where replaced; avoid the additive legacy koi when showing independent swimmers. The two patches can be enabled independently. Do not erase the waterfall until a suitable animated replacement is present. Review via pond-review.html with individually switchable patches. Keep homepage unchanged. Greenhouse plant beds and basement machinery remain untouched.
