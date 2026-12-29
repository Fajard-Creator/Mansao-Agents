const assert=require('node:assert/strict'),session=require('./jarvis-run.cjs')
let state={state:'idle'},rev=0
const api=(args,body)=>{
 if(!body)return {sha:String(rev),content:Buffer.from(JSON.stringify(state)).toString('base64')}
 assert.equal(body.sha,String(rev++));state=JSON.parse(Buffer.from(body.content,'base64').toString())
}
for(const name of ['mansao','clareza','kleos']){
 const emit=session(name,'test',api)
 assert(emit('working'));assert.equal(state.project,name)
 assert(!session('mansao','code',api)('working'))
 assert(emit('working'));assert(emit('idle'));assert.equal(state.project,null)
 assert(!emit('working')||state.project===name)
 state.sessionId='other';assert(!emit('idle'));state={state:'idle'}
}
const fail=session('clareza','test',api);fail('working');fail('blocked');assert.equal(state.state,'blocked')
console.log('Presença, renovação, encerramento, falha e concorrência OK')
