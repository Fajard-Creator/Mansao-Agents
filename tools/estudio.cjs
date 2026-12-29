const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:720,height:490}})
 p.on('pageerror',e=>console.error(e))
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
 await p.route('https://**',r=>r.abort())
 await p.addInitScript(()=>localStorage.setItem('ultron-quality','light'))
 await p.route('**/villa.js*',async route=>{const res=await route.fetch();await route.fulfill({response:res,body:(await res.text()).replace('demo.finance=true;', 'demo.finance=true;window.financeCrew=crew;')})})
 await p.goto('http://127.0.0.1:8000/#clareza')
 await p.waitForFunction(()=>document.body.classList.contains('ready')&&demo?.finance,null,{timeout:60000})
 console.log(await p.evaluate(()=>[document.querySelector('#agents').innerText,AGENTS.map(a=>a.name),financeCrew.slice(10,14).map(v=>v.job)]))
 await p.waitForFunction(()=>financeCrew.slice(10,14).every(v=>v.job?.startsWith('clareza:')&&(v.path.length||v.sit)),null,{timeout:60000})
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
