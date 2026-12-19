import test from 'node:test';
import assert from 'node:assert/strict';
import {createSessionReferenceKeeper} from './dsh-session-reference.js';

function fakeSessions(readyBySession={}){
 const calls=[],released=[];
 return {
  calls,released,
  retain(id,options){
   calls.push([id,options]);
   const binding={id,eventSource:{},session:{}};
   return {binding,ready:readyBySession[id]||Promise.resolve(binding),release(){released.push(id);}};
  }
 };
}

test('DSH 0.3 keeper retains the selected session and reuses its reference',()=>{
 const sessions=fakeSessions(),keeper=createSessionReferenceKeeper(sessions);
 const first=keeper.acquire('s1');
 assert.equal(first.id,'s1');
 assert.deepEqual(sessions.calls,[['s1',{source:'mebWorkbench'}]]);
 assert.equal(keeper.acquire('s1'),first);
 assert.equal(sessions.calls.length,1);
 assert.equal(keeper.binding,first);
});

test('switching assistant chats releases the old reference before retaining the new one',()=>{
 const sessions=fakeSessions(),keeper=createSessionReferenceKeeper(sessions);
 keeper.acquire('s1');
 const second=keeper.acquire('s2');
 assert.deepEqual(sessions.released,['s1']);
 assert.deepEqual(sessions.calls.map(call=>call[0]),['s1','s2']);
 assert.equal(keeper.sessionId,'s2');
 assert.equal(keeper.binding,second);
 keeper.release();
 assert.deepEqual(sessions.released,['s1','s2']);
 assert.equal(keeper.binding,null);
 assert.equal(keeper.sessionId,'');
});

test('retain and initial-open failures are reported without leaving a held reference',async()=>{
 const messages=[],sessions=fakeSessions();
 let keeper=createSessionReferenceKeeper({retain(){throw Error('unknown session')}},{onError:value=>messages.push(value)});
 assert.equal(keeper.acquire('missing'),null);
 assert.match(messages[0],/^无法打开项目会话：unknown session$/);
 assert.equal(keeper.binding,null);
 const rejected=Promise.reject(Error('open rejected'));
 rejected.catch(()=>{});
 keeper=createSessionReferenceKeeper({...sessions,retain(id,options){
  sessions.calls.push([id,options]);
  return {binding:{id},ready:rejected,release(){sessions.released.push(id);}};
 }},{onError:value=>messages.push(value)});
 assert.equal(keeper.acquire('s3').id,'s3');
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(messages[1],/^会话未能打开：open rejected$/);
 keeper.release();
 assert.deepEqual(sessions.released,['s3']);
});
