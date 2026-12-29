import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),port=Number(process.env.ULTRON_PORT||8787);
const agents=new Set(['ultron']),projects=new Set(['kleos','clareza']);
let config={};try{config=JSON.parse(fs.readFileSync(process.env.ULTRON_CONFIG||path.join(root,'ultron.local.json'),'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
const states=Object.fromEntries([...agents].map(a=>[a,{state:'idle'}]));const activeProjects=new Set(),queue=[];
const send=(res,status,data,type='application/json; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(type.startsWith('application/json')?JSON.stringify(data):data)};
function status(job,state,extra={}){states[job.agent]={state,project:job.project,task:job.task,updatedAt:new Date().toISOString(),...extra}}
function schedule(){for(let i=0;i<queue.length;i++){let job=queue[i];if(activeProjects.has(job.project))continue;queue.splice(i--,1);activeProjects.add(job.project);status(job,'working');let child,done=false;
function finish(state,error){if(done)return;done=true;activeProjects.delete(job.project);status(job,state,error?{error}:{});schedule()}
try{const args=job.runner.args.map(s=>s==='{task}'?job.task:s);child=spawn(job.runner.command,args,{cwd:job.cwd,shell:false,stdio:['ignore','inherit','inherit'],windowsHide:true});child.once('error',()=>finish('blocked','Executável indisponível. Confira o terminal.'));child.once('exit',(code,signal)=>finish(code===0?'completed':'blocked',code===0?null:'Processo encerrou sem sucesso. Confira o terminal.'))}catch{finish('blocked','Não foi possível iniciar o processo.')}}}
const server=http.createServer(async(req,res)=>{
const file=req.url.split('?')[0];
if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return send(res,403,{error:'Host não autorizado'});
// Only the files of the page: the scripts of the root and what is inside casa/ and recursos/.
if(req.method==='GET'&&(['/three.min.js','/voz.js','/nomes.js','/historico.js','/control.js','/villa.js','/style.css'].includes(file)||/^\/(casa|recursos)\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.(js|json|glb|webp|jpg|png|txt|md|hdr|bin|ktx2)$/.test(file))){
 const kinds={js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',webp:'image/webp',jpg:'image/jpeg',png:'image/png',txt:'text/plain; charset=utf-8',md:'text/plain; charset=utf-8'};
 let data;try{data=fs.readFileSync(path.join(root,file.slice(1)))}catch{return send(res,404,{error:'Não encontrado'})}
 res.writeHead(200,{'Content-Type':kinds[file.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(data);
}
if(req.method==='GET'&&(file==='/'||file==='/index.html'))return send(res,200,fs.readFileSync(path.join(root,'index.html')),'text/html; charset=utf-8');
if(req.method==='GET'&&req.url==='/api/status'){
// Only live local jobs can hold 'working'. Exit and spawn errors clear it in finish().
const agentsNow=Object.fromEntries(Object.entries(states).map(([id,s])=>[id,s.state==='working'?{...s,updatedAt:new Date().toISOString()}:s]));
return send(res,200,{protocol:'ultron-v1',agents:agentsNow});
}
if(req.method==='POST'&&req.url==='/api/tasks'){
if(!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin))return send(res,403,{error:'Origem não autorizada'});
if(!req.headers['content-type']?.startsWith('application/json'))return send(res,415,{error:'JSON obrigatório'});
try{let body='';for await(const chunk of req){body+=chunk;if(body.length>12000)return send(res,413,{error:'Tarefa muito grande'})}const job=JSON.parse(body);
if(!agents.has(job.agent)||!projects.has(job.project)||typeof job.task!=='string'||!job.task.trim()||job.task.length>1800)return send(res,400,{error:'Tarefa inválida'});
if(config.enabled!==true)return send(res,409,{error:'Execução desabilitada: configure ultron.local.json e autorize os agentes'});
if(['queued','working'].includes(states[job.agent].state))return send(res,409,{error:'Agente ocupado'});
const runner=config.agents?.[job.agent],cwd=config.projects?.[job.project];if(!runner||typeof runner.command!=='string'||!Array.isArray(runner.args)||!runner.args.every(a=>typeof a==='string')||runner.args.filter(a=>a==='{task}').length!==1||typeof cwd!=='string'||!path.isAbsolute(cwd)||!fs.statSync(cwd,{throwIfNoEntry:false})?.isDirectory())return send(res,409,{error:'Agente ou diretório local não configurado'});
const entry={agent:job.agent,project:job.project,task:job.task.trim(),runner,cwd};status(entry,'queued');queue.push(entry);schedule();return send(res,202,{accepted:true,state:states[job.agent].state})
}catch{return send(res,400,{error:'Não foi possível processar a tarefa'})}}
return send(res,404,{error:'Não encontrado'})});
server.listen(port,'127.0.0.1',()=>console.log('ULTRON em http://127.0.0.1:'+port+' — execução '+(config.enabled===true?'habilitada':'desabilitada')));
