// Execute a local operation with public, generic status only. No arguments or logs are published.
const {execFileSync,spawn}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const endpoint='repos/Fajard-Creator/Mansao-Agents/contents/status/jarvis.json'
const labels={review:'Análise do projeto',code:'Desenvolvimento',test:'Validação e testes',art:'Revisão visual',publish:'Publicação'}
function api(args,data){
 return JSON.parse(execFileSync('gh',['api',endpoint,...args],{encoding:'utf8',timeout:15000,input:data?JSON.stringify(data):undefined,stdio:['pipe','pipe','pipe']}))
}
function session(project,activity,request=api){
 if(!['mansao','clareza','kleos'].includes(project)||!Object.hasOwn(labels,activity))throw Error('Projeto ou etapa inválida')
 const sessionId=randomUUID(),startedAt=new Date().toISOString()
 let claimed=false
 return state=>{
  const file=request([]),prior=JSON.parse(Buffer.from(file.content,'base64').toString())
  if(claimed&&prior.sessionId!==sessionId)return false
  if(!claimed&&(state!=='working'||(['working','queued'].includes(prior.state)&&Date.now()-Date.parse(prior.updatedAt)<1200000)))return false
  const next={state,project:state==='idle'?null:project,activity,task:state==='idle'?'':labels[activity],sessionId,startedAt,updatedAt:new Date().toISOString(),team:[],roster:project==='clareza'?['agenda','chat','simulacoes']:project==='kleos'?['arte','combate','desempenho','elementos']:[]}
  request(['-X','PUT','--input','-'],{sha:file.sha,message:'JARVIS · '+project+' · '+state,content:Buffer.from(JSON.stringify(next,null,2)+'\n').toString('base64')})
  claimed=true;return true
 }
}
module.exports=session
if(require.main===module){
 const [project,activity,separator,cmd,...args]=process.argv.slice(2)
 if(separator!=='--'||!cmd)throw Error('Uso: node tools/jarvis-run.cjs clareza test -- node test.cjs')
 const update=session(project,activity)
 function report(state){try{if(update(state))return true}catch{}console.warn('Presença indisponível ou sessão ocupada.');return false}
 const active=report('working')
 const timer=active?setInterval(()=>report('working'),600000):null
 const child=spawn(cmd,args,{stdio:'inherit',shell:false})
 for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>child.kill(sig))
 child.on('error',()=>console.error('Não foi possível abrir o comando.'))
 child.once('close',code=>{clearInterval(timer);if(active)report(code===0?'idle':'blocked');process.exitCode=code===0?0:code>0?code:1})
}
