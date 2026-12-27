/** Bundle modern homepage modules and styles without changing dev paths.
 * Legacy diagnostic pages retain their allowlisted source modules.
 */
import {build} from "esbuild";
import {readFile,writeFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const [output,revision,manifestSource]=process.argv.slice(2);
if(!output||!/^[a-f0-9]{12}$/.test(revision||""))throw new Error("Expected output directory and build identifier");
const dest=path.resolve(output),main=`src/app/main.${revision}.js`,style=`src/styles/site.${revision}.css`;
// Bundle the staged, fingerprinted files rather than silently importing
// an unlisted checkout module. Independently validate the actual graph
// before writing any output, including imports outside the staged tree.
let manifestText;
if(manifestSource==="--manifest-stdin"){
 process.stdin.setEncoding("utf8");manifestText="";
 for await(const chunk of process.stdin)manifestText+=chunk;
}else{
 if(manifestSource)throw new Error("Unknown manifest source: "+manifestSource);
 manifestText=await readFile(path.join(root,"tools/runtime-files.json"),"utf8");
}
const allowlist=new Set(JSON.parse(manifestText));
const bundle=await build({
 absWorkingDir:dest,entryPoints:["src/app/main.js"],outfile:path.join(dest,main),
 bundle:true,format:"esm",target:"es2022",platform:"browser",
 minify:true,legalComments:"eof",sourcemap:false,logLevel:"warning",
 metafile:true,write:false
});
for(const input of Object.keys(bundle.metafile.inputs)){
 const relative=path.relative(dest,path.resolve(dest,input)).split(path.sep).join("/");
 if(!allowlist.has(relative))throw new Error("Unlisted staged bundle input: "+relative);
}
for(const file of bundle.outputFiles)await writeFile(file.path,file.contents);
const page=path.join(dest,"index.html");
let html=await readFile(page,"utf8");
const assetVersions=JSON.parse(await readFile(path.join(dest,"asset-versions.json"),"utf8"));
const alphaBounds=JSON.parse(await readFile(path.join(dest,"asset-alpha-bounds.json"),"utf8"));
const hashedAsset=url=>{
 const name=url.split("?")[0].slice("assets/".length);
 const hash=assetVersions[name];
 return hash?"assets/"+name+"?v="+hash:url;
};
// src/href literals are discovered before modules execute, so use the same
// per-content URLs as the module resolver. Preserve lazy data-src attributes.
html=html.replace(/(\s(?:src|href)=")(assets\/[^"]+)"/g,(_,prefix,url)=>prefix+hashedAsset(url)+'"');
const versions=JSON.stringify(assetVersions).replace(/</g,"\\u003c");
const alphaMetadata=JSON.stringify(alphaBounds).replace(/</g,"\\u003c");
html=html.replace("<head>","<head><script>globalThis.realmAssetVersions=Object.freeze("+versions+");globalThis.realmAssetAlphaBounds=Object.freeze("+alphaMetadata+");</script>");
const styles=[...html.matchAll(/<link rel="stylesheet" href="(src\/styles\/[^"]+)">/g)];
if(!styles.length)throw new Error("Homepage has no registered styles");
const css=[];
for(const [,url] of styles){
 const rel=url.split("?")[0];
 const source=await readFile(path.join(dest,rel),"utf8");
 css.push(source.replace(/url\((["']?)(\.\.\/\.\.\/assets\/[^)"']+)\1\)/g,
  (_,quote,url)=>"url("+quote+"../../"+hashedAsset(url.slice(6))+quote+")"));
}
await writeFile(path.join(dest,style),css.join("\n"));
let first=true;
html=html.replace(/<link rel="stylesheet" href="src\/styles\/[^"]+">/g,()=>{
 if(!first)return "";
 first=false;
 return `<link rel="stylesheet" href="${style}">`;
});
// Preserve every small classic script's parser-order execution, but do not
// issue separate network requests between first paint and the module entry.
for(const match of [...html.matchAll(/<script src="(src\/app\/[^"]+\.js)(?:\?[^"]*)?"><\/script>/g)]){
 let source=await readFile(path.join(dest,match[1]),"utf8");
 // This literal dynamic import is source-relative in development. Inlining
 // moves its base URL to the homepage, so keep the same module explicit and
 // versioned without a separate parser-blocking request.
 if(match[1]==="src/app/measure-loader.js")source=source.replace("import('./device-measurement.js')","import('./src/app/device-measurement.js?v="+revision+"')");
 if(/<\/script/i.test(source))throw new Error("Unsafe inline script boundary: "+match[1]);
 html=html.replace(match[0],`<script>\n${source}\n</script>`);
}
const entry=/<script type="module" src="src\/app\/main\.js(?:\?[^"]*)?"><\/script>/;
if(!entry.test(html))throw new Error("Homepage module entry is missing");
html=html.replace(entry,`<script type="module" src="${main}"></script>`);
html=html.replace('<html lang="en">',`<html lang="en" data-realm-build="${revision}">`);
// A preload discovered in head overlaps bundle download with image/CSS fetch.
html=html.replace("</head>",`<link rel="modulepreload" href="${main}"></head>`);
await writeFile(page,html);
await writeFile(path.join(dest,"build-info.json"),JSON.stringify({revision,main,style},null,2)+"\n");
console.log(`Built production module and stylesheet ${revision}`);
