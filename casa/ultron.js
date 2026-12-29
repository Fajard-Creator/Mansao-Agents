/* ultron.js  Comandante da Mansao para three.js r160 (script global). Escultura e codigo proprios. Uso no fim do arquivo. */
(()=>{'use strict';
/* ---------- materiais: aco escovado, titanio e energia ---------- */
const VERT='attribute vec4 color;varying vec4 vDado;varying vec3 vRep;\n';
function texturas(T){ // micro-riscos e escovado gerados aqui, sem arquivo externo
  if(texturas.c)return texturas.c;const n=1024,cv=document.createElement('canvas');cv.width=cv.height=n;const c=cv.getContext('2d',{willReadFrequently:true});let s=48271;const R=()=>(s=s*48271%2147483647)/2147483647;
  c.fillStyle='rgb(128,128,128)';c.fillRect(0,0,n,n);
  const traco=(x,y,a,l,w,v,o)=>{c.strokeStyle=`rgba(${v},${v},${v},${o})`;c.lineWidth=w;for(const dx of[-n,0,n])for(const dy of[-n,0,n]){const X=x+dx,Y=y+dy,X2=X+Math.sin(a)*l,Y2=Y+Math.cos(a)*l;if(Math.max(X,X2)<-4||Math.min(X,X2)>n+4||Math.max(Y,Y2)<-4||Math.min(Y,Y2)>n+4)continue;c.beginPath();c.moveTo(X,Y);c.lineTo(X2,Y2);c.stroke()}};
  for(let i=0;i<5200;i++)traco(R()*n,R()*n,(R()-.5)*.05,60+R()*420,.5+R()*1.1,R()<.5?70:190,.05+R()*.10); // escovado ao longo da placa
  for(let i=0;i<260;i++)traco(R()*n,R()*n,R()*6.28,8+R()*R()*150,.5+R()*.8,R()<.75?20:235,.14+R()*.34);   // riscos de uso
  for(let i=0;i<420;i++){const v=R()<.6?30:220;c.fillStyle=`rgba(${v},${v},${v},${.1+R()*.25})`;c.beginPath();c.arc(R()*n,R()*n,.6+R()*1.6,0,7);c.fill()}
  const h=c.getImageData(0,0,n,n).data,nm=new Uint8Array(n*n*4),rg=new Uint8Array(n*n*4),H=(x,y)=>h[((y&1023)*n+(x&1023))*4]/255;
  // manchas largas de manuseio para quebrar o reflexo
  const m=64,g=new Float32Array(m*m);for(let i=0;i<m*m;i++)g[i]=R();const B=(u,v)=>{const x=Math.floor(u),y=Math.floor(v),a=u-x,b=v-y,q=(i,j)=>g[((y+j)%m)*m+(x+i)%m],k=t=>t*t*(3-2*t);return(q(0,0)*(1-k(a))+q(1,0)*k(a))*(1-k(b))+(q(0,1)*(1-k(a))+q(1,1)*k(a))*k(b)};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,dx=(H(x+1,y)-H(x-1,y))*1.5,dy=(H(x,y+1)-H(x,y-1))*1.5,l=1/Math.hypot(dx,dy,1);nm[i]=128-dx*l*127;nm[i+1]=128+dy*l*127;nm[i+2]=l*127+128;nm[i+3]=255;
    const f=.5*B(x/n*8,y/n*8)+.3*B(x/n*16,y/n*16)+.2*B(x/n*32,y/n*32);rg[i]=255;rg[i+1]=Math.max(0,Math.min(255,150+(f-.5)*70+(H(x,y)-.5)*150));rg[i+2]=255;rg[i+3]=255}
  const t=(d)=>{const q=new T.DataTexture(d,n,n);q.wrapS=q.wrapT=T.RepeatWrapping;q.magFilter=T.LinearFilter;q.minFilter=T.LinearMipmapLinearFilter;q.generateMipmaps=true;q.anisotropy=8;q.needsUpdate=true;return q};
  return texturas.c={normal:t(nm),rug:t(rg)}
}
function materiais(T,cor={}){
  const tx=texturas(T),u={uT:{value:0},uE:{value:1},uV:{value:new T.Color(cor.energia??0xff0a08)},uQ:{value:new T.Vector3(...(cor.quente??[.40,.11,.06]))},uF:{value:0},uH:{value:1}};
  const metal=(c,o)=>{const m=new T.MeshPhysicalMaterial({color:c,metalness:1,normalMap:tx.normal,normalScale:new T.Vector2(.5,.5),roughnessMap:tx.rug,...o});
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=VERT+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDado=color;vRep=position;');
      s.fragmentShader='varying vec4 vDado;varying vec3 vRep;uniform float uT,uE;uniform vec3 uV;\n'+s.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\nfloat gasto=smoothstep(.35,1.,vDado.b);diffuseColor.rgb*=mix(.84,1.10,vDado.a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.75,.77),gasto*.55);')
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=mix(.86,1.16,fract(vDado.a*7.3));roughnessFactor=mix(roughnessFactor,.20,gasto*.6);')
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat br=vDado.g;totalEmissiveRadiance+=uV*uE*br*(.55+1.5*br);')
        .replace('#include <aomap_fragment>','#include <aomap_fragment>\nfloat oc=vDado.r*vDado.r;reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=mix(.10,1.,oc);reflectedLight.directSpecular*=mix(.25,1.,vDado.r);reflectedLight.directDiffuse*=vDado.r;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=mix(.1,1.,oc);\n#endif\n')};
    m.customProgramCacheKey=()=>'ultron-metal';return m};
  // energia: branca de calor no miolo, vermelha profunda na borda, com fluxo lento
  const luz=(k,fluxo,o={})=>{const m=new T.MeshStandardMaterial({color:0x050102,roughness:.45,metalness:0,...o}),g={uK:{value:k},uFl:{value:fluxo}};m.userData.g=g;
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,u,g);s.vertexShader=VERT+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDado=color;vRep=position;');
      s.fragmentShader='varying vec4 vDado;varying vec3 vRep;uniform float uT,uE,uK,uFl;uniform vec3 uV,uQ;\nfloat h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n'+s.fragmentShader
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat q=vDado.g;vec3 rp=vRep;'+(fluxo<0?
          // brasa: veias que correm por baixo das placas
          'float a=n3(rp*vec3(38.,24.,38.)-vec3(0.,uT*.5,0.)),b=n3(rp*67.+vec3(uT*.28,3.,uT*.17));float ve=1.-abs(2.*(a*.68+b*.32)-1.);ve=pow(ve,14.);float e=q*q*(.05+.95*ve);totalEmissiveRadiance+=uV*e*(1.+e)*uK*uE;'
          :'float fl=1.+uFl*(n3(rp*vec3(46.,46.,46.)+vec3(0.,-uT*1.7,uT))-.5);float e=q*fl;totalEmissiveRadiance+=(uV*(.10+.90*e)+uQ*pow(clamp(e,0.,1.3),4.))*uK*uE;'))};
    m.customProgramCacheKey=()=>'ultron-luz'+(fluxo<0?1:0);return m};
  const esc=cor.aco??0x9aa0a9,ti=cor.titanio??0xd6d9de;
  return{u,
    aco:metal(esc,{roughness:.62,anisotropy:.55,clearcoat:.22,clearcoatRoughness:.24,...cor.acoMat}),
    titanio:metal(ti,{roughness:.40,anisotropy:.35,clearcoat:.45,clearcoatRoughness:.10,normalScale:new T.Vector2(.32,.32),...cor.titMat}),
    grafite:metal(cor.grafite??0x24262b,{roughness:.80,metalness:.92,normalScale:new T.Vector2(.6,.6)}),
    brasa:luz(2.2,-1,{color:0x0b0a0b,roughness:.6,metalness:.6}),luz:luz(1.35,.35),reator:luz(1.9,.5),olhos:luz(2.0,.12),boca:luz(1.5,.9)}
}
/* ---------- movimento: poses por codigo, com IK de dois ossos ---------- */
const lim=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sv=x=>{x=lim(x);return x*x*(3-2*x)},mis=(a,b,k)=>a+(b-a)*k,am=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt)),PI=Math.PI;
const DEDOS=['index','middle','ring','pinky'],PASSADA=1.30,APOIO=.60,VEL=1.15,RECUO=.46;
/* os 7 acabamentos ja expostos na casa, com as cores exatas de ARMOURS. A forma final e o numero 7 */
const FINAL=7,chave=s=>String(s).normalize('NFD').replace(/[^a-z0-9]/gi,'').toLowerCase(),ACABAMENTOS=[['Prata polida',0xb4bac4,0x474b54],['Bronze envelhecido',0x7c6a58,0x2f2a28],['Branca e vermelha',0xd9dce2,0x8b1626],['Preta grafite',0x25262c,0x6a6d76],['Vermelha escura',0x7d1522,0x23242a],['Dourada e vinho',0x9c7b3c,0x5a1019],['Azul aço',0x3c4658,0x9aa2b0]].map(([name,shell,trim])=>({name,shell,trim}));
function criaUltron(T,gltf,op={}){
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Qn=()=>new T.Quaternion(),E=(x=0,y=0,z=0,o='YXZ')=>Qn().setFromEuler(new T.Euler(x,y,z,o)),UM=Qn();
  const M=materiais(T,op.cor),raiz=new T.Group(),root=new T.Group(),B={},R={},ESC=op.escala??1.035;raiz.name=op.nome||'ultron';root.name=raiz.name+'_corpo';root.scale.setScalar(ESC);raiz.add(root);root.add(gltf.scene);
  gltf.scene.traverse(n=>{if(n.isBone){B[n.name]=n;R[n.name]=n.position.clone()}});
  raiz.updateMatrixWorld(true);
  gltf.scene.traverse(n=>{if(!n.isMesh)return;const k=n.material.name;n.material=M[k]||n.material;n.name=raiz.name+'_'+k;const l=/luz|reator|olhos|boca/.test(k);n.castShadow=!l;n.receiveShadow=!l;n.raycast=()=>{};n.boundingSphere=new T.Sphere(V(0,1.2,.1).applyMatrix4(n.matrixWorld.clone().invert()),1.75)});
  const nomes=Object.keys(B).filter(n=>n!=='root'&&!n.startsWith('p_'));
  const pist=Object.keys(B).filter(n=>/^p_.*_a[LR]$/.test(n)).map(n=>({a:B[n],b:B[n.replace(/_a([LR])$/,'_b$1')]}));
  root.updateMatrixWorld(true);{const inv=root.matrixWorld.clone().invert();for(const p of pist){p.d=V().setFromMatrixPosition(p.b.matrixWorld).applyMatrix4(inv).sub(V().setFromMatrixPosition(p.a.matrixWorld).applyMatrix4(inv)).normalize()}}
  /* pose = posicao da bacia + rotacao de cada osso */
  const nova=()=>{const q={};for(const n of nomes)q[n]=Qn();return{p:V().copy(R.pelvis),q,t:0}};
  const base=(m)=>{const x=V().crossVectors(m.y,m.pole).normalize(),z=V().crossVectors(x,m.y).normalize();return Qn().setFromRotationMatrix(new T.Matrix4().makeBasis(x,m.y,z))};
  // quadro acumulado ate o torax ou a bacia
  function quadros(P){const q=P.q,a=Qn().copy(q.pelvis),ps=V().copy(R.spine).applyQuaternion(a).add(P.p),b=a.clone().multiply(q.spine),pc=V().copy(R.chest).applyQuaternion(b).add(ps),c=b.clone().multiply(q.chest);P.k={pelvis:{p:P.p,q:a},chest:{p:pc,q:c}};return P.k}
  /* resolve ombro-cotovelo-pulso ou quadril-joelho-tornozelo. alvo e polo no espaco do root */
  function ik(P,pai,a,b,c,alvo,polo,twist=0){const f=P.k[pai],H=V().copy(R[a]).applyQuaternion(f.q).add(f.p),l1=R[b].length(),l2=R[c].length(),d=V().subVectors(alvo,H);let D=Math.min(d.length(),(l1+l2)*.9985);d.normalize();
    const co=lim((l1*l1+D*D-l2*l2)/(2*l1*D),-1,1),si=Math.sqrt(1-co*co),pl=polo.clone().addScaledVector(d,-polo.dot(d)).normalize(),K=H.clone().addScaledVector(d,l1*co).addScaledVector(pl,l1*si),W=H.clone().addScaledVector(d,D);
    const fr=/shin/.test(b)?pl:pl.clone().negate(),y1=V().subVectors(H,K).normalize(),y2=V().subVectors(K,W).normalize();
    // corrige o pequeno desvio lateral do osso em repouso
    const r1=Qn().setFromUnitVectors(V().copy(R[b]).normalize(),V(0,-1,0)),r2=Qn().setFromUnitVectors(V().copy(R[c]).normalize(),V(0,-1,0));
    const w1=base({y:y1,pole:fr}).multiply(r1),x=V(1,0,0).applyQuaternion(base({y:y1,pole:fr})),w2=base({y:y2,pole:V().crossVectors(x,y2)}).multiply(r2).multiply(E(0,twist,0));
    P.q[a].copy(f.q).invert().multiply(w1);P.q[b].copy(w1).invert().multiply(w2);return{q:w2,p:W}}
  const pe=(P,s,x,y,z,pitch=0,giro=0,dedo=0,abre=.18)=>{const n=s>0?'L':'R',g=E(0,s*giro,0),f=E(pitch,s*giro,0),r=ik(P,'pelvis','thigh'+n,'shin'+n,'foot'+n,V(s*x*pl,y,z),V(s*abre*pl,0,1).normalize());P.q['foot'+n].copy(r.q).invert().multiply(f);P.q['toe'+n].copy(E(dedo,0,0))};
  /* braco: pulso em (x,y,z) no espaco do root, cotovelo para fora/tras, mao com orientacao absoluta */
  const mao=(P,s,alvo,ori,{fora=.55,baixo=.35,tw}={})=>{const n=s>0?'L':'R',r0=ik(P,'chest','upperArm'+n,'foreArm'+n,'hand'+n,alvo,V(s*fora,-baixo,-1).normalize());let q=r0.q;if(ori){const rel=q.clone().invert().multiply(ori),a=2*Math.atan2(rel.y,rel.w),t=Math.atan2(Math.sin(a),Math.cos(a))*(tw??.55);q=q.clone().multiply(E(0,t,0));P.q['foreArm'+n].multiply(E(0,t,0));P.q['hand'+n].copy(q).invert().multiply(ori)}else P.q['hand'+n].identity();return r0};
  const braco=(P,s,frente,fora,dobra,giro=0,pulso=0)=>{const n=s>0?'L':'R';P.q['upperArm'+n].copy(E(-frente,s*giro,s*fora*(J&&fora<.6?al_:1),'ZYX'));P.q['foreArm'+n].copy(E(-dobra,0,0));P.q['hand'+n].copy(E(pulso,0,0))};
  // dedos: c = 0 aberto, 1 punho. abre = leque
  const dedos=(P,s,c,abre=0,pol)=>{const n=s>0?'L':'R';DEDOS.forEach((d,i)=>{const k=Array.isArray(c)?c[i]:c;P.q[d+'1'+n].copy(E((1.5-i)*-.12*abre,0,-s*k*1.15));P.q[d+'2'+n].copy(E(0,0,-s*k*1.55));P.q[d+'3'+n].copy(E(0,0,-s*k*1.0))});const k=pol??(Array.isArray(c)?c[0]:c);P.q['thumb1'+n].copy(E(.45*k,s*-.35*k,-s*(.35*k-.15)));P.q['thumb2'+n].copy(E(.42*k,0,-s*.40*k));P.q['thumb3'+n].copy(E(.55*k,0,-s*.35*k))};
  const tronco=(P,o)=>{P.p.set(o.x||0,o.y??1.115,o.z||0);P.q.pelvis.copy(E(o.bi||0,o.by||0,o.br||0));P.q.spine.copy(E(o.ei||0,o.ey||0,o.er||0));P.q.chest.copy(E(o.ti||0,o.ty||0,o.tr||0));quadros(P)};
  const J=op.leve?1:0,pl=J?.66:1,al_=J?.50:1;   // JARVIS: base e bracos mais fechados, elegante
  const S={t:0,fase:0,vel:VEL,passo:0,senta:0,dz:0,yaw:0,pit:0,rol:0,yv:0,resp:0,fala:0,falaA:0,humor:'calmo',h:{olhos:.8,en:.8,ritmo:.9,peito:0},pulso:0,lev:0,holo:0,altura:.35,rc:RECUO,lado:1,assento:.56,braco:.80,mesa:.76};
  /* ---- acoes ---- */
  const A={
    vigilia(P,t){ // de guarda: peso firme, respiracao mecanica, quase nada se move
      const r=Math.sin(t*1.05),r2=Math.max(0,r)**1.6,b=Math.sin(t*.23)*.012;tronco(P,{x:b,y:1.108-.003*r2,z:S.dz,bi:.015,ei:-.035,ti:.035-.022*r2,br:b*.8,er:-b*.8,ty:.03*Math.sin(t*.17)});
      for(const s of[1,-1]){pe(P,s,.185,.11,S.dz+(s>0?.035:-.03),0,.22,0,.30);braco(P,s,-.02+.012*r2,.235+.018*r2,.34,-.12,.05);dedos(P,s,DEDOS.map((_,i)=>.30+.05*i+.025*Math.sin(t*.9+i*.8+s)),.7,.25)}},
    andar(P){ // 1,15 m/s: o pe apoiado fica preso ao chao, sem deslizar
      const v=Math.max(.2,S.vel),L=PASSADA*Math.sqrt(lim(v/VEL,.35,1.6)),f=S.fase,W=2*PI*f,golpe=x=>Math.exp(-((x%.5)/.07));
      const y=1.102+.022*Math.sin(2*W-2.07)-.012*golpe(f+.5);tronco(P,{x:.026*Math.sin(W+.35),y,z:S.dz,bi:.05,by:-.085*Math.cos(W),br:.030*Math.sin(W+.2),ei:.03,ey:.10*Math.cos(W),er:-.030*Math.sin(W+.2),ti:.035+.018*golpe(f+.5),ty:.105*Math.cos(W),tr:-.012*Math.sin(W)});
      for(const s of[1,-1]){const u=(f+(s>0?0:.5))%1,a=L*.285;let z,yy,pt,dd=0;
        const roda=(zf,th)=>{ // tornozelo a partir do ponto de contato: calcanhar ou bola do pe
const c=Math.cos(th),n=Math.sin(th),pz=th<=0?-.095:.112;return[zf+pz-pz*c+.11*n,.11*c+pz*n]};
        const off=.70,on=-.30;
        if(u<APOIO){const k=u/APOIO,zf=a-L*u;pt=k<.16?mis(on,0,sv(k/.16)):k>.62?mis(0,off,((k-.62)/.38)**1.7):0;[z,yy]=roda(zf,pt);if(pt>0)dd=-pt*.85}
        else{const k=(u-APOIO)/(1-APOIO),[z0,y0]=roda(a-L*APOIO,off),[z1,y1]=roda(a,on),m=k*k*(3-2*k)*.55+.45*(1-(1-k)**1.6);z=mis(z0,z1,m);yy=mis(y0,y1,sv(k))+.055*Math.sin(PI*Math.min(1,k*1.15))**1.2;pt=k<.45?mis(off,.10,sv(k/.45)):mis(.10,on,sv((k-.45)/.55));dd=-.35*(1-sv(k*2))}
        pe(P,s,.118,yy,z+S.dz,pt,.10,dd,.12);
        const bal=Math.cos(W+(s>0?0:PI));braco(P,s,.04-.27*bal,.20,.36+.10*Math.max(0,-bal),-.10,.06);dedos(P,s,.46+.05*bal,.25,.4)}},
    trono(P,t){ // sentado, inclinado para tras, dedos batem no braco do trono; a direita rege
      const k=S.senta,mk=Math.sin(PI*k),r=Math.sin(t*.95),g=lim(Math.sin(t*.30-.6)*3.2-1.6)*k,G=sv(g),e=sv(k);
      tronco(P,{y:mis(1.108,S.assento+.118,e),z:mis(S.rc,0,sv(k*1.08)),bi:mis(.015,-.16,e)+.50*mk,ei:mis(-.02,.0,e)+.22*mk,ti:mis(.03,.10,e)+.12*mk-.012*r,ty:-.10*G,ey:-.05*G});
      for(const s of[1,-1]){pe(P,s,mis(.185,.215,e),.11,mis(S.rc,RECUO,e)+(s>0?.05:-.03)*e+(s>0?.035:-.03)*(1-e),0,.24,0,.34);
        if(e<.5&&!S.usaMesa){braco(P,s,.15+.9*mk,.22,.5*mk+.34,-.1,0);dedos(P,s,.35,.4)}
        const w=sv((k-.35)/.5);if(w>0){const C={q:nova().q};const Pb={p:P.p,q:C.q,k:P.k},hy=S.braco+.055,ap=V(s*(J?.315:.375),hy,.215);let ori=E(-PI/2+.02,0,0).multiply(E(0,s*-PI/2,0));
          if(s<0&&G>0){const q=t*1.4,al=V(-.36+.07*Math.sin(q),S.assento+.80+.05*Math.sin(q*1.6),.50+.03*Math.cos(q)),o2=E(-PI/2-.75,.15,0).multiply(E(0,PI*.62,0));ap.lerp(al,G);ori.slerp(o2,G)}
          mao(Pb,s,ap,ori,{fora:.9,baixo:.55});const bate=i=>s>0?Math.max(0,Math.sin(t*5.2-i*.75))**6*lim(Math.sin(t*.5)*4-1.2):0;dedos(Pb,s,DEDOS.map((_,i)=>mis(.20-.14*bate(3-i),.18+.10*Math.sin(t*1.8+i),s<0?G:0)),.6,.2);
          for(const n of['upperArm','foreArm','hand',...DEDOS.flatMap(d=>[d+1,d+2,d+3]),'thumb1','thumb2','thumb3']){const nn=n+(s>0?'L':'R');P.q[nn].slerp(C.q[nn],w)}}}},
    digitar(P,t){ // sentado (ou em pe) com as maos na mesa
      const e=S.senta>0?sv(S.senta):0,ym=S.mesa+.075;tronco(P,{y:mis(1.108,S.assento+.118,e),z:mis(S.dz||0,0,e),bi:mis(.05,.02,e),ei:.06,ti:.10+.008*Math.sin(t),ty:.02*Math.sin(t*.7)});
      for(const s of[1,-1]){pe(P,s,.195,.11,mis(S.dz||0,RECUO,e)+(s>0?.03:-.02),0,.2,0,.3);const q=t*2.1+s;const al=V(s*(.150+.022*Math.sin(q)),ym+.006*Math.sin(q*2.3),mis((S.dz||0)+.47,.47,e)+.012*Math.cos(q*.8)),ori=E(-PI/2+.10,s*-.12,0).multiply(E(0,s*-PI/2,0));mao(P,s,al,ori,{fora:.75,baixo:.9});
        dedos(P,s,DEDOS.map((_,i)=>.30-.16*Math.max(0,Math.sin(t*(7.5+i*.9)+i*2.1+s*1.7))**3),.4,.3)}},
    avaliar(P,t){ // mao estendida, palma para cima, holograma sobre a palma
      const r=Math.sin(t*1.05);tronco(P,{y:1.105,z:S.dz,ei:-.02,ti:.05-.012*r,ty:.16,ey:.05,by:.04});for(const s of[1,-1]){pe(P,s,.185,.11,S.dz+(s>0?-.05:.10),0,.22,0,.28)}
      const al=V(-.235,1.335+.010*r,S.dz+.50),ori=E(-PI/2-.12,.18,0).multiply(E(0,-PI/2,0));mao(P,-1,al,ori,{fora:.45,baixo:1,tw:.6});dedos(P,-1,DEDOS.map((_,i)=>.12+.05*i+.03*Math.sin(t*1.3+i)),1,.05);
      braco(P,1,-.18,.20,.55,.25,.1);dedos(P,1,.55,.2)},
    apontar(P,t){const al=S.alvoL?S.alvoL.clone():V(-.3,1.3,4);tronco(P,{y:1.10,z:S.dz,bi:.03,ei:0,ti:.05,ty:lim(Math.atan2(al.x,al.z-S.dz),-.7,.7)*.45+.12});for(const s of[1,-1])pe(P,s,.18,.11,S.dz+(s>0?-.07:.13),0,.2,0,.28);
      const O=V().copy(R.upperArmR).applyQuaternion(P.k.chest.q).add(P.k.chest.p),d=al.sub(O).normalize();if(d.z<.1){d.z=.1;d.normalize()}const w=O.clone().addScaledVector(d,.625+.006*Math.sin(t*1.7)),y=d.clone().negate(),x=V(0,1,0).addScaledVector(y,-y.y).normalize().multiplyScalar(-1),z=V().crossVectors(x,y);
      // palma para baixo (dorso para cima): em R o dorso e -X
      mao(P,-1,w,Qn().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)),{fora:.5,baixo:.9});dedos(P,-1,[.02,.78,.88,.92],.1,.75);braco(P,1,-.06,.24,.42,-.1,0);dedos(P,1,.6,.2)},
    ombro(P,t){const s=S.lado,r=Math.sin(t*1.05);tronco(P,{x:-s*.012,y:1.104,z:S.dz,by:s*.14,ey:s*.20,ty:s*.30,ti:.05-.012*r,er:-s*.03,tr:-s*.04});for(const k of[1,-1]){pe(P,k,.18,.11,S.dz+(k===s?-.06:.05),0,.2,0,.28);braco(P,k,k===s?-.22:.10,.24,.36,-.1,0);dedos(P,k,.38,.6)}},
    levitar(P,t){const h=S.altura*sv(S.lev),b=.022*Math.sin(t*1.25);tronco(P,{x:.01*Math.sin(t*.7),y:1.14+h+b,z:S.dz,bi:-.05+.015*Math.sin(t*.9),ei:-.06,ti:-.08,er:.01*Math.sin(t*.6)});
      for(const s of[1,-1]){const d=s>0;pe(P,s,.10,.20+h+b*.7+(d?0:.13),S.dz-(d?.02:.10)+.012*Math.sin(t*1.1+s),.62,.08,.15,.12);braco(P,s,.12+.04*Math.sin(t*1.25),1.0+.05*Math.sin(t*1.25+.6),.42,-.95,-.18);dedos(P,s,DEDOS.map((_,i)=>.10+.05*i+.03*Math.sin(t*1.6+i)),1.6,.02)}}
  };
  let cmd={},foco=null;const pose=nova(),P1=nova();let pesos={vigilia:1},acao='vigilia',ultimoPe=-1;
  /* ---- holograma da palma e jatos de levitacao ---- */
  const cor=M.u.uV.value,add={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:true};
  const holo=new T.Group();holo.name='ultron_holograma';const gl=(frag,o={})=>new T.ShaderMaterial({...add,uniforms:{t:M.u.uT,c:M.u.uV,k:{value:0}},vertexShader:'varying vec2 vU;varying vec3 vN,vP;void main(){vU=uv;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec2 vU;varying vec3 vN,vP;uniform float t,k;uniform vec3 c;void main(){'+frag+'}',...o});
  const mk=[gl('float f=pow(1.-vU.y,1.6)*(.45+.55*step(.5,fract(vU.x*24.+t*.12)));gl_FragColor=vec4((c+vec3(0.,.05,.03))*f*k*.42,1.);'),gl('float f=pow(1.-abs(dot(normalize(vN),normalize(vP))),2.2)+.10+.20*step(.93,fract(vU.y*22.-t*.35));float g=max(step(.975,fract(vU.x*18.)),step(.965,fract(vU.y*12.)));gl_FragColor=vec4((c+vec3(.0,.10,.06))*(f*.55+g*.8)*k,1.);'),new T.LineBasicMaterial({...add,color:cor}),gl('float r=length(vU-.5)*2.;float a=atan(vU.y-.5,vU.x-.5);float s=smoothstep(.02,.0,abs(r-.94))+smoothstep(.015,.0,abs(r-.80))*step(.4,fract(a*1.9099+t*.15))+smoothstep(.05,.0,abs(r-.64))*step(.82,fract(a*9.549-t*.25));gl_FragColor=vec4((c+vec3(.0,.08,.05))*s*k*1.1,1.);')];
  const cone=new T.Mesh(new T.CylinderGeometry(.115,.016,.17,40,1,true),mk[0]);cone.position.y=.085;const esf=new T.Mesh(new T.SphereGeometry(.088,40,24),mk[1]);esf.position.y=.285;const nuc=new T.LineSegments(new T.WireframeGeometry(new T.IcosahedronGeometry(.046,1)),mk[2]);nuc.position.y=.285;
  const an=[.135,.155].map((r,i)=>{const m=new T.Mesh(new T.PlaneGeometry(2*r,2*r),mk[3]);m.rotation.x=-PI/2+(i?.35:0);m.position.y=i?.285:.172;return m});holo.add(cone,esf,nuc,...an);holo.visible=false;root.add(holo);
  const jm=gl('float f=pow(1.-vU.y,2.2)*(.7+.3*sin(t*38.+vU.y*20.));f*=pow(abs(dot(normalize(vN),normalize(vP))),2.);gl_FragColor=vec4((c+vec3(.08,.03,.02))*f*k,1.);'),jatos=(op.jatos||[1,-1].map(s=>({osso:'chest',p:[s*.150,.130,-.140],d:[s*.25,-.62,-.74]}))).map(j=>{const m=new T.Mesh(new T.CylinderGeometry(.020,.052,.30,20,1,true),jm);m.geometry.scale(1,-1,1);m.geometry.translate(0,-.17,0);m.quaternion.setFromUnitVectors(V(0,-1,0),V(...j.d).normalize());m.position.set(...j.p);m.visible=false;B[j.osso].add(m);return m});
  const _v=V(),_w=V(),_q=Qn(),_m=new T.Matrix4(),HUM={calmo:{olhos:.75,en:.80,ritmo:.9,peito:0},avaliando:{olhos:1.05,en:1.0,ritmo:1.5,peito:.015},alerta:{olhos:1.55,en:1.45,ritmo:3.2,peito:.05}};
  // alvo de clique simples: evita testar 116 mil triangulos
  const toque=new T.Mesh(new T.CapsuleGeometry(.40,1.40,4,10),new T.MeshBasicMaterial({visible:false}));toque.position.y=1.1;toque.name=raiz.name+'_toque';root.add(toque);
  const U={root:raiz,toque,ossos:B,materiais:M,holo,estado:S,onPasso:null,recuo:RECUO*ESC,alturaTotal:op.alturaTotal??2.39,alturaCranio:op.alturaTotal??2.28,velocidade:VEL,poses:Object.keys(A),pulso:0,
    speak(l){S.falaA=lim(l)},mood(m){if(HUM[m])S.humor=m;return S.humor},
    pontoDeSentar(p,g,o=V()){return o.set(p.x+Math.sin(g)*RECUO*ESC,p.y,p.z+Math.cos(g)*RECUO*ESC)},
    /* e = {acao, vel ou passo, alvo:Vector3 do mundo, fala, humor, assento, braco, mesa, sentado, altura, lado} */
    /* comandos simples: valem ate o proximo comando. update(dt) sozinho ja anima */
    parar(){cmd={};return U},andar(vel=VEL){cmd={acao:'andar',vel};return U},sentar(o={}){cmd={acao:o.digitar?'digitar':'trono',...o};return U},digitar(o={}){return U.sentar({...o,digitar:true})},avaliar(){cmd={acao:'avaliar',humor:'avaliando'};return U},apontar(x,y,z){cmd={acao:'apontar'};return U.olhar(x,y,z)},levitar(altura=.35){cmd={acao:'levitar',altura};return U},ombro(lado=1){cmd={acao:'ombro',lado};return U},
    falar(l){return U.speak(l)},olhar(x,y,z){if(x==null)foco=null;else if(x.isVector3)foco=x;else foco=V(x,y,z);return U},
    /* armadura: 'final' ou qualquer acabamento da casa, por numero (ordem de ARMOURS em android.js), nome ou {shell,trim} */
    vestir(id='final'){const a=typeof id==='object'&&id?id:id==='final'||id===FINAL?null:ACABAMENTOS[id]||ACABAMENTOS.find(k=>chave(k.name)===chave(id));if(a===undefined)return false;
      if(!a){M.aco.color.set(op.cor?.aco??0x9aa0a9);M.titanio.color.set(op.cor?.titanio??0xd6d9de);M.grafite.color.set(op.cor?.grafite??0x24262b);M.aco.roughness=.62;M.titanio.roughness=.40;U.veste='Forma final'}
      else{M.aco.color.set(a.shell);M.titanio.color.set(a.trim);M.grafite.color.set(a.trim).multiplyScalar(.22);M.aco.roughness=.44;M.titanio.roughness=.44;U.veste=a.name||'Personalizada'}return U.veste},
    /* placa do rosto (so JARVIS): 0 fechada, 1 aberta */
    abrir(k=1){S.faceA=lim(k);return U},fechar(){return U.abrir(0)},
    acabamentos:[...ACABAMENTOS.map(a=>a.name),'Forma final'],veste:'Forma final',
    update(dt,e){e=e||(cmd.humor?cmd:{...cmd,humor:S.humor==='avaliando'&&cmd.acao!=='avaliar'?'calmo':S.humor});if(!e.alvo&&foco)e={...e,alvo:foco};dt=Math.min(dt,.1);S.t+=dt;const t=S.t;if(e.humor)U.mood(e.humor);if(e.fala!==undefined)S.falaA=lim(e.fala);for(const k of['assento','braco','mesa','altura'])if(e[k]!==undefined)S[k]=e[k]/ESC;if(e.lado)S.lado=e.lado;
      acao=A[e.acao]?e.acao:'vigilia';const sent=acao==='trono'||(acao==='digitar'&&e.sentado!==false);S.rc=e.senta===undefined?RECUO:0;S.senta=e.senta!==undefined?lim(e.senta):lim(S.senta+(sent?dt:-dt)/1.9);const saindo=!sent&&S.senta>0;S.dz=S.senta>0||sent?S.rc:0;
      const mostra=saindo?'trono':sent&&acao==='digitar'&&S.senta<1?'trono':acao;
      S.lev=lim(S.lev+(acao==='levitar'?dt:-dt)/1.4);const ver=S.lev>0&&mostra!=='levitar'&&S.lev>.15?'levitar':mostra;
      if(ver==='andar'||pesos.andar>.01){const v=(e.passo!==undefined?e.passo/Math.max(dt,1e-3):(e.vel??VEL))/ESC;if(ver==='andar')S.vel=am(S.vel,v,8,dt);const L=PASSADA*Math.sqrt(lim(Math.max(.2,S.vel)/VEL,.35,1.6));S.fase=(S.fase+(e.passo!==undefined&&ver==='andar'?e.passo/ESC:S.vel*dt)/L)%1;const q=S.fase<.5?0:1;if(q!==ultimoPe&&ver==='andar'){ultimoPe=q;U.onPasso&&U.onPasso(q?'R':'L',B[q?'footR':'footL'])}}
      let soma=0;for(const a in A){pesos[a]=lim((pesos[a]||0)+(a===ver?dt:-dt)/(a==='levitar'||ver==='levitar'?.8:.42));soma+=pesos[a]}
      if(e.alvo){S.alvoL=(S.alvoL||V()).copy(e.alvo);root.updateWorldMatrix(true,false);root.worldToLocal(S.alvoL)}else S.alvoL=null;
      let ac=0;for(const a in A){const w=sv(pesos[a]);if(!w)continue;A[a](P1,t);ac+=w;const k=w/ac;if(k===1){pose.p.copy(P1.p);for(const n of nomes)pose.q[n].copy(P1.q[n])}else{pose.p.lerp(P1.p,k);for(const n of nomes)pose.q[n].slerp(P1.q[n],k)}}
      /* cabeca: segue o alvo como predador (cabeca primeiro, pescoco depois), sempre um pouco baixa */
      quadros(pose);const ck=pose.k.chest;let ay=0,ap=.10,ar=0;const hum=HUM[S.humor];
      if(S.alvoL){_v.copy(R.neck).applyQuaternion(ck.q).add(ck.p);_w.copy(S.alvoL).sub(_v).applyQuaternion(_q.copy(ck.q).invert());_w.y-=.17;ay=Math.atan2(_w.x,_w.z);ap=lim(-Math.atan2(_w.y,Math.hypot(_w.x,_w.z)),-.55,.60)+.05;if(Math.abs(ay)>2.5)ay=S.yaw;ay=lim(ay,-1.25,1.25)}
      else if(acao==='ombro'){ay=S.lado*1.15;ap=.14;ar=-S.lado*.10}else if(acao==='andar')ap=.09;else if(acao==='digitar'){ap=.34;ay=.10*Math.sin(t*.6)}else if(acao==='avaliar'){ay=-.42;ap=.20;ar=.09}else{const c=Math.floor(t/3.7),h=x=>((Math.sin(x*127.1)*43758.5)%1+1)%1;ay=(h(c)-.5)*.75;ap=.07+h(c+9)*.07}
      if(S.humor==='avaliando')ar+=.10*Math.sin(t*.45);const cv=S.alvoL?7:5.5;S.yaw=am(S.yaw,ay,cv,dt);S.pit=am(S.pit,ap,cv,dt);S.rol=am(S.rol,ar,3,dt);S.yv=am(S.yv,S.yaw,2.2,dt);
      pose.q.neck.copy(E(S.pit*.35+.04,S.yv*.38,S.rol*.3));pose.q.head.copy(E(S.pit*.65-.0,S.yaw-S.yv*.38,S.rol*.7));
      /* fala, humor e energia */
      S.fala=am(S.fala,S.falaA,S.falaA>S.fala?28:14,dt);const h=S.h;for(const k in h)h[k]=am(h[k],hum[k],3,dt);S.resp+=dt*h.ritmo;const ba=S.resp%1.6,pu=Math.exp(-ba*5)+.55*Math.exp(-Math.max(0,ba-.26)*6)*(ba>.26);U.pulso=S.pulso=lim(pu);
      pose.q.jaw.copy(E(.015+.20*S.fala+(S.humor==='alerta'?.035:0),0,0));
      if(pose.q.face){S.face=am(S.face||0,S.faceA||0,5,dt);const f=S.face,a=sv(f*1.6),b=sv((f-.12)/.88);pose.q.face.copy(E(-1.42*b,0,0));B.face.position.copy(R.face);B.face.position.y+=.020*a;B.face.position.z+=.018*a-.010*b}
      const u=M.u;u.uT.value=t;u.uE.value=(op.brilho??1)*h.en*(.80+.28*pu);const g=(m,k)=>m.userData.g.uK.value=k/Math.max(.05,h.en);g(M.boca,.70*(1+.25*h.olhos)+2.3*S.fala*(.85+.15*Math.sin(t*61)));g(M.olhos,1.7*h.olhos*(.96+.04*Math.sin(t*23))+.35*S.fala);g(M.reator,(1.25+.9*pu*.6+.5*S.fala)*h.en);
      /* aplica */
      B.pelvis.position.copy(pose.p);for(const n of nomes)B[n].quaternion.copy(pose.q[n]);for(const l of'LR'){const s=l==='L'?1:-1;B['pauldron'+l].quaternion.copy(UM).slerp(pose.q['upperArm'+l],.40);B['pauldron'+l].position.copy(R['pauldron'+l]);B['pauldron'+l].position.y+=h.peito*.35}
      root.updateMatrixWorld(true);
      for(const p of pist){_v.setFromMatrixPosition(p.a.matrixWorld);_w.setFromMatrixPosition(p.b.matrixWorld).sub(_v).normalize();for(const b of[p.a,p.b]){b.parent.getWorldQuaternion(_q).invert();b.quaternion.setFromUnitVectors(p.d,_v.copy(_w).applyQuaternion(_q))}p.a.updateMatrixWorld(true);p.b.updateMatrixWorld(true)}
      /* holograma nasce da palma */
      S.holo=am(S.holo,acao==='avaliar'&&pesos.avaliar>.8?1:0,4,dt);holo.visible=S.holo>.01;if(holo.visible){B.handR.localToWorld(holo.position.set(.020,-.055,0));root.worldToLocal(holo.position);holo.scale.setScalar(.3+.7*S.holo);const k=S.holo*(.9+.1*Math.sin(t*17));for(const m of mk)if(m.uniforms)m.uniforms.k.value=k;mk[2].opacity=k*.9;nuc.rotation.set(t*.5,t*.8,0);esf.rotation.y=-t*.35;an[0].rotation.z=t*.4;an[1].rotation.z=-t*.6}
      const j=sv(S.lev);for(const m of jatos)m.visible=j>.02;jm.uniforms.k.value=j*1.6;return U},
    dispose(){for(const k in M)if(M[k].dispose)M[k].dispose()}};
  U.update(0,{});return U}
window.criaUltron=criaUltron;
/* ---------- arsenal: tres armaduras leves, instanciadas ---------- */
const CORES={A:{aco:0xb9bec6,titanio:0xe2e5ea,grafite:0x2a2c31},B:{aco:0x33363c,titanio:0x8d9299,grafite:0x141518},C:{aco:0x5a1216,titanio:0xc9ccd2,grafite:0x1c1a1c}};
/* lugares = {A:[{x,y,z,giro,escala}],B:[...],C:[...]} ou Matrix4. Devolve {root, update(t,energia)} */
function criaArmaduras(T,gltf,lugares,op={}){const root=new T.Group(),mats=[],m4=new T.Matrix4(),q=new T.Quaternion();root.name='arsenal';gltf.scene.updateMatrixWorld(true);
  for(const v of'ABC'){const L=lugares[v];if(!L||!L.length)continue;const M=materiais(T,{...CORES[v],...(op.cores||{})[v]});mats.push(M);
    const pos=L.map(l=>l.isMatrix4?l:new T.Matrix4().compose(new T.Vector3(l.x||0,l.y||0,l.z||0),q.clone().setFromAxisAngle(new T.Vector3(0,1,0),l.giro||0),new T.Vector3().setScalar(l.escala||1)));
    gltf.scene.traverse(n=>{if(!n.isMesh||!(n.name+(n.parent?.name||'')).includes('armadura'+v))return;const k=n.material.name,i=new T.InstancedMesh(n.geometry,M[k],pos.length);i.name='armadura'+v+'_'+k;pos.forEach((p,j)=>i.setMatrixAt(j,m4.multiplyMatrices(p,n.matrixWorld)));i.castShadow=i.receiveShadow=k!=='luz';i.computeBoundingSphere();root.add(i)})}
  return{root,update(t,en=.7){for(const M of mats){M.u.uT.value=t;M.u.uE.value=en*(.9+.1*Math.sin(t*1.3))}}}}
window.criaArmaduras=criaArmaduras;
})();
