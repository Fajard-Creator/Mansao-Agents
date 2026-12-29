var MansaoRender=(()=>{var _t=Object.defineProperty;var qa=Object.getOwnPropertyDescriptor;var Xa=Object.getOwnPropertyNames;var Ya=Object.prototype.hasOwnProperty;var Qa=(l,e)=>{for(var a in e)_t(l,a,{get:e[a],enumerable:!0})},Za=(l,e,a,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let u of Xa(e))!Ya.call(l,u)&&u!==a&&_t(l,u,{get:()=>e[u],enumerable:!(n=qa(e,u))||n.enumerable});return l};var Ka=l=>Za(_t({},"__esModule",{value:!0}),l);var or={};Qa(or,{DEGRAUS:()=>Wt,LUX:()=>Ot,QUALIDADE:()=>Ge,adotar:()=>Ia,criar:()=>rr,kelvin:()=>dt,patch:()=>Ht,somar:()=>Ua});var Tt=globalThis.THREE,{Box3:He,CubeCamera:Kt,Data3DTexture:$t,DirectionalLight:Jt,FloatType:St,HalfFloatType:Pt,Light:ea,LinearFilter:je,MathUtils:Ct,Mesh:ta,NearestFilter:zt,OrthographicCamera:aa,PlaneGeometry:ra,RGBAFormat:oa,Scene:ia,ShaderMaterial:Rt,Sphere:na,Vector3:Re,WebGLCubeRenderTarget:sa,WebGLRenderTarget:la}=Tt,ut=class extends Tt.WebGL3DRenderTarget{constructor(e,a,n,u={}){super(e,a,n);let{depthBuffer:c=!0,...d}=u;this.depthBuffer=c,Object.assign(this.texture,d)}},o=Tt;var Lt=new He,At=new na,ca=new Re,ua=new WeakMap;function ma(l){let e=[];if(l.traverse(c=>{c.isSunLight===!0&&c.visible===!0&&c.castShadow===!0&&e.push(c)}),e.length===0)return null;Lt.makeEmpty(),l.traverse(c=>{c.isMesh===!0&&c.castShadow===!0&&Lt.expandByObject(c)}),Lt.getBoundingSphere(At);let a=At.center,n=Math.max(At.radius,1),u=[];for(let c of e){let d=ua.get(c);d===void 0&&(d=new Jt,d.castShadow=!0,ua.set(c,d)),d.color.copy(c.color),d.intensity=c.intensity,d.shadow.mapSize.copy(c.shadow.mapSize);let T=d.shadow.camera;T.left=-n,T.right=n,T.top=n,T.bottom=-n,T.near=n*.5,T.far=n*3.5,T.updateProjectionMatrix(),ca.setFromMatrixPosition(c.matrixWorld).normalize(),d.target.position.copy(a),d.position.copy(a).addScaledVector(ca,n*2),l.add(d,d.target),d.target.updateMatrixWorld(),d.updateMatrixWorld(),c.visible=!1,u.push({sunLight:c,bakeLight:d})}return u}function fa(l,e){for(let{sunLight:a,bakeLight:n}of e)l.remove(n,n.target),a.visible=!0}var Ae=null,qe=null,Xe=null,Ye=null,da=0,Qe=null,Fe=null,Et=null,pa=0,va=0,ha=0,De=null,xa=0,ga=new Re,ba=new Re,Dt=new He,Le=null,mt=1,ft=class extends ea{constructor(e=1,a=1,n=1,u,c,d){super(16777215,1),this.isLightProbeGrid=!0,this.type="LightProbeGridWebGL",this.width=e,this.height=a,this.depth=n,this.resolution=new Re(u!==void 0?u:Math.max(1,Math.round(e)),c!==void 0?c:Math.max(1,Math.round(a)),d!==void 0?d:Math.max(1,Math.round(n))),this.boundingBox=new He,this.priority=0,this.texture=null,this._renderTarget=null,this._bounceTarget=null,this._bouncePass=-1,this.updateBoundingBox()}getProbePosition(e,a,n,u){let c=this.position,d=this.resolution,T=this.width,q=this.height,O=this.depth;return u.set(c.x-T/2+(e+.5)*T/d.x,c.y-q/2+(a+.5)*q/d.y,c.z-O/2+(n+.5)*O/d.z),u}updateBoundingBox(){ba.set(this.width,this.height,this.depth),this.boundingBox.setFromCenterAndSize(this.position,ba)}bake(e,a,n={}){let u=this.resolution,c=u.x*u.y*u.z,{bounces:d=0,start:T=0,count:q=c-T,pass:O=0}=n,w=T+q;if(!Number.isInteger(T)||!Number.isInteger(q)||T<0||q<0||w>c)throw new RangeError("THREE.LightProbeGridWebGL: Invalid probe range.");if(!Number.isInteger(O)||O<0||!Number.isInteger(d)||d<0)throw new RangeError("THREE.LightProbeGridWebGL: Pass and bounce counts must be non-negative integers.");if(d>0&&q!==c)throw new RangeError("THREE.LightProbeGridWebGL: For ranged baking, use pass instead of bounces.");if(q===0)return;if(O>0&&T>0&&this._bouncePass!==O)throw new Error("THREE.LightProbeGridWebGL: Start each indirect pass at probe 0.");this._ensureTextures(),this.updateBoundingBox(),er(n),tr(c),Ja();let Y=e.getRenderTarget(),I=e.getActiveCubeFace(),_=e.getActiveMipmapLevel(),J=e.autoClear,C=e.xr.enabled,de=e.shadowMap.autoUpdate,K=a.matrixWorldAutoUpdate,W=this.visible,b=this.texture,B=this._renderTarget,x=B.viewport.clone(),j=null;try{this.visible=!0,K===!0&&(a.updateMatrixWorld(!0),a.matrixWorldAutoUpdate=!1),j=ma(a),e.shadowMap.autoUpdate=!1,e.shadowMap.needsUpdate=!0;for(let ae=O;ae<=O+d;ae++)this._updateBakeTexture(e,ae,T),this._captureProbes(e,a,T,w),this._repackProbes(e,T,w)}finally{B.viewport.copy(x),e.setRenderTarget(Y,I,_),e.autoClear=J,e.xr.enabled=C,e.shadowMap.autoUpdate=de,j!==null&&fa(a,j),a.matrixWorldAutoUpdate=K,this.visible=W,this.texture=b}}_updateBakeTexture(e,a,n){if(a===0){this.texture=Le,n===0&&(this._bouncePass=-1);return}if(n===0){let u=this._renderTarget;this._bounceTarget===null&&(this._bounceTarget=u.clone()),e.initRenderTarget(u),e.initRenderTarget(this._bounceTarget),Dt.min.set(0,0,0),Dt.max.set(u.width,u.height,u.depth),e.copyTextureToTexture(u.texture,this._bounceTarget.texture,Dt),this._bouncePass=a}this.texture=this._bounceTarget.texture}_captureProbes(e,a,n,u){let{x:c,y:d,z:T}=this.resolution,q=c*T;Xe.material=Ye,Ye.uniforms.envMap.value=Fe.texture;for(let O=n;O<u;O++){let w=O%c,Y=Math.floor(O/q),I=Math.floor(O/c)%T;this.getProbePosition(w,Y,I,ga),Et.position.copy(ga),e.autoClear=!0,Et.update(e,a);let _=w+Y*c+I*c*d;e.autoClear=!1,De.viewport.set(0,_,9,1),e.setRenderTarget(De),e.render(Ae,qe)}}_repackProbes(e,a,n){let{x:u,y:c,z:d}=this.resolution,T=u*d,q=Math.floor(a/T),O=Math.floor(n/T),w=d+2*mt,Y=this._renderTarget;for(let I of Qe)I.uniforms.batchTexture.value=De.texture,I.uniforms.resolution.value.copy(this.resolution);for(let I=0;I<d;I++){let _=q*u+Ct.clamp(a%T-I*u,0,u),J=O*u+Ct.clamp(n%T-I*u,0,u);for(let C=_;C<J;){let de=C%u,K=Math.floor(C/u),W=Math.min(u-de,J-C),b=1;W===u&&(b=Math.min(c-K,Math.floor((J-C)/u))),Y.viewport.set(de,K,W,b);for(let B=0;B<7;B++){Xe.material=Qe[B],Xe.material.uniforms.sliceZ.value=I;let x=B*w;e.setRenderTarget(Y,x+mt+I),e.render(Ae,qe),I===0&&(e.setRenderTarget(Y,x),e.render(Ae,qe)),I===d-1&&(e.setRenderTarget(Y,x+mt+d),e.render(Ae,qe))}C+=W*b}}}_ensureTextures(){if(this._renderTarget!==null)return;let e=this.resolution,a=e.x,n=e.y,c=7*(e.z+2*mt),d=new ut(a,n,c,{format:oa,type:St,minFilter:je,magFilter:je,generateMipmaps:!1,depthBuffer:!1});this._renderTarget=d,this.texture=d.texture}dispose(){this._bounceTarget!==null&&(this._bounceTarget.dispose(),this._bounceTarget=null,this._bouncePass=-1),this._renderTarget!==null&&(this._renderTarget.dispose(),this._renderTarget=null,this.texture=null),super.dispose()}};function ya(){Ae===null&&(qe=new aa(-1,1,1,-1,0,1),Xe=new ta(new ra(2,2)),Ae=new ia,Ae.add(Xe))}function $a(l){ya(),l!==da&&(Ye!==null&&Ye.dispose(),Ye=new Rt({precision:"highp",defines:{CUBEMAP_SIZE:l},uniforms:{envMap:{value:null}},vertexShader:`
				void main() {
					gl_Position = vec4( position.xy, 0.0, 1.0 );
				}
			`,fragmentShader:`
				#include <common>

				uniform samplerCube envMap;

				void main() {

					int coefIndex = int( gl_FragCoord.x );

					vec3 accum0 = vec3( 0.0 );
					vec3 accum1 = vec3( 0.0 );
					vec3 accum2 = vec3( 0.0 );
					vec3 accum3 = vec3( 0.0 );
					vec3 accum4 = vec3( 0.0 );
					vec3 accum5 = vec3( 0.0 );
					vec3 accum6 = vec3( 0.0 );
					vec3 accum7 = vec3( 0.0 );
					vec3 accum8 = vec3( 0.0 );
					float totalWeight = 0.0;
					float pixelSize = 2.0 / float( CUBEMAP_SIZE );

					for ( int face = 0; face < 6; face ++ ) {

						for ( int iy = 0; iy < CUBEMAP_SIZE; iy ++ ) {

							for ( int ix = 0; ix < CUBEMAP_SIZE; ix ++ ) {

								// WebGL cubemaps have a left-handed orientation (flip = -1)
								float col = ( float( ix ) + 0.5 ) * pixelSize - 1.0;
								float row = 1.0 - ( float( iy ) + 0.5 ) * pixelSize;

								vec3 coord;

								if ( face == 0 ) coord = vec3( 1.0, row, -col );
								else if ( face == 1 ) coord = vec3( -1.0, row, col );
								else if ( face == 2 ) coord = vec3( col, 1.0, -row );
								else if ( face == 3 ) coord = vec3( col, -1.0, row );
								else if ( face == 4 ) coord = vec3( col, row, 1.0 );
								else coord = vec3( -col, row, -1.0 );

								float lengthSq = dot( coord, coord );
								float weight = 4.0 / ( sqrt( lengthSq ) * lengthSq );
								totalWeight += weight;

								vec3 dir = normalize( coord );
								vec3 cw = textureCube( envMap, coord ).rgb * weight;

								// band 0
								accum0 += cw * 0.282095;

								// band 1
								accum1 += cw * ( 0.488603 * dir.y );
								accum2 += cw * ( 0.488603 * dir.z );
								accum3 += cw * ( 0.488603 * dir.x );

								// band 2
								accum4 += cw * ( 1.092548 * ( dir.x * dir.y ) );
								accum5 += cw * ( 1.092548 * ( dir.y * dir.z ) );
								accum6 += cw * ( 0.315392 * ( 3.0 * dir.z * dir.z - 1.0 ) );
								accum7 += cw * ( 1.092548 * ( dir.x * dir.z ) );
								accum8 += cw * ( 0.546274 * ( dir.x * dir.x - dir.y * dir.y ) );

							}

						}

					}

					float norm = 4.0 * PI / totalWeight;

					vec3 accum;
					if ( coefIndex == 0 ) accum = accum0;
					else if ( coefIndex == 1 ) accum = accum1;
					else if ( coefIndex == 2 ) accum = accum2;
					else if ( coefIndex == 3 ) accum = accum3;
					else if ( coefIndex == 4 ) accum = accum4;
					else if ( coefIndex == 5 ) accum = accum5;
					else if ( coefIndex == 6 ) accum = accum6;
					else if ( coefIndex == 7 ) accum = accum7;
					else accum = accum8;

					gl_FragColor = vec4( accum * norm, 1.0 );

				}
			`}),da=l)}function Ja(){if(Qe!==null)return;ya();let l=`
		void main() {
			gl_Position = vec4( position.xy, 0.0, 1.0 );
		}
	`;Qe=[];for(let e=0;e<7;e++)Qe[e]=new Rt({precision:"highp",defines:{TEXTURE_INDEX:e},uniforms:{batchTexture:{value:null},resolution:{value:new Re},sliceZ:{value:0}},vertexShader:l,fragmentShader:`
				uniform sampler2D batchTexture;
				uniform vec3 resolution;
				uniform int sliceZ;

				void main() {

					int ix = int( gl_FragCoord.x );
					int iy = int( gl_FragCoord.y );
					int iz = sliceZ;

					int probeIndex = ix + iy * int( resolution.x ) + iz * int( resolution.x ) * int( resolution.y );

					// Read 9 SH coefficients from the batch texture row
					vec4 c0 = texelFetch( batchTexture, ivec2( 0, probeIndex ), 0 );
					vec4 c1 = texelFetch( batchTexture, ivec2( 1, probeIndex ), 0 );
					vec4 c2 = texelFetch( batchTexture, ivec2( 2, probeIndex ), 0 );
					vec4 c3 = texelFetch( batchTexture, ivec2( 3, probeIndex ), 0 );
					vec4 c4 = texelFetch( batchTexture, ivec2( 4, probeIndex ), 0 );
					vec4 c5 = texelFetch( batchTexture, ivec2( 5, probeIndex ), 0 );
					vec4 c6 = texelFetch( batchTexture, ivec2( 6, probeIndex ), 0 );
					vec4 c7 = texelFetch( batchTexture, ivec2( 7, probeIndex ), 0 );
					vec4 c8 = texelFetch( batchTexture, ivec2( 8, probeIndex ), 0 );

					// Pack into the output format for this texture index
					#if TEXTURE_INDEX == 0
						gl_FragColor = vec4( c0.rgb, c1.r );
					#elif TEXTURE_INDEX == 1
						gl_FragColor = vec4( c1.gb, c2.rg );
					#elif TEXTURE_INDEX == 2
						gl_FragColor = vec4( c2.b, c3.rgb );
					#elif TEXTURE_INDEX == 3
						gl_FragColor = vec4( c4.rgb, c5.r );
					#elif TEXTURE_INDEX == 4
						gl_FragColor = vec4( c5.gb, c6.rg );
					#elif TEXTURE_INDEX == 5
						gl_FragColor = vec4( c6.b, c7.rgb );
					#else
						gl_FragColor = vec4( c8.rgb, 0.0 );
					#endif

				}
			`})}function er(l){Le===null&&(Le=new $t(new Uint16Array(4),1,1,1),Le.type=Pt,Le.minFilter=je,Le.magFilter=je,Le.needsUpdate=!0);let{cubemapSize:e=8,near:a=.1,far:n=100}=l;(Fe===null||e!==pa||a!==va||n!==ha)&&(Fe!==null&&Fe.dispose(),Fe=new sa(e,{type:Pt}),Et=new Kt(a,n,Fe),pa=e,va=a,ha=n),$a(e)}function tr(l){(De===null||xa!==l)&&(De!==null&&De.dispose(),De=new la(9,l,{type:St,minFilter:zt,magFilter:zt,depthBuffer:!1}),xa=l)}var Ut="varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}",It=`varying vec2 vUv;uniform sampler2D src;uniform vec2 px;uniform float first;
// No 1\xBA n\xEDvel a entrada est\xE1 comprimida: a m\xE9dia j\xE1 sai ponderada (Karis) e a conta \xE9 desfeita no fim.
vec3 T(float x,float y){vec3 c=texture2D(src,vUv+px*vec2(x,y)).rgb;return first>.5?min(c,vec3(.985)):c;}
void main(){vec3 a=T(-2.,2.),b=T(0.,2.),c=T(2.,2.),d=T(-2.,0.),e=T(0.,0.),f=T(2.,0.),g=T(-2.,-2.),h=T(0.,-2.),i=T(2.,-2.),j=T(-1.,1.),k=T(1.,1.),l=T(-1.,-1.),m=T(1.,-1.);
vec3 A=(j+k+l+m)*.25,B=(a+b+d+e)*.25,C=(b+c+e+f)*.25,D=(d+e+g+h)*.25,E=(e+f+h+i)*.25;
vec3 r=A*.5+(B+C+D+E)*.125;if(first>.5)r/=max(1.-max(r.r,max(r.g,r.b)),.015);gl_FragColor=vec4(r,1.);}`,Ft=`varying vec2 vUv;uniform sampler2D src;uniform vec2 px;uniform float k;
void main(){vec3 s=texture2D(src,vUv).rgb*4.;
s+=2.*(texture2D(src,vUv+vec2(px.x,0.)).rgb+texture2D(src,vUv-vec2(px.x,0.)).rgb+texture2D(src,vUv+vec2(0.,px.y)).rgb+texture2D(src,vUv-vec2(0.,px.y)).rgb);
s+=texture2D(src,vUv+px).rgb+texture2D(src,vUv-px).rgb+texture2D(src,vUv+px*vec2(1.,-1.)).rgb+texture2D(src,vUv+px*vec2(-1.,1.)).rgb;
gl_FragColor=vec4(s/16.*k,k);}`,Bt=`varying vec2 vUv;uniform sampler2D src,bloom,olho;uniform float chave,exposure,bloomK,vignette,contrast,saturation;uniform vec3 balance,lift,gain;uniform vec2 aspect;
#include <tonemapping_pars_fragment>
vec3 toSRGB(vec3 c){return mix(1.055*pow(max(c,0.),vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308)));}
float L(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// ACES ajustado por Hill (RRT+ODT), sem o desvio de matiz do ajuste por canal que o projeto usa hoje.
vec3 hill(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){vec3 c=texture2D(src,vUv).rgb;c/=max(1.-max(c.r,max(c.g,c.b)),.012);c=mix(c,texture2D(bloom,vUv).rgb,bloomK);
vec2 q=(vUv-.5)*aspect;float r2=dot(q,q);c*=1./pow(1.+vignette*r2,2.);float m=max(texture2D(olho,vec2(.5)).r,.01);c*=exposure*clamp(sqrt(chave/m),.62,2.1)*balance;
#if TONE==0
 vec3 l=c;c=AgXToneMapping(c);
#elif TONE==1
 c=hill(c*1.25);
#elif TONE==2
 c=NeutralToneMapping(c);
#else
 // AgX para o que \xE9 neutro; cor saturada (o vermelho da marca, LED, holograma) guarda o matiz: o tom \xE9 aplicado s\xF3 ao
 // canal mais forte e o resto segue a propor\xE7\xE3o, clareando de leve no miolo muito brilhante.
 vec3 x=AgXToneMapping(c);float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),s=mx>0.?(mx-mn)/mx:0.;
 vec3 y=mix(c/max(mx,1e-5),vec3(1.),smoothstep(3.,40.,mx)*.45)*hill(vec3(mx*1.1)).g;c=mix(x,y,smoothstep(.72,.97,s));
#endif
c=pow(max(c,0.),vec3(1./2.2));c=mix(vec3(.42),c,contrast);c=lift+c*gain;float g=L(c);c=clamp(mix(vec3(g),c,saturation),0.,1.);c=pow(c,vec3(2.2));
gl_FragColor=vec4(toSRGB(c),1.);}`,kt=`varying vec2 vUv;uniform sampler2D src;uniform vec2 size;uniform float sharp,grain,time;
vec3 S(vec2 u){return texture2D(src,u).rgb;}
void main(){vec2 p=vUv*size,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o=w2/w;
vec2 a=(c-1.)/size,b=(c+o)/size,d=(c+2.)/size;
vec3 m=S(b)*w.x*w.y,s=m+S(vec2(b.x,a.y))*w.x*w0.y+S(vec2(b.x,d.y))*w.x*w3.y+S(vec2(a.x,b.y))*w0.x*w.y+S(vec2(d.x,b.y))*w3.x*w.y;float ws=w.x*w.y+w.x*w0.y+w.x*w3.y+w0.x*w.y+w3.x*w.y;s/=ws;
vec2 e=1./size;vec3 n=S(vUv+vec2(0.,e.y)),t=S(vUv-vec2(0.,e.y)),l=S(vUv-vec2(e.x,0.)),r=S(vUv+vec2(e.x,0.));vec3 lo=min(min(n,t),min(l,r)),hi=max(max(n,t),max(l,r));
s=clamp(s+(s-.25*(n+t+l+r))*sharp,min(lo,s),max(hi,s));
float h=fract(sin(dot(gl_FragCoord.xy+time*61.7,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.xy+time*17.3,vec2(39.346,11.135)))*24634.6345)-1.;
gl_FragColor=vec4(s+h*(grain*(1.-abs(2.*dot(s,vec3(.333))-1.))+1./255.),1.);}`,Gt=`uniform sampler2D src;uniform float alpha;
void main(){float s=0.,w=0.;for(int y=0;y<7;y++)for(int x=0;x<9;x++){vec2 u=(vec2(x,y)+.5)/vec2(9.,7.);vec2 d=u-.5;float k=exp(-dot(d,d)*5.);s+=k*log2(clamp(dot(textureLod(src,u,0.).rgb,vec3(.2126,.7152,.0722)),.01,6.));w+=k;}
gl_FragColor=vec4(exp2(s/w),0.,0.,alpha);}`;var Ma=`
uniform sampler2D mrAO; uniform vec2 mrPx;
#ifdef MR_LUZ2
uniform sampler2D mrLuzB; uniform vec2 mrPesos;
#endif
#ifdef MR_SALA
uniform vec3 mrBoxMin, mrBoxMax, mrBoxPos, mrRes; uniform highp sampler3D mrSH;
#endif
#ifdef MR_PLANAR
uniform sampler2D mrPlanar, mrPlanarDepth; uniform mat4 mrPlanarVP, mrPlanarInv; uniform vec3 mrPlanarInfo; uniform float mrPlanarY; // ligado, altura em px, tan(fov/2)
#endif
#ifndef MR_SALA
uniform highp sampler3D mrCA, mrCB; uniform float mrYs[8]; uniform vec4 mrCInfo; uniform sampler2D mrInterno;
#endif
uniform vec4 mrLuz, mrNevoa; uniform vec3 mrLed, mrPlaneta, mrOnda; // mrLuz: lumin\xE1rias, vermelho, c\xE9u, campo ligado
vec4 mrPl = vec4( 0. ), mrA = vec4( 0., 0., 0., 1. ), mrB = vec4( 0. );
vec3 mrWorld(){ return cameraPosition - vViewPosition * mat3( viewMatrix ); }
// Pulso do Ultron: uma onda que sobe pela casa (mrOnda: altura, for\xE7a, largura).
float mrPulso( float y ){ float d = ( y - mrOnda.x ) / mrOnda.z; return mrLuz.y * ( 1. + mrOnda.y * exp( -d * d ) ); }
#ifndef MR_SALA
// Campo de luz da casa: cada andar tem as suas fatias, ent\xE3o nada vaza pela laje.
void mrCampo( vec3 P, vec3 n ){
  vec3 q = P + n * vec3( .5, .3, .5 ); vec2 u = q.xz / ( 2. * mrCInfo.x ) + .5;
  if ( mrLuz.w < .5 || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. || q.y < mrYs[ 0 ] - .3 || q.y > mrYs[ int( mrCInfo.y ) ] + .2 ) return;
  int k = 0; for ( int i = 1; i < 7; i ++ ) if ( float( i ) < mrCInfo.y && q.y > mrYs[ i ] - .02 ) k = i;
  float t = clamp( ( q.y - mrYs[ k ] ) / ( mrYs[ k + 1 ] - mrYs[ k ] ), 0., 1. ), v = ( float( k ) * mrCInfo.z + .5 + t * ( mrCInfo.z - 1. ) ) / ( mrCInfo.y * mrCInfo.z );
  mrA = texture( mrCA, vec3( u, v ) ); mrB = texture( mrCB, vec3( u, v ) );
}
vec3 mrCampoLuz( vec3 P, vec3 n ){
  return mrA.rgb * mrLuz.x * max( 0., 1. + dot( mrB.xyz, n ) ) + mrLed * mrB.a * mrPulso( P.y ) * ( .55 + .45 * dot( n, normalize( mrPlaneta - P ) ) );
}
#endif
#ifdef MR_SALA
// Luz difusa indireta das sondas (harm\xF4nicos esf\xE9ricos L2 em textura 3D). Mesmo formato do LightProbeGridWebGL do three.
vec3 mrSondas( vec3 P, vec3 n ){
  vec3 g = mrBoxMax - mrBoxMin, u = clamp( ( P + n * g / mrRes * .5 - mrBoxMin ) / g, .5 / mrRes, 1. - .5 / mrRes );
  float s = mrRes.z + 2., d = 7. * s, z = u.z * mrRes.z + 1.;
  vec4 a = texture( mrSH, vec3( u.xy, z / d ) ), b = texture( mrSH, vec3( u.xy, ( z + s ) / d ) ), c = texture( mrSH, vec3( u.xy, ( z + 2. * s ) / d ) ), e = texture( mrSH, vec3( u.xy, ( z + 3. * s ) / d ) ), f = texture( mrSH, vec3( u.xy, ( z + 4. * s ) / d ) ), h = texture( mrSH, vec3( u.xy, ( z + 5. * s ) / d ) ), i = texture( mrSH, vec3( u.xy, ( z + 6. * s ) / d ) );
  vec3 r = a.xyz * .886227 + 1.023328 * ( vec3( a.w, b.xy ) * n.y + vec3( b.zw, c.x ) * n.z + c.yzw * n.x )
    + .858086 * ( e.xyz * n.x * n.y + vec3( e.w, f.xy ) * n.y * n.z + h.yzw * n.x * n.z ) + vec3( f.zw, h.x ) * ( .743125 * n.z * n.z - .247708 ) + i.xyz * .429043 * ( n.x * n.x - n.y * n.y );
  return max( r, vec3( 0. ) );
}
#endif
`,wa=`
#ifdef MR_SALA
{ vec3 P = clamp( mrWorld(), mrBoxMin + .01, mrBoxMax - .01 );
  vec3 f = max( ( mrBoxMax - P ) / reflectVec, ( mrBoxMin - P ) / reflectVec );
  reflectVec = normalize( P + reflectVec * min( min( f.x, f.y ), f.z ) - mrBoxPos ); }
#endif
`,_a=`
#ifdef MR_PLANAR
{ vec3 wN = inverseTransformDirection( normal, viewMatrix );
  if ( mrPlanarInfo.x > .5 && wN.y > .8 && abs( mrWorld().y - mrPlanarY ) < .3 ) {
    vec3 P = mrWorld(), V = normalize( P - cameraPosition );
    vec4 c0 = mrPlanarVP * vec4( P, 1. ); vec2 uv0 = c0.xy / c0.w * .5 + .5;
    float z = textureLod( mrPlanarDepth, uv0, 0. ).r;
    vec4 h = mrPlanarInv * vec4( uv0 * 2. - 1., z * 2. - 1., 1. ); vec3 H = h.xyz / h.w;
    float d = min( distance( H, P ), 40. );
    vec4 c1 = mrPlanarVP * vec4( P + reflect( V, wN ) * d, 1. ); vec2 uv = c1.xy / c1.w * .5 + .5;
    float px = 1.3 * roughness * roughness * d / ( ( d + distance( P, cameraPosition ) ) * mrPlanarInfo.z * 2. ) * mrPlanarInfo.y;
    float lod = log2( max( px, 1. ) ); vec2 o = exp2( lod ) / vec2( textureSize( mrPlanar, 0 ) );
    vec3 s = textureLod( mrPlanar, uv, lod ).rgb * 2.
      + textureLod( mrPlanar, uv + o * vec2( .9, .3 ), lod ).rgb + textureLod( mrPlanar, uv + o * vec2( -.9, -.3 ), lod ).rgb
      + textureLod( mrPlanar, uv + o * vec2( -.3, .9 ), lod ).rgb + textureLod( mrPlanar, uv + o * vec2( .3, -.9 ), lod ).rgb;
    vec2 e = smoothstep( vec2( 0. ), vec2( .02 ), min( uv, 1. - uv ) );
    mrPl = vec4( s / 6., e.x * e.y );
  }
}
#endif
`,Ta=`
#ifdef USE_LIGHTMAP
  iblIrradiance = irradiance; irradiance = vec3( 0. );
#elif defined( MR_SALA )
  iblIrradiance = irradiance + mrSondas( mrWorld(), inverseTransformDirection( geometryNormal, viewMatrix ) ); irradiance = vec3( 0. );
#endif
#ifndef MR_SALA
{ vec3 P = mrWorld(), N = inverseTransformDirection( geometryNormal, viewMatrix ); mrCampo( P, N );
  #ifndef USE_LIGHTMAP
  iblIrradiance = iblIrradiance * mrA.a * mrLuz.z + PI * mrCampoLuz( P, N );
  #endif
  // Reflexo de interior: um ambiente de est\xFAdio na cor e na for\xE7a da luz daquela sala, mais o c\xE9u que o ponto enxerga.
  #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
  if ( mrLuz.w > .5 ) {
    float vc = smoothstep( 0., .6, mrA.a ); vec3 R = reflect( -geometryViewDir, geometryNormal ); R = inverseTransformDirection( normalize( mix( R, geometryNormal, material.roughness * material.roughness ) ), viewMatrix );
    vec3 sala = textureCubeUV( mrInterno, R, material.roughness ).rgb * mrCampoLuz( P, R );
    radiance = radiance * vc + sala * ( 1. - .7 * vc );
    #ifdef USE_CLEARCOAT
    clearcoatRadiance = clearcoatRadiance * vc + sala * ( 1. - .7 * vc );
    #endif
  }
  #endif
}
#endif
#ifdef MR_PLANAR
radiance = mix( radiance, mrPl.rgb, mrPl.a );
#endif
`,Sa=`
#ifdef MR_LED
totalEmissiveRadiance *= mrPulso( mrWorld().y );
#endif
`,Pa=`
outgoingLight = mix( outgoingLight, mrNevoa.rgb, 1. - exp( -length( vViewPosition ) * mrNevoa.w * 1.4 ) );
`,Ca=`
#ifdef OPAQUE
{ float k = texture2D( mrAO, gl_FragCoord.xy * mrPx ).r;
  #ifdef USE_LIGHTMAP
  k = mix( 1., k, .55 ); // o lightmap j\xE1 traz a sombra de contato do que \xE9 fixo
  #endif
  vec3 al = material.diffuseColor, a = 2.0404 * al - .3324, b = -4.7951 * al + .6417, c = 2.7552 * al + .6903;
  reflectedLight.indirectDiffuse *= max( vec3( k ), ( ( k * a + b ) * k + c ) * k );
  reflectedLight.indirectSpecular *= computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), k, material.roughness );
  reflectedLight.directDiffuse *= mix( 1., k, .35 );
}
#endif
`,za=`
#ifdef MR_VIDRO
{ float f = .04 + .96 * pow( 1. - saturate( abs( dot( geometryNormal, geometryViewDir ) ) ), 5. ); f = 2. * f / ( 1. + f );
  gl_FragColor = vec4( totalSpecular * 1.9 + totalDiffuse * diffuseColor.a, saturate( diffuseColor.a + f ) ); }
#endif
`,Ra=`
#ifdef MR_LUZ2
  vec4 lightMapTexel = texture2D( lightMap, vLightMapUv ) * mrPesos.x + texture2D( mrLuzB, vLightMapUv ) * mrPesos.y;
#else
  vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
#endif
`,La=l=>l.replace("#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )",`#ifdef MR_LUZ2
 reflectedLight.directDiffuse = vec3( 0. );
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`).replace("#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )",`vec3 mrSol = reflectedLight.directDiffuse;
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )`).replace("#if defined( RE_IndirectDiffuse )",`#ifdef MR_LUZ2
 reflectedLight.directDiffuse = mrSol;
#endif
#if defined( RE_IndirectDiffuse )`);function dt(l){let e=l/100,a=c=>Math.min(255,Math.max(0,c))/255,n=[e<=66?1:a(329.7*(e-60)**-.1332),e<=66?a(99.47*Math.log(e)-161.12):a(288.12*(e-60)**-.0755),e>=66?1:e<=19?0:a(138.52*Math.log(e-10)-305.04)].map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4),u=.2126*n[0]+.7152*n[1]+.0722*n[2];return n.map(c=>c/u)}var Ot=1/250,Vt=(l,e,a)=>{let n=!1;for(let u=0,c=l.length-1;u<l.length;c=u++)l[u][1]>a!=l[c][1]>a&&e<(l[c][0]-l[u][0])*(a-l[u][1])/(l[c][1]-l[u][1])+l[u][0]&&(n=!n);return n},Aa={galeria:{lux:200,k:3500},vazio:{lux:90,k:4e3}};function Da(l,{n:e=70,fatias:a=8,meia:n=26,ajuste:u={}}={}){let c=Object.keys(l.niveis).sort((b,B)=>l.niveis[b].y-l.niveis[B].y),d=c.map(b=>l.niveis[b].y),T=l.niveis_y?.H??d.at(-1)+3.9,q=2*n/e,O=e*e*a*c.length,w=new Float32Array(O*4),Y=new Float32Array(O*4),I=[],_=b=>(b+.5)*q-n,J=l.niveis[1]?.laje.vazio?.r??8,C=l.planeta,de=l.materiais.paletas;c.forEach((b,B)=>{let x=l.niveis[b],j=x.pe_direito,ae=(d[B+1]??T)-x.y,ee=new Int16Array(e*e).fill(-1),se=[],Pe=x.laje.borda;x.comodos.forEach((m,M)=>{let g=m.poligono,A=g.map(y=>y[0]),D=g.map(y=>y[1]),N=de[m.paleta]?.luz||{},F=u[m.id]||{};se[M]={id:m.id,fora:!!m.externo,lux:F.lux??N.lux_projeto??200,k:F.kelvin??N.temperatura_k??3500,cel:[]};for(let y=0;y<e;y++)for(let S=0;S<e;S++){let E=_(S),z=_(y);E<Math.min(...A)||E>Math.max(...A)||z<Math.min(...D)||z>Math.max(...D)||Vt(g,E,z)&&(ee[y*e+S]=M,se[M].cel.push([E,z]))}});let Ke=m=>(se.push({id:m+"_"+b,fora:!1,lux:Aa[m].lux,k:Aa[m].k,cel:[]}),se.length-1),vt=Ke("galeria"),jt=Ke("vazio");for(let m=0;m<e;m++)for(let M=0;M<e;M++){let g=m*e+M,A=_(M),D=_(m),N=Math.hypot(A,D);if(ee[g]>=0)continue;let F=b!=="S"&&N<J?jt:b!=="S"&&N<11.2?vt:-1;F>=0&&(ee[g]=F,se[F].cel.push([A,D]))}let Me=ee.slice();for(let m=1;m<e-1;m++)for(let M=1;M<e-1;M++){let g=m*e+M;if(Me[g]<0&&Vt(Pe,_(M),_(m))){for(let A of[-1,1,-e,e])if(Me[g+A]>=0&&!se[Me[g+A]].fora){ee[g]=Me[g+A];break}}}let ce=new Float32Array(e*e).fill(1e3);for(let m=0;m<e*e;m++)(ee[m]<0||se[ee[m]].fora)&&(ce[m]=0);for(let m=0;m<2;m++)for(let M=0;M<e*e;M++){let g=m?e*e-1-M:M,A=g%e,D=g/e|0;for(let[N,F,y]of m?[[1,0,1],[0,1,1],[1,1,1.41],[-1,1,1.41]]:[[-1,0,1],[0,-1,1],[-1,-1,1.41],[1,-1,1.41]]){let S=A+N,E=D+F;S>=0&&E>=0&&S<e&&E<e&&(ce[g]=Math.min(ce[g],ce[E*e+S]+y*q))}}for(let m of se){let M=m.cel.length,g=M*q*q;if(m.lum=[],!M||m.fora)continue;let A=m.id.startsWith("vazio")||m.id==="comando"?0:Math.max(1,Math.min(m.id.startsWith("galeria")?16:12,Math.round(g/6.5))),D=Array.from({length:A},(y,S)=>m.cel[Math.floor((S+.5)*M/A)].slice());for(let y=0;A&&y<8;y++){let S=D.map(()=>[0,0,0]);for(let E of m.cel){let z=0,re=1e9;D.forEach(($,xe)=>{let ue=($[0]-E[0])**2+($[1]-E[1])**2;ue<re&&(re=ue,z=xe)}),S[z][0]+=E[0],S[z][1]+=E[1],S[z][2]++}D=D.map((E,z)=>S[z][2]?[S[z][0]/S[z][2],S[z][1]/S[z][2]]:E)}m.cor=dt(m.k),m.E=m.lux*Ot;let N=j-.8,F=m.cel.reduce((y,S)=>y+D.reduce((E,z)=>{let re=(z[0]-S[0])**2+(z[1]-S[1])**2+N*N;return E+N*N*N/re**2.5},0),0)/Math.max(1,M);m.cd=A?m.E*.8/F:0,m.lum=D;for(let y of D)I.push({sala:m.id,nivel:b,x:+y[0].toFixed(2),y:+(x.y+j).toFixed(2),z:+y[1].toFixed(2),cd:m.cd,cor:m.cor,kelvin:m.k})}for(let m=0;m<a;m++){let M=x.y+m/(a-1)*ae;for(let g=0;g<e*e;g++){let A=((B*a+m)*e*e+g)*4,D=_(g%e),N=_(g/e|0),F=Math.hypot(D,N),y=se[ee[g]],S=B<c.length-1&&Vt(Pe,D,N),E=0,z=0,re=0,$=0,xe=0,ue=0,Ce=1;if(!y||y.fora)Ce=S&&b!=="4"?.55:1;else{let H=y.E*.24/Math.PI;xe=-.25*H;for(let Q of y.lum){let Ee=Q[0]-D,Ue=Math.max(.35,x.y+j-M),_e=Q[1]-N,te=Math.max(.6,Ee*Ee+Ue*Ue+_e*_e),me=Math.sqrt(te),ie=y.cd*(Ue/me)**2/te,fe=ie/(4*Math.PI);H+=fe,$+=2*fe*Ee/me,xe+=2*fe*Ue/me,ue+=2*fe*_e/me}let we=y.cor||dt(y.k);E=H*we[0],z=H*we[1],re=H*we[2];let oe=Math.max(1,Math.hypot($,xe,ue)/H/.95)*H;$/=oe,xe/=oe,ue/=oe,Ce=b==="S"?.12*Math.exp(-ce[g]/3):.5*Math.exp(-ce[g]/3.2),F<11.2&&b!=="S"&&(Ce=Math.max(Ce,(F<J?.45:.2)*Math.exp(-(T-M)/9)))}let X=0;if(C&&b!=="S"&&F<11.2){let H=Math.max(C.r,Math.hypot(D-C.x,M-C.y,N-C.z)),we=1;for(let oe of d.slice(2))if(oe>C.y!=oe>M||Math.abs(oe-M)<.001){let Q=(oe-C.y)/(M-C.y||.001);Q>0&&Q<1&&Math.hypot(C.x+(D-C.x)*Q,C.z+(N-C.z)*Q)>J&&(we=.12)}X+=.85*we*(C.r/H)**2}if(b!=="S"){let H=Math.abs(F-J);B>1&&(X+=.05/(.15+H*H+Math.min((M-x.y)**2,(M-x.y-ae)**2)))}w.set([E,z,re,Ce],A),Y.set([$,xe,ue,X],A)}for(let g of[w,Y])for(let A=0;A<2;A++){let D=(B*a+m)*e*e*4,N=g.slice(D,D+e*e*4);for(let F=0;F<e*e;F++){if(ee[F]<0)continue;let y=[F];for(let[S,E]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){let z=F%e+S,re=(F/e|0)+E;z>=0&&re>=0&&z<e&&re<e&&ee[re*e+z]===ee[F]&&y.push(re*e+z)}for(let S=0;S<4;S++){let E=0;for(let z of y)E+=N[z*4+S];g[D+F*4+S]=E/y.length}}}}});let K=b=>{let B=new Uint16Array(b.length);for(let j=0;j<b.length;j++)B[j]=o.DataUtils.toHalfFloat(b[j]);let x=new o.Data3DTexture(B,e,e,a*c.length);return Object.assign(x,{type:o.HalfFloatType,format:o.RGBAFormat,minFilter:o.LinearFilter,magFilter:o.LinearFilter,unpackAlignment:1,needsUpdate:!0}),x},W=[...d,T];for(;W.length<8;)W.push(1e4);return{A:K(w),B:K(Y),alturas:W,niveis:c.length,fatias:a,meia:n,luminarias:I,bytes:O*16}}var Ze=globalThis.Kit,Ea=l=>{let e=new o.DataTexture(new Uint8Array([l,l,l,255]),1,1);return e.needsUpdate=!0,e},Be=Ea(255),ke=Ea(0),pt=new o.Data3DTexture(new Uint16Array(4),1,1,1);Object.assign(pt,{type:o.HalfFloatType,minFilter:o.LinearFilter,magFilter:o.LinearFilter,needsUpdate:!0});var L={mrAO:{value:Be},mrPx:{value:new o.Vector2(1,1)},mrCA:{value:pt},mrCB:{value:pt},mrYs:{value:new Array(8).fill(1e4)},mrCInfo:{value:new o.Vector4(26,1,8,0)},mrInterno:{value:ke},mrLuz:{value:new o.Vector4(1,.6,1,0)},mrNevoa:{value:new o.Vector4(0,0,0,0)},mrLed:{value:new o.Vector3(1,.012,.014)},mrPlaneta:{value:new o.Vector3(0,11.7,0)},mrOnda:{value:new o.Vector3(-99,0,1.4)}};function Ht(l,e){Object.assign(l.uniforms,L,e.userData.mr||{});let a=(u,c)=>l.fragmentShader=l.fragmentShader.replace(`#include <${u}>`,c),n=o.ShaderChunk.envmap_physical_pars_fragment.replace("vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );",`${wa}
 vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );
${_a}`);a("envmap_physical_pars_fragment",Ma+n),a("lights_fragment_maps",o.ShaderChunk.lights_fragment_maps.replace("vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );",Ra)+Ta),a("lights_fragment_begin",La(o.ShaderChunk.lights_fragment_begin)),a("aomap_fragment",o.ShaderChunk.aomap_fragment+Ca),a("emissivemap_fragment",`#include <emissivemap_fragment>
`+Sa),a("opaque_fragment",Pa+`#include <opaque_fragment>
`+za),e.defines?.MR_VIDRO!==void 0&&a("premultiplied_alpha_fragment","")}o.ShaderChunk.tonemapping_pars_fragment=o.ShaderChunk.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }","vec3 CustomToneMapping( vec3 color ) { color = max( color, vec3( 0. ) ); return color / ( 1. + max( color.r, max( color.g, color.b ) ) ); }");var Ua=l=>Object.assign(l,{transparent:!0,premultipliedAlpha:!0,blending:o.CustomBlending,blendSrc:o.OneFactor,blendDst:o.OneMinusSrcColorFactor,needsUpdate:!0});function Ia(l){l.traverse(e=>{for(let a of[e.material].flat())if(!(!a||a.userData.mrPronto)){if(a.userData.mrPronto=!0,a.isShaderMaterial&&!a.isRawShaderMaterial&&!a.fragmentShader.includes("tonemapping_fragment")){let n=a.fragmentShader,u=n.lastIndexOf("}");a.fragmentShader=n.slice(0,u)+`
#include <tonemapping_fragment>
#include <premultiplied_alpha_fragment>
`+n.slice(u),a.needsUpdate=!0}if(a.blending===o.AdditiveBlending&&Ua(a),a.isMeshStandardMaterial&&Object.hasOwn(a,"onBeforeCompile")){let n=a.onBeforeCompile,u=Object.hasOwn(a,"customProgramCacheKey")?a.customProgramCacheKey.bind(a):()=>n.toString();a.onBeforeCompile=(c,d)=>{n.call(a,c,d),Ht(c,a)},a.customProgramCacheKey=()=>"mr|"+u(),a.needsUpdate=!0}}})}o.MeshStandardMaterial.prototype.onBeforeCompile=function(l){Ht(l,this)};var Nt=class extends ft{_updateBakeTexture(e,a,n){if(n===0&&a>0){let u=this._renderTarget;this._renderTarget=this._bounceTarget,this._bounceTarget=u,this._ensureTextures(),this._bouncePass=a}this.aoTrocar?.(a===0?pt:this._bounceTarget.texture)}bake(e,a,n){super.bake(e,a,n),this.texture=this._renderTarget.texture,this.aoTrocar?.(this.texture)}},Ge={alta:{escala:1,msaa:4,ao:"Medium",sombra:4096,espelho:.5,smaa:!0,bloom:7,focos:6},leve:{escala:.8,msaa:2,ao:null,sombra:1024,espelho:0,smaa:!1,bloom:5,focos:0}},Wt=[{escala:1},{escala:.9},{escala:.82},{escala:.75},{espelho:.35},{sombraACada:3},{espelho:0},{escala:.67},{ao:"Low"},{escala:.6},{escala:.52}];function rr(l,e,a,n,{qualidade:u="alta",tom:c=3,fps:d=60,auto:T=!0,exposicao:q=1.3,dpr:O=2}={}){let w={...Ge[u]},Y=u,I=0;e.info.autoReset=!1,e.toneMapping=o.CustomToneMapping,e.outputColorSpace=o.LinearSRGBColorSpace,e.shadowMap.enabled=!0,e.shadowMap.type=o.PCFSoftShadowMap,e.shadowMap.autoUpdate=!1,Ze.RectAreaLightUniformsLib.init();let _=new o.DirectionalLight(16777215,0),J=new o.Vector3(.5,.6,.5),C={x:1e9,y:0,z:0,raio:0};_.castShadow=!0,_.shadow.mapSize.setScalar(w.sombra),_.shadow.bias=-4e-4,_.shadow.normalBias=.03,a.add(_,_.target);function de(r,i,t,s){let v=s/4;[r,i,t]=[r,i,t].map(f=>Math.round(f/v)*v),!(C.x===r&&C.y===i&&C.z===t&&C.raio===s)&&(Object.assign(C,{x:r,y:i,z:t,raio:s}),_.target.position.set(r,i,t),_.position.copy(J).normalize().multiplyScalar(s*3).add(_.target.position),Object.assign(_.shadow.camera,{left:-s,right:s,top:s,bottom:-s,near:.5,far:s*6}),_.shadow.camera.updateProjectionMatrix(),K=!0)}let K=!0,W=new o.Vector3,b=new o.Vector3,B=null,x=null,j=0,ae=0,ee=-1,se=new o.WebGLCubeRenderTarget(256,{type:o.HalfFloatType}),Pe=new o.CubeCamera(1,9e3,se);function Ke(r,{olho:i=[0,9,27]}={}){x=r,Pe.position.set(...i),x.parent||a.add(x),x.traverse(t=>{(t.isMesh||t.isPoints||t.isSprite)&&(t.userData.semAO=!0)}),Me(!0)}let vt=new o.Vector3,jt=new o.Color;function Me(r){if(!x)return;let i=x.uniformes,t=j;x.noite=t;let s=t<.5,v=s?1-2*t:2*t-1,f=s?i.solCor.value:i.luaCor.value,R=Math.max(f.x,f.y,f.z);_.color.setRGB(f.x/R,f.y/R,f.z/R),_.intensity=Math.PI*R*v;let V=s?i.solDir.value:i.luaDir.value;J.distanceTo(V)>1e-4&&(J.copy(V),C.raio=0);let p=i.amb.value,h=i.expo.value,k=ne=>p[1+ne]?[1,2,3,4].reduce((P,G)=>P.add(vt.copy(p[G+ne])),new o.Vector3).multiplyScalar(.25):new o.Vector3,Z=k(0).multiplyScalar(h.x*(1-t)).add(k(5).multiplyScalar(h.y*t)).multiplyScalar(.93);if(L.mrNevoa.value.set(Z.x,Z.y,Z.z,i.nevoa.value),L.mrLuz.value.y=(.6+.4*t)*M,r||Math.abs(t-ee)>.12||t===ae&&t!==ee){ee=t;let ne=a.children.map(he=>he.visible);a.children.forEach(he=>he.visible=he===x||he.isLight);let P=a.environment,G=L.mrNevoa.value.w;a.environment=null;let le=e.autoClear,ve=e.shadowMap.needsUpdate;e.autoClear=!0,e.shadowMap.needsUpdate=!1,Pe.updateMatrixWorld(),x.update?.(x.uniformes.tempo.value,Pe),Pe.update(e,a),e.autoClear=le,e.shadowMap.needsUpdate=ve,a.children.forEach((he,ye)=>he.visible=ne[ye]);let wt=B;B=ce.fromCubemap(se.texture),a.environment=B.texture,wt?.dispose()}}let ce=new o.PMREMGenerator(e);function m(r,{forca:i=1,giro:t=0,teto:s=40,tinta:v=[1,1,1]}={}){let{data:f,width:R,height:V}=r.image,p=f.length/R/V,h=r.type===o.HalfFloatType,k=new f.constructor(f.length),Z=Math.round(t/(2*Math.PI)*R),ne=h?o.DataUtils.fromHalfFloat:le=>le,P=h?o.DataUtils.toHalfFloat:le=>le;for(let le=0;le<V;le++)for(let ve=0;ve<R;ve++){let wt=(le*R+ve)*p,he=(le*R+((ve+Z)%R+R)%R)*p;for(let ye=0;ye<p;ye++)k[wt+ye]=ye<3?P(Math.min(s,ne(f[he+ye])*i*v[ye])):f[he+ye]}let G=new o.DataTexture(k,R,V,r.format,r.type);return Object.assign(G,{mapping:o.EquirectangularReflectionMapping,colorSpace:r.colorSpace,flipY:r.flipY,minFilter:o.LinearFilter,magFilter:o.LinearFilter,wrapS:o.RepeatWrapping,needsUpdate:!0}),B?.dispose(),B=ce.fromEquirectangular(G),a.background=G,a.environment=B.texture,G}let M=1,g=-1,A=[],D=0;function N(r,i={}){let t=Da(r,i);return L.mrCA.value.dispose?.(),L.mrCB.value.dispose?.(),L.mrCA.value=t.A,L.mrCB.value=t.B,L.mrYs.value=t.alturas,L.mrCInfo.value.set(t.meia,t.niveis,t.fatias,0),L.mrLuz.value.w=1,r.planeta&&L.mrPlaneta.value.set(r.planeta.x,r.planeta.y,r.planeta.z),A=t.luminarias,L.mrInterno.value===ke&&F(),t}function F(){let r=new o.Scene,i=(p,h,k,Z,ne,P,G,le=o.FrontSide)=>{let ve=new o.Mesh(new o.BoxGeometry(h,k,Z),new o.MeshBasicMaterial({color:new o.Color(p,p,p),side:le,toneMapped:!1}));return ve.position.set(ne,P,G),r.add(ve),ve};i(.42,12,4,12,0,0,0,o.BackSide),i(.16,12,.02,12,0,-1.6,0);for(let p of[-3.4,0,3.4])i(7,.22,.02,9,p,1.95,0);for(let p of[-3,3])i(12,.3,.02,.3,1.7,1.94,p);i(1.7,.02,2.6,7,5.95,.1,0);for(let p of[-3.5,-1.2,1.2,3.5])i(.05,.05,2.7,.08,5.9,.1,p);i(.08,4,2,.05,-1,0,-5.95);let t=new o.WebGLCubeRenderTarget(16,{type:o.FloatType}),s=new o.CubeCamera(.05,50,t),v=new Float32Array(256*4);s.updateMatrixWorld(),s.update(e,r);let f=0;for(let p=0;p<6;p++){e.readRenderTargetPixels(t,0,0,16,16,v,p);for(let h=0;h<v.length;h+=4)f+=v[h]}f/=6*256,t.dispose(),r.children.forEach(p=>p.material.color.multiplyScalar(1/f));let R=new o.WebGLCubeRenderTarget(256,{type:o.HalfFloatType}),V=new o.CubeCamera(.05,50,R);V.updateMatrixWorld(),V.update(e,r),L.mrInterno.value=ce.fromCubemap(R.texture).texture,R.dispose()}let y=Array.from({length:Ge.alta.focos},(r,i)=>{let t=new o.SpotLight(16777215,0,8,.85,.75,2);return t.userData={lum:null,novo:null,g:0},i<2&&(t.castShadow=!0,t.shadow.mapSize.set(1024,1024),t.shadow.bias=-2e-4,t.shadow.normalBias=.015,t.shadow.camera.near=.3),t.visible=i<w.focos,a.add(t,t.target),t});function S(r){if(!(!w.focos||!A.length)){if((D-=r)<=0){D=.25,n.getWorldDirection(b),W.copy(n.position).addScaledVector(b,3.5);let i=A.filter(t=>t.y>n.position.y-.3&&t.y-n.position.y<5.6).map(t=>[Math.hypot(t.x-W.x,t.z-W.z),t]).filter(t=>t[0]<9).sort((t,s)=>t[0]-s[0]).slice(0,w.focos).map(t=>t[1]);for(let t of y)i.includes(t.userData.novo)?i.splice(i.indexOf(t.userData.novo),1):t.userData.novo=null;for(let t of y)t.userData.novo||(t.userData.novo=i.shift()||null)}for(let i of y){let t=i.userData,s=t.lum===t.novo;t.g+=((s&&t.lum?1:0)-t.g)*Math.min(1,r*5),!s&&t.g<.03&&(t.lum=t.novo,t.lum&&(i.position.set(t.lum.x,t.lum.y-.06,t.lum.z),i.target.position.set(t.lum.x,t.lum.y-3,t.lum.z),i.color.setRGB(...t.lum.cor.map(v=>v/Math.max(...t.lum.cor))),K=!0)),i.intensity=t.lum?t.g*1.5*t.lum.cd*Math.max(...t.lum.cor)*L.mrLuz.value.x:0}}}let E=(r=9,i=16718362)=>{let t=new o.MeshStandardMaterial({color:0,roughness:1,emissive:i,emissiveIntensity:r});return t.defines={...t.defines,MR_LED:""},t},z=(r=1)=>{M=r,L.mrLuz.value.y=(.6+.4*j)*r},re=(r=2.2)=>{g=0,L.mrOnda.value.y=r},$=[];function xe({min:r,max:i,sondas:t,grupos:s,cubo:v=256,olho:f}){let R=new o.Vector3(...r),V=new o.Vector3(...i),p=R.clone().add(V).multiplyScalar(.5),h=V.clone().sub(R),k=new Nt(h.x,h.y,h.z,...t);k.position.copy(p),k.updateMatrixWorld();let Z={grade:k,grupos:s,cubo:v,olho:f?new o.Vector3(...f):p,min:R,max:V,materiais:new Map,uni:{mrBoxMin:{value:R},mrBoxMax:{value:V},mrBoxPos:{value:f?new o.Vector3(...f):p},mrRes:{value:k.resolution},mrSH:{value:null}}};k.aoTrocar=ne=>Z.uni.mrSH.value=ne;for(let ne of s)ne.traverse(P=>{if(!P.isMesh||!P.material.isMeshStandardMaterial||P.userData.semSala)return;let G=Z.materiais.get(P.material);G||(G=P.material.clone(),G.defines={...P.material.defines,MR_SALA:""},G.userData={...P.material.userData,mr:{...P.material.userData.mr||{},...Z.uni}},G.side===o.FrontSide&&(G.shadowSide=o.FrontSide),G.userData.brilho=P.material.userData.brilho??1,Z.materiais.set(P.material,G)),P.material=G});return $.push(Z),Z}let ue={mrLuzB:{value:ke},mrPesos:{value:new o.Vector2(1,1)}};function Ce(r,i,t){let s=r.material=r.material.clone();return s.lightMap=i,s.lightMap.channel=1,s.lightMapIntensity=Math.PI,s.defines={...s.defines,MR_LUZ2:""},s.userData.mr={...s.userData.mr||{},...ue},ue.mrLuzB.value=t,s}let X={malha:null,y:0,cam:new o.PerspectiveCamera,rt:null,vp:new o.Matrix4,inv:new o.Matrix4,ocultar:[]},H={mrPlanar:{value:ke},mrPlanarDepth:{value:ke},mrPlanarVP:{value:X.vp},mrPlanarInv:{value:X.inv},mrPlanarInfo:{value:new o.Vector3},mrPlanarY:{value:0}};function we(r,i=0){X.malha=r,X.y=H.mrPlanarY.value=i,r.traverse(t=>{for(let s of[t.material].flat())!s?.isMeshStandardMaterial||"MR_PLANAR"in(s.defines||{})||(s.defines={...s.defines,MR_PLANAR:""},s.userData.mr={...s.userData.mr||{},...H},s.needsUpdate=!0)})}let oe=new o.Plane,Q=new o.Vector4,Ee=new o.Vector4;function Ue(){let{malha:r,y:i,cam:t,rt:s}=X,v=!!r&&r.visible&&w.espelho>0&&n.position.y>i+.02&&n.position.y<i+4.6&&n.position.length()<40;if(H.mrPlanarInfo.value.set(0,s?.height||1,Math.tan(n.fov*Math.PI/360)),H.mrPlanar.value=H.mrPlanarDepth.value=ke,!v)return;n.getWorldDirection(b),W.copy(n.position),b.add(W),t.position.set(W.x,2*i-W.y,W.z),t.up.set(0,1,0).applyQuaternion(n.quaternion),t.up.y*=-1,t.lookAt(b.x,2*i-b.y,b.z),t.near=n.near,t.far=n.far,t.updateMatrixWorld(),t.projectionMatrix.copy(n.projectionMatrix),t.projectionMatrix.elements[8]*=-1,oe.set(b.set(0,1,0),-i+.03).applyMatrix4(t.matrixWorldInverse);let f=t.projectionMatrix.elements;Q.set(oe.normal.x,oe.normal.y,oe.normal.z,oe.constant),Ee.set((Math.sign(Q.x)+f[8])/f[0],(Math.sign(Q.y)+f[9])/f[5],-1,(1+f[10])/f[14]),Q.multiplyScalar(2/Q.dot(Ee)),f[2]=Q.x,f[6]=Q.y,f[10]=Q.z+1,f[14]=Q.w,t.projectionMatrixInverse.copy(t.projectionMatrix).invert(),X.vp.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),X.inv.copy(X.vp).invert();let R=L.mrAO.value;L.mrAO.value=Be,r.visible=!1;let V=[...X.ocultar,...x?x.children.filter(h=>h.name!=="ceu"&&h!==x.ctx?.mar.malha):[]],p=V.map(h=>h.visible);V.forEach(h=>h.visible=!1),e.setRenderTarget(s),e.clear(),e.render(a,t),r.visible=!0,V.forEach((h,k)=>h.visible=p[k]),L.mrAO.value=R,H.mrPlanar.value=s.texture,H.mrPlanarDepth.value=s.depthTexture,H.mrPlanarInfo.value.x=1}let _e={type:o.HalfFloatType},te,me,ie=[],fe,$e,Ie,Fa=new o.MeshBasicMaterial({colorWrite:!1}),ge=new Ze.N8AOPass(a,n,4,4);Object.assign(ge.configuration,{autoRenderBeauty:!1,renderMode:1,gammaCorrection:!1,transparencyAware:!1,aoRadius:.9,distanceFalloff:.6,intensity:3}),ge.autoDetectTransparency=!1,ge.renderToScreen=!1;let Je=new Ze.EffectPass(n,new Ze.SMAAEffect({preset:Ze.SMAAPreset.HIGH}));Je.renderToScreen=!1,Je.initialize(e,!1,o.UnsignedByteType);let et=0,tt=0,at=1,rt=w.escala,ht=null,ot=!0;function ze(r,i,t={}){return new o.WebGLRenderTarget(r,i,{depthBuffer:!1,...t})}function it(r=innerWidth,i=innerHeight,t=Math.min(devicePixelRatio,O)){(r!==et||i!==tt||t!==at)&&(e.setPixelRatio(t),e.setSize(r,i,!1),n.aspect=r/i,n.updateProjectionMatrix()),et=r,tt=i,at=t;let s=Math.max(8,Math.round(r*t*rt)),v=Math.max(8,Math.round(i*t*rt));for(let V of[te,me,fe,$e,Ie,X.rt,...ie])V?.dispose();te=ze(s,v,{..._e,depthBuffer:!0,samples:w.msaa}),te.isXRRenderTarget=!0,te.texture.colorSpace=o.LinearSRGBColorSpace,me=ge.beautyRenderTarget,Ie=ze(s,v,{format:o.RGBAFormat}),fe=ze(s,v),$e=ze(s,v),ie=Array.from({length:w.bloom},(V,p)=>ze(Math.max(1,s>>p+1),Math.max(1,v>>p+1),_e));let f=Math.max(8,Math.round(s*(w.espelho||.05))),R=Math.max(8,Math.round(v*(w.espelho||.05)));X.rt=ze(f,R,{..._e,depthBuffer:!0,generateMipmaps:!0,minFilter:o.LinearMipmapLinearFilter}),X.rt.depthTexture=new o.DepthTexture(f,R,o.UnsignedIntType),ge.configuration.halfRes=!0,w.ao&&ge.setQualityMode(w.ao),ge.setSize(s,v),Je.setSize(s,v),L.mrPx.value.set(1/s,1/v),be.uniforms.aspect.value.set(r/i,1),Oe.uniforms.size.value.set(s,v)}let qt=new o.Scene,Ba=new o.Camera,xt=new o.Mesh(new o.PlaneGeometry(2,2));xt.frustumCulled=!1,qt.add(xt);let Ve=(r,i,t={})=>new o.ShaderMaterial({vertexShader:Ut,fragmentShader:r,uniforms:i,depthTest:!1,depthWrite:!1,toneMapped:!1,...t}),U=r=>({value:r}),nt=Ve(It,{src:U(null),px:U(new o.Vector2),first:U(0)}),gt=Ve(Ft,{src:U(null),px:U(new o.Vector2),k:U(.6)},{blending:o.CustomBlending,blendSrc:o.OneFactor,blendDst:o.OneMinusSrcAlphaFactor,transparent:!0}),be=Ve(Bt,{src:U(null),bloom:U(null),chave:U(.2),exposure:U(q),olho:U(Be),bloomK:U(.05),vignette:U(.16),contrast:U(1.2),saturation:U(1.12),balance:U(new o.Vector3(.86,1.02,1.32)),lift:U(new o.Vector3(0,0,0)),gain:U(new o.Vector3(1,1,1)),aspect:U(new o.Vector2(1,1)),toneMappingExposure:U(1)},{defines:{TONE:c}}),Oe=Ve(kt,{src:U(null),size:U(new o.Vector2),sharp:U(.35),grain:U(.012),time:U(0)}),bt=Ve(Gt,{src:U(null),alpha:U(1)},{transparent:!0,blending:o.NormalBlending});function Ne(r,i){xt.material=r,e.setRenderTarget(i),e.render(qt,Ba)}let yt=0,Xt=2,Mt=0;function ka(){if(!_.intensity||!_.castShadow)return;let r=n.position.length(),i=r<26;n.getWorldDirection(b),i?(W.copy(n.position).addScaledVector(b,7),de(W.x,W.y,W.z,14)):de(0,4,0,r<60?40:75)}function Ga(r=.016){if(r=Math.min(r,.1),yt++,e.info.reset(),e.info.autoReset=!1,n.updateMatrixWorld(),a.updateMatrixWorld(),j!==ae&&(j+=Math.sign(ae-j)*Math.min(Math.abs(ae-j),r*.4),Me()),g>=0&&(g+=r/1.2,L.mrOnda.value.x=-3+g*28,g>1.15&&(g=-1,L.mrOnda.value.y=0)),(x||C.raio)&&ka(),S(r),e.shadowMap.needsUpdate=K||yt%(Mt||Xt)===0,K=!1,e.autoClear=!0,Ue(),L.mrAO.value=Be,w.ao){let t=a.background,s=[],v=x?.visible;x&&(x.visible=!1),a.background=null,a.overrideMaterial=Fa,a.traverseVisible(f=>{(f.isMesh||f.isSprite||f.isLine||f.isPoints)&&(f.material.transparent||f.userData.semAO)&&s.push(f)}),s.forEach(f=>f.visible=!1),e.setRenderTarget(me),e.render(a,n),s.forEach(f=>f.visible=!0),a.overrideMaterial=null,a.background=t,x&&(x.visible=v),ge.render(e,Ie,null,r),L.mrAO.value=Ie.texture}e.setRenderTarget(te),e.render(a,n),ie.forEach((t,s)=>{let v=s?ie[s-1]:te;nt.uniforms.src.value=v.texture,nt.uniforms.px.value.set(1/v.width,1/v.height),nt.uniforms.first.value=s?0:1,Ne(nt,t)}),e.autoClear=!1;for(let t=ie.length-1;t>0;t--){let s=ie[t];gt.uniforms.src.value=s.texture,gt.uniforms.px.value.set(1/s.width,1/s.height),Ne(gt,ie[t-1])}ht??=ze(1,1,{..._e,minFilter:o.NearestFilter,magFilter:o.NearestFilter}),bt.uniforms.src.value=ie[Math.min(4,ie.length-1)].texture,bt.uniforms.alpha.value=ot?1:1-Math.exp(-r*1.8),ot=!1,Ne(bt,ht),e.autoClear=!0,be.uniforms.src.value=te.texture,be.uniforms.bloom.value=ie[0].texture,be.uniforms.olho.value=ht.texture,be.uniforms.chave.value=.2-.09*j,Ne(be,fe);let i=fe;w.smaa&&(Je.render(e,fe,$e,r),i=$e),Oe.uniforms.src.value=i.texture,Oe.uniforms.time.value=yt%97,Ne(Oe,null)}let pe=e.getContext(),st=pe.getExtension("EXT_disjoint_timer_query_webgl2"),Te=null,Se=0,lt=0,Yt=90,ct=1e3/d,Qt=d;function We(r){I=Math.max(0,Math.min(Wt.length-1,r));let i=Ge[Y],t=Object.assign({sombraACada:2},...Wt.slice(0,I+1));w={...i,ao:t.ao&&i.ao?t.ao:i.ao,espelho:i.espelho?t.espelho??i.espelho:0},Xt=t.sombraACada,rt=Math.min(i.escala,t.escala),Yt=45,lt=0,it(et,tt,at)}function Va(r){if(ct+=(r*1e3-ct)*.05,Yt-- >0)return;let i=1e3/Qt,t=Se?Se/(i*.78):ct/i>1.12?1.1:.9;if(t>1){We(I+(t>1.35?2:1));return}lt=Se&&t<.72?lt+1:0,lt>180&&I&&We(I-1)}function Oa(r=.016){if(Te&&pe.getQueryParameter(Te,pe.QUERY_RESULT_AVAILABLE)){if(!pe.getParameter(st.GPU_DISJOINT_EXT)){let t=pe.getQueryParameter(Te,pe.QUERY_RESULT)/1e6;Se=Se?Se+(t-Se)*.1:t}pe.deleteQuery(Te),Te=null}let i=st&&!Te;i&&(Te=pe.createQuery(),pe.beginQuery(st.TIME_ELAPSED_EXT,Te)),Ga(r),i&&pe.endQuery(st.TIME_ELAPSED_EXT),T&&Va(r)}let Zt=new Map;async function Na({rebotes:r=2,facetas:i=16,voltas:t=2,aoAndar:s}={}){L.mrAO.value=Be,H.mrPlanarInfo.value.x=0;let v=a.environment;a.environment=null,e.shadowMap.needsUpdate=!0;let f=[];for(let p of $)for(let h of p.materiais.values())h.envMap=null,h.needsUpdate=!0;let R=e.getPixelRatio();e.setPixelRatio(1);for(let p=0;p<=r;p++)for(let h of $)f.push([h,p]);let V=0;for(let[p,h]of f)p.grade.bake(e,a,{cubemapSize:i,near:.05,far:300,pass:h}),s?.(++V/(f.length+$.length*t)),await new Promise(k=>setTimeout(k));for(let p=0;p<t;p++)for(let h of $){let k=Zt.get(h);if(!k){let P=new o.WebGLCubeRenderTarget(h.cubo,{type:o.HalfFloatType});Zt.set(h,k=new o.CubeCamera(.05,400,P)),k.alvo=P}k.position.copy(h.olho),k.updateMatrixWorld();let Z=[];for(let P of h.grupos)P.traverse(G=>{G.isMesh&&G.userData.semCubo&&G.visible&&(Z.push(G),G.visible=!1)});k.update(e,a),Z.forEach(P=>P.visible=!0);let ne=h.pm;h.pm=ce.fromCubemap(k.alvo.texture);for(let P of h.materiais.values())P.envMap=h.pm.texture,P.envMapIntensity=P.userData.brilho,P.needsUpdate=!0;ne?.dispose(),s?.(++V/(f.length+$.length*t)),await new Promise(P=>setTimeout(P))}a.environment=v,K=!0,e.setPixelRatio(R),it(et,tt,at)}function Wa(){let r=(t,s,v=1)=>t?t.width*t.height*s*v:0,i={"cor HDR + MSAA":r(te,8,1+w.msaa)+r(te,4,w.msaa),profundidade:r(me,12),oclus\u00E3o:r(Ie,4)+r(me,20,.25),espelho:w.espelho?r(X.rt,14.64):0,bloom:ie.reduce((t,s)=>t+r(s,8),0),"SMAA e LDR":r(fe,24),"campo de luz":A.length?3752960:0,sombras:w.sombra*w.sombra*4+(w.focos?8388608:0),sondas:$.reduce((t,s)=>{let v=s.grade.resolution;return t+v.x*v.y*7*(v.z+2)*16},0),cubemaps:$.reduce((t,s)=>t+s.cubo*s.cubo*6*8*2.4,0)};return Object.fromEntries(Object.entries(i).map(([t,s])=>[t,+(s/1048576).toFixed(2)]))}let Ha=(r={})=>{let i=new o.MeshPhysicalMaterial({color:16777215,roughness:.02,metalness:0,transparent:!0,opacity:.05,depthWrite:!1,side:o.DoubleSide,premultipliedAlpha:!0,forceSinglePass:!0,...r});return i.defines={...i.defines,MR_VIDRO:""},i},ja=r=>{let i=e.toneMapping,t=e.outputColorSpace,s=L.mrAO.value;e.toneMapping=o.ACESFilmicToneMapping,e.outputColorSpace=o.SRGBColorSpace,L.mrAO.value=Be;try{return r()}finally{e.toneMapping=i,e.outputColorSpace=t,L.mrAO.value=s}};return it(),{quadro:Oa,tamanho:it,entorno:Ke,campo:N,adotar:r=>(Ia(r),r),piso:we,vidro:Ha,led:E,ultron:z,pulsar:re,fora:ja,luzAssada:Ce,sala:xe,assar:Na,ceu:m,memoria:Wa,get sombraCalma(){return Mt},set sombraCalma(r){Mt=r,K=!0},get noite(){return ae},set noite(r){ae=r},saltarNoite(r){j=ae=r,Me(!0),ot=!0},qualidade(r){Y=r,y.forEach((i,t)=>i.visible=t<Ge[r].focos),_.shadow.mapSize.setScalar(Ge[r].sombra),_.shadow.map?.dispose(),_.shadow.map=null,We(0),K=!0},fps(r){Qt=r,We(0)},degrau:We,luminarias:()=>A,pesosLuz:ue.mrPesos.value,sol:_,rumo:J,mirarSol:de,focos:y,espelho:X,ao:ge,uniformes:L,filme:be.uniforms,saida:Oe.uniforms,renderer:e,piscarOlho(){ot=!0},tom(r){be.defines.TONE=r,be.needsUpdate=!0},alvos:()=>({cor:te,prof:me,aoRT:Ie,espelho:X.rt,bloom:ie}),estado:()=>({qualidade:Y,degrau:I,escala:rt,gpuMs:+Se.toFixed(2),quadroMs:+ct.toFixed(1),chamadas:e.info.render.calls,triangulos:e.info.render.triangles,interno:[te.width,te.height]})}}return Ka(or);})();
