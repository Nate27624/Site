import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, access, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const checker=path.join(root,'tools/check_module_graph.mjs');
const builder=path.join(root,'tools/build_runtime.mjs');
const tmp=await mkdtemp(path.join(tmpdir(),'realm-input-integrity-'));
const run=(script,...args)=>spawnSync(process.execPath,[script,...args],{encoding:'utf8',cwd:root});
const put=async(rel,value)=>{const name=path.join(tmp,rel);await mkdir(path.dirname(name),{recursive:true});await writeFile(name,value);};
const noOutput=async rel=>assert.rejects(access(path.join(tmp,rel)));
try{
 const entry='src/app/main.js',extra='src/app/unlisted-build-source.js';
 const version='abcdef123456',main='src/app/main.'+version+'.js';
 await put('tools/runtime-files.json',JSON.stringify([entry]));
 await put(entry,'import "./unlisted-build-source.js";');
 await put(extra,'globalThis.__unlistedBuildProof=1;');
 let result=run(checker,'--root',tmp);
 assert.notEqual(result.status,0);assert.match(result.stderr,/modern source missing from production allowlist/);
 // The production bundler itself refuses an unlisted dependency even
 // when it physically exists in a fabricated staging directory.
 result=run(builder,tmp,version);
 assert.notEqual(result.status,0);assert.match(result.stderr,/Unlisted staged bundle input: src\/app\/unlisted-build-source.js/);
 await noOutput(main);
 // Staged bundling must not look in the checkout for missing source.
 // runtime-options.js is present in the real checkout but omitted here.
 await put(entry,'import "./runtime-options.js";');
 result=run(builder,tmp,version);
 assert.notEqual(result.status,0);assert.match(result.stderr,/Could not resolve ".\/runtime-options.js"/);await noOutput(main);
 // The source checker accepts the same exact declared graph when listed.
 await put(entry,'import "./unlisted-build-source.js";');
 await put('tools/runtime-files.json',JSON.stringify([entry,extra]));
 result=run(checker,'--root',tmp);assert.equal(result.status,0,result.stderr);
 // Prove valid staging uses the staged bytes instead of checkout main.js.
 // The real project's manifest includes runtime-options.js and foundation.css.
 await put(entry,'import {value} from "./runtime-options.js";globalThis.__stagedInputProof=value;');
 await put('src/app/runtime-options.js','export const value="staged-test-source";');
 await put('asset-versions.json','{}');
 await put('asset-alpha-bounds.json','{}');
 await put('src/styles/foundation.css','body{color:red}');
 await put('index.html','<html lang="en"><head><link rel="stylesheet" href="src/styles/foundation.css"></head><body><script type="module" src="src/app/main.js"></script></body></html>');
 result=spawnSync(process.execPath,[builder,tmp,version,'--manifest-stdin'],{
  cwd:root,encoding:'utf8',input:JSON.stringify([entry,'src/app/runtime-options.js','src/styles/foundation.css'])});
 assert.equal(result.status,0,result.stderr);
 const bundle=await readFile(path.join(tmp,main),'utf8');
 assert.match(bundle,/__stagedInputProof/);assert.match(bundle,/staged-test-source/);
 assert.doesNotMatch(bundle,/__unlistedBuildProof/);
 await mkdir(path.join(tmp,'tests'),{recursive:true});
 const py=spawnSync('python',['-c',[
  'import sys',
  'from pathlib import Path',
  'sys.path.insert(0,sys.argv[1])',
  'import run_tests',
  'run_tests.ROOT=Path(sys.argv[2])',
  'before=run_tests.fingerprint()',
  'p=run_tests.ROOT/"src/app/unlisted-for-resume.js"',
  'p.write_text("export const changed=1")',
  'assert before!=run_tests.fingerprint()',
  'before=run_tests.fingerprint()',
  'p.write_text("export const changed=2")',
  'assert before!=run_tests.fingerprint()'
 ].join('\n'),path.join(root,'tools'),tmp],{cwd:root,encoding:'utf8'});
 assert.equal(py.status,0,py.stderr);
 console.log('Graph and staged bundle reject undeclared or missing imports; exact stage bytes and test-resume fingerprints verified.');
}finally{await rm(tmp,{recursive:true,force:true});}
