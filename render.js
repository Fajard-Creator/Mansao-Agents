// HDR lighting, planar reflections and compositing. All inputs are local.
async function studio(T, renderer, world, cam, clock, night) {
  const { GLTFLoader, RGBELoader, Reflector } = VillaKit;
  const loader = new GLTFLoader(),
    textures = new T.TextureLoader();
  const assets = window.ultronAssets,
    maps = {},
    models = {};
  const env = compactGPU
    ? await textures.loadAsync(assets["coast.png"])
    : await new RGBELoader().loadAsync(assets["lounge.hdr"]);
  if (compactGPU) env.colorSpace = T.SRGBColorSpace;
  const pmrem = new T.PMREMGenerator(renderer);
  world.environment = pmrem.fromEquirectangular(env).texture;
  env.dispose();
  pmrem.dispose();
  await Promise.all(
    Object.entries(assets).map(async ([id, data]) => {
      if (id.endsWith("gltf")) {
        const scene = (await loader.parseAsync(data, "")).scene;
        scene.traverse((m) => {
          if (m.isMesh) {
            m.material.envMapIntensity = 0.44;
            if (m.material.map) m.material.map.anisotropy = 4;
            if (m.material.alphaTest || m.material.transparent) {
              m.material.transparent = false;
              m.material.alphaTest = 0.43;
              m.material.depthWrite = true;
              m.material.side = T.DoubleSide;
            }
          }
        });
        models[id.split(".")[0]] = scene;
      } else if (/png|jpg/.test(id)) {
        const map = await textures.loadAsync(data);
        if (!id.includes("nor_gl")) map.colorSpace = T.SRGBColorSpace;
        map.wrapS = map.wrapT = T.RepeatWrapping;
        map.anisotropy = compactGPU ? 2 : 8;
        maps[id.split(".")[0]] = map;
      }
    }),
  );
  window.ultronAssets = { land: assets.land };
  const vertexShader = `varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`;

  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        coast: { value: maps.coast },
        night,
        clock,
      },
      depthWrite: false,
      vertexShader: `varying vec3 viewRay;
      void main(){
        vec2 xy=(position.xy+vec2(projectionMatrix[2].x,projectionMatrix[2].y))/vec2(projectionMatrix[0].x,projectionMatrix[1].y);
        viewRay=vec3(xy,-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
      fragmentShader: `
 uniform sampler2D coast;uniform float night,clock;varying vec3 viewRay;
 float hash(vec2 p){return fract(sin(dot(p,vec2(173.,49.1)))*48795.5);}
 void main(){
 vec3 ray=normalize(viewRay);
 float yaw=atan(ray.x,-ray.z);
 float elevation=asin(clamp(ray.y,-1.,1.));
 vec2 uv=vec2(yaw,elevation);
 vec3 c=mix(vec3(.68,.42,.33),vec3(.086,.18,.31),smoothstep(-.07,.44,elevation));
 float sun=distance(ray,normalize(vec3(-.74,.065,.65)));
 c+=vec3(1.,.56,.25)*(.21/(.08+sun)+2.*(1.-smoothstep(.016,.019,sun)));
 float lum=dot(c,vec3(.299,.587,.114));
 vec2 stars=uv*450.;
 vec3 moonlight=vec3(.053,.16,.39)*pow(lum,1.24)+vec3(.003,.005,.016);
 moonlight+=.46*step(.997,hash(floor(stars)))*(1.-smoothstep(.02,.34,length(fract(stars)-.5)))*smoothstep(.63,.84,uv.y);
 gl_FragColor=vec4(mix(c*.78,moonlight,night),1.);
 }`,
    }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = 999;
  world.add(backdrop);
  const mirrors = [];
  let reflecting = false;
  function mirror(parent, shape, y, water = false) {
    if (compactGPU) {
      if (!water) return;
      const pool = new T.Mesh(
        new T.ShapeGeometry(shape, 12),
        new T.ShaderMaterial({
          uniforms: { clock, night, sky: { value: maps.coast } },
          vertexShader: `varying vec2 st;void main(){st=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec2 st;uniform float clock,night;uniform sampler2D sky;
        void main(){
          float ripple=sin(st.y*23.+sin(st.x*4.+clock)*2.+clock)+.5*sin(dot(st,vec2(7.,38.))-clock*1.37);
          vec2 uv=vec2(.42+(st.x-7.)*.051,.53+st.y*.06+.027*ripple);
          vec3 water=vec3(.018,.39,.52)*(.88+.17*ripple);
          gl_FragColor=vec4(water+texture2D(sky,uv).rgb*(.63-.45*night),1.);
        }`,
        }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = y;
      parent.add(pool);
      return pool;
    }
    const shader = {
      uniforms: {
        ...Reflector.ReflectorShader.uniforms,
        clock: { value: 0 },
        night: { value: 0 },
      },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 ref;varying vec2 st;
 void main(){ref=textureMatrix*vec4(position,1.0);st=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;varying vec4 ref;varying vec2 st;uniform float clock,night;
 float hash(vec2 p){return fract(sin(dot(p,vec2(27.15,71.63)))*43758.54);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec2 uv=ref.xy/ref.w;
 ${
   water
     ? `
 vec2 q=st*vec2(3.,8.);
 float a=noise(q+vec2(clock*.43,-clock*.28));
 float b=noise(q*1.84-vec2(clock*.58,clock*.31));
 float f=a+.46*b+.17*noise(q*4.8+clock*.9);
 vec2 ripple=vec2(b-.5,f-.815);
 vec3 image=texture2D(tDiffuse,uv+ripple*vec2(.012,.045)).rgb;
 float caustic=pow(max(0.,1.-abs(f-.7)*5.),3.);
 vec3 turquoise=mix(vec3(.002,.08,.135),vec3(.017,.49,.66),smoothstep(.29,1.39,f));
 gl_FragColor=vec4(turquoise+caustic*vec3(.035,.19,.18)+image*.47,1.);`
     : `
 float rough=noise(st*36.);
 uv.y+=.0018*(rough-.5);
 vec3 c=texture2D(tDiffuse,uv).rgb*.4;
 for(int i=1;i<=3;i++){
 vec2 off=vec2(.00031,.00105)*float(i);
 c+=.1*(texture2D(tDiffuse,uv+off).rgb+texture2D(tDiffuse,uv-off).rgb);
 }
 gl_FragColor=vec4(min(c,vec3(2.)),.18+.055*rough);`
 }
 }`,
    };
    const m = new Reflector(new T.ShapeGeometry(shape, 40), {
      textureWidth: water ? 768 : 1280,
      textureHeight: water ? 432 : 720,
      shader,
      multisample: 0,
      clipBias: 0.001,
    });
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.material.uniforms.clock = clock;
    m.material.uniforms.night = night;
    m.material.transparent = !water;
    m.material.depthWrite = water;
    m.renderOrder = water ? 0 : -4;
    const renderMirror = m.onBeforeRender;
    m.onBeforeRender = function (r, scene, camera) {
      if (reflecting) return;
      reflecting = true;
      const visible = mirrors.map((obj) => obj.visible);
      mirrors.forEach((obj) => (obj.visible = false));
      try {
        renderMirror.call(m, r, scene, camera);
      } finally {
        mirrors.forEach((obj, i) => (obj.visible = visible[i]));
        reflecting = false;
      }
    };
    parent.add(m);
    mirrors.push(m);
    return m;
  }
  const half = {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
  };
  const frame = new T.WebGLRenderTarget(2, 2, {
    ...half,
    depthTexture: new T.DepthTexture(2, 2),
    samples: !compactGPU && renderer.capabilities.isWebGL2 ? 4 : 0,
  });
  const levels = (compactGPU ? [2, 4] : [2, 4, 8, 16, 32]).map(
    () => new T.WebGLRenderTarget(2, 2, { ...half, depthBuffer: false }),
  );
  const pass = new T.Scene(),
    screen = new T.Camera(),
    quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  pass.add(quad);
  const blur = new T.ShaderMaterial({
    vertexShader,
    depthTest: false,
    uniforms: {
      src: { value: null },
      pixel: { value: new T.Vector2() },
      first: { value: 0 },
    },
    fragmentShader: `varying vec2 vUv;uniform sampler2D src;uniform vec2 pixel;uniform float first;
 void main(){
 vec3 c=.24*texture2D(src,vUv).rgb;
 for(int i=0;i<8;i++){
 float a=float(i)*.78539816;vec2 offset=vec2(cos(a),sin(a));
 c+=.095*texture2D(src,vUv+pixel*offset*1.35).rgb;
 }
 if(first>.5)c=min(vec3(12.),c*smoothstep(.54,1.36,max(max(c.r,c.g),c.b)));
 gl_FragColor=vec4(c,1.);
 }`,
  });
  const finish = new T.ShaderMaterial({
    defines: compactGPU ? { COMPACT: 1 } : {},
    vertexShader,
    depthTest: false,
    uniforms: {
      src: { value: frame.texture },
      zBuf: { value: frame.depthTexture },
      size: { value: new T.Vector2() },
      ...Object.fromEntries(
        levels.map((l, i) => ["b" + i, { value: l.texture }]),
      ),
    },
    fragmentShader: `varying vec2 vUv;uniform sampler2D src,zBuf,b0,b1,b2,b3,b4;uniform vec2 size;
 float depth(vec2 uv){float d=texture2D(zBuf,uv).x;return 227.5/(350.-d*349.35);}
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 void main(){
 vec3 col=texture2D(src,vUv).rgb;
 float grain=hash(gl_FragCoord.xy);
 #ifdef COMPACT
 col+=.18*texture2D(b0,vUv).rgb+.23*texture2D(b1,vUv).rgb;
 #else
 float z=depth(vUv);
 if(z<150.){
 float occlusion=0.;
 vec2 dir=vec2(cos(grain*3.14),sin(grain*3.14));
 for(int i=0;i<10;i++){
 vec2 off=dir*(.006+.052*float(i))/max(z,4.)*vec2(size.y/size.x,1.);
 float l=z-depth(vUv+off),r=z-depth(vUv-off);
 float bias=.008+z*.0004;
 float nearWeight=max(0.,1.-min(abs(l),abs(r))*.9);
 occlusion+=clamp((l+r-bias)/(.06+.027*float(i)),0.,1.)*nearWeight*step(max(l,r),1.3);
 dir=mat2(-.737,.676,-.676,-.737)*dir;
 }
 col*=exp(-.158*occlusion);
 }
 col+=.125*texture2D(b0,vUv).rgb+.14*texture2D(b1,vUv).rgb+.115*texture2D(b2,vUv).rgb+.112*texture2D(b3,vUv).rgb+.086*texture2D(b4,vUv).rgb;
 #endif
 col*=1.-.42*dot(vUv-.5,vUv-.5);
 col*=1.14;
 col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.);
 col=pow(col,vec3(.45455))+(grain-.5)*.009;
 gl_FragColor=vec4(col,1.);
 }`,
  });
  function resize() {
    const s = renderer.getDrawingBufferSize(finish.uniforms.size.value);
    frame.setSize(s.x, s.y);
    levels.forEach((l, i) =>
      l.setSize(Math.ceil(s.x / (2 << i)), Math.ceil(s.y / (2 << i))),
    );
  }
  function draw() {
    renderer.setRenderTarget(frame);
    renderer.render(world, cam);
    quad.material = blur;
    levels.forEach((l, i) => {
      const src = i ? levels[i - 1] : frame;
      blur.uniforms.src.value = src.texture;
      blur.uniforms.first.value = i ? 0 : 1;
      blur.uniforms.pixel.value.set(1 / src.width, 1 / src.height);
      renderer.setRenderTarget(l);
      renderer.render(pass, screen);
    });
    renderer.setRenderTarget(null);
    quad.material = finish;
    renderer.render(pass, screen);
  }
  return { maps, models, mirror, mirrors, draw, resize };
}

// Shared luminaires in room coordinates avoid a separate shadow camera for each pendant.
// Still geometry is baked into one mesh per material, so a whole floor costs a few draws.
function lighting(T, parts, night, deep) {
  const done = new Set();
  function shade(m) {
    if (!m?.isMeshStandardMaterial || done.has(m)) return;
    done.add(m);
    m.onBeforeCompile = (s) => {
      s.uniforms.dusk = night;
      s.uniforms.deep = deep;
      s.vertexShader =
        "varying vec3 houseP;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          `
 #include <project_vertex>
 vec4 localP=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 localP=instanceMatrix*localP;
 #endif
 houseP=(modelMatrix*localP).xyz;`,
        );
      s.fragmentShader =
        "uniform float dusk,deep;varying vec3 houseP;\n" +
        s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
 vec3 P=houseP;
 float inside=step(mix(-.02,-6.,deep),P.y)*step(P.y,14.63);
 // Height above the floor of the level that holds this point.
 float h=P.y<-.02?P.y+5.4:P.y>5.13?P.y-5.2:P.y;
 float wallGlow=exp(-1.7*abs(h-mix(3.9,2.9,step(5.13,P.y))));
 float ambient=mix(.93,.43,dusk);
 outgoingLight*=mix(1.-.5*dusk,ambient,inside);
 outgoingLight+=inside*diffuseColor.rgb*(.24+.53*wallGlow)*vec3(1.,.9,.88);
 #include <opaque_fragment>`,
        );
    };
  }
  const p = new T.Vector3(),
    n = new T.Vector3();
  function bake(list, inv) {
    let verts = 0,
      count = 0;
    for (const { geometry: g } of list) {
      verts += g.attributes.position.count;
      count += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(verts * 3),
      nor = new Float32Array(verts * 3),
      uv = new Float32Array(verts * 2),
      idx = new Uint32Array(count);
    let base = 0,
      at = 0;
    for (const m of list) {
      const { position, normal, uv: st } = m.geometry.attributes,
        index = m.geometry.index,
        matrix = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld),
        turn = new T.Matrix3().getNormalMatrix(matrix),
        flip = matrix.determinant() < 0;
      for (let k = 0; k < position.count; k++) {
        p.fromBufferAttribute(position, k).applyMatrix4(matrix).toArray(pos, (base + k) * 3);
        n.fromBufferAttribute(normal, k).applyMatrix3(turn).normalize().toArray(nor, (base + k) * 3);
        if (st) {
          uv[(base + k) * 2] = st.getX(k);
          uv[(base + k) * 2 + 1] = st.getY(k);
        }
      }
      const total = index ? index.count : position.count;
      for (let k = 0; k < total; k++) {
        const j = flip ? k - (k % 3) + [0, 2, 1][k % 3] : k;
        idx[at + k] = base + (index ? index.getX(j) : j);
      }
      at += total;
      base += position.count;
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.BufferAttribute(nor, 3));
    g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    g.setIndex(new T.BufferAttribute(idx, 1));
    return g;
  }
  for (const parent of parts) {
    parent.updateWorldMatrix(true, true);
    const inv = parent.matrixWorld.clone().invert(),
      sets = new Map(),
      still = new Map();
    parent.traverse((m) => {
      if (!m.isMesh || m.isReflector) return;
      shade(m.material);
      if (
        (m.material.transparent && !m.material.userData.batch) ||
        m.isInstancedMesh ||
        !m.geometry.attributes.normal
      )
        return;
      const key = m.geometry.id + "/" + m.material.id;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(m);
    });
    for (const list of sets.values()) {
      const first = list[0];
      // Heavy furniture repeats as instances. Everything else is baked.
      if (list.length > 1 && first.geometry.attributes.position.count > 1500) {
        const instances = new T.InstancedMesh(first.geometry, first.material, list.length);
        list.forEach((m, i) => {
          instances.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
          m.removeFromParent();
        });
        parent.add(instances);
      } else {
        if (!still.has(first.material)) still.set(first.material, []);
        still.get(first.material).push(...list);
      }
    }
    for (const [material, list] of still) {
      if (list.length < 2) continue;
      parent.add(new T.Mesh(bake(list, inv), material));
      for (const m of list) m.removeFromParent();
    }
  }
}
