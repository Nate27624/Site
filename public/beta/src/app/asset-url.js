// Module-relative roots work in the homepage and diagnostic labs, including
// GitHub Pages hosted at a repository subpath. Content hashes only change
// when the specific asset changes, not every time JavaScript is rebuilt.
const assetRoot=new URL("../../assets/",import.meta.url);
const hashes=globalThis.realmAssetVersions||{};
export function assetUrl(name,fallbackVersion=null){
 const relative=name.replace(/^assets\//,'');
 const url=new URL(relative,assetRoot);
 const revision=hashes[url.pathname.slice(assetRoot.pathname.length)]||fallbackVersion;
 if(revision)url.searchParams.set('v',revision);
 return url.href;
}
