/** Statically catch unresolved identifiers during room extraction.
 * Only the modern ES modules are checked; the old diagnostic renderer
 * intentionally exposes classic-script globals to its legacy tests.
 */
const fs = require("node:fs");
const path = require("node:path");
const acorn = require("acorn");
const scope = require("eslint-scope");

const allowed = new Set((
  "Array ArrayBuffer Blob Boolean CSS Date DOMMatrix DOMPoint Error Event EventTarget " +
  "CustomEvent Float32Array HTMLElement HTMLCanvasElement HTMLImageElement HTMLInputElement " +
  "Image ImageData JSON Map Math MutationObserver Number Object Option Path2D PerformanceObserver " +
  "Promise RegExp ResizeObserver Set String Symbol TextDecoder TextEncoder TypeError URL URLSearchParams " +
  "Uint8Array Uint8ClampedArray Uint16Array WeakMap WeakSet Window window document globalThis " +
  "localStorage sessionStorage navigator location matchMedia performance requestAnimationFrame " +
  "cancelAnimationFrame requestIdleCallback cancelIdleCallback setTimeout clearTimeout setInterval " +
  "clearInterval innerWidth innerHeight devicePixelRatio getComputedStyle console fetch AudioContext " +
  "PointerEvent MouseEvent Element parseInt parseFloat undefined Infinity NaN structuredClone"
).split(/\s+/));

let modules=0,issues=0;
function scan(dir) {
  for(const item of fs.readdirSync(dir,{withFileTypes:true})) {
    const file=path.join(dir,item.name);
    if(item.isDirectory())scan(file);
    else if(item.name.endsWith(".js")) {
      modules++;
      const source=fs.readFileSync(file,"utf8");
      const ast=acorn.parse(source,{ecmaVersion:"latest",sourceType:"module",ranges:true,locations:true});
      const manager=scope.analyze(ast,{ecmaVersion:2023,sourceType:"module"});
      const seen=new Set();
      for(const {identifier} of manager.globalScope.through) {
        if(allowed.has(identifier.name)||seen.has(identifier.name))continue;
        seen.add(identifier.name);issues++;
        console.error(`${file}:${identifier.loc.start.line}: undeclared identifier '${identifier.name}'`);
      }
    }
  }
}
scan(path.resolve(__dirname,"../src"));
console.log(`Checked ${modules} modern modules; ${issues} unresolved identifiers.`);
process.exitCode=issues?1:0;
