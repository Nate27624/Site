import {canvas2D} from '../../engine/render/canvas-context.js';
import {extendDeckStone} from './deck-stone-texture.js';

// The exact original stone extrapolation, shared by the offline bake
// and the diagnostic/failed-resource native fallback.
export function paintDeckExtension(original){
 const W=377,H=46,tile=document.createElement('canvas');tile.width=W;tile.height=20;
 const painter=canvas2D(tile,{willReadFrequently:true});
 painter.drawImage(original,605,736,W,20,0,0,W,20);
 const stone=painter.getImageData(0,0,W,20).data;
 tile.height=H;const ext=painter.createImageData(W,H);
 extendDeckStone(stone,ext.data);painter.putImageData(ext,0,0);
 return tile;
}
