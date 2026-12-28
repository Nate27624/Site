/** Produce diagnostic source-map metadata without altering the shipped JS. */
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const [root,out]=process.argv.slice(2),dest=path.resolve(root),dir=path.resolve(out);
const info=JSON.parse(await readFile(path.join(dest,'build-info.json'),'utf8'));
const actual=await readFile(path.join(dest,info.main));
const result=await build({absWorkingDir:dest,entryPoints:['src/app/main.js'],outfile:path.join(dest,info.main),bundle:true,format:'esm',target:'es2022',platform:'browser',minify:true,legalComments:'eof',sourcemap:'external',sourcesContent:false,logLevel:'warning',write:false});
const produced=result.outputFiles.find(f=>f.path.endsWith('.js')),map=result.outputFiles.find(f=>f.path.endsWith('.map'));
const sha=b=>createHash('sha256').update(b).digest('hex');
if(!produced||!map||sha(produced.contents)!==sha(actual))throw Error('Diagnostic map is not for the exact production bytes');
await mkdir(dir,{recursive:true});
await writeFile(path.join(dir,'production.js.map'),map.contents);
await writeFile(path.join(dir,'source-map-proof.json'),JSON.stringify({revision:info.revision,main:info.main,sha256:sha(actual)},null,2)+'\n');
console.log('Diagnostic map matches exact shipped JS',info.revision,sha(actual));
