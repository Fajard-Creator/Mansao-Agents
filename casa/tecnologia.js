/* Tecnologia da Mansão. Script global: window.Tecnologia.
   Cada peça: Tecnologia.nome(THREE, opcoes) -> { group, update(t, estado, dados), espaco, luzes }
   estado: "calmo" | "trabalhando" | "avaliando" | "alerta". t em segundos. Medidas em metros, Y para cima.
   Cores em linear e em HDR; brilho e tom são feitos pela casa. Funciona no three r160 em diante.
   Código próprio, livre para uso no projeto. Contornos de terra: Natural Earth (domínio público). */
(function (raiz) {
  "use strict";
  const PI = Math.PI,
    TAU = PI * 2,
    ESTADOS = ["calmo", "trabalhando", "avaliando", "alerta"],
    FONTE = '"Inter","Segoe UI",system-ui,sans-serif',
    MONO = '"JetBrains Mono","Cascadia Mono",Consolas,"DejaVu Sans Mono",monospace';
  // Paleta linear. No vermelho, B fica acima de G: sem isso o tone mapping puxa para laranja.
  const COR = {
    led: [1, 0.016, 0.026],
    brasa: [0.34, 0.004, 0.012],
    rosa: [1, 0.3, 0.29],
    quente: [1, 0.72, 0.46], // branco quente 3000 K
    frio: [0.62, 0.78, 1],
    azul: [0.058, 0.491, 1], // #44baff, só do JARVIS
    ouro: [0.887, 0.474, 0.0015], // #f2b705, só do C3PO
  };
  const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    mis = (a, b, k) => a + (b - a) * k,
    suave = (x) => ((x = lim(x)), x * x * (3 - 2 * x)),
    acaso = (n) => {
      const s = Math.sin(n * 91.345 + 47.853) * 43758.5453;
      return s - Math.floor(s);
    };

  // Núcleo: o que todas as peças compartilham. É por aqui que o Ultron "sente" e comanda a casa.
  let unico;
  function nucleo(T) {
    if (unico) return unico;
    const v = (value) => ({ value });
    const u = {
      uT: v(0),
      uGanho: v(1),
      uRes: v(new T.Vector2(1920, 1080)),
      uPulso: v(Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, -999))),
      uGente: v(Array.from({ length: 12 }, () => new T.Vector4(0, -999, 0, 0))),
      uSala: v(Array.from({ length: 32 }, () => new T.Vector4(1, 0, 0, 0))),
      uVel: v(16),
    };
    const alvo = Array.from({ length: 32 }, () => [1, 0]);
    let giro = 0,
      antes = 0;
    unico = {
      u,
      origem: new T.Vector3(),
      // Onda de luz que sai do Ultron. forca 0..1; a sala de destino fica acesa por alguns segundos.
      ordem(t, { sala = 0, forca = 1, de } = {}) {
        const o = de || unico.origem;
        u.uPulso.value[giro++ % 4].set(o.x, o.y, o.z, t);
        unico.destinos.push({ sala, em: t, forca });
        if (unico.destinos.length > 8) unico.destinos.shift();
      },
      destinos: [],
      // nivel: 0 apagada, 0.35 vazia, 1 em uso. alerta 0..1.
      sala(i, nivel, alerta = 0) {
        alvo[i] = [nivel, alerta];
      },
      // pessoas: lista de Vector3 (ou {x,y,z}); os LEDs, portas e olhos reagem a elas.
      gente(lista) {
        u.uGente.value.forEach((p, i) => {
          const q = lista[i];
          q ? p.set(q.x, q.y, q.z, 1) : p.set(0, -999, 0, 0);
        });
      },
      tela(w, h) {
        u.uRes.value.set(w, h);
      },
      // Uma vez por quadro, antes das peças.
      update(t) {
        const dt = lim(t - antes, 0, 0.1);
        antes = t;
        u.uT.value = t;
        for (let i = 0; i < 32; i++) {
          const s = u.uSala.value[i],
            k = 1 - Math.exp(-dt * 2.2);
          s.x += (alvo[i][0] - s.x) * k;
          s.y += (alvo[i][1] - s.y) * k;
          s.z = 0;
        }
        for (const d of unico.destinos) {
          const q = t - d.em - 0.6;
          if (d.sala && q > 0 && q < 5) u.uSala.value[d.sala].z += d.forca * suave(q * 2.5) * suave((5 - q) / 3);
        }
      },
    };
    return unico;
  }

  // Estado suavizado de uma peça: quatro pesos que somam 1.
  function humor(T) {
    const e = new T.Vector4(1, 0, 0, 0);
    let antes = null;
    return {
      e,
      passo(t, estado) {
        const dt = antes === null ? 9 : lim(t - antes, 0, 0.2),
          k = 1 - Math.exp(-dt * 3.2),
          i = Math.max(0, ESTADOS.indexOf(estado || "calmo"));
        antes = t;
        ["x", "y", "z", "w"].forEach((c, n) => (e[c] += ((n === i ? 1 : 0) - e[c]) * k));
        return dt > 1 ? 0 : dt;
      },
    };
  }

  const GLSL = /* glsl */ `
    uniform float uT,uGanho;uniform vec2 uRes;uniform vec4 uE;
    const vec3 LED=vec3(1.,.016,.026),BRASA=vec3(.34,.004,.012),ROSA=vec3(1.,.3,.29),QUENTE=vec3(1.,.72,.46);
    float ruido(vec2 p){return fract(sin(dot(p,vec2(41.7,289.1)))*41343.71);}
    // Respiração de cada estado: calmo dorme, trabalhando flui, avaliando vigia, alerta pulsa a 1 Hz.
    float nivel(float f){return uE.x*(.5+.07*sin(uT*1.1+f))+uE.y*(.92+.06*sin(uT*2.1+f))+uE.z*.8+uE.w*(1.05+.4*sin(uT*6.283));}`;

  // Materiais sólidos, os mesmos em todas as peças para a casa poder juntar tudo.
  let mats;
  function materiais(T, troca = {}) {
    mats ||= {
      grafite: new T.MeshStandardMaterial({ color: 0x23262b, roughness: 0.36, metalness: 0.85 }),
      preto: new T.MeshStandardMaterial({ color: 0x060708, roughness: 0.16, metalness: 0.25 }),
      // Vidro antirreflexo: o texto tem de vencer a luz da sala.
      tela: new T.MeshPhysicalMaterial({ color: 0x030304, roughness: 0.5, metalness: 0, specularIntensity: 0.18, envMapIntensity: 0.4 }),
      fosco: new T.MeshStandardMaterial({ color: 0x111215, roughness: 0.78, metalness: 0.1 }),
      claro: new T.MeshStandardMaterial({ color: 0xcfccc6, roughness: 0.5, metalness: 0.05 }),
      aco: new T.MeshStandardMaterial({ color: 0xaab0b8, roughness: 0.24, metalness: 1 }),
      couro: new T.MeshStandardMaterial({ color: 0x1a0a0c, roughness: 0.62, metalness: 0 }),
      vidro: new T.MeshStandardMaterial({ color: 0x20282b, roughness: 0.03, metalness: 0.1, envMapIntensity: 2.2, transparent: true, opacity: 0.13, depthWrite: false, side: T.DoubleSide }),
    };
    return { ...mats, ...troca };
  }

  // Junta peças soltas em uma malha por material. "luz" recebe cor HDR por vértice.
  class Montador {
    constructor(T) {
      this.T = T;
      this.p = new Map();
      this.m = new T.Matrix4();
      this.pilha = [new T.Matrix4()];
    }
    em(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
      const T = this.T;
      const m = new T.Matrix4().compose(
        new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")),
        typeof s === "number" ? new T.Vector3(s, s, s) : new T.Vector3(...s),
      );
      this.pilha.push(this.pilha.at(-1).clone().multiply(m));
      return this;
    }
    sai() {
      this.pilha.pop();
      return this;
    }
    add(nome, g, x, y, z, ry, rx, rz, s) {
      this.em(x, y, z, ry, rx, rz, s);
      (this.p.get(nome) || this.p.set(nome, []).get(nome)).push({ g, m: this.pilha.at(-1).clone() });
      return this.sai();
    }
    // tipo: 0 fixa, 1 segue o estado, 2 só no alerta/avaliação, 3 pisca de atividade.
    luz(g, cor, forca, x, y, z, ry, rx, rz, tipo = 1, fase = 0, s) {
      this.em(x, y, z, ry, rx, rz, s);
      (this.p.get("luz") || this.p.set("luz", []).get("luz")).push({ g, m: this.pilha.at(-1).clone(), cor: (COR[cor] || cor).map((c) => c * forca), par: [tipo, fase] });
      return this.sai();
    }
    fechar(grupo, M, matLuz) {
      const feitas = {};
      for (const [nome, lista] of this.p) {
        const mesh = new this.T.Mesh(juntar(this.T, lista, nome === "luz"), nome === "luz" ? matLuz : M[nome]);
        mesh.name = nome;
        if (nome === "vidro") mesh.renderOrder = 3;
        if (nome !== "luz" && nome !== "vidro") mesh.castShadow = mesh.receiveShadow = true;
        grupo.add((feitas[nome] = mesh));
      }
      return feitas;
    }
  }
  function juntar(T, lista, luz) {
    let nv = 0,
      ni = 0;
    for (const { g } of lista) {
      nv += g.attributes.position.count;
      ni += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3),
      nor = new Float32Array(nv * 3),
      uv = new Float32Array(nv * 2),
      cor = luz && new Float32Array(nv * 3),
      par = luz && new Float32Array(nv * 2),
      idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni),
      p = new T.Vector3(),
      n3 = new T.Matrix3();
    let b = 0,
      k = 0;
    for (const { g, m, cor: c, par: r } of lista) {
      const a = g.attributes,
        N = a.position.count,
        vira = m.determinant() < 0;
      n3.getNormalMatrix(m);
      for (let i = 0; i < N; i++) {
        p.fromBufferAttribute(a.position, i).applyMatrix4(m).toArray(pos, (b + i) * 3);
        if (a.normal) p.fromBufferAttribute(a.normal, i).applyMatrix3(n3).normalize().toArray(nor, (b + i) * 3);
        if (a.uv) (uv[(b + i) * 2] = a.uv.getX(i)), (uv[(b + i) * 2 + 1] = a.uv.getY(i));
        if (luz) cor.set(c, (b + i) * 3), par.set(r, (b + i) * 2);
      }
      const total = g.index ? g.index.count : N;
      for (let i = 0; i < total; i++) {
        const j = vira ? i - (i % 3) + [0, 2, 1][i % 3] : i;
        idx[k++] = b + (g.index ? g.index.getX(j) : j);
      }
      b += N;
    }
    const s = new T.BufferGeometry();
    s.setAttribute("position", new T.BufferAttribute(pos, 3));
    s.setAttribute("normal", new T.BufferAttribute(nor, 3));
    s.setAttribute("uv", new T.BufferAttribute(uv, 2));
    if (luz) s.setAttribute("aCor", new T.BufferAttribute(cor, 3)), s.setAttribute("aPar", new T.BufferAttribute(par, 2));
    s.setIndex(new T.BufferAttribute(idx, 1));
    return s;
  }
  // Superfícies que emitem luz (difusores, aros, lentes).
  function matLuz(T, N, e) {
    return new T.ShaderMaterial({
      uniforms: { ...N.u, uE: { value: e } },
      vertexShader: `attribute vec3 aCor;attribute vec2 aPar;varying vec3 vC;varying vec2 vP;varying float vF;
        void main(){vC=aCor;vP=aPar;vec4 p=modelViewMatrix*vec4(position,1.);vF=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 vC;varying vec2 vP;varying float vF;${GLSL}
        void main(){float n=nivel(vP.y);float k=vP.x<.5?1.:vP.x<1.5?n:vP.x<2.5?.06+(uE.z+uE.w)*1.1:(.35+.65*step(.45,fract(sin(floor(uT*(3.+4.*fract(vP.y*.37)))+vP.y*17.)*437.)))*n;
        gl_FragColor=vec4(vC*k*uGanho*(.72+.28*vF),1.);}`,
    });
  }

  // Caixa com cantos arredondados, 108 triângulos (s=1) ou 300 (s=2).
  function bloco(T, w, h, d, r = 0.01, s = 1) {
    r = Math.min(r, w / 2, h / 2, d / 2);
    const n = s * 2 + 1,
      g = new T.BoxGeometry(1, 1, 1, n, n, n),
      P = g.attributes.position,
      N = g.attributes.normal,
      q = new T.Vector3(),
      c = new T.Vector3(),
      H = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
    for (let i = 0; i < P.count; i++) {
      q.fromBufferAttribute(P, i);
      const a = (x) => {
        const j = Math.round((x + 0.5) * n);
        return j <= s ? [-1, (j / s - 1) * 1] : [1, ((j - s - 1) / s) * 1];
      };
      const [sx, dx] = a(q.x),
        [sy, dy] = a(q.y),
        [sz, dz] = a(q.z);
      c.set(sx * H.x, sy * H.y, sz * H.z);
      q.set(Math.tan((dx * PI) / 4), Math.tan((dy * PI) / 4), Math.tan((dz * PI) / 4)).normalize();
      N.setXYZ(i, q.x, q.y, q.z);
      P.setXYZ(i, c.x + q.x * r, c.y + q.y * r, c.z + q.z * r);
    }
    return g;
  }
  // Prisma a partir de um perfil [x,y], centrado na espessura.
  function prisma(T, pontos, esp, chanfro = 0.012) {
    const f = new T.Shape(pontos.map(([x, y]) => new T.Vector2(x, y)));
    const g = new T.ExtrudeGeometry(f, { depth: esp - 2 * chanfro, bevelEnabled: chanfro > 0, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: 1, curveSegments: 12 });
    g.translate(0, 0, -esp / 2 + chanfro);
    return g;
  }
  const torno = (T, perfil, seg = 64) => new T.LatheGeometry(perfil.map(([x, y]) => new T.Vector2(x, y)), seg);
  const aro = (T, r, e, seg = 72, lados = 6) => new T.TorusGeometry(r, e, lados, seg).rotateX(PI / 2);
  // Coroa plana virada para cima.
  const coroa = (T, a, b, seg = 72) => new T.RingGeometry(a, b, seg).rotateX(-PI / 2);

  // Linhas de luz: um único desenho para todas as linhas de um conjunto.
  // Cada segmento leva perfil de alumínio preto, difusor e banho de luz na superfície.
  // Longe, a linha nunca fica menor que 1,2 pixel (e perde brilho na proporção), então não serrilha.
  function linhasDeLuz(T, N, e, segs, { perfil = 1, ordem = 2 } = {}) {
    const g = new T.InstancedBufferGeometry(),
      base = [],
      idx = [];
    for (const z of perfil ? [2, 0, 1] : [0, 1]) {
      const b = base.length / 3;
      base.push(0, -1, z, 1, -1, z, 1, 1, z, 0, 1, z);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    g.setIndex(idx);
    g.setAttribute("position", new T.Float32BufferAttribute(base, 3));
    const n = segs.length,
      A = new Float32Array(n * 3),
      B = new Float32Array(n * 3),
      C = new Float32Array(n * 3),
      L = new Float32Array(n * 4),
      M = new Float32Array(n * 4),
      K = new Float32Array(n * 2);
    segs.forEach((s, i) => {
      A.set(s.a, i * 3);
      B.set(s.b, i * 3);
      C.set(s.n || [0, 0, 0], i * 3);
      L.set([s.w, s.r, s.f, s.s], i * 4);
      M.set([s.ca, s.cb, s.sala || 0, s.n ? 0 : 1], i * 4);
      K.set([s.cor || 0, s.dir || 0], i * 2);
    });
    const at = (nome, arr, t) => g.setAttribute(nome, new T.InstancedBufferAttribute(arr, t));
    at("aA", A, 3), at("aB", B, 3), at("aN", C, 3), at("aL", L, 4), at("aM", M, 4), at("aK", K, 2);
    g.instanceCount = n;
    const mat = new T.ShaderMaterial({
      uniforms: { ...N.u, uE: { value: e }, uBrilho: { value: 1 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 aA,aB,aN;attribute vec4 aL,aM;attribute vec2 aK;uniform vec2 uRes;
        varying vec3 vQ;varying vec4 vL,vM;varying vec3 vW;varying float vZ,vK,vC;
        void main(){
          vec3 A=(modelMatrix*vec4(aA,1.)).xyz,B=(modelMatrix*vec4(aB,1.)).xyz,D=B-A;float L=max(length(D),1e-5);D/=L;
          vec3 P=mix(A,B,position.x),V=cameraPosition-P;float dist=length(V);V/=dist;
          vec3 N=aM.w<.5?normalize(mat3(modelMatrix)*aN):V;
          vec3 S=normalize(cross(N,D)+1e-6);
          float w=(projectionMatrix*viewMatrix*vec4(P,1.)).w,px=2.*w/(projectionMatrix[1][1]*uRes.y);
          float meia=aL.x*.5,de=max(.12,length(cross(S,V)));
          float h=max(meia,.6*px/de);vK=max(meia/h,.3);
          float R=aL.y,z=position.z,ext=0.,lado=h;
          if(z>1.5){lado=meia+.008;if(aM.w>.5)lado=0.;}
          else if(z>.5){lado=R;ext=R*(position.x<.5?aM.x:aM.y);}
          P+=S*position.y*lado+D*(position.x*2.-1.)*ext+N*(z>1.5?.0008:z>.5?.0012:.0022)+V*dist*.0009;
          vQ=vec3(position.x*L+(position.x*2.-1.)*ext,position.y*lado,L);vL=aL;vM=aM;vW=P;vZ=z;vC=aK.x;
          vL.w+=0.;if(aK.y>.5)vL.w=-vL.w;
          gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
          if(z>.5&&z<1.5&&R<=0.)gl_Position=vec4(2.,2.,2.,1.);
        }`,
      fragmentShader: `varying vec3 vQ;varying vec4 vL,vM;varying vec3 vW;varying float vZ,vK,vC;
        uniform vec4 uPulso[4];uniform vec4 uGente[12];uniform vec4 uSala[32];uniform float uVel,uBrilho;${GLSL}
        void main(){
          if(vZ>1.5){gl_FragColor=vec4(vec3(.004),1.);return;}
          float s=vL.w<0.?-vL.w-vQ.x:vL.w+vQ.x;
          float onda=0.;
          for(int i=0;i<4;i++){float x=(uT-uPulso[i].w)*uVel-s;if(x>-1.5&&x<14.)onda+=x>0.?exp(-x*.42):exp(-x*x*4.);}
          float perto=0.;
          for(int i=0;i<12;i++){vec3 d=vW-uGente[i].xyz;perto=max(perto,exp(-dot(d,d)*.42)*uGente[i].w);}
          vec4 sala=uSala[int(vM.z+.5)];
          float flui=.5+.5*sin(s*.55-uT*2.4);
          float n=nivel(s*.13)*mix(1.,sala.x,step(.5,vM.z))+uE.y*.2*flui*flui+sala.z*.9+sala.y*(.6+.5*sin(uT*6.283));
          n+=perto*.55+onda*1.9;
          // Na avaliação, um olhar branco percorre a linha.
          float vig=uE.z*exp(-pow(mod(s-uT*5.,18.)-9.,2.)*2.2);
          vec3 c=vC>.5?QUENTE*mix(.9,n,.12):LED*n+ROSA*(max(0.,n-1.15)*.34+vig*.9);
          c*=vL.z*uGanho*uBrilho;
          if(vZ<.5){float q=abs(vQ.y)/max(vL.x*.5,1e-4);gl_FragColor=vec4(c*2.6*vK,1.);return;}
          float fora=max(0.,max(-vQ.x,vQ.x-vQ.z)),d=length(vec2(fora,vQ.y))/max(vL.y,1e-4);
          float b=max(0.,1.-d);b=b*b*b;
          gl_FragColor=vec4(c*b*.2,0.);
        }`,
    });
    const mesh = new T.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = ordem;
    mesh.name = "linhas-de-luz";
    return mesh;
  }
  // Quebra uma polilinha em segmentos com comprimento acumulado.
  function segmentos(pontos, o = {}) {
    const { largura = 0.01, banho = 0.2, forca = 1, normal, fechado, inicio = 0, sala = 0, cor = 0, inverter } = o,
      p = fechado ? [...pontos, pontos[0]] : pontos,
      out = [];
    let s = inicio;
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i],
        b = p[i + 1],
        l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (l < 1e-4) continue;
      const n = typeof normal === "function" ? normal(a, b, i) : normal;
      out.push({ a, b, n, w: largura, r: banho, f: forca, s, ca: !fechado && i === 0 ? 1 : 0, cb: !fechado && i === p.length - 2 ? 1 : 0, sala, cor: cor === "quente" ? 1 : 0, dir: inverter });
      s += l;
    }
    return out;
  }
  const arco = (r, a0, a1, n, y = 0, cx = 0, cz = 0) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [cx + r * Math.sin(a), y, cz + r * Math.cos(a)];
    });

  // Holograma: premultiplicado. rgb soma luz; alfa escurece o fundo, para ser visto também sobre parede branca.
  function holo(T, N, e, vertexShader, fragmentShader, uniforms = {}, extra = {}) {
    return new T.ShaderMaterial({
      uniforms: { ...N.u, uE: { value: e }, ...uniforms },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      ...extra,
    });
  }
  function quadro(T, w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const mapa = new T.CanvasTexture(c);
    mapa.colorSpace = T.SRGBColorSpace;
    mapa.anisotropy = 8;
    return { c, ctx: c.getContext("2d"), mapa, w, h };
  }
  // Texto que cabe: reduz o corpo e, no limite, corta com reticências.
  function escreve(c, texto, x, y, larg, corpo, peso = 500, familia = FONTE, min = 0.72) {
    texto = String(texto ?? "");
    c.font = `${peso} ${corpo}px ${familia}`;
    let w = c.measureText(texto).width;
    if (w > larg) {
      const k = Math.max(min, larg / w);
      c.font = `${peso} ${corpo * k}px ${familia}`;
      while (texto.length > 1 && c.measureText(texto + "…").width > larg && c.measureText(texto).width > larg) texto = texto.slice(0, -1).trimEnd();
      if (c.measureText(texto).width > larg * 0.93 && w * k > larg) texto = texto.slice(0, -1) + "…";
    }
    c.fillText(texto, x, y);
    return c.measureText(texto).width;
  }
  function paragrafo(c, texto, x, y, larg, passo, max) {
    const linhas = [];
    let l = "";
    for (const p of String(texto).split(/\s+/)) {
      const n = l ? l + " " + p : p;
      if (l && c.measureText(n).width > larg) linhas.push(l), (l = p);
      else l = n;
    }
    linhas.push(l);
    linhas.slice(0, max).forEach((q, i) => c.fillText(i === max - 1 && linhas.length > max ? q + "…" : q, x, y + i * passo));
    return y + Math.min(max, linhas.length) * passo;
  }
  // Espaçamento de letras em título curto.
  function titulo(c, texto, x, y, corpo, espaco = 0.14, peso = 600) {
    c.font = `${peso} ${corpo}px ${FONTE}`;
    for (const l of texto) c.fillText(l, x, y), (x += c.measureText(l).width + corpo * espaco);
    return x;
  }
  const ha = (desde, agora = Date.now()) => {
    if (!desde) return "";
    const m = Math.max(0, Math.round((agora - new Date(desde).getTime()) / 60000));
    return m < 1 ? "agora" : m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : "") : Math.floor(m / 1440) + " d";
  };

  raiz.Tecnologia = { ESTADOS, COR, nucleo, materiais };
  const X = { T: null, PI, TAU, FONTE, MONO, COR, lim, mis, suave, acaso, nucleo, humor, GLSL, materiais, Montador, juntar, matLuz, bloco, prisma, torno, aro, coroa, linhasDeLuz, segmentos, arco, holo, quadro, escreve, paragrafo, titulo, ha };
  raiz.Tecnologia._ = X;
})(window);
/* Planeta do átrio. raio em metros; altura = centro do planeta acima da base do feixe. */
(function (raiz) {
  "use strict";
  const { PI, TAU, FONTE, lim, mis, suave, acaso, nucleo, humor, GLSL, materiais, Montador, matLuz, torno, coroa, linhasDeLuz, segmentos, arco, holo, quadro, titulo, escreve } = raiz.Tecnologia._;
  const LADO = 2048;

  function direcao(lat, lon) {
    const a = (lat * PI) / 180,
      o = (lon * PI) / 180;
    return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)];
  }
  // Máscara de terra + distância até a costa (0 na praia, 1 no interior).
  function mascara(terra) {
    const w = LADO,
      h = LADO / 2,
      c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff";
    g.beginPath();
    for (const anel of terra) {
      anel.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](((x + 180) / 360) * w, ((90 - y) / 180) * h));
      g.closePath();
    }
    g.fill();
    const d = g.getImageData(0, 0, w, h).data,
      W = w / 4,
      H = h / 4,
      dist = new Float32Array(W * H).fill(99);
    const eh = (u, v) => d[(Math.min(h - 1, (v * h) | 0) * w + Math.min(w - 1, (u * w) | 0)) * 4 + 3] > 120;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!eh((x + 0.5) / W, (y + 0.5) / H)) dist[y * W + x] = 0;
    // Duas passadas bastam para uma distância suave.
    for (const s of [1, -1])
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const y = s > 0 ? j : H - 1 - j,
            x = s > 0 ? i : W - 1 - i,
            k = y * W + x,
            v = (a, b, q) => (b < 0 || b >= H ? 99 : dist[b * W + ((a + W) % W)] + q);
          dist[k] = Math.min(dist[k], v(x - s, y, 1), v(x, y - s, 1), v(x - s, y - s, 1.41), v(x + s, y - s, 1.41));
        }
    return { eh, costa: (u, v) => lim(dist[Math.min(H - 1, (v * H) | 0) * W + Math.min(W - 1, (u * W) | 0)] / 13) };
  }

  // Rosto do Ultron, visto de frente. Desenho próprio: elmo com crista, olhos cortados e mandíbula em lâminas.
  function rosto() {
    const n = 384,
      c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.scale(n / 200, n / 200);
    g.translate(100, 100);
    const f = (cor, ...ps) => {
      g.fillStyle = cor;
      for (const s of [1, -1]) {
        g.beginPath();
        ps.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x * s, y));
        g.closePath();
        g.fill();
      }
    };
    // R = brilho, G = relevo, B = parte acesa (olhos e boca).
    f("rgb(150,95,0)", [0, -89], [23, -87], [47, -72], [61, -45], [65, -10], [61, 25], [51, 54], [32, 79], [13, 91], [0, 92]);
    f("rgb(58,90,0)", [0, -86], [22, -84], [44, -70], [58, -44], [62, -10], [58, 24], [48, 52], [30, 76], [12, 88], [0, 89]);
    f("rgb(96,60,0)", [54, -40], [66, -62], [74, -92], [72, -40], [64, 2], [60, 6]); // haste lateral
    f("rgb(150,150,0)", [0, -90], [9, -88], [12, -56], [8, -26], [0, -20]); // crista
    f("rgb(128,185,0)", [10, -30], [30, -42], [54, -40], [56, -30], [34, -24], [12, -10], [5, -14]); // sobrancelha
    f("rgb(105,150,0)", [0, -20], [7, -14], [9, 14], [6, 22], [0, 24]); // nariz
    f("rgb(112,140,0)", [22, 0], [56, -14], [55, 14], [44, 30], [26, 20]); // malar
    f("rgb(0,20,0)", [9, -8], [30, -21], [54, -29], [52, -13], [30, -3], [14, 1]);
    f("rgb(255,60,255)", [13, -7], [32, -17], [52, -25], [49, -14], [31, -7], [17, -3]); // olho
    f("rgb(0,10,0)", [0, 30], [16, 34], [38, 27], [44, 36], [34, 56], [18, 70], [0, 74]); // vão da boca
    for (const x of [0, 9, 18, 27, 36]) f("rgb(120,70,70)", [x + 1.4, 35 + x * 0.05], [x + 6.6, 35 - x * 0.03], [x * 0.86 + 5.4, 66 - x * 0.72], [x * 0.86 + 1.6, 69 - x * 0.72]);
    f("rgb(120,130,0)", [0, 78], [15, 75], [33, 60], [28, 76], [12, 88], [0, 89]); // queixo
    const d = g.getImageData(0, 0, n, n).data;
    return (u, v) => {
      const k = ((((v * 0.5 + 0.5) * n) | 0) * n + (((u * 0.5 + 0.5) * n) | 0)) * 4;
      return [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255];
    };
  }

  const PONTO = /* glsl */ `
    attribute vec3 aDir;attribute vec4 aX;varying vec2 vP;varying vec3 vC;
    uniform float uR,uTam,uRosto,uGiro;uniform vec4 uPulso[4];
    mat3 base(vec3 d){vec3 e=normalize(cross(abs(d.y)<.99?vec3(0.,1.,0.):vec3(1.,0.,0.),d));return mat3(e,cross(d,e),d);}
    float piso(vec4 c,float t){float px=-c.z*2./(projectionMatrix[1][1]*uRes.y);return max(t,.8*px);}
    // Onda que nasce na base e sobe pelo planeta quando o Ultron dá uma ordem.
    float onda(float y){float o=0.;for(int i=0;i<4;i++){float q=(uT-uPulso[i].w)*1.3-1.;float x=q-y;if(q<3.)o+=x>0.?exp(-x*5.):exp(-x*x*220.);}return o;}`;

  raiz.Tecnologia.planeta = function (THREE, o = {}) {
    const T = THREE,
      R = o.raio ?? 4.2,
      POS = { comando: 11.7, audiencia: 17, farol: 26, ...(o.alturas || (o.altura ? { comando: o.altura, audiencia: o.altura, farol: o.altura } : {})) },
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      total = o.pontos ?? 62000,
      group = new T.Group(),
      centro = new T.Group(),
      globo = new T.Group(),
      olhar = new T.Group();
    group.name = "planeta";
    centro.position.y = POS.comando;
    group.add(centro);
    const eixo = new T.Group(); // eixo da Terra: 23,4 graus
    eixo.rotation.z = -0.408;
    eixo.add(globo);
    centro.add(eixo, olhar);
    const terra = o.terra || raiz.ultronAssets?.land;
    if (!terra) throw new Error("planeta: faltam os contornos de terra (opcoes.terra ou ultronAssets.land)");
    const u = { uR: { value: R }, uTam: { value: 0 }, uRosto: { value: 0 }, uCorpo: { value: o.corpo ?? 0.88 }, uFarol: { value: 0 } };

    // Superfície: corpo escuro translúcido, malha de coordenadas, limbo e varredura.
    const esfera = new T.SphereGeometry(R * 0.992, 112, 56);
    const corpo = new T.Mesh(
      esfera,
      holo(
        T, N, hm.e,
        `varying vec3 vN,vV,vD;void main(){vD=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}`,
        `varying vec3 vN,vV,vD;uniform float uR,uRosto,uCorpo;${GLSL}
        float traco(float x,float esp){float f=abs(fract(x-.5)-.5),w=fwidth(x);return (1.-smoothstep(esp*w,(esp+1.)*w,f))*(1.-smoothstep(.12,.45,w));}
        void main(){
          vec3 d=normalize(vD);float f=1.-max(0.,dot(normalize(vN),normalize(vV)));
          float lat=asin(clamp(d.y,-1.,1.))*57.2958,lon=atan(d.x,d.z)*57.2958;
          float polo=smoothstep(82.,74.,abs(lat));
          float g=max(traco(lat/15.,.35),traco(lon/15.,.35)*polo)*.12+max(traco(lat/3.,.0),traco(lon/3.,.0)*polo)*.014;
          float eq=traco(lat/180.,.9)*.4;
          float n=nivel(0.);
          float var=mod(uT*.16,1.)*2.6-1.3,x=d.y-var;
          float faixa=(x<0.?exp(x*9.):exp(-x*140.))*(.05+.5*uE.z);
          float limbo=pow(f,3.2)*.85+smoothstep(.93,.985,f)*.9;
          vec3 c=LED*((g+eq)*n*(1.-.7*uRosto)+limbo*(.45+.75*n))+BRASA*(.05+.16*pow(f,1.6))*(.4+n)+mix(LED,ROSA,.4)*faixa*.5;
          c+=LED*(.012+.02*n)*(.5+.5*sin(gl_FragCoord.y*1.2));
          gl_FragColor=vec4(c*uGanho*1.5,uCorpo*(.9+.1*f));}`,
        u,
      ),
    );
    corpo.renderOrder = 5;
    globo.add(corpo);

    // Continentes: espiral de Fibonacci filtrada pela terra. Espaçamento igual em toda a esfera, sem costura nos polos.
    const mk = mascara(terra),
      dir = [],
      ext = [];
    for (let i = 0; i < total; i++) {
      const y = 1 - (2 * (i + 0.5)) / total,
        a = i * PI * (3 - Math.sqrt(5)),
        r = Math.sqrt(1 - y * y),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const uu = Math.atan2(x, z) / TAU + 0.5,
        vv = 0.5 - Math.asin(y) / PI;
      if (!mk.eh(uu, vv)) continue;
      dir.push(x, y, z);
      ext.push(acaso(i), mk.costa(uu, vv), 0, 0);
    }
    const passo = R * Math.sqrt((4 * PI) / total);
    u.uTam.value = passo * 0.36;
    const quad = (attrs, n) => {
      const g = new T.InstancedBufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      for (const [k, v, t] of attrs) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(v), t));
      g.instanceCount = n;
      return g;
    };
    const solta = (g, m, ordem, pai = globo) => {
      const q = new T.Mesh(g, m);
      q.frustumCulled = false;
      q.renderOrder = ordem;
      pai.add(q);
      return q;
    };
    const REDONDO = `varying vec2 vP;varying vec3 vC;void main(){float d=length(vP);float w=fwidth(d);float a=1.-smoothstep(1.-w*1.5-.12,1.,d);if(a<.01)discard;gl_FragColor=vec4(vC*a,0.);}`;
    solta(
      quad([["aDir", dir, 3], ["aX", ext, 4]], dir.length / 3),
      holo(
        T, N, hm.e,
        `${GLSL}${PONTO}
        void main(){
          vec3 d=aDir;float alto=smoothstep(.0,1.,aX.y);
          float n=nivel(aX.x*6.28),o=onda(d.y);
          float var=mod(uT*.16,1.)*2.6-1.3,x=d.y-var;float faixa=(x<0.?exp(x*7.):0.)*(.25+1.1*uE.z);
          float r=uR*(1.004+.011*alto+.02*o);
          vec4 c=modelViewMatrix*vec4(d*r,1.);
          float frente=dot(normalize(normalMatrix*d),normalize(-c.xyz));
          float lampejo=step(.988,fract(aX.x*7.+uT*.05*(1.+uE.y)))*.9;
          float t=uTam*(.74+.42*alto+.3*o),s=piso(c,t);
          float b=(.5+.8*alto)*(.35+.9*n)+lampejo+faixa+o*1.6;
          b*=frente>0.?mix(.5,1.,sqrt(frente)):.10;b*=min(1.,pow(t/s,1.6))*(1.-.86*uRosto);
          vC=mix(LED,ROSA,clamp(b*.24-.1+.55*o,0.,.85))*b*2.*uGanho;vP=position.xy;
          mat3 m=base(d);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(d*r+(m[0]*position.x+m[1]*position.y)*s,1.);
        }`,
        REDONDO, u,
      ),
      6,
    );

    // Contorno das costas em fita fina.
    const ca = [],
      cb = [];
    for (const anel of terra)
      for (let i = 0; i < anel.length; i++) {
        const a = anel[i],
          b = anel[(i + 1) % anel.length];
        if (Math.abs(a[1]) > 89 || Math.abs(b[1]) > 89 || (Math.abs(a[0]) > 179.8 && Math.abs(b[0]) > 179.8) || Math.abs(a[0] - b[0]) > 90) continue;
        ca.push(...direcao(a[1], a[0]));
        cb.push(...direcao(b[1], b[0]));
      }
    solta(
      quad([["aA", ca, 3], ["aB", cb, 3]], ca.length / 3),
      holo(
        T, N, hm.e,
        `attribute vec3 aA,aB;varying vec2 vP;varying float vB;uniform float uR,uRosto;${GLSL}
        void main(){vec3 d=mix(aA,aB,position.x*.5+.5);vec4 c=modelViewMatrix*vec4(d*uR*1.004,1.);
          vec3 e=normalize((modelViewMatrix*vec4(aB-aA,0.)).xyz+1e-6),V=normalize(-c.xyz),S=normalize(cross(e,V)+1e-6);
          float px=-c.z*2./(projectionMatrix[1][1]*uRes.y),m=uR*.0011,h=max(m,.55*px);
          float f=dot(normalize(normalMatrix*d),V);vB=(f>0.?mix(.55,1.,f):.12)*(.45+.75*nivel(d.x*3.))*max(.45,m/h)*(1.-.88*uRosto);
          c.xyz+=S*position.y*h;vP=position.xy;gl_Position=projectionMatrix*c;}`,
        `varying vec2 vP;varying float vB;uniform float uGanho;void main(){gl_FragColor=vec4(mix(vec3(1.,.018,.034),vec3(1.,.3,.29),.22)*vB*1.7*uGanho,0.);}`,
        u, { side: T.DoubleSide },
      ),
      7,
    );

    // O planeta se fecha no rosto do Ultron quando ele avalia ou alerta.
    let temRosto = o.rosto !== false;
    if (temRosto) {
      const le = rosto(),
        fd = [],
        fx = [],
        q = (passo / R) * 0.98,
        VA = 0.98,
        VB = 1.12;
      for (let v = -1; v <= 1; v += q / VB)
        for (let k = 0, uu = -1 + ((Math.round((v + 1) / (q / VB)) % 2) * q) / VA / 2; uu <= 1; uu += q / VA, k++) {
          const [b, h, e] = le(uu, v);
          if (b < 0.05) continue;
          const yaw = uu * VA * 0.93,
            alt = -v * VB * 0.93;
          fd.push(Math.sin(yaw) * Math.cos(alt), Math.sin(alt), Math.cos(yaw) * Math.cos(alt));
          fx.push(acaso(fd.length), b, h, e);
        }
      const f = solta(
        quad([["aDir", fd, 3], ["aX", fx, 4]], fd.length / 3),
        holo(
          T, N, hm.e,
          `${GLSL}${PONTO}
          void main(){
            float entra=clamp(uRosto*2.6-.9-aDir.y*.9+aX.x*.25-.25,0.,1.);entra*=entra*(3.-2.*entra);
            vec3 d=aDir;float r=uR*(1.012+.115*aX.z*entra);vec4 c=modelViewMatrix*vec4(d*r,1.);
            float olho=aX.w;float pisca=.86+.14*sin(uT*9.+aX.x*2.);
            float b=(aX.y*.62+.06)*(1.-olho)+olho*(2.4+1.6*uE.w)*pisca;
            float var=mod(uT*.42,1.)*2.6-1.3;b+=exp(-pow((d.y-var)*16.,2.))*.7;
            float t=uTam*(.6+.55*aX.y+.35*olho)*entra,s=t>1e-5?piso(c,t):0.;
            float frente=dot(normalize(normalMatrix*d),normalize(-c.xyz));
            b*=entra*(frente>0.?1.:.1)*min(1.,pow(t/max(s,1e-5),1.6));
            vC=mix(LED,ROSA,clamp(olho*.62+b*.08,0.,.8))*b*1.9*uGanho;vP=position.xy;mat3 m=base(d);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(d*r+(m[0]*position.x+m[1]*position.y)*s,1.);
          }`,
          REDONDO, u,
        ),
        8, olhar,
      );
      f.visible = false;
      temRosto = f;
    }

    // Halo: brilho do ar em volta, sempre de frente para a câmera.
    solta(
      quad([["aX", [0], 1]], 1),
      holo(
        T, N, hm.e,
        `varying vec2 vP;uniform float uR,uFarol;void main(){vP=position.xy*mix(1.5,3.2,uFarol);vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=vP*uR;gl_Position=projectionMatrix*c;}`,
        `varying vec2 vP;${GLSL}uniform float uFarol;void main(){float d=length(vP);float a=d<1.?0.:pow(max(0.,1.-(d-1.)/mix(.5,2.2,uFarol)),3.4);gl_FragColor=vec4(LED*a*(.1+.16*nivel(0.)+.2*uFarol)*uGanho,0.);}`,
        u,
      ),
      4, centro,
    );

    // Anéis: 1 escala graduada, 2 passos da tarefa, 3 órbita da equipe.
    const ag = [],
      ai = [],
      ap = [],
      SEG = 192,
      anel = (id, r, larg, inc, giro) => {
        const b = ag.length / 3,
          m = new T.Matrix4().makeRotationFromEuler(new T.Euler(inc, giro, 0, "YXZ")),
          q = new T.Vector3();
        for (let i = 0; i <= SEG; i++)
          for (const k of [0, 1]) {
            const a = (i / SEG) * TAU;
            q.set(Math.sin(a) * (r + (k - 0.5) * larg) * R, 0, Math.cos(a) * (r + (k - 0.5) * larg) * R).applyMatrix4(m);
            ag.push(q.x, q.y, q.z);
            ap.push(i / SEG, k, id);
          }
        for (let i = 0; i < SEG; i++) ai.push(b + 2 * i, b + 2 * i + 1, b + 2 * i + 2, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2);
      };
    anel(0, 1.13, 0.055, 0.3, 0.4);
    anel(1, 1.2, 0.05, -0.2, 1.9);
    anel(2, 1.33, 0.045, 0.13, 0);
    const gA = new T.BufferGeometry();
    gA.setAttribute("position", new T.Float32BufferAttribute(ag, 3));
    gA.setAttribute("aP", new T.Float32BufferAttribute(ap, 3));
    gA.setIndex(ai);
    const uA = { ...u, uPassos: { value: new T.Vector2(0, 0) }, uEquipe: { value: new T.Vector2(0, 0) } };
    solta(
      gA,
      holo(
        T, N, hm.e,
        `attribute vec3 aP;varying vec3 vP;varying float vZ;void main(){vP=aP;vec4 c=modelViewMatrix*vec4(position,1.);vZ=-c.z;gl_Position=projectionMatrix*c;}`,
        `varying vec3 vP;varying float vZ;uniform vec2 uPassos,uEquipe;uniform float uR;${GLSL}
        float risca(float x,float m){float w=max(fwidth(x),1e-5);return 1.-smoothstep(m,m+w,abs(x));}
        float marca(float a,float n,float m){float x=fract(a*n-.5)-.5,w=max(fwidth(a*n),1e-5);return w>.5?m*2.:1.-smoothstep(m,m+w,abs(x));}
        void main(){float a=vP.x,k=vP.y,n=nivel(vP.z*2.),b=0.,q=0.;
          if(vP.z<.5){a=fract(a+uT*.004);
            b=risca(k-.12,.03)*.9;b+=marca(a,360.,.10)*step(.2,k)*step(k,.42)*.42;b+=marca(a,36.,.02)*step(.2,k)*step(k,.8)*1.1;
            float s=fract(a-uT*.03);b+=risca(k-.12,.05)*smoothstep(.86,1.,s)*1.6;}
          else if(vP.z<1.5){a=fract(a-uT*.003);
            b=(risca(k-.06,.02)+risca(k-.94,.02))*.35;
            if(uPassos.x>.5){float i=floor(a*uPassos.x),x=fract(a*uPassos.x);float dentro=step(.012,x)*step(x,.988)*step(.26,k)*step(k,.74);
              float feito=step(i+.5,uPassos.y),vez=step(abs(i-uPassos.y),.4);b+=dentro*(feito*1.05+vez*(.35+.45*sin(uT*3.))+.09);}}
          else{b=risca(k-.5,.025)*.55;
            if(uEquipe.x>.5){float g=fract(a-uT*.006)*uEquipe.x,i=floor(g);vec2 p=vec2((fract(g)-.5)/uEquipe.x*6.2832*1.4,(k-.5)*.05);float d=length(p)/.017,ativo=step(i+.5,uEquipe.y);
              float w=fwidth(d);float disco=1.-smoothstep(1.-w,1.,d),borda=disco-(1.-smoothstep(.72-w,.72,d));
              b=mix(b,mix(borda*.8,disco*(1.5+.3*sin(uT*3.+i)),ativo),step(d,1.));q=disco*ativo*.5;}}
          gl_FragColor=vec4(mix(LED,ROSA,q)*b*(.4+.8*n)*1.5*uGanho,0.);}`,
        uA, { side: T.DoubleSide },
      ),
      9, centro,
    );

    // Faixa de texto em volta do planeta: só escreve o que recebeu.
    const fx = quadro(T, 4096, 72);
    fx.mapa.wrapS = T.RepeatWrapping;
    const gF = new T.CylinderGeometry(R * 1.27, R * 1.27, R * 0.062, 160, 1, true);
    const faixa = solta(
      gF,
      holo(
        T, N, hm.e,
        `varying vec2 vS;varying float vF;void main(){vS=uv;vec4 c=modelViewMatrix*vec4(position,1.);vF=dot(normalize(normalMatrix*normal),normalize(-c.xyz));gl_Position=projectionMatrix*c;}`,
        `varying vec2 vS;varying float vF;uniform sampler2D uMapa;${GLSL}
        void main(){float a=texture2D(uMapa,vec2(vS.x*2.-uT*.006,vS.y)).a;float v=vF>0.?smoothstep(.04,.45,vF):.05;
          float b=max(smoothstep(.94,.985,vS.y),smoothstep(.06,.015,vS.y))*.3;
          gl_FragColor=vec4(mix(LED,ROSA,.42)*(a*2.+b)*v*(.45+.7*nivel(0.))*uGanho,vF>0.?.38*v:0.);}`,
        { ...u, uMapa: { value: fx.mapa } }, { side: T.DoubleSide },
      ),
      10, centro,
    );
    faixa.rotation.set(-0.085, 0.6, 0.05, "YXZ");
    faixa.visible = false;

    // Rotas: uma por agente trabalhando, da base do Ultron até o projeto. Posição no mapa é simbólica.
    const MAX = 12,
      SA = 40,
      gR = new T.InstancedBufferGeometry(),
      rp = [],
      ri = [];
    for (let i = 0; i <= SA; i++) rp.push(i / SA, -1, 0, i / SA, 1, 0);
    for (let i = 0; i < SA; i++) ri.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
    gR.setAttribute("position", new T.Float32BufferAttribute(rp, 3));
    gR.setIndex(ri);
    const aDe = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3),
      aPara = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3),
      aF = new T.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
    gR.setAttribute("aDe", aDe).setAttribute("aPara", aPara).setAttribute("aF", aF);
    gR.instanceCount = 0;
    const ARCO = `vec3 rota(vec3 a,vec3 b,float t){float w=acos(clamp(dot(a,b),-.9999,.9999)),s=sin(w);vec3 d=(a*sin((1.-t)*w)+b*sin(t*w))/s;return d*uR*(1.006+4.*t*(1.-t)*(.05+.13*w));}`;
    const rotas = solta(
      gR,
      holo(
        T, N, hm.e,
        `attribute vec3 aDe,aPara;attribute vec2 aF;varying vec2 vP;varying float vF,vB;uniform float uR;${GLSL}${ARCO}
        void main(){float t=position.x;vec3 p=rota(aDe,aPara,t),q=rota(aDe,aPara,min(1.,t+.01)),o=rota(aDe,aPara,max(0.,t-.01));vec4 c=modelViewMatrix*vec4(p,1.);
          vec3 e=normalize((modelViewMatrix*vec4(q-o,0.)).xyz),V=normalize(-c.xyz),S=normalize(cross(e,V));
          float px=-c.z*2./(projectionMatrix[1][1]*uRes.y),m=uR*.0032,h=max(m,1.*px);float f=dot(normalize((modelViewMatrix*vec4(p,0.)).xyz),V);
          vB=smoothstep(-.25,.15,f)*.92+.08;vP=vec2(t,position.y);vF=aF.x;c.xyz+=S*position.y*h;gl_Position=projectionMatrix*c;}`,
        `varying vec2 vP;varying float vF,vB;${GLSL}void main(){float x=fract(uT*.22+vF)*1.5-vP.x;float cab=x>0.?exp(-x*7.):exp(-x*x*9000.);
          float b=(1.-vP.y*vP.y)*(.32+cab*2.6)*vB;gl_FragColor=vec4(mix(LED,ROSA,clamp(cab,0.,.9))*b*1.7*uGanho*(1.-uE.x*.4),0.);}`,
        u, { side: T.DoubleSide },
      ),
      11,
    );
    // Alvo no chão do mapa, em cada ponta.
    const gT = quad([["aDir", new Float32Array(MAX * 3), 3], ["aX", new Float32Array(MAX * 4), 4]], 0);
    const alvos = solta(
      gT,
      holo(
        T, N, hm.e,
        `${GLSL}${PONTO}varying float vB,vF;void main(){vec4 c=modelViewMatrix*vec4(aDir*uR*1.02,1.);float f=dot(normalize(normalMatrix*aDir),normalize(-c.xyz));vB=smoothstep(-.1,.2,f);vF=aX.x;vP=position.xy;mat3 m=base(aDir);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(aDir*uR*1.02+(m[0]*position.x+m[1]*position.y)*uR*.055,1.);}`,
        `varying vec2 vP;varying float vB,vF;${GLSL}float an(float d,float r,float m){float w=fwidth(d);return 1.-smoothstep(m,m+w*1.5,abs(d-r));}
        void main(){float d=length(vP),q=fract(uT*.6+vF);float b=(1.-smoothstep(.1,.16,d))*2.2+an(d,.32,.02)*1.1+an(d,.32+q*.66,.012)*(1.-q)*1.4;gl_FragColor=vec4(mix(LED,ROSA,.35)*b*vB*1.6*uGanho,0.);}`,
        u, { side: T.DoubleSide },
      ),
      12,
    );

    // Feixe: sai da lente da base e abraça o hemisfério de baixo.
    const rb = o.raioBase ?? 0.9,
      yLente = 0.5,
      tang = 0.52,
      rr = R * Math.cos(tang),
      uTopo = { value: 1 };
    if (o.feixe !== false) {
      const gC = new T.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0);
      solta(
        gC,
        holo(
          T, N, hm.e,
          `uniform float uTopo,uRr,uRb;varying vec2 vS;varying float vF,vH;void main(){vS=uv;vH=uTopo;float r=mix(uRb,uRr,position.y);vec4 c=modelViewMatrix*vec4(position.x*r,.5+position.y*uTopo,position.z*r,1.);vF=abs(dot(normalize(normalMatrix*normal),normalize(-c.xyz)));gl_Position=projectionMatrix*c;}`,
          `varying vec2 vS;varying float vF,vH;uniform float uFarol;uniform vec4 uPulso[4];${GLSL}
          float vr(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(ruido(vec2(i,1.)),ruido(vec2(i+1.,1.)),f);}
          void main(){float a=vS.x*6.2832,y=vS.y;
            float r=vr(mod(vS.x*140.+uT*.5,140.))*.6+vr(mod(vS.x*44.-uT*.35,44.))*.4;r=pow(r,2.6)*1.6;
            float cai=pow(1.-y,1.7)*.85+.1;float an=fract(y*vH*.36-uT*.22);float sobe=pow(an,18.)*.30*(1.-y);
            float o=0.;for(int i=0;i<4;i++){float x=(uT-uPulso[i].w)*1.4-y;if(x<4.)o+=x>0.?exp(-x*4.):exp(-x*x*300.);}
            float n=nivel(0.);float b=(.05+r*.34)*cai+sobe;
            // Abaixo de 4 m o feixe é só um véu: não pode tapar o Ultron para quem entra.
            float m=y*vH+.5,veu=.07+.93*smoothstep(3.2,6.2,m);
            gl_FragColor=vec4(LED*(b*(.3+.9*n)+o*.35)*veu*pow(vF,1.4)*.8*uGanho*(1.-.6*uFarol)*smoothstep(1.,.8,y),0.);}`,
          { ...u, uTopo, uRr: { value: rr }, uRb: { value: rb * 0.62 } }, { side: T.DoubleSide },
        ),
        3, group,
      );
    }
    // Farol: dois fachos que giram devagar à noite, vistos do mar.
    const gG = new T.CylinderGeometry(5.5, 0.9, 1, 32, 1, true).translate(0, 0.5, 0).rotateX(PI / 2),
      fachos = [0, PI].map((a) => {
        const m = solta(
          gG,
          holo(
            T, N, hm.e,
            `varying float vY,vF;void main(){vY=position.z;vec4 c=modelViewMatrix*vec4(position,1.);vF=abs(dot(normalize(normalMatrix*normal),normalize(-c.xyz)));gl_Position=projectionMatrix*c;}`,
            `varying float vY,vF;uniform float uFarol;${GLSL}void main(){gl_FragColor=vec4(LED*uFarol*pow(1.-vY,2.4)*pow(vF,1.6)*.16*uGanho,0.);}`,
            u, { side: T.DoubleSide },
          ),
          3, centro,
        );
        m.scale.z = 70;
        m.userData.a = a;
        return m;
      });
    // Projetor: tronco de cone de vidro preto, Ø 2,40 x 0,50, com lente e aros.
    const mt = new Montador(T);
    mt.add("preto", torno(T, [[1.2, 0], [1.2, 0.05], [1.17, 0.07], [0.98, 0.4], [0.94, 0.43]], 96));
    mt.add("grafite", torno(T, [[0.94, 0.43], [0.9, 0.5], [0.72, 0.5], [0.68, 0.46]], 96));
    mt.add("preto", torno(T, [[0.68, 0.46], [0.3, 0.4], [0.001, 0.39]], 64));
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU;
      mt.add("aco", new T.BoxGeometry(0.008, 0.01, 0.1), Math.sin(a) * 0.81, 0.502, Math.cos(a) * 0.81, a);
    }
    mt.luz(coroa(T, 0.66, 0.678, 96), "led", 2.4, 0, 0.47, 0);
    mt.luz(coroa(T, 0.36, 0.37, 72), "led", 1.6, 0, 0.425, 0);
    mt.luz(coroa(T, 0.001, 0.14, 40), "rosa", 2.2, 0, 0.405, 0);
    mt.luz(coroa(T, 1.21, 1.222, 96), "led", 2, 0, 0.004, 0);
    if (o.base !== false) mt.fechar(group, M, matLuz(T, N, hm.e));

    let chave = "";
    function dados(d) {
      const eq = (d.equipe || []).slice(0, 12),
        tr = eq.filter((a) => a.estado === "trabalhando"),
        ps = d.passos || [],
        k = JSON.stringify([eq.map((a) => [a.nome, a.estado, a.projeto, a.onde]), ps.map((p) => !!p.feito), d.comando, d.tarefa]);
      if (k === chave) return;
      chave = k;
      uA.uEquipe.value.set(eq.length, tr.length);
      uA.uPassos.value.set(ps.length, ps.filter((p) => p.feito).length);
      // Um ponto no mapa por projeto, sempre o mesmo para o mesmo nome.
      const casa = o.origem || [-15, -50],
        ponto = (nome) => {
          let h = 7;
          for (const c of String(nome)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
          const L = [[48, 8], [40, -98], [35, 138], [-25, 134], [55, 45], [22, 78], [5, 22], [62, -110], [31, 110], [-3, -62]];
          return L[h % L.length];
        };
      tr.forEach((a, i) => {
        const p = ponto(a.projeto || a.nome),
          q = acaso(i + 3) * TAU;
        aDe.array.set(direcao(...casa), i * 3);
        aPara.array.set(direcao(p[0] + Math.sin(q) * (i ? 6 : 0), p[1] + Math.cos(q) * (i ? 8 : 0)), i * 3);
        aF.array.set([acaso(i * 1.7), 0], i * 2);
        gT.attributes.aDir.array.set(aPara.array.subarray(i * 3, i * 3 + 3), i * 3);
        gT.attributes.aX.array.set([acaso(i * 1.7), 0, 0, 0], i * 4);
      });
      if (tr.length) gT.attributes.aDir.array.set(direcao(...casa), tr.length * 3);
      gR.instanceCount = Math.min(MAX, tr.length);
      gT.instanceCount = tr.length ? Math.min(MAX, tr.length + 1) : 0;
      rotas.visible = alvos.visible = tr.length > 0;
      for (const a of [aDe, aPara, aF, gT.attributes.aDir, gT.attributes.aX]) a.needsUpdate = true;
      const c = fx.ctx;
      c.clearRect(0, 0, fx.w, fx.h);
      const itens = [];
      if (d.tarefa) itens.push(["ULTRON", d.tarefa]);
      if (eq.length) itens.push(["EQUIPE", `${tr.length} trabalhando, ${eq.length - tr.length} livre${eq.length - tr.length === 1 ? "" : "s"}`]);
      for (const a of tr) itens.push([a.nome.toUpperCase(), [a.projeto, a.onde].filter(Boolean).join(" · ") || "trabalhando"]);
      faixa.visible = itens.length > 0;
      if (!itens.length) return;
      // Repete a lista até preencher a volta, sem cortar item no meio.
      const mede = (esc) => {
        let x = 0;
        for (const [a, b] of itens) {
          c.font = `700 ${34 * esc}px ${FONTE}`;
          x += c.measureText(a).width + 18 * esc;
          c.font = `400 ${34 * esc}px ${FONTE}`;
          x += c.measureText(b).width + 90 * esc;
        }
        return x;
      };
      const larg = mede(1),
        vezes = Math.max(1, Math.floor(fx.w / larg)),
        esc = Math.min(1, fx.w / larg),
        folga = (fx.w - vezes * mede(esc)) / (vezes * itens.length);
      let x = 0;
      c.fillStyle = "#fff";
      c.textBaseline = "middle";
      for (let v = 0; v < vezes; v++)
        for (const [a, b] of itens) {
          c.font = `700 ${34 * esc}px ${FONTE}`;
          c.fillText(a, x, 37);
          x += c.measureText(a).width + 18 * esc;
          c.font = `400 ${34 * esc}px ${FONTE}`;
          c.fillText(b, x, 37);
          x += c.measureText(b).width + 45 * esc;
          c.fillRect(x - 3, 34, 6, 6);
          x += 45 * esc + folga;
        }
      fx.mapa.needsUpdate = true;
    }
    if (o.dados) dados(o.dados);

    const alvo = new T.Vector3(),
      loc = new T.Vector3();
    let giro = o.giroInicial ?? 0.9,
      onde = "comando",
      de = POS.comando,
      desde = -9;
    return {
      group,
      centro,
      espaco: { planeta: R * 2, aneis: +(R * 1.353 * 2).toFixed(2), projetor: [2.44, 0.5, 2.44], alturas: POS },
      // Sugestão de luz real para a casa (uma só, sem sombra).
      luzes: [{ tipo: "ponto", pos: [0, POS.comando - R * 0.9, 0], cor: 0xff1a28, intensidade: 26, alcance: R * 3 }],
      dados,
      update(t, estado = "calmo", d) {
        const dt = hm.passo(t, estado);
        if (d) d.equipe || d.passos || d.tarefa ? dados(d) : 0;
        // Três alturas: comando (repouso), audiência (Ultron fala ou avalia) e farol (noite). 4 s de subida.
        const quer = d?.posicao || (d?.falando || estado === "avaliando" ? "audiencia" : d?.noite ? "farol" : "comando");
        if (quer !== onde) (de = centro.position.y), (onde = quer), (desde = t);
        const k4 = suave((t - desde) / 4);
        centro.position.y = mis(de, POS[onde], k4);
        uTopo.value = Math.max(0.5, centro.position.y - R * Math.sin(tang) - yLente);
        u.uFarol.value += ((onde === "farol" ? 1 : 0) - u.uFarol.value) * (1 - Math.exp(-dt * 0.9));
        for (const f of fachos) (f.visible = u.uFarol.value > 0.01), (f.rotation.y = t * 0.21 + f.userData.a);
        giro += dt * mis(0.045, 0.09, hm.e.y) * (1 - u.uRosto.value);
        globo.rotation.y = giro;
        const querer = temRosto && (estado === "avaliando" || estado === "alerta") ? 1 : 0;
        u.uRosto.value += (querer - u.uRosto.value) * (1 - Math.exp(-dt * 2));
        if (temRosto) {
          temRosto.visible = u.uRosto.value > 0.02;
          if (d?.olhar) {
            alvo.copy(d.olhar);
            centro.worldToLocal(loc.copy(alvo));
            const y = Math.atan2(loc.x, loc.z),
              p = -Math.atan2(loc.y, Math.hypot(loc.x, loc.z)),
              k = 1 - Math.exp(-dt * 2.4),
              dy = Math.atan2(Math.sin(y - olhar.rotation.y), Math.cos(y - olhar.rotation.y));
            olhar.rotation.order = "YXZ";
            olhar.rotation.y += dy * k;
            olhar.rotation.x += (lim(p, -1.05, 1.05) - olhar.rotation.x) * k;
          }
        }
      },
    };
  };
})(window);
/* Comando: posto do Ultron, telas por função, painel da equipe e projetor do JARVIS. */
(function (raiz) {
  "use strict";
  const { PI, TAU, FONTE, MONO, COR, lim, suave, acaso, nucleo, humor, GLSL, materiais, Montador, matLuz, bloco, prisma, torno, coroa, linhasDeLuz, segmentos, arco, holo, quadro, titulo, escreve, paragrafo, ha } = raiz.Tecnologia._;
  const CLARO = "#ffe7e4",
    MEIO = "#c98f91",
    VERM = "#ff2b38",
    FRACO = "#6d2a30",
    TIPOS = { codigo: 1, graficos: 2, planta: 3, imagem: 4, testes: 5, revisao: 5, pesquisa: 6, dados: 2 },
    trabalha = (a) => a.estado === "trabalhando";

  // ---------- desenho das telas ----------
  function cabeca(c, x, y, w, esq, dir, corpo = 24) {
    c.textBaseline = "alphabetic";
    c.fillStyle = VERM;
    titulo(c, esq, x, y + corpo, corpo);
    if (dir) {
      c.fillStyle = MEIO;
      c.textAlign = "right";
      escreve(c, dir, x + w, y + corpo, w * 0.55, corpo, 500);
      c.textAlign = "left";
    }
    c.fillStyle = FRACO;
    c.fillRect(x, y + corpo * 1.62, w, 2);
    return y + corpo * 1.62;
  }
  const vazio = (c, x, y, w, texto, corpo = 26) => ((c.fillStyle = MEIO), escreve(c, texto, x, y, w, corpo, 400));

  // Quem faz o quê: trabalhando em cima, livres embaixo.
  function desenhaEquipe(c, x, y, w, h, equipe, amplo) {
    const tr = equipe.filter(trabalha),
      lv = equipe.filter((a) => !trabalha(a)),
      k = amplo ? 1 : 0.92,
      topo = cabeca(c, x, y, w, amplo ? "A CASA AGORA" : "EQUIPE", equipe.length ? `${tr.length} trabalhando, ${lv.length} livre${lv.length === 1 ? "" : "s"}` : "", amplo ? 30 : 26);
    if (!equipe.length) return vazio(c, x, topo + 60, w, "Sem notícias da equipe");
    const linhas = equipe.length + (tr.length && lv.length ? 0.45 : 0),
      passo = Math.min(amplo ? 84 : 66, (h - (topo - y) - 8) / linhas),
      corpo = Math.min(amplo ? 36 : 29, passo * 0.47),
      cols = amplo ? [0.03, 0.2, 0.36, 0.7, 0.905] : [0.045, 0, 0.33, 0.74, 0];
    let yy = topo;
    const linha = (a, ativo) => {
      const m = yy + passo * 0.5 + corpo * 0.36;
      if (ativo) {
        c.fillStyle = VERM;
        c.fillRect(x, yy + passo * 0.2, 5, passo * 0.6);
      } else {
        c.fillStyle = FRACO;
        c.fillRect(x, yy + passo * 0.42, 5, passo * 0.16);
      }
      c.fillStyle = ativo ? CLARO : MEIO;
      escreve(c, a.nome, x + w * cols[0], m, w * ((amplo ? cols[1] : cols[2]) - cols[0] - 0.015), corpo, ativo ? 650 : 450);
      c.fillStyle = MEIO;
      if (amplo && a.funcao !== a.nome) escreve(c, a.funcao || "", x + w * cols[1], m, w * 0.145, corpo * 0.8, 400);
      c.fillStyle = ativo ? CLARO : MEIO;
      escreve(c, ativo ? [a.tarefa || "Trabalhando", amplo && a.projeto].filter(Boolean).join(" · ") : "Livre", x + w * cols[2], m, w * (cols[3] - cols[2] - 0.02), corpo * 0.94, 400);
      c.fillStyle = ativo ? VERM : MEIO;
      escreve(c, a.onde || "", x + w * cols[3], m, w * (amplo ? 0.19 : 0.26), corpo * 0.86, 500);
      if (amplo) {
        c.textAlign = "right";
        c.fillStyle = MEIO;
        c.font = `400 ${corpo * 0.8}px ${FONTE}`;
        c.fillText(ha(a.desde), x + w, m);
        c.textAlign = "left";
      }
      c.fillStyle = "rgba(255,43,56,.13)";
      c.fillRect(x, yy + passo - 1, w, 1.5);
      yy += passo;
    };
    tr.forEach((a) => linha(a, true));
    if (tr.length && lv.length) yy += passo * 0.45;
    lv.forEach((a) => linha(a, false));
  }
  // Planta do andar em foco e contagem por andar. casa = Tecnologia.casaDaPlanta(...).
  function desenhaCasa(c, x, y, w, h, casa, equipe) {
    const nv = casa?.niveis?.find((n) => n.id === casa.atual) || casa?.niveis?.[0],
      topo = cabeca(c, x, y, w, "CASA", nv?.nome, 26);
    if (!nv) return vazio(c, x, topo + 60, w, "Planta não recebida");
    const aw = w * 0.72,
      ah = h - (topo - y) - 24,
      pts = nv.salas.flatMap((s) => s.poly),
      x0 = Math.min(...pts.map((p) => p[0])),
      x1 = Math.max(...pts.map((p) => p[0])),
      z0 = Math.min(...pts.map((p) => p[1])),
      z1 = Math.max(...pts.map((p) => p[1])),
      e = Math.min(aw / (x1 - x0), ah / (z1 - z0)),
      ox = x + (aw - (x1 - x0) * e) / 2 - x0 * e,
      oy = topo + 14 + (ah - (z1 - z0) * e) / 2 - z0 * e;
    c.lineJoin = "round";
    for (const s of nv.salas) {
      const gente = equipe.filter((a) => a.onde === s.nome),
        ativo = gente.some(trabalha);
      c.beginPath();
      s.poly.forEach(([a, b], i) => c[i ? "lineTo" : "moveTo"](ox + a * e, oy + b * e));
      c.closePath();
      c.fillStyle = ativo ? "rgba(255,43,56,.42)" : gente.length ? "rgba(255,43,56,.16)" : "rgba(255,43,56,.05)";
      c.fill();
      c.strokeStyle = ativo ? CLARO : "#b03a43";
      c.lineWidth = ativo ? 3 : 1.6;
      c.stroke();
      if (gente.length) {
        const cx = s.poly.reduce((t, p) => t + p[0], 0) / s.poly.length,
          cz = s.poly.reduce((t, p) => t + p[1], 0) / s.poly.length;
        c.fillStyle = CLARO;
        c.textAlign = "center";
        c.font = `650 26px ${FONTE}`;
        c.fillText(gente.length, ox + cx * e, oy + cz * e + 9);
        c.textAlign = "left";
      }
    }
    const lx = x + w * 0.77;
    [...casa.niveis].reverse().forEach((n, i) => {
      const yy = topo + 54 + i * Math.min(66, (ah - 20) / casa.niveis.length),
        q = equipe.filter((a) => n.salas.some((s) => s.nome === a.onde)).length;
      c.fillStyle = n === nv ? VERM : FRACO;
      c.fillRect(lx, yy - 20, 4, 28);
      c.fillStyle = n === nv ? CLARO : MEIO;
      escreve(c, n.curto || n.nome.split("·")[0].trim(), lx + 16, yy, w * 0.15, 25, 500);
      c.textAlign = "right";
      c.fillStyle = q ? CLARO : FRACO;
      c.font = `650 25px ${FONTE}`;
      c.fillText(q, x + w, yy);
      c.textAlign = "left";
    });
  }
  function desenhaTarefa(c, x, y, w, h, d) {
    const ps = d.passos || [],
      ok = ps.filter((p) => p.feito).length,
      topo = cabeca(c, x, y, w, "ORDEM EM CURSO", ps.length ? `${ok} de ${ps.length}` : "", 26);
    if (!d.tarefa) return vazio(c, x, topo + 60, w, "Nenhuma ordem em curso");
    c.fillStyle = CLARO;
    c.font = `600 44px ${FONTE}`;
    let yy = paragrafo(c, d.tarefa, x, topo + 66, w, 52, 2) + 6;
    const passo = Math.min(56, (y + h - yy) / Math.max(1, ps.length)),
      vez = ps.findIndex((p) => !p.feito);
    ps.forEach((p, i) => {
      const m = yy + passo * 0.62;
      c.fillStyle = p.feito ? VERM : i === vez ? CLARO : FRACO;
      if (p.feito) c.fillRect(x, m - 17, 18, 18);
      else {
        c.lineWidth = 2.5;
        c.strokeStyle = c.fillStyle;
        c.strokeRect(x + 1.5, m - 15.5, 15, 15);
      }
      c.fillStyle = p.feito ? MEIO : i === vez ? CLARO : MEIO;
      escreve(c, p.t || p.nome, x + 36, m, w - 40, 30, i === vez ? 600 : 400);
      yy += passo;
    });
  }
  // veredito: {titulo, aprovado: true|false|null, nota, criterios:[{nome, nota, obs}], frase}
  function desenhaVeredito(c, x, y, w, h, v) {
    const topo = cabeca(c, x, y, w, "AVALIAÇÃO DO ULTRON", v?.autor, 26);
    if (!v) return vazio(c, x, topo + 60, w, "Nada em avaliação");
    c.fillStyle = CLARO;
    escreve(c, v.titulo, x, topo + 58, w, 40, 600);
    const cr = (v.criterios || []).slice(0, 6),
      temV = v.aprovado === true || v.aprovado === false,
      fim = y + h - 104,
      passo = Math.min(60, (fim - topo - 78) / Math.max(1, cr.length));
    cr.forEach((q, i) => {
      const m = topo + 84 + i * passo + passo * 0.55;
      c.fillStyle = MEIO;
      escreve(c, q.nome, x, m, w * 0.36, 27, 500);
      const bx = x + w * 0.38,
        bw = w * 0.5;
      c.fillStyle = "rgba(255,43,56,.16)";
      c.fillRect(bx, m - 12, bw, 5);
      if (q.nota != null) {
        c.fillStyle = q.nota >= 7 ? CLARO : VERM;
        c.fillRect(bx, m - 12, (bw * lim(q.nota, 0, 10)) / 10, 5);
        c.textAlign = "right";
        c.font = `600 28px ${FONTE}`;
        c.fillText(String(q.nota).replace(".", ","), x + w, m);
        c.textAlign = "left";
      }
    });
    c.fillStyle = v.aprovado === true ? CLARO : v.aprovado === false ? VERM : MEIO;
    const t = v.aprovado === true ? "APROVADO" : v.aprovado === false ? "REFAZER" : "AVALIANDO";
    titulo(c, t, x, y + h - 20, temV ? 62 : 50, 0.06, 750);
    if (v.nota != null) {
      c.textAlign = "right";
      c.font = `750 84px ${FONTE}`;
      c.fillText(String(v.nota).replace(".", ","), x + w, y + h - 14);
      c.textAlign = "left";
    }
  }

  // Vidro holográfico curvo: um desenho para o arco inteiro. Quem olha por trás também lê (o texto não espelha).
  function vidrosHolo(T, N, e, paineis, mapa) {
    const P = [],
      U = [],
      Q = [],
      I = [],
      n = 14,
      m4 = new T.Matrix4(),
      p = new T.Vector3();
    for (const { ang, raio, y, w, h, incl = 0, uv, fase = 0 } of paineis) {
      const b = P.length / 3;
      for (let i = 0; i <= n; i++)
        for (const k of [0, 1]) {
          const a = ang + ((i / n - 0.5) * w) / raio;
          p.set(0, (k - 0.5) * h, 0).applyMatrix4(m4.makeRotationX(-incl));
          const rr = raio + p.z;
          P.push(Math.sin(a) * rr, y + p.y, Math.cos(a) * rr);
          // Visto do assento, a esquerda da tela fica no ângulo maior.
          U.push(uv[0] + uv[2] * (1 - i / n), 1 - (uv[1] + uv[3] * (1 - k)));
          Q.push(1 - i / n, k, w / h, fase);
        }
      for (let i = 0; i < n; i++) I.push(b + 2 * i, b + 2 * i + 1, b + 2 * i + 2, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(U, 2));
    g.setAttribute("aQ", new T.Float32BufferAttribute(Q, 4));
    const R = [];
    for (const { uv } of paineis) for (let i = 0; i < 2 * (n + 1); i++) R.push(uv[0], uv[2]);
    g.setAttribute("aR", new T.Float32BufferAttribute(R, 2));
    g.setIndex(I);
    const mesh = new T.Mesh(
      g,
      holo(
        T, N, e,
        `attribute vec4 aQ;attribute vec2 aR;varying vec2 vS,vR;varying vec4 vQ;void main(){vS=uv;vQ=aQ;vR=aR;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        `varying vec2 vS,vR;varying vec4 vQ;uniform sampler2D uMapa;${GLSL}
        void main(){vec2 q=vQ.xy,s=vS;if(!gl_FrontFacing){s.x=2.*vR.x+vR.y-s.x;}
          vec4 m=texture2D(uMapa,s);vec2 b=vec2(min(q.x,1.-q.x)*vQ.z,min(q.y,1.-q.y)),w=max(fwidth(b),1e-4);
          float d=min(b.x,b.y);float fio=1.-smoothstep(0.,1.4*max(w.x,w.y),d);
          float canto=step(b.x,.09)*step(b.y,.09)*(1.-smoothstep(.008,.008+w.x,d));
          float v=q.y-(1.4-mod(uT*.55+vQ.w,2.2));float var=uE.z*(v>0.?exp(-v*9.):exp(-v*v*9000.))*.5;
          float n=.72+.28*nivel(vQ.w);
          vec3 c=m.rgb*m.a*1.6*n+LED*(fio*.3+canto*1.5)*n+ROSA*var*.35+BRASA*(.10+.05*sin(gl_FragCoord.y*1.6));
          c*=1.+uE.w*.35*sin(uT*6.283);
          gl_FragColor=vec4(c*uGanho,max(.84,m.a));}`,
        { uMapa: { value: mapa } }, { side: T.DoubleSide },
      ),
    );
    mesh.renderOrder = 14;
    return mesh;
  }

  /* Posto do Ultron. Frente = +z local (na casa: posição (0; 0; 5,6) e rotation.y = PI, olhando para a entrada). */
  raiz.Tecnologia.posto = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      alto = new T.Group(),
      trono = new T.Group(),
      H = o.estrado === false ? 0 : 1.225,
      mt = new Montador(T),
      mr = new Montador(T),
      fios = [],
      fiosT = [];
    group.name = "posto";
    alto.position.y = H;
    group.add(alto);
    alto.add(trono);
    // Estrado: 7 degraus de 17,5 x 28,5 cm em leque, costas retas a 1,00 m do centro.
    if (H)
      for (let k = 0; k < 7; k++) {
        const r = 1.6 + (6 - k) * 0.285,
          a = PI - Math.acos(1 / r),
          pts = arco(r, -a, a, 56).map(([x, , z]) => [x, -z]);
        const g = prisma(T, pts, 0.175, 0.006).rotateX(-PI / 2);
        mt.add(k === 6 ? "preto" : "fosco", g, 0, 0.0875 + k * 0.175, 0);
        fios.push(...segmentos(arco(r + 0.007, -a * 0.985, a * 0.985, 40, (k + 1) * 0.175 - 0.03), { largura: k === 6 ? 0.012 : 0.006, banho: k === 6 ? 0.12 : 0.07, forca: k === 6 ? 0.95 : 0.16 + 0.07 * k, normal: (p, q) => [p[0] + q[0], 0, p[2] + q[2]], inicio: (6 - k) * 0.4 }));
      }
    // Guarda de vidro atrás, voltada para o mar.
    mt.add("vidro", bloco(T, 2.36, 1.1, 0.02, 0.004), 0, H + 0.55, -0.97);
    mt.add("aco", bloco(T, 2.4, 0.03, 0.05, 0.008), 0, H + 1.11, -0.97);
    // Trono: sete lâminas de grafite em coroa. Perfil visto de lado: x = frente, y = altura.
    const lam = (h, fundo, bico) => prisma(T, [[fundo, 0], [fundo + 0.02, 0.2], [0.1, 0.52], [0.02, h * 0.62], [bico - 0.02, h * 0.93], [bico - 0.1, h], [-0.16, h * 0.9], [-0.24, h * 0.5], [-0.2, 0.12], [-0.1, 0]], 1, 0).rotateY(-PI / 2);
    const LAM = [[0, 2.5, 0, 0.27, -0.3], [0.265, 2.3, 0.16, 0.19, -0.28], [0.465, 1.98, 0.42, 0.16, -0.2], [0.6, 1.56, 0.72, 0.13, -0.06]];
    for (const [x, h, yaw, esp, z] of LAM)
      for (const s of x ? [-1, 1] : [1]) {
        const g = lam(h, 0.12 + x * 0.4, 0.06),
          P = g.attributes.position;
        for (let i = 0; i < P.count; i++) {
          const v = lim(P.getY(i) / h),
            k = P.getX(i) * s; // -0,5 dentro, 0,5 fora
          P.setY(i, P.getY(i) - (v > 0.6 ? (x ? (k + 0.5) * 0.3 : Math.abs(k) * 0.42) * (h / 2.4) : 0));
          P.setX(i, P.getX(i) * esp * (1 - 0.34 * v * v) + s * x * 0.34 * v * v);
        }
        g.computeVertexNormals();
        mr.add("grafite", g, x * s, 0.06, z, -yaw * s);
      }
    // Fios acesos nas frestas entre as lâminas.
    const fresta = [[0.15, 2.26, 0.06, -0.24], [0.372, 1.98, 0.28, -0.2], [0.545, 1.6, 0.55, -0.1]];
    for (const [x, h, yaw, z] of fresta)
      for (const s of [-1, 1]) {
        const c = Math.cos(yaw),
          q = -Math.sin(yaw) * s,
          f = (dx) => [x * s + q * dx, z + c * dx];
        const v1 = 1 + 0.34 * 0.41 * 0.8,
          v2 = 1 + 0.34 * 0.8;
        const [a0, b0] = f(0.13),
          [a1, b1] = f(0.04),
          [a2, b2] = f(0.05);
        fiosT.push(...segmentos([[a0, 0.6, b0], [a1 * v1, h * 0.64, b1], [a2 * v2, h * 0.94, b2]], { largura: 0.01, banho: 0.1, forca: 1, normal: [q, 0, c], inicio: 0.2 }));
      }
    mr.add("fosco", bloco(T, 0.86, 0.34, 0.74, 0.05), 0, 0.27, 0.12);
    mr.add("grafite", torno(T, [[0.46, 0], [0.46, 0.03], [0.4, 0.06], [0.3, 0.1]], 48), 0, 0, 0.05);
    mr.add("couro", bloco(T, 0.6, 0.13, 0.62, 0.045, 2), 0, 0.49, 0.16);
    mr.add("couro", bloco(T, 0.52, 0.62, 0.09, 0.04, 2), 0, 0.88, -0.17, 0, -0.1);
    mr.add("couro", bloco(T, 0.44, 0.42, 0.08, 0.035, 2), 0, 1.42, -0.235, 0, -0.06);
    for (const s of [-1, 1]) {
      mr.add("grafite", prisma(T, [[-0.34, 0.1], [0.3, 0.1], [0.46, 0.34], [0.48, 0.66], [0.4, 0.74], [-0.34, 0.8]], 0.13, 0.014).rotateY(-PI / 2), s * 0.425, 0, 0.1);
      mr.add("preto", bloco(T, 0.1, 0.02, 0.44, 0.008), s * 0.425, 0.772, 0.26, 0, 0.08);
      mr.luz(new T.PlaneGeometry(0.05, 0.05), "led", 1.6, s * 0.425, 0.788, 0.38, 0, -PI / 2 + 0.08);
      fiosT.push(...segmentos([[s * 0.425, 0.14, 0.43], [s * 0.425, 0.36, 0.575], [s * 0.425, 0.64, 0.59]], { largura: 0.012, banho: 0.12, normal: [0, 0.2, 1] }));
    }
    fiosT.push(...segmentos([[-0.3, 0.3, 0.505], [0.3, 0.3, 0.505]], { largura: 0.012, banho: 0.16, normal: [0, 0, 1] }));
    // Dois consoles laterais. A frente fica aberta: quem entra vê o Ultron inteiro.
    const cz = 1.24;
    for (const s of [-1, 1]) {
      mt.add("grafite", prisma(T, [[-0.09, 0], [0.09, 0], [0.05, 0.72], [-0.03, 0.72]], 0.05, 0.008), Math.sin(s * 0.98) * cz, H, Math.cos(s * 0.98) * cz, s * 0.98 - PI / 2);
      const [a, b] = s > 0 ? [0.58, 1.38] : [-1.38, -0.58],
        pts = [...arco(cz + 0.15, a, b, 20), ...arco(cz - 0.17, b, a, 20)].map(([x, , z]) => [x, -z]);
      mt.add("preto", prisma(T, pts, 0.026, 0.005).rotateX(-PI / 2), 0, H + 0.735, 0);
      fios.push(...segmentos(arco(cz + 0.157, a + 0.02, b - 0.02, 16, H + 0.735), { largura: 0.008, banho: 0.09, normal: (p, q) => [p[0] + q[0], 0, p[2] + q[2]] }));
    }
    mt.fechar(group, M, matLuz(T, N, hm.e));
    mr.fechar(trono, M, matLuz(T, N, hm.e));
    group.add(linhasDeLuz(T, N, hm.e, fios));
    const lt = linhasDeLuz(T, N, hm.e, fiosT);
    lt.renderOrder = 3;
    trono.add(lt);

    // Quatro telas em asa (o rosto fica livre num vão de 80 graus).
    const Q = quadro(T, 2048, 1408),
      paineis = [
        { ang: 0.98, raio: 1.72, y: 1.18, w: 0.98, h: 0.62, incl: 0.12, uv: [0, 0, 0.5, 0.5], fase: 0 },
        { ang: 1.66, raio: 1.72, y: 1.18, w: 0.98, h: 0.62, incl: 0.12, uv: [0.5, 0, 0.5, 0.5], fase: 0.4 },
        { ang: -0.98, raio: 1.72, y: 1.18, w: 0.98, h: 0.62, incl: 0.12, uv: [0, 0.5, 0.5, 0.5], fase: 0.8 },
        { ang: -1.66, raio: 1.72, y: 1.18, w: 0.98, h: 0.62, incl: 0.12, uv: [0.5, 0.5, 0.5, 0.5], fase: 1.2 },
      ];
    alto.add(vidrosHolo(T, N, hm.e, paineis, Q.mapa));
    let chave = "";
    function dados(d) {
      const eq = d.equipe || [],
        k = JSON.stringify([eq, d.tarefa, d.passos, d.veredito, d.casa?.atual, d.casa?.niveis?.length, Math.floor(Date.now() / 60000)]);
      if (k === chave) return;
      chave = k;
      const c = Q.ctx;
      c.clearRect(0, 0, 2048, 1408);
      desenhaEquipe(c, 44, 36, 936, 632, eq, false);
      desenhaCasa(c, 1068, 36, 936, 632, d.casa, eq);
      desenhaTarefa(c, 44, 740, 936, 632, d);
      desenhaVeredito(c, 1068, 740, 936, 632, d.veredito);
      Q.mapa.needsUpdate = true;
    }
    if (o.dados) dados(o.dados);
    return {
      group,
      trono,
      assento: [0, H + 0.56, 0.16],
      espaco: { estrado: [6.62, 1.225, 4.31], recuoAtras: 1.0, trono: [1.5, 2.56, 1.15], telas: "raio 1,72, de y 0,87 a 1,49 acima do estrado", vaoDoRosto: "80 graus livres à frente" },
      luzes: [{ tipo: "spot", pos: [0, H + 0.9, 2.1], alvo: [0, H + 1.5, 0], cor: 0xffc9a0, intensidade: 14, angulo: 0.5, obs: "luz frontal quente, baixa, de baixo para cima" }],
      dados,
      update(t, estado = "calmo", d) {
        const dt = hm.passo(t, estado);
        if (d) dados(d);
        if (d?.giro != null) trono.rotation.y += (d.giro - trono.rotation.y) * (1 - Math.exp(-dt * 3));
      },
    };
  };

  /* Telas de notebook e monitor. Uma textura para a equipe inteira (um quadro por pessoa) e um desenho para todas as telas. */
  const TW = 1024,
    TH = 640,
    COL = 2,
    LIN = 6;
  const noise = acaso;
  function desenhaTela(c, x, y, a, d) {
    c.save();
    c.beginPath();
    c.rect(x, y, TW, TH);
    c.clip();
    c.fillStyle = "#0b0506";
    c.fillRect(x, y, TW, TH);
    if (!a || !trabalha(a)) {
      // Em repouso, só o olho do Ultron: a casa continua de guarda.
      c.strokeStyle = VERM;
      c.lineWidth = 5;
      for (const [r, a0, a1] of [[92, -2.5, -0.64], [92, 0.64, 2.5], [46, 0, 7]]) c.beginPath(), c.arc(x + TW / 2, y + 270, r, a0, a1), c.stroke();
      c.fillStyle = CLARO;
      c.beginPath();
      c.arc(x + TW / 2, y + 270, 13, 0, 7);
      c.fill();
      if (a) {
        c.fillStyle = MEIO;
        c.textAlign = "center";
        escreve(c, a.nome, x + TW / 2, y + 440, 800, 34, 500);
      }
      c.restore();
      return 0;
    }
    const tipo = TIPOS[a.tipo] || 1,
      px = x + 40;
    c.fillStyle = "#160709";
    c.fillRect(x, y, TW, 92);
    c.fillStyle = VERM;
    c.fillRect(x, y + 90, TW, 2);
    c.fillStyle = CLARO;
    const w = escreve(c, a.nome, px, y + 58, 360, 38, 650);
    c.fillStyle = MEIO;
    escreve(c, a.funcao && a.funcao !== a.nome ? a.funcao : "", px + w + 20, y + 58, 260, 28, 400);
    c.textAlign = "right";
    c.fillStyle = VERM;
    escreve(c, a.projeto || "", x + TW - 40, y + 58, 330, 30, 600);
    c.textAlign = "left";
    c.fillStyle = CLARO;
    if (a.tarefa) escreve(c, a.tarefa, px, y + 144, TW - 80, 34, 500);
    // Área viva: x 40..984, y 176..600. O movimento é do shader.
    const X = px,
      Y = y + 176,
      W = TW - 80,
      H = 424;
    if (tipo === 1) {
      const cod = a.codigo,
        n = 12,
        dy = H / n;
      for (let i = 0; i < n; i++) {
        const yy = Y + i * dy + dy * 0.68;
        c.font = `400 22px ${MONO}`;
        c.fillStyle = FRACO;
        c.fillText(String(i + 1).padStart(2, " "), X, yy);
        if (cod) (c.fillStyle = i % 3 ? CLARO : MEIO), c.fillText(String(cod[i] ?? ""), X + 56, yy);
        else {
          let q = X + 60 + 34 * Math.floor(noise(i + a.nome.length) * 4);
          for (let j = 0; j < 4; j++) {
            const L = 40 + noise(i * 7 + j + a.nome.length) * 150;
            c.fillStyle = [CLARO, VERM, MEIO, "#8d3a42"][Math.floor(noise(i + j * 3) * 4)];
            if (noise(i * 5 + j) > 0.16 && q + L < X + W) c.fillRect(q, yy - 13, L, 11);
            q += L + 14;
          }
        }
      }
    } else if (tipo === 2) {
      const se = a.serie;
      c.strokeStyle = "rgba(255,43,56,.18)";
      c.lineWidth = 1.5;
      for (let i = 0; i <= 5; i++) c.beginPath(), c.moveTo(X, Y + (i * H) / 5), c.lineTo(X + W, Y + (i * H) / 5), c.stroke();
      if (se?.length) {
        const mx = Math.max(...se.map((s) => s.valor), 1);
        se.forEach((s, i) => {
          const bw = W / se.length,
            bh = (H - 60) * (s.valor / mx);
          c.fillStyle = i === se.length - 1 ? VERM : "#8d3a42";
          c.fillRect(X + i * bw + bw * 0.18, Y + H - 34 - bh, bw * 0.64, bh);
          c.fillStyle = MEIO;
          escreve(c, s.nome, X + i * bw + bw * 0.18, Y + H - 4, bw * 0.8, 22, 400);
          c.fillStyle = CLARO;
          escreve(c, s.valor, X + i * bw + bw * 0.18, Y + H - 44 - bh, bw * 0.8, 24, 600);
        });
      } else
        for (let j = 0; j < 16; j++) {
          // Relevo abstrato, sem eixo nem número: não finge medição.
          c.beginPath();
          c.strokeStyle = j % 5 ? "#a23c46" : CLARO;
          c.lineWidth = j % 5 ? 2 : 3;
          for (let i = 0; i <= 90; i++) c.lineTo(X + (i / 90) * W, Y + H - 20 - j * 13 - 150 * Math.exp(-(((i - 30 - j * 1.4) / 13) ** 2)) * (0.5 + 0.5 * Math.cos(j * 0.2)) - 90 * Math.exp(-(((i - 66 + j) / 10) ** 2)));
          c.stroke();
        }
    } else if (tipo === 3) {
      if (d.casa) desenhaCasa(c, X, Y - 20, W, H + 20, d.casa, d.equipe || []);
    } else if (tipo === 4) {
      if (a.imagem) {
        const im = a.imagem,
          k = Math.max(W / im.width, H / im.height);
        c.drawImage(im, (im.width - W / k) / 2, (im.height - H / k) / 2, W / k, H / k, X, Y, W, H);
      } else {
        // Estudo de forma: esfera em malha, enquadramento e paleta da própria casa.
        c.strokeStyle = CLARO;
        c.lineWidth = 2;
        const cx = X + W * 0.36,
          cy = Y + H / 2,
          R = H * 0.42;
        for (let i = -4; i <= 4; i++) {
          c.globalAlpha = 0.75 - Math.abs(i) * 0.08;
          c.beginPath();
          c.ellipse(cx, cy, Math.abs(Math.sin((i * PI) / 9)) * R + 0.5, R, 0.35, 0, TAU);
          c.stroke();
          c.beginPath();
          c.ellipse(cx + Math.sin((i * PI) / 10) * R * 0.34, cy - Math.sin((i * PI) / 10) * R * 0.94, Math.cos((i * PI) / 10) * R, Math.cos((i * PI) / 10) * R * 0.28, 0.35, 0, TAU);
          c.stroke();
        }
        c.globalAlpha = 1;
        ["#e9e4dc", "#8b9096", "#25272b", "#6b4630", "#ff1a1a"].forEach((k, i) => ((c.fillStyle = k), c.fillRect(X + W * 0.76, Y + 30 + i * 76, W * 0.2, 60)));
      }
    } else if (tipo === 5) {
      const ps = a.testes || (d.passos || []).map((p) => ({ nome: p.t || p.nome, ok: p.feito }));
      ps.slice(0, 7).forEach((p, i) => {
        const yy = Y + 40 + i * 58;
        c.fillStyle = p.ok ? CLARO : p.ok === false && a.testes ? VERM : FRACO;
        if (p.ok) {
          c.strokeStyle = CLARO;
          c.lineWidth = 5;
          c.beginPath();
          c.moveTo(X, yy - 10), c.lineTo(X + 9, yy), c.lineTo(X + 26, yy - 22);
          c.stroke();
        } else c.fillRect(X, yy - 14, 24, 5);
        c.fillStyle = p.ok ? CLARO : MEIO;
        escreve(c, p.nome, X + 52, yy, W - 60, 30, 450);
      });
    } else {
      // Pesquisa: rede de fontes, os nós acendem no shader.
      const pt = Array.from({ length: 26 }, (_, i) => [X + 30 + noise(i * 3.1) * (W - 60), Y + 20 + noise(i * 5.7) * (H - 40)]);
      c.strokeStyle = "#8d3a42";
      c.lineWidth = 2;
      for (const [i, p] of pt.entries()) for (const q of pt.slice(i + 1)) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 170) c.beginPath(), c.moveTo(...p), c.lineTo(...q), c.stroke();
      pt.forEach((p, i) => ((c.fillStyle = i % 4 ? VERM : CLARO), c.beginPath(), c.arc(...p, i % 4 ? 7 : 11, 0, 7), c.fill()));
    }
    const ps = d.passos || [];
    if (a.progresso != null || ps.length) {
      const f = a.progresso ?? ps.filter((p) => p.feito).length / ps.length;
      c.fillStyle = "rgba(255,43,56,.2)";
      c.fillRect(x, y + TH - 8, TW, 8);
      c.fillStyle = VERM;
      c.fillRect(x, y + TH - 8, TW * f, 8);
    }
    c.restore();
    return tipo;
  }
  /* lista: [{pos:[x,y,z], yaw, incl, w, h, agente}] ; agente = posição na equipe, ou -1 para tela em repouso. */
  raiz.Tecnologia.telas = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      group = new T.Group(),
      esc = o.escala ?? 1,
      Q = quadro(T, TW * COL * esc, TH * LIN * esc),
      lista = o.lista || [];
    group.name = "telas";
    const uTipos = { value: new Array(12).fill(0) };
    const mat = holo(
      T, N, hm.e,
      `attribute vec2 aT;varying vec2 vS;varying float vI,vZ;varying float vF;void main(){vS=uv;vI=aT.x;vZ=aT.y;vec4 p=vec4(position,1.);vec3 n=normal;
        #ifdef USE_INSTANCING
        p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
        #endif
        p=modelViewMatrix*p;vF=max(0.,dot(normalize(normalMatrix*n),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,
      `varying vec2 vS;varying float vI,vZ,vF;uniform sampler2D uMapa;uniform float uTipos[12];${GLSL}
      vec4 ler(vec2 q,vec2 gx,vec2 gy){float i=floor(vI+.5);vec2 k=vec2(mod(i,2.),floor(i/2.));vec2 e=vec2(.5,1./6.);return textureGrad(uMapa,vec2((k.x+q.x)*e.x,1.-(k.y+1.-q.y)*e.y),gx*e,gy*e);}
      void main(){int i=int(vI+.5);float tp=uTipos[i];
        vec2 q=(vS-.5);float ra=vZ;if(ra>1.6)q.y*=1.6/ra;else q.x*=ra/1.6;q+=.5;q=clamp(q,.003,.997);
        vec2 gx=dFdx(q),gy=dFdy(q);vec2 v=vec2((q.x-.0390625)/.921875,((1.-q.y)*640.-176.)/424.);bool vivo=v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.;
        float t=uT+vI*3.7;vec3 mais=vec3(0.);float k=1.;
        if(vivo){
          if(tp<.5){}
          else if(tp<1.5){float anda=floor(t*.8)/12.;float r=fract(v.y+anda);
            q.y=1.-(176.+r*424.)/640.;
            float ult=step(11./12.,v.y);float dig=fract(t*.8);if(ult>.5&&v.x>.06){k=step(v.x,.06+dig*.7);mais+=ROSA*step(abs(v.x-.065-dig*.7),.005)*step(abs(fract(v.y*12.)-.45),.3)*1.6;}}
          else if(tp<2.5){float x=v.x-fract(t*.12);mais+=LED*(x<0.?exp(x*16.)*.22:0.);}
          else if(tp<3.5){float x=v.y-fract(t*.16);mais+=LED*(x<0.?exp(x*18.)*.25:0.);}
          else if(tp<4.5){float y=fract(t*.07)*1.25;k=v.y<y?1.:.16;mais+=ROSA*exp(-pow((v.y-y)*220.,2.))*.9;}
          else if(tp<5.5){float y=fract(t*.14);mais+=LED*step(abs(v.y-y),.068)*.12;}
          else {float d=length((v-vec2(.5+.32*sin(t*.5),.5+.3*sin(t*.37+1.)))*vec2(2.2,1.));mais+=LED*smoothstep(.2,.0,abs(d-.22))*.16;k=mix(.55,1.5,smoothstep(.3,.1,d));}
        }
        vec3 c=ler(q,gx,gy).rgb*k+mais;
        if(tp<.5)c*=.42+.2*sin(uT*1.1+vI)+.5*uE.z+uE.w*.6;
        c*=1.25*mix(.55,1.,vF)*(1.+uE.w*.25*sin(uT*6.283));
        gl_FragColor=vec4(c*uGanho,1.);}`,
      { uMapa: { value: Q.mapa }, uTipos },
      { transparent: false, depthWrite: true, blending: T.NoBlending },
    );
    let malha;
    if (lista.length) {
      const g = new T.PlaneGeometry(1, 1),
        a = new Float32Array(lista.length * 2),
        m = new T.Matrix4(),
        q = new T.Quaternion();
      malha = new T.InstancedMesh(g, mat, lista.length);
      lista.forEach((s, i) => {
        q.setFromEuler(new T.Euler(s.incl || 0, s.yaw || 0, 0, "YXZ"));
        malha.setMatrixAt(i, m.compose(new T.Vector3(...s.pos), q, new T.Vector3(s.w, s.h, 1)));
        a.set([s.agente == null || s.agente < 0 ? 11 : s.agente, s.w / s.h], i * 2);
      });
      g.setAttribute("aT", new T.InstancedBufferAttribute(a, 2));
      malha.frustumCulled = false;
      group.add(malha);
    }
    let chave = "";
    function dados(d) {
      const eq = (d.equipe || []).slice(0, 10),
        k = JSON.stringify([eq.map(({ imagem, desde, ...r }) => [r, !!imagem]), d.passos, d.casa?.atual]);
      if (k === chave) return;
      chave = k;
      Q.ctx.save();
      Q.ctx.scale(esc, esc);
      for (let i = 0; i < 12; i++) uTipos.value[i] = desenhaTela(Q.ctx, (i % 2) * TW, Math.floor(i / 2) * TH, eq[i], d);
      Q.ctx.restore();
      Q.mapa.needsUpdate = true;
    }
    dados(o.dados || {});
    return {
      group,
      material: mat,
      mapa: Q.mapa,
      dados,
      // Para a malha "tela" de um GLB (UV de 0 a 1): usa o mesmo material e mostra a tela do agente i.
      aplicar(mesh, i, aspecto = 1.6) {
        const n = mesh.geometry.attributes.position.count,
          a = new Float32Array(n * 2);
        for (let k = 0; k < n; k++) a.set([i == null || i < 0 ? 11 : i, aspecto], k * 2);
        mesh.geometry = mesh.geometry.clone().setAttribute("aT", new T.BufferAttribute(a, 2));
        mesh.material = mat;
      },
      // Troca o agente mostrado em uma tela da lista.
      trocar(k, i) {
        malha.geometry.attributes.aT.setX(k, i == null || i < 0 ? 11 : i);
        malha.geometry.attributes.aT.needsUpdate = true;
      },
      espaco: { tela: "1024 x 640 por pessoa", telas: lista.length },
      update(t, estado, d) {
        hm.passo(t, estado);
        if (d) dados(d);
      },
    };
  };

  /* Painel da equipe na parede: quem faz o quê, onde e há quanto tempo. */
  raiz.Tecnologia.painelEquipe = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      w = o.largura ?? 3.6,
      h = o.altura ?? 1.8,
      y = o.y ?? 1.65,
      Q = quadro(T, 2048, Math.round((2048 * h) / w)),
      mt = new Montador(T);
    group.name = "painelEquipe";
    mt.add("tela", bloco(T, w, h, 0.035, 0.01), 0, y, 0.045);
    mt.add("fosco", bloco(T, w - 0.3, h - 0.3, 0.03, 0.005), 0, y, 0.014);
    mt.fechar(group, M);
    // Luz de contorno: banha a parede atrás do vidro.
    const a = w / 2 - 0.02,
      b = h / 2 - 0.02;
    group.add(linhasDeLuz(T, N, hm.e, segmentos([[-a, y - b, 0.004], [a, y - b, 0.004], [a, y + b, 0.004], [-a, y + b, 0.004]], { largura: 0.03, banho: 0.34, forca: 0.75, normal: [0, 0, 1], fechado: true, sala: o.sala || 0 }), { perfil: 0 }));
    const tela = new T.Mesh(
      new T.PlaneGeometry(w - 0.012, h - 0.012),
      holo(
        T, N, hm.e,
        `varying vec2 vS;void main(){vS=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        `varying vec2 vS;uniform sampler2D uMapa;${GLSL}void main(){vec4 m=texture2D(uMapa,vS);float v=vS.y-(1.2-mod(uT*.3,1.8));float x=uE.z*(v>0.?exp(-v*10.):0.)*.22;
          gl_FragColor=vec4((m.rgb*m.a*1.3+LED*x)*(1.+uE.w*.3*sin(uT*6.283))*uGanho,0.);}`,
        { uMapa: { value: Q.mapa } },
      ),
    );
    tela.position.set(0, y, 0.0645);
    tela.renderOrder = 13;
    group.add(tela);
    let chave = "";
    function dados(d) {
      const k = JSON.stringify([d.equipe, Math.floor(Date.now() / 60000)]);
      if (k === chave) return;
      chave = k;
      Q.ctx.clearRect(0, 0, Q.w, Q.h);
      desenhaEquipe(Q.ctx, 70, 54, Q.w - 140, Q.h - 100, (d.equipe || []).slice(0, 12), true);
      Q.mapa.needsUpdate = true;
    }
    dados(o.dados || {});
    return { group, dados, espaco: { painel: [w, h, 0.065], centroY: y, leitura: "nomes legíveis até 7 m" }, update(t, estado, d) { hm.passo(t, estado); if (d) dados(d); } };
  };

  /* Projetor do JARVIS: disco de vidro preto com anel azul e cone de projeção. raio 0,40 / 0,50 / 0,80. */
  raiz.Tecnologia.projetorJarvis = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      r = o.raio ?? 0.8,
      h = o.altura ?? (r > 0.6 ? 0.175 : 0.1),
      topo = o.projecao ?? 2.15,
      mt = new Montador(T),
      liga = { value: 1 };
    group.name = "projetorJarvis";
    mt.add("grafite", torno(T, [[r, 0], [r, h * 0.7], [r - 0.02, h], [r * 0.9, h]], 72));
    mt.add("preto", torno(T, [[r * 0.9, h], [r * 0.6, h - 0.004], [0.001, h - 0.006]], 72));
    mt.luz(coroa(T, r * 0.9, r * 0.915, 72), "azul", 2.2, 0, h + 0.001, 0, 0, 0, 0, 0);
    mt.luz(coroa(T, r * 0.55, r * 0.558, 72), "azul", 1.3, 0, h, 0, 0, 0, 0, 0);
    mt.luz(torno(T, [[r + 0.001, h * 0.2], [r + 0.001, h * 0.2 + 0.012]], 72), "azul", 1.8, 0, 0, 0, 0, 0, 0, 0);
    mt.fechar(group, M, matLuz(T, N, hm.e));
    // Anéis de pouso: no disco e no chão em volta. Fecham para o centro quando ele chega, abrem quando ele sai.
    const pouso = { value: 0 },
      sent = { value: -1 },
      rp = new T.Group();
    const mr = holo(T, N, hm.e, `varying float vR,vA;void main(){vR=length(position.xz);vA=atan(position.x,position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `varying float vR,vA;uniform float uPouso,uSent,uRaio;uniform float uLiga;${GLSL}void main(){float q=vR/uRaio,w=fwidth(q)*1.3;float fora=step(1.,q),some=1.-smoothstep(1.2,1.72,q);
        float an=0.;for(int i=0;i<3;i++){float c=.62+float(i)*.36+(i==0?-.18:0.);an+=(1.-smoothstep(.006,.006+w,abs(q-c)))*(i==0?.8:.5);}
        float tr=step(.5,fract(vA/6.2832*24.))*(1.-smoothstep(.012,.012+w,abs(q-1.16)));
        float o=exp(-pow((fract(q*1.1-uT*.8*uSent)-.5)*9.,2.))*uPouso;
        gl_FragColor=vec4(vec3(.058,.491,1.)*(an*.8+tr*.7+o*.45+fora*.05)*some*uLiga*(.55+.45*nivel(0.)+uPouso*.5)*uGanho,0.);}`,
      { uLiga: liga, uPouso: pouso, uSent: sent, uRaio: { value: r } });
    for (const [a, b, y] of [[0.02, r * 0.89, h + 0.003], [r * 1.005, r * 1.72, 0.006]]) {
      const m = new T.Mesh(coroa(T, a, b, 72), mr);
      m.position.y = y;
      m.renderOrder = 5;
      rp.add(m);
    }
    group.add(rp);
    if (o.holograma) {
    const cone = new T.Mesh(
      new T.CylinderGeometry(r * 0.86, r * 0.56, topo, 64, 1, true).translate(0, topo / 2 + h, 0),
      holo(
        T, N, hm.e,
        `varying vec2 vS;varying float vF;void main(){vS=uv;vec4 c=modelViewMatrix*vec4(position,1.);vF=abs(dot(normalize(normalMatrix*normal),normalize(-c.xyz)));gl_Position=projectionMatrix*c;}`,
        `varying vec2 vS;varying float vF;uniform float uLiga;${GLSL}void main(){float y=vS.y;float r=pow(.5+.5*sin(vS.x*6.2832*24.+sin(uT*.7+vS.x*31.)*2.),6.)*.5+.3;
          float an=exp(-pow((y-fract(uT*.16))*26.,2.))*.5+exp(-pow((y-fract(uT*.16+.5))*26.,2.))*.35;
          gl_FragColor=vec4(vec3(.058,.491,1.)*(r*pow(1.-y,1.6)*.34+an*(1.-y)*.5)*pow(vF,1.5)*uLiga*uGanho,0.);}`,
        { uLiga: liga }, { side: T.DoubleSide },
      ),
    );
    cone.renderOrder = 12;
    group.add(cone);
    }
    return {
      group,
      piso: h,
      espaco: { disco: [r * 2, h, r * 2], aneisNoChao: +(r * 3.44).toFixed(2), alturaLivre: "3,00 m para pousar" },
      luzes: [{ tipo: "ponto", pos: [0, 0.5, 0], cor: 0x44baff, intensidade: 2, alcance: 2.5 }],
      // d.pousando: true ao chegar, "sair" ao decolar. d.ligado: false apaga.
      update(t, estado, d) {
        const dt = hm.passo(t, estado),
          k = 1 - Math.exp(-dt * 4);
        liga.value += ((d?.ligado === false ? 0 : 1) - liga.value) * k;
        pouso.value += ((d?.pousando ? 1 : 0) - pouso.value) * k;
        if (d?.pousando) sent.value = d.pousando === "sair" ? 1 : -1;
      },
    };
  };
  raiz.Tecnologia.baseJarvis = raiz.Tecnologia.projetorJarvis;
  // Opcional: holograma azul para o JARVIS aparecer longe do corpo (o corpo dele é armadura sólida) (malha comum ou com esqueleto).
  raiz.Tecnologia.materialJarvis = function (THREE, cor = COR.azul) {
    const T = THREE,
      N = nucleo(T);
    return new T.ShaderMaterial({
      uniforms: { uT: N.u.uT, uGanho: N.u.uGanho, uCor: { value: new T.Color().setRGB(...cor) }, uVoz: { value: 0 } },
      transparent: true,
      depthWrite: true,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        varying vec3 vN,vV;varying float vY;
        void main(){
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec4 p=modelViewMatrix*vec4(transformed,1.);vN=normalMatrix*objectNormal;vV=-p.xyz;vY=(modelMatrix*vec4(transformed,1.)).y;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 vN,vV;varying float vY;uniform float uT,uGanho,uVoz;uniform vec3 uCor;
        void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float f=1.-abs(dot(n,normalize(vV)));float luz=.35+.65*max(0.,n.y*.6+n.z*.55+.2);
          float l=.82+.18*sin(vY*420.-uT*3.);float s=exp(-pow((fract(vY*.42-uT*.21)-.5)*22.,2.));
          vec3 c=uCor*(luz*.34+pow(f,2.2)*1.5+s*.35)*l*(1.+uVoz*.7)+vec3(.55,.8,1.)*pow(f,6.)*.6;gl_FragColor=vec4(c*uGanho,.55+.3*f);}`,
    });
  };
  /* Converte planta.json da arquitetura para o que as telas e a maquete usam. */
  raiz.Tecnologia.casaDaPlanta = function (planta, atual = "T") {
    const curto = { S: "Subsolo", T: "Térreo", 1: "1º", 2: "2º", 3: "3º", 4: "Cobertura" },
      ordem = ["S", "T", "1", "2", "3", "4"];
    return {
      atual,
      niveis: ordem.filter((i) => planta.niveis[i]).map((i) => {
        const n = planta.niveis[i];
        return {
          id: i,
          nome: n.nome,
          curto: curto[i],
          y: n.y,
          pe: n.pe_direito,
          borda: n.laje.borda,
          salas: n.comodos.map((c) => {
            let p = c.poligono || c.poly;
            if (!p && c.setor) {
              const { t0, t1, r0 = 0, r1 } = c.setor,
                k = Math.max(3, Math.ceil(Math.abs(t1 - t0) / 6)),
                g = PI / 180,
                f = (r, a, b) => Array.from({ length: k + 1 }, (_, j) => [r * Math.sin((a + ((b - a) * j) / k) * g), r * Math.cos((a + ((b - a) * j) / k) * g)]);
              p = r0 > 0.1 ? [...f(r1, t0, t1), ...f(r0, t1, t0)] : f(r1, t0, t1);
            }
            return { id: c.id, nome: c.nome, poly: p || [] };
          }).filter((s) => s.poly.length),
        };
      }),
    };
  };
  Object.assign(raiz.Tecnologia._, { desenhaVeredito, desenhaCasa, trabalha, CLARO, MEIO, VERM, FRACO });
})(window);
/* Pele tecnológica da casa: fios de LED, portas, lâminas de nogueira, elevador, olhos e vidro que escurece. */
(function (raiz) {
  "use strict";
  const { PI, TAU, lim, mis, suave, acaso, nucleo, humor, GLSL, materiais, Montador, matLuz, juntar, bloco, prisma, torno, coroa, aro, linhasDeLuz, segmentos, arco, holo } = raiz.Tecnologia._;
  const G = PI / 180,
    fora = (p, q) => [p[0] + q[0], 0, p[2] + q[2]];

  // Curva fechada em que a onda chega pelos dois lados, partindo do ponto mais perto do Ultron.
  function contorno(pts, o) {
    const { origem = [0, 5.6], inicio = 0, normal = fora } = o,
      n = pts.length,
      L = pts.map((p, i) => Math.hypot(pts[(i + 1) % n][0] - p[0], pts[(i + 1) % n][2] - p[2])),
      total = L.reduce((a, b) => a + b, 0);
    let k0 = 0,
      m = 1e9;
    pts.forEach((p, i) => {
      const d = Math.hypot(p[0] - origem[0], p[2] - origem[1]);
      if (d < m) (m = d), (k0 = i);
    });
    const out = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[(k0 + i) % n],
        b = pts[(k0 + i + 1) % n],
        l = L[(k0 + i) % n];
      if (l > 1e-3) {
        const sa = Math.min(s, total - s),
          sb = Math.min(s + l, total - s - l);
        out.push({ a, b, n: normal(a, b), w: o.largura ?? 0.012, r: o.banho ?? 0.16, f: o.forca ?? 1, s: inicio + m + (sb >= sa ? sa : sa), ca: 0, cb: 0, sala: o.sala || 0, cor: 0, dir: sb >= sa ? 0 : 1 });
      }
      s += l;
    }
    return out;
  }

  /* Rede de LED da casa inteira em um desenho.
     planta: planta.json da arquitetura. extras: listas de { pontos, normal, largura, banho, forca, sala, inicio }. */
  raiz.Tecnologia.redeLED = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      group = new T.Group(),
      s = [],
      pl = o.planta,
      so = o.niveis; // opcional: monta só estes níveis
    group.name = "redeLED";
    if (pl) {
      const ids = ["T", "1", "2", "3", "4"].filter((i) => pl.niveis[i] && (!so || so.includes(i)));
      for (const i of ids) {
        const n = pl.niveis[i],
          sobe = Math.max(0, n.y) * 0.9;
        // Borda de laje: fio contínuo na pingadeira, 0,40 m abaixo do piso (laje constante de 0,45 m).
        s.push(...contorno(n.laje.borda.map(([x, z]) => [x, n.y - 0.4, z]), { largura: 0.012, banho: 0.13, forca: 0.8, inicio: sobe }));
        // Testeira do vazio, voltada para o planeta.
        if (i !== "T") s.push(...contorno(arco(8, 0, TAU, 120, n.y - 0.1).slice(0, -1), { largura: 0.012, banho: 0.16, forca: 0.9, inicio: sobe, normal: (p, q) => [-p[0] - q[0], 0, -p[2] - q[2]] }));
      }
      const f = pl.escada_fita;
      if (f && !o.semEscada)
        for (const l of f.lances) {
          if (so && !so.includes(l.de)) continue;
          const y0 = pl.niveis[l.de].y,
            n = l.espelhos,
            p1 = Math.round((n * (l.tm0 - l.t0)) / (l.tm0 - l.t0 + l.t1 - l.tm1)),
            ang = (k) => (k <= p1 ? mis(l.t0, l.tm0, k / p1) : mis(l.tm1, l.t1, (k - p1) / (n - p1))) * G,
            cor = [];
          for (let k = 0; k <= n; k++) {
            const a = ang(k),
              y = y0 + l.h * k;
            // 0,90 m acima do bocel; no patamar o fio segue a curva, em nível.
            const mao = (b) => cor.push([(f.r_interno + 0.05) * Math.sin(b), y0 + l.h * Math.min(k + 1, n) + 0.9, (f.r_interno + 0.05) * Math.cos(b)]);
            mao(a);
            if (k === p1) for (const q of [1 / 3, 2 / 3, 1]) mao(mis(l.tm0, l.tm1, q) * G);
            if (k === n) continue;
            // Sob o bocel: a luz cai no degrau de baixo.
            const p = (r) => [r * Math.sin(a), y + l.h - 0.045, r * Math.cos(a)];
            s.push(...segmentos([p(f.r_interno + 0.12), p(f.r_externo - 0.12)], { largura: 0.006, banho: 0.1, forca: 0.55, normal: [-Math.cos(a), 0, Math.sin(a)], inicio: 8 + y * 0.9 }));
          }
          s.push(...segmentos(cor, { largura: 0.008, banho: 0.07, forca: 0.9, inicio: 8 + y0 * 0.9, normal: (p, q) => [-p[0] - q[0], 0, -p[2] - q[2]] }));
        }
      // Eixo cerimonial: dois fios no piso, da porta até o vazio.
      if (!so || so.includes("T")) for (const x of [-1.2, 1.2]) s.push(...segmentos([[x, 0.004, -6.4], [x, 0.004, -12.6], [x, 0.004, -18.8]], { largura: 0.012, banho: 0.2, forca: 0.8, normal: [0, 1, 0], inicio: 12 }));
      const h = pl.heliponto;
      if (h && (!so || so.includes("4"))) s.push(...contorno(arco(h.r - 0.5, 0, TAU, 72, h.y + 0.006, h.x, h.z).slice(0, -1), { largura: 0.05, banho: 0.35, forca: 0.8, inicio: 24, normal: () => [0, 1, 0] }));
    }
    for (const e of o.extras || []) s.push(...(e.contorno ? contorno(e.pontos, e) : segmentos(e.pontos, e)));
    const m = linhasDeLuz(T, N, hm.e, s);
    group.add(m);
    return {
      group,
      segmentos: s.length,
      espaco: { fio: "6 a 12 mm, embutido, saliência 0" },
      brilho: (v) => (m.material.uniforms.uBrilho.value = v), // dia 0,6; noite 1
      update(t, estado, d) {
        hm.passo(t, estado);
        if (d?.noite != null) m.material.uniforms.uBrilho.value += ((d.noite ? 1 : 0.6) - m.material.uniforms.uBrilho.value) * 0.03;
      },
    };
  };
  // Atalhos para extras. Guarda-corpo: fio sob o corrimão. Rodapé: junto ao piso, rente à parede.
  raiz.Tecnologia.fio = {
    guardaCorpo: (pontos, o = {}) => ({ pontos: pontos.map(([x, y, z]) => [x, y + (o.altura ?? 1.06), z]), largura: 0.008, banho: 0.07, forca: 0.7, normal: o.normal || ((p, q) => [-(q[2] - p[2]), 0, q[0] - p[0]]), ...o }),
    rodape: (pontos, normal, o = {}) => ({ pontos: pontos.map(([x, y, z]) => [x, y + 0.05, z]), largura: 0.008, banho: 0.16, forca: 0.4, normal, ...o }),
    degrau: (a, b, normal, o = {}) => ({ pontos: [a, b], largura: 0.006, banho: 0.1, forca: 0.55, normal, ...o }),
    eixo: (pontos, o = {}) => ({ pontos, largura: 0.012, banho: 0.2, forca: 0.8, normal: [0, 1, 0], ...o }),
    arco,
  };

  // Barras retas de qualquer tamanho em um único InstancedMesh.
  function barras(T, lista, material) {
    const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), material, lista.length),
      q = new T.Quaternion(),
      E = new T.Euler(),
      a = new T.Matrix4();
    lista.forEach(([x, y, z, w, h, d, ry = 0], i) => m.setMatrixAt(i, a.compose(new T.Vector3(x, y, z), q.setFromEuler(E.set(0, ry, 0)), new T.Vector3(w, h, d))));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }

  /* Portas de vidro de correr. lista: [{ x, y, z, yaw, larg:1, alt:2.4, sala }] ; yaw = direção da normal, em radianos.
     Folha simples até 1,2 m; dupla acima disso. Abrem sozinhas para quem está em nucleo.gente(). */
  raiz.Tecnologia.portas = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      P = (o.lista || []).map((p) => ({ y: 0, yaw: 0, larg: 1, alt: 2.4, sala: 0, ...p, abre: 0, alvo: 0 })),
      quad = [],
      fios = [],
      folhas = [];
    group.name = "portas";
    P.forEach((p, k) => {
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw),
        em = (x, y, z) => [p.x + x * c + z * s, p.y + y, p.z - x * s + z * c],
        W = p.larg / 2,
        barra = (x, y, z, w, h, d) => quad.push([...em(x, y, z), w, h, d, p.yaw]);
      barra(-W - 0.03, p.alt / 2, 0, 0.06, p.alt, 0.14);
      barra(W + 0.03, p.alt / 2, 0, 0.06, p.alt, 0.14);
      barra(0, p.alt + 0.05, 0, p.larg + 0.12, 0.1, 0.14);
      barra(0, 0.003, 0, p.larg, 0.006, 0.1);
      for (const l of [1, -1])
        fios.push(...segmentos([em(-W - 0.012, 0.02, l * 0.071), em(-W - 0.012, p.alt + 0.012, l * 0.071), em(W + 0.012, p.alt + 0.012, l * 0.071), em(W + 0.012, 0.02, l * 0.071)], { largura: 0.006, banho: 0.08, forca: 0.75, normal: [s * l, 0, c * l], sala: p.sala }));
      if (p.larg > 1.25) for (const l of [-1, 1]) folhas.push({ p, em, x: (l * W) / 2, w: W - 0.004, vai: l * (W - 0.05) });
      else folhas.push({ p, em, x: 0, w: p.larg + 0.02, vai: p.larg - 0.06 });
    });
    if (!P.length) return { group, update() {}, abertura: () => 0, espaco: {} };
    group.add(barras(T, quad, M.grafite));
    const vidro = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), M.vidro, folhas.length),
      bor = new T.BoxGeometry(1, 1, 1),
      guia = new T.InstancedMesh(bor, matLuz(T, N, hm.e), folhas.length),
      puxa = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), M.aco, folhas.length);
    bor.setAttribute("aCor", new T.Float32BufferAttribute(new Float32Array(72).map((_, i) => [1, 0.016, 0.026][i % 3] * 1.7), 3));
    bor.setAttribute("aPar", new T.Float32BufferAttribute(new Float32Array(48).map((_, i) => (i % 2 ? 0 : 1)), 2));
    // InstancedMesh em ShaderMaterial próprio precisa ler a matriz da instância.
    guia.material.vertexShader = guia.material.vertexShader.replace("vec4(position,1.)", "instanceMatrix*vec4(position,1.)").replace("normalMatrix*normal", "normalMatrix*mat3(instanceMatrix)*normal");
    vidro.renderOrder = 3;
    for (const m of [vidro, guia, puxa]) (m.frustumCulled = false), group.add(m);
    group.add(linhasDeLuz(T, N, hm.e, fios));
    const m4 = new T.Matrix4(),
      q = new T.Quaternion(),
      E = new T.Euler(),
      v = new T.Vector3(),
      e = new T.Vector3();
    function poe(i) {
      const f = folhas[i],
        k = f.p.abre,
        a = k * k * (3 - 2 * k),
        x = f.x + f.vai * a;
      q.setFromEuler(E.set(0, f.p.yaw, 0));
      const mx = (dx, y, z, w, h, d) => m4.compose(v.set(...f.em(x + dx, y, z)), q, e.set(w, h, d));
      vidro.setMatrixAt(i, mx(0, f.p.alt / 2, 0, f.w, f.p.alt - 0.012, 0.012));
      const b = -Math.sign(f.vai) * (f.w / 2 - 0.004);
      guia.setMatrixAt(i, mx(b, f.p.alt / 2, 0, 0.004, f.p.alt - 0.02, 0.0125));
      puxa.setMatrixAt(i, mx(b + Math.sign(f.vai) * 0.075, 1.05, 0, 0.018, 0.5, 0.06));
    }
    folhas.forEach((_, i) => poe(i));
    let antes = 0;
    return {
      group,
      lista: P,
      abertura: (i) => P[i].abre,
      espaco: { porta: P[0] && [P[0].larg, P[0].alt], batente: 0.06, espessura: 0.14, bolso: "a folha recolhe para o lado: deixar largura livre igual à da folha" },
      update(t, estado, d) {
        const dt = hm.passo(t, estado);
        antes = t;
        let mexeu = false;
        for (const p of P) {
          p.alvo = p.trava ? 0 : p.aberta ? 1 : 0;
          if (!p.trava && !p.alvo)
            for (const g of N.u.uGente.value) {
              if (!g.w || Math.abs(g.y - p.y) > 1.4) continue;
              if (Math.hypot(g.x - p.x, g.z - p.z) < 1.9) p.alvo = 1;
            }
          const a = p.abre;
          p.abre = lim(a + (p.alvo ? dt / 0.55 : -dt / 0.8));
          p.mexe = p.abre !== a;
          mexeu ||= p.mexe;
        }
        if (!mexeu) return;
        folhas.forEach((f, i) => f.p.mexe && poe(i));
        for (const m of [vidro, guia, puxa]) m.instanceMatrix.needsUpdate = true;
      },
    };
  };
  raiz.Tecnologia.portasDaPlanta = (planta, nivel) =>
    Object.entries(planta.niveis).filter(([i]) => nivel == null || i === nivel).flatMap(([i, n]) =>
      n.aberturas.filter((a) => a.tipo === "correr").map((a) => ({ id: a.id, nivel: i, x: a.x, y: n.y, z: a.z, yaw: a.yaw * G, larg: a.larg, alt: a.alt })));

  /* Lâminas verticais de nogueira. Uma peça, vários grupos, um desenho de madeira e um de aço.
     grupos: [{ id, arco:{r,t0,t1} (graus) | ini:[x,z], ate:[x,z], y, altura, largura:0.28, passo:0.34, fechado:0, aberto:PI/2, onda:0.9 }]
     abrir(id, 0..1): 0 = lâminas alinhadas à fachada (fechado), 1 = perpendiculares (vista livre). A onda corre do centro para as pontas. */
  raiz.Tecnologia.laminas = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      madeira = o.madeira || new T.MeshStandardMaterial({ color: 0x6b4630, roughness: 0.55 }),
      L = [],
      trilhos = [],
      fios = [];
    group.name = "laminas";
    const grupos = (o.grupos || []).map((g) => ({ largura: 0.28, passo: 0.34, espessura: 0.045, onda: 0.9, fechado: 0, aberto: PI / 2, y: 0, ...g, k: g.inicio ?? 0, alvo: g.inicio ?? 0, desde: -99, de: g.inicio ?? 0 }));
    for (const g of grupos) {
      const pts = [];
      if (g.arco) {
        const { r, t0, t1 } = g.arco,
          comp = r * (t1 - t0) * G,
          n = Math.max(1, Math.round(comp / g.passo));
        for (let i = 0; i < n; i++) {
          const a = (t0 + ((t1 - t0) * (i + 0.5)) / n) * G;
          pts.push([r * Math.sin(a), r * Math.cos(a), a]);
        }
        const c = arco(r, t0 * G, t1 * G, Math.ceil((t1 - t0) / 4));
        for (let i = 0; i + 1 < c.length; i++) trilhos.push([c[i], c[i + 1], g]);
      } else {
        const [ax, az] = g.ini,
          [bx, bz] = g.ate,
          comp = Math.hypot(bx - ax, bz - az),
          n = Math.max(1, Math.round(comp / g.passo)),
          yaw = Math.atan2(-(bz - az), bx - ax);
        for (let i = 0; i < n; i++) pts.push([mis(ax, bx, (i + 0.5) / n), mis(az, bz, (i + 0.5) / n), yaw]);
        trilhos.push([[ax, 0, az], [bx, 0, bz], g]);
      }
      pts.forEach(([x, z, a], i) => L.push({ g, x, z, a, atraso: Math.abs((i + 0.5) / pts.length - 0.5) * 2 }));
    }
    // Seção em amêndoa: 12 lados, borda fina.
    const f = new T.Shape(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU; return new T.Vector2(0.5 * Math.cos(a), 0.5 * Math.sin(a) * (1 - 0.35 * Math.cos(a) ** 2)); })),
      geo = new T.ExtrudeGeometry(f, { depth: 1, bevelEnabled: false }).rotateX(-PI / 2);
    {
      // UV em metros: veio ao longo da lâmina.
      const u = geo.attributes.uv,
        P = geo.attributes.position;
      for (let i = 0; i < u.count; i++) u.setXY(i, P.getX(i) * 0.3 + 0.5, P.getY(i) * 2.2);
    }
    const mad = new T.InstancedMesh(geo, madeira, L.length),
      eixo = new T.InstancedMesh(new T.CylinderGeometry(0.011, 0.011, 1, 8), M.aco, L.length * 2),
      barr = [];
    mad.castShadow = mad.receiveShadow = true;
    for (const [a, b, g] of trilhos) {
      const x = (a[0] + b[0]) / 2,
        z = (a[2] + b[2]) / 2,
        l = Math.hypot(b[0] - a[0], b[2] - a[2]) + 0.004,
        ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
      barr.push([x, g.y + 0.02, z, l, 0.04, 0.07, ry], [x, g.y + g.altura - 0.02, z, l, 0.04, 0.07, ry]);
      if (g.led) fios.push(...segmentos([[a[0], g.y + g.altura - 0.041, a[2]], [b[0], g.y + g.altura - 0.041, b[2]]], { largura: 0.008, banho: 0.16, forca: 0.5, normal: [0, -1, 0], sala: g.sala || 0 }));
    }
    for (const m of [mad, eixo]) (m.frustumCulled = false), group.add(m);
    if (barr.length) group.add(barras(T, barr, M.grafite));
    if (fios.length) group.add(linhasDeLuz(T, N, hm.e, fios));
    const m4 = new T.Matrix4(),
      q = new T.Quaternion(),
      E = new T.Euler(),
      v = new T.Vector3(),
      e = new T.Vector3();
    function poe(i, k) {
      const l = L[i],
        g = l.g;
      m4.compose(v.set(l.x, g.y + 0.06, l.z), q.setFromEuler(E.set(0, l.a + mis(g.fechado, g.aberto, k), 0)), e.set(g.largura, g.altura - 0.12, g.espessura));
      mad.setMatrixAt(i, m4);
    }
    L.forEach((l, i) => {
      poe(i, l.g.k);
      for (const [j, y] of [[0, l.g.y + 0.05], [1, l.g.y + l.g.altura - 0.05]]) eixo.setMatrixAt(i * 2 + j, m4.compose(v.set(l.x, y, l.z), q.identity(), e.set(1, 0.05, 1)));
      l.k = l.g.k;
    });
    let agora = 0;
    return {
      group,
      grupos,
      abrir(id, k) {
        for (const g of grupos) if ((id == null || g.id === id) && Math.abs(g.alvo - k) > 0.001) (g.alvo = k), (g.desde = agora), L.forEach((l) => l.g === g && (l.de = l.k));
      },
      // Poente: quanto mais baixo o sol, mais as lâminas fecham. elevacao em graus.
      sol(id, elevacao) {
        this.abrir(id, Math.round(suave((elevacao - 2) / 22) * 20) / 20);
      },
      espaco: { lamina: "0,28 x 0,045 m, eixo a cada 0,34 m", giroLivre: "raio 0,14 m para cada lado do eixo" },
      update(t, estado, d) {
        agora = t;
        hm.passo(t, estado);
        let mexeu = false;
        L.forEach((l, i) => {
          const g = l.g;
          if (l.k === g.alvo) return;
          const x = lim((t - g.desde - l.atraso * g.onda) / 1.6);
          l.k = x >= 1 ? g.alvo : mis(l.de ?? l.k, g.alvo, suave(x));
          poe(i, l.k);
          mexeu = true;
        });
        if (mexeu) mad.instanceMatrix.needsUpdate = true;
      },
    };
  };

  /* Elevador panorâmico: tambor de vidro. paradas: cotas dos pisos. abre: direção da porta, em radianos. */
  raiz.Tecnologia.elevador = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      cab = new T.Group(),
      R = o.raio ?? 1.05,
      ps = o.paradas || [-5.4, 0, 5.4, 9.9, 14.4, 18.9],
      topo = ps.at(-1) + 2.9,
      base = ps[0],
      abre = o.abre ?? 0,
      vao = Math.asin(0.55 / R) + 0.04,
      mt = new Montador(T),
      mc = new Montador(T),
      fios = [],
      fc = [];
    group.name = "elevador";
    group.add(cab);
    // Três montantes de aço e um trilho com fio de luz; vidro só entre eles, sem tapar o vão das portas.
    for (const a of [PI, PI - 1.15, PI + 1.15]) mt.add(a === PI ? "grafite" : "aco", bloco(T, a === PI ? 0.16 : 0.05, topo - base, a === PI ? 0.09 : 0.05, 0.01), Math.sin(a + abre) * R, (topo + base) / 2, Math.cos(a + abre) * R, a + abre);
    for (const s of [-1, 1]) mt.add("grafite", bloco(T, 0.045, topo - base, 0.07, 0.008), Math.sin(abre + s * vao) * R, (topo + base) / 2, Math.cos(abre + s * vao) * R, abre + s * vao);
    const tubo = new T.CylinderGeometry(R, R, topo - base, 48, 1, true, abre + vao, TAU - 2 * vao);
    mt.add("vidro", tubo, 0, (topo + base) / 2, 0);
    ps.forEach((y) => {
      // Aro em cada piso e verga sobre a porta.
      mt.add("grafite", aro(T, R + 0.005, 0.028, 72, 5), 0, y - 0.03, 0);
      mt.add("grafite", new T.CylinderGeometry(R + 0.01, R + 0.01, 0.12, 14, 1, true, abre - vao, 2 * vao), 0, y + 2.2, 0);
      fios.push(...contorno(arco(R + 0.036, 0, TAU, 48, y - 0.03).slice(0, -1), { largura: 0.008, banho: 0.1, forca: 0.75, inicio: 10 + Math.max(0, y) }));
    });
    fios.push(...segmentos([[Math.sin(PI + abre) * (R - 0.048), base, Math.cos(PI + abre) * (R - 0.048)], [Math.sin(PI + abre) * (R - 0.048), topo, Math.cos(PI + abre) * (R - 0.048)]], { largura: 0.01, banho: 0.05, forca: 0.6, normal: [Math.sin(abre), 0, Math.cos(abre)], inicio: 6 }));
    // Cabine: piso, teto claro e guarda de vidro.
    const r = R - 0.09,
      hc = 2.36;
    mc.add("preto", new T.CylinderGeometry(r, r, 0.06, 48), 0, -0.03, 0);
    mc.add("grafite", torno(T, [[r, hc], [r, hc + 0.12], [r * 0.7, hc + 0.2], [0.001, hc + 0.2]], 48));
    mc.add("claro", new T.CircleGeometry(r, 48).rotateX(PI / 2), 0, hc - 0.001, 0);
    mc.add("vidro", new T.CylinderGeometry(r, r, hc, 40, 1, true, abre + vao + 0.1, TAU - 2 * vao - 0.2), 0, hc / 2, 0);
    mc.add("aco", new T.TorusGeometry(r - 0.03, 0.014, 6, 40, TAU - 2 * vao - 0.8).rotateX(PI / 2).rotateY(PI / 2 - (abre + vao + 0.4) + 0), 0, 0.95, 0);
    mc.luz(coroa(T, r * 0.62, r * 0.7, 48).rotateX(PI), "quente", 2.4, 0, hc - 0.004, 0, 0, 0, 0, 0, 0);
    fc.push(...contorno(arco(r + 0.002, 0, TAU, 48, -0.03).slice(0, -1), { largura: 0.014, banho: 0.12, forca: 1.1 }));
    mt.fechar(group, M);
    mc.fechar(cab, M, matLuz(T, N, hm.e));
    group.add(linhasDeLuz(T, N, hm.e, fios));
    cab.add(linhasDeLuz(T, N, hm.e, fc));
    // Folhas curvas: uma por parada (InstancedMesh), giram para trás do vidro.
    const gf = new T.CylinderGeometry(R - 0.035, R - 0.035, 2.14, 10, 1, true, -vao / 1, vao),
      fol = new T.InstancedMesh(gf, M.vidro, ps.length * 2),
      m4 = new T.Matrix4(),
      ab = ps.map(() => 0);
    fol.frustumCulled = false;
    fol.renderOrder = 3;
    group.add(fol);
    const poe = (i) => {
      const k = suave(ab[i]);
      for (const s of [0, 1]) fol.setMatrixAt(i * 2 + s, m4.makeRotationY(abre + (s ? vao + k * vao * 0.96 : -k * vao * 0.96)).setPosition(0, ps[i] + 1.07, 0));
      fol.instanceMatrix.needsUpdate = true;
    };
    ps.forEach((_, i) => poe(i));
    let y = ps[o.inicio ?? 1],
      vel = 0,
      alvo = o.inicio ?? 1;
    cab.position.y = y;
    return {
      group,
      cabine: cab,
      ir: (i) => (alvo = i),
      seguir: (v) => ((y = v), (vel = 0)),
      parado: () => Math.abs(y - ps[alvo]) < 0.004,
      porta: (i) => ab[i],
      espaco: { tambor: [R * 2 + 0.08, "da cota mais baixa até 2,90 m acima da última", R * 2 + 0.08], cabine: +(r * 2).toFixed(2), porta: [1.1, 2.1] },
      luzes: [{ tipo: "ponto", pos: "dentro da cabine, y +2,2", cor: 0xffc896, intensidade: 5, alcance: 3 }],
      update(t, estado, d) {
        const dt = hm.passo(t, estado),
          fechadas = ab.every((a) => a < 0.02),
          falta = ps[alvo] - y;
        if (Math.abs(falta) > 0.003 && fechadas) {
          // Partida e chegada suaves, 2,2 m/s no meio.
          const v = Math.min(2.2, Math.sqrt(2 * 1.1 * Math.abs(falta)) + 0.02);
          vel += lim(Math.sign(falta) * v - vel, -1.3 * dt, 1.3 * dt);
          y += Math.abs(vel * dt) > Math.abs(falta) ? falta : vel * dt;
        } else if (Math.abs(falta) <= 0.003) (vel = 0), (y = ps[alvo]);
        cab.position.y = y;
        ab.forEach((a, i) => {
          const n = lim(a + (i === alvo && y === ps[i] ? dt / 0.9 : -dt / 0.8));
          if (n !== a) (ab[i] = n), poe(i);
        });
      },
    };
  };

  /* Olhos do Ultron: sensores de parede que acompanham quem passa. lista: [{ x,y,z, normal:[nx,ny,nz] }] ; Ø 0,15 m. */
  raiz.Tecnologia.olhos = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      L = (o.lista || []).map((p, i) => ({ ...p, q: new T.Quaternion(), n: new T.Vector3(...p.normal).normalize(), p: new T.Vector3(p.x, p.y, p.z), dir: new T.Vector3(...p.normal).normalize(), i })),
      n = L.length;
    group.name = "olhos";
    if (!n) return { group, update() {}, espaco: {} };
    const caixa = new T.InstancedMesh(torno(T, [[0.075, 0], [0.075, 0.012], [0.068, 0.02], [0.05, 0.02], [0.046, 0.008], [0.046, 0]], 20).rotateX(PI / 2), M.grafite, n);
    const g = new T.SphereGeometry(0.042, 18, 12);
    g.setAttribute("aK", new T.InstancedBufferAttribute(new Float32Array(n), 1));
    const olho = new T.InstancedMesh(
      g,
      new T.ShaderMaterial({
        uniforms: { ...N.u, uE: { value: hm.e } },
        vertexShader: `attribute float aK;varying vec3 vD,vN,vV;varying float vK;void main(){vD=normalize(position);vK=aK;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalMatrix*mat3(instanceMatrix)*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}`,
        fragmentShader: `varying vec3 vD,vN,vV;varying float vK;${GLSL}void main(){float a=acos(clamp(vD.z,-1.,1.)),an=atan(vD.y,vD.x),n=nivel(vK*9.);
          float pup=mix(.17,.11,vK)-.03*uE.z,iris=smoothstep(.62,.58,a)*smoothstep(pup,pup+.04,a);float raio=.6+.4*sin(an*22.)*sin(an*9.+1.);
          float arco=(1.-smoothstep(.015,.04,abs(a-.74)))*step(.35,abs(sin(an+uT*.4)));
          float brilho=pow(max(0.,dot(reflect(-normalize(vV),normalize(vN)),normalize(vec3(.3,.8,.5)))),60.);
          vec3 c=vec3(.006)+LED*(iris*raio*(.9+1.3*vK)+arco*.7)*(.45+n)+ROSA*(1.-smoothstep(pup*.35,pup*.55,a))*(1.1+vK)+brilho*.5;gl_FragColor=vec4(c*mix(1.,uGanho,.7),1.);}`,
      }),
      n,
    );
    const um = new T.Vector3(1, 1, 1),
      Z = new T.Vector3(0, 0, 1),
      m4 = new T.Matrix4(),
      q = new T.Quaternion(),
      a = new T.Vector3(),
      b = new T.Vector3();
    L.forEach((s, i) => {
      s.base = q.clone().setFromUnitVectors(Z, s.n).clone();
      caixa.setMatrixAt(i, m4.compose(s.p, s.base, um));
    });
    for (const m of [caixa, olho]) (m.frustumCulled = false), group.add(m);
    return {
      group,
      espaco: { sensor: "Ø 0,15 m, saliência 0,045 m, altura sugerida 2,30 m" },
      update(t, estado, d) {
        const dt = hm.passo(t, estado),
          k = 1 - Math.exp(-dt * 6);
        L.forEach((s, i) => {
          let m = 49,
            v = 0;
          a.copy(s.n);
          for (const p of N.u.uGente.value) {
            if (!p.w) continue;
            b.set(p.x - s.p.x, p.y + 1.55 - s.p.y, p.z - s.p.z);
            const l = b.lengthSq();
            if (l < m && b.dot(s.n) > 0.15 * Math.sqrt(l)) (m = l), a.copy(b).normalize(), (v = 1);
          }
          if (!v) {
            // Sem ninguém: varre a sala devagar, com paradas.
            const f = Math.sin(t * 0.35 + i * 2.1) + 0.5 * Math.sin(t * 0.13 + i);
            b.set(-s.n.z, 0, s.n.x);
            a.addScaledVector(b, f * 0.55).normalize();
          }
          s.dir.lerp(a, k).normalize();
          olho.setMatrixAt(i, m4.compose(b.copy(s.p).addScaledVector(s.n, 0.012), q.setFromUnitVectors(Z, s.dir), um));
          const at = g.attributes.aK;
          at.setX(i, at.getX(i) + (v - at.getX(i)) * k);
          at.needsUpdate = true;
        });
        olho.instanceMatrix.needsUpdate = true;
      },
    };
  };

  /* Vidro que escurece. lista: [{ x,y,z, yaw, w, h }] ; escurecer(i ou null, 0..1). O escuro corre de um lado ao outro com um fio de luz na frente. */
  raiz.Tecnologia.vidroEscurece = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      group = new T.Group(),
      L = o.lista || [],
      g = new T.PlaneGeometry(1, 1),
      k = new T.InstancedBufferAttribute(new Float32Array(L.length * 4), 4),
      alvo = L.map(() => 0),
      m = new T.InstancedMesh(
        g,
        holo(
          T, N, hm.e,
          `attribute vec4 aK;varying vec2 vS;varying vec4 vK;varying vec3 vN,vV;void main(){vS=uv;vK=aK;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalMatrix*mat3(instanceMatrix)*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}`,
          `varying vec2 vS;varying vec4 vK;varying vec3 vN,vV;uniform vec3 uCeu;${GLSL}void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));f=.04+.96*pow(f,5.);
            float x=vS.x*vK.y,fr=vK.x*(vK.y+.5)-.25;float esc=smoothstep(.22,-.22,x-fr)*step(.0005,vK.x);
            float linha=exp(-pow((x-fr)*55.,2.))*step(.002,vK.x)*step(vK.x,.998);
            vec3 c=uCeu*f+vec3(.010,.010,.012)*esc+LED*linha*1.8*uGanho+LED*esc*uE.w*.05;
            gl_FragColor=vec4(c,clamp(mix(.07,.965,esc)+f*.5,0.,1.));}`,
          { uCeu: { value: new T.Color(o.ceu ?? 0x9fb4c0) } }, { side: T.DoubleSide },
        ),
        L.length,
      );
    group.name = "vidroEscurece";
    g.setAttribute("aK", k);
    const E = new T.Euler();
    L.forEach((p, i) => {
      m.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(p.x, p.y + p.h / 2, p.z), new T.Quaternion().setFromEuler(E.set(0, p.yaw || 0, 0)), new T.Vector3(p.w, p.h, 1)));
      k.setXYZW(i, 0, p.w, p.h, 0);
    });
    m.frustumCulled = false;
    m.renderOrder = 3;
    group.add(m);
    return {
      group,
      escurecer: (i, v) => (i == null ? alvo.fill(v) : (alvo[i] = v)),
      espaco: { vidro: "só a película; a espessura é a do caixilho da casa" },
      update(t, estado) {
        const dt = hm.passo(t, estado);
        let mexeu = false;
        alvo.forEach((a, i) => {
          const x = k.getX(i);
          if (x !== a) k.setX(i, Math.abs(a - x) < 0.004 ? a : x + Math.sign(a - x) * Math.min(Math.abs(a - x), dt / 1.4)), (mexeu = true);
        });
        if (mexeu) k.needsUpdate = true;
      },
    };
  };
  Object.assign(raiz.Tecnologia._, { barras, contorno });
})(window);
/* Máquinas da casa: braço robótico, drone, núcleo de servidores, mesa com a maquete e palco de avaliação. */
(function (raiz) {
  "use strict";
  const { PI, TAU, COR, lim, mis, suave, acaso, nucleo, humor, GLSL, materiais, Montador, matLuz, juntar, bloco, prisma, torno, coroa, aro, linhasDeLuz, segmentos, arco, holo, quadro, desenhaVeredito, trabalha } = raiz.Tecnologia._;
  // Tons por vértice: uma malha só para corpo, juntas e detalhes.
  const TOM = { claro: [0.62, 0.61, 0.59], grafite: [0.022, 0.024, 0.029], preto: [0.004, 0.004, 0.005], aco: [0.4, 0.42, 0.45] };
  let matPeca;
  const peca = (T) => (matPeca ||= new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.45 }));

  /* Braço de 6 eixos, alcance 2,6 m. alvo em coordenadas do grupo; sem alvo, trabalha em volta de "bancada" ou dobra. */
  raiz.Tecnologia.braco = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      group = new T.Group(),
      A = 1.12,
      B = 1.0,
      ALT = 0.78,
      PUNHO = 0.34;
    group.name = "braco";
    const ossos = Array.from({ length: 6 }, () => new T.Bone());
    for (let i = 1; i < 6; i++) ossos[i - 1].add(ossos[i]);
    ossos[1].position.y = 0.3; // giro
    ossos[2].position.y = ALT - 0.3; // ombro
    ossos[3].position.y = A; // cotovelo
    ossos[4].position.y = B; // punho
    ossos[5].position.y = 0.13; // ferramenta
    const p = [],
      l = [],
      add = (osso, tom, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => p.push({ osso, cor: TOM[tom], g, m: new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)) }),
      luz = (osso, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 1) => l.push({ osso, cor: [k, k, k], g, m: new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)) });
    const eixoX = (r, w, seg = 28) => torno(T, [[0.001, -w / 2], [r - 0.012, -w / 2], [r, -w / 2 + 0.012], [r, w / 2 - 0.012], [r - 0.012, w / 2], [0.001, w / 2]], seg).rotateZ(PI / 2);
    add(0, "grafite", torno(T, [[0.35, 0], [0.35, 0.05], [0.33, 0.07], [0.27, 0.09], [0.24, 0.28], [0.001, 0.28]], 40));
    for (let i = 0; i < 8; i++) add(0, "aco", new T.CylinderGeometry(0.014, 0.014, 0.02, 6), 0.3 * Math.sin((i * PI) / 4), 0.075, 0.3 * Math.cos((i * PI) / 4));
    add(1, "claro", torno(T, [[0.23, 0], [0.24, 0.02], [0.22, 0.2], [0.16, 0.3], [0.001, 0.3]], 36));
    for (const s of [-1, 1]) add(1, "claro", bloco(T, 0.07, 0.46, 0.27, 0.03, 2), s * 0.17, 0.36, 0);
    add(1, "grafite", eixoX(0.115, 0.44), 0, ALT - 0.3, 0);
    // Braço: casca afilada com rebaixo escuro no meio.
    add(2, "claro", prisma(T, [[-0.13, -0.05], [0, -0.15], [0.13, -0.05], [0.09, A - 0.1], [0, A + 0.1], [-0.09, A - 0.1]], 0.19, 0.03).rotateY(PI / 2));
    add(2, "grafite", bloco(T, 0.215, 0.62, 0.075, 0.015), 0, A * 0.5, 0);
    add(2, "grafite", eixoX(0.1, 0.32), 0, A, 0);
    add(3, "claro", prisma(T, [[-0.11, -0.12], [0.1, -0.12], [0.11, 0.1], [0.065, 0.34], [-0.065, 0.34]], 0.17, 0.025).rotateY(PI / 2));
    add(3, "claro", torno(T, [[0.068, 0.3], [0.056, B - 0.12], [0.05, B - 0.09]], 24));
    add(3, "grafite", torno(T, [[0.052, B - 0.1], [0.052, B - 0.02], [0.001, B - 0.02]], 24));
    add(4, "claro", eixoX(0.06, 0.13), 0, 0, 0);
    add(4, "grafite", torno(T, [[0.044, 0.03], [0.044, 0.12], [0.001, 0.12]], 20));
    add(5, "aco", torno(T, [[0.05, 0], [0.05, 0.03], [0.03, 0.045], [0.001, 0.045]], 20));
    for (const s of [-1, 1]) add(5, "grafite", prisma(T, [[0, 0.03], [0.022, 0.03], [0.034, 0.1], [0.014, 0.2], [0.004, 0.2], [0.012, 0.1]], 0.03, 0.004), s * 0.012, 0, 0, 0, s < 0 ? PI : 0);
    luz(0, aro(T, 0.262, 0.005, 48, 4), 0, 0.1, 0);
    for (const s of [-1, 1]) luz(2, new T.TorusGeometry(0.075, 0.005, 4, 32).rotateY(PI / 2), s * 0.222, 0, 0), luz(3, new T.TorusGeometry(0.066, 0.005, 4, 32).rotateY(PI / 2), s * 0.162, 0, 0);
    luz(5, aro(T, 0.05, 0.004, 28, 4), 0, 0.015, 0, 0, 0, 0, 1.2);
    luz(5, new T.SphereGeometry(0.008, 10, 8), 0, 0.075, 0, 0, 0, 0, 2.4);
    const pele = (lista, mat) => {
      const g = juntar(T, lista.map((q) => ({ ...q, par: [0, 0] })), true),
        n = g.attributes.position.count,
        si = new Uint16Array(n * 4),
        sw = new Float32Array(n * 4);
      let b = 0;
      for (const q of lista) for (let i = 0; i < q.g.attributes.position.count; i++, b++) (si[b * 4] = q.osso), (sw[b * 4] = 1);
      g.setAttribute("color", g.attributes.aCor);
      g.deleteAttribute("aCor"), g.deleteAttribute("aPar");
      g.setAttribute("skinIndex", new T.BufferAttribute(si, 4));
      g.setAttribute("skinWeight", new T.BufferAttribute(sw, 4));
      const m = new T.SkinnedMesh(g, mat);
      m.frustumCulled = false;
      return m;
    };
    const mL = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      corpo = pele(p, peca(T)),
      aneis = pele(l, mL);
    corpo.castShadow = corpo.receiveShadow = true;
    group.add(ossos[0], corpo, aneis);
    // As peças já estão no espaço de cada osso: inversas são identidade.
    const esq = new T.Skeleton(ossos, ossos.map(() => new T.Matrix4()));
    corpo.bind(esq, new T.Matrix4());
    aneis.bind(esq, new T.Matrix4());
    const mira = new T.Vector3(0.3, 1.1, 1.0),
      quer = new T.Vector3(),
      dobrado = new T.Vector3(0, 1.35, 0.62),
      f = o.fase ?? 0;
    function resolve(v) {
      // Ferramenta sempre apontada para baixo: o punho fica acima do alvo.
      const d = Math.max(0.35, Math.hypot(v.x, v.z)),
        h = v.y + PUNHO - ALT,
        r = lim(Math.hypot(d, h), 0.45, A + B - 0.02),
        el = Math.atan2(h, d),
        a = Math.acos(lim((A * A + r * r - B * B) / (2 * A * r), -1, 1)),
        c = Math.acos(lim((A * A + B * B - r * r) / (2 * A * B), -1, 1)),
        om = PI / 2 - (el + a),
        co = PI - c;
      ossos[1].rotation.y = Math.atan2(v.x, v.z);
      ossos[2].rotation.x = om;
      ossos[3].rotation.x = co;
      ossos[4].rotation.x = PI - om - co;
    }
    resolve(mira);
    return {
      group,
      ponta: ossos[5],
      espaco: { base: [0.7, 0.7], alcance: 2.1, alturaRecolhido: 2.05, areaLivre: "raio 2,2 m" },
      update(t, estado, d) {
        const dt = hm.passo(t, estado);
        if (d?.alvo) quer.copy(d.alvo);
        else if (estado === "calmo") quer.copy(dobrado).setY(1.35 + 0.02 * Math.sin(t * 0.8 + f));
        else {
          // Ciclo de montagem: quatro pontos na bancada, descer, parar, subir.
          const c = t * 0.36 + f * 1.7,
            i = Math.floor(c),
            q = c - i,
            b = o.bancada || [0, 0.95, 1.35],
            P = (n) => [b[0] + (acaso(n * 3.3) - 0.5) * 1.1, b[2] + (acaso(n * 7.1) - 0.5) * 0.45],
            [x0, z0] = P(i),
            [x1, z1] = P(i + 1),
            k = suave((q - 0.5) / 0.5);
          quer.set(mis(x0, x1, k), b[1] + 0.34 * (1 - suave(q / 0.18) * (1 - suave((q - 0.42) / 0.14))), mis(z0, z1, k));
        }
        mira.lerp(quer, 1 - Math.exp(-dt * 5));
        resolve(mira);
        ossos[5].rotation.y = 0.9 * Math.sin(t * 0.7 + f);
        const n = 0.5 * hm.e.x + 1.3 * hm.e.y + 1.1 * hm.e.z + hm.e.w * (1.3 + 0.5 * Math.sin(t * TAU));
        mL.color.setRGB(1 * n * 1.8 * N.u.uGanho.value, 0.016 * n * 1.8, 0.026 * n * 1.8);
      },
    };
  };

  /* Drones da casa (0,90 m). rotas: [[ [x,y,z], ... ], ...] fechadas, uma por drone. Todos em 4 desenhos. */
  raiz.Tecnologia.drones = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      group = new T.Group(),
      R = (o.rotas || [[[0, 2.6, 0], [3, 2.8, 1], [1, 3, 3]]]).map((r) => new T.CatmullRomCurve3(r.map((p) => new T.Vector3(...p)), true, "centripetal")),
      n = R.length,
      comp = R.map((c) => c.getLength());
    group.name = "drones";
    const p = [],
      l = [],
      I = new T.Matrix4(),
      em = (x, y, z, ry = 0, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), new T.Vector3(1, 1, 1)),
      add = (tom, g, m = I) => p.push({ g, m, cor: TOM[tom], par: [0, 0] }),
      luz = (cor, k, g, m = I, tipo = 1) => l.push({ g, m, cor: COR[cor].map((c) => c * k), par: [tipo, 0] });
    // Corpo em gota, mais fundo na frente; olho na proa.
    const corpo = torno(T, [[0.001, -0.05], [0.09, -0.045], [0.145, -0.012], [0.15, 0.004], [0.12, 0.03], [0.06, 0.048], [0.001, 0.052]], 32);
    corpo.scale(1, 1, 1.35);
    add("claro", corpo);
    add("grafite", torno(T, [[0.152, -0.008], [0.156, 0], [0.152, 0.008]], 32).scale(1, 1, 1.35));
    add("preto", new T.SphereGeometry(0.05, 20, 14), em(0, -0.022, 0.185));
    const D = [[0.27, 0.25], [-0.27, 0.25], [0.27, -0.25], [-0.27, -0.25]];
    for (const [x, z] of D) {
      const a = Math.atan2(x, z),
        c = Math.hypot(x, z);
      add("grafite", bloco(T, 0.032, 0.02, c - 0.24, 0.008), em((x * 0.52), 0.0, z * 0.52, a));
      add("grafite", torno(T, [[0.165, -0.022], [0.176, -0.018], [0.18, 0.01], [0.172, 0.022], [0.163, 0.018], [0.165, -0.022]], 36), em(x, 0.012, z));
      add("grafite", new T.CylinderGeometry(0.02, 0.026, 0.045, 14), em(x, 0.006, z));
      for (const k of [0, 1, 2]) add("grafite", new T.BoxGeometry(0.145, 0.006, 0.01), em(x + 0.09 * Math.cos((k * TAU) / 3), -0.012, z - 0.09 * Math.sin((k * TAU) / 3), (k * TAU) / 3));
      luz("led", 1.5, aro(T, 0.1785, 0.0025, 36, 4), em(x, -0.012, z));
    }
    luz("led", 2.2, new T.TorusGeometry(0.03, 0.0035, 6, 28), em(0, -0.022, 0.23));
    luz("rosa", 2.4, new T.SphereGeometry(0.011, 10, 8), em(0, -0.022, 0.234));
    luz("led", 1.4, coroa(T, 0.05, 0.056, 28).rotateX(PI), em(0, -0.05, 0));
    const gc = juntar(T, p, true);
    gc.setAttribute("color", gc.attributes.aCor);
    const mc = new T.InstancedMesh(gc, peca(T), n),
      ml = matLuz(T, N, hm.e);
    ml.vertexShader = ml.vertexShader.replace("vec4(position,1.)", "instanceMatrix*vec4(position,1.)").replace("normalMatrix*normal", "normalMatrix*mat3(instanceMatrix)*normal");
    const mi = new T.InstancedMesh(juntar(T, l, true), ml, n),
      disco = juntar(T, D.map(([x, z]) => ({ g: coroa(T, 0.022, 0.16, 28), m: em(x, 0.014, z), cor: [1, 1, 1], par: [0, x * z > 0 ? 1 : -1] })), true),
      rot = new T.InstancedMesh(
        disco,
        holo(T, N, hm.e, `attribute vec2 aPar;varying vec3 vP;varying float vS;void main(){vP=position;vS=aPar.y;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
          `varying vec3 vP;varying float vS;${GLSL}void main(){vec2 c=vec2(sign(vP.x)*.27,sign(vP.z)*.25),d=vP.xz-c;float a=atan(d.y,d.x)*3.+uT*46.*vS;float k=.16+.22*pow(.5+.5*sin(a),4.);gl_FragColor=vec4(vec3(.02)*k,k);}`, {}, { side: T.DoubleSide }),
        n,
      ),
      cone = new T.InstancedMesh(
        new T.CylinderGeometry(0.03, 0.75, 1, 40, 1, true).translate(0, -0.5, 0),
        holo(T, N, hm.e, `varying vec2 vS;varying float vF;void main(){vS=uv;mat4 m=modelViewMatrix*instanceMatrix;vec4 p=m*vec4(position,1.);vF=abs(dot(normalize(mat3(m)*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,
          `varying vec2 vS;varying float vF;${GLSL}void main(){float y=vS.y;float g=.35+.65*step(.86,fract((1.-y)*9.-uT*1.4));gl_FragColor=vec4(LED*pow(y,1.3)*g*pow(vF,1.6)*(.1*uE.y+.5*uE.z+.5*uE.w)*uGanho,0.);}`, {}, { side: T.DoubleSide }),
        n,
      );
    mc.castShadow = true;
    rot.renderOrder = 4;
    cone.renderOrder = 6;
    for (const m of [mc, mi, rot, cone]) (m.frustumCulled = false), group.add(m);
    const m4 = new T.Matrix4(),
      a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3(),
      q = new T.Quaternion(),
      E = new T.Euler(0, 0, 0, "YXZ"),
      um = new T.Vector3(1, 1, 1),
      s = R.map((_, i) => acaso(i + 1));
    return {
      group,
      posicao: (i, v) => R[i].getPointAt(s[i], v),
      espaco: { drone: [0.9, 0.12, 0.86], folga: "corredor livre de 1,30 m e pé-direito de 2,60 m ou mais" },
      update(t, estado) {
        const dt = hm.passo(t, estado),
          vel = 0.55 * hm.e.x + 0.9 * hm.e.y + 0.7 * hm.e.z + 1.9 * hm.e.w;
        R.forEach((r, i) => {
          s[i] = (s[i] + (dt * vel) / comp[i]) % 1;
          r.getPointAt(s[i], a);
          r.getTangentAt(s[i], b);
          r.getTangentAt((s[i] + 0.7 / comp[i]) % 1, c);
          const yaw = Math.atan2(b.x, b.z),
            curva = Math.atan2(Math.sin(Math.atan2(c.x, c.z) - yaw), Math.cos(Math.atan2(c.x, c.z) - yaw));
          a.y += 0.035 * Math.sin(t * 1.3 + i * 2);
          m4.compose(a, q.setFromEuler(E.set(0.06 * vel, yaw, -lim(curva * 0.5 * vel, -0.45, 0.45))), um);
          for (const m of [mc, mi, rot]) m.setMatrixAt(i, m4);
          cone.setMatrixAt(i, m4.compose(a, q.identity(), b.set(1, Math.max(0.4, a.y - 0.05), 1)));
        });
        for (const m of [mc, mi, rot, cone]) m.instanceMatrix.needsUpdate = true;
      },
    };
  };

  /* Núcleo de servidores: duas filas frente a frente e corredor frio de 1,20 m com teto de vidro. */
  raiz.Tecnologia.servidores = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      n = o.racks ?? 7,
      cor = o.corredor ?? 1.2,
      W = n * 0.6,
      H = 2.2,
      Pf = 1.0,
      mt = new Montador(T),
      fios = [],
      carga = { value: 0 };
    group.name = "servidores";
    for (const s of [-1, 1]) {
      const z = s * (cor / 2 + Pf / 2);
      mt.add("grafite", bloco(T, W, H, Pf - 0.02, 0.012), 0, H / 2, z + s * 0.01);
      for (let i = 0; i <= n; i++) mt.add("fosco", new T.BoxGeometry(0.018, H, 0.03), -W / 2 + i * 0.6, H / 2, s * (cor / 2 + 0.002));
      for (let i = 0; i < n; i++) mt.add("aco", bloco(T, 0.016, 0.24, 0.022, 0.005), -W / 2 + (i + 1) * 0.6 - 0.05, 1.08, s * (cor / 2 - 0.012));
      mt.add("fosco", bloco(T, W, 0.09, 0.3, 0.01), 0, H + 0.16, z);
      fios.push(...segmentos([[-W / 2, H + 0.012, s * (cor / 2 - 0.004)], [W / 2, H + 0.012, s * (cor / 2 - 0.004)]], { largura: 0.012, banho: 0.4, forca: 0.8, normal: [0, 0, -s], sala: o.sala || 0 }));
      fios.push(...segmentos([[-W / 2, 0.006, s * (cor / 2 - 0.05)], [W / 2, 0.006, s * (cor / 2 - 0.05)]], { largura: 0.012, banho: 0.3, forca: 1, cor: "quente", normal: [0, 1, 0] }));
    }
    // Teto e bandeiras de vidro nas pontas; piso com grelha no eixo.
    mt.add("vidro", bloco(T, W, 0.012, cor + 0.12, 0.003), 0, H + 0.05, 0);
    for (let i = 0; i <= n; i += 1) mt.add("grafite", new T.BoxGeometry(0.03, 0.04, cor), -W / 2 + i * 0.6, H + 0.06, 0);
    for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) mt.add("grafite", new T.BoxGeometry(0.5, 0.008, 0.02), -W / 2 + (i + 0.5) * 0.6, 0.005, -0.24 + k * 0.06);
    mt.fechar(group, M);
    group.add(linhasDeLuz(T, N, hm.e, fios));
    const g = new T.BufferGeometry(),
      P = [],
      U = [],
      C = [],
      Ix = [];
    for (const s of [-1, 1]) {
      const b = P.length / 3,
        z = s * (cor / 2 - 0.001);
      P.push(-W / 2, 0.04, z, W / 2, 0.04, z, W / 2, H - 0.04, z, -W / 2, H - 0.04, z);
      U.push(0, 0, n, 0, n, 1, 0, 1);
      C.push(s, s, s, s);
      s > 0 ? Ix.push(b, b + 2, b + 1, b, b + 3, b + 2) : Ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(U, 2));
    g.setAttribute("aS", new T.Float32BufferAttribute(C, 1));
    g.setIndex(Ix);
    group.add(
      new T.Mesh(
        g,
        new T.ShaderMaterial({
          uniforms: { ...N.u, uE: { value: hm.e }, uCarga: carga },
          vertexShader: `attribute float aS;varying vec2 vS;varying float vA;varying vec3 vV;void main(){vS=uv;vA=aS;vec4 p=modelViewMatrix*vec4(position,1.);vV=(viewMatrix*vec4(cameraPosition,1.)).xyz-p.xyz;gl_Position=projectionMatrix*p;}`,
          fragmentShader: `varying vec2 vS;varying float vA;varying vec3 vV;uniform float uCarga;${GLSL}
          void main(){
            // 7 racks por fila, 20 lâminas por rack. O ritmo dos leds segue a carga real (agentes trabalhando / total).
            vec2 g=vec2(vS.x,vS.y*20.),i=floor(g),f=fract(g);float h=ruido(i+vA*7.),px=max(fwidth(g.x),fwidth(g.y));
            float cheio=step(.12,ruido(i+vA*3.+9.)),borda=smoothstep(.02,.05,f.y)*smoothstep(.99,.96,f.y)*step(.05,f.x)*step(f.x,.95);
            vec2 furo=fract(vS*vec2(60.,220.*1.))-.5;float malha=mix(smoothstep(.30,.42,length(furo)),.45,smoothstep(.15,.6,fwidth(vS.x*60.)));
            vec3 c=vec3(.0065,.007,.0085)*(.35+borda*cheio*(1.+.7*h))*(1.-.5*malha);
            float taxa=2.+9.*uCarga;float b1=step(.48-.3*uCarga,ruido(vec2(floor(uT*taxa+h*9.),h*31.)));
            vec2 q=(f-vec2(.12,.5))*vec2(.6,.106);float L1=1.-smoothstep(.0035,.0035+px*.12,length(q)),L2=1.-smoothstep(.0035,.0035+px*.12,length(q-vec2(.016,0.)));
            float bar=step(.30,f.x)*step(f.x,.30+.5*(.12+.88*uCarga*(.55+.45*sin(uT*(.6+h)+h*20.))))*step(.44,f.y)*step(f.y,.54);
            float n=nivel(h*6.);
            c+=cheio*(QUENTE*L2*.9+LED*L1*(.25+b1*2.6)+LED*bar*(.34+.3*n));
            c+=LED*uE.w*.05*cheio;gl_FragColor=vec4(c*uGanho*1.15,1.);}`,
        }),
      ),
    );
    return {
      group,
      espaco: { conjunto: [W, H + 0.21, cor + 2 * Pf], corredorFrio: cor, folgaAtras: "0,90 m em cada fila (corredor quente)", portas: "duas de vidro, 1,00 x 2,10, nas pontas" },
      luzes: [{ tipo: "ponto", pos: [0, H - 0.1, 0], cor: 0xffe2c4, intensidade: 3, alcance: 4 }],
      update(t, estado, d) {
        const dt = hm.passo(t, estado),
          eq = d?.equipe || [],
          a = d?.carga ?? (eq.length ? eq.filter(trabalha).length / eq.length : 0);
        carga.value += (a - carga.value) * (1 - Math.exp(-dt * 1.5));
      },
    };
  };

  /* Mesa holográfica com a maquete da própria casa. casa = Tecnologia.casaDaPlanta(planta). forma: "redonda" Ø 2,60 ou "reta" 2,80 x 1,30. */
  raiz.Tecnologia.mesaHolografica = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      maq = new T.Group(),
      red = (o.forma || "redonda") === "redonda",
      h = 0.95,
      mt = new Montador(T),
      fios = [];
    group.name = "mesaHolografica";
    if (red) {
      const r = (o.diametro ?? 2.6) / 2;
      mt.add("grafite", torno(T, [[r * 0.5, 0], [r * 0.42, 0.06], [r * 0.34, h * 0.6], [r * 0.62, h - 0.09]], 64));
      mt.add("grafite", torno(T, [[r * 0.6, h - 0.1], [r - 0.03, h - 0.07], [r, h - 0.05], [r, h - 0.01], [r - 0.01, h], [r * 0.93, h]], 96));
      mt.add("preto", torno(T, [[r * 0.93, h], [r * 0.92, h - 0.004], [0.001, h - 0.004]], 96));
      fios.push(...segmentos(arco(r * 0.925, 0, TAU, 80, h - 0.001).slice(0, -1), { largura: 0.008, banho: 0.1, forca: 1, normal: [0, 1, 0], fechado: true }));
      for (const k of [0.42, 0.68]) mt.luz(coroa(T, r * k, r * k + 0.004, 72), "led", 0.7, 0, h - 0.002, 0);
    } else {
      mt.add("preto", bloco(T, 2.8, 0.05, 1.3, 0.015, 2), 0, h - 0.025, 0);
      mt.add("grafite", bloco(T, 2.2, 0.08, 0.8, 0.02), 0, h - 0.09, 0);
      for (const s of [-1, 1]) mt.add("grafite", bloco(T, 0.08, h - 0.1, 0.8, 0.02), s * 0.95, (h - 0.1) / 2, 0);
      const a = 1.36,
        b = 0.61;
      fios.push(...segmentos([[-a, h + 0.001, -b], [a, h + 0.001, -b], [a, h + 0.001, b], [-a, h + 0.001, b]], { largura: 0.008, banho: 0.1, normal: [0, 1, 0], fechado: true }));
    }
    mt.fechar(group, M, matLuz(T, N, hm.e));
    group.add(linhasDeLuz(T, N, hm.e, fios));
    group.add(maq);
    const casa = o.casa,
      nomes = [],
      uSalaM = { value: new Float32Array(96) };
    let esc = 1;
    if (casa) {
      const raio = Math.max(...casa.niveis.flatMap((n) => n.borda.map(([x, z]) => Math.hypot(x, z)))),
        meio = red ? 1.08 : 0.62;
      esc = o.escala ?? meio / raio;
      const y0 = casa.niveis[0].y,
        abre = o.afasta ?? 1.0, // acima de 1, os andares se afastam para dar para ver dentro
        L = [],
        P = [],
        S = [],
        V2 = (p) => new T.Vector2(p[0], p[1]);
      casa.niveis.forEach((n) => {
        const y = (n.y - y0) * esc * abre;
        for (const s of segmentos(n.borda.map(([x, z]) => [x * esc, y, z * esc]), { largura: 0.0026, banho: 0, forca: 0.95, fechado: true })) L.push(s);
        for (const s of segmentos(n.borda.map(([x, z]) => [x * esc, y - 0.45 * esc, z * esc]), { largura: 0.0016, banho: 0, forca: 0.5, fechado: true })) L.push(s); // face de baixo da laje
        for (const s of n.salas) {
          const id = nomes.length;
          nomes.push(s.nome);
          for (const q of segmentos(s.poly.map(([x, z]) => [x * esc, y, z * esc]), { largura: 0.0014, banho: 0, forca: 0.36, fechado: true })) L.push(q);
          // Piso da sala e paredes baixas translúcidas.
          const tri = T.ShapeUtils.triangulateShape(s.poly.map(V2), []);
          for (const f of tri) for (const k of f) P.push(s.poly[k][0] * esc, y + 0.001, s.poly[k][1] * esc), S.push(id, 0);
          const pe = (n.pe || 3) * esc * 0.62;
          s.poly.forEach((a, i) => {
            // Quinas das salas, do piso ao teto: dão corpo de edifício à maquete.
            const z = s.poly[(i + s.poly.length - 1) % s.poly.length],
              w = s.poly[(i + 1) % s.poly.length],
              v1 = Math.atan2(a[1] - z[1], a[0] - z[0]),
              v2 = Math.atan2(w[1] - a[1], w[0] - a[0]);
            if (Math.cos(v2 - v1) < 0.8) L.push(...segmentos([[a[0] * esc, y, a[1] * esc], [a[0] * esc, y + (n.pe || 3) * esc, a[1] * esc]], { largura: 0.0014, banho: 0, forca: 0.45 }));
            const b = s.poly[(i + 1) % s.poly.length];
            for (const [q, u] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) P.push(q[0] * esc, y + u * pe, q[1] * esc), S.push(id, 0.02 + u);
          });
        }
      });
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      g.setAttribute("aS", new T.Float32BufferAttribute(S, 2));
      const m = new T.Mesh(
        g,
        holo(T, N, hm.e, `attribute vec2 aS;uniform float uSalaM[96];varying float vO,vU,vY;void main(){vO=uSalaM[int(aS.x+.5)];vU=aS.y;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          `varying float vO,vU,vY;${GLSL}void main(){float v=vY-mod(uT*.22,2.4)+.3;float x=exp(-v*v*900.);float k=vU<.01?.03+vO*.75:(1.-vU*.85)*(.04+vO*.55)+smoothstep(.93,1.,vU)*(.12+vO*.6);
            gl_FragColor=vec4((mix(LED,ROSA,vO*.45)*k*nivel(vO*3.)+LED*x*(.06+.3*uE.z))*uGanho,0.);}`, { uSalaM }, { side: T.DoubleSide }),
      );
      m.renderOrder = 6;
      const lin = linhasDeLuz(T, N, hm.e, L, { perfil: 0, ordem: 7 });
      maq.add(m, lin);
      // Planeta em miniatura, no lugar dele.
      const b = new T.Mesh(
        new T.SphereGeometry(4.2 * esc, 32, 20),
        holo(T, N, hm.e, `varying vec3 vN,vV,vD;void main(){vD=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}`,
          `varying vec3 vN,vV,vD;${GLSL}void main(){float f=1.-max(0.,dot(normalize(vN),normalize(vV)));float l=step(.93,fract(asin(vD.y)*3.8+.5))+step(.95,fract(atan(vD.x,vD.z)*1.91+uT*.05));gl_FragColor=vec4(LED*(.2+l*.3+pow(f,2.)*1.6)*nivel(0.)*uGanho,.35);}`),
      );
      b.position.y = (11.7 - y0) * esc * abre;
      b.renderOrder = 8;
      maq.add(b);
      maq.position.y = h + 0.1;
    }
    let chave = "";
    return {
      group,
      maquete: maq,
      escala: esc,
      espaco: { mesa: red ? [2.6, h, 2.6] : [2.8, h, 1.3], projecao: "até y 2,30 (redonda) ou 1,75 (reta)", circulacao: "0,90 m em volta" },
      update(t, estado, d) {
        const dt = hm.passo(t, estado);
        maq.rotation.y += dt * (o.giro ?? 0.07);
        if (d?.equipe) {
          const k = d.equipe.map((a) => a.onde + a.estado).join();
          if (k !== chave) {
            chave = k;
            uSalaM.value.fill(0);
            for (const a of d.equipe) {
              const i = nomes.indexOf(a.onde);
              if (i >= 0) uSalaM.value[i] = Math.max(uSalaM.value[i], trabalha(a) ? 1 : 0.35);
            }
          }
        }
      },
    };
  };

  /* Palco de avaliação: disco Ø 2,20 x 0,12 que recebe um objeto e o varre; o olhar do Ultron vem de "fonte".
     veredito: { titulo, autor, aprovado: true | false | null, nota, criterios:[{ nome, nota }] }. null = em avaliação. */
  raiz.Tecnologia.avaliacao = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      lugar = new T.Group(),
      capa = new T.Group(),
      r = (o.diametro ?? 2.2) / 2,
      h = 0.12,
      ALT = 2.2,
      mt = new Montador(T);
    group.name = "avaliacao";
    mt.add("grafite", torno(T, [[r, 0], [r, h - 0.03], [r - 0.02, h - 0.01], [r * 0.95, h]], 96));
    mt.add("preto", torno(T, [[r * 0.95, h], [r * 0.94, h - 0.003], [0.001, h - 0.003]], 96));
    mt.luz(coroa(T, r * 0.935, r * 0.943, 96), "led", 2, 0, h, 0);
    for (let i = 0; i < 48; i++) mt.luz(new T.PlaneGeometry(0.004, i % 4 ? 0.035 : 0.07).rotateX(-PI / 2), "led", i % 4 ? 0.8 : 1.6, Math.sin((i / 48) * TAU) * r * 0.89, h, Math.cos((i / 48) * TAU) * r * 0.89, (i / 48) * TAU);
    mt.fechar(group, M, matLuz(T, N, hm.e));
    lugar.position.y = h;
    group.add(lugar, capa);
    const u = { uY: { value: 0 }, uLiga: { value: 0 }, uR: { value: r * 0.86 }, uH: { value: 1.6 }, uFonte: { value: new T.Vector3(...(o.fonte || [0, 1.9, 3.4])) }, uSim: { value: 0 }, uNao: { value: 0 } };
    // Plano de corte: disco de luz que sobe e desce.
    const plano = new T.Mesh(
      new T.PlaneGeometry(2, 2).rotateX(-PI / 2),
      holo(T, N, hm.e, `varying vec2 vP;uniform float uY,uR;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*uR,uY,position.z*uR,1.);}`,
        `varying vec2 vP;uniform float uLiga;${GLSL}void main(){float d=length(vP),w=fwidth(d);float an=(1.-smoothstep(.006,.006+w*1.5,abs(d-.97)));float ra=step(.965,fract(atan(vP.y,vP.x)/6.2832*72.))*step(.90,d)*step(d,.96);
          float gx=min(abs(fract(vP.x*9.)-.5),abs(fract(vP.y*9.)-.5));float g=1.-smoothstep(0.,fwidth(vP.x*9.)*1.3,gx);float c=step(d,.97);
          gl_FragColor=vec4((LED*(an*1.9+ra*1.2+c*(.05+g*.10))+ROSA*an*.25)*uLiga*uGanho,0.);}`, u, { side: T.DoubleSide }),
    );
    plano.renderOrder = 9;
    plano.frustumCulled = false;
    // Leque: do olho do Ultron até a linha de corte.
    const lq = new T.BufferGeometry();
    lq.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, -1, 1, 0, 1, 1, 0], 3));
    const leque = new T.Mesh(
      lq,
      holo(T, N, hm.e, `varying vec2 vP;uniform vec3 uFonte;uniform float uY,uR;void main(){vP=position.xy;vec3 c=vec3(0.,uY,0.),e=normalize(cross(vec3(0.,1.,0.),c-uFonte));vec3 p=position.y<.5?uFonte:c+e*position.x*uR*.97;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        `varying vec2 vP;uniform float uLiga;${GLSL}void main(){float y=max(vP.y,.02),x=vP.x/y;float b=pow(abs(x),14.)*.55+.07+.10*pow(ruido(vec2(floor(x*46.),floor(uT*14.))),6.);gl_FragColor=vec4(LED*b*(1.25-y*.7)*uLiga*uGanho*.8,0.);}`, u, { side: T.DoubleSide }),
    );
    leque.renderOrder = 10;
    leque.frustumCulled = false;
    group.add(plano, leque);
    // Pele de leitura sobre o objeto.
    const mv = holo(
      T, N, hm.e,
      `varying vec3 vL,vN,vV;uniform mat4 uInv;void main(){vec4 w=modelMatrix*vec4(position,1.);vL=(uInv*w).xyz;vec4 p=viewMatrix*w;vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;gl_Position.z-=.0004*gl_Position.w;}`,
      `varying vec3 vL,vN,vV;uniform float uY,uLiga,uSim,uNao;${GLSL}void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.5);float d=vL.y-uY;
        float faixa=exp(-pow(d*46.,2.));float rastro=d<0.?exp(d*3.2):0.;vec3 q=vL*14.,w=fwidth(q);vec3 g3=smoothstep(w*1.4,vec3(0.),abs(fract(q)-.5));float g=max(g3.x,max(g3.y,g3.z));
        vec3 c=(ROSA*faixa*1.7+LED*(rastro*(g*.55+.10+f*.6)))*uLiga+(ROSA*(f*1.2+.10)+LED*.12)*uSim+LED*(f*1.6+.16+g*.3)*uNao;gl_FragColor=vec4(c*uGanho,0.);}`,
      { ...u, uInv: { value: new T.Matrix4() } },
    );
    // Painel do veredito, de frente para quem olha o palco.
    const Q = quadro(T, 832, 572),
      pn = new T.Mesh(
        new T.PlaneGeometry(1.45, 0.997),
        holo(T, N, hm.e, `varying vec2 vS;void main(){vS=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          `varying vec2 vS;uniform sampler2D uMapa;uniform float uSim,uNao;${GLSL}void main(){vec2 s=vS;if(!gl_FrontFacing)s.x=1.-s.x;vec4 m=texture2D(uMapa,s);vec2 b=min(vS,1.-vS)*vec2(1.45,1.),w=fwidth(b);
            float fio=1.-smoothstep(0.,1.4*max(w.x,w.y),min(b.x,b.y)),ct=step(b.x,.07)*step(b.y,.07)*(1.-smoothstep(.007,.007+w.x,min(b.x,b.y)));
            gl_FragColor=vec4((m.rgb*m.a*1.6+LED*(fio*.35+ct*1.6)+BRASA*.1+ROSA*uSim*.10+LED*uNao*.16)*uGanho,max(.88,m.a));}`,
          { uMapa: { value: Q.mapa }, uSim: u.uSim, uNao: u.uNao }, { side: T.DoubleSide }),
      );
    pn.position.set(...(o.painel || [r + 0.85, 1.72, 0.1]));
    pn.rotation.y = o.painelYaw ?? -0.35;
    pn.renderOrder = 14;
    group.add(pn);
    let chave = "",
      em = -99,
      ult = null;
    return {
      group,
      // Coloca um Object3D no palco, no tamanho em que couber (até 2,00 m de altura e 1,70 m de diâmetro).
      objeto(obj, escala) {
        lugar.clear();
        capa.clear();
        if (!obj) return;
        lugar.add(obj);
        obj.updateMatrixWorld(true);
        const b = new T.Box3().setFromObject(obj),
          s = b.getSize(new T.Vector3());
        const inv = lugar.matrixWorld.clone().invert();
        b.applyMatrix4(inv);
        const k = escala ?? Math.min(2 / s.y, 1.7 / Math.hypot(s.x, s.z), 1);
        obj.scale.multiplyScalar(k);
        obj.position.multiplyScalar(k);
        const c = b.getCenter(new T.Vector3());
        obj.position.x -= c.x * k;
        obj.position.z -= c.z * k;
        obj.position.y -= b.min.y * k;
        u.uH.value = s.y * k;
        let n = 0;
        const lista = [];
        obj.traverse((m) => m.isMesh && lista.push(m));
        for (const m of lista) {
          if (n++ > 11) break;
          const v = new T.Mesh(m.geometry, mv);
          v.renderOrder = 8;
          v.name = "leitura";
          m.add(v);
        }
      },
      espaco: { disco: [r * 2, h, r * 2], alturaLivre: ALT + 0.3, painel: "1,45 x 1,00 m ao lado do disco, base a 1,22 m", frente: "1,50 m livres" },
      update(t, estado, d) {
        const dt = hm.passo(t, estado),
          v = d?.veredito,
          k = JSON.stringify(v || null);
        if (k !== chave) {
          chave = k;
          if (v && v.aprovado !== ult) em = t;
          ult = v ? v.aprovado : null;
          Q.ctx.clearRect(0, 0, 832, 572);
          desenhaVeredito(Q.ctx, 40, 32, 752, 508, v);
          Q.mapa.needsUpdate = true;
          pn.visible = !!v;
        }
        const lendo = !!v && v.aprovado == null,
          q = t - em;
        u.uLiga.value += ((lendo ? 1 : 0) - u.uLiga.value) * (1 - Math.exp(-dt * 4));
        plano.visible = leque.visible = u.uLiga.value > 0.01;
        u.uY.value = h + (0.5 - 0.5 * Math.cos(t * 0.95)) * (u.uH.value + 0.04);
        // Aprovado: um pulso longo. Refazer: duas piscadas curtas.
        u.uSim.value = v?.aprovado === true ? 0.12 + 1.1 * suave(q / 0.5) * suave((2.6 - q) / 2) : 0;
        u.uNao.value = v?.aprovado === false ? 0.14 + (q < 0.22 || (q > 0.44 && q < 0.66) ? 1.1 : 0) : 0;
        group.updateMatrixWorld();
        mv.uniforms.uInv.value.copy(group.matrixWorld).invert();
      },
    };
  };
})(window);
/* Plataforma do Ultron, com íris na laje, e nicho de recarga dos aposentos. */
(function (raiz) {
  "use strict";
  const { PI, TAU, COR, lim, suave, nucleo, humor, GLSL, materiais, Montador, matLuz, bloco, torno, coroa, linhasDeLuz, segmentos, arco, holo } = raiz.Tecnologia._;

  /* Plataforma redonda, Ø 1,80 m. paradas em y local; iris: cotas de piso que ela atravessa.
     ir(i) chama; a íris abre antes de a plataforma passar. Ponha quem viaja dentro de .cabine. */
  raiz.Tecnologia.plataforma = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      cab = new T.Group(),
      R = (o.diametro ?? 1.8) / 2,
      ps = o.paradas || [-5.4, 0, 1.225],
      iris = o.iris || [0],
      vmax = o.velocidade ?? 1.6,
      mt = new Montador(T),
      mc = new Montador(T),
      fios = [];
    group.name = "plataforma";
    group.add(cab);
    // Disco: borda chanfrada, piso preto, aro vermelho embutido.
    mc.add("grafite", torno(T, [[0.001, -0.12], [R * 0.7, -0.12], [R - 0.04, -0.09], [R, -0.05], [R, -0.008], [R - 0.008, 0], [R * 0.93, 0]], 72));
    mc.add("preto", torno(T, [[R * 0.93, 0], [R * 0.925, -0.003], [0.001, -0.003]], 72));
    mc.luz(coroa(T, R * 0.932, R * 0.945, 96), "led", 2.4, 0, 0.001, 0);
    mc.luz(coroa(T, R * 0.5, R * 0.505, 72), "led", 0.9, 0, -0.001, 0);
    for (let i = 0; i < 24; i++) mc.luz(new T.PlaneGeometry(0.006, i % 6 ? 0.04 : 0.12).rotateX(-PI / 2), "led", i % 6 ? 0.7 : 1.6, Math.sin((i / 24) * TAU) * R * 0.85, -0.001, Math.cos((i / 24) * TAU) * R * 0.85, (i / 24) * TAU);
    mc.luz(coroa(T, R * 0.72, R * 0.75, 72).rotateX(PI), "led", 1.8, 0, -0.122, 0);
    const luzM = matLuz(T, N, hm.e);
    mc.fechar(cab, M, luzM);
    // Berço na parada mais baixa e aro de piso em cada íris.
    mt.add("grafite", torno(T, [[R + 0.16, 0], [R + 0.15, 0.012], [R + 0.03, 0.012], [R + 0.02, 0]], 72), 0, ps[0], 0);
    const Rp = R + 0.18,
      larg = 0.34,
      n = 18;
    for (const y of iris) {
      mt.add("grafite", torno(T, [[R + 0.1, 0.002], [R + 0.095, 0.008], [R + 0.025, 0.008], [R + 0.02, 0.002], [R + 0.02, -0.05]], 72), 0, y, 0);
      fios.push(...segmentos(arco(R + 0.06, 0, TAU, 72, y + 0.009).slice(0, -1), { largura: 0.012, banho: 0.2, forca: 1, normal: [0, 1, 0], fechado: true }));
    }
    mt.fechar(group, M);
    if (fios.length) group.add(linhasDeLuz(T, N, hm.e, fios));
    // Íris: 18 lâminas em arco, cada uma gira no seu pino e se recolhe dentro da laje.
    const f = new T.Shape(),
      a0 = -0.14,
      a1 = 1.16;
    f.absarc(0, 0, Rp + larg / 2, a0, a1, false);
    f.absarc(0, 0, Rp - larg / 2, a1, a0, true);
    const gl = new T.ExtrudeGeometry(f, { depth: 0.006, bevelEnabled: false, curveSegments: 10 }).rotateX(-PI / 2).translate(-Rp, 0, 0),
      lam = new T.InstancedMesh(gl, M.aco, n * iris.length),
      m4 = new T.Matrix4(),
      pino = new T.Matrix4(),
      giro = new T.Matrix4(),
      ab = iris.map(() => 0);
    lam.frustumCulled = false;
    lam.receiveShadow = true;
    if (iris.length) group.add(lam);
    const poe = (j) => {
      const g = (1 - suave(ab[j])) * 1.02;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        pino.makeRotationY(a).setPosition(Rp * Math.cos(a), iris[j] - 0.075, -Rp * Math.sin(a));
        giro.makeRotationFromEuler(new T.Euler(0.035, g, 0, "XYZ"));
        lam.setMatrixAt(j * n + i, m4.multiplyMatrices(pino, giro));
      }
      lam.instanceMatrix.needsUpdate = true;
    };
    iris.forEach((_, j) => poe(j));
    // Abaixo da laje, um pistão; acima do piso, um tambor que fecha o vão sob a plataforma.
    const pistao = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 1, 24).translate(0, 0.5, 0), M.aco),
      tambor = new T.Mesh(new T.CylinderGeometry(R - 0.03, R - 0.03, 1, 64, 1, true).translate(0, 0.5, 0), M.grafite);
    group.add(pistao, tambor);
    let alvo = o.inicio ?? 0,
      y = ps[alvo],
      vel = 0;
    cab.position.y = y;
    // A íris fica aberta enquanto a plataforma está nela, acima dela ou a caminho dela.
    const quer = (j) => Math.max(y, ps[alvo]) > iris[j] - 0.4;
    iris.forEach((_, j) => quer(j) && ((ab[j] = 1), poe(j)));
    return {
      group,
      cabine: cab,
      ir: (i) => (alvo = lim(i, 0, ps.length - 1)),
      seguir: (v) => ((y = v), (vel = 0)),
      parado: () => Math.abs(y - ps[alvo]) < 0.003,
      altura: () => y,
      iris: (j = 0) => ab[j],
      espaco: { disco: [R * 2, 0.12, R * 2], furoNaLaje: +(R * 2 + 0.06).toFixed(2), bolsoDaIris: `Ø ${((Rp + larg / 2 + 0.03) * 2).toFixed(2)} m x 0,09 m de altura dentro da laje`, folga: "0,30 m em volta; 3,20 m livres acima de cada parada" },
      update(t, estado) {
        const dt = hm.passo(t, estado);
        iris.forEach((_, j) => {
          const v = lim(ab[j] + (quer(j) ? dt : -dt) / 1.1);
          if (v !== ab[j]) (ab[j] = v), poe(j);
        });
        // Espera embaixo da laje até a íris abrir.
        let fim = ps[alvo];
        iris.forEach((iy, j) => {
          if (y < iy - 0.35 && fim > iy - 0.35 && ab[j] < 0.98) fim = iy - 0.4;
        });
        const falta = fim - y,
          desejo = Math.sign(falta) * Math.min(vmax, Math.sqrt(2 * 0.9 * Math.abs(falta)));
        vel += lim(desejo - vel, -1.4 * dt, 1.4 * dt);
        if (Math.abs(falta) < 0.004 && Math.abs(vel) < 0.12) (y = fim), (vel = 0);
        else y += vel * dt;
        y = lim(y, ps[0], ps.at(-1));
        cab.position.y = y;
        const chao = iris.filter((v) => v < y - 0.13).at(-1);
        tambor.visible = chao != null;
        if (tambor.visible) (tambor.position.y = chao - 0.02), (tambor.scale.y = y - 0.03 - chao);
        const p = y - 0.12 - ps[0];
        pistao.visible = p > 0.01;
        pistao.position.y = ps[0];
        pistao.scale.y = Math.max(p, 0.01);
      },
    };
  };

  /* Nicho de recarga e armadura. cor: "led" (Ultron), "ouro" (C3PO), "azul" (JARVIS) ou [r,g,b] linear.
     Fundo em z = 0, encostado na parede; frente para +z. */
  raiz.Tecnologia.nicho = function (THREE, o = {}) {
    const T = THREE,
      N = o.nucleo || nucleo(T),
      hm = humor(T),
      M = materiais(T, o.materiais),
      group = new T.Group(),
      dentro = new T.Group(),
      E = o.escala ?? 1,
      cor = COR[o.cor || "led"] || o.cor,
      r = 0.62,
      H = 2.3,
      zc = 0.66,
      mt = new Montador(T);
    group.name = "nicho";
    group.add(dentro);
    dentro.scale.setScalar(E);
    // Base em dois níveis, com o pouso rebaixado.
    mt.add("grafite", torno(T, [[r + 0.06, 0], [r + 0.06, 0.05], [r + 0.03, 0.08], [r - 0.06, 0.08], [r - 0.06, 0.12], [r - 0.09, 0.14], [r - 0.14, 0.14]], 64), 0, 0, zc);
    mt.add("preto", torno(T, [[r - 0.14, 0.14], [r - 0.145, 0.136], [0.001, 0.136]], 64), 0, 0, zc);
    mt.luz(coroa(T, r - 0.155, r - 0.143, 72), cor, 2.2, 0, 0.139, zc);
    mt.luz(coroa(T, 0.2, 0.205, 48), cor, 0.9, 0, 0.138, zc);
    mt.luz(coroa(T, r - 0.045, r - 0.035, 72), cor, 1.4, 0, 0.082, zc);
    // Concha: sete gomos em meia-volta, separados por frestas de luz.
    for (let i = 0; i < 7; i++) {
      const a = PI + (i - 3) * 0.4,
        borda = Math.abs(i - 3) / 3,
        h = H - 0.42 * borda * borda;
      mt.em(Math.sin(a) * r, 0, zc + Math.cos(a) * r, a);
      mt.add(i === 3 ? "preto" : "grafite", bloco(T, 0.225, h, 0.06, 0.016, 2), 0, 0.08 + h / 2, 0.03);
      if (i !== 3) mt.add("fosco", bloco(T, 0.15, h - 0.5, 0.02, 0.006), 0, 0.08 + h / 2, -0.004);
      if (i < 6) mt.luz(new T.PlaneGeometry(0.007, Math.min(h, H - 0.3) - 0.16).rotateY(PI), cor, 1.5, 0.126, 0.08 + h / 2 - 0.06, 0.02);
      mt.sai();
    }
    // Coroa: aro sobre a cabeça com luz branca quente para o rosto, presa na espinha.
    mt.add("grafite", torno(T, [[0.3, 0], [0.42, 0], [0.44, 0.02], [0.42, 0.06], [0.3, 0.07], [0.29, 0.03], [0.3, 0]], 56), 0, H + 0.05, zc);
    mt.add("grafite", bloco(T, 0.2, 0.07, 0.3, 0.015), 0, H + 0.085, zc - 0.5);
    mt.luz(coroa(T, 0.325, 0.375, 56).rotateX(PI), "quente", 2, 0, H + 0.049, zc, 0, 0, 0, 0);
    mt.luz(coroa(T, 0.4, 0.408, 56).rotateX(PI), cor, 1.8, 0, H + 0.049, zc);
    // Garras: ombros e cintura. Não cruzam a frente, a saída fica livre.
    for (const s of [-1, 1])
      for (const [y, c] of [[1.42, 0.2], [0.98, 0.16]]) {
        mt.add("aco", new T.CylinderGeometry(0.018, 0.018, 0.2, 12).rotateX(PI / 2), s * 0.36, y, zc - 0.36);
        mt.add("grafite", bloco(T, 0.055, 0.13, c, 0.018, 2), s * 0.36, y, zc - 0.2, -s * 0.16);
        mt.luz(new T.PlaneGeometry(0.006, 0.08).rotateY((s * PI) / 2), cor, 1.8, s * 0.392, y, zc - 0.2, -s * 0.16);
      }
    mt.fechar(dentro, M, matLuz(T, N, hm.e));
    // Espinha: doze células. Só mostra nível quando recebe "carga" (0 a 1); sem dado, todas iguais e fracas.
    const u = { uCor: { value: new T.Vector3(...cor) }, uCarga: { value: -1 }, uDentro: { value: 0 } },
      esp = new T.Mesh(
        new T.PlaneGeometry(0.11, 1.5),
        holo(T, N, hm.e, `varying vec2 vS;void main(){vS=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          `varying vec2 vS;uniform vec3 uCor;uniform float uCarga,uDentro;${GLSL}void main(){float y=vS.y*12.,i=floor(y),f=fract(y);float c=step(.12,f)*step(f,.88)*step(abs(vS.x-.5),.42-.12*abs(f-.5));
            float k=uCarga<0.?.22:(i<uCarga*12.-.001?1.:.07);float on=uDentro*exp(-pow((vS.y-fract(uT*.35))*7.,2.))*.7;gl_FragColor=vec4(uCor*c*(k*1.5+on)*nivel(i*.3)*uGanho,0.);}`, u),
      );
    esp.position.set(0, 1.2, zc - r + 0.004);
    esp.renderOrder = 4;
    dentro.add(esp);
    return {
      group,
      piso: 0.136 * E,
      pouso: [0, 0.136 * E, zc * E], // onde ficam os pés, de frente para +z
      espaco: { nicho: [+(1.36 * E).toFixed(2), +(2.42 * E).toFixed(2), +(1.34 * E).toFixed(2)], corpoAte: `${(2.1 * E).toFixed(2)} m de altura`, frente: "1,20 m livres" },
      luzes: [{ tipo: "foco", pos: [0, (H + 0.04) * E, zc * E], alvo: [0, 0, zc * E], cor: 0xffc896, intensidade: 6, angulo: 0.5 }],
      update(t, estado, d) {
        const dt = hm.passo(t, estado);
        u.uCarga.value = d?.carga == null ? -1 : lim(d.carga);
        u.uDentro.value += ((d?.ocupado ? 1 : 0) - u.uDentro.value) * (1 - Math.exp(-dt * 3));
      },
    };
  };
})(window);
