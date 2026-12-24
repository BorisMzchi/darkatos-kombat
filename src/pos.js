// Imagem final: a cena é desenhada em HDR (luz sem teto), o que passa do branco vira clarão de lente (bloom)
// e o ar quente e as ondas de choque entortam o fundo. O que não brilha continua com a mesma cor de antes.
import * as THREE from 'three';
import { distorcao, fundura } from './energia.js';

const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const NIVEIS = 6, LIMIAR = 1.05, FORCA = 0.17;
// na tela dividida, a luz de uma metade não passa para a outra: cada ponto só lê do seu lado
const dividida = { value: 0 }, LADO = 'uniform float dividida; vec2 lado(vec2 p,float f){ if(dividida>.5) p.x=u.x<.5?min(p.x,.5-f):max(p.x,.5+f); return p; }\n';
const passe = (uniforms, frag, op = {}) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, dividida }, vertexShader: VERT, fragmentShader: 'varying vec2 u;\n' + LADO + frag, depthTest: false, depthWrite: false, fog: false, ...op });

export class Pos {
  constructor(render, calmo) {
    this.r = render; this.calmo = calmo; const ext = render.extensions; this.ligado = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
    const alvo = (op = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...op });
    // sem transparência, a cor cabe em metade da memória; com a suavização em 2x, o quadro fica uns 30% mais rápido em placa integrada
    const leve = ext.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : {};
    this.cena = alvo({ depthBuffer: true, samples: 2, ...leve }); this.cena.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); fundura.tZ.value = this.cena.depthTexture; this.torto = alvo(); this.mips = Array.from({ length: NIVEIS }, () => alvo());
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.palco = new THREE.Scene(); this.palco.add(this.q);
    const px = { value: new THREE.Vector2() }, t = { value: null };
    // reduz pela metade lendo 13 pontos; a primeira vez também separa só o que passa do branco
    const MENOR = `uniform sampler2D t; uniform vec2 px; vec3 L(float x,float y){ return min(texture2D(t,lado(u+vec2(x,y)*px,px.x*.5)).rgb,vec3(60.)); }
      vec3 le(){ vec3 c=L(0.,0.)*.125; c+=(L(-1.,-1.)+L(1.,-1.)+L(-1.,1.)+L(1.,1.))*.125; c+=(L(-2.,0.)+L(2.,0.)+L(0.,-2.)+L(0.,2.))*.0625; c+=(L(-2.,-2.)+L(2.,-2.)+L(-2.,2.)+L(2.,2.))*.03125; return max(c,vec3(0.)); }\n`;
    this.filtra = passe({ t, px }, MENOR + `void main(){ vec3 c=le(); float b=max(c.r,max(c.g,c.b)),s=clamp(b-${LIMIAR}+.25,0.,.5); s=s*s; c*=max(s,b-${LIMIAR})/max(b,1e-4); c/=1.+max(c.r,max(c.g,c.b))*.035; gl_FragColor=vec4(c,1.); }`);
    this.desce = passe({ t, px }, MENOR + 'void main(){ gl_FragColor=vec4(le(),1.); }');
    this.sobe = passe({ t, px }, `uniform sampler2D t; uniform vec2 px; vec3 L(float x,float y){ return texture2D(t,lado(u+vec2(x,y)*px,px.x*.5)).rgb; }
      void main(){ gl_FragColor=vec4((L(0.,0.)*4.+(L(-1.,0.)+L(1.,0.)+L(0.,-1.)+L(0.,1.))*2.+L(-1.,-1.)+L(1.,-1.)+L(-1.,1.)+L(1.,1.))/16.*.92,1.); }`, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.junta = passe({ tC: { value: this.cena.texture }, tB: { value: this.mips[0].texture }, tD: { value: this.torto.texture }, tZ: fundura.tZ, pl: { value: new THREE.Vector2(0.1, 1000) }, tem: { value: 0 } }, `uniform sampler2D tC,tB,tD,tZ; uniform vec2 pl; uniform float tem;
      float longe(vec2 p){ return pl.x*pl.y/(pl.y-texture2D(tZ,p).r*(pl.y-pl.x)); }
      float ombro(float x){ return x<.9?x:.9+.1*(x-.9)/(x-.8); } // até 90% nada muda; acima disso, chega ao branco aos poucos
      void main(){ vec2 d=tem>.5?clamp(texture2D(tD,u).rg,vec2(-.06),vec2(.06)):vec2(0.); if(tem>.5) d=lado(u+d,0.)-u; if(dot(d,d)>1e-9&&longe(u+d)<longe(u)*.75) d=vec2(0.); vec3 c; // não puxa para o fundo a imagem de quem está na frente
        if(dot(d,d)>1e-9) c=vec3(texture2D(tC,u+d*1.12).r,texture2D(tC,u+d).g,texture2D(tC,u+d*.88).b); else c=texture2D(tC,u).rgb; // a luz se separa um pouco ao entortar, como num vidro
        c=max(c,vec3(0.))+texture2D(tB,lado(u,.001)).rgb*${FORCA}; float m=max(c.r,max(c.g,c.b)); c+=max(0.,m-1.2)*.055; // luz forte demais satura a câmera e vira branca
        c=vec3(ombro(c.r),ombro(c.g),ombro(c.b)); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; }`); // grão mínimo: evita faixas nos clarões
    this.px = px; this.t = t;
  }
  /** computador lento: tira a suavização das bordas; devolve false se já estava sem */
  aliviar() { if (!this.ligado || !this.cena.samples) return false; this.cena.samples = 0; this.cena.dispose(); return true; }
  medir() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()), L = s.x, A = s.y; this.cena.setSize(L, A); this.torto.setSize(Math.max(1, L >> 1), Math.max(1, A >> 1)); fundura.tela.value.set(this.torto.width, this.torto.height);
    this.mips.forEach((m, i) => m.setSize(Math.max(1, L >> (i + 1)), Math.max(1, A >> (i + 1))));
  }
  #passa(mat, de, para) { this.q.material = mat; if (de) { this.t.value = de.texture; this.px.value.set(1 / de.width, 1 / de.height); } this.r.setRenderTarget(para); this.r.render(this.palco, this.cam); }
  /** só uma faixa da tela, de x a x + larg (0 a 1); sem x, a tela toda */
  #faixa(alvo, x, larg = 1) {
    if (!alvo) { const s = this.r.getSize(new THREE.Vector2()), e = Math.floor(s.x * (x || 0)), w = x === undefined ? s.x : Math.ceil(s.x * larg); this.r.setScissorTest(x !== undefined); this.r.setViewport(e, 0, w, s.y); this.r.setScissor(e, 0, w, s.y); return; }
    const e = Math.floor(alvo.width * (x || 0)), w = x === undefined ? alvo.width : Math.ceil(alvo.width * larg); alvo.scissorTest = x !== undefined; alvo.viewport.set(e, 0, w, alvo.height); alvo.scissor.set(e, 0, w, alvo.height);
  }
  /** faixas = tela dividida: [{ cam, x, larg, antes() }]; o clarão é feito uma vez só, na tela inteira */
  desenhar(cena, cam, faixas = [{ cam }]) {
    const r = this.r; if (!this.ligado) { for (const f of faixas) { f.antes?.(); this.#faixa(null, f.x, f.larg); r.render(cena, f.cam); } this.#faixa(null); return; }
    const tem = !this.calmo && distorcao.children.some((o) => o.visible); this.junta.uniforms.tem.value = tem ? 1 : 0; dividida.value = faixas.length > 1 ? 1 : 0; this.junta.uniforms.pl.value.set(cam.near, cam.far);
    for (const f of faixas) {
      f.antes?.(); this.#faixa(this.cena, f.x, f.larg); r.setRenderTarget(this.cena); r.render(cena, f.cam);
      if (tem) { this.#faixa(this.torto, f.x, f.larg); r.setRenderTarget(this.torto); r.render(distorcao, f.cam); }
    }
    this.#faixa(this.cena); this.#faixa(this.torto);
    const auto = r.autoClear; r.autoClear = false; const M = this.mips;
    this.#passa(this.filtra, this.cena, M[0]); for (let i = 1; i < NIVEIS; i++) this.#passa(this.desce, M[i - 1], M[i]);
    for (let i = NIVEIS - 1; i > 0; i--) this.#passa(this.sobe, M[i], M[i - 1]);
    this.#passa(this.junta, null, null); r.autoClear = auto;
  }
}
