/** Validate modern runtime import boundaries before browser/build acceptance. */
import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parse} from 'acorn';
const defaultRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const [flag,alternate]=process.argv.slice(2);
if(flag&&(flag!=='--root'||!alternate||process.argv.length!==4))throw new Error('Usage: check_module_graph.mjs [--root DIRECTORY]');
const root=alternate?path.resolve(alternate):defaultRoot;
const manifest=new Set(JSON.parse(await readFile(path.join(root,'tools/runtime-files.json'),'utf8')));
async function files(dir){
 const entries=await readdir(path.join(root,dir),{withFileTypes:true});
 const out=[];
 for(const item of entries){
  const p=path.posix.join(dir,item.name);
  if(item.isDirectory())out.push(...await files(p));
  else if(p.endsWith('.js'))out.push(p);
 }
 return out.sort();
}
function dependencies(ast){
 const out=[];
 function walk(node){
  if(!node||typeof node!=='object')return;
  if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(node.type)&&node.source)out.push(node.source.value);
  if(node.type==='ImportExpression'){
   if(node.source.type!=='Literal'||typeof node.source.value!=='string')throw new Error('Nonliteral dynamic import cannot be validated against the runtime manifest');
   out.push(node.source.value);
  }
  for(const value of Object.values(node))if(typeof value==='object'){
   if(Array.isArray(value))value.forEach(walk);else walk(value);
  }
 }
 walk(ast);return out;
}
const runtime=await files('src'),all=new Set(runtime),edges=new Map(),errors=[];
for(const file of runtime){
 if(!manifest.has(file))errors.push(file+': modern source missing from production allowlist');
 const source=await readFile(path.join(root,file),'utf8');
 const imports=dependencies(parse(source,{sourceType:'module',ecmaVersion:'latest'}));
 const targets=[];
 for(const specifier of imports){
  if(!specifier.startsWith('./')&&!specifier.startsWith('../')){
   errors.push(file+': unexpected runtime package/absolute import '+specifier);continue;
  }
  if(/[?#]/.test(specifier))errors.push(file+': module import must not create a duplicate URL identity: '+specifier);
  const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),specifier.split(/[?#]/)[0]));
  if(!all.has(target)||!manifest.has(target)){errors.push(file+': missing/unstaged module '+target);continue;}
  const owner=file.match(/^src\/rooms\/([^/]+)/)?.[1],other=target.match(/^src\/rooms\/([^/]+)/)?.[1];
  if(owner&&other&&owner!==other)errors.push(file+': cross-room implementation dependency '+target);
  targets.push(target);
 }
 edges.set(file,targets);
}
const visiting=new Set(),visited=new Set();
function visit(file,stack){
 if(visiting.has(file)){errors.push('Import cycle: '+[...stack,file].join(' → '));return;}
 if(visited.has(file))return;
 visiting.add(file);
 for(const target of edges.get(file)||[])visit(target,[...stack,file]);
 visiting.delete(file);visited.add(file);
}
for(const file of runtime)visit(file,[]);
if(errors.length){for(const error of errors)console.error(error);process.exitCode=1;}
console.log('Validated '+runtime.length+' modern modules, '+[...edges.values()].reduce((n,e)=>n+e.length,0)+' local imports; '+errors.length+' graph errors.');
