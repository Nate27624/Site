// Diagnostic Canvas reference adapter for grouped native avatar commands.
// Not a GPU fallback, never used inside the GPU draw loop. Native c75 depth
// painter supplies exact source-in/coverage semantics for independent parity.
import {createDepthPainter} from "./depth-occlusion.js";
import {paintOrderedCommands} from "./gpu-command-stream.js";
export function createDepthCommandOracle(data,makeScratch){
 const painter=createDepthPainter(data,makeScratch);
 return {draw(ctx,sprites,commands,project){
  for(const c of commands){
   if(c.kind!=="avatar-depth"){paintOrderedCommands(ctx,sprites,[c]);continue;}
   const projection={scaleX:project[0],scaleY:project[1],offsetX:project[2],offsetY:project[3],unit:c.unit,skipDesk:!!c.flags?.skipDesk,skipBag:!!c.flags?.skipBag,puppyDepth:c.flags?.puppyDepth};
   const paint=g=>paintOrderedCommands(g,sprites,c.commands);
   if(!painter.draw(ctx,c.point,projection,paint,c.multi))paint(ctx);
  }
 },release:()=>painter.release(),snapshot:()=>painter.snapshot()};
}
