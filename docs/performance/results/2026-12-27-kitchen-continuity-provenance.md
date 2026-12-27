# Kitchen ambient timing cache provenance

The candidate adjusts only the animation scheduling in bistro and legacy
kitchen motion. Native masonry was rebuilt under identical Chromium 156
conditions from the integration baseline and this candidate, in both
normal and reduced motion per the existing bake tool. Both yielded
byte-identical PNGs (SHA-256 e3644edd6096796fce34d4cac72992102643e030baa5b5933608cdded860611a),
identical 628×433 dimensions and portal pin. The original checked-in
masonry PNG (a0ff0605d44da810b1018e986beb60e3a548496057d8f361c1a56856b6d21096)
was produced under the earlier browser: comparison against this fresh
base/candidate bake shows exactly one pixel with one alpha-bit difference,
all other pixels and coordinates identical. Keep the original verified
art bytes/hash and change only the source digest; do not substitute binary
assets or weaken the integrity check. The native presentation pack rebake
was byte-identical to the checked-in pack. Both updated provenance checks
passed. Animation behavior and performance still require exact staged QA.
