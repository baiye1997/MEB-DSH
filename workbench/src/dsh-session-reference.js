// DSH 0.3 keeps a Session alive only while an explicit reference exists.
// Keep the acquisition/release rules independent from React so they can be tested directly.
export function createSessionReferenceKeeper(sessions,{source='mebWorkbench',onError}={}){
 let current=null;
 const release=()=>{
  const held=current;current=null;
  if(held)try{held.reference.release();}catch{}
 };
 const acquire=id=>{
  if(!sessions||!id)return null;
  if(current?.sessionId===id)return current.binding;
  release();
  try{
   const reference=sessions.retain(id,{source}),binding=reference.binding;
   current={sessionId:id,reference,binding};
   Promise.resolve(reference.ready).catch(error=>{
    if(current?.reference===reference)onError?.('会话未能打开：'+(error?.message||String(error)));
   });
   return binding;
  }catch(error){
   onError?.('无法打开项目会话：'+(error?.message||String(error)));
   return null;
  }
 };
 return {
  acquire,
  release,
  get binding(){return current?.binding||null;},
  get sessionId(){return current?.sessionId||'';}
 };
}
