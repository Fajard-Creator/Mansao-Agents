const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:720,height:490}})
 p.on('pageerror',e=>console.error(e))
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
 await p.route('https://**',r=>r.abort())
 await p.addInitScript(()=>localStorage.setItem('ultron-quality','light'))
 await p.goto('http://127.0.0.1:'+(process.env.PORT||8000)+'/?teste#clareza')
 await p.waitForFunction(()=>document.body.classList.contains('ready')&&demo?.finance,null,{timeout:120000})
 console.log(await p.evaluate(()=>[document.querySelector('#agents').innerText,AGENTS.map(a=>a.name),house.crew.slice(10,14).map(v=>v.job)]))
 await p.waitForFunction(()=>house.crew.slice(11,14).every(v=>v.person),null,{timeout:60000})
 await p.evaluate(()=>house.fly(70,15))
 assert.ok(await p.evaluate(()=>house.crew.slice(10,14).every(v=>v.job?.startsWith('T:clareza:')&&v.phase==='la')))
 for(const name of ['Agenda','Chat e documentos','Simulações']){
  assert.ok(await p.getByRole("button",{name:name+" · Simulação",exact:true}).isVisible())
  await p.evaluate(name=>document.querySelector('[aria-label="'+name+' · Simulação"]').click(),name)
  console.log(await p.locator('#detail').innerText())
 }
 assert.equal(await p.evaluate(()=>AGENTS.filter(a=>agentStatus(a).project==='clareza').length),4)
 await p.evaluate(()=>document.querySelector('#demo').click())
 assert.equal(await p.evaluate(()=>demo),null)
 console.log('Estúdio 3D · reprodução, quatro atribuições e retorno à atividade real OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
