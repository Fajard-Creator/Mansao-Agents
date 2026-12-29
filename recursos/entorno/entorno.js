/* ENTORNO DA MANSÃO — penhasco, mar, céu, vegetação, estrada, píer e iate. Three.js r160 (global THREE), WebGL2, sem outras dependências.
   Gerado por ref/monta.sh a partir de nucleo, terreno, mar, obras, vegetacao, iate e entorno.js. Edite lá, não aqui.

   USO
     const ent = await criarEntorno(THREE, { renderer, base: "assets/entorno/tex/" });
     cena.add(ent);                          // sem posição, escala ou rotação: já está nas coordenadas da casa
     camera.far = 9000; camera.updateProjectionMatrix();
     luzPrincipal.position.copy(alvo).addScaledVector(ent.noite > .5 ? ent.luaDirecao : ent.solDirecao, 180);
     ent.update(t, camera);                  // t em segundos, a cada quadro, ANTES de renderizar a cena
     ent.noite = 0..1;                       // 0 entardecer, 1 noite; pode ser animado

   ESCALA  1 unidade = 1 m; piso térreo y = 0; terreno em volta y = -0,30; mar y = -26; mar aberto em +z, estrada em -z.

   CASA    Por padrão o terreno já vem recortado para a casa definitiva (relatorios/planta.json, em ENT.CASA): raios das lajes do térreo e do
           subsolo a cada 5 graus, a partir de +x para +z; terreno aberto sob o subsolo Arsenal (piso -5,40); rampa da garagem do pátio até a porta
           leste (4,5 m de largura, 5,2 x 3,0 m na porta); rasgo e plataforma de voo de 9 m em +z. O que é do entorno: saia de concreto, muros,
           rampa, plataforma até z = 27, torre do elevador e píer. O que é da casa: lajes, paredes do subsolo, pilares.
           Mudou a planta: passe casa: { laje: [72 raios], subsolo: [72 raios], piso, fundo, rampa, voo }. casa: null usa a elipse 'contorno'.

   OPÇÕES  base, renderer (obrigatório), q (densidade: 1 cheio, .6 médio, .35 leve), mar, casa, centro, contorno, raio (derrame de luz da casa),
           solo, patio [x, z, raio], estrada [[x, z]...], rodovia, larguraVia, portao (abertura 0..1), pier (comprimento),
           anguloTorre (graus a partir de +x), fundacao (saia de concreto), saia ("grafite" troca o concreto claro da saia por basalto escuro), led (fio vermelho sob a laje, 0 desliga), iate [x, z, rumo],
           azSol, elSol, azLua, vento (direção), agito (altura das ondas), nevoa, sem: ["obras","vegetacao","iate"] pula partes.

   SAÍDA   ent.update, ent.noite, ent.solDirecao, ent.luaDirecao, ent.alturaChao(x, z), ent.uniformes,
           ent.uniformes.led.value.w (pulso do vermelho), ent.uniformes.casa.value.w (luz que a casa derrama),
           ent.portao(k), ent.elevador(k), k de 0 a 1 (ent.elevadorManual = true para assumir o elevador).

   LUZ     Os materiais têm luz própria; das luzes da cena aproveitam só a SOMBRA da primeira DirectionalLight com castShadow.
           A saída é linear: precisa da mesma curva ACES + gama do pós-processamento da casa.

   CRÉDITOS  Poly Haven, CC0: belfast_sunset_puresky, qwantani_moonrise_puresky, cliff_side, rock_face_03, coast_land_rocks_01, namaqualand_boulder_02/03/05,
             coast_rocks_05, namaqualand_cliff_02, mountainside, searsia_lucida, searsia_burchellii, othonna_cerarioides, wild_rooibos_bush, island_tree_01/02.
             Lancha: "motoryacht 35", angelo raffaele catalano, CC BY 4.0, https://sketchfab.com/3d-models/motoryacht-35-0bdd7a0de7254426890bb5745bb7da6d
             (simplificada; estofados recoloridos). O crédito da lancha é obrigatório na página. O resto é código próprio. */
// Entorno da mansão — núcleo: ruído, curvas, luz comum e carga de arquivos. Script global (sem módulos).
(function () {
  const ENT = (window.ENT = window.ENT || {});
  // ---------- números
  ENT.sorte = (s) => () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const clamp = (ENT.clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x));
  const mix = (ENT.mix = (a, b, t) => a + (b - a) * t);
  const suave = (ENT.suave = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)));
  const P = new Uint8Array(512);
  {
    const r = ENT.sorte(1977), p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  }
  const g3 = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
  const ruido = (ENT.ruido = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z;
    const a = X & 255, b = Y & 255, c = Z & 255, u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const A = P[a] + b, AA = P[A] + c, AB = P[A + 1] + c, B = P[a + 1] + b, BA = P[B] + c, BB = P[B + 1] + c;
    const l = (t, m, n) => m + t * (n - m);
    return l(w, l(v, l(u, g3(P[AA], x, y, z), g3(P[BA], x - 1, y, z)), l(u, g3(P[AB], x, y - 1, z), g3(P[BB], x - 1, y - 1, z))),
      l(v, l(u, g3(P[AA + 1], x, y, z - 1), g3(P[BA + 1], x - 1, y, z - 1)), l(u, g3(P[AB + 1], x, y - 1, z - 1), g3(P[BB + 1], x - 1, y - 1, z - 1))));
  });
  ENT.fbm = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (; o--; ) { s += a * ruido(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 - 3.7; z = z * 2.03 + 1.9; a *= 0.5; } return s; };
  // Cristas: 0 no vale, 1 no topo.
  ENT.crista = (x, y, z, o = 4) => { let s = 0, a = 0.55, p = 1; for (; o--; ) { let n = 1 - Math.abs(ruido(x, y, z)) * 1.7; n = Math.max(0, n) ** 2; s += a * n * p; p = Math.min(1, n * 1.6); x = x * 2.07 + 3.1; y = y * 2.07 + 5.3; z = z * 2.07 - 2.2; a *= 0.48; } return s; };
  // Celular: distâncias F1 e F2 e um número sorteado por bloco.
  const h1 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const cel = { f1: 0, f2: 0, id: 0 };
  ENT.celula = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = 9, b = 9, id = 0;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
      const u = X + i, v = Y + j, w = Z + k, r = h1(u, v, w), dx = u + r - x, dy = v + ((r * 91.7) % 1) - y, dz = w + ((r * 417.3) % 1) - z, d = dx * dx + dy * dy + dz * dz;
      if (d < a) { b = a; a = d; id = r; } else if (d < b) b = d;
    }
    cel.f1 = Math.sqrt(a); cel.f2 = Math.sqrt(b); cel.id = (id * 7919.3) % 1; return cel;
  };
  // Curva Catmull-Rom pelos pontos [x, z, ...], reamostrada com passo variável.
  ENT.curva = (pts, passo = () => 1) => {
    const n = pts[0].length, fim = pts.length - 1, at = (i) => pts[clamp(i, 0, fim)], out = [];
    const ponto = (i, t) => { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), r = []; for (let k = 0; k < n; k++) r.push(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); return r; };
    let ult = ponto(0, 0), acc = 0; out.push(ult);
    for (let i = 0; i < fim; i++) {
      const L = Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]), m = Math.max(8, Math.min(900, Math.ceil(L * 5)));
      for (let j = 1; j <= m; j++) { const p = ponto(i, j / m); acc += Math.hypot(p[0] - ult[0], p[1] - ult[1]); ult = p; if (acc >= passo(p)) { out.push(p); acc = 0; } }
    }
    out.push(ult); return out;
  };
  // Distância de um ponto a uma linha; devolve também a posição ao longo dela e o lado.
  const pr = { d: 0, i: 0, t: 0, lado: 0 };
  ENT.perto = (L, x, z) => {
    let m = 1e18, bi = 0, bt = 0, bl = 0;
    for (let i = 0; i < L.length - 1; i++) {
      const ax = L[i][0], az = L[i][1], bx = L[i + 1][0] - ax, bz = L[i + 1][1] - az, px = x - ax, pz = z - az, t = clamp((px * bx + pz * bz) / (bx * bx + bz * bz + 1e-9)), dx = px - bx * t, dz = pz - bz * t, d = dx * dx + dz * dz;
      if (d < m) { m = d; bi = i; bt = t; bl = bx * pz - bz * px; }
    }
    pr.d = Math.sqrt(m); pr.i = bi; pr.t = bt; pr.lado = bl; return pr;
  };

  // ---------- luz comum a todos os materiais do entorno
  ENT.LAMPS = 16;
  // Cores do ambiente por direção, tiradas dos próprios HDRIs (ref/ceu.py): cima, sol, contra, direita, esquerda.
  const DIA = [[1.06, 1.02, 1.43], [1.78, 1.34, 1.26], [0.37, 0.36, 0.52], [1.0, 0.86, 0.99], [0.46, 0.42, 0.54]],
    NOITE = [[0.72, 1.21, 1.9], [1.6, 2.07, 2.5], [0.39, 0.65, 1.04], [0.55, 0.87, 1.25], [0.57, 0.88, 1.25]];
  ENT.uniformes = (T, o) => {
    const v3 = (a) => new T.Vector3(...a), dir = (az, el) => new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    return {
      tempo: { value: 0 }, noite: { value: 0 }, mar: { value: o.mar },
      azSol: { value: o.azSol }, azLua: { value: o.azLua },
      solDir: { value: dir(o.azSol, o.elSol) }, solCor: { value: v3([2.15, 1.36, 0.8]) },
      luaDir: { value: dir(o.azLua, 0.42) }, luaCor: { value: v3([0.11, 0.155, 0.225]) },
      expo: { value: new T.Vector2(0.44, 0.05) },
      amb: { value: [...DIA, ...NOITE].map(v3) },
      ceuDia: { value: null }, ceuNoite: { value: null },
      nevoa: { value: o.nevoa },
      lamp: { value: Array.from({ length: ENT.LAMPS }, () => new T.Vector4(0, -999, 0, 0)) },
      lampCor: { value: Array.from({ length: ENT.LAMPS }, () => new T.Vector3()) },
      casa: { value: new T.Vector4(o.centro[0], o.centro[1], o.raio, 1) }, casaCor: { value: v3([1.0, 0.62, 0.36]) }, led: { value: new T.Vector4(o.contorno[0] * 0.98, o.contorno[1] * 0.98, o.casa ? -0.55 : -1, o.fundacao ? o.led : 0) },
    };
  };
  ENT.GLSL = `
  #define LN ${ENT.LAMPS}
  uniform float tempo,noite,mar,azSol,azLua,nevoa;uniform vec3 solDir,solCor,luaDir,luaCor,casaCor;uniform vec2 expo;uniform vec3 amb[10];uniform vec4 led;
  uniform sampler2D ceuDia,ceuNoite;uniform vec4 lamp[LN];uniform vec3 lampCor[LN];uniform vec4 casa;
  float sat(float x){return clamp(x,0.,1.);}
  float hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float ruido2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);}
  float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ruido2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}
  vec3 decod(vec3 c){return (exp2(c*7.4008794)-1.)/7.;}
  vec3 domo(sampler2D t,vec3 d,float az,float sobe,float lod){
    float e=asin(clamp(d.y,-1.,1.))*57.29578;
    float v=clamp(.3+e-sobe*(1.-exp(-max(e,0.)*.3))*(1.-smoothstep(10.,40.,e)),.3,71.4)/72.;
    vec3 c=decod(textureLod(t,vec2(.5-(atan(d.x,d.z)-az)*.15915494,v),lod).rgb);return c/(1.+max(c.r,max(c.g,c.b))*.13);
  }
  vec3 ceu(vec3 d,float lod){
    vec3 c=vec3(0.);float z=smoothstep(.9,.975,d.y);
    if(noite<.999)c+=(1.-noite)*expo.x*mix(domo(ceuDia,d,azSol,2.6,lod),amb[0]*.85,z);
    if(noite>.001)c+=noite*expo.y*mix(domo(ceuNoite,d,azLua,0.,lod),amb[5]*.8,z);
    return c;
  }
  // Luz do ceu que chega numa face, vinda de seis direcoes.
  vec3 ceuDifuso(vec3 n){
    vec2 s=normalize(mix(solDir.xz,luaDir.xz,step(.5,noite)));vec3 q=vec3(dot(n.xz,s),n.y,dot(n.xz,vec2(-s.y,s.x))),w=q*q;
    vec3 chaoD=vec3(.34,.25,.19),chaoN=vec3(.10,.13,.17);
    vec3 d=w.x*(q.x>0.?amb[1]:amb[2])+w.y*(q.y>0.?amb[0]:chaoD)+w.z*(q.z>0.?amb[3]:amb[4]);
    vec3 e=w.x*(q.x>0.?amb[6]:amb[7])+w.y*(q.y>0.?amb[5]:chaoN)+w.z*(q.z>0.?amb[8]:amb[9]);
    return d*expo.x*(1.-noite)+e*expo.y*noite;
  }
  vec3 lampadas(vec3 P,vec3 n){
    vec3 c=vec3(0.);
    for(int i=0;i<LN;i++){vec3 v=lamp[i].xyz-P;float r=lamp[i].w,d2=dot(v,v);if(d2<r*r){float k=1.-d2/(r*r);c+=lampCor[i]*k*k/(1.+d2*.35)*(.25+.75*sat(dot(n,v)*inversesqrt(d2)));}}
    // A casa acesa derrama luz quente no terreno em volta.
    vec2 q=P.xz-casa.xy;float l=length(q),f=max(0.,l-casa.z);
    c+=casaCor*casa.w*.34*exp(-f*.16)*exp(-max(0.,-P.y-2.)*.17)*(.35+.65*sat(dot(n.xz,-q/max(l,.01))*.8+.45*n.y))*step(l,casa.z+60.);
    // Fio vermelho sob a laje: banha a saia de concreto e o topo da rocha.
    if(led.w>0.&&P.y<led.z+.3&&P.y>led.z-12.){vec2 e=q/led.xy;float r=length(e),dh=(r-1.)*led.x*.75,dy=P.y-led.z;c+=vec3(1.,.035,.03)*led.w*1.2/(1.+(dh*dh+dy*dy)*.55)*(.45+.55*sat(n.y*.6+.5));}
    return c*(.12+.88*noite);
  }
  vec3 perspectiva(vec3 c,vec3 P){
    vec3 v=P-cameraPosition;float d=length(v);v/=d;
    float f=1.-exp(-d*nevoa*(1.+.8*exp(-max(0.,P.y-mar)*.02)));
    return mix(c,ceu(normalize(vec3(v.x,.035,v.z)),5.)*.93,f);
  }
  `;
  // Sombra do mapa da cena (o sol do aplicativo): 1 fora da area coberta.
  ENT.SOMBRA_V = `#include <common>
  #include <shadowmap_pars_vertex>`;
  ENT.SOMBRA_F = `#include <common>
  #include <packing>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>`;
  // Cria um material do entorno. luz=true recebe a sombra da cena.
  ENT.material = (T, U, { v = "", posicao = "", varia = "", f, uniformes = {}, luz = true, ...resto }) => new T.ShaderMaterial({
    lights: luz,
    uniforms: Object.assign(luz ? T.UniformsUtils.clone(T.UniformsLib.lights) : {}, U, uniformes),
    vertexShader: `${luz ? ENT.SOMBRA_V : "#include <common>"}
    uniform float tempo,noite;varying vec3 vP,vN;${varia}
    ${v}
    void main(){
      vec3 transformed=position,objectNormal=normal;
      ${posicao.includes("//antes") ? posicao : ""}
      vec4 w=vec4(transformed,1.);vec3 n=objectNormal;
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;mat3 im=mat3(instanceMatrix);n=im*(n/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
      #endif
      vec4 worldPosition=modelMatrix*w;n=normalize(mat3(modelMatrix)*n);
      ${posicao.includes("//antes") ? "" : posicao}
      vP=worldPosition.xyz;vN=n;vec3 transformedNormal=normalize(mat3(viewMatrix)*n);${resto.side === T.DoubleSide ? "if(dot(n,cameraPosition-vP)<0.)transformedNormal=-transformedNormal;" : ""}
      ${luz ? "#include <shadowmap_vertex>" : ""}
      gl_Position=projectionMatrix*viewMatrix*worldPosition;
    }`,
    fragmentShader: `${luz ? ENT.SOMBRA_F : "#include <common>"}
    ${ENT.GLSL}varying vec3 vP,vN;${varia}
    ${f.replace("SOMBRA", luz ? "getShadowMask()" : "1.").replace(/}\s*$/, `
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`)}`,
    ...resto,
  });
  // ---------- arquivos
  ENT.carregar = async (T, base) => {
    const L = new T.TextureLoader(), t = (n, srgb, rep = true) => L.loadAsync(base + n).then((m) => { m.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; m.wrapS = T.RepeatWrapping; m.wrapT = rep ? T.RepeatWrapping : T.ClampToEdgeWrapping; m.anisotropy = 8; return m; });
    const [ceuDia, ceuNoite, r1c, r1n, r2c, r2n, cc, cn, meta, bin, lancha] = await Promise.all([
      t("ceu_dia.jpg", false, false), t("ceu_noite.jpg", false, false), t("rocha1_cor.jpg", true), t("rocha1_nor.jpg", false), t("rocha2_cor.jpg", true), t("rocha2_nor.jpg", false), t("chao_cor.jpg", true), t("chao_nor.jpg", false),
      fetch(base + "pecas.json").then((r) => r.json()), fetch(base + "pecas.bin").then((r) => r.arrayBuffer()), fetch(base + "lancha.bin").then((r) => r.arrayBuffer()),
    ]);
    return { ceuDia, ceuNoite, r1c, r1n, r2c, r2n, cc, cn, meta, bin, lancha };
  };
  // Malha compacta (pecas.bin) para BufferGeometry.
  ENT.malha = (T, bin, m, esc) => {
    const p = new Int16Array(bin, m.pos, m.nv * 4), n = new Int8Array(bin, m.nor, m.nv * 4), P2 = new Float32Array(m.nv * 3), N = new Float32Array(m.nv * 3), A = new Float32Array(m.nv);
    for (let i = 0; i < m.nv; i++) { for (let k = 0; k < 3; k++) { P2[i * 3 + k] = (p[i * 4 + k] / 32767) * esc; N[i * 3 + k] = n[i * 4 + k] / 127; } A[i] = n[i * 4 + 3] / 127; }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(P2, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setAttribute("ao", new T.BufferAttribute(A, 1));
    g.setIndex(new T.BufferAttribute(new Uint16Array(bin, m.idx, m.ni), 1)); return g;
  };

  // ---------- céu: domo fotográfico HDR (4 cores por direção), sol, nuvens que andam devagar
  ENT.ceu = (T, U) => {
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: U, depthWrite: false,
      vertexShader: `varying vec3 raio;void main(){vec2 q=(position.xy+vec2(projectionMatrix[2].x,projectionMatrix[2].y))/vec2(projectionMatrix[0].x,projectionMatrix[1].y);raio=vec3(q,-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader: `#include <common>
      ${ENT.GLSL}varying vec3 raio;
      void main(){
        vec3 d=normalize(raio);
        // Duas fases que se alternam: a nuvem anda sem levar o sol junto.
        float f=tempo/90.,a=fract(f),b=fract(f+.5);float k=smoothstep(.02,.35,d.y)*.05;
        vec3 e=normalize(d+vec3(k*(a-.5),0.,k*.4*(a-.5))),g=normalize(d+vec3(k*(b-.5),0.,k*.4*(b-.5)));
        vec3 c=mix(ceu(e,0.),ceu(g,0.),abs(a*2.-1.));
        vec3 s=normalize(vec3(sin(azSol)*.9979,.0645,cos(azSol)*.9979));float q=max(dot(d,s),0.),ang=acos(min(q,1.));
        c+=(1.-noite)*step(-.002,d.y)*vec3(1.,.55,.24)*(9.*(1.-smoothstep(.0052,.0068,ang))+.5*exp(-ang*30.)+.05*exp(-ang*6.));
        c+=(hash2(gl_FragCoord.xy)-.5)*.004*(.2+c);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    m.frustumCulled = false; m.renderOrder = 900; m.name = "ceu"; return m;
  };
})();
;
// Entorno da mansão — terreno: costa, falésia, platô, serras, rochas soltas e mapas assados.
(function () {
  const ENT = window.ENT, { clamp, mix, suave, ruido, fbm, crista, celula } = ENT;
  // Camadas da rocha: espessuras, cores e dureza sorteadas uma vez. A mesma tabela esculpe e pinta.
  const PERIODO = 40;
  const PALETA = [[0xb8a585, 0.72], [0xa38a64, 0.55], [0x94714a, 0.4], [0x7c6a58, 0.62], [0x5d5148, 0.18], [0x8a6142, 0.3], [0xa2957f, 0.85], [0xc4b495, 0.95], [0x6d5f52, 0.45]];
  const tabela = (() => {
    const N = 1024, r = ENT.sorte(41), d = new Float32Array(N), cor = new Float32Array(N * 3);
    let y = 0, ant = -1;
    while (y < N) {
      let k;
      do k = (r() * PALETA.length) | 0; while (k === ant);
      ant = k;
      const e = ((0.22 + r() ** 2.2 * 2.6) / PERIODO) * N, [c, q] = PALETA[k], j = 0.9 + r() * 0.2;
      for (let i = 0; i < e && y < N; i++, y++) {
        d[y] = clamp(q + (r() - 0.5) * 0.12);
        for (let m = 0; m < 3; m++) cor[y * 3 + m] = (((c >> (16 - 8 * m)) & 255) / 255) ** 2.2 * j;
      }
    }
    return { N, d, cor };
  })();
  const cota = (x, y, z) => y + 0.21 * x - 0.07 * z + 1.3 * Math.sin(x * 0.071 + 1) + 0.9 * Math.sin(z * 0.093 + x * 0.031) + 80;
  const dureza = (x, y, z) => {
    const u = ((cota(x, y, z) / PERIODO) % 1) * tabela.N, i = Math.max(0, u | 0), f = u - i;
    return mix(tabela.d[i % tabela.N], tabela.d[(i + 1) % tabela.N], clamp(f));
  };

  ENT.terreno = (T, U, A, o) => {
    const grupo = new T.Group(), MAR = o.mar, [cx, cz] = o.centro, [rx, rz] = o.contorno, rnd = ENT.sorte(9);
    // ---------- contorno da casa: elipse, ou raios medidos na planta
    const C = o.casa, raio = (l) => (a) => { const u = ((((a / 6.283185) % 1) + 1) % 1) * l.length, i = u | 0; return mix(l[i % l.length], l[(i + 1) % l.length], u - i); };
    const rT = C && raio(C.laje), rS = C && C.subsolo && raio(C.subsolo), ponto = (a, k, mais = 0) => (C ? [cx + Math.cos(a) * (rT(a) * k + mais), cz + Math.sin(a) * (rT(a) * k + mais)] : [cx + Math.cos(a) * (rx * k + mais), cz + Math.sin(a) * (rz * k + mais)]);
    const rampa = C && C.rampa && ENT.curva(C.rampa.eixo, () => 1.2);
    // onde o terreno é aberto: subsolo, rampa da garagem e rasgo de voo
    const corte = (x, z, f = 0) => !!C && ((rS && Math.hypot(x - cx, z - cz) < rS(Math.atan2(z - cz, x - cx)) + f) || (C.voo && Math.abs(x - cx) < C.voo.largura / 2 + 0.3 + f && z > cz + 12 && z < cz + C.voo.avanco) || (rampa && x > 0 && ENT.perto(rampa, x, z).d < C.rampa.largura / 2 + 0.5 + f));
    // ---------- linha da costa, da esquerda para a direita, com o mar em +z
    const pont = [];
    for (let a = C ? 188 : 203; a >= (C ? 24 : -23); a -= C ? 13.6 : 15) {
      const t = (a * Math.PI) / 180, k = 1 + 0.028 * Math.sin(a * 0.9) + (a > 20 && a < 160 ? -0.085 : 0);
      const p = ponto(t, k), r = Math.hypot(p[0] - cx, p[1] - cz), g = rS ? Math.max(1, (rS(t) + 1.9) / r) : 1; pont.push([cx + (p[0] - cx) * g, cz + (p[1] - cz) * g]);
    }
    const COSTA = [[-7000, -3600], [-4200, -2100], [-2600, -1150], [-1500, -640], [-980, -300], [-720, -210], [-560, -260], [-440, -215], [-350, -110], [-292, -92], [-240, -150], [-180, -148], [-132, -104], [-104, -84], [-76, -70], ...(C ? [[-56, -52], [-42, -34], [-30.5, -19]] : [[-55, -52], [-40, -31]]),
      ...pont, ...(o.costa === "ombro" ? [[28, 9], [36, 8.6], [43.5, 4], [48, -5], [49.5, -17], [48.5, -29], [53, -41]] : [[41, -30], [51, -42]]), [66, -48], [84, -44], [98, -34], [113, -33], [130, -52], [165, -88], [222, -104], [276, -72], [330, -82], [420, -180], [620, -310], [950, -430], [1700, -900], [3000, -1700], [7000, -4300]];
    const dCasa = C ? (x, z) => Math.hypot(x - cx, z - cz) - rT(Math.atan2(z - cz, x - cx)) : (x, z) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
    const linha = ENT.curva(COSTA, (p) => clamp((Math.hypot(p[0] - cx, p[1] - cz) - 45) * 0.011, 0.42 / o.q, 60));
    const grossa = linha.filter((_, i) => i % 5 === 0 || i === linha.length - 1);
    const dMar = (x, z) => { const p = ENT.perto(grossa, x, z); return p.lado < 0 ? p.d : -p.d; };

    // ---------- estradas: [x, z, y]
    const via = ENT.curva(o.estrada.map((p) => [p[0], p[1]]), () => 1.5), pch = ENT.curva(o.rodovia, () => 5);
    const bruto = (x, z, d) => {
      const c = dCasa(x, z), a = suave(4, 24, c);
      let h = o.solo + a * (3.8 * fbm(x / 41, 3.3, z / 41, 3) + 0.5 * fbm(x / 9, 1.3, z / 9, 2)) + 0.045 * Math.max(0, d - 20) * a;
      h -= 9.5 * Math.exp(-(((x - 72) / 26) ** 2 + ((z + 46) / 20) ** 2)) + 3 * Math.exp(-(((x + 62) / 24) ** 2 + ((z + 62) / 24) ** 2));
      h += suave(170, 420, Math.hypot(x, z)) * (14 * fbm(x / 210, 8, z / 210, 3) + 9);
      if (d > 90) h += suave(90, 420, d) * 34 * crista(x / 260, 4.4, z / 260, 4) + suave(260, 1700, d) * (90 + 400 * crista(x / 1700 + 0.7, 2.2, z / 1700, 4)) * mix(0.5, 1, suave(200, 2400, Math.abs(x)));
      if (o.fundacao) h -= 3.1 * suave(-6, -2.2, c) * (C ? suave(3, 12, z - cz) : suave(-9, 3, z - cz)) * suave(9, 2, c);
      if (d < 7 && c > 1) h -= 0.7 * (1 - clamp(d / 7)) ** 2 * suave(1, 8, c);
      return h;
    };
    for (const p of pch) p[2] = bruto(p[0], p[1], Math.max(30, dMar(p[0], p[1]))) + 0.5;
    for (let k = 0; k < 60; k++) for (let i = 1; i < pch.length - 1; i++) pch[i][2] = (pch[i - 1][2] + pch[i + 1][2] + pch[i][2] * 2) / 4;
    {
      const b = via[via.length - 1], q = ENT.perto(pch, b[0], b[1]), y1 = mix(pch[q.i][2], pch[q.i + 1][2], q.t);
      via.forEach((p, i) => { const t = i / (via.length - 1); p[2] = mix(o.nivelVia, y1, t * t * (3 - 2 * t)); });
    }
    const H = (x, z, d = dMar(x, z)) => {
      let h = bruto(x, z, d);
      for (const [L, a, b] of [[pch, 8, 24], [via, o.larguraVia / 2 + 1.2, 13]]) {
        if (L === via && (x < -70 || x > 60 || z > -10 || z < -190)) continue;
        if (d < 10 || Math.abs(x) > 640) continue;
        const q = ENT.perto(L, x, z);
        if (q.d < b) h = mix(mix(L[q.i][2], L[q.i + 1][2], q.t) - 0.16, h, suave(a, b, q.d));
      }
      // Pátio de chegada: disco plano atrás da casa.
      const dp = Math.hypot(x - o.patio[0], z - o.patio[1]);
      if (dp < o.patio[2] + 12) h = mix(o.nivelVia - 0.16, h, suave(o.patio[2] + 1, o.patio[2] + 12, dp));
      return h;
    };

    // ---------- grade do platô e das serras (o passo cresce com a distância)
    const nx = Math.round(330 * Math.sqrt(o.q)), nz = Math.round(230 * Math.sqrt(o.q)), S = 32, a = 5.7;
    const X = Array.from({ length: nx + 1 }, (_, i) => S * Math.sinh(a * ((2 * i) / nx - 1))), Z = Array.from({ length: nz + 1 }, (_, i) => 30 - S * Math.sinh((a * i) / nz));
    const passo = (x, z) => Math.max((Math.sqrt(1 + (x / S) ** 2) * S * a * 2) / nx, (Math.sqrt(1 + ((30 - z) / S) ** 2) * S * a) / nz);

    // ---------- faixa da falésia
    const nc = linha.length, FACE = Math.round(78 * Math.sqrt(o.q)), FUNDO = 24, DENTRO = [1, 0.72, 0.46, 0.25, 0.1], ND = DENTRO.length, nr = ND + FACE + FUNDO;
    const pos = new Float32Array(nc * nr * 3), aoC = new Float32Array(nc * nr), desl = new Float32Array(nc * nr), base = [];
    const nor = linha.map((p, i) => {
      const b = linha[Math.min(nc - 1, i + 1)], w = Math.max(1, Math.round(5 / Math.max(0.42, Math.hypot(b[0] - p[0], b[1] - p[1])))), A2 = linha[Math.max(0, i - w)], B = linha[Math.min(nc - 1, i + w)], dx = B[0] - A2[0], dz = B[1] - A2[1], l = Math.hypot(dx, dz);
      return [-dz / l, dx / l];
    });
    for (let k = 0; k < 3; k++) {
      const c = nor.map((n) => [...n]);
      for (let i = 2; i < nc - 2; i++) { let u = 0, v = 0; for (let j = -2; j < 3; j++) { u += c[i + j][0]; v += c[i + j][1]; } const l = Math.hypot(u, v); nor[i] = [u / l, v / l]; }
    }
    {
      const m = (nc / 2) | 0, p = linha[m], n = nor[m];
      if ((p[0] - cx) * n[0] + (p[1] - cz) * n[1] < 0) nor.forEach((n2) => { n2[0] *= -1; n2[1] *= -1; });
    }
    for (let i = 0; i < nc; i++) {
      const [px, pz] = linha[i], [ux, uz] = nor[i], c = dCasa(px, pz), ds = i ? Math.hypot(px - linha[i - 1][0], pz - linha[i - 1][1]) : 60;
      const topo = H(px, pz, 0.01), Hc = topo - MAR, larg = 1.6 + 1.7 * passo(px, pz), fino = 1 - suave(1.2, 5, ds), esc = clamp(Hc / 26, 0.6, 2.2);
      const inclin = mix(0.1, 0.42, clamp(0.5 + 1.1 * ruido(px / 27, 5.5, pz / 27))) * mix(1, 0.6, suave(12, 0, c)), pe = 3.5 + 3 * ruido(px / 19, 9, pz / 19);
      for (let j = 0; j < nr; j++) {
        const k = i * nr + j;
        let x, y, z, d = 0;
        if (j < ND) { const f = DENTRO[j] * larg; x = px - ux * f; z = pz - uz * f; y = H(x, z, f); }
        else {
          const m = j - ND;
          let fora, h;
          if (m < FACE) { h = (m / (FACE - 1)) * Hc; fora = 0.55 * Math.sqrt(Math.min(h, 1.6)) + inclin * Math.max(0, h - 1) + pe * suave(Hc - 9, Hc + 1.5, h); }
          else { const q = (m - FACE + 1) / FUNDO; h = Hc + 11.5 * q ** 0.9; fora = 0.7 + inclin * (Hc - 1) + pe * suave(Hc - 9, Hc + 1.5, h) + 21 * q ** 1.35; }
          x = px + ux * fora; z = pz + uz * fora; y = topo - h;
          const e = suave(0.2, 5, h) * esc, fundo = 1 - 0.6 * suave(Hc, Hc + 8, h);
          // contrafortes e grotas
          d += (crista(px / 23 + 0.02 * h, (y + 0.4 * px) / 74, pz / 23, 3) - 0.42) * 6.2 * e;
          d += 3 * e * fbm(x / 8.5, y / 11, z / 8.5, 3) * fino;
          // camadas duras saem, moles recuam
          d += (dureza(x, y, z) - 0.5) * 1.75 * suave(0.4, 3, h) * fino * fundo;
          if (fino > 0.02) {
            // blocos fraturados, deitados na direção das camadas
            const w = celula(x / 2.9 + 0.35 * ruido(x / 3, y / 3, z / 3), (y + 0.21 * x) / 1.75, z / 2.9), q1 = w.f2 - w.f1;
            d += ((w.id - 0.5) * 1.35 - 0.42 * (1 - suave(0, 0.16, q1))) * suave(0.6, 3.5, h) * fino * fundo;
            const v = celula(x / 1.05 + 9, y / 0.75, z / 1.05);
            d += ((v.id - 0.5) * 0.36 - 0.12 * (1 - suave(0, 0.14, v.f2 - v.f1))) * suave(0.3, 1.5, h) * fino * fundo;
            d += 0.2 * fbm(x / 0.9, y / 0.9, z / 0.9, 2) * fino * suave(0.1, 1, h);
          }
          // entalhe que a onda cava
          d -= 1.5 * Math.exp(-(((y - MAR - 0.9) / 1.3) ** 2)) * (0.6 + ruido(px / 7, 2, pz / 7)) * fino;
          x += ux * d; z += uz * d; y += h < Hc ? 0.12 * d * suave(1, 4, h) : 0;
          // a rocha nunca recua para dentro da saia de concreto do subsolo
          if (rS && y > -11 && z > cz - 16) {
            const r = Math.hypot(x - cx, z - cz), g = Math.atan2(z - cz, x - cx), min = Math.max(mix(rT(g) * 0.972, rS(g) + 0.55, clamp((-0.43 - y) / 5.6) ** 0.8), rS(g) + 0.55) + 0.85 + 0.45 * ruido(x / 1.7, y / 1.1, z / 1.7);
            if (r < min) { const f = 1 + ((min - r) / r) * suave(-11, -8.8, y); x = cx + (x - cx) * f; z = cz + (z - cz) * f; }
          }
        }
        desl[k] = d; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      }
      base.push({ x: px, z: pz, ux, uz, topo, ds, c });
    }
    // oclusão pela concavidade: relevo comparado com a média em volta
    for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) {
      let s = 0, n = 0;
      for (let u = -5; u <= 5; u += 2) for (let v = -5; v <= 5; v += 2) { const p = i + u, q = j + v; if (p >= 0 && p < nc && q >= 0 && q < nr) { s += desl[p * nr + q]; n++; } }
      aoC[i * nr + j] = clamp(0.78 + (desl[i * nr + j] - s / n) * 0.42, 0.22, 1);
    }
    const idx = new Uint32Array((nc - 1) * (nr - 1) * 6);
    for (let i = 0, w = 0; i < nc - 1; i++) for (let j = 0; j < nr - 1; j++) { const p = i * nr + j; idx[w++] = p; idx[w++] = p + 1; idx[w++] = p + nr; idx[w++] = p + nr; idx[w++] = p + 1; idx[w++] = p + nr + 1; }
    const vira = (g, ruim) => { // garante face para fora
      g.computeVertexNormals();
      if (!ruim(g.attributes.normal)) return;
      const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
      g.computeVertexNormals();
    };
    const fal = new T.BufferGeometry();
    fal.setAttribute("position", new T.BufferAttribute(pos, 3)); fal.setAttribute("ao", new T.BufferAttribute(aoC, 1)); fal.setIndex(new T.BufferAttribute(idx, 1));
    vira(fal, (n) => { let s = 0; for (let i = (nc * 0.3) | 0; i < nc * 0.7; i += 3) for (let j = ND + 10; j < ND + 50; j += 7) s += n.getX(i * nr + j) * base[i].ux + n.getZ(i * nr + j) * base[i].uz; return s < 0; });

    // ---------- platô
    const gp = new Float32Array((nx + 1) * (nz + 1) * 3), dd = new Float32Array((nx + 1) * (nz + 1)), gi = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const k = i * (nz + 1) + j, x = X[i], z = Z[j], d = dMar(x, z), lw = 1.6 + 1.7 * passo(x, z);
      dd[k] = d;
      gp[k * 3] = x; gp[k * 3 + 1] = d > 0.2 ? H(x, z, d) - 0.1 * (1 - suave(lw * 0.72, lw, d)) : 0; gp[k * 3 + 2] = z;
      if (i && j) { const q = k - (nz + 1); if (Math.min(d, dd[k - 1], dd[q], dd[q - 1]) > 1.5) gi.push(q - 1, k - 1, k, q - 1, k, q); }
    }
    const pla = new T.BufferGeometry();
    pla.setAttribute("position", new T.BufferAttribute(gp, 3)); pla.setAttribute("ao", new T.BufferAttribute(new Float32Array(dd.length).fill(1), 1)); pla.setIndex(new T.BufferAttribute(new Uint32Array(gi), 1));
    vira(pla, (n) => { let s = 0; for (let i = 0; i < n.count; i += 97) s += n.getY(i); return s < 0; });

    // ---------- material de rocha e chão
    const lut = new Uint8Array(tabela.N * 4);
    for (let i = 0; i < tabela.N; i++) { for (let m = 0; m < 3; m++) lut[i * 4 + m] = Math.sqrt(tabela.cor[i * 3 + m]) * 255; lut[i * 4 + 3] = tabela.d[i] * 255; }
    const lutT = new T.DataTexture(lut, tabela.N, 1); lutT.wrapS = T.RepeatWrapping; lutT.magFilter = T.LinearFilter; lutT.minFilter = T.LinearMipmapLinearFilter; lutT.generateMipmaps = true; lutT.needsUpdate = true;
    const mascara = () => { // máscara vista de cima, 8 cm por ponto
      if (!C) return { corte: { value: null }, corteA: { value: new T.Vector4(0, 0, 0, 0) } };
      const N = 1024, S = 84, mx = cx + 8, mz = cz - 12, c = document.createElement("canvas"), k = c.getContext("2d"), p = (x, z) => [((x - mx) / S + 0.5) * N, ((z - mz) / S + 0.5) * N]; c.width = c.height = N;
      k.fillStyle = "#000"; k.fillRect(0, 0, N, N); k.fillStyle = k.strokeStyle = "#fff";
      if (rS) { k.beginPath(); for (let i = 0; i < 180; i++) { const a = (i / 180) * 6.283185, r = rS(a) + 0.1; k.lineTo(...p(cx + Math.cos(a) * r, cz + Math.sin(a) * r)); } k.fill(); }
      if (rampa) { k.lineWidth = ((C.rampa.largura + 0.3) / S) * N; k.beginPath(); for (const q of rampa) k.lineTo(...p(q[0], q[1])); k.stroke(); }
      if (C.voo) { const a = p(cx - C.voo.largura / 2 - 0.12, cz + 12), b = p(cx + C.voo.largura / 2 + 0.12, cz + C.voo.avanco); k.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
      const t = new T.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return { corte: { value: t }, corteA: { value: new T.Vector4(mx, mz, S, C.fundo) } };
    };
    const manchas = { value: null }, manchasArea = { value: new T.Vector3(0, 0, 1) };
    const F = `
    uniform sampler2D r1c,r1n,r2c,r2n,cc,cn,lut,mato,manchas,corte;uniform vec4 corteA;uniform vec3 manchasArea;uniform vec2 praia;
    vec3 gX,gY;
    vec3 tri(sampler2D t,vec3 p,vec3 w,float s){vec3 c=vec3(0.);p*=s;vec3 a=gX*s,b=gY*s;
      if(w.x>.0)c+=w.x*textureGrad(t,p.zy,a.zy,b.zy).rgb;if(w.y>.0)c+=w.y*textureGrad(t,p.xz,a.xz,b.xz).rgb;if(w.z>.0)c+=w.z*textureGrad(t,p.xy,a.xy,b.xy).rgb;return c;}
    vec3 triN(sampler2D t,vec3 p,vec3 w,vec3 n,float s,float k){vec3 r=vec3(0.),q;p*=s;vec3 a=gX*s,b=gY*s;
      if(w.x>.0){q=textureGrad(t,p.zy,a.zy,b.zy).xyz*2.-1.;q.xy*=k;r+=w.x*vec3(q.xy+n.zy,abs(q.z)*n.x).zyx;}
      if(w.y>.0){q=textureGrad(t,p.xz,a.xz,b.xz).xyz*2.-1.;q.xy*=k;r+=w.y*vec3(q.xy+n.xz,abs(q.z)*n.y).xzy;}
      if(w.z>.0){q=textureGrad(t,p.xy,a.xy,b.xy).xyz*2.-1.;q.xy*=k;r+=w.z*vec3(q.xy+n.xy,abs(q.z)*n.z);}
      return normalize(r);}
    float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
    void main(){
      if(corteA.z>0.&&vP.y>corteA.w){vec2 q=(vP.xz-corteA.xy)/corteA.z+.5;if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))&&textureLod(corte,q,0.).r>.5)discard;}
      vec3 P=vP,N0=normalize(vN);gX=dFdx(P);gY=dFdy(P);
      float dist=length(P-cameraPosition),hs=P.y-mar;
      vec3 Ng=normalize(cross(gX,gY)+N0*1e-7);vec3 w=pow(mix(abs(N0),abs(Ng),.6),vec3(6.));w=max(w-.025*(w.x+w.y+w.z),0.);w/=w.x+w.y+w.z;
      float nA=fbm2(P.xz*.05+P.y*.03),nB=ruido2(vec2(P.x+P.z,P.y*1.3)*.33);
      // --- rocha
      float cota=P.y+.21*P.x-.07*P.z+1.3*sin(P.x*.071+1.)+.9*sin(P.z*.093+P.x*.031)+80.+(nB-.5)*.35;
      vec4 cam=textureGrad(lut,vec2(cota/40.,.5),vec2((gX.y+.21*gX.x)/40.,0.),vec2((gY.y+.21*gY.x)/40.,0.));vec3 lc=mix(cam.rgb*cam.rgb,vec3(.235,.185,.135),.36+.34*smoothstep(.45,.7,ruido2(vec2((P.x-P.z)*.07,P.y*.11)+9.)));
      float mR=smoothstep(.35,.65,fbm2(vec2(P.x+P.z,P.y)*.11+5.));
      vec3 t1=tri(r1c,P,w,1./5.6),t2=tri(r2c,P,w,1./4.1);
      float macro=lum(tri(r2c,P+9.,w,1./31.))/.16,l=mix(lum(t1)/.118,lum(t2)/.163,mR);
      vec3 rocha=lc*l;rocha=mix(rocha,mix(t1*vec3(.75,1.4,2.7),t2*vec3(.92,1.,1.12),mR),.3)*(.62+.42*macro);
      float risco=ruido2(vec2((P.x+P.z)*.9,P.y*.05))*ruido2(vec2((P.x-P.z)*.31+4.,P.y*.02));
      rocha*=1.-.5*smoothstep(.36,.62,risco);
      rocha=mix(rocha,vec3(lum(rocha))*vec3(1.04,1.,.95),.42);
      vec3 n=normalize(mix(triN(r1n,P,w,N0,1./5.6,1.25),triN(r2n,P,w,N0,1./4.1,1.25),mR));
      if(dist<60.)n=normalize(n+(triN(r2n,P,w,N0,1./.93,1.)-N0)*.55*(1.-smoothstep(25.,60.,dist)));
      // --- chao: terra clara, capim seco, manchas verdes
      float plano=smoothstep(.66,.84,N0.y+(nB-.5)*.16+(l-1.)*.05);
      vec3 g=textureGrad(cc,P.xz/6.5,gX.xz/6.5,gY.xz/6.5).rgb,g2=textureGrad(cc,P.zx/27.+.4,gX.zx/27.,gY.zx/27.).rgb;float gl=lum(g)/.062,gm=lum(g2)/.062;
      vec3 terra=mix(vec3(.205,.145,.09),vec3(.30,.225,.115),smoothstep(.3,.62,nA+.12*(gm-1.)));
      terra=mix(terra,vec3(.105,.115,.045),smoothstep(.5,.72,fbm2(P.xz*.083+11.)+.1*(gm-1.))*.75);
      vec3 chao=terra*(.45+.55*gl)*(.6+.4*gm);
      vec3 nc=triN(cn,P,vec3(0.,1.,0.),N0,1./6.5,1.);
      // Mato distante: copas pintadas onde nao ha planta de verdade.
      float longe=smoothstep(60.,115.,length(P.xz)),am=0.;
      if(longe>0.){
        vec4 a=textureGrad(mato,P.xz/38.,gX.xz/38.,gY.xz/38.),b=textureGrad(mato,P.zx/131.+.3,gX.zx/131.,gY.zx/131.);
        float dens=smoothstep(.25,.6,fbm2(P.xz*.0061+3.)+.35*(N0.z*-.6-.1)+.12*(b.r-.5));
        am=longe*max(smoothstep(.5,.62,a.r+.42*dens-.2)*.95,smoothstep(.45,.7,b.r+.3*dens-.15)*.85*smoothstep(150.,500.,dist));
        vec3 cop=mix(vec3(.052,.062,.026),vec3(.108,.105,.05),a.a)*(.55+.75*a.r);
        chao=mix(chao,cop,am);vec2 q=(a.gb*2.-1.)*.9*am*(1.-smoothstep(400.,1500.,dist));nc=normalize(nc+vec3(q.x,0.,q.y));plano=max(plano,longe*smoothstep(.35,.6,N0.y));
      }
      plano*=smoothstep(3.5,6.5,hs);
      vec3 alb=mix(rocha,chao,plano);n=normalize(mix(n,nc,plano));
      // --- faixa do mar: craca escura, alga, rocha molhada, areia grossa
      float alt=hs+(nB-.5)*2.2,molh=1.-smoothstep(1.2,3.6,alt);
      float areia=smoothstep(.8,.93,N0.y)*(1.-smoothstep(1.6,3.2,hs))*smoothstep(-3.,-.5,hs)*praia.x;
      alb*=mix(1.,.62,(1.-smoothstep(2.6,5.4,alt)));alb=mix(alb,vec3(.028,.03,.014)*(.4+l*.7),(1.-smoothstep(.1,1.5,alt))*.72);
      alb=mix(alb,vec3(.21,.165,.115)*(.6+.4*gl)*mix(1.,.5,molh),areia);
      alb*=mix(1.,.55,molh*(1.-areia*.5));
      // --- manchas no chao: contato e sombra comprida das plantas
      vec2 mu=(P.xz-manchasArea.xy)/manchasArea.z+.5;vec4 mc=vec4(1.);
      if(all(greaterThan(mu,vec2(.001)))&&all(lessThan(mu,vec2(.999))))mc=textureLod(manchas,mu,0.);
      float k=mix(1.,mc.r,smoothstep(.45,.8,N0.y)),ao=vAO.x*mix(.6,1.,smoothstep(.45,1.15,l))*k;
      // --- luz
      float ndl=dot(n,solDir),som=SOMBRA*vAO.y*mix(1.,mc.g,smoothstep(.4,.75,N0.y));
      vec3 luz=solCor*sat(ndl)*som*(1.-noite)+luaCor*sat(dot(n,luaDir))*noite+ceuDifuso(n)*ao+lampadas(P,n)*ao;
      vec3 c=alb*luz;
      vec3 V=normalize(cameraPosition-P);float fr=.04+.5*pow(1.-sat(dot(n,V)),5.);
      if(molh>.01){vec3 R=reflect(-V,n);R.y=abs(R.y);vec3 h=normalize(V+solDir);c+=molh*fr*ao*(ceu(R,6.)*.8+solCor*som*(1.-noite)*pow(sat(dot(n,h)),90.)*9.);}
      gl_FragColor=vec4(perspectiva(c,P),1.);
    }`;
    const comuns = { r1c: { value: A.r1c }, r1n: { value: A.r1n }, r2c: { value: A.r2c }, r2n: { value: A.r2n }, cc: { value: A.cc }, cn: { value: A.cn }, lut: { value: lutT }, mato: { value: ENT.mato(T) }, manchas, manchasArea, ...mascara(), praia: { value: new T.Vector2(1, 0) } };
    const cria = (inst) => ENT.material(T, U, {
      varia: "varying vec2 vAO;", v: `attribute float ao;${inst ? "attribute vec2 luzI;" : "attribute float sol;"}`,
      posicao: inst ? "vAO=vec2(mix(.45,1.1,ao)*luzI.x,luzI.y);" : "vAO=vec2(ao,sol);", f: F, uniformes: comuns,
    });
    const mat = cria(false), matI = cria(true);
    for (const [g, nome] of [[fal, "falesia"], [pla, "plato"]]) {
      g.setAttribute("sol", new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
      const m = new T.Mesh(g, mat); m.name = nome; m.receiveShadow = true; grupo.add(m);
    }

    // ---------- rochas escaneadas: matacões no pé, lajes e paredões encaixados na encosta
    const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), Es = new T.Vector3(), soltas = {};
    const poe = (nome, x, y, z, ry, s, rxz = 0, sy = 1) => { if (y > -8 && corte(x, z, s * 0.9)) return; E.set((rnd() - 0.5) * rxz, ry, (rnd() - 0.5) * rxz); (soltas[nome] ||= []).push(M.compose(V.set(x, y, z), Q.setFromEuler(E), Es.set(s, s * sy, s)).clone()); };
    const sup = (i, j) => { const k = (i * nr + clamp(j, 0, nr - 1)) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; };
    const fila = (y, i) => { let j = ND; while (j < nr - 1 && pos[(i * nr + j) * 3 + 1] > y) j++; return j; };
    const perto = base.map((b, i) => i).filter((i) => Math.hypot(base[i].x - cx, base[i].z - cz) < 150);
    for (let k = 0; k < 620 * o.q; k++) {
      const i = perto[(rnd() * perto.length) | 0], b = base[i];
      if (rnd() > 0.35 + 0.65 * suave(80, 20, b.c)) continue;
      const y = MAR + 1.4 - 5 * rnd() ** 1.3, [x, , z] = sup(i, fila(y, i)), f = rnd() ** 2 * 5, t = rnd(), s = (0.35 + rnd() ** 3 * 1.7) * (y > MAR - 1.6 ? 1 : 1.35);
      poe(t < 0.42 ? "bloco1" : t < 0.78 ? "bloco2" : "grupo", x + b.ux * f, y + 0.15, z + b.uz * f, rnd() * 6.3, s, 1.1, 0.8 + rnd() * 0.5);
    }
    for (const [nome, n, y0, dy, s0, prof, sy] of [["falesia1", 15, 3, 9, 0.8, 2.1, 1.25], ["falesia2", 13, 7, 9, 0.75, 1.5, 1.1]]) for (let k = 0; k < n; k++) {
      const i = perto[(((k + 0.12 + rnd() * 0.76) / n) * perto.length) | 0], b = base[i], y = MAR + y0 + rnd() * dy, [x, , z] = sup(i, fila(y, i)), s = s0 + rnd() * 0.45;
      poe(nome, x - b.ux * prof * s, y, z - b.uz * prof * s, Math.atan2(b.ux, b.uz) + (rnd() - 0.5) * 0.3, s, 0.22, sy);
    }
    // ilhotas e farilhões
    for (const [x, z, s, h] of o.farilhoes) for (let k = 0; k < 6; k++) {
      const g = rnd() * 6.3, r = rnd() * 3 * s;
      poe(k < 3 ? "bloco1" : k < 5 ? "laje" : "grupo", x + Math.cos(g) * r, MAR - 0.8 + (k < 3 ? 0.9 * s * h * rnd() : 0), z + Math.sin(g) * r, g, s * (0.9 + rnd() * 0.8) * (k < 3 ? 1.1 : 1), 0.5, k < 3 ? h * 1.25 : 1);
    }
    // beirada: pedras que quebram a linha do corte
    for (const i of perto) { const b = base[i]; if (rnd() < 0.09 && b.c > 3) { const f = 0.4 - rnd() * 2.6; poe(rnd() < 0.5 ? "bloco2" : "bloco1", b.x + b.ux * f, b.topo - 0.25 - 0.5 * Math.max(0, f), b.z + b.uz * f, rnd() * 6.3, 0.3 + rnd() ** 2 * 0.75, 0.6, 0.8); } }
    for (let k = 0; k < 90; k++) {
      const x = (rnd() - 0.5) * 230, z = -18 - rnd() * 120, d = dMar(x, z);
      if (d < 3 || dCasa(x, z) < 4 || ENT.perto(via, x, z).d < 5.5 || Math.hypot(x - o.patio[0], z - o.patio[1]) < o.patio[2] + 2) continue;
      poe(rnd() < 0.3 ? "laje" : rnd() < 0.6 ? "bloco1" : "bloco2", x, H(x, z, d) - 0.12, z, rnd() * 6.3, 0.3 + rnd() ** 2.5 * 1.1, 0.4, 0.75);
    }
    const inst = [];
    for (const [nome, l] of Object.entries(soltas)) {
      const g = ENT.malha(T, A.bin, A.meta[nome].malha, A.meta[nome].esc), m = new T.InstancedMesh(g, matI, l.length);
      l.forEach((x, i) => m.setMatrixAt(i, x));
      g.setAttribute("luzI", new T.InstancedBufferAttribute(new Float32Array(l.length * 2).fill(1), 2));
      m.name = "rocha-" + nome; m.receiveShadow = true; grupo.add(m); inst.push(m);
    }
    return { grupo, H: (x, z) => H(x, z), dMar, dCasa, via, pch, base, linha, sup, fila, nr, ND, FACE, pos, fal, pla, inst, manchas, manchasArea, perto, corte, ponto, rT, rS, rampa };
  };

  // Ladrilho de copas vistas de cima: R relevo, GB normal, A tom.
  ENT.mato = (T) => {
    const N = 512, h = new Float32Array(N * N), tom = new Float32Array(N * N), r = ENT.sorte(5);
    for (let k = 0; k < 1500; k++) {
      const x = (r() * N) | 0, y = (r() * N) | 0, R = 5 + r() ** 2.4 * 22, t = r();
      for (let j = Math.floor(-R); j <= R; j++) for (let i = Math.floor(-R); i <= R; i++) {
        const d = Math.hypot(i, j) / R;
        if (d >= 1) continue;
        const p = ((y + j) & (N - 1)) * N + ((x + i) & (N - 1)), q = Math.sqrt(1 - d * d) * (0.45 + (0.5 * R) / 27) * (0.75 + 0.5 * ruido(i * 0.33 + k, j * 0.33, 1));
        if (q > h[p]) { h[p] = q; tom[p] = t; }
      }
    }
    const b = new Uint8Array(N * N * 4), at = (i, j) => h[(j & (N - 1)) * N + (i & (N - 1))];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const p = (j * N + i) * 4;
      b[p] = clamp(h[j * N + i]) * 255; b[p + 1] = clamp(0.5 - (at(i + 1, j) - at(i - 1, j)) * 1.6) * 255; b[p + 2] = clamp(0.5 - (at(i, j + 1) - at(i, j - 1)) * 1.6) * 255; b[p + 3] = tom[j * N + i] * 255;
    }
    const t = new T.DataTexture(b, N, N);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  };

  // Mapa visto de cima: altura e distância até a terra. Alimenta espuma, cor da água, sombra e oclusão.
  ENT.mapa = (T, renderer, grupo, cx, cz, S, N, mar) => {
    const cena = new T.Scene(), m = new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexShader: `varying float y;void main(){vec4 w=vec4(position,1.);
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;
      #endif
      w=modelMatrix*w;y=w.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying float y;void main(){gl_FragColor=vec4(y,0.,0.,1.);}`,
    });
    grupo.updateWorldMatrix(true, true);
    grupo.traverse((q) => {
      if (!q.isMesh) return;
      const c = q.isInstancedMesh ? new T.InstancedMesh(q.geometry, m, q.count) : new T.Mesh(q.geometry, m);
      if (q.isInstancedMesh) c.instanceMatrix = q.instanceMatrix;
      c.frustumCulled = false; cena.add(c);
    });
    const cam = new T.OrthographicCamera(-S / 2, S / 2, S / 2, -S / 2, 1, 2600);
    cam.position.set(cx, 1500, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz);
    const rt = new T.WebGLRenderTarget(N, N, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), cor = new T.Color(), raw = new Float32Array(N * N * 4);
    const al = renderer.getClearAlpha(), tm = renderer.toneMapping, ac = renderer.autoClear, antes = renderer.getRenderTarget(), so = renderer.shadowMap.enabled;
    renderer.getClearColor(cor); renderer.toneMapping = T.NoToneMapping; renderer.autoClear = true; renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(cena, cam); renderer.readRenderTargetPixels(rt, 0, 0, N, N, raw);
    renderer.setRenderTarget(antes); renderer.setClearColor(cor, al); renderer.toneMapping = tm; renderer.autoClear = ac; renderer.shadowMap.enabled = so;
    rt.dispose(); m.dispose();
    const alt = new Float32Array(N * N), D = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) { const v = raw[i * 4]; alt[i] = v === 0 ? mar - 26 : v; D[i] = alt[i] > mar + 0.12 ? 0 : 1e12; }
    // transformada de distância exata (Felzenszwalb)
    const f = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
    const linha = (at, set) => {
      let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
      for (let q = 0; q < N; q++) f[q] = at(q);
      for (let q = 1; q < N; q++) {
        let s;
        for (;;) { const r = v[k]; s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r); if (s > z[k] || k === 0) break; k--; }
        if (s <= z[k]) { v[0] = q; k = 0; z[1] = 1e20; } else { k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
      }
      k = 0;
      for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); }
    };
    for (let x = 0; x < N; x++) linha((q) => D[q * N + x], (q, r) => (D[q * N + x] = r));
    for (let y = 0; y < N; y++) linha((q) => D[y * N + q], (q, r) => (D[y * N + q] = r));
    const out = new Uint16Array(N * N * 4), mf = T.DataUtils.toHalfFloat, e = S / N;
    for (let i = 0; i < N * N; i++) { out[i * 4] = mf(alt[i] - mar); out[i * 4 + 1] = mf(Math.min(400, Math.sqrt(D[i]) * e)); out[i * 4 + 3] = mf(1); }
    const t = new T.DataTexture(out, N, N, T.RGBAFormat, T.HalfFloatType);
    t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
    const ler = (x, z2) => { const i = Math.round(((x - cx) / S + 0.5) * N - 0.5), j = Math.round((0.5 - (z2 - cz) / S) * N - 0.5); return i < 0 || j < 0 || i >= N || j >= N ? -999 : alt[j * N + i]; };
    return { textura: t, area: new T.Vector4(cx, cz, S, 0), ler };
  };

  // Sol e céu que cada ponto enxerga, calculados uma vez sobre o mapa de altura.
  ENT.assarLuz = (ter, mapa, U) => {
    const s = U.solDir.value, dirs = Array.from({ length: 10 }, (_, i) => [Math.cos(i * 0.628), Math.sin(i * 0.628)]);
    const calc = (ENT.luzEm = (x, y, z, nx, ny, nz, folga) => {
      let vis = 1;
      x += nx * 0.7; y += ny * 0.7 + folga; z += nz * 0.7;
      for (let t = 1.2; t < 110; t *= 1.22) { const h = mapa.ler(x + s.x * t, z + s.z * t), g = y + s.y * t - h; if (h > -900) vis = Math.min(vis, clamp(0.5 + (g * 6) / t)); if (vis <= 0) break; }
      let oc = 0, n = 0;
      for (const [a, b] of dirs) {
        if (a * nx + b * nz < -0.35) continue;
        let m = 0;
        for (let t = 1.5; t < 40; t *= 1.8) { const h = mapa.ler(x + a * t, z + b * t); if (h > -900) m = Math.max(m, (h - y) / t); }
        oc += 1 / Math.sqrt(1 + m * m); n++;
      }
      return [n ? 0.35 + 0.65 * (oc / n) : 1, vis];
    });
    for (const g of [ter.fal, ter.pla]) {
      const p = g.attributes.position, n = g.attributes.normal, a = g.attributes.ao, l = g.attributes.sol, R = mapa.area.z / 2 - 2, fo = new Float32Array(p.count).fill(1), fv = l.array.slice();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        if (Math.abs(x - mapa.area.x) > R || Math.abs(z - mapa.area.y) > R) continue;
        const [o, v] = calc(x, p.getY(i), z, n.getX(i), n.getY(i), n.getZ(i), 0.25);
        fo[i] = o; fv[i] = v;
      }
      // na falésia a grade é regular: suaviza o serrilhado do mapa de altura
      if (g === ter.fal) for (const f of [fo, fv, fo, fv]) { const c = f.slice(), nr = ter.nr, nc = p.count / nr; for (let i = 1; i < nc - 1; i++) for (let j = 1; j < nr - 1; j++) { let s = 0; for (let u = -1; u < 2; u++) for (let w = -1; w < 2; w++) s += c[(i + u) * nr + j + w] * (2 - Math.abs(u)) * (2 - Math.abs(w)); f[i * nr + j] = s / 16; } }
      for (let i = 0; i < p.count; i++) { a.array[i] *= fo[i]; l.array[i] = fv[i]; }
      a.needsUpdate = l.needsUpdate = true;
    }
    for (const m of ter.inst) {
      const l = m.geometry.attributes.luzI, e = m.instanceMatrix.array;
      for (let i = 0; i < m.count; i++) { const g = m.name.includes("falesia") ? 5 : 1.5, [o, v] = calc(e[i * 16 + 12], e[i * 16 + 13] + 0.8, e[i * 16 + 14], s.x * g + (g > 2 ? e[i * 16 + 8] * 4 : 0), 0.5, s.z * g + (g > 2 ? e[i * 16 + 10] * 4 : 0), 0.3); l.setXY(i, o, v); }
      l.needsUpdate = true;
    }
  };
})();
;
// Entorno da mansão — oceano: espectro de ondas em 3 cascatas (texturas repetidas), espuma, profundidade e reflexos.
(function () {
  const ENT = window.ENT, { sorte } = ENT;
  ENT.mar = (T, renderer, U, o) => {
    const r = sorte(23), N = 40, G = 9.81;
    // Cada cascata soma N ondas com vetor de onda inteiro, por isso a textura se repete sem emenda.
    const CASC = [
      { L: 236, min: 15, max: 118, abre: 0.55, incl: 0.0032, res: 128 }, // vaga longa
      { L: 47, min: 2.6, max: 15, abre: 1.0, incl: 0.0085, res: 256 }, // vento
      { L: 9.7, min: 0.32, max: 2.6, abre: 1.7, incl: 0.0125, res: 256 }, // ondulação miúda
    ];
    const vento = o.vento; // direção para onde as ondas correm, em radianos (x=sen, z=cos)
    for (const c of CASC) {
      const w = [], usado = new Set();
      let g = 0;
      while (w.length < N && g++ < 60000) {
        const l = Math.exp(Math.log(c.min) + r() * Math.log(c.max / c.min)), u = r() * 2 - 1, th = vento + Math.sign(u) * Math.abs(u) ** 1.5 * c.abre * 1.5, k = 6.28318 / l;
        const i = Math.round((Math.sin(th) * k * c.L) / 6.28318), j = Math.round((Math.cos(th) * k * c.L) / 6.28318), id = i + "," + j;
        if ((!i && !j) || usado.has(id)) continue;
        usado.add(id);
        const kx = (i * 6.28318) / c.L, kz = (j * 6.28318) / c.L, kk = Math.hypot(kx, kz), da = Math.atan2(kx, kz) - vento;
        w.push({ kx, kz, kk, a: (Math.exp(-((da / c.abre) ** 2)) + 0.05) * kk ** -1.75 * (0.6 + 0.8 * r()), w: Math.sqrt(G * kk), f: r() * 6.283 });
      }
      const s = w.reduce((t, q) => t + (q.a * q.kk) ** 2 / 2, 0), e = Math.sqrt((c.incl * o.agito) / s);
      c.ondas = w.map((q) => new T.Vector4(q.kx, q.kz, q.a * e, q.f)); c.w = w; c.n = w.length;
      while (c.ondas.length < N) c.ondas.push(new T.Vector4());
      const rt = (res, mip) => new T.WebGLRenderTarget(res, res, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: mip ? T.LinearMipmapLinearFilter : T.LinearFilter, generateMipmaps: mip, anisotropy: mip ? 8 : 1 });
      c.nor = rt(c.res, true); c.des = c.L > 20 ? rt(128, false) : null;
    }
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false;
    const cenaQ = new T.Scene(), camQ = new T.Camera(); cenaQ.add(quad);
    const passe = (saida) => new T.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { onda: { value: CASC[0].ondas }, L: { value: 1 } },
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 st;uniform vec4 onda[${N}];uniform float L;
      void main(){vec2 x=st*L;float h=0.,xx=0.,zz=0.,xz=0.;vec2 s=vec2(0.),d=vec2(0.);
        for(int i=0;i<${N};i++){vec4 w=onda[i];float k=length(w.xy)+1e-6,f=dot(w.xy,x)+w.w,c=w.z*cos(f),n=w.z*sin(f);h+=c;s-=w.xy*n;d+=w.xy/k*n;xx+=w.x*w.x/k*c;zz+=w.y*w.y/k*c;xz+=w.x*w.y/k*c;}
        ${saida}}`,
    });
    const pNor = passe(`float J=(1.-1.25*xx)*(1.-1.25*zz)-1.5625*xz*xz;gl_FragColor=vec4(s,J,h);`), pDes = passe(`gl_FragColor=vec4(-1.15*d.x,h,-1.15*d.y,1.);`);
    // ladrilho de espuma: R renda larga, G renda fina, B ruído
    const esp = new T.WebGLRenderTarget(512, 512, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 8 });
    const pEsp = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 st;
      vec2 h(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
      float ru(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(mod(i,n)).x,h(mod(i+vec2(1,0),n)).x,f.x),mix(h(mod(i+vec2(0,1),n)).x,h(mod(i+1.,n)).x,f.x),f.y);}
      float fb(vec2 s,float n){float a=.5,t=0.;for(int i=0;i<4;i++){t+=a*ru(s*n,n);n*=2.;a*=.5;}return t;}
      float cel(vec2 s,float n){vec2 p=s*n,i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=g+h(mod(i+g,n))-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
      void main(){vec2 q=st+.035*(vec2(fb(st,6.),fb(st+.37,6.))-.5);
        vec2 w2=.11*(vec2(fb(st+.11,5.),fb(st+.73,5.))-.5);float A=1.-smoothstep(.0,.26,cel(q+w2,13.)),B=1.-smoothstep(.0,.36,cel(q-w2*.8,31.)),C=1.-smoothstep(0.,.5,cel(st+w2*.3,73.));A*=.35+.9*smoothstep(.3,.62,fb(st+.5,7.));
        float n=fb(st,5.);gl_FragColor=vec4(clamp(A*.62+B*.38+.2*C*A,0.,1.),clamp(B*.6+C*.5,0.,1.),n,1.);}` });
    let espuma = false;
    const calcular = (t) => {
      const antes = renderer.getRenderTarget(), ac = renderer.autoClear, xr = renderer.shadowMap.autoUpdate;
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      if (!espuma) { quad.material = pEsp; renderer.setRenderTarget(esp); renderer.render(cenaQ, camQ); espuma = true; }
      for (const c of CASC) {
        c.ondas.forEach((v, i) => { const q = c.w[i]; if (q) v.w = q.f - ((q.w * t) % 6.283185307); });
        for (const [p, alvo] of [[pNor, c.nor], [pDes, c.des]]) {
          if (!alvo) continue;
          p.uniforms.onda.value = c.ondas; p.uniforms.L.value = c.L; quad.material = p; p.uniformsNeedUpdate = true;
          renderer.setRenderTarget(alvo); renderer.render(cenaQ, camQ);
        }
      }
      renderer.setRenderTarget(antes); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = xr;
    };
    // Malha em leque: fina perto da casa, até o horizonte.
    const seg = Math.round(300 * Math.sqrt(o.q)), raios = [];
    for (let R = 14; R < 9000; R *= 1 + 0.026 / Math.sqrt(o.q)) raios.push(R + 0.0);
    const P = new Float32Array(raios.length * (seg + 1) * 3), I = [];
    raios.forEach((R, i) => { for (let j = 0; j <= seg; j++) { const a = (j / seg) * 6.2831853, k = (i * (seg + 1) + j) * 3; P[k] = Math.sin(a) * R + o.centro[0]; P[k + 1] = 0; P[k + 2] = Math.cos(a) * R + o.centro[1]; if (i && j) { const q = i * (seg + 1) + j, p = q - seg - 1; I.push(p - 1, q - 1, q, p - 1, q, p); } } });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(I), 1));
    const un = {
      c0: { value: CASC[0].nor.texture }, c1: { value: CASC[1].nor.texture }, c2: { value: CASC[2].nor.texture }, d0: { value: CASC[0].des.texture }, d1: { value: CASC[1].des.texture }, tEsp: { value: esp.texture },
      mapaP: { value: null }, mapaL: { value: null }, areaP: { value: new T.Vector4() }, areaL: { value: new T.Vector4() },
      iateM: { value: new T.Matrix4() }, iateOn: { value: 0 },
    };
    const COMUM = `uniform sampler2D mapaP,mapaL;uniform vec4 areaP,areaL;
    vec2 terra(vec2 p){vec2 u=vec2((p.x-areaP.x)/areaP.z+.5,.5-(p.y-areaP.y)/areaP.z);
      if(all(greaterThan(u,vec2(.004)))&&all(lessThan(u,vec2(.996))))return textureLod(mapaP,u,0.).xy;
      u=vec2((p.x-areaL.x)/areaL.z+.5,.5-(p.y-areaL.y)/areaL.z);if(all(greaterThan(u,vec2(.004)))&&all(lessThan(u,vec2(.996))))return textureLod(mapaL,u,0.).xy;return vec2(-26.,400.);}`;
    const m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: Object.assign({}, U, un),
      vertexShader: `uniform sampler2D d0,d1;uniform float mar;varying vec3 vP;varying vec2 vQ;${COMUM}
      void main(){vec3 p=position;p.y=mar;vQ=p.xz;float r=length(p.xz-cameraPosition.xz);vec2 t=terra(p.xz);
        float a=smoothstep(-.5,-9.,t.x)*.8+.2,f=1.-smoothstep(500.,1600.,r);
        vec3 d=textureLod(d0,p.xz/${CASC[0].L.toFixed(1)},0.).xyz*a*f+textureLod(d1,p.xz/${CASC[1].L.toFixed(1)},0.).xyz*(1.-smoothstep(60.,220.,r))*(.4+.6*a);
        p+=d;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `#include <common>
      ${ENT.GLSL}uniform sampler2D c0,c1,c2,tEsp;uniform mat4 iateM;uniform float iateOn;varying vec3 vP;varying vec2 vQ;${COMUM}
      // caixa no espaco do iate: distancia de entrada, ou -1
      float caixa(vec3 o,vec3 d,vec3 a,vec3 b){vec3 i=1./d,t0=(a-o)*i,t1=(b-o)*i,mn=min(t0,t1),mx=max(t0,t1);float n=max(mn.x,max(mn.y,mn.z)),f=min(mx.x,min(mx.y,mx.z));return f>max(n,0.)?max(n,0.):-1.;}
      float corda(vec3 o,vec3 d,vec3 a,vec3 b){vec3 i=1./d,t0=(a-o)*i,t1=(b-o)*i,mn=min(t0,t1),mx=max(t0,t1);return min(mx.x,min(mx.y,mx.z))-max(max(mn.x,max(mn.y,mn.z)),0.);}
      void main(){
        vec2 q=vQ;vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;
        float fp=max(length(dFdx(q)),length(dFdy(q)));
        vec2 t=terra(q);float fundo=max(0.,-t.x),d=t.y;
        vec4 a=texture(c0,q/${CASC[0].L.toFixed(1)}),b=texture(c1,q/${CASC[1].L.toFixed(1)}),c=texture(c2,q/${CASC[2].L.toFixed(1)});
        vec2 q3=mat2(.8,.6,-.6,.8)*q;vec4 e=texture(c2,q3/3.7+.31),b2=texture(c1,q3/83.);
        float raso=smoothstep(0.,7.,fundo),lufa=.62+.76*smoothstep(.3,.7,fbm2(q*.011+tempo*.013));
        vec2 s=a.xy*(.3+.7*raso)+(b.xy*.8+vec2(b2.x*.8+b2.y*.6,b2.y*.8-b2.x*.6)*.5)*lufa+(c.xy*.75+vec2(e.x*.8+e.y*.6,e.y*.8-e.x*.6)*.5)*lufa;
        // o que a textura já não resolve vira rugosidade
        float var=.0011+${(o.agito).toFixed(3)}*lufa*(.0032*(1.-exp(-pow(fp/24.,2.)))+.0085*(1.-exp(-pow(fp/3.2,2.)))+.0125*(1.-exp(-pow(fp/.42,2.))));
        vec3 n=normalize(vec3(-s.x,1.,-s.y));float cv=max(dot(n,V),.0);
        float c1v=max(cv,.03),F=.02+.98*pow(1.-c1v,5.*exp(-2.69*sqrt(var)))/(1.+22.7*pow(var,.75));
        // --- espuma: crista que quebra, arrebentação e renda na beira
        float J=min(b.z,1.)*min(a.z,1.),cap=smoothstep(.70,.44,J+.16*(1.-lufa))*step(d,399.)+smoothstep(.70,.5,J)*step(399.,d)*.5;
        vec2 deriva=vec2(tempo*.05,-tempo*.03);
        vec4 e1=texture(tEsp,q/11.+deriva*.1+s*.08),e2=texture(tEsp,q3/4.3-deriva*.12-s*.06);
        float ru=fbm2(q*.13+vec2(tempo*.02,0.)),ru2=fbm2(q*.047+7.),pulso=.5+.5*sin(tempo*.62+ru*7.+q.x*.045),alc=3.2+4.8*pulso*ru*1.6;
        float beira=1.-smoothstep(alc*.25,alc,d);
        float faixa=0.;for(int i=0;i<2;i++){float z=d+tempo*(.85-.2*float(i))+ru*9.+ru2*26.+float(i)*5.5,fz=fract(z/11.);faixa=max(faixa,smoothstep(.0,.05,fz)*smoothstep(.34,.05,fz));}
        faixa*=smoothstep(15.,3.,d)*smoothstep(.42,.62,ru*.55+ru2*.55)*smoothstep(0.,.8,fundo);
        float renda=e1.r*.85+e2.g*.45,massa=clamp(beira*1.25+faixa*.85+cap*.75,0.,1.);
        float resto=(smoothstep(26.,3.,d)*smoothstep(.40,.62,ru*.5+ru2*.55))*.62;
        float esp=smoothstep(1.-massa*1.12,1.34-massa*1.12,renda*.82+.24*e2.b)+resto*smoothstep(.42,.95,e1.r+.2*e2.r)*.55;
        esp=clamp(mix(esp,massa*.72+resto*.15,smoothstep(.05,.5,fp)),0.,1.)*step(.001,fundo+.4);
        // --- luz que entra e volta: fundo, coluna de água, crista contra o sol
        vec3 ceuI=ceuDifuso(vec3(0.,1.,0.)),sol=solCor*(1.-noite)+luaCor*noite;vec3 sd=normalize(mix(solDir,luaDir,step(.5,noite)));
        vec3 I=ceuI+sol*sd.y*.8;float cam=fundo/max(.35,sqrt(1.-(1.-V.y*V.y)*.56));
        vec3 T=exp(-cam*vec3(.52,.17,.145)),leito=mix(vec3(.075,.062,.042),vec3(.17,.14,.095),smoothstep(.4,.7,ru))*(.7+.6*b.w);
        vec3 agua=vec3(.0065,.036,.047)+vec3(.006,.052,.045)*exp(-d*.045);
        float onda=clamp(a.w*.45+b.w*1.1+.25,0.,1.4);
        vec3 vol=(leito*T+agua*(1.-T))*I;
        vol+=sol*vec3(.010,.075,.058)*onda*onda*pow(sat(dot(-V,normalize(sd+n*.35))*.5+.5),4.)*1.3;
        vol+=vec3(.02,.075,.07)*I*esp*.6;
        // --- reflexo: céu; falésia marchada no mapa de altura; casco do iate
        vec3 R=reflect(-V,n);R.y=abs(R.y);R.y+=sqrt(var)*(1.-cv)*.55;R=normalize(R);
        float lod=clamp(log2(sqrt(var)*900.)*.8,0.,7.);vec3 refl=ceu(R,lod);
        if(d<75.&&dist<420.){float oc=0.,hy=0.;float k=1.2;for(int i=0;i<9;i++){vec3 p=vP+R*k;float h=terra(p.xz).x+mar;float g=h-p.y;if(g>0.){float w=smoothstep(0.,1.6+k*.05,g);if(w>oc){oc=w;hy=p.y-mar;}}k*=1.55;}
          vec3 pedra=mix(vec3(.045,.04,.034),vec3(.21,.165,.12),smoothstep(1.,7.,hy));vec3 nr=normalize(vec3(-R.x,.25,-R.z));refl=mix(refl,pedra*(ceuDifuso(nr)*.8+sol*sat(dot(nr,sd))*.8+lampadas(vP+R*6.,nr)),oc*.93);}
        if(iateOn>.5){vec3 lo=(iateM*vec4(vP,1.)).xyz,ld=mat3(iateM)*R;ld.y=max(ld.y,.02);
          if(dot(lo.xz,lo.xz)<4900.){float t1=caixa(lo,ld,vec3(-17.,0.,-3.4),vec3(14.,3.2,3.4)),t2=caixa(lo,ld,vec3(-11.,3.2,-2.7),vec3(5.,7.4,2.7));
            float tt=t1>=0.?t1:t2;if(tt>=0.){vec3 lp=lo+ld*tt;float vid=t1>=0.?0.:smoothstep(.2,.3,abs(fract((lp.y-3.4)/2.1)-.5));vec3 wn=normalize(vec3(-R.x,.1,-R.z));
              vec3 cs=vec3(.72,.71,.69)*(ceuDifuso(wn)+sol*sat(dot(wn,sd)))*(1.-.85*vid)+vid*noite*vec3(.9,.55,.26)*.55+noite*vec3(.09,.06,.035);float cd=max(corda(lo,ld,vec3(-17.,0.,-3.4),vec3(14.,3.2,3.4)),corda(lo,ld,vec3(-11.,3.2,-2.7),vec3(5.,7.4,2.7)));refl=mix(refl,cs*.8,.82*smoothstep(0.,.9+tt*.12,cd));}
            float su=length(max(abs(lo.xz)-vec2(15.,2.6),0.));vol+=noite*vec3(.03,.62,.72)*.55*exp(-su*.42);vol*=mix(1.,.45+.55*noite,exp(-su*1.1));}}
        // --- brilho do sol, da lua e das lâmpadas pela distribuição de inclinações
        vec3 c3=mix(vol,refl,F);
        float v2=var+.0007;
        {vec3 h=normalize(V+sd);float zz=max(dot(h,n),1e-3),t2=(1.-zz*zz)/(zz*zz),D=exp(-t2/(2.*v2))/(6.2832*v2*zz*zz*zz*zz),fh=.02+.98*pow(1.-max(dot(V,h),0.),5.);
          c3+=sol*min(D*fh/(4.*max(c1v,.12)),14.)*.36*smoothstep(-.01,.05,sd.y);}
        if(noite>.02)for(int i=0;i<LN;i++){vec3 l=lamp[i].xyz-vP;float d2=dot(l,l);if(lamp[i].w<=0.||d2>9000.)continue;l*=inversesqrt(d2);vec3 h=normalize(V+l);float zz=max(dot(h,n),1e-3),t2=(1.-zz*zz)/(zz*zz),w2=v2+.002;
          c3+=noite*lampCor[i]*min(exp(-t2/(2.*w2))/(6.2832*w2),24.)*(.02+.98*pow(1.-max(dot(V,h),0.),5.))/(1.+d2*.02)*.6;}
        // --- espuma por cima
        vec3 bran=vec3(.83,.86,.87)*(ceuI*.92+sol*(sat(dot(n,sd))*.7+sd.y*.4)+lampadas(vP,n)*.6);
        c3=mix(c3,bran*(.72+.28*e2.g),esp*.93);
        gl_FragColor=vec4(perspectiva(c3,vP),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    m.name = "mar"; m.frustumCulled = false; m.renderOrder = 5;
    // Altura da vaga num ponto, para o iate, a boia e o flutuante.
    const altura = (x, z, t) => { let h = 0; for (const c of CASC.slice(0, 2)) for (let i = 0; i < c.n; i++) { const v = c.ondas[i], q = c.w[i]; h += v.z * Math.cos(v.x * x + v.y * z + q.f - q.w * t); } return h; };
    return { malha: m, calcular, altura, un, alvos: CASC, tris: I.length / 3 };
  };

  // Borrifo das ondas que batem na pedra.
  ENT.borrifo = (T, U, pontos) => {
    const POR = 16, n = pontos.length * POR, r = sorte(77), g = new T.InstancedBufferGeometry();
    const p = new T.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute("position", p.attributes.position); g.setAttribute("uv", p.attributes.uv);
    const o = new Float32Array(n * 3), v = new Float32Array(n * 4), f = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const [x, y, z, ux, uz, fase] = pontos[(i / POR) | 0]; o.set([x + (r() - 0.5) * 3, y, z + (r() - 0.5) * 3], i * 3); const e = 1.2 + r() * 2.6; v.set([ux * e + (r() - 0.5) * 2, 2.6 + r() * 5.2, uz * e + (r() - 0.5) * 2, r()], i * 4); f.set([fase + r() * 0.05, 0.6 + r() * 1.4], i * 2); }
    g.setAttribute("o", new T.InstancedBufferAttribute(o, 3)); g.setAttribute("v", new T.InstancedBufferAttribute(v, 4)); g.setAttribute("f", new T.InstancedBufferAttribute(f, 2)); g.instanceCount = n;
    const m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 o;attribute vec4 v;attribute vec2 f;uniform float tempo;varying vec2 st;varying float al;varying vec3 vP;
      void main(){float c=fract(tempo/9.5+f.x),t=c*9.5;vec3 p=o+vec3(v.x,v.y,v.z)*t;p.y-=3.6*t*t;float vida=sat2(t);al=vida;st=uv*.5+vec2(step(.5,v.w),step(.5,fract(v.w*7.)))*.5;
        float s=f.y*(1.1+t*1.5);vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);p+=(X*position.x+Y*position.y)*s*step(.001,vida);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`.replace("void main", "float sat2(float t){return smoothstep(0.,.22,t)*(1.-smoothstep(.7,2.3,t));}\nvoid main"),
      fragmentShader: `#include <common>
      ${ENT.GLSL}varying vec2 st;varying float al;varying vec3 vP;
      void main(){vec2 c=fract(st*2.)-.5;float a=smoothstep(.5,.05,length(c)+.32*(fbm2(st*17.)-.45))*al*.5;if(a<.004)discard;vec3 l=vec3(.85,.88,.9)*(ceuDifuso(vec3(0.,1.,0.))+solCor*.55*(1.-noite)+luaCor*noite);gl_FragColor=vec4(perspectiva(l,vP),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    }));
    m.frustumCulled = false; m.renderOrder = 20; m.name = "borrifo"; return m;
  };
})();
;
// Entorno da mansão — obra civil: fundação na rocha, pátio, estrada, muro, portão, torre do elevador, píer e luzes.
(function () {
  const ENT = window.ENT, { clamp, mix, suave, sorte } = ENT;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  // Acabamentos: cor linear, rugosidade, refletância, tipo no shader, luz própria.
  ENT.ACAB = {
    concreto: { cor: [0.56, 0.54, 0.51], rug: 0.72, f0: 0.03, tipo: 0 }, branco: { cor: [0.74, 0.73, 0.71], rug: 0.5, f0: 0.035, tipo: 0.2 }, basalto: { cor: [0.055, 0.055, 0.06], rug: 0.55, f0: 0.04, tipo: 0 },
    asfalto: { cor: [0.052, 0.052, 0.055], rug: 0.86, f0: 0.03, tipo: 1 }, rodovia: { cor: [0.075, 0.074, 0.074], rug: 0.88, f0: 0.03, tipo: 1.5 }, piso: { cor: [0.36, 0.345, 0.32], rug: 0.6, f0: 0.035, tipo: 5 },
    madeira: { cor: [0.27, 0.165, 0.09], rug: 0.62, f0: 0.035, tipo: 2 }, teca: { cor: [0.42, 0.265, 0.145], rug: 0.6, f0: 0.035, tipo: 2.5 },
    grafite: { cor: [0.05, 0.052, 0.06], rug: 0.38, f0: 0.25, tipo: 3 }, aco: { cor: [0.34, 0.35, 0.37], rug: 0.2, f0: 0.55, tipo: 3 }, gel: { cor: [0.63, 0.63, 0.635], rug: 0.16, f0: 0.05, tipo: 3 }, casco: { cor: [0.018, 0.022, 0.032], rug: 0.1, f0: 0.06, tipo: 3 },
    vidro: { cor: [0.012, 0.014, 0.018], rug: 0.05, f0: 0.075, tipo: 4 }, vidroApagado: { cor: [0.012, 0.014, 0.018], rug: 0.05, f0: 0.075, tipo: 3 }, estofado: { cor: [0.62, 0.59, 0.54], rug: 0.9, f0: 0.02, tipo: 3 },
    luz: { cor: [1, 0.72, 0.42], rug: 1, f0: 0, tipo: 6, luz: 2.6 }, luzVermelha: { cor: [1, 0.05, 0.05], rug: 1, f0: 0, tipo: 6, luz: 3.2 }, luzBranca: { cor: [1, 0.95, 0.88], rug: 1, f0: 0, tipo: 6, luz: 4 }, luzAgua: { cor: [0.1, 0.85, 1], rug: 1, f0: 0, tipo: 6, luz: 1.6 },
  };
  ENT.Obra = () => {
    const p = [], n = [], c = [], q = [], u = [], ix = [];
    const O = {
      v(P, N, m, uv = [0, 0], k = 1) { p.push(...P); n.push(...N); c.push(m.cor[0] * k, m.cor[1] * k, m.cor[2] * k); q.push(m.rug, m.f0, m.tipo, m.luz || 0); u.push(...uv); return p.length / 3 - 1; },
      tri(a, b, d) { ix.push(a, b, d); },
      quad(a, b, d, e, m, uv) { const N = nz(cz(sub(b, a), sub(e, a))), L = Math.hypot(...sub(b, a)), H = Math.hypot(...sub(e, a)), g = uv || [[0, 0], [L, 0], [L, H], [0, H]], v = [a, b, d, e].map((x, i) => O.v(x, N, m, g[i])); ix.push(v[0], v[1], v[2], v[0], v[2], v[3]); },
      // malha regular de pontos com normais suaves; linhas[i][j] = [x,y,z]
      faixa(L, m, { vira = false, fecha = false, uv, k } = {}) {
        const I = L.length, J = L[0].length, b = p.length / 3, sg = vira ? -1 : 1; let su = 0; const ac = [];
        for (let i = 0; i < I; i++) { if (i) su += Math.hypot(...sub(L[i][J >> 1], L[i - 1][J >> 1])); let sv = 0; for (let j = 0; j < J; j++) { if (j) sv += Math.hypot(...sub(L[i][j], L[i][j - 1]));
          const a0 = L[Math.max(0, i - 1)][j], a1 = L[Math.min(I - 1, i + 1)][j], jm = fecha ? (j === 0 ? J - 2 : j - 1) : Math.max(0, j - 1), jp = fecha ? (j === J - 1 ? 1 : j + 1) : Math.min(J - 1, j + 1); let N = cz(sub(a1, a0), sub(L[i][jp], L[i][jm])); if (Math.hypot(...N) < 1e-9) N = [0, 1, 0];
          O.v(L[i][j], nz(N).map((x) => x * sg), m, uv ? uv(i, j, su, sv) : [su, sv], k ? k(i, j) : 1); } }
        for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - 1; j++) { const a = b + i * J + j, d = a + J; if (vira) ix.push(a, a + 1, d, d, a + 1, d + 1); else ix.push(a, d, a + 1, d, d + 1, a + 1); }
        return O;
      },
      // caixa com aresta chanfrada; base no centro, giro em y, inclinação opcional
      caixa(x, y, z, w, h, d, m, ry = 0, ch = 0.02, rx = 0) {
        const C = Math.cos(ry), S = Math.sin(ry), c2 = Math.cos(rx), s2 = Math.sin(rx), rot = (v) => { const Y = v[1] * c2 - v[2] * s2, Z = v[1] * s2 + v[2] * c2; return [v[0] * C + Z * S, Y, -v[0] * S + Z * C]; }, X = [w / 2, h / 2, d / 2], id = {}; ch = Math.min(ch, w / 3, h / 3, d / 3);
        for (const a of [-1, 1]) for (const b of [-1, 1]) for (const e of [-1, 1]) for (let ax = 0; ax < 3; ax++) { const s = [a, b, e], v = s.map((g, i) => g * (X[i] - (i === ax ? 0 : ch))), N = [0, 0, 0]; N[ax] = s[ax]; const r = rot(v); id[[a, b, e, ax]] = O.v([r[0] + x, r[1] + y, r[2] + z], rot(N), m, ax === 0 ? [v[2], v[1]] : ax === 1 ? [v[0], v[2]] : [v[0], v[1]]); }
        const g = (a, b, d, e) => { const P = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], N = cz(sub(P(b), P(a)), sub(P(d), P(a))), M = [0, 1, 2].map((k) => n[a * 3 + k] + n[b * 3 + k] + n[d * 3 + k]); if (N[0] * M[0] + N[1] * M[1] + N[2] * M[2] < 0) { ix.push(a, d, b); if (e !== undefined) ix.push(a, e, d); } else { ix.push(a, b, d); if (e !== undefined) ix.push(a, d, e); } };
        for (const s of [-1, 1]) { g(id[[s, -1, -1, 0]], id[[s, 1, -1, 0]], id[[s, 1, 1, 0]], id[[s, -1, 1, 0]]); g(id[[-1, s, -1, 1]], id[[1, s, -1, 1]], id[[1, s, 1, 1]], id[[-1, s, 1, 1]]); g(id[[-1, -1, s, 2]], id[[1, -1, s, 2]], id[[1, 1, s, 2]], id[[-1, 1, s, 2]]);
          if (ch > 0) for (const t of [-1, 1]) { g(id[[s, t, -1, 0]], id[[s, t, 1, 0]], id[[s, t, 1, 1]], id[[s, t, -1, 1]]); g(id[[s, -1, t, 0]], id[[s, 1, t, 0]], id[[s, 1, t, 2]], id[[s, -1, t, 2]]); g(id[[-1, s, t, 1]], id[[1, s, t, 1]], id[[1, s, t, 2]], id[[-1, s, t, 2]]); for (const e of [-1, 1]) g(id[[s, t, e, 0]], id[[s, t, e, 1]], id[[s, t, e, 2]]); } }
        return O;
      },
      tubo(L, r, m, S = 6) { const R = []; for (let i = 0; i < L.length; i++) { const a = nz(sub(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)])), h = Math.abs(a[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], s = nz(cz(a, h)), t = cz(s, a); R.push(Array.from({ length: S + 1 }, (_, k) => { const g = (k / S) * 6.28319, C = Math.cos(g) * r, D = Math.sin(g) * r; return [0, 1, 2].map((q2) => L[i][q2] + s[q2] * C + t[q2] * D); })); } return O.faixa(R, m, { fecha: true, vira: true }); },
      disco(x, y, z, r, m, S = 48, r0 = 0) { const L = [r0, r].map((R) => Array.from({ length: S + 1 }, (_, k) => [x + Math.cos((k / S) * 6.28319) * R, y, z + Math.sin((k / S) * 6.28319) * R])); const b = p.length / 3; L.forEach((l, i) => l.forEach((P) => O.v(P, [0, 1, 0], m, [P[0] - x, P[2] - z]))); for (let k = 0; k < S; k++) { const a = b + k, d = a + S + 1; ix.push(a, a + 1, d, d, a + 1, d + 1); } return O; },
      fim(T) { const g = new T.BufferGeometry(); for (const [k, a, s] of [["position", p, 3], ["normal", n, 3], ["cor", c, 3], ["par", q, 4], ["uv", u, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.setIndex(ix); return g; },
    };
    return O;
  };
  ENT.matObra = (T, U, local = false) => ENT.material(T, U, {
    varia: "varying vec3 vCor;varying vec4 vPar;varying vec2 vST;varying vec3 vL;", v: "attribute vec3 cor;attribute vec4 par;", posicao: "vCor=cor;vPar=par;vST=uv;vL=position;", side: T.DoubleSide,
    f: `// comodo visto pelo vidro: s em metros na fachada, d = direcao para dentro (lateral, altura, fundo)
    vec3 comodo(vec2 s,vec3 d){
      const float W=4.6,H=2.7,D=3.6;float cel=floor(s.x/W),h=hash2(vec2(cel,3.7)),h2=hash2(vec2(cel,9.1));vec3 o=vec3(s.x-cel*W,clamp(s.y,.05,H-.05),0.);d.z=max(d.z,.08);d.xy+=vec2(1e-4);
      float tx=((d.x>0.?W:0.)-o.x)/d.x,ty=((d.y>0.?H:0.)-o.y)/d.y,tz=D/d.z,t=min(tx,min(ty,tz));vec3 p=o+d*t;float lx=min(p.x,W-p.x);
      vec2 g=fract(vec2(p.x,p.z)/1.15)-.5;vec3 c;
      if(t==tz){c=mix(vec3(.52,.36,.22),vec3(.30,.18,.10),step(.5,h))*(.35+.65*exp(-pow((p.x-W*.5)/1.5,2.)))*(.55+.45*p.y/H);float q=step(abs(p.x-W*.5),.85)*step(abs(p.y-1.55),.5);c=mix(c,mix(vec3(.05,.06,.08),vec3(.5,.12,.08),step(.6,h2)),q*step(.35,h));}
      else if(t==ty)c=d.y>0.?vec3(.62,.46,.30)*.55+vec3(1.,.8,.55)*5.*smoothstep(.10,.05,length(g)):vec3(.20,.115,.06)*(.6+1.1*exp(-dot(g,g)*7.));
      else c=vec3(.50,.36,.24)*(.4+.6*exp(-p.z*.4))*(.6+.4*p.y/H);
      float zm=1.5+h,tm=zm/d.z;if(tm<t){vec3 m=o+d*tm;float a=.55+1.6*h2,b=a+1.3+.9*h,al=.78+.10*step(abs(m.x-(a+b)*.5),(b-a)*.5-.2);if(m.x>a&&m.x<b&&m.y<al)c=vec3(.21,.16,.12)*(.35+.65*smoothstep(.1,.8,m.y));float r=length((m.xy-vec2(b+.35,1.42))*vec2(1.,1.25));c+=vec3(1.,.6,.28)*(1.5*smoothstep(.2,.15,r)+.16*exp(-r*2.2));}
      return c*(.55+.75*h2);}
    void main(){
      vec3 n=normalize(vN),V=cameraPosition-vP;float dist=length(V);V/=dist;if(dot(n,V)<0.)n=-n*vec3(1.);
      float rug=vPar.x,f0=vPar.y,tp=vPar.z;vec3 alb=vCor,em=vec3(0.);vec2 s=vST;float fw=max(length(fwidth(s)),1e-4),ao=1.;
      if(tp<.1){ // concreto de forma ripada
        float a=fbm2(vec2(s.x*.7,s.y*2.3)+vL.xz*.1),j=abs(fract(s.y/.62)-.5)*.62,k=abs(fract(s.x/2.4)-.5)*2.4;alb*=.80+.34*a;alb*=1.-.35*(1.-smoothstep(.006,.006+fw,j))*(1.-smoothstep(.1,.5,fw))-.4*(1.-smoothstep(.008,.008+fw,k))*(1.-smoothstep(.1,.5,fw));alb*=1.-.22*smoothstep(.45,.75,fbm2(vec2(s.x*1.3,s.y*.16)));
      }else if(tp<.5)alb*=.93+.12*fbm2(s*1.1);
      else if(tp<1.4){float g=ruido2(s*90.);alb*=(.72+.34*fbm2(s*.6))*mix(.75+.5*g,1.,smoothstep(.004,.03,fw));alb*=1.-.18*smoothstep(.9,.2,abs(abs(s.x)-1.05));}
      else if(tp<1.9){alb*=.8+.35*fbm2(s*vec2(.5,.09));float l=min(abs(abs(s.x)-.09)-.05,abs(abs(s.x)-3.9)-.06);vec3 t=abs(s.x)<1.?vec3(.55,.33,.03):vec3(.6);alb=mix(alb,t,1.-smoothstep(0.,fw,l));}
      else if(tp<2.9){float w=tp<2.4?.14:.075,i=floor(s.y/w),j=abs(fract(s.y/w)-.5)*w,h=hash2(vec2(i,floor(s.x/2.6+hash2(vec2(i,3.))*9.)));alb*=.72+.5*h*(1.-smoothstep(.05,.3,fw))+.25*smoothstep(.05,.3,fw);alb*=.86+.28*ruido2(vec2(s.x*2.2,s.y*46.));
        alb*=1.-(tp<2.4?.75:.85)*(1.-smoothstep(.004,.004+fw,w*.5-j))*(1.-smoothstep(.03,.12,fw));}
      else if(tp<3.5){}
      else if(tp<4.5){ // vidro escuro: ambientes acesos à noite
        vec2 c=vec2(floor(s.x/2.3),0.),f=vec2(fract(s.x/2.3),s.y);float h=hash2(c+floor(vL.y*.31)*7.),mont=1.-smoothstep(.0,.012+fw*.5,abs(f.x-.5)*-1.+.5);
        vec3 px=dFdx(vP),py=dFdy(vP);vec2 ga=dFdx(s),gb=dFdy(s);float dt=ga.x*gb.y-ga.y*gb.x;dt=abs(dt)<1e-9?1e-9:dt;vec3 ts=normalize((px*gb.y-py*ga.y)/dt),tt=normalize((py*ga.x-px*gb.x)/dt);
        vec3 sala=mix(comodo(s,vec3(dot(-V,ts),dot(-V,tt),dot(V,n))),vec3(.34,.225,.13)*(.6+.8*h),smoothstep(.12,.6,fw));em=sala*(noite*.92+(1.-noite)*.05);em*=1.-.9*mont;}
      else if(tp<5.5){float r=length(s),a=atan(s.y,s.x),g=1.15,an=floor(r/g),n2=floor(6.2832*(an+.5)*g/1.7+.5);float j=min(abs(fract(r/g)-.5)*g,abs(fract(a/6.2832*n2+.5*mod(an,2.))-.5)*6.2832*r/n2);float h=hash2(vec2(an,floor(a/6.2832*n2+.5*mod(an,2.))));
        float jl=g*.5-abs(fract(r/g)-.5)*g,ja=(.5-abs(fract(a/6.2832*n2+.5*mod(an,2.))-.5))*6.2832*r/n2;alb*=.82+.26*h+.15*(fbm2(s*2.)-.5);alb*=1.-.6*(1.-smoothstep(.008,.008+fw,min(jl,ja)))*(1.-smoothstep(.1,.4,fw));}
      else em=alb*vPar.w*(.22+.78*noite);
      vec3 sd=mix(solDir,luaDir,step(.5,noite));float som=SOMBRA;vec3 sc=(solCor*(1.-noite)+luaCor*noite)*som;
      float nl=sat(dot(n,sd)),nv=max(dot(n,V),.02);vec3 dc=alb*(1.-min(f0*1.2,.9)),c=dc*(sc*nl+ceuDifuso(n)*ao+lampadas(vP,n));
      vec3 F0=mix(vec3(f0),alb,step(.2,f0)),R=reflect(-V,n);float rr=max(rug,.05),a2=rr*rr*rr*rr;vec3 h=normalize(V+sd);float nh=sat(dot(n,h)),D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));
      vec3 F=F0+(max(vec3(1.-rr),F0)-F0)*pow(1.-nv,5.);
      vec3 up=ceuDifuso(vec3(0.,1.,0.)),env=mix(up*vec3(.10,.14,.16)+lampadas(vP,R)*.12,ceu(normalize(vec3(R.x,max(R.y,.01),R.z)),rug*8.),smoothstep(-.12,.03,R.y));
      if(tp<5.8)c+=env*F*(1.-rug*.45)+sc*nl*min(D*.25/max(nv*nl,.08),30.)*(F0+(1.-F0)*pow(1.-sat(dot(V,h)),5.));
      gl_FragColor=vec4(perspectiva(c+em,vP),1.);}`,
  });
  // Vidro claro de verdade (guarda-corpo, torre)
  ENT.matVidro = (T, U) => ENT.material(T, U, { luz: false, side: T.DoubleSide, transparent: true, depthWrite: false, f: `void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vP);if(dot(n,V)<0.)n=-n;vec3 R=reflect(-V,n);float F=.05+.95*pow(1.-max(dot(n,V),0.),5.);vec3 e=ceu(normalize(vec3(R.x,max(R.y,.02),R.z)),0.);vec3 h=normalize(V+solDir);e+=solCor*(1.-noite)*pow(sat(dot(n,h)),900.)*40.;gl_FragColor=vec4(perspectiva(mix(vec3(.02,.03,.03),e,F/(F+.07)),vP),F+.07);}` });

  ENT.obras = async (ctx) => {
    const { T, U, o, ter, lampada } = ctx, G = new T.Group(), O = ENT.Obra(), Vd = ENT.Obra(), M = ENT.ACAB, [cx, cz0] = o.centro, [rx, rz] = o.contorno, MAR = o.mar, H = ter.H, SAIA = (m) => (o.saia === "grafite" ? M.basalto : m); G.name = "obras";
    // ---------- fundação: saia curva de concreto com nervuras, da laje até entrar na rocha
    const pt = ter.ponto, C = o.casa, sob = C ? -0.43 : -0.9;
    if (o.fundacao) {
      const perfil = [[0.972, -0.9], [0.965, -1.25], [0.945, -2.1], [0.915, -3.2], [0.88, -4.4], [0.845, -5.8], [0.82, -7.4], [0.81, -9.2]], N = 160, voo = C && C.voo, va = voo ? Math.asin((voo.largura / 2 + 0.25) / 20) : 0, ang = (t) => 1.5708 + va + t * (6.28319 - 2 * va);
      // na casa definitiva a saia desce da borda da laje até a parede do subsolo
      const ps = (a, j, mais = 0) => { const [k, y] = perfil[j]; if (!C) return [...pt(a, k), y]; const Y = sob + (y + 0.9) * 0.95, r = Math.max(mix(ter.rT(a) * 0.972, ter.rS(a) + 0.55, clamp((sob - Y) / 5.6) ** 0.8), ter.rS(a) + 0.55) + mais * 26; return [cx + Math.cos(a) * r, cz0 + Math.sin(a) * r, Y]; };
      const concretoSaia = SAIA(M.concreto);
      // o portão da garagem fica aberto na saia
      const vao = C && C.rampa && ter.rampa ? (() => { const f = ter.rampa[ter.rampa.length - 1], m = Math.atan2(f[1] - cz0, f[0] - cx), h = Math.asin((C.rampa.porta[1] / 2 + 0.35) / C.rampa.porta[0]); return [m, h]; })() : null;
      const longe = (a) => Math.abs(((((a - vao[0]) / 6.283185) % 1) + 1.5) % 1 - 0.5) * 6.283185, t0 = 1.5708 + va, t1 = t0 + 6.28319 - 2 * va, mv = vao && vao[0] + 6.283185 * Math.ceil((t0 - vao[0]) / 6.283185);
      for (const [p, q] of vao ? [[t0, mv - vao[1]], [mv + vao[1], t1]] : [[t0, t1]]) { const n = Math.ceil(((q - p) / 6.28319) * N); O.faixa(Array.from({ length: n + 1 }, (_, i) => perfil.map((_, j) => { const [x, z, y] = ps(p + ((q - p) * i) / n, j); return [x, y, z]; })), concretoSaia, { fecha: false, vira: true, uv: (i, j, su, sv) => [su, sv] }); }
      for (let i = 0; i < 72; i++) { // nervuras
        const a = (i / 72) * 6.28319, [x, z] = pt(a, 0.9); if (z < cz0 - 9 || (vao && longe(a) < vao[1] + 0.03) || (voo && z > 0 && Math.abs(x) < voo.largura / 2 + 1)) continue; const e = 0.16 / rz, sal = [0.012, 0.019, 0.02, 0.018, 0.014, 0.009, 0.004], rib = (a2, j, m) => { if (C) return ps(a2, j, m); const [k, y] = perfil[j]; return [...pt(a2, k + m), y]; };
        for (const s of [-1, 1]) O.faixa(sal.map((m, j) => [0, m].map((q) => { const [X, Z, y] = rib(a + s * e, j, q); return [X, y, Z]; })), SAIA(M.branco), { vira: s > 0 });
        O.faixa(sal.map((m, j) => [-1, 1].map((s) => { const [X, Z, y] = rib(a + s * e, j, m); return [X, y, Z]; })), SAIA(M.branco), { vira: false });
      }
      // fio de luz sob a laje
      O.faixa(Array.from({ length: 161 }, (_, i) => [[0.978, -0.9], [0.984, -0.91], [0.984, -0.965], [0.978, -0.975]].map(([k, y]) => { const [x, z] = pt(ang(i / 160), k); return [x, y + sob + 0.9, z]; })), M.luzVermelha, {});
      if (voo) { // plataforma de voo: rasgo na rocha, lâminas de concreto e pista em balanço
        const L = voo.largura, z0 = cz0 + 17.4, z1 = cz0 + voo.avanco, y = C.piso, zm = (z0 + z1) / 2, D = z1 - z0;
        O.caixa(cx, y - 0.36, zm, L, 0.7, D, M.branco, 0, 0.05); O.caixa(cx, y - 1.0, zm - 1.6, L - 1.6, 0.8, D - 3.4, M.concreto, 0, 0.1); O.caixa(cx, y - 0.005, zm, L - 0.5, 0.03, D - 0.3, M.grafite, 0, 0);
        for (const s of [-1, 1]) { O.caixa(cx + s * (L / 2 + 0.22), (y - 0.7 + sob) / 2, cz0 + 20.1, 0.44, sob - y + 0.7, 5.6, M.branco, 0, 0.04); O.caixa(cx + s * (L / 2 - 0.12), y + 0.03, zm, 0.07, 0.04, D - 0.3, M.luzVermelha, 0, 0); O.caixa(cx + s * (L / 2 - 0.012), sob - 0.35, cz0 + 20.1, 0.04, 0.06, 5.2, M.luzVermelha, 0, 0); for (let k = 0; k < 5; k++) O.caixa(cx + s * 1.1, y + 0.02, z0 + 1 + k * 1.9, 0.1, 0.02, 0.9, M.luzBranca, 0, 0); }
        O.caixa(cx, y + 0.03, z1 - 0.16, L - 0.2, 0.04, 0.07, M.luzVermelha, 0, 0); O.caixa(cx, y - 0.36, z1 + 0.006, L - 0.6, 0.06, 0.02, M.luzVermelha, 0, 0);
      }
    }
    if (ter.rampa) { // rampa da garagem: piso, muros de arrimo com capeamento, luz de rodapé e verga da porta
      const R = ter.rampa, w = C.rampa.largura / 2; let S = 0; const s = R.map((p, i) => (i ? (S += Math.hypot(p[0] - R[i - 1][0], p[1] - R[i - 1][1])) : 0)), Y = s.map((q) => { const t = q / S; return mix(o.nivelVia + 0.02, C.piso, 0.7 * t + 0.3 * t * t * (3 - 2 * t)); });
      const N2 = R.map((p, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), P = (i, d, y) => [R[i][0] + N2[i][0] * d, y, R[i][1] + N2[i][1] * d];
      O.faixa(R.map((_, i) => [-w - 0.1, 0, w + 0.1].map((d) => P(i, d, Y[i]))), M.asfalto, { uv: (i, j) => [(j - 1) * w, s[i]] });
      for (const l of [-1, 1]) {
        const topo = R.map((_, i) => { const q = P(i, l * (w + 0.5), 0); return Math.max(Y[i] + 0.12, H(q[0], q[2]) + 0.42); });
        O.faixa(R.map((_, i) => [[w, Y[i] - 0.1], [w, mix(Y[i], topo[i], 0.5)], [w, topo[i]]].map(([d, y]) => P(i, l * d, y))), M.concreto, { vira: l > 0, uv: (i, j) => [s[i], j ? (topo[i] - Y[i]) * j * 0.5 : 0] });
        O.faixa(R.map((_, i) => [[w - 0.04, topo[i] - 0.1], [w - 0.04, topo[i]], [w + 0.38, topo[i]], [w + 0.38, topo[i] - 0.9]].map(([d, y]) => P(i, l * d, y))), M.branco, { vira: l > 0 });
        O.faixa(R.map((_, i) => [0.28, 0.33].map((h) => P(i, l * (w - 0.02), Math.min(Y[i] + h, topo[i] - 0.02)))), l > 0 ? M.luz : M.luzVermelha, {});
      }
      const [px, pl, ph] = C.rampa.porta, z = R[R.length - 1][1], yv = C.piso + ph, tv = H(px + 1, z) + 0.75; O.caixa(px, (yv + tv) / 2, z, 0.5, tv - yv, pl + 2.4, M.branco, 0, 0.03); for (const l of [-1, 1]) O.caixa(px - 0.7, C.piso + ph / 2, z + l * (pl / 2 + 0.05), 1.9, ph + 0.2, 0.3, M.branco, 0, 0.02); O.caixa(px + 0.26, yv + 0.12, z, 0.02, 0.05, pl - 0.6, M.luzVermelha, 0, 0);
      const m = (R.length * 0.72) | 0; lampada(...P(m, 0, Y[m] + 2.2), 13, [1, 0.72, 0.45], 1.2);
    }
    // ---------- estrada e pátio
    const varre = (L, per, m, op = {}) => { const linhas = L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz2 = dx / l; return per.map(([u, h]) => [p[0] + nx * u, p[2] + h, p[1] + nz2 * u]); }); let s = 0; const ac = L.map((p, i) => (i ? (s += Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1])) : 0)); O.faixa(linhas, m, { uv: (i, j) => [per[j][0], ac[i]], ...op }); };
    const [px, pz, pr] = o.patio, w = o.larguraVia / 2, via = ter.via, fora = via.filter((p) => Math.hypot(p[0] - px, p[1] - pz) > pr - 0.6), cauda = fora.filter((p) => p[1] < pz), boca = fora.filter((p) => p[1] > pz);
    for (const L of [cauda, boca]) { if (L.length < 3) continue; varre(L, [[-w, 0], [-w * 0.5, 0.03], [0, 0.045], [w * 0.5, 0.03], [w, 0]], M.asfalto, { vira: false }); for (const s of [-1, 1]) { const a = s * w; varre(L, [[a, -0.02], [a, 0.13], [a + s * 0.24, 0.13], [a + s * 0.27, -0.5]], M.concreto, { vira: s < 0 }); varre(L, [[a - s * 0.004, 0.045], [a - s * 0.004, 0.075]], M.luz, { vira: s < 0 }); } }
    varre(ter.pch.filter((p) => Math.abs(p[0]) < 640), [[-6.2, -0.35], [-4.9, 0.02], [0, 0.07], [4.9, 0.02], [6.2, -0.35]], M.rodovia, {});
    O.disco(px, o.nivelVia + 0.03, pz, pr, M.piso, 96, 2.7); O.disco(px, o.nivelVia + 0.05, pz, 5.6, M.luz, 96, 5.54); O.disco(px, o.nivelVia + 0.05, pz, pr - 0.35, M.luz, 96, pr - 0.41);
    const anel = (r0, r1, y0, y1, m) => { const S = 72, cir = (r, y) => Array.from({ length: S + 1 }, (_, k) => [px + Math.cos((k / S) * 6.28319) * r, y, pz + Math.sin((k / S) * 6.28319) * r]); O.faixa([cir(r1, y0), cir(r1, y1)], m, { vira: false }); O.faixa([cir(r1, y1), cir(r0, y1)], m, {}); O.faixa([cir(r0, y1), cir(r0, y0)], m, {}); };
    anel(2.4, 2.8, o.nivelVia - 0.1, o.nivelVia + 0.5, M.branco); anel(pr, pr + 0.3, o.nivelVia - 0.6, o.nivelVia + 0.09, M.concreto);
    O.disco(px, o.nivelVia + 0.36, pz, 2.45, { cor: [0.12, 0.085, 0.05], rug: 1, f0: 0.01, tipo: 0.2 }, 32);
    // ---------- muro e portão
    const ig = via.findIndex((p) => p[1] < -60), g0 = via[ig], g1 = via[ig + 1], tg = nz([g1[0] - g0[0], 0, g1[1] - g0[1]]), nm = [-tg[2], 0, tg[0]], ang = Math.atan2(-nm[2], nm[0]), yG = g0[2]; ctx.trepadeiras = [];
    const murosL = [];
    for (const s of [-1, 1]) {
      const L = []; for (let k = 0; k <= 34; k++) { const u = w + 1.15 + k * 0.9, rec = 3.2 * Math.exp(-(((u - w) / 5.5) ** 2)) + (s < 0 ? 1 : 0.6) * suave(14, 34, u) * 5, x = g0[0] + nm[0] * s * u + tg[0] * -rec, z = g0[1] + nm[2] * s * u + tg[2] * -rec; L.push([x, z]); }
      const topo = L.map(([x, z]) => H(x, z)); for (let k = 0; k < 12; k++) for (let i = 1; i < topo.length - 1; i++) topo[i] = (topo[i - 1] + topo[i + 1] + topo[i]) / 3;
      const lim = L.filter(([x, z], i) => ter.dMar(x, z) > 3), q = lim.map(([x, z], i) => [x, z, topo[i]]); murosL.push(q);
      varre(q, [[-0.17, -1.2], [-0.17, 2.3]], M.branco, { vira: true, uv: undefined }); varre(q, [[0.17, 2.3], [0.17, -1.2]], M.branco, { vira: true }); varre(q, [[-0.24, 2.3], [-0.24, 2.4], [0.24, 2.4], [0.24, 2.3]], M.grafite, { vira: true });
      varre(q, [[-0.19, 0.12], [-0.24, 0.12]], M.luz, {}); { const e = q[q.length - 1]; O.caixa(e[0], e[2] + 0.6, e[1], 0.4, 3.7, 0.6, M.basalto, ang); }
      for (let k = 4; k < q.length - 1; k += 3) for (const l of [-0.45, 0.45]) if ((k * 7 + (l > 0 ? 3 : 0)) % 5 < 3) ctx.trepadeiras.push([q[k][0] + tg[0] * l, q[k][1] + tg[2] * l, q[k][2] - 0.1, 0.95 + ((k * 13) % 7) * 0.06]);
      const P = [g0[0] + nm[0] * s * (w + 0.75), yG, g0[1] + nm[2] * s * (w + 0.75)]; O.caixa(P[0], P[1] + 1.3, P[2], 0.95, 3.4, 0.95, M.basalto, ang, 0.03); O.caixa(P[0], P[1] + 3.06, P[2], 1.1, 0.1, 1.1, M.branco, ang, 0.02);
      O.caixa(P[0] - nm[0] * s * 0.49, P[1] + 1.35, P[2] - nm[2] * s * 0.49, 0.03, 2.4, 0.06, M.luzVermelha, ang, 0); for (const l of [-1, 1]) O.caixa(P[0] + tg[0] * 0.5 * l, P[1] + 2.3, P[2] + tg[2] * 0.5 * l, 0.16, 0.34, 0.09, M.luz, ang, 0.01); lampada(P[0] - tg[0] * 1.3, P[1] + 2.6, P[2] - tg[2] * 1.3, 13, [1, 0.68, 0.4], 1.5);
    }
    const mObra = ENT.matObra(T, U), PO = ENT.Obra(); { const L = o.larguraVia + 0.5; PO.caixa(0, 0.14, 0, L, 0.12, 0.09, M.grafite, 0, 0.01); PO.caixa(0, 2.34, 0, L, 0.12, 0.09, M.grafite, 0, 0.01); for (let k = 0; k <= 34; k++) PO.caixa(-L / 2 + (L * k) / 34, 1.24, 0, 0.055, 2.1, 0.11, M.grafite, 0, 0.008); }
    const portao = new T.Mesh(PO.fim(T), mObra); portao.name = "portao"; portao.castShadow = portao.receiveShadow = true; G.add(portao);
    ctx.G.portao = (k) => { const d = k * (o.larguraVia + 0.35); portao.position.set(g0[0] + tg[0] * 0.62 + nm[0] * d, yG + 0.04, g0[1] + tg[2] * 0.62 + nm[2] * d); portao.rotation.y = ang; }; ctx.G.portao(o.portao);
    // balizadores da estrada
    { let ac = 0, ult = 0; const cd = cauda.filter((p) => p[1] > -140); let nl = 0; cd.forEach((p, i) => { if (!i) return; ac += Math.hypot(p[0] - cd[i - 1][0], p[1] - cd[i - 1][1]); if (ac - ult < 7 || Math.abs(p[1] - g0[1]) < 4) return; ult = ac; const a = cd[i - 1], dx = p[0] - a[0], dz = p[1] - a[1], l = Math.hypot(dx, dz), s = nl % 2 ? 1 : -1, x = p[0] - (dz / l) * s * (w + 0.7), z = p[1] + (dx / l) * s * (w + 0.7), y = p[2]; O.caixa(x, y + 0.36, z, 0.13, 1.0, 0.13, M.grafite, 0, 0.01); O.caixa(x, y + 0.8, z, 0.135, 0.07, 0.135, M.luz, 0, 0); if (nl < 4 || nl === 6) lampada(x, y + 1.1, z, 9, [1, 0.7, 0.42], 0.85); nl++; }); }
    for (const s of [-1, 1]) lampada(px + s * 6.5, o.nivelVia + 1.8, pz + 3, 12, [1, 0.72, 0.45], 1.1);
    // ---------- torre panorâmica do elevador, colada na rocha, e píer
    const ai = (o.anguloTorre * Math.PI) / 180, alvo = pt(ai, 1); let bi = 0, bd = 1e9; ter.base.forEach((b, i) => { const d = Math.hypot(b.x - alvo[0], b.z - alvo[1]); if (d < bd) { bd = d; bi = i; } });
    const b = ter.base[bi], u = [b.ux, 0, b.uz], v = [-b.uz, 0, b.ux], TX = b.x + u[0] * 5.6, TZ = b.z + u[2] * 5.6, ry = Math.atan2(-u[2], u[0]), yb = MAR + 2.1, yt = o.nivelVia + 0.02, em = (a, c2, y) => [TX + u[0] * a + v[0] * c2, y, TZ + u[2] * a + v[2] * c2], cx2 = (a, c2, y, L, h, d, m, ch) => { const P = em(a, c2, y); O.caixa(P[0], P[1], P[2], L, h, d, m, ry, ch); };
    ctx.torre = { x: TX, z: TZ, u, v, yb };
    for (const a of [-1.3, 1.3]) for (const c2 of [-1.3, 1.3]) cx2(a, c2, (yb + yt + 3.4) / 2 - 2, 0.2, yt + 3.4 - yb + 4, 0.2, M.branco, 0.02);
    for (let y = yb; y <= yt + 3.5; y += 3.27) { for (const s of [-1.3, 1.3]) { cx2(0, s, y, 2.6, 0.14, 0.14, M.branco, 0.01); cx2(s, 0, y, 0.14, 0.14, 2.6, M.branco, 0.01); } }
    cx2(0, 0, yt + 3.5, 3.3, 0.22, 3.3, M.branco, 0.04); cx2(1.42, 0, (yb + yt) / 2 + 1.6, 0.05, yt - yb + 3, 0.09, M.luzVermelha, 0);
    for (const [a, c2, L, d] of [[1.3, 0, 0.03, 2.4], [-1.3, 0, 0.03, 2.4], [0, 1.3, 2.4, 0.03], [0, -1.3, 2.4, 0.03]]) { const P = em(a, c2, (yb + yt + 3.4) / 2); Vd.caixa(P[0], P[1], P[2], L, yt + 3.3 - yb, d, M.vidro, ry, 0); }
    const CO = ENT.Obra(); CO.caixa(0, 0.08, 0, 2.2, 0.16, 2.2, M.grafite, 0, 0.03); CO.caixa(0, 2.35, 0, 2.2, 0.12, 2.2, M.branco, 0, 0.03); CO.caixa(0, 2.27, 0, 1.6, 0.04, 1.6, M.luzBranca, 0, 0); CO.caixa(-1.05, 1.2, 0, 0.05, 2.2, 2.1, M.grafite, 0, 0.01);
    const cab = new T.Mesh(CO.fim(T), mObra); cab.name = "cabine"; cab.position.set(TX, yt, TZ); cab.rotation.y = ry; G.add(cab); ctx.G.elevador = (k) => (cab.position.y = mix(yb, yt, clamp(k)));
    ctx.quadros.push((t) => { if (!ctx.G.elevadorManual) { const f = (t / 46) % 1; ctx.G.elevador(1 - suave(0.08, 0.38, f) + suave(0.58, 0.88, f)); } });
    { const a0 = -5.6 - 1.2, L = a0 + 1.3; cx2((a0 - 1.3) / 2, 0, yt - 0.14, Math.abs(a0) - 1.3, 0.24, 2.3, M.concreto, 0.03); for (const s of [-1.08, 1.08]) { const P = em((a0 - 1.3) / 2, s, yt + 0.55); Vd.caixa(P[0], P[1], P[2], Math.abs(a0) - 1.3, 1.1, 0.02, M.vidro, ry, 0); cx2((a0 - 1.3) / 2, s, yt + 1.12, Math.abs(a0) - 1.3, 0.05, 0.06, M.aco, 0.01); } }
    // escada de serviço que sobe junto da torre
    { const lances = 8, dy = (yt - yb) / lances; for (let k = 0; k < lances; k++) { const s = k % 2 ? -1 : 1, y0 = yb + k * dy, n = 18, c0 = 1.55 + (k % 2) * 1.02 + 0.5; for (let i = 0; i < n; i++) cx2(s * (1.2 - (2.4 * (i + 0.5)) / n) * -1, c0, y0 + ((i + 1) * dy) / n, 0.2, 0.05, 0.98, M.concreto, 0); cx2(s * 1.75, 2.06 + 0.5, y0 + dy, 1.0, 0.12, 2.05, M.concreto, 0.02); const A = em(-s * 1.2, c0 + 0.5, y0 + 1), B = em(s * 1.2, c0 + 0.5, y0 + dy + 1); O.tubo([A, B], 0.025, M.aco, 5); O.tubo([em(-s * 1.2, c0 + 0.5, y0), em(s * 1.2, c0 + 0.5, y0 + dy)], 0.05, M.grafite, 5); } for (const a of [-2.25, 2.25]) for (const c2 of [2.0, 3.6]) cx2(a, c2, (yb + yt) / 2 - 1.5, 0.12, yt - yb + 3, 0.12, M.grafite, 0.01); }
    lampada(...em(1.8, 0, yb + 3.2), 14, [1, 0.72, 0.45], 1.6); lampada(...em(0, 0, yt + 2.6), 9, [1, 0.72, 0.45], 0.8);
    // píer de madeira com plataforma flutuante
    const deque = (a0, a1, c0, c1, y, m, esp = 0.12) => { const P = [em(a0, c0, y), em(a1, c0, y), em(a1, c1, y), em(a0, c1, y)]; O.quad(P[3], P[2], P[1], P[0], m, [[c1, a0], [c1, a1], [c0, a1], [c0, a0]]); O.caixa(...em((a0 + a1) / 2, (c0 + c1) / 2, y - esp / 2 - 0.012), a1 - a0 + 0.06, esp, c1 - c0 + 0.06, M.grafite, ry, 0.02); };
    const L0 = -3.4, L1 = o.pier; deque(L0, 3.4, -3.4, 4.3, yb, M.madeira, 0.35); deque(3.4, L1, -1.35, 1.35, yb - 0.02, M.madeira, 0.22);
    for (const s of [-1.36, 1.36]) cx2((3.4 + L1) / 2, s, yb - 0.03, L1 - 3.4, 0.035, 0.03, M.luz, 0);
    for (let a = -2.8; a <= L1; a += 4.4) for (const s of a < 3.4 ? [-2.9, 3.8] : [-1.05, 1.05]) { const P = em(a, s, 0); O.tubo([[P[0], MAR - 9, P[2]], [P[0], yb - 0.2, P[2]]], 0.2, M.concreto, 10); }
    for (let a = 5; a < L1; a += 3.2) for (const s of [-1.25, 1.25]) { cx2(a, s, yb + 0.5, 0.05, 1.02, 0.05, M.aco, 0.005); } for (const s of [-1.25, 1.25]) { O.tubo([em(3.5, s, yb + 1.02), em(L1, s, yb + 1.02)], 0.022, M.aco, 6); for (const y of [0.35, 0.68]) O.tubo([em(3.5, s, yb + y), em(L1, s, yb + y)], 0.008, M.aco, 4); }
    const FO = ENT.Obra(), fl = [L1 + 6.2, 0]; // flutuante, com rampa
    { const mm = (a, c2, y, L, h, d, m, ch) => FO.caixa(a, y, c2, L, h, d, m, 0, ch); mm(0, 0, 0.25, 5.2, 0.7, 17, M.branco, 0.06); FO.quad([-2.5, 0.62, 8.4], [2.5, 0.62, 8.4], [2.5, 0.62, -8.4], [-2.5, 0.62, -8.4], M.madeira, [[8.4, -2.5], [8.4, 2.5], [-8.4, 2.5], [-8.4, -2.5]]); for (const a of [-2.62, 2.62]) mm(a, 0, 0.5, 0.03, 0.04, 16.6, M.luz, 0); for (const c2 of [-7, -2.4, 2.4, 7]) for (const a of [-2.2, 2.2]) mm(a, c2, 0.72, 0.1, 0.16, 0.34, M.aco, 0.02); for (const c2 of [-7.8, 7.8]) { mm(0, c2, 1.15, 0.12, 1.1, 0.12, M.grafite, 0.01); mm(0, c2, 1.66, 0.13, 0.1, 0.13, M.luz, 0); } }
    const flu = new T.Mesh(FO.fim(T), mObra); flu.name = "flutuante"; const FP = em(fl[0], 0, MAR); flu.rotation.order = "YXZ"; G.add(flu); ctx.flutuante = { malha: flu, x: FP[0], z: FP[2], ry };
    ctx.quadros.push((t) => { const y = ctx.mar.altura(FP[0], FP[2], t) * 0.5; flu.position.set(FP[0], MAR + y * 0.7, FP[2]); flu.rotation.set(0.012 * Math.sin(t * 0.8), ry, 0.01 * Math.sin(t * 0.61 + 1)); });
    { const A = em(L1 - 0.2, 0, 0), a1 = L1 + 4.6; deque(L1 - 0.1, L1 + 0.2, -1.35, 1.35, yb - 0.02, M.madeira); const h0 = yb - 0.05, h1 = MAR + 0.72, P = (a, c2, y) => em(a, c2, y); O.quad(P(L1, 0.75, h0), P(a1, 0.75, h1), P(a1, -0.75, h1), P(L1, -0.75, h0), M.madeira, [[0.75, L1], [0.75, a1], [-0.75, a1], [-0.75, L1]]); for (const s of [-0.78, 0.78]) { O.tubo([P(L1, s, h0 - 0.06), P(a1, s, h1 - 0.06)], 0.06, M.aco, 6); O.tubo([P(L1, s, h0 + 0.95), P(a1, s, h1 + 0.95)], 0.022, M.aco, 6); } }
    lampada(...em(L1 * 0.55, 0, yb + 2.2), 13, [1, 0.72, 0.45], 1.1); lampada(...em(fl[0], 0, MAR + 2.6), 15, [1, 0.74, 0.48], 1.3);
    // áreas em que a vegetação não entra
    ctx.reservado = (x, z, f) => { const a = (x - TX) * u[0] + (z - TZ) * u[2], c2 = (x - TX) * v[0] + (z - TZ) * v[2]; if (a > -9 && a < 6 && Math.abs(c2 - 0.8) < 4 + f) return true; if (Math.abs(z - g0[1]) < 14) for (const q of murosL) if (q.length > 1 && ENT.perto(q, x, z).d < 0.5 + f) return true; return false; };
    // árvore do canteiro central entra pela vegetação
    ctx.canteiro = [px, o.nivelVia + 0.3, pz];
    const obra = new T.Mesh(O.fim(T), mObra); obra.name = "obra"; obra.castShadow = obra.receiveShadow = true; G.add(obra);
    const vid = new T.Mesh(Vd.fim(T), ENT.matVidro(T, U)); vid.name = "vidro"; vid.renderOrder = 30; G.add(vid);
    // ---------- noite: casas na serra e carros na rodovia
    const r = sorte(88), pos = [], cor = [], tam = [];
    for (let k = 0; k < 9000 && pos.length < 3 * 620; k++) { const x = (r() - 0.5) * 5200, z = -150 - r() ** 1.7 * 2600, d = ter.dMar(x, z); if (d < 14 || Math.hypot(x, z + 60) < 170 || ENT.fbm(x / 330, 2, z / 330, 3) < 0.02 + 0.22 * suave(300, 1500, d)) continue; pos.push(x, H(x, z, d) + 4 + r() * 4, z); const q = r(); cor.push(...(q < 0.72 ? [1, 0.62, 0.3] : q < 0.94 ? [1, 0.86, 0.66] : [0.75, 0.88, 1])); tam.push(0.6 + r() ** 3 * 1.8); }
    const fixos = pos.length / 3, NC = 26; for (let k = 0; k < NC; k++) { pos.push(0, -500, 0); const ida = k % 2; cor.push(...(ida ? [1, 0.92, 0.8] : [1, 0.07, 0.04])); tam.push(ida ? 2.1 : 1.2); }
    const gl = new T.BufferGeometry(), at = new T.Float32BufferAttribute(pos, 3); gl.setAttribute("position", at); gl.setAttribute("cor", new T.Float32BufferAttribute(cor, 3)); gl.setAttribute("tam", new T.Float32BufferAttribute(tam, 1));
    const luzes = new T.Points(gl, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec3 cor;attribute float tam;varying vec3 c;uniform float noite,tempo;void main(){vec4 m=viewMatrix*modelMatrix*vec4(position,1.);float d=-m.z;c=cor*noite*exp(-d/3800.)*(.85+.15*sin(tempo*3.+position.x))*2.2;gl_PointSize=noite<.02?0.:clamp(tam*projectionMatrix[1][1]*1500./d,1.4,4.5);gl_Position=projectionMatrix*m;}`, fragmentShader: `varying vec3 c;void main(){float a=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,.08,a),1.);}` }));
    luzes.frustumCulled = false; luzes.name = "luzes-da-costa"; luzes.renderOrder = 15; G.add(luzes);
    const pl = ter.pch.filter((p) => Math.abs(p[0]) < 640); let Lp = 0; const ac = pl.map((p, i) => (i ? (Lp += Math.hypot(p[0] - pl[i - 1][0], p[1] - pl[i - 1][1])) : 0)), fase = Array.from({ length: NC }, () => r());
    ctx.quadros.push((t) => { if (U.noite.value < 0.02) return; for (let k = 0; k < NC; k++) { const ida = k % 2; let s = (((fase[k] + ((ida ? 1 : -1) * t * 19) / Lp) % 1) + 1) % 1; s *= Lp; let i = Math.min(pl.length - 2, Math.max(0, Math.floor((s / Lp) * pl.length) - 3)); while (i > 0 && ac[i] > s) i--; while (i < pl.length - 2 && ac[i + 1] < s) i++; const f = (s - ac[i]) / (ac[i + 1] - ac[i]), a = pl[i], b2 = pl[i + 1]; at.setXYZ(fixos + k, mix(a[0], b2[0], f), mix(a[2], b2[2], f) + 0.8, mix(a[1], b2[1], f) + (ida ? 2 : -2)); } at.needsUpdate = true; });
    return G;
  };
})();
;
// Entorno da mansão — vegetação costeira em instâncias. Cada folha é um losango de 2 triângulos tirado de
// plantas escaneadas (Poly Haven, CC0). Sem textura nem transparência: serrilhado resolvido pelo MSAA.
(function () {
  const ENT = window.ENT, { clamp, mix, suave, ruido, fbm, sorte } = ENT;
  const CORES = { lentisco: [0.072, 0.092, 0.03], toyon: [0.058, 0.08, 0.028], ceanoto: [0.07, 0.092, 0.046], coreopsis: [0.095, 0.13, 0.044], salvia: [0.165, 0.17, 0.112], cipreste1: [0.05, 0.068, 0.024], cipreste2: [0.045, 0.063, 0.022] };

  // Junta listas de vértices num BufferGeometry: posição, normal, cor+oclusão, (flexão, folha, sorteio)
  const Malha = () => { const p = [], n = [], c = [], f = [], i = []; return { p, n, c, f, i, v(P, N, C, ao, fl, fo, r) { p.push(...P); n.push(...N); c.push(C[0], C[1], C[2], ao); f.push(fl, fo, r); return p.length / 3 - 1; }, t(a, b, d) { i.push(a, b, d); }, fim(T) { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("cor", new T.Float32BufferAttribute(c, 4)); g.setAttribute("fx", new T.Float32BufferAttribute(f, 3)); g.setIndex(i); return g; } }; };
  const nz = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // Planta escaneada com até n folhas; galhos opcionais.
  const planta = (T, A, nome, n, galhos) => {
    const m = A.meta[nome], d = new DataView(A.bin), M = Malha(), tot = m.nf, k = Math.min(n, tot), s = Math.min(galhos ? 2.1 : 2.8, Math.sqrt(tot / k)), h = m.alto, alvo = CORES[nome], r = sorte(tot);
    let ml = [0, 0, 0];
    for (let i = 0; i < tot; i += 7) for (let c = 0; c < 3; c++) ml[c] += (d.getUint8(m.folhas + i * 16 + 12 + c) / 255) ** 2;
    ml = ml.map((v) => v / Math.ceil(tot / 7));
    for (let i = 0; i < k; i++) {
      const o = m.folhas + i * 16, P = [0, 2, 4].map((q) => (d.getInt16(o + q, true) / 32767) * m.esc), a = [6, 7, 8].map((q) => (d.getInt8(o + q) / 127) * m.eixo * s), b = [9, 10, 11].map((q) => (d.getInt8(o + q) / 127) * m.eixo * s);
      const cor = [0, 1, 2].map((c) => alvo[c] * clamp(((d.getUint8(o + 12 + c) / 255) ** 2 / ml[c]) * 0.75 + 0.25, 0.45, 1.9)), ao = d.getUint8(o + 15) / 255;
      // normal: a da folha puxada para fora da copa, que dá volume à luz
      let N = nz(cruz(a, b)); const F = nz([P[0], (P[1] - h * 0.42) * 0.9, P[2]]); if (N[0] * F[0] + N[1] * F[1] + N[2] * F[2] < 0) N = N.map((v) => -v);
      const Q = nz([N[0] * 0.38 + F[0], N[1] * 0.38 + F[1] + 0.25, N[2] * 0.38 + F[2]]), fl = clamp(P[1] / h) ** 1.5, rr = r(), dob = 0.22 * Math.hypot(...b);
      const pt = (sa, sb) => [0, 1, 2].map((c) => P[c] + a[c] * sa + b[c] * sb + (sb ? N[c] * dob : 0));
      const v0 = M.v(pt(1.1, 0), Q, cor.map((c) => c * 1.15), ao, fl, 1, rr), v1 = M.v(pt(-0.1, 1), Q, cor, ao, fl, 1, rr), v2 = M.v(pt(-1.1, 0), Q, cor.map((c) => c * 0.7), ao * 0.85, fl, 1, rr), v3 = M.v(pt(-0.1, -1), Q, cor, ao, fl, 1, rr);
      M.t(v0, v1, v2); M.t(v0, v2, v3);
    }
    if (galhos && m.galho) {
      const g = m.galho, p = new Int16Array(A.bin, g.pos, g.nv * 4), no = new Int8Array(A.bin, g.nor, g.nv * 4), ix = new Uint16Array(A.bin, g.idx, g.ni), b0 = M.p.length / 3;
      for (let i = 0; i < g.nv; i++) { const P = [0, 1, 2].map((q) => (p[i * 4 + q] / 32767) * m.esc), l = 0.55 + 0.6 * (no[i * 4 + 3] / 127); M.v(P, [no[i * 4] / 127, no[i * 4 + 1] / 127, no[i * 4 + 2] / 127], [0.14 * l, 0.105 * l, 0.075 * l], 0.75, clamp(P[1] / h) ** 1.5, 0, 0); }
      for (let i = 0; i < g.ni; i += 3) M.t(b0 + ix[i], b0 + ix[i + 1], b0 + ix[i + 2]);
    }
    const g = M.fim(T); g.userData = { alto: h, raio: m.raio }; return g;
  };

  const capim = (T) => {
    const M = Malha(), r = sorte(12);
    for (let i = 0; i < 13; i++) {
      const a = r() * 6.28, d = r() * 0.17, h = 0.24 + r() * 0.38, q = r() * 6.28, cu = 0.1 + r() * 0.26, w = 0.009 + r() * 0.008, x = Math.cos(a) * d, z = Math.sin(a) * d, dx = Math.cos(q), dz = Math.sin(q), t = 0.8 + r() * 0.4, rr = r();
      const N = nz([dx * 0.35, 1, dz * 0.35]), at = (u, s) => [x + dx * cu * u * u + -dz * w * s, h * u * (1 - 0.18 * u), z + dz * cu * u * u + dx * w * s], cor = (u) => [mix(0.115, 0.36, u) * t, mix(0.1, 0.275, u) * t, mix(0.042, 0.125, u) * t];
      const A = M.v(at(0, 1), N, cor(0), 0.5, 0, 1, rr), B = M.v(at(0, -1), N, cor(0), 0.5, 0, 1, rr), C = M.v(at(0.55, 0.8), N, cor(0.55), 0.85, 0.4, 1, rr), D = M.v(at(0.55, -0.8), N, cor(0.55), 0.85, 0.4, 1, rr), E = M.v(at(1, 0), N, cor(1), 1, 1, 1, rr);
      M.t(A, C, B); M.t(B, C, D); M.t(C, E, D);
    }
    const g = M.fim(T); g.userData = { alto: 0.5, raio: 0.3 }; return g;
  };

  const agave = (T) => {
    const M = Malha(), r = sorte(31), n = 34;
    for (let i = 0; i < n; i++) {
      const f = i / n, az = i * 2.39996, el = mix(0.12, 1.35, f ** 1.2), L = mix(0.62, 0.42, f) * (0.9 + r() * 0.2), W = 0.075, d = [Math.cos(az), 0, Math.sin(az)], s = [-d[2], 0, d[0]], rr = r(); let ant = null;
      for (let j = 0; j <= 4; j++) {
        const u = j / 4, e = el + u * u * 0.25, c = Math.cos(e) * L * u, y = 0.05 + Math.sin(e) * L * u, w = W * (j === 4 ? 0.04 : [0.55, 0.9, 1, 0.66][j]), up = [-d[0] * Math.sin(e), Math.cos(e), -d[2] * Math.sin(e)], b = [d[0] * c, y, d[2] * c], cor = [0.13, 0.17, 0.125].map((v, q) => v * mix(0.7, 1.2, u) * (q === 0 && u > 0.9 ? 1.4 : 1));
        const p = [[-1, 0.3], [0, -0.12], [1, 0.3]].map(([k, l]) => M.v([b[0] + s[0] * w * k + up[0] * w * l, b[1] + up[1] * w * l, b[2] + s[2] * w * k + up[2] * w * l], nz([up[0] - s[0] * k * 0.5, up[1], up[2] - s[2] * k * 0.5]), cor, mix(0.35, 1, u), 0, 0.5, rr));
        if (ant) for (let k = 0; k < 2; k++) { M.t(ant[k], ant[k + 1], p[k]); M.t(p[k], ant[k + 1], p[k + 1]); }
        ant = p;
      }
    }
    const g = M.fim(T); g.userData = { alto: 0.55, raio: 0.6 }; return g;
  };

  // Palmeiras: washingtônia (leque, alta) e tamareira das Canárias (pinada, copa cheia).
  const palmeira = (T, tipo, semente, alto) => {
    const M = Malha(), r = sorte(semente), leque = tipo === "leque", cur = (r() - 0.5) * 0.9, cur2 = (r() - 0.5) * 0.5, tronco = (t) => [cur * t * t, alto * t, cur2 * t * t], R = (t) => leque ? mix(0.3, 0.155, t ** 0.6) + 0.22 * Math.exp(-t * 26) : mix(0.42, 0.34, t) + 0.16 * Math.exp(-t * 20) + 0.13 * Math.exp(-(((t - 0.95) / 0.05) ** 2));
    const S = 12, H = Math.round(alto * 3.2); let ant = null;
    for (let j = 0; j <= H; j++) {
      const t = j / H, c = tronco(t), ro = R(t) * (1 + (j % 2 ? 0.05 : -0.03)), l = (j % 2 ? 1.15 : 0.7) * (0.9 + r() * 0.2), an = [];
      for (let k = 0; k <= S; k++) { const a = (k / S) * 6.2832, x = Math.cos(a), z = Math.sin(a), q = 1 + 0.06 * ruido(x * 3, j * 0.7, z * 3); an.push(M.v([c[0] + x * ro * q, c[1], c[2] + z * ro * q], [x, 0.15, z], [0.17 * l, 0.135 * l, 0.1 * l], mix(0.7, 1, t) * (t > 0.93 ? 0.5 : 1), t * 0.12, 0, 0)); }
      if (ant) for (let k = 0; k < S; k++) { M.t(ant[k], an[k], ant[k + 1]); M.t(ant[k + 1], an[k], an[k + 1]); }
      ant = an;
    }
    const top = tronco(1), nf = leque ? 46 : 62;
    for (let i = 0; i < nf; i++) {
      const f = i / nf, az = i * 2.39996 + r() * 0.25, seca = leque ? f < 0.3 : f < 0.1, el0 = leque ? mix(-1.25, 1.25, f ** 0.8) : mix(-0.75, 1.3, f ** 0.75), d = [Math.cos(az), Math.sin(az)], rr = r();
      const cor = seca ? [0.2, 0.145, 0.08] : [0.07, 0.105, 0.032].map((v) => v * (0.75 + r() * 0.5) * mix(0.8, 1.25, f)), ao0 = mix(0.4, 1, clamp(f * 1.3));
      if (leque) {
        const pe = 0.75 + r() * 0.45, ce = Math.cos(el0), se = Math.sin(el0), dir = [d[0] * ce, se, d[1] * ce], sd = [-d[1], 0, d[0]], up = cruz(sd, dir).map((v) => -v), C = [top[0] + dir[0] * pe, top[1] - 0.05 + dir[1] * pe - 0.1 * pe * pe, top[2] + dir[2] * pe];
        const p0 = M.v([top[0] + sd[0] * 0.02, top[1], top[2] + sd[2] * 0.02], [0, 1, 0], cor, 0.4, 0.15, 1, rr), p1 = M.v([top[0] - sd[0] * 0.02, top[1], top[2] - sd[2] * 0.02], [0, 1, 0], cor, 0.4, 0.15, 1, rr), p2 = M.v(C, [0, 1, 0], cor, 0.8, 0.3, 1, rr); M.t(p0, p1, p2);
        const n = 17, L = 0.82 + r() * 0.22, N = nz([up[0] * Math.sign(up[1] || 1), Math.abs(up[1]) + 0.35, up[2] * Math.sign(up[1] || 1)]);
        for (let k = 0; k < n; k++) {
          const a = mix(-2.0, 2.0, k / (n - 1)), l = L * (0.72 + 0.28 * Math.cos(a * 0.7)), q = (aa, ll, cai) => [0, 1, 2].map((c) => C[c] + (dir[c] * Math.cos(aa) + sd[c] * Math.sin(aa)) * ll + up[c] * 0.1 * Math.cos(k * 3.14) * ll * 0.3 - (c === 1 ? cai : 0)), w = 0.105;
          const a1 = M.v(q(a, 0.02, 0), N, cor, ao0 * 0.7, 0.3, 1, rr), b1 = M.v(q(a - w, l * 0.6, 0.03), N, cor, ao0, 0.5, 1, rr), c1 = M.v(q(a + w, l * 0.6, 0.03), N, cor, ao0, 0.5, 1, rr), d1 = M.v(q(a + (r() - 0.5) * 0.1, l, 0.2 * l), N, cor.map((v) => v * 1.25), ao0, 0.9, 1, rr);
          M.t(a1, b1, c1); M.t(b1, d1, c1);
        }
      } else {
        const L = 3.5 + r() * 0.9, n = 26; let pos = [...top], e = el0; const seg = L / n; let pa = null;
        for (let k = 0; k < n; k++) {
          const u = k / n, dir = [d[0] * Math.cos(e), Math.sin(e), d[1] * Math.cos(e)], sd = [-d[1], 0, d[0]]; let up = cruz(sd, dir); if (up[1] < 0) up = up.map((v) => -v);
          const q = pos.map((v, c) => v + dir[c] * seg), ra = M.v([pos[0] + sd[0] * 0.022, pos[1], pos[2] + sd[2] * 0.022], up, cor, ao0, u * 0.7, 1, rr), rb = M.v([pos[0] - sd[0] * 0.022, pos[1], pos[2] - sd[2] * 0.022], up, cor, ao0, u * 0.7, 1, rr); if (pa) { M.t(pa[0], pa[1], ra); M.t(pa[1], rb, ra); } pa = [ra, rb];
          if (u > 0.07) for (const s of [-1, 1]) {
            const l = 0.52 * Math.sin(Math.PI * clamp(u * 0.86 + 0.13)) ** 0.7 * (0.9 + r() * 0.2), dd = nz([sd[0] * s + dir[0] * 0.75 + up[0] * 0.38, sd[1] * s + dir[1] * 0.75 + up[1] * 0.38, sd[2] * s + dir[2] * 0.75 + up[2] * 0.38]), N = nz([up[0] + sd[0] * s * -0.25, up[1] + 0.3, up[2] + sd[2] * s * -0.25]), w = 0.024;
            const P = (t, k2) => [0, 1, 2].map((c) => pos[c] + dd[c] * l * t + dir[c] * w * k2 - (c === 1 ? 0.3 * l * t * t : 0)), a1 = M.v(P(0, 0), N, cor, ao0 * 0.75, u * 0.7, 1, rr), b1 = M.v(P(0.5, 1), N, cor, ao0, u * 0.75, 1, rr), c1 = M.v(P(0.5, -1), N, cor, ao0, u * 0.75, 1, rr), d1 = M.v(P(1, 0), N, cor.map((v) => v * 1.2), ao0, u * 0.8 + 0.1, 1, rr);
            M.t(a1, b1, c1); M.t(b1, d1, c1);
          }
          pos = q; e -= mix(0.03, 0.105, u) * (1 + 0.4 * (1 - f));
        }
      }
    }
    const g = M.fim(T); g.userData = { alto: alto + 2, raio: leque ? 1.8 : 3.6 }; return g;
  };

  ENT.vegetacao = async (ctx) => {
    const { T, U, A, o, ter, mapa } = ctx, G = new T.Group(), rnd = sorte(2024); G.name = "vegetacao";
    const F = `void main(){
      vec3 n=normalize(vN),V=normalize(cameraPosition-vP);vec3 alb=vCor.rgb;float fo=vFx.y,ao=vCor.a*vLuz.x;
      float som=mix(SOMBRA,1.,.12)*vLuz.y;vec3 sd=mix(solDir,luaDir,step(.5,noite)),sc=solCor*(1.-noite)*som+luaCor*noite;
      float nl=dot(n,sd),dif=mix(sat(nl),sat(nl*.72+.28),fo)*mix(1.,.35+.65*vCor.a,fo),tr=fo*pow(sat(dot(-V,sd)*.55+.45),3.)*.85*vCor.a;
      vec3 c=alb*(sc*dif+ceuDifuso(n)*ao*1.05+lampadas(vP,n)*ao)+alb*vec3(1.35,1.25,.55)*sc*tr;
      vec3 h=normalize(V+sd);c+=sc*fo*.02*pow(sat(dot(n,h)),18.)*vCor.a;
      gl_FragColor=vec4(perspectiva(c,vP),1.);}`;
    const mat = ENT.material(T, U, {
      varia: "varying vec4 vCor;varying vec3 vFx;varying vec2 vLuz;", v: "attribute vec4 cor;attribute vec3 fx;attribute vec4 tinta;attribute vec4 flor;",
      posicao: `vLuz=vec2(tinta.w<0.?1.:fract(tinta.w)*1.02,floor(abs(tinta.w))*.01);vFx=fx;vCor=vec4(mix(cor.rgb,cor.rgb*tinta.rgb,step(.25,fx.y)),cor.a);
        if(fx.y>.9&&fx.z<flor.a)vCor.rgb=flor.rgb*(.7+fx.z/max(flor.a,.01)*.5);
        vec3 raiz=vec3(instanceMatrix[3]);float alt=length(instanceMatrix[1].xyz);
        float raj=.5+.5*sin(tempo*.5+raiz.x*.05+raiz.z*.037);worldPosition.xz+=vec2(.8,-.6)*fx.x*alt*(.035+.075*raj*sin(tempo*1.7+raiz.x*.31+raiz.z*.23)+.018*sin(tempo*5.3+position.x*9.+raiz.z));`,
      f: F, side: T.DoubleSide,
    });
    const lotes = {}, V3 = (a) => new T.Vector3(...a), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
    const poe = (g, x, y, z, s, { tinta = [1, 1, 1], flor = [0, 0, 0, 0], ry = rnd() * 6.28, inc = 0.08, sy = 1, ao } = {}) => {
      if (y > -8 && ter.corte(x, z, 0.35 * s)) return;
      const [a, v] = ENT.luzEm(x, y + 0.6 * s, z, 0, 0.6, 0, 0.6 * s); E.set((rnd() - 0.5) * inc, ry, (rnd() - 0.5) * inc);
      (lotes[g] ||= []).push({ m: M.compose(V3([x, y, z]), Q.setFromEuler(E), V3([s, s * sy, s])).clone(), t: [...tinta, Math.round(v * 100) + clamp((ao ?? 1) * mix(0.55, 1, a), 0, 0.97)], f: flor, x, y, z, s });
    };
    const q = Math.sqrt(o.q), geo = {
      lentisco: planta(T, A, "lentisco", 1300 * q, true), toyon: planta(T, A, "toyon", 2000 * q, true), ceanoto: planta(T, A, "ceanoto", 1150 * q, true), coreopsis: planta(T, A, "coreopsis", 1200 * q, true), salvia: planta(T, A, "salvia", 430 * q, false),
      lentisco_l: planta(T, A, "lentisco", 210), toyon_l: planta(T, A, "toyon", 300), ceanoto_l: planta(T, A, "ceanoto", 190), salvia_l: planta(T, A, "salvia", 110),
      cipreste1: planta(T, A, "cipreste1", 7600 * q, true), cipreste2: planta(T, A, "cipreste2", 6600 * q, true), cipreste1_l: planta(T, A, "cipreste1", 1100, false),
      capim: capim(T), agave: agave(T), leque1: palmeira(T, "leque", 4, 13.5), leque2: palmeira(T, "leque", 8, 10.5), tamareira: palmeira(T, "pinada", 6, 5.6),
    };
    const { patio, larguraVia } = o, dV = (x, z) => ENT.perto(ter.via, x, z).d, dP = (x, z) => ENT.perto(ter.pch, x, z).d, dPat = (x, z) => Math.hypot(x - patio[0], z - patio[1]) - patio[2];
    const livre = (x, z, f = 0) => ter.dCasa(x, z) > 1.6 + f && dV(x, z) > larguraVia / 2 + 1.1 + f && dPat(x, z) > 0.9 + f && dP(x, z) > 8 + f && !ctx.reservado?.(x, z, f);
    const sede = [0.92, 1, 0.8], vinho = [[0.42, 0.012, 0.075], [0.5, 0.02, 0.04]];
    // ---------- árvores e palmeiras escolhidas à mão
    for (const [g, x, z, s, ry] of [["cipreste1", -33, -34, 2.2, 0.4], ["cipreste2", -41, -45, 2.7, 2.1], ["cipreste1", -26, -52, 1.9, 4], ["cipreste2", 27, -39, 2.5, 5.2], ["cipreste1", 38, -52, 2.4, 1.2], ["cipreste1", 20, -66, 2.1, 3.3], ["cipreste2", -52, -68, 2.6, 0.9], ["cipreste1", 55, -72, 2.6, 2.4], ["cipreste2", 9, -88, 2.4, 0.2], ["cipreste1", -44, -96, 2.5, 5.5], ["cipreste1", -34, -38.5, 1.6, 2.7]])
      if (livre(x, z, 0.5)) poe(g, x, ter.H(x, z) - 0.25, z, s, { ry, sy: 0.92 });
    for (const [g, x, z, s] of [["leque1", 13.5, -30, 1.02], ["leque2", 16.2, -32.5, 0.95], ["leque1", 15.8, -28.6, 0.84], ["leque1", -14.5, -31, 1], ["leque2", -17.4, -33.4, 1.02], ["leque2", -15.5, -28.8, 0.8], ["tamareira", 12.5, -46.5, 1], ["tamareira", -14.5, -47, 0.94], ["leque1", -28, -26.5, 0.9], ["leque2", 28.5, -27, 1], ["leque1", 7.5, -60, 1.1], ["leque2", -15.5, -61, 1.1], ["leque1", -17.5, -76, 1.05], ["leque1", 1.5, -73, 1.15], ["leque2", -29, -95, 1.2], ["leque1", -12, -97, 1.1]])
      if (livre(x, z, -0.4)) { poe(g, x, ter.H(x, z) - 0.15, z, s, { inc: 0.05 }); for (let k = 0; k < 7; k++) { const a = rnd() * 6.28, d = 0.7 + rnd() * 1.4, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (livre(X, Z, -0.3)) poe(rnd() < 0.5 ? "agave" : "salvia", X, ter.H(X, Z) - 0.03, Z, rnd() < 0.5 ? 1 + rnd() * 0.5 : 0.9 + rnd() * 0.6, { tinta: [0.85, 1, 0.9] }); } }
    for (let k = 0, n = 0; k < 900 && n < 46; k++) { const x = (rnd() - 0.5) * 460, z = -90 - rnd() * 260, d = ter.dMar(x, z); if (Math.hypot(x, z) < 100 || d < 8 || !livre(x, z, 2) || fbm(x / 60, 7, z / 60, 2) < 0.06) continue; poe("cipreste1_l", x, ter.H(x, z) - 0.3, z, 1.7 + rnd() * 1.4, { sy: 0.9 + rnd() * 0.25 }); n++; }
    if (ctx.canteiro) { const [x, y, z] = ctx.canteiro; poe("tamareira", x, y, z, 0.92, { inc: 0.02 }); for (let k = 0; k < 13; k++) { const a = k * 2.4, d = 0.9 + 1.1 * Math.sqrt(k / 13); poe(k % 3 ? "agave" : "salvia", x + Math.cos(a) * d, y + 0.02, z + Math.sin(a) * d, 0.8 + rnd() * 0.4); } }
    // ---------- arbustos: moitas perto da casa, malha leve longe
    const cel = new Map(), chave = (x, z) => ((x / 2.2) | 0) + "," + ((z / 2.2) | 0);
    const tenta = (n, raio0, raio1, perto) => {
      for (let k = 0, feito = 0; k < n * 14 && feito < n; k++) {
        const a = rnd() * 6.28, R = Math.sqrt(mix(raio0 ** 2, raio1 ** 2, rnd())), x = Math.sin(a) * R, z = -14 + Math.cos(a) * R, d = ter.dMar(x, z);
        if (d < 0.8 || !livre(x, z, perto ? 0.2 : 1)) continue;
        const dens = fbm(x / 19, 3, z / 19, 3) * 1.7 + 0.42 + 0.3 * suave(8, 1, d) - 0.25 * suave(14, 4, dPat(x, z));
        if (rnd() > dens || cel.has(chave(x, z))) continue;
        const u = rnd(), y = ter.H(x, z), t = 0.82 + rnd() * 0.36, seco = rnd() < 0.22 ? [1.7, 1.25, 0.8] : [t, t, t], beira = suave(7, 1, d);
        const via = !perto && dV(x, z) < 17, cheia = perto || via, esp0 = beira > rnd() ? (u < 0.75 || !perto ? "salvia" : "coreopsis") : u < 0.27 ? "salvia" : u < 0.5 ? "lentisco" : u < 0.74 ? "ceanoto" : u < 0.93 || !perto ? "toyon" : "coreopsis", esp = via && esp0 === "toyon" ? "lentisco" : esp0;
        const s = { salvia: 1.3 + rnd() * 1.3, lentisco: 0.6 + rnd() * 0.55, ceanoto: 0.7 + rnd() * 0.6, toyon: 0.5 + rnd() * 0.5, coreopsis: 0.45 + rnd() * 0.45 }[esp];
        const flor = esp === "coreopsis" ? [0.62, 0.36, 0.02, 0.16] : esp === "ceanoto" && rnd() < 0.3 ? [0.16, 0.19, 0.46, 0.35] : esp === "salvia" && rnd() < 0.25 ? [0.42, 0.13, 0.06, 0.24] : [0, 0, 0, 0];
        poe(cheia || esp === "coreopsis" ? esp : esp + "_l", x, y - 0.08 * s, z, s * (cheia ? 1 : 1.12), { tinta: seco, flor, sy: 0.85 + rnd() * 0.3 });
        if (esp !== "salvia") cel.set(chave(x, z), 1); feito++;
      }
    };
    tenta(Math.round(330 * o.q), 18, 70, true); tenta(Math.round(2100 * o.q), 62, 190, false);
    // ---------- degraus da falésia com plantas agarradas
    const np = ter.fal.attributes.normal;
    for (let k = 0, n = 0; k < 9000 && n < 300 * o.q; k++) {
      const i = ter.perto[(rnd() * ter.perto.length) | 0], j = ter.ND + 3 + ((rnd() * (ter.FACE - 18)) | 0), [x, y, z] = ter.sup(i, j), m = i * ter.nr + j;
      if (y < o.mar + 7 || np.getY(m) < 0.42 + rnd() * 0.25) continue;
      const u = rnd(), s = 0.6 + rnd() * 0.9; poe(u < 0.72 ? "salvia" : u < 0.86 ? "ceanoto_l" : "lentisco_l", x - np.getX(m) * 0.1, y - 0.12 * s, z - np.getZ(m) * 0.1, u < 0.72 ? s : s * 0.55, { tinta: rnd() < 0.4 ? [1.2, 1.05, 0.8] : [0.8, 0.95, 0.75], inc: 0.6, flor: rnd() < 0.2 ? [0.45, 0.05, 0.2, 0.18] : [0, 0, 0, 0] }); n++;
    }
    // franja na beirada, que esconde o corte entre platô e rocha
    for (const i of ter.perto) { const b = ter.base[i]; if (rnd() > 0.5 || b.c < 0.4) continue; const f = 0.9 - rnd() * 3, x = b.x - b.ux * f, z = b.z - b.uz * f; if (ctx.reservado?.(x, z, 0)) continue; poe("salvia", x, (f > 0 ? ter.H(x, z) : b.topo + f * 0.7) - 0.1, z, 0.8 + rnd() * 0.9, { tinta: rnd() < 0.5 ? [0.75, 1.05, 0.7] : [1.15, 1.05, 0.75], flor: rnd() < 0.25 ? [0.5, 0.06, 0.22, 0.2] : [0, 0, 0, 0], inc: 0.5 }); }
    // jardim: agaves e maciços junto à casa e ao pátio; primaveras vermelhas no muro
    for (let k = 0; k < 420; k++) { const a = rnd() * 6.28, R = 1.0 + rnd() * 2.6, [x, z] = ter.ponto(a, 1, R); if (ter.dMar(x, z) < 1 || dV(x, z) < 4 || dPat(x, z) < 0.8) continue; const u = rnd(); poe(u < 0.45 ? "agave" : u < 0.8 ? "salvia" : "ceanoto", x, ter.H(x, z) - 0.05, z, u < 0.45 ? 0.8 + rnd() * 0.7 : u < 0.8 ? 0.8 + rnd() * 0.6 : 0.45 + rnd() * 0.3, { tinta: [0.8, 1, 0.85] }); }
    for (const [x, z, y, s] of ctx.trepadeiras || []) poe("ceanoto", x, y, z, s, { flor: [...vinho[(rnd() * 2) | 0], 0.7], sy: 0.8, inc: 0.3 });
    // ---------- capim dourado
    for (let k = 0, n = 0; k < 60000 && n < 15000 * o.q; k++) {
      const a = rnd() * 6.28, R = 20 + 78 * rnd() ** 0.8, x = Math.sin(a) * R, z = -14 + Math.cos(a) * R, d = ter.dMar(x, z);
      if (d < 0.5 || !livre(x, z, -0.55) || fbm(x / 11, 9, z / 11, 3) + 0.24 < rnd() * 0.6) continue;
      const t = 0.75 + rnd() * 0.5, v = clamp(fbm(x / 23, 1, z / 23, 2) * 2); poe("capim", x, ter.H(x, z) - 0.02, z, 0.75 + rnd() * 0.9, { tinta: [t * (1 - 0.35 * v), t, t * (1 - 0.2 * v)], inc: 0.35 }); n++;
    }
    // ---------- instâncias
    let tot = 0;
    for (const [nome, l] of Object.entries(lotes)) {
      const g = geo[nome], m = new T.InstancedMesh(g, mat, l.length), t = new Float32Array(l.length * 4), f = new Float32Array(l.length * 4);
      l.forEach((p, i) => { m.setMatrixAt(i, p.m); t.set(p.t, i * 4); f.set(p.f, i * 4); });
      g.setAttribute("tinta", new T.InstancedBufferAttribute(t, 4)); g.setAttribute("flor", new T.InstancedBufferAttribute(f, 4));
      m.name = "planta-" + nome; m.receiveShadow = true; m.castShadow = /^(cipreste\d|leque\d|tamareira|toyon|lentisco|ceanoto)$/.test(nome); G.add(m); tot += l.length;
    }
    // ---------- manchas no chão: R contato, G sombra comprida do sol baixo
    const N = 1024, S = 250, mx = 0, mz = -62, c = document.createElement("canvas"); c.width = c.height = N; const k2 = c.getContext("2d"), e = N / S, sd = U.solDir.value, ang = Math.atan2(-sd.z, -sd.x);
    k2.fillStyle = "#fff"; k2.fillRect(0, 0, N, N); k2.globalCompositeOperation = "multiply";
    const bola = (rgb, X, Y, R, along, w) => { k2.save(); k2.translate(X, Y); if (along) { k2.rotate(ang); k2.translate(along * 0.5, 0); k2.scale(along * 0.5 + R, w); } else k2.scale(R, R); const g = k2.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgb); g.addColorStop(0.55, rgb); g.addColorStop(1, "#fff"); k2.fillStyle = g; k2.fillRect(-1, -1, 2, 2); k2.restore(); };
    for (const [nome, l] of Object.entries(lotes)) { const g = geo[nome].userData, cap = nome === "capim"; for (const p of l) { const X = ((p.x - mx) / S + 0.5) * N, Y = ((p.z - mz) / S + 0.5) * N, R = g.raio * p.s * e, h = g.alto * p.s * e; if (X < 0 || Y < 0 || X > N || Y > N || p.y < -9) continue; if (cap) { if ((p.x * 7919) % 1 > 0.4) bola("rgb(222,222,255)", X, Y, Math.max(1.3, R * 1.8)); continue; } bola(nome.startsWith("leque") ? "rgb(225,255,255)" : "rgb(120,255,255)", X, Y, Math.max(1.5, R * 1.15)); const L = Math.min(h * 3.1, 26 * e); bola(R > 5 ? "rgb(255,95,255)" : "rgb(255,150,255)", X, Y, R * 0.8, L, Math.max(1.2, R * 0.85)); } }
    const t = new T.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; ter.manchas.value = t; ter.manchasArea.value.set(mx, mz, S);
    G.userData.plantas = tot; return G;
  };
})();
;
// Entorno da mansão — iate de 34 m, procedural. x = comprimento (proa em +x), y = 0 na linha d'água.
(function () {
  const ENT = window.ENT, { clamp, mix, suave } = ENT;
  ENT.iate = async (ctx) => {
    const { T, U, o, mar, lampada } = ctx, G = new T.Group(), O = ENT.Obra(), Vd = ENT.Obra(), M = ENT.ACAB, m1 = ENT.matObra(T, U); G.name = "iate";
    const GEL = M.gel, VID = { ...M.vidro, cor: [0.01, 0.011, 0.014] }, NOIR = { cor: [0.022, 0.023, 0.027], rug: 0.22, f0: 0.07, tipo: 3 }, PROMO = { cor: [0.05, 0.012, 0.012], rug: 0.4, f0: 0.04, tipo: 3 };
    // ---------- casco
    const X = (u) => -17 + 34 * u, boca = (u) => 3.55 * (u < 0.38 ? mix(0.9, 1, suave(0, 0.38, u)) : Math.max(0.012, 1 - ((u - 0.38) / 0.62) ** 2.75)), borda = (u) => mix(2.2, 3.55, suave(0.17, 0.3, u)) + 0.75 * suave(0.42, 1, u) ** 1.4;
    const ponto = (u, y, folga = 0) => {
      const s = borda(u), f = clamp(y / s), ab = mix(0.965, 0.42, suave(0.42, 1, u) ** 1.25), quilha = mix(-1.35, -0.7, suave(0.7, 1, u));
      let k = y >= 0.18 ? mix(ab, 1, f ** mix(0.9, 1.55, suave(0.5, 1, u))) : mix(0, ab * 0.985, clamp((y - quilha) / (0.18 - quilha)) ** 0.62);
      return [X(u) + 1.15 * suave(0.78, 1, u) * (f - 0.5) - 0.35 * (1 - suave(0, 0.05, u)) * f, y, boca(u) * k + folga];
    };
    const NU = 72, alt = [-1.4, -0.9, -0.45, -0.1, 0.1, 0.18, 0.2, 0.42, 0.44, 0.9, 1.4], us = Array.from({ length: NU + 1 }, (_, i) => 1 - (1 - i / NU) ** 1.25);
    for (const s of [1, -1]) {
      const lado = (u, ys, fo) => ys.map((y) => { const p = ponto(u, y, fo); return [p[0], p[1], p[2] * s]; });
      const Q = us.map((u) => { const q = mix(-1.35, -0.7, suave(0.7, 1, u)), b = borda(u); return lado(u, [...alt.map((y) => Math.max(q, y)), mix(1.4, b, 0.35), mix(1.4, b, 0.7), b]); });
      O.faixa(Q.map((l) => l.slice(0, 7)), NOIR, { vira: s < 0 }); O.faixa(Q.map((l) => l.slice(6, 9)), M.casco, { vira: s < 0 }); O.faixa(Q.map((l) => l.slice(8)), GEL, { vira: s < 0 });
      O.faixa(us.map((u) => { const b = borda(u); return [[0, 0], [0.02, 0.06], [-0.05, 0.1], [-0.17, 0.09], [-0.2, 0], [-0.2, -0.85]].map(([f, h]) => { const p = ponto(u, b), z = Math.max(0, p[2] + f); return [p[0], b + h, z * s]; }); }), GEL, { vira: s < 0 });
      // rasgo de vidro no costado, com pontas inclinadas
      const jan = (u0, u1, y0, y1, inc) => O.faixa(Array.from({ length: 25 }, (_, i) => { const t = i / 24, u = mix(u0, u1, t); return Array.from({ length: 5 }, (_, j) => { const y = mix(y0 + 0.28 * t, y1 + 0.42 * t, j / 4), p = ponto(u + (inc * (j / 4)) / 34, y, 0.018); return [p[0], p[1], p[2] * s]; }); }), VID, { vira: s < 0, uv: (i, j, su, sv) => [su, sv + 0.3] });
      jan(0.345, 0.66, 1.55, 2.5, 0.7); for (let k = 0; k < 3; k++) jan(0.7 + k * 0.052, 0.733 + k * 0.052, 1.98 + k * 0.05, 2.6 + k * 0.05, 0.35);
      O.faixa(us.filter((u) => u > 0.03 && u < 0.985).map((u) => [0, 0.05].map((h) => { const y = borda(u) - 0.42 + h, p = ponto(u, y, 0.02); return [p[0], y, p[2] * s]; })), { cor: [0.4, 0.41, 0.43], rug: 0.18, f0: 0.6, tipo: 3 }, { vira: s < 0 });
    }
    { // espelho de popa, plataforma de banho e escadas
      const b0 = ponto(0, 0.3)[2]; O.faixa([[-1.2, 0.8], [0.4, 1], [2.2, 1]].map(([y, k]) => [-1, -0.5, 0, 0.5, 1].map((s) => [X(0) - 0.35 * clamp(y / 2.2), y, b0 * k * s])), GEL, { vira: true });
      O.caixa(-18.05, 0.36, 0, 2.5, 0.34, 6.3, GEL, 0, 0.1); O.caixa(-18.05, 0.545, 0, 2.25, 0.03, 6.0, M.teca, 0, 0.005); O.caixa(-17.42, 1.25, 0, 0.06, 1.25, 2.9, VID, 0, 0.02); O.caixa(-19.31, 0.36, 0, 0.02, 0.05, 6, M.luzAgua, 0, 0);
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) O.caixa(-16.95 + k * 0.29, 0.62 + k * 0.19, s * 2.55, 0.34, 0.3, 1.0, k % 1 ? GEL : { ...M.teca, tipo: 2.5 }, 0, 0.02);
    }
    // ---------- conveses: contorno em superelipse, chanfro arredondado
    const plano = (xa, xb, hw, pf = 2.3, pa = 7, fx = 0.62, N = 72) => { const xm = mix(xa, xb, 1 - fx), af = xb - xm, aa = xm - xa; return Array.from({ length: N + 1 }, (_, i) => { const t = (i / N) * 6.28319 - Math.PI, c = Math.cos(t), s = Math.sin(t), p = c > 0 ? pf : pa, e = 2 / p; return [xm + (c > 0 ? af : aa) * Math.sign(c) * Math.abs(c) ** e, hw * Math.sign(s) * Math.abs(s) ** e]; }); };
    const encolhe = (P, d) => { const cx = P.reduce((a, p) => a + p[0], 0) / P.length; return P.map(([x, z]) => { const l = Math.hypot(x - cx, z) || 1, k = Math.max(0, 1 - d / Math.max(0.6, Math.min(l, 40))); return [cx + (x - cx) * (1 - d / Math.max(...P.map((q) => Math.abs(q[0] - cx)))), z * (1 - d / Math.max(...P.map((q) => Math.abs(q[1]))))]; }); };
    const tampa = (P, y, m, cima = true) => { const c = [P.reduce((a, p) => a + p[0], 0) / P.length, y, 0], N = [0, cima ? 1 : -1, 0], a = O.v(c, N, m, [c[0], 0]), v = P.map(([x, z]) => O.v([x, y, z], N, m, [x, z])); for (let i = 0; i < v.length - 1; i++) cima ? O.tri(a, v[i], v[i + 1]) : O.tri(a, v[i + 1], v[i]); };
    const laje = (P, y0, y1, m, topo = M.teca) => { const h = y1 - y0, per = [[0.26, 0], [0.07, 0.16 * h], [0, 0.45 * h], [0.05, 0.8 * h], [0.16, h]]; O.faixa(per.map(([d, y]) => encolhe(P, d).map(([x, z]) => [x, y0 + y, z])), m, { vira: false }); tampa(encolhe(P, 0.16), y1, m); if (topo) tampa(encolhe(P, 0.42), y1 + 0.012, topo); tampa(encolhe(P, 0.26), y0, m, false); O.faixa([0.5, 0.55].map((d) => encolhe(P, d).map(([x, z]) => [x, y0 - 0.012, z])), M.luz, {}); };
    // cabine: base, faixa de vidro e verga; a frente cai para trás
    const cabine = (P, y0, y1, cf, ca, tom, m = VID, k = [0, 1]) => { const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])); const L = Array.from({ length: 7 }, (_, j) => { const h = mix(k[0], k[1], j / 6), H = mix(y0, y1, h); return P.map(([x, z]) => { const f = (x - x0) / (x1 - x0); return [x - cf * h * suave(0.45, 1, f) + ca * h * suave(0.3, 0, f), H, z * (1 - tom * h)]; }); }); O.faixa(L, m, { vira: false, uv: (i, j, su) => [j * 0.36, su] }); };
    const cv = (u) => borda(u) - 0.8;
    { // convés principal (proa) e praça de popa
      const linha = us.filter((u) => u > 0.27 && u < 0.985); O.faixa(linha.map((u) => [-1, -0.5, 0, 0.5, 1].map((s) => { const p = ponto(u, borda(u)); return [p[0], cv(u) + 0.05 * (1 - s * s), Math.max(0, p[2] - 0.18) * s]; })), M.teca, { uv: (i, j) => [X(linha[i]), (j - 2) * 1.4] });
      const pop = us.filter((u) => u < 0.31); O.faixa(pop.map((u) => [-1, 0, 1].map((s) => [Math.max(-16.7, X(u)), 1.55, (ponto(u, 1.6)[2] - 0.16) * s])), M.teca, { uv: (i, j) => [X(pop[i]), (j - 1) * 3.2] }); O.caixa(-7.75, 2.1, 0, 0.08, 1.2, 6.5, GEL, 0, 0.02);
    }
    const p1 = plano(-9.4, 8.6, 2.72, 2.0, 9, 0.66), l1 = plano(-14.6, 6.4, 3.32, 2.3, 8, 0.6), p2 = plano(-6.2, 4.6, 2.42, 2.1, 9, 0.62), l2 = plano(-10.8, 3.0, 2.72, 2.4, 8, 0.55), l3 = plano(-6.6, 0.4, 2.1, 2.6, 6, 0.5);
    cabine(p1, 1.5, 4.75, 3.4, 0.5, 0.1, GEL, [0, 0.38]); cabine(p1, 1.5, 4.75, 3.4, 0.5, 0.1, VID, [0.36, 1.0]); laje(l1, 4.72, 5.08, GEL);
    cabine(p2, 5.05, 7.25, 2.5, 0.35, 0.12, GEL, [0, 0.2]); cabine(p2, 5.05, 7.25, 2.5, 0.35, 0.12, VID, [0.18, 1]); laje(l2, 7.2, 7.5, GEL); laje(l3, 9.62, 9.86, GEL, null);
    // amuradas de vidro e corrimãos
    const guarda = (P, y, d, so) => { const q = encolhe(P, d); let ant = null; q.forEach(([x, z], i) => { const ok = so(x, z); if (ok && ant) { Vd.quad([ant[0], y + 0.06, ant[1]], [x, y + 0.06, z], [x, y + 0.9, z], [ant[0], y + 0.9, ant[1]], M.vidro); O.tubo([[ant[0], y + 0.95, ant[1]], [x, y + 0.95, z]], 0.028, M.aco, 5); if (i % 3 === 0) O.caixa(x, y + 0.47, z, 0.04, 0.95, 0.04, M.aco, 0, 0); } ant = ok ? [x, z] : null; }); };
    guarda(l1, 5.08, 0.3, (x) => x < 0.5); guarda(l2, 7.5, 0.3, (x) => x < -1.4);
    for (const s of [-1, 1]) { const L = us.filter((u) => u > 0.62 && u < 0.985); let k = 0; O.tubo(L.map((u) => { const p = ponto(u, borda(u)); return [p[0], borda(u) + 0.55, Math.max(0.03, p[2] - 0.12) * s]; }), 0.026, M.aco, 5); for (const u of L) if (k++ % 3 === 0) { const p = ponto(u, borda(u)); O.caixa(p[0], borda(u) + 0.3, Math.max(0.03, p[2] - 0.12) * s, 0.035, 0.52, 0.035, M.aco, 0, 0); }
      // aletas inclinadas que amarram os conveses
      const al = (x0, x1, y0, y1, w0, w1, z0, z1) => { const P = [[x0 - w0, y0, z0], [x0 + w0, y0, z0], [x1 + w1, y1, z1], [x1 - w1, y1, z1]].map((q) => [q[0], q[1], q[2] * s]), R = P.map((q) => [q[0], q[1], q[2] - 0.14 * s]); const qd = (a, b, c, d) => (s > 0 ? O.quad(a, b, c, d, GEL) : O.quad(d, c, b, a, GEL)); qd(P[0], P[1], P[2], P[3]); qd(R[1], R[0], R[3], R[2]); for (let i = 0; i < 4; i++) qd(P[(i + 1) % 4], P[i], R[i], R[(i + 1) % 4]); };
      al(-14.6, -12.2, 2.2, 4.8, 0.95, 0.55, 3.18, 3.1); al(-9.6, -8.0, 5.05, 7.25, 0.7, 0.4, 2.7, 2.6); al(-5.6, -3.9, 7.5, 9.7, 0.6, 0.4, 2.0, 1.95); al(-0.2, -1.2, 7.5, 9.7, 0.18, 0.18, 1.95, 1.9);
      O.caixa(-15.2, 3.3, s * 3.05, 0.02, 0, 0, M.luz, 0, 0); }
    // para-brisa do solário, mastro, radares
    O.faixa([0, 1].map((j) => Array.from({ length: 21 }, (_, i) => { const a = -1.25 + (2.5 * i) / 20; return [0.2 + 2.0 * Math.cos(a) - j * 0.55, 7.5 + j * 0.75, 2.25 * Math.sin(a) * (1 - 0.05 * j)]; })), { ...VID, tipo: 3 }, {});
    O.faixa([[-4.6, 9.8, 0.75, 0.3], [-4.9, 10.9, 0.5, 0.2], [-5.3, 12.1, 0.26, 0.1]].map(([x, y, a, b]) => Array.from({ length: 13 }, (_, k) => { const g = (k / 12) * 6.28319; return [x + Math.cos(g) * a, y, Math.sin(g) * b]; })), GEL, { fecha: true, vira: false });
    O.caixa(-4.95, 10.95, 0, 0.5, 0.09, 3.0, GEL, 0, 0.03); O.tubo([[-5.3, 12.1, 0], [-5.35, 13.6, 0]], 0.035, GEL, 6); for (const s of [-1, 1]) { O.tubo([[-5.0, 11, s * 0.55], [-5.6, 13.9, s * 0.62]], 0.014, GEL, 4); const E = [[0, 0.02], [0.42, 0.12], [0.5, 0.36], [0.42, 0.62], [0.24, 0.8], [0.0, 0.86]]; O.faixa(E.map(([r, y]) => Array.from({ length: 17 }, (_, k) => { const g = (k / 16) * 6.28319; return [-4.95 + Math.cos(g) * r, 11 + y, s * 1.25 + Math.sin(g) * r]; })), GEL, { fecha: true }); }
    O.caixa(-5.35, 13.6, 0, 0.09, 0.12, 0.09, M.luzBranca, 0, 0); O.caixa(1.2, 7.05, 2.3, 0.22, 0.1, 0.05, { ...M.luz, cor: [0.05, 1, 0.25], luz: 2 }, 0, 0); O.caixa(1.2, 7.05, -2.3, 0.22, 0.1, 0.05, { ...M.luz, cor: [1, 0.05, 0.05], luz: 2 }, 0, 0);
    // mobiliário externo
    const E = M.estofado, almof = (x, y, z, w, h, d, r = 0.09) => O.caixa(x, y, z, w, h, d, E, 0, r);
    almof(-15.7, 1.85, 0, 0.8, 0.45, 4.2); almof(-16.05, 2.2, 0, 0.22, 0.6, 4.2); for (const s of [-1, 1]) almof(-14.4, 1.85, s * 2.35, 1.9, 0.45, 0.7); O.caixa(-14.2, 2.02, 0, 1.3, 0.07, 1.6, M.teca, 0, 0.02); O.caixa(-14.2, 1.78, 0, 0.3, 0.45, 0.5, M.aco, 0, 0.02);
    O.caixa(-11.2, 5.82, 0, 2.6, 0.07, 1.25, M.teca, 0, 0.03); O.caixa(-11.2, 5.45, 0, 1.4, 0.7, 0.3, M.aco, 0, 0.02); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { almof(-12.2 + k * 0.68, 5.5, s * 1.05, 0.5, 0.12, 0.5, 0.04); O.caixa(-12.2 + k * 0.68, 5.78, s * 1.3, 0.5, 0.45, 0.05, E, 0, 0.02); for (const a of [-0.2, 0.2]) O.caixa(-12.2 + k * 0.68 + a, 5.27, s * 1.05, 0.03, 0.38, 0.4, M.aco, 0, 0); }
    almof(8.4, cv(0.75) + 0.28, 0, 2.7, 0.42, 3.4, 0.14); almof(7.35, cv(0.72) + 0.62, 0, 0.35, 0.5, 3.3, 0.12); almof(11.0, cv(0.82) + 0.2, 0, 1.3, 0.3, 1.6, 0.1); O.caixa(13.4, cv(0.9) + 0.22, 0, 0.7, 0.35, 0.5, M.aco, 0, 0.08); O.caixa(14.6, cv(0.93) + 0.08, 0, 1.1, 0.08, 0.16, M.aco, 0, 0.02);
    for (const s of [-1, 1]) almof(-8.9, 7.72, s * 1.2, 2.0, 0.32, 1.1, 0.1); almof(-1.0, 7.8, 1.2, 1.3, 0.5, 0.7); almof(-1.0, 7.8, -1.2, 1.3, 0.5, 0.7); O.caixa(-3.1, 8.05, 0, 0.8, 1.1, 2.2, GEL, 0, 0.06); O.caixa(-3.1, 8.63, 0, 0.95, 0.06, 2.35, NOIR, 0, 0.02);
    { const x = -6.4, r = 1.05; O.faixa([[r + 0.3, 7.5], [r + 0.28, 8.12], [r + 0.16, 8.17], [r, 8.14], [r - 0.04, 7.85]].map(([R, y]) => Array.from({ length: 33 }, (_, k) => { const g = (k / 32) * 6.28319; return [x + Math.cos(g) * R, y, Math.sin(g) * R]; })), GEL, { fecha: true }); O.disco(x, 8.03, 0, r, { cor: [0.05, 0.42, 0.5], rug: 0.08, f0: 0.05, tipo: 3 }, 32); O.disco(x, 8.036, 0, r, M.luzAgua, 32, r - 0.07); }
    O.caixa(1.35, 5.62, 0, 0.0, 0, 0, NOIR, 0, 0);
    // filete vermelho: a assinatura da casa
    for (const s of [-1, 1]) O.faixa(us.filter((u) => u > 0.02 && u < 0.97).map((u) => [0.455, 0.5].map((y) => { const p = ponto(u, y, 0.012); return [p[0], y, p[2] * s]; })), M.luzVermelha, { vira: s < 0 });
    const casco = new T.Mesh(O.fim(T), m1); casco.name = "iate"; casco.castShadow = casco.receiveShadow = true; G.add(casco);
    const vid = new T.Mesh(Vd.fim(T), ENT.matVidro(T, U)); vid.name = "iate-vidro"; vid.renderOrder = 31; G.add(vid);
    { const R = ENT.Obra(); R.caixa(0, 0, 0, 0.16, 0.12, 1.7, GEL, 0, 0.03); const r = new T.Mesh(R.fim(T), m1); r.name = "radar"; r.position.set(-4.3, 10.35, 0); G.add(r); ctx.quadros.push((t) => (r.rotation.y = t * 2.4)); }
    // ---------- posição, balanço de fundeio e luzes
    const [ix, iz, prumo] = o.iate, L0 = [[-15, 3.6, 0], [-9, 6.6, 0], [10.5, 5.6, 0]].map((p) => ({ p, i: lampada(0, -999, 0, 13, [1, 0.7, 0.42], 1.1) })), v = new T.Vector3(); G.rotation.order = "YXZ";
    ctx.quadros.push((t) => {
      const c = Math.cos(prumo), s = -Math.sin(prumo), h = (a) => mar.altura(ix + c * a, iz + s * a, t), h0 = h(0), hp = h(9), hr = h(-9), g = mar.altura(ix - s * 3, iz + c * 3, t) - mar.altura(ix + s * 3, iz - c * 3, t);
      G.position.set(ix + 1.2 * Math.sin(t * 0.05), o.mar + (h0 + hp + hr) * 0.16, iz + 0.8 * Math.sin(t * 0.037)); G.rotation.set(g * 0.05 + 0.008 * Math.sin(t * 0.7), prumo + 0.05 * Math.sin(t * 0.043), (hp - hr) / 40);
      G.updateMatrixWorld(true); mar.un.iateM.value.copy(G.matrixWorld).invert(); mar.un.iateOn.value = 1; for (const l of L0) if (l.i >= 0) { v.set(...l.p).applyMatrix4(G.matrixWorld); U.lamp.value[l.i].set(v.x, v.y, v.z, 13); }
    });
    // ---------- lancha de apoio atracada no flutuante (modelo de angelo raffaele catalano, CC BY 4.0)
    if (ctx.A.lancha) { const g = ENT.lancha(T, ctx.A.lancha), l = new T.Mesh(g, m1); l.name = "lancha"; l.castShadow = l.receiveShadow = true; const F = ctx.flutuante; if (F) { F.malha.add(l); l.position.set(4.6, 0, 0.4); ctx.quadros.push((t) => { l.position.y = 0.06 * Math.sin(t * 0.9); l.rotation.x = 0.02 * Math.sin(t * 0.75 + 1); l.rotation.z = 0.03 * Math.sin(t * 1.1); }); } }
    return G;
  };
  ENT.lancha = (T, b) => { const d = new DataView(b), nv = d.getUint32(0, true), ni = d.getUint32(4, true), nm = d.getUint32(8, true), esc = d.getFloat32(12, true), mats = new Float32Array(b, 16, nm * 7); let at = 16 + nm * 28; const p = new Int16Array(b, at, nv * 4); at += nv * 8; const n = new Int8Array(b, at, nv * 4); at += nv * 4; const ix = nv > 65535 ? new Uint32Array(b, at, ni) : new Uint16Array(b, at, ni);
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), Q = new Float32Array(nv * 4), uv = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) { const m = p[i * 4 + 3] * 7; for (let k = 0; k < 3; k++) { P[i * 3 + k] = (p[i * 4 + k] / 32767) * esc; N[i * 3 + k] = n[i * 4 + k] / 127; C[i * 3 + k] = mats[m + k]; } for (let k = 0; k < 4; k++) Q[i * 4 + k] = mats[m + 3 + k]; }
    const g = new T.BufferGeometry(); for (const [k, a, s] of [["position", P, 3], ["normal", N, 3], ["cor", C, 3], ["par", Q, 4], ["uv", uv, 2]]) g.setAttribute(k, new T.BufferAttribute(a, s)); g.setIndex(new T.BufferAttribute(ix, 1)); return g; };
})();
;
// Entorno da mansão — montagem. criarEntorno(THREE, { renderer, base }) devolve um Group com update(t, camera).
(function () {
  const ENT = window.ENT;
  const PADRAO = {
    base: "tex/", q: 1, mar: -26, centro: [0, -2], contorno: [29, 24], raio: 26, solo: -0.95, nivelVia: -0.1,
    patio: [0, -35, 9], larguraVia: 5.4,
    estrada: [[0, -24], [0, -36], [-2, -50], [-9, -70], [-20, -92], [-22, -116], [-12, -136], [-2, -147]],
    rodovia: [[-900, -470], [-640, -380], [-420, -315], [-260, -258], [-150, -203], [-60, -160], [0, -147], [80, -150], [170, -185], [300, -240], [460, -330], [700, -450], [950, -580]],
    farilhoes: [[-47, 21, 1.5, 1], [-55, 30, 1.0, 0.8], [-39, 33, 0.7, 0.8], [62, 8, 0.9, 0.7], [-118, -22, 2.6, 1.8], [-128, -12, 1.5, 1.2], [176, -40, 2.4, 1.6]],
    azSol: Math.atan2(-0.74, 0.65), elSol: 0.17, azLua: Math.atan2(0.62, 0.78), nevoa: 1 / 3200,
    vento: Math.PI + 0.42, agito: 1, fundacao: true, led: 1, portao: 0.72, anguloTorre: 24, pier: 25, iate: [60, 66, 3.2],
  };
  // Casa definitiva (relatorios/planta.json): raio da laje do térreo e do subsolo a cada 5 graus, a partir de +x para +z.
  ENT.CASA = { laje: [19.2,19.25,19.36,19.53,19.8,20.23,20.8,21.46,22.36,23.2,23.41,23.41,23.39,23.43,23.45,23.48,23.48,23.49,23.5,23.49,23.48,23.47,23.45,23.43,23.4,23.4,23.39,23.2,22.59,21.82,21.36,21.04,20.8,20.6,20.43,20.3,20.19,20.07,19.93,19.72,19.51,19.35,19.31,19.5,19.89,20.26,20.57,20.89,21.19,21.54,21.93,22.33,22.67,22.91,23.0,22.91,22.67,22.33,21.93,21.54,21.19,20.89,20.57,20.26,19.91,19.54,19.3,19.2,19.15,19.12,19.13,19.15],
    subsolo: [21.36,21.2,20.81,20.73,19.8,19.48,19.2,18.94,18.75,18.6,18.52,18.52,18.55,18.59,18.59,18.56,18.49,18.43,18.4,18.38,18.37,18.37,18.37,18.38,18.39,18.42,18.46,18.49,18.53,18.57,18.6,18.61,18.6,18.59,18.59,18.59,18.59,18.6,18.58,18.57,18.59,18.65,18.8,19.15,19.67,20.19,20.48,20.52,20.4,20.18,19.93,19.93,19.29,19.08,19.01,19.08,19.28,19.93,19.92,20.16,20.4,20.5,20.55,20.73,20.99,21.2,21.3,21.36,21.38,21.39,21.41,21.41], piso: -5.4, fundo: -6,
    rampa: { eixo: [[7.6, -34.8], [14, -36], [24, -35.6], [33, -30.5], [38, -21.5], [38, -12.5], [33.6, -6], [27, -3.7], [20.6, -2.9]], largura: 4.5, porta: [21.9, 5.2, 3] }, voo: { largura: 9, avanco: 27 } };
  const DEFINITIVA = { casa: ENT.CASA, centro: [0, 0], contorno: [21.4, 23.5], raio: 20, solo: -0.3, nivelVia: -0.06, patio: [0, -34, 8], anguloTorre: 40, costa: "ombro" };
  window.criarEntorno = async (T, opc = {}) => {
    const o = { ...PADRAO, ...(opc.casa === null ? {} : DEFINITIVA), ...opc }, t0 = performance.now(), marca = {}, tempo = (n) => (marca[n] = Math.round(performance.now() - t0));
    const A = opc.arquivos || (await ENT.carregar(T, o.base)); tempo("arquivos");
    const U = ENT.uniformes(T, o); U.ceuDia.value = A.ceuDia; U.ceuNoite.value = A.ceuNoite;
    const G = new T.Group(); G.name = "entorno";
    const ter = ENT.terreno(T, U, A, o); G.add(ter.grupo); tempo("terreno");
    const mP = ENT.mapa(T, o.renderer, ter.grupo, 0, 5, 300, 1024, o.mar), mL = ENT.mapa(T, o.renderer, ter.grupo, 0, -150, 2400, 768, o.mar); tempo("mapas");
    ENT.assarLuz(ter, mP, U); tempo("luz");
    const mar = ENT.mar(T, o.renderer, U, o); G.add(mar.malha);
    Object.assign(mar.un.mapaP, { value: mP.textura }); mar.un.areaP.value.copy(mP.area); mar.un.mapaL.value = mL.textura; mar.un.areaL.value.copy(mL.area);
    const ceu = ENT.ceu(T, U); G.add(ceu);
    // borrifo nos trechos expostos da ponta
    const r = ENT.sorte(3), bp = [];
    ter.base.forEach((b, i) => { if (b.c < 26 && b.z > -18 && r() < 0.075) { const [x, , z] = ter.sup(i, ter.fila(o.mar + 0.2, i)); bp.push([x + b.ux * 1.2, o.mar + 0.2, z + b.uz * 1.2, b.ux, b.uz, r()]); } });
    G.add(ENT.borrifo(T, U, bp));
    const ctx = { T, U, A, o, G, ter, mapa: mP, mar, lampada: (() => { let n = 0; return (x, y, z, alcance, cor, k = 1) => { if (n >= ENT.LAMPS) return -1; U.lamp.value[n].set(x, y, z, alcance); U.lampCor.value[n].set(...cor).multiplyScalar(k); return n++; }; })(), quadros: [] };
    for (const f of ["obras", "vegetacao", "iate"]) if (ENT[f] && !(o.sem || []).includes(f)) { const g = await ENT[f](ctx); if (g) G.add(g); tempo(f); }
    G.update = (t, camera) => { U.tempo.value = t; mar.calcular(t); for (const f of ctx.quadros) f(t, camera); };
    Object.defineProperty(G, "noite", { get: () => U.noite.value, set: (v) => (U.noite.value = v) });
    Object.assign(G, { uniformes: U, ctx, marca, opcoes: o, solDirecao: U.solDir.value, luaDirecao: U.luaDir.value, alturaChao: ter.H });
    return G;
  };
})();
;
