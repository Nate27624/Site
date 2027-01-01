// Explicit supplemental immutable provenance, never a default manifest rewrite.
const F=Object.freeze;
export const PORTAL_THRESHOLD_CLEAN=F({destination:"test/private/portal-threshold/house-3.webp",sha256:"e9b11e655f0562c4eb824c5854563a7a138e2462277b47ab3128cc68bf4d6131",bytes:142496,dimensions:F([956,650])});
export const PORTAL_THRESHOLD_FOREGROUND=F({destination:"test/private/portal-threshold/threshold-original-foreground-1.webp",sha256:"08029f68eae03fab9a43144b02ce0932525dc4b2a892df9d5ed5649e78d72503",bytes:842,dimensions:F([223,124])});
export function portalThresholdPlateRow(row){
 if(row?.destination!=="test/house-3.webp"||row.sha256!=="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"||row.dimensions?.join(",")!=="956,650")throw Error("Private portal threshold original plate seal");
 return PORTAL_THRESHOLD_CLEAN;
}
