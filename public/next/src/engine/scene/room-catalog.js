// Room ownership for registered visual entities. This does not determine draw
// order or click geometry: those remain authored independently of ownership.
export const ROOM_VISUAL_IDS=Object.freeze({
  architecture:Object.freeze(["deck-underside","stair-lamp","balcony-light","balcony-palm"]),
  exterior:Object.freeze(["windmill","west-isle","sky-city","east-isle","sakura-isle","thruster"]),
  greenhouse:Object.freeze(["garden-glass","garden-lamps","tomato-bed","herb-bed","garden-vines","garden-carpet","garden-table","tea-light","garden-blooms","garden-trail","reading-chair"]),
  kitchen:Object.freeze(["portal-return","sun-banner"]),
  library:Object.freeze(["library-arch","library-recess","library-ivy","library-vine","reading-lamp","observatory-library","library-east","lectern","open-journal","library-dust"]),
  lounge:Object.freeze(["console-shadow","media-console","lounge-media-bay","lounge-wii-console","lounge-snes-console","mountain-screen","lounge-beanbag","napping-cat","cat-dreams","lounge-books","table-light"]),
  mailbox:Object.freeze(["mail-post","mail-garden","mailbox","mail-door","mail-flag","mail-letter"]),
  observatory:Object.freeze(["dome-lights","dome-crown","dome-harness","observatory-rail","star-dial","orrery","star-beam","star-projector","brass-scope"]),
  pond:Object.freeze(["pond-lamp","pond-balustrade","pond-frog","water","pond-bank-weathering","cherry-soil","cherry-soil-apron","tree-roots","pond-turtle","pond-petals","petals"]),
  study:Object.freeze(["study-lamp","desk-lamp","desk-keys","study-books","desk-mug","wall-vault","crystal-cabinet","cabinet-drawer-0","cabinet-drawer-1","cabinet-globe","study-balustrade","study-palm","gallery-print","hanging-pot","desk-keyboard-left","study-rug","monitor-glow","desk-succulent","portrait"]),
  workshop:Object.freeze(["lab-lining","lab-mat","server-rack","lab-shelf","lab-vials","lab-displays","lab-scope","lab-core","lab-bin","lab-shadow","lab-drawers","lab-bench","lab-tools","lab-ivy","lab-gear","lab-planter","lab-puppy"]),
});
const roomsById=new Map();
for (const [room,ids] of Object.entries(ROOM_VISUAL_IDS)) {
  for(const id of ids) {
    if(roomsById.has(id))throw new Error("Visual belongs to more than one room: "+id);
    roomsById.set(id,room);
  }
}
export function roomForVisual(id) {
  const room=roomsById.get(id);
  if(!room)throw new Error("Visual has no room owner: "+id);
  return room;
}
