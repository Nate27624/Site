// Source-pixel dimensions and fallback generation strategy for the registered
// immutable house furniture. Placement/rotation/depth are separate scene data.
export const FURNITURE_SPECS=Object.freeze([
 {"id":"kitchen","width":900,"height":730,"prepared":false,"source":"direct"},
 {"id":"rug","width":490,"height":159,"prepared":false,"source":"direct"},
 {"id":"sofa","width":878,"height":346,"prepared":true,"source":"concept"},
 {"id":"coffee-table","width":300,"height":216,"prepared":true,"source":"clean-table"},
 {"id":"workstation","width":953,"height":406,"prepared":true,"source":"concept"},
 {"id":"desk-monitors","width":771,"height":287,"prepared":false,"source":"direct"},
 {"id":"desk-chair","width":279,"height":384,"prepared":true,"source":"accent"},
 {"id":"potted-plant","width":89,"height":100,"prepared":false,"source":"direct"},
 {"id":"blossom-tree","width":260,"height":241,"prepared":false,"source":"direct"},
 {"id":"koi-pond","width":330,"height":230,"prepared":false,"source":"direct"},
 {"id":"stair-rail-left","width":190,"height":236,"prepared":true,"source":"joined-stair"},
 {"id":"stair-rail-right","width":150,"height":211,"prepared":false,"source":"direct"},
 {"id":"terrace-fence","width":648,"height":269,"prepared":false,"source":"direct"},
 {"id":"rocket","width":473,"height":166,"prepared":false,"source":"direct"},
].map(Object.freeze));
export const PREPARED_FURNITURE=Object.freeze(FURNITURE_SPECS.filter(spec=>spec.prepared).map(spec=>spec.id));
