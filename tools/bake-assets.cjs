const {chromium}=require('playwright');
const fs=require('node:fs/promises');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto(process.env.SITE_URL||'http://127.0.0.1:8000/?v=147');
 await page.waitForFunction(()=>['sofa','workstation','desk-chair'].every(id=>{const im=document.getElementById('layered-'+id);return im?.complete&&im.naturalWidth>0&&!im.hidden})&&document.getElementById('layered-stage')?.realmBakedFrames?.length===108,{},{timeout:120000});
 const assets=await page.evaluate(async()=>{const stage=document.getElementById('layered-stage');const entries=['sofa','workstation','desk-chair'].map(id=>[id+'.png',document.getElementById('layered-'+id).src]);stage.realmBakedFrames.forEach((src,i)=>entries.push(['tree-'+String(i).padStart(3,'0')+'.png',src]));return Promise.all(entries.map(async([name,src])=>{const blob=await(await fetch(src)).blob();const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob)});return {name,data}}))});
 const dir='assets/layered/baked-v1';await fs.mkdir(dir,{recursive:true});for(const {name,data} of assets)await fs.writeFile(dir+'/'+name,Buffer.from(data,'base64'));await fs.writeFile(dir+'/tree-manifest.json',JSON.stringify({frames:108}));console.log('Baked '+assets.length+' lossless assets');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
