// A background tab must not allocate decoded world artwork or a large backing
// before the first real foreground activation. The event is browser-owned.
export function waitUntilVisible(doc){
  if(!doc.hidden)return Promise.resolve(false);
  return new Promise(resolve=>{
    const check=()=>{
      if(doc.hidden)return;
      doc.removeEventListener('visibilitychange',check);
      resolve(true);
    };
    doc.addEventListener('visibilitychange',check);
    check();
  });
}
