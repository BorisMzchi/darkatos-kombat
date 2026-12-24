// Regras da luta: movimento, golpes, energia, defesa. Os números de balanceamento ficam aqui em cima.
import * as THREE from 'three';
import { RAIO_ARENA, TETO } from './arena.js';
import { Aura, RaioVisual } from './energia.js';
import { tocar } from './som.js';
import { FOGO, novaBola, labareda } from './fogo.js';
import { ESTILOS, CUSTO_KI, proximoGolpe } from './golpes.js';
import { Rastro } from './espada.js';
import { duracao, lerGolpe } from './modelo.js';
import { lerFase } from './movimento.js';

export const REGRAS = {
  vida: 1000, ki: 100, kiInicial: 40, kiCarga: 38, barra: 20, kiNatural: 1.5,
  andar: 13, voarVertical: 15, dash: 40, dashKi: 11,
  rajadaDano: 13, rajadaKi: 3.5, rajadaVel: 62,
  raioKi: 60, raioCarga: 0.75, raioDur: 1.35, raioDano: 230, raioVel: 150,
  desvioKi: 12, desvioJanela: 0.17, superJanela: 0.13, perseguirKi: 12, perseguirMax: 3,
  // estoque de habilidades: enche sozinho, 1 a cada habTempo segundos
  habMax: 5, habInicial: 1, habTempo: 11, habCusto: 2, vingaCusto: 2,
  // Investida Desaparecedora: segundos de espera entre uma e outra, e quanto demora para acertar depois de aparecer (tempo para defender)
  sumirDescanso: 4, sumirBate: 0.26,
  passoDur: 0.17, dragaoKi: 8, dragaoDur: 1.5, dragaoVel: 54, percepKi: 9, percepGolpe: 9,
  bolaKi: 14, bolaVel: 54, bolaDano: 42, ondaRaio: 5.5, ondaDano: 50,
  metralhaKi: 2.4, metralhaDano: 8.5, metralhaRitmo: 0.085, metralhaDur: 1.7,
  // laser contínuo do Dedos: gasta laserKi por segundo (cheio = quase 70 de ki) e só começa com laserMin; a carga dura laserDur; depois de usar, só volta quando encher de novo (laserDescanso do vazio ao cheio)
  laserDur: 2.4, laserDescanso: 5, laserDano: 125, laserKi: 28, laserMin: 25, laserGiro: 0.85, laserAndar: 5,
  trovaoPrep: 0.34, trovaoVel: 92, trovaoAlcance: 26, trovaoDano: 82, trovaoLargura: 1.9,
  agarraVel: 32, agarraDur: 0.6, agarraSoco: 15, agarraDano: 50, agarraFuga: 12,
  soproAlcance: 15, soproAngulo: 0.42, soproDano: 45, geloDur: 1.7, geloDescanso: 4,
};
// os golpes e as sequências de cada lutador ficam em src/golpes.js

// soco voador: atacar durante o dash (só para quem tem o poder)
const INVESTIDA = { pose: 'vooHeroi', bate: 0.05, dur: 0.42, dano: 38, lanca: 38, carga: 0.5, alcance: 0.6 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), a = V(), b = V();
const letra = (z, pe) => (pe ? 'bcu' : 'tsf')[z + 1]; // comando do combo: baixo, parado ou cima + soco ou chute
const amort = (k, dt) => 1 - Math.exp(-k * dt);

export class Lutador {
  constructor(cfg, corpo, jogo) {
    this.cfg = cfg; this.corpo = corpo; this.jogo = jogo;
    this.pos = V(); this.vel = V(); this.frente = V(0, 0, 1); this.dir = V(0, 0, 1); this.d3 = V();
    this.aura = new Aura(cfg.cor); this.aura.m.scale.setScalar(cfg.altura / 1.8); corpo.raiz.add(this.aura.m);
    this.pod = cfg.poderes || {}; this.corR = cfg.corRaio || cfg.cor;
    this.rv = new RaioVisual(jogo.cena, this.corR); if (this.pod.olhos || cfg.especial?.cena === 'flash') this.rv2 = new RaioVisual(jogo.cena, this.corR, true);
    if (cfg.espada) this.rastro = new Rastro(jogo.cena, cfg.espada.cor || this.corR);
    this.gelo = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#aee9ff', transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.12, flatShading: true, emissive: '#3a86b8', emissiveIntensity: 0.5 }));
    this.gelo.scale.set(0.72, 1.12, 0.62).multiplyScalar(cfg.altura / 1.8); this.gelo.position.y = cfg.altura * 0.52; this.gelo.rotation.y = 0.4; this.gelo.visible = false; corpo.raiz.add(this.gelo);
    this.reset(V());
  }
  reset(p) {
    this.pos.copy(p); this.vel.set(0, 0, 0); this.vida = this.vidaFantasma = REGRAS.vida; this.ki = REGRAS.kiInicial; this.hab = REGRAS.habInicial;
    this.janelaS = this.cdS = this.cdSumir = this.passo = this.cdPasso = this.dragao = this.tSeg = this.altGuarda = 0;
    this.estado = 'livre'; this.t = 0; this.golpe = null; this.n = 0; this.buffer = null; this.no = null; this.cmd = ''; this.zPreso = 0; this.segura = 0;
    this.cdKi = 0; this.janela = 0; this.cdJanela = 0; this.invul = 0; this.perseg = 0; this.maoAlt = false; this.dashing = false; this.tRajada = 9; this.brilhoHit = 0;
    this.comboTomado = 0; this.tCombo = 0; this.tKi = 0; this.pararRaio(); this.cargaL = 1; this.recarga = false; this.negou = 0; this.sopro = null; this.cdGelo = 0; this.gelo.visible = false; this.quicou = false; this.chute = 0; this.mexe = V();
    this.usouEsp = false; this.avisouVida = false; this.fuga = this.nBate = 0; this.stats = { golpes: 0, dano: 0, maiorCombo: 0 };
  }
  get peito() { return this._p ||= V(); }
  get noAr() { return this.pos.y > 0.06; }
  /** o ataque especial só sai uma vez por round (no Treino, à vontade) */
  get temEspecial() { return !!this.cfg.especial && (!this.usouEsp || !!this.jogo.treino); }
  get derrotado() { return this.vida <= 0; }
  muda(e) { this.estado = e; this.t = 0; }

  mirar(dt, rapidez = 14) {
    const alvo = this.alvo; this.d3.subVectors(alvo.pos, this.pos); this.dist = this.d3.length() || 0.001;
    a.set(this.d3.x, 0, this.d3.z); const h = a.length();
    if (h > 0.7) { a.divideScalar(h); this.dir.lerp(a, amort(rapidez, dt)); if (this.dir.lengthSq() < 0.01) this.dir.copy(a); this.dir.normalize(); }
    this.d3.divideScalar(this.dist);
  }

  atualizar(dt, it) {
    const R = REGRAS; this.t += dt; const alvo = this.alvo;
    this.cdKi -= dt; this.janela -= dt; this.cdJanela -= dt; this.invul -= dt; this.tRajada += dt; this.brilhoHit -= dt; this.tCombo -= dt;
    if (this.tCombo <= 0) this.comboTomado = 0;
    this.vidaFantasma += (this.vida - this.vidaFantasma) * amort(this.tCombo > 0 ? 0 : 4, dt);
    if (!this.derrotado) this.ki = Math.min(R.ki, this.ki + R.kiNatural * dt);
    if (!this.derrotado && this.estado !== 'espera') this.hab = Math.min(R.habMax, this.hab + dt / R.habTempo);
    if (!this.laser && this.cargaL < 1) { this.cargaL = Math.min(1, this.cargaL + dt / R.laserDescanso); if (this.cargaL >= 1) { this.recarga = false; if (this.jogo.fase === 'luta') tocar('pronto'); } } this.negou -= dt;
    this.janelaS -= dt; this.cdS -= dt; this.cdSumir -= dt; this.passo -= dt; this.cdPasso -= dt; this.dragao -= dt; if (this.estado !== 'livre') this.passo = this.dragao = 0;
    const vinhaDash = this.dashing && this.passo <= 0; this.dashing = false; let aura = 0; this.cdGelo -= dt;
    if (this.gelo.visible && this.estado !== 'congelado') this.quebrarGelo();
    const solto = ['livre', 'ataque', 'defesa', 'ki', 'segurando', 'raio', 'percepcao', 'bola', 'especial', 'metralha', 'agarrar'].includes(this.estado);
    if (solto && this.estado !== 'raio') this.mirar(dt); else { this.d3.subVectors(alvo.pos, this.pos); this.dist = this.d3.length() || 0.001; this.d3.divideScalar(this.dist); }
    if (it.defesaP && this.cdJanela <= 0) { this.janela = R.desvioJanela; this.cdJanela = 0.55; }

    switch (this.estado) {
      case 'livre': {
        if (this.tecnica(it)) break;
        if (it.socoP || it.chuteP) { if (this.podePerseguir()) this.perseguir(!it.socoP); else if (it.socoP && this.pod.investida && vinhaDash && this.dist > 3.5) { this.atacar(0, this.forteG = INVESTIDA); this.romper(); } else this.atacar(0, null, it); break; }
        if (it.defesa) { this.muda('defesa'); break; }
        if (it.percep && this.ki > 6) { this.muda('percepcao'); break; }
        if (it.carregar && this.ki < R.ki && this.dragao <= 0) { this.muda('ki'); break; }
        if (it.kiP && this.cdKi <= 0 && this.ki >= R.rajadaKi) this.rajada();
        this.tSeg = it.ki ? this.tSeg + dt : 0; if (this.pod.metralha) { if (this.tSeg > 0.2 && this.ki >= R.metralhaKi * 3) { this.tSeg = 0; this.muda('metralha'); this.jogo.fala(this, 'rajadas'); break; } } else if (this.pod.olhos) { if (this.tSeg > 0.2 && this.tSeg - dt <= 0.2) { if (!this.recarga && this.ki >= R.laserMin) { this.tSeg = 0; this.iniciarLaser(); break; } this.negou = 0.4; tocar('falhou'); } } else if (this.tSeg > 0.28 && this.ki >= R.bolaKi) { this.tSeg = 0; this.muda('bola'); tocar('ki'); break; }
        aura = this.mover(dt, it); break;
      }
      case 'ataque': {
        const g = this.golpe; if (it.sumirP && this.sumirAtacar()) break; this.lerCombo(it);
        this.segura = it.soco || it.chute ? this.segura + dt : 0;
        if (!this.acertou && this.t < g.bate && this.dist > 1.55 && this.dist < (g.alcance ? 30 : 13) && this.aprox < (g.alcance || 0.32)) {
          this.aprox += dt; this.t = Math.min(this.t, 0.03); this.vel.copy(this.d3).multiplyScalar(Math.min(58, (this.dist - 1.3) / dt)); aura = 0.4;
        } else if (this.t < g.bate) this.vel.multiplyScalar(1 - amort(18, dt));
        else this.vel.multiplyScalar(1 - amort(9, dt));
        if (!this.acertou && this.t >= g.bate) {
          this.acertou = true;
          if (this.dist < 2.5) {
            const forca = g.carga ?? 0; const r = alvo.receber({ dano: g.dano * this.cfg.forca, dir: this.d3, tipo: g.lanca ? 'forte' : 'leve', lanca: g.lanca, quebra: forca > 0.75, altura: g.altura || 0, golpe: true, de: this, n: this.n });
            this.conectou = r === 'acertou' || r === 'defendeu'; if (g.efeito && this.conectou) this.efeitoGolpe(g.efeito, g, r === 'defendeu'); if (r === 'acertou' && this.no?.nome && g.lanca) this.jogo.combo?.(this, this.cmd, this.no.nome);
          } else { this.conectou = false; tocar('vento'); }
        }
        if (this.t >= g.dur) {
          if (this.conectou && !g.lanca && this.segura > 0.22) { this.muda('segurando'); tocar('ki'); }
          else if (!this.conectou && this.segura > 0.3) { this.muda('segurando'); tocar('ki'); }
          else if (this.buffer && this.conectou && g !== this.forteG && this.seguirCombo()) break;
          else if (this.buffer && 'sftcub'.includes(this.buffer) && this.podePerseguir()) this.perseguir(this.pe);
          else this.muda('livre');
        }
        break;
      }
      case 'segurando': {
        aura = 0.5 + this.t * 0.5; this.vel.multiplyScalar(1 - amort(8, dt));
        if (!(it.soco || it.chute) || this.t > 1) {
          const c = Math.min(1, this.t / 0.8); const alt = it.z > 0.5 ? 1 : it.z < -0.5 ? -1 : 0; // cima = golpe alto, baixo = golpe baixo
          const g = this.estilo[this.pe ? 'forteC' : 'forte'][alt]; this.forteG = { ...g, bate: 0.16, dur: 0.62, sobe: alt >= 0, altura: alt, carga: c, dano: 45 + 55 * c, lanca: 40 * (0.7 + 0.5 * c) };
          this.atacar(0, this.forteG);
        }
        break;
      }
      case 'especial': { // carrega, avança e, se acertar, começa a cena
        aura = 1; if (this.t < 0.8) { this.emanar(1); this.vel.multiplyScalar(1 - amort(10, dt)); if (!this.noAr && Math.random() < 0.6) { this.jogo.fx.po(this.pos, 0.5); this.jogo.fx.pedra(this.pos, 1, 1.4, 5); } this.jogo.fx.tremor = Math.max(this.jogo.fx.tremor, this.t * 0.3); break; }
        if (!this.soltou) { this.soltou = true; tocar('barreira_forte'); this.jogo.fx.onda(this.meio(V()), '#ffffff', 6, 0.4); this.jogo.fx.po(this.pos, 4); }
        this.dashing = true; this.invul = Math.max(this.invul, 0.05); this.vel.lerp(b.copy(this.d3).multiplyScalar(82), amort(20, dt)); this.mexe.set(0, 0, 40);
        if (this.dist < 2.4) { this.vel.multiplyScalar(0.1); const r = alvo.receber({ dano: 15, dir: this.d3.clone(), tipo: 'leve', golpe: true, de: this }); this.muda('livre'); if (r === 'acertou' && !alvo.derrotado) this.jogo.iniciarCena(this, alvo); else if (r === 'defendeu') { this.jogo.aviso(alvo, 'BLOQUEOU!'); alvo.vel.copy(this.d3).multiplyScalar(26); this.vel.copy(this.d3).multiplyScalar(-8); } break; }
        if (this.t > 1.75) this.muda('livre'); break;
      }
      case 'cine': return;
      case 'percepcao': // desvia sozinho de socos e rajadas enquanto houver ki
        aura = 0.25; this.vel.multiplyScalar(1 - amort(10, dt)); this.ki = Math.max(0, this.ki - R.percepKi * dt);
        if (it.defesaP) this.muda('defesa'); else if (!it.percep || this.ki <= 0) { this.muda('livre'); if (it.socoP || it.chuteP) this.atacar(0, null, it); } else if (it.socoP || it.chuteP) this.atacar(0, null, it); break;
      case 'bola': { // rajada segurada
        aura = 0.5; this.vel.multiplyScalar(1 - amort(8, dt)); const o = this.bocaKi(), c = Math.min(1, this.t / 0.7); if (this.pod.fogo) this.juntarFogo(o, c); else this.jogo.fx.brilho.solta(o, V(), this.jogo.fx.cor(this.corR), 0.5 + c * 1.6, 0.06);
        if (it.defesaP) this.muda('defesa'); else if (!it.ki || this.t > (this.pod.fogo ? 1.6 : 1.1)) { this.ki -= R.bolaKi; this.tRajada = 0; tocar(this.pod.fogo ? 'fogao' : 'raio'); if (this.pod.fogo) { this.grande = true; this.jogo.fala(this, 'rajadas'); } this.alvo.meio(a).addScaledVector(this.alvo.vel, this.dist / R.bolaVel * 0.5).sub(o).normalize(); this.jogo.projetil(this, o, a.clone().multiplyScalar(R.bolaVel), 0.5 + c); this.cdKi = 0.35; this.muda('livre'); } break;
      }
      case 'trovao': this.atualizarTrovao(dt); aura = 0.8; break;
      case 'metralha': // ki segurado: uma rajada atrás da outra
        aura = 0.55; this.vel.multiplyScalar(1 - amort(5, dt)); if (it.defesaP) { this.muda('defesa'); break; }
        if (this.cdKi <= 0 && this.ki >= R.metralhaKi) this.rajada(true); if (!it.ki || this.ki < R.metralhaKi || this.t > R.metralhaDur) { this.cdKi = 0.3; this.tSeg = -0.4; this.muda('livre'); } break;
      case 'agarrar': // avança para pegar o rival; passa pela defesa
        aura = 0.6; if (this.t < 0.13) { this.vel.multiplyScalar(1 - amort(14, dt)); break; }
        this.dashing = true; this.vel.lerp(b.copy(this.d3).multiplyScalar(this.dist < 1.6 ? 4 : R.agarraVel), amort(18, dt));
        if (this.dist < 1.75) { this.vel.set(0, 0, 0); if (alvo.serAgarrado(this)) { this.muda('agarrando'); this.nBate = 0; tocar('punho_forte'); this.jogo.fx.impacto(alvo.meio(V()), this.cfg.cor, 0.5); this.jogo.congelar(0.08); this.jogo.fala(this, 'habilidade_acerto'); } else if (this.estado === 'agarrar') this.muda('livre'); break; }
        if (this.t > R.agarraDur) { this.vel.multiplyScalar(0.3); this.muda('livre'); } break;
      case 'agarrando': this.atualizarAgarrao(dt); aura = 0.4; break;
      case 'preso':
        this.vel.set(0, 0, 0); this.tCombo = Math.max(this.tCombo, 0.5); if (alvo.estado !== 'agarrando') { this.muda('livre'); break; }
        if (it.vingaP && this.hab >= R.vingaCusto) { alvo.invul = 0; this.vingar(); break; }
        if (it.socoP || it.chuteP || it.dashP || it.defesaP) this.fuga++; // apertar botões depressa escapa
        if (this.fuga >= R.agarraFuga && alvo.t < 0.95) { this.invul = 0.4; this.muda('livre'); alvo.invul = 0; alvo.atordoado = 0.45; alvo.vel.copy(alvo.dir).multiplyScalar(-9); alvo.muda('atingido'); this.jogo.aviso(this, 'ESCAPOU!'); this.jogo.fx.onda(this.meio(V()), '#ffffff', 2.5, 0.3); tocar('contra'); } break;
      case 'onda': aura = 1; this.vel.multiplyScalar(1 - amort(12, dt));
        if (this.t > 0.28 && !this.soltou) { this.soltou = true; this.estourar(R.ondaRaio, R.ondaDano); }
        if (this.t > 0.7) this.muda('livre'); break;
      case 'defesa': this.vel.multiplyScalar(1 - amort(9, dt)); this.altGuarda = it.z > 0.5 ? 1 : it.z < -0.5 ? -1 : 0; if (it.raioP && this.ki >= R.raioKi) this.iniciarRaio(); else if (!it.defesa && this.t > 0.12) this.muda('livre'); break;
      case 'ki': {
        aura = 1; this.vel.multiplyScalar(1 - amort(8, dt)); this.ki = Math.min(R.ki, this.ki + R.kiCarga * this.cfg.energia * dt); this.emanar(0.35 + this.ki / R.ki * 0.65);
        if ((this.tKi -= dt) <= 0) { this.tKi = 0.26; tocar('ki'); if (this.t > 0.3) this.jogo.fala(this, 'ki'); if (!this.noAr) this.jogo.fx.po(this.pos, 0.3); }
        if (this.tecnica(it)) break; if (it.defesaP) this.muda('defesa'); else if (it.socoP || it.chuteP) this.atacar(0, null, it);
        else if (!it.carregar || this.ki >= R.ki) this.muda('livre'); break;
      }
      case 'raio': aura = this.raio?.fase === 'fogo' ? 0.45 : 0.9; this.atualizarRaio(dt, it); break;
      case 'laser': aura = 0.35; this.atualizarLaser(dt, it); break;
      case 'atingido':
        this.vel.multiplyScalar(1 - amort(6, dt));
        if (it.vingaP && this.hab >= R.vingaCusto) { this.vingar(); break; }
        if (it.socoP && it.z > 0.5 && this.cdS <= 0) { this.janelaS = R.superJanela; this.cdS = 0.5; }
        if (this.t > this.atordoado) this.muda('livre'); break;
      case 'arremessado': this.voarLonge(dt, it); if (this.estado === 'arremessado' && this.t > 0.2 && Math.hypot(this.vel.x, this.vel.z) > 2) { a.set(-this.vel.x, 0, -this.vel.z).normalize(); this.dir.lerp(a, amort(20, dt)).normalize(); } break;
      case 'caido': this.vel.multiplyScalar(1 - amort(9, dt)); this.pos.y = Math.max(0, this.pos.y - 12 * dt);
        if (!this.derrotado && this.t > 0.95) { this.invul = 0.6; this.muda('livre'); } break;
      case 'sopro': this.atualizarSopro(dt); break;
      case 'congelado': this.vel.set(0, 0, 0); // no ar também: fica parado onde congelou, sem cair
        if (it.socoP || it.chuteP || it.defesaP || it.dashP) this.t += 0.09; // apertar botões ajuda a sair do gelo
        if (this.t > R.geloDur) { this.invul = 0.3; this.muda('livre'); } break;
      case 'vitoria': this.vel.set(0, 0, 0); this.pos.y = Math.max(0, this.pos.y - 6 * dt); break;
      case 'espera': this.vel.set(0, 0, 0); this.mirar(dt); break;
    }
    this.pos.addScaledVector(this.vel, dt); this.limites();
    this.aura.alvo = aura; this.aura.atualizar(dt);
  }

  mover(dt, it) {
    const R = REGRAS, v = this.cfg.velocidade; let aura = 0;
    a.crossVectors(this.dir, UP); // direita
    b.copy(this.dir).multiplyScalar(it.z).addScaledVector(a, it.x); const anda = b.length(); if (anda > 1) b.divideScalar(anda);
    let sobe = (it.subir ? 1 : 0) - (it.descer ? 1 : 0), vel = R.andar * v;
    if (it.dashP && this.cdPasso <= 0) { this.passo = R.passoDur; this.cdPasso = 0.42; this.invul = Math.max(this.invul, 0.13); this.dragao = 0; } // passo: curto e de graça
    if (this.dragao > 0 && (this.dist < 2.4 || this.ki <= 1 || it.defesa)) this.dragao = 0;
    const caca = this.dragao > 0, passo = this.passo > 0;
    if (caca || passo || (it.dash && this.ki > 1)) {
      this.dashing = true; if (!passo) this.ki -= R.dashKi * dt; vel = (caca ? R.dragaoVel : R.dash) * v; aura = 0.8;
      if (caca) { b.copy(this.d3); sobe = 0; }
      if (it.dashP || it.dragaoP) { tocar(it.dragaoP ? 'decola' : 'dash'); if (!this.noAr) this.jogo.fx.po(this.pos, 1); this.jogo.fx.onda(this.meio(V()), this.cfg.cor, 1.6, 0.25); }
      if (anda < 0.1 && !sobe) b.copy(this.d3); else if (!caca && it.z > 0.3) { b.copy(this.d3).multiplyScalar(it.z).addScaledVector(a, it.x).normalize(); }
      if (this.dist < 2.2 && b.dot(this.d3) > 0.5) b.multiplyScalar(0.15);
      if (!this.noAr && Math.random() < 0.5) this.jogo.fx.po(this.pos, 0.1);
    }
    // voo rápido sustentado: rompe a barreira do som uma vez e segue roncando (o passo curto não conta)
    if (this.dashing && !passo && this.vel.length() > 30) { this.tVoo = Math.max(0, this.tVoo || 0) + dt; if (this.tVoo > (caca ? 0.05 : 0.3) && !this.rompeu) { this.rompeu = true; this.romper(); } if (this.rompeu) tocar('voo'); } else if ((this.tVoo = Math.min(0, this.tVoo || 0) - dt) < -0.5) this.rompeu = false;
    this.cdDecola = (this.cdDecola || 0) - dt; if (sobe > 0 && !this.noAr && this.cdDecola <= 0) { this.cdDecola = 1.5; tocar('decola'); this.jogo.fx.po(this.pos, 1.5); } // sai do chão voando
    b.multiplyScalar(vel); if (sobe) b.y += sobe * R.voarVertical * v * (this.dashing ? 1.6 : 1);
    this.vel.lerp(b, amort(this.dashing ? 9 : 11, dt));
    a.crossVectors(this.dir, UP); this.mexe.set(this.vel.dot(a), this.vel.y, this.vel.dot(this.dir));
    return aura;
  }

  /** partículas do ki em volta do corpo; f = 0 a 1 */
  emanar(f) {
    const fx = this.jogo.fx, g = Math.random() * 6.283, r = 0.4 + Math.random() * 0.9, p = V(this.pos.x + Math.cos(g) * r, this.pos.y + Math.random() * 0.8, this.pos.z + Math.sin(g) * r); if (Math.random() < f) fx.fagulhas.solta(p, V(-Math.cos(g) * 0.7, 4 + Math.random() * 7 * f, -Math.sin(g) * 0.7), this.cfg.cor, { vida: 0.3 + Math.random() * 0.5, g: -3, larg: 0.012 + Math.random() * 0.014, brilho: 6 });
    if (Math.random() < f * 0.16) { const q = this.meio(V()); fx.faiscas(q, this.cfg.cor, 1, 1, 0.013); }
    if (!this.noAr && Math.random() < f * 0.3) fx.filmes.solta('fumaca', V(this.pos.x + Math.cos(g) * 1.2, 0.35, this.pos.z + Math.sin(g) * 1.2), '#a98d6c', { vel: V(Math.cos(g) * 4, 0.8, Math.sin(g) * 4), tam: 0.9, cresce: 2.4, vida: 0.7, freio: 2, alfa: 0.4 });
  }
  romper(anel = true) { tocar('barreira'); if (anel) { const p = this.meio(V()); this.jogo.fx.onda(p, '#ffffff', 4.5, 0.35); if (this.pos.y < 2) this.jogo.fx.po(this.pos, 2); } }
  get estilo() { return ESTILOS[this.cfg.golpes] || ESTILOS.dedos; }
  atacar(n, golpe, it) {
    if (golpe) { this.no = null; this.cmd = ''; } else if (n === 0) { const z = it?.zs ?? it?.z ?? 0, l = z > 0.5 ? 1 : z < -0.5 ? -1 : 0; this.pe = !!it?.chuteP && !it.socoP; this.forteG = null; this.zPreso = l; const p = proximoGolpe(this.estilo, null, letra(l, this.pe), this.noAr, 0); this.no = p.no; this.cmd = p.c; this.noComeco = this.noAr ? 'voo' : 'chao'; }
    this.n = golpe ? 4 : n; this.golpe = golpe || this.no.golpe;
    this.muda('ataque'); this.golpeNovo = true; this.mira = null; this.acertou = this.conectou = false; this.buffer = null; this.aprox = 0; this.segura = 0; if (this.golpe.esp) tocar(this.foraAntes ? 'esp_vento' : 'esp_saca'); else if (n === 0) tocar('vento');
    this.jogo.fala(this, this.golpe.lanca ? 'forte' : 'ataque');
  }
  // guarda o último botão apertado durante o golpe; direção segurada desde o começo do combo não conta
  lerCombo(it) {
    const q = it.zs ?? it.z, z = q > 0.5 ? 1 : q < -0.5 ? -1 : 0, novo = z && z !== this.zPreso; if (z !== this.zPreso) this.zPreso = 0;
    // a direção vale se vier junto do ataque ou até 5 quadros depois
    if (it.socoP || it.chuteP) { this.pe = !it.socoP; this.buffer = letra(novo || !this.zPreso ? z : 0, this.pe); this.tarde = 5; return; } if (this.tarde-- > 0 && (this.buffer === 's' || this.buffer === 'c') && z && !this.zPreso) this.buffer = letra(z, this.pe);
    if (it.kiP) this.buffer = 'k'; else if (it.esp2P) this.buffer = 'h';
  }
  // o golpe acertou e há um botão guardado: segue pelo caminho dele. Devolve false se o combo acabou
  seguirCombo() {
    const c = this.buffer; if (!this.no || this.golpe.lanca) return false;
    if (c === 'h') { if (this.hab < REGRAS.habCusto) { tocar('falhou'); return false; } this.cmd += c; this.jogo.combo?.(this, this.cmd, this.estilo.combos.find((x) => x[1] === this.cmd)?.[0]); return this.tecnica({ esp2P: true }); }
    if (c === 'k' && this.ki < CUSTO_KI) { tocar('falhou'); return false; }
    const p = proximoGolpe(this.estilo, this.no, c, this.noAr, this.n); if (!p) return false; if (c === 'k') this.ki -= CUSTO_KI;
    this.cmd += p.c; this.no = p.no; this.atacar(this.n + 1); return true;
  }
  efeitoGolpe(e, g = {}, parou = false) {
    const fx = this.jogo.fx, p = this.alvo.meio(V());
    if (e === 'corte') { fx.corte(p, this.corR, g.risco ?? 0, g.lanca ? 3.4 : 2); fx.faiscas(p, this.corR, g.lanca ? 1.3 : 0.8, g.lanca ? 5 : 2, 0.03); if (!parou) tocar(g.lanca ? 'esp_forte' : 'esp_corte'); if (g.lanca) tocar('eletrico'); return; }
    if (e === 'olhos') { for (const s of [1, -1]) fx.relampago(this.corpo.rosto(s, V()), p, this.corR, 0.09, 0.2, 0); fx.explosao(p, this.corR, 2.4); tocar('olhos_abre'); tocar('explosao'); return; }
    if (e === 'fogo') { fx.explosao(p, FOGO.claro, 2.4); labareda(fx, p, 1.3, null, 18); tocar('explosao'); return; }
    if (e === 'ki') { fx.explosao(p, this.corR, 2.6); tocar('explosao'); } else if (e === 'palmada') { fx.onda(p, '#ffffff', 5, 0.35); fx.onda(p, this.cfg.cor, 3.4, 0.3); fx.po(this.pos, 3); fx.tremor = Math.max(fx.tremor, 0.6); tocar('explosao'); } else fx.onda(p, '#ffffff', 2.4, 0.22);
  }
  podePerseguir() { const o = this.alvo; return o.estado === 'arremessado' && !o.derrotado && o.agressor === this && o.t > 0.12 && o.t < 1.1 && this.ki >= REGRAS.perseguirKi && this.perseg < REGRAS.perseguirMax; }
  // teleporta para a frente do rival arremessado e rebate
  perseguir(pe) { this.pe = !!pe;
    const o = this.alvo; this.ki -= REGRAS.perseguirKi; this.perseg++; this.jogo.fx.sumico(this.pos, this.cfg.cor); tocar('sumir');
    a.copy(o.vel).normalize(); this.pos.copy(o.pos).addScaledVector(a, 2.6); this.pos.y = Math.max(0, this.pos.y); o.vel.multiplyScalar(0.15); this.limites();
    this.dir.set(-a.x, 0, -a.z); if (this.dir.lengthSq() < 0.01) this.dir.set(0, 0, 1); this.dir.normalize(); this.vel.set(0, 0, 0);
    this.jogo.fx.sumico(this.pos, this.cfg.cor); const L = this.estilo[pe ? 'persegueC' : 'persegue'], g = L[(this.perseg - 1) % L.length]; this.atacar(0, this.forteG = { ...g, bate: 0.12, sobe: g.altura !== -1, altura: 0, carga: 0.4, dano: 38, lanca: 32 });
  }
  // técnicas que saem parado, andando ou carregando ki
  tecnica(it) {
    const R = REGRAS;
    if (it.ultP && this.cfg.especial && !this.temEspecial) { this.jogo.aviso(this, 'ESPECIAL JÁ USADO NESTE ROUND'); tocar('falhou'); }
    else if (it.ultP && this.cfg.especial && this.ki >= R.ki - 0.5) { this.ki = 0; this.usouEsp = true; this.invul = 0.85; this.soltou = false; this.muda('especial'); tocar('carga'); tocar('ki'); this.jogo.aviso(this, this.cfg.especial.nome.toUpperCase() + '!'); this.jogo.fala(this, 'especial_inicio'); return true; }
    if (it.sumirP && this.sumirAtacar()) return true;
    if (it.raioP && this.ki >= R.raioKi) { this.iniciarRaio(); return true; }
    if (it.esp2P && this.hab >= R.habCusto) {
      this.hab -= R.habCusto; if (this.pod.sopro) { this.muda('sopro'); this.sopro = { pegou: false }; tocar('vento'); this.jogo.aviso(this, this.pod.sopro + '!'); }
      else if (this.pod.agarrao) { this.muda('agarrar'); tocar('dash'); this.jogo.aviso(this, this.pod.agarrao + '!'); }
      else if (this.pod.trovao) { this.muda('trovao'); this.golpeT = { fase: 0, dir: this.d3.clone(), de: V(), anda: 0, pegou: false }; tocar('eletrico'); tocar('ki'); this.jogo.aviso(this, this.pod.trovao + '!'); }
      else { this.muda('onda'); this.soltou = false; tocar('ki'); this.jogo.aviso(this, 'Onda Explosiva!'); } this.jogo.fala(this, 'habilidade'); return true;
    }
    if (it.burstP && this.ki >= R.barra) { this.ki -= R.barra; this.sumirAtras('Z BURST DASH!'); return true; }
    if (it.dragaoP && this.ki >= R.dragaoKi + 2) { this.ki -= R.dragaoKi; this.dragao = R.dragaoDur; if (this.estado !== 'livre') this.muda('livre'); }
    return false;
  }
  sumirAtacar() {
    const R = REGRAS, o = this.alvo; if (this.ki < R.barra || ['caido', 'vitoria'].includes(o.estado) || o.derrotado) return false;
    if (this.cdSumir > 0) { this.jogo.aviso(this, 'INVESTIDA RECARREGANDO'); tocar('falhou'); return false; }
    this.cdSumir = R.sumirDescanso; this.ki -= R.barra; this.sumirAtras('INVESTIDA!'); this.invul = 0.12; o.meio(a); this.pos.y = Math.max(0, o.pos.y); this.mirar(1, 99); this.atacar(0, this.forteG = { ...this.estilo.some, bate: R.sumirBate, dur: R.sumirBate + 0.37, altura: 0, dano: 46, lanca: 32, carga: 0.4 }); return true;
  }
  // empurra o rival para longe se ele estiver perto
  estourar(raio, dano) {
    const o = this.alvo, fx = this.jogo.fx, p = this.meio(V()); fx.onda(p, this.cfg.cor, raio * 1.3, 0.4); fx.explosao(p, this.cfg.cor, raio * 0.35); fx.tremor = Math.max(fx.tremor, 0.5); tocar('explosao');
    if (this.dist < raio) o.receber({ dano, dir: this.d3.clone(), tipo: 'forte', lanca: 34, de: this });
  }
  vingar() { this.hab -= REGRAS.vingaCusto; this.invul = 0.5; this.comboTomado = 0; this.vel.set(0, 0, 0); this.muda('livre'); this.jogo.aviso(this, 'VINGANÇA!'); this.jogo.fala(this, 'vinganca'); this.jogo.congelar(0.1); this.estourar(4.5, 40); }
  // bola de fogo gigante crescendo acima da cabeça; o tamanho é o mesmo do projétil (jogo.projetil)
  juntarFogo(o, c) {
    if (!this.bolaF) { this.bolaF = novaBola(); this.jogo.cena.add(this.bolaF); } const r = 0.3 + (0.5 + c) * 0.5 * Math.min(1, this.t / 0.18), fx = this.jogo.fx; this.bolaF.visible = true; this.bolaF.position.copy(o); this.bolaF.scale.setScalar(r * (1 + Math.sin(this.t * 40) * 0.025)); this.bolaF.rotation.y += 0.05; labareda(fx, o, r, null, 3);
    if (Math.random() < 0.5) { const d = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(r + 1.6); fx.brilho.solta(d.clone().add(o), d.multiplyScalar(-3.4), fx.cor(FOGO.claro), 0.3, 0.3); } if (c > 0.95) fx.tremor = Math.max(fx.tremor, 0.1);
  }
  bocaKi() { if (this.pod.fogo && this.estado === 'bola') return V(this.pos.x, this.pos.y + this.cfg.altura + 0.25 + 0.3 + (0.5 + Math.min(1, this.t / 0.7)) * 0.5, this.pos.z); if (this.corpo.espada && this.estado === 'raio') return this.corpo.espada.ponta(V()); if (this.pod.olhos) return this.corpo.rosto(1, V()).add(this.corpo.rosto(-1, V())).multiplyScalar(0.5); if (this.pod.duasMaos) return this.corpo.mao('R', V()).add(this.corpo.mao('L', V())).multiplyScalar(0.5); return this.corpo.mao('R', V()); }
  sumirAtras(txt = 'Z COUNTER!') {
    const o = this.alvo; this.jogo.fx.sumico(this.pos, this.cfg.cor); tocar('sumir');
    this.pos.copy(o.pos).addScaledVector(o.dir, -1.9); this.vel.set(0, 0, 0); this.limites(); this.dir.copy(o.dir); this.invul = 0.35; this.muda('livre'); this.jogo.fx.sumico(this.pos, this.cfg.cor);
    this.jogo.aviso(this, txt);
  }
  rajada(rapida = false) {
    const R = REGRAS, abre = rapida ? 2.2 : 1; this.ki -= rapida ? R.metralhaKi : R.rajadaKi; this.cdKi = rapida ? R.metralhaRitmo : 0.17; this.maoAlt = !this.maoAlt; this.tRajada = 0; this.grande = false; tocar(this.pod.fogo ? 'fogo' : this.pod.olhos ? 'olhos_tiro' : rapida ? 'blast_rapido' : 'blast');
    const o = this.pod.olhos ? this.bocaKi() : this.corpo.mao(this.maoAlt ? 'R' : 'L', V()); this.alvo.meio(a); const tempo = a.distanceTo(o) / R.rajadaVel;
    a.addScaledVector(this.alvo.vel, tempo * 0.45).sub(o).normalize(); a.x += (Math.random() - 0.5) * 0.05 * abre; a.y += (Math.random() - 0.5) * 0.04 * abre;
    this.jogo.projetil(this, o, a.normalize().multiplyScalar(R.rajadaVel).clone()); if (rapida) this.jogo.projeteis.at(-1).dano = R.metralhaDano;
  }
  // arrancada elétrica: trava a direção, atravessa o rival e o corte só estoura depois que ele já passou
  atualizarTrovao(dt) {
    const R = REGRAS, g = this.golpeT, o = this.alvo, fx = this.jogo.fx, p = this.meio(V());
    if (g.fase === 0) {
      this.vel.multiplyScalar(1 - amort(14, dt)); this.mirar(dt); g.dir.copy(this.d3); if (Math.random() < 0.7) fx.faiscas(p, this.corR, 0.9, 1, 0.028); if (!this.noAr && Math.random() < 0.3) fx.po(this.pos, 0.3);
      if (this.t > R.trovaoPrep) { g.fase = 1; g.de.copy(p); g.ult = p.clone(); if (!this.noAr && g.dir.y < 0) g.dir.setY(0).normalize(); tocar('trovao'); tocar('katana'); this.romper(false); fx.sumico(this.pos, this.corR); fx.onda(p, this.corR, 3, 0.3); fx.tremor = Math.max(fx.tremor, 0.3); } return;
    }
    if (g.fase === 1) {
      o.meio(a).sub(p); const falta = a.dot(g.dir), longe = a.addScaledVector(g.dir, -falta).length(); this.dashing = true; this.dir.set(g.dir.x, 0, g.dir.z); if (this.dir.lengthSq() < 0.01) this.dir.set(0, 0, 1); this.dir.normalize();
      this.vel.copy(g.dir).multiplyScalar(R.trovaoVel); g.anda += R.trovaoVel * dt; fx.relampago(g.ult, p, this.corR, 0.11, 0.3, 0.06); if (Math.random() < 0.6) fx.relampago(g.de, p, this.corR, 0.05, 0.16, 0.03); g.ult.copy(p);
      if (!g.passou && falta < 1.2 && falta > -2.5 && longe < R.trovaoLargura) { g.passou = true; g.anda = R.trovaoAlcance - 4.2; if (o.podeCortar) { g.pegou = true; o.vel.multiplyScalar(0.1); } }
      if (g.anda >= R.trovaoAlcance) { g.fase = 2; g.t = 0; this.vel.multiplyScalar(0.04); if (!this.noAr) fx.po(this.pos, 2); } return;
    }
    g.t += dt; this.vel.multiplyScalar(1 - amort(14, dt));
    if (g.pegou && g.t > 0.1) {
      g.pegou = false; const m = o.meio(V()), r = o.receber({ dano: R.trovaoDano * this.cfg.forca, dir: V(g.dir.x, 0.12, g.dir.z).normalize(), tipo: 'corte', lanca: 24, golpe: true, de: this });
      if (r === 'acertou' || r === 'defendeu') { fx.corte(m, this.corR, 0.5, 4.2, 0.28); fx.corte(m, this.corR, -0.6, 3.6, 0.32); fx.faiscas(m, this.corR, 1.8, 7, 0.04); tocar(r === 'defendeu' ? 'esp_aco' : 'esp_forte'); } if (r === 'acertou') { fx.explosao(m, this.corR, 2); this.jogo.congelar(0.12); this.jogo.fala(this, 'habilidade_acerto'); }
    }
    if (g.t > 0.5 && this.estado === 'trovao') this.muda('livre');
  }
  get podeCortar() { return !this.derrotado && this.invul <= 0 && !['caido', 'vitoria', 'cine', 'preso'].includes(this.estado); }
  meio(v) { return v.set(this.pos.x, this.pos.y + this.cfg.altura * 0.6, this.pos.z); }

  iniciarRaio() { this.ki -= REGRAS.raioKi; this.muda('raio'); this.raio = { fase: 'carga', dir: this.d3.clone(), comp: 0, tick: 0, orig: V(), dur: REGRAS.raioDur }; tocar('carga'); this.jogo.aviso(this, this.cfg.raio + '!'); this.jogo.fala(this, 'raio_carga'); }
  atualizarRaio(dt, it) {
    const R = REGRAS, r = this.raio, alvo = this.alvo; this.vel.multiplyScalar(1 - amort(10, dt));
    if (this.pod.olhos) { this.corpo.rosto(1, r.orig).add(this.corpo.rosto(-1, V())).multiplyScalar(0.5); } else r.orig.copy(this.bocaKi()); alvo.meio(a).sub(r.orig).normalize();
    if (r.fase === 'carga') {
      r.dir.copy(a); this.mirar(dt); const k = Math.min(1, this.t / R.raioCarga); this.verRaio(0, 0.05 + k * 0.3, this.t);
      if (Math.random() < 0.7) { b.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); this.jogo.fx.brilho.solta(V().copy(r.orig).addScaledVector(b, 1.6), b.clone().multiplyScalar(-6), this.jogo.fx.cor(this.corR), 0.16, 0.26); }
      if (this.t > R.raioCarga) { r.fase = 'fogo'; r.t = 0; r.som = 0; tocar(this.pod.olhos ? 'olhos_abre' : 'raio'); this.jogo.fala(this, 'raio_fogo'); this.jogo.fx.tremor = 0.5; if (!this.noAr) this.jogo.fx.po(this.pos, 3); }
      return;
    }
    r.t += dt; if (this.pod.olhos && (r.som -= dt) <= 0) { r.som = 0.1; tocar('olhos_raio'); } // segue enquanto o raio durar, inclusive na disputa
    if (r.choque) { r.dir.copy(a); this.verRaio(r.comp, 0.62, r.t + this.t); this.jogo.fx.tremor = Math.max(this.jogo.fx.tremor, 0.2); return; }
    // o raio acompanha devagar: dá para escapar de lado
    const ang = r.dir.angleTo(a); if (ang > 0.001) { r.dir.lerp(a, Math.min(1, 0.3 * dt / ang)).normalize(); }
    this.dir.set(r.dir.x, 0, r.dir.z); if (this.dir.lengthSq() < 0.01) this.dir.set(0, 0, 1); this.dir.normalize();
    const { pt, bateu } = this.tracarRaio(r, dt); r.tick -= dt;
    if (r.tick <= 0) {
      r.tick = 0.08;
      if (bateu) { alvo.receber({ dano: R.raioDano * this.cfg.energia * 0.08 / R.raioDur, dir: r.dir, tipo: 'raio', de: this, conta: (r.n = (r.n || 0) + 1) % 4 === 1 }); this.jogo.fx.impacto(pt, this.corR, 0.5); }
      else if (r.solo) { this.jogo.fx.impacto(pt, this.corR, 0.6); this.jogo.fx.po(pt, 1.6); this.jogo.fx.pedra(pt, 3, 1, 9); }
    }
    if (this.raio !== r) return; // o golpe nocauteou o rival e já encerrou o raio
    this.jogo.fx.tremor = Math.max(this.jogo.fx.tremor, 0.16);
    const some = Math.min(1, (r.dur - r.t) * 6), k = Math.min(1, r.t * 9); this.verRaio(r.comp, 0.62 * k * Math.max(0.05, some), r.t);
    if (r.t >= r.dur) {
      if (bateu || r.solo) { this.jogo.fx.explosao(pt, this.corR, 5); tocar('explosao'); }
      if (bateu) alvo.receber({ dano: 20, dir: r.dir, tipo: 'forte', lanca: 34, de: this, fim: true });
      this.pararRaio(); this.muda('livre');
    }
  }
  // até onde o raio chega neste quadro: rival, chão ou longe; quebra as pedras do caminho
  tracarRaio(r, dt) {
    const alvo = this.alvo;
    let max = Math.min(160, r.comp + REGRAS.raioVel * dt), bateu = false; const chao = r.dir.y < -0.001 ? (0.1 - r.orig.y) / r.dir.y : 999;
    alvo.meio(a).sub(r.orig); const proj = a.dot(r.dir), longe = a.addScaledVector(r.dir, -proj).length();
    const pega = proj > 0 && longe < 1.35;
    if (pega && proj < max && alvo.estado !== 'caido') { max = proj; bateu = true; }
    if (chao < max) { max = chao; bateu = false; r.solo = true; } else r.solo = false;
    r.comp = Math.max(0.5, max);
    for (const p of this.jogo.arena.pedras) {
      if (!p.viva) continue; const h = Math.hypot(r.dir.x, r.dir.z) || 1, s = ((p.x - r.orig.x) * r.dir.x + (p.z - r.orig.z) * r.dir.z) / (h * h);
      if (s > 0 && s < r.comp && Math.hypot(r.orig.x + r.dir.x * s - p.x, r.orig.z + r.dir.z * s - p.z) < p.r + 0.5 && r.orig.y + r.dir.y * s < p.h + 0.5) { this.jogo.fx.quebrar(p); tocar('explosao'); }
    }
    return { pt: V().copy(r.orig).addScaledVector(r.dir, r.comp), bateu };
  }
  // laser segurado do Dedos: sai dos olhos enquanto o botão estiver apertado e houver carga
  iniciarLaser() { this.muda('laser'); this.laser = { dir: this.d3.clone(), orig: this.bocaKi(), comp: 0, tick: 0, som: 0, n: 0, t: 0 }; this.recarga = true; tocar('olhos_tiro'); }
  atualizarLaser(dt, it) {
    const R = REGRAS, r = this.laser, alvo = this.alvo, fx = this.jogo.fx; if (!r) { this.muda('livre'); return; }
    // anda e voa devagar enquanto atira
    b.crossVectors(this.dir, UP).multiplyScalar(it.x || 0).addScaledVector(this.dir, it.z || 0); if (b.length() > 1) b.normalize(); b.multiplyScalar(R.laserAndar); b.y = ((it.subir ? 1 : 0) - (it.descer ? 1 : 0)) * R.laserAndar; this.vel.lerp(b, amort(8, dt));
    r.t += dt; r.orig.copy(this.bocaKi()); alvo.meio(a).sub(r.orig).normalize(); const ang = r.dir.angleTo(a); if (ang > 0.001) r.dir.lerp(a, Math.min(1, (r.t < 0.12 ? 9 : R.laserGiro) * dt / ang)).normalize();
    this.dir.set(r.dir.x, 0, r.dir.z); if (this.dir.lengthSq() < 0.01) this.dir.set(0, 0, 1); this.dir.normalize();
    if (r.t < 0.12) { this.verRaio(0, 0.35, r.t, r); return; } // os olhos acendem antes
    this.cargaL = Math.max(0, this.cargaL - dt / R.laserDur); this.ki = Math.max(0, this.ki - R.laserKi * dt);
    if ((r.som -= dt) <= 0) { r.som = 0.14; tocar('olhos_laser'); }
    const { pt, bateu } = this.tracarRaio(r, dt); r.tick -= dt;
    if (r.tick <= 0) {
      r.tick = 0.1;
      if (bateu) { alvo.receber({ dano: R.laserDano * this.cfg.energia * 0.1 / R.laserDur, dir: r.dir, tipo: 'raio', de: this, conta: r.n++ % 4 === 0 }); fx.impacto(pt, this.corR, 0.28); }
      else if (r.solo) { fx.impacto(pt, this.corR, 0.25); fx.po(pt, 0.5); fx.pedra(pt, 1, 0.5, 6); }
    }
    if (this.laser !== r) return; // nocauteou o rival
    fx.tremor = Math.max(fx.tremor, 0.06); this.verRaio(r.comp, 0.5 * Math.min(1, this.cargaL * 9 + 0.15), r.t, r); // afina quando está acabando
    if (it.defesaP || this.cargaL <= 0 || this.ki <= 0 || (!it.ki && r.t > 0.3)) { if (this.cargaL <= 0) tocar('falhou'); this.pararRaio(); this.cdKi = 0.25; this.muda(it.defesaP ? 'defesa' : 'livre'); }
  }
  pararRaio() { this.raio = this.laser = null; this.rv.esconder(); this.rv2?.esconder(); }
  // raio comum sai da mão; o dos olhos são dois feixes finos que se encontram no alvo
  verRaio(comp, larg, t, r = this.raio) {
    if (!this.pod.olhos) { this.rv.mostrar(r.orig, r.dir, comp, larg, t); return; }
    const fim = V().copy(r.orig).addScaledVector(r.dir, Math.max(comp, 1));
    [this.rv, this.rv2].forEach((rv, i) => { const o = this.corpo.rosto(i ? -1 : 1, V()), d = V().subVectors(fim, o), l = d.length(); rv.mostrar(o, d.divideScalar(l), comp ? l : 0, larg * (comp ? 0.1 : 0.075), t + i); rv.luz.intensity = 14 * larg / 0.62; });
  }
  atualizarSopro(dt) {
    const R = REGRAS, s = this.sopro, o = this.alvo, fx = this.jogo.fx; this.vel.multiplyScalar(1 - amort(9, dt));
    if (this.t < 0.32) { this.mirar(dt); s.dir = this.d3.clone(); return; }
    if (!s.som) { s.som = true; tocar('sopro'); }
    const boca = this.corpo.rosto(0, V()); s.dir.lerp(this.d3, amort(1.5, dt)).normalize();
    for (let i = 0; i < 7; i++) { a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.55).add(s.dir).normalize().multiplyScalar(18 + Math.random() * 14); (i % 3 ? fx.poeira : fx.brilho).solta(boca, a, fx.cor(i % 2 ? '#e9fbff' : '#a9e4ff'), 0.16 + Math.random() * 0.2, 0.34 + Math.random() * 0.25, { cresce: 3, alfa: 0.55, freio: 1 }); }
    o.meio(a).sub(boca); const d = a.length();
    if (!s.pegou && this.t > 0.4 && d < R.soproAlcance && s.dir.angleTo(a) < R.soproAngulo) { s.pegou = true; o.congelar(this, s.dir); }
    if (this.t > 1.05) { this.sopro = null; this.muda('livre'); }
  }
  congelar(de, dir) {
    if (this.derrotado || this.invul > 0 || this.raio?.choque || ['caido', 'arremessado', 'congelado'].includes(this.estado)) return;
    if (this.estado === 'defesa' || this.cdGelo > 0) { this.vida = Math.max(1, this.vida - 12); this.vel.addScaledVector(dir, 10); tocar('defesa'); return; }
    this.pararRaio(); this.sopro = null; this.vida = Math.max(1, this.vida - REGRAS.soproDano); this.tCombo = 1.1; this.agressor = de; de.stats.dano += REGRAS.soproDano; this.vel.set(0, 0, 0);
    this.muda('congelado'); this.cdGelo = REGRAS.geloDur + REGRAS.geloDescanso; this.gelo.visible = true; this.jogo.fx.impacto(this.meio(V()), '#bdf0ff', 0.8); tocar('gelo');
  }
  quebrarGelo() { this.gelo.visible = false; const fx = this.jogo.fx, p = this.meio(V()); for (let i = 0; i < 40; i++) fx.poeira.solta(p, V(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(14), fx.cor(i % 2 ? '#d8f7ff' : '#8fd4f2'), 0.12 + Math.random() * 0.14, 0.5 + Math.random() * 0.4, { g: 18 }); tocar('gelo'); }

  /* ---- agarrão ---- */
  serAgarrado(de) {
    if (this.derrotado || this.invul > 0 || this.raio?.choque || ['caido', 'arremessado', 'vitoria', 'cine', 'preso'].includes(this.estado)) return false;
    if (this.estado === 'percepcao') { this.ki -= REGRAS.percepGolpe; this.invul = 0.3; this.jogo.aviso(this, 'PERCEPÇÃO!'); tocar('contra'); de.atordoado = 0.6; de.muda('atingido'); this.muda('livre'); return false; }
    if (this.janela > 0 && this.ki >= REGRAS.desvioKi) { this.ki -= REGRAS.desvioKi; this.janela = 0; this.sumirAtras(); return false; }
    this.pararRaio(); this.sopro = null; this.fuga = 0; this.agressor = de; this.vel.set(0, 0, 0); this.muda('preso'); this.jogo.fala(this, 'dano'); return true;
  }
  atualizarAgarrao() {
    const R = REGRAS, o = this.alvo, fx = this.jogo.fx, t = this.t; this.vel.set(0, 0, 0); if (o.estado !== 'preso') { this.muda('livre'); return; }
    this.invul = Math.max(this.invul, 0.05); const s = (x) => x * x * (3 - 2 * x), lim = (x) => Math.min(1, Math.max(0, x)), sobe = 0.32 * s(lim(t / 0.25)) + 1.5 * s(lim((t - 0.98) / 0.2)) * (1 - lim((t - 1.2) / 0.09)) - 0.32 * lim((t - 1.2) / 0.09);
    o.pos.copy(this.pos).addScaledVector(this.dir, 0.78 + 0.35 * lim((t - 1.2) / 0.09)); o.pos.y = Math.max(0, this.pos.y + sobe); o.dir.copy(this.dir).negate();
    if (this.nBate < 3 && t > 0.44 + this.nBate * 0.19) { // três socos com a mão livre
      this.nBate++; const d = R.agarraSoco * this.cfg.forca * (this.multDano ?? 1); o.vida = Math.max(1, o.vida - d); o.brilhoHit = 0.08; o.tremeu = 1; o.comboTomado++; this.stats.golpes++; this.stats.dano += d; this.stats.maiorCombo = Math.max(this.stats.maiorCombo, o.comboTomado);
      fx.impacto(o.meio(V()), this.cfg.cor, 0.5); this.jogo.congelar(0.05); tocar('punho'); if (this.nBate === 1) this.jogo.fala(this, 'ataque');
    }
    if (t > 1.29) { // e esmaga no chão
      this.muda('livre'); this.cdKi = 0.3; o.invul = 0; o.muda('atingido'); const p = o.pos.clone(); o.receber({ dano: R.agarraDano * this.cfg.forca, dir: V(this.dir.x, -0.5, this.dir.z).normalize(), tipo: 'forte', lanca: 26, altura: -1, de: this, fim: true });
      if (!this.noAr) { fx.explosao(p, this.cfg.cor, 2.2); fx.pedra(p, 16, 0.9, 10); fx.po(p, 4); this.jogo.arena.marcar(p, 2.2); fx.tremor = Math.max(fx.tremor, 0.7); tocar('explosao'); }
    }
  }

  /** devolve 'acertou', 'defendeu', 'desviou' ou 'nada' */
  /** o corpo reage ao lugar e ao lado em que o golpe pegou; só visual */
  sentir(h) {
    const g = h.golpe && h.de.golpe?.anim ? lerGolpe(h.de.golpe.anim) : null, costas = h.dir.x * this.dir.x + h.dir.z * this.dir.z > 0.3, raj = h.tipo === 'rajada' || h.tipo === 'raio';
    this.zona = h.altura ? 'cabeca' : g ? g.zona : 'corpo'; this.torce = (g ? -g.lado : this.chute ? 1 : -1) * (costas ? -1 : 1); this.varre = !!g?.varre || (h.de.golpe?.gira && h.golpe);
    this.corpo.baque.bate(this.zona, this.torce, raj ? 0.45 : h.lanca ? 1.7 : 1, costas !== h.altura < 0); if (!raj) this.susto = 0.025;
  }
  receber(h) {
    const R = REGRAS, fx = this.jogo.fx, p = this.meio(V()).addScaledVector(h.dir, -0.35), leveRajada = h.tipo === 'rajada';
    if (this.derrotado || this.invul > 0 || ['caido', 'vitoria', 'cine', 'preso'].includes(this.estado)) return 'nada';
    if (h.golpe && this.janelaS > 0 && this.estado === 'atingido') { // Super Contra-ataque
      this.janelaS = 0; this.invul = 0.4; this.comboTomado = 0; this.vel.set(0, 0, 0); this.jogo.aviso(this, 'SUPER CONTRA-ATAQUE!'); tocar('contra'); this.jogo.congelar(0.12); this.jogo.fala(this, 'contra'); this.atacar(0, this.forteG = { ...this.estilo.forte[0], bate: 0.001, altura: 0, carga: 0.4 }); this.acertou = true;
      h.de.receber({ dano: 40, dir: h.dir.clone().negate(), tipo: 'forte', lanca: 30, de: this }); return 'desviou';
    }
    if (this.estado === 'percepcao' && h.tipo !== 'raio' && !h.fim && !h.quebra) {
      if (!h.golpe) { this.ki -= leveRajada ? 1.5 : 8; fx.impacto(p, '#ffffff', 0.15); tocar('defesa'); return 'defendeu'; }
      this.ki -= R.percepGolpe; this.invul = 0.25; tocar('contra'); fx.impacto(p, '#ffffff', 0.4); this.jogo.aviso(this, 'PERCEPÇÃO!'); this.jogo.congelar(0.06);
      const q = h.de; q.atordoado = 0.6; q.vel.copy(h.dir).multiplyScalar(3); q.tCombo = 0.6; q.muda('atingido'); this.muda('livre'); return 'desviou';
    }
    if (h.tipo !== 'raio' && !h.fim && this.janela > 0 && this.ki >= R.desvioKi && ['livre', 'defesa', 'atingido'].includes(this.estado)) {
      this.ki -= R.desvioKi; this.janela = 0; this.cdJanela = 0; if (leveRajada) { this.jogo.fx.sumico(this.pos, this.cfg.cor); tocar('sumir'); this.invul = 0.3; } else this.sumirAtras(); return 'desviou';
    }
    // combo longo demais sempre termina em arremesso: ninguém fica preso
    if (h.tipo === 'leve' && this.comboTomado >= 9 && this.estado !== 'defesa') h.lanca = 26;
    let dano = h.dano * (h.de.multDano ?? 1); if (this.estado === 'congelado') dano *= 1.15;
    if (leveRajada && this.pod.resistencia && this.estado !== 'defesa') { dano *= this.pod.resistencia; if (this.vida > dano) { this.vida -= dano; h.de.stats.dano += dano; this.tCombo = 0.6; fx.impacto(p, '#ffffff', 0.1); tocar('defesa'); return 'acertou'; } }
    // golpe alto ou baixo carregado só para na guarda do mesmo lado
    if (this.estado === 'defesa' && (!h.quebra || (h.altura && h.altura === this.altGuarda))) {
      dano *= h.tipo === 'raio' || h.tipo === 'corte' ? 0.35 : 0.18; this.vida = Math.max(1, this.vida - dano); this.vel.addScaledVector(h.dir, h.lanca ? 14 : h.tipo === 'raio' ? 1.5 : 4); fx.impacto(p, '#cfe6ff', 0.1); this.corpo.baque.bate('guarda', (this.chute ^= 1) * 2 - 1, h.lanca ? 1.6 : 0.8); if (h.tipo !== 'corte') tocar(h.golpe && h.de.estado === 'ataque' && h.de.golpe?.esp ? 'esp_aco' : 'defesa'); return 'defendeu';
    }
    if (this.raio?.choque) return 'nada'; this.sentir(h);
    this.vida = Math.max(this.jogo.treino ? 1 : 0, this.vida - dano); this.brilhoHit = 0.08; this.tCombo = 1.1; this.agressor = h.de; h.de.stats.dano += dano;
    if (h.conta !== false) { this.comboTomado++; h.de.stats.golpes++; h.de.stats.maiorCombo = Math.max(h.de.stats.maiorCombo, this.comboTomado); }
    this.pararRaio(); this.sopro = null;
    const forte = h.lanca || this.vida <= 0; if (this.vida > 0) { const baixa = this.vida < 300 && !this.avisouVida; if (baixa) this.avisouVida = true; this.jogo.fala(this, baixa ? 'vida_baixa' : forte ? 'dano_forte' : leveRajada || h.tipo === 'raio' ? '' : 'dano'); }
    if (h.tipo !== 'raio') { fx.impacto(p, h.de.cfg.cor, forte ? 1.1 : leveRajada ? 0.15 : 0.35); if (!h.golpe) { if (leveRajada) tocar('blast_rapido'); } else if (h.tipo !== 'corte' && !(h.de.estado === 'ataque' && h.de.golpe?.efeito === 'corte')) tocar(forte ? 'punho_forte' : h.de.pe ? 'chute' : 'punho'); this.jogo.congelar(forte ? 0.11 : leveRajada ? 0 : 0.05); }
    if (forte) {
      const l = h.lanca || 26; this.vel.copy(h.dir).multiplyScalar(l); this.vel.y = Math.max(this.vel.y, 0) + l * 0.22; if (h.n === undefined || h.de.forteG?.sobe) this.vel.y += l * 0.14;
      if (h.altura > 0) this.vel.y += l * 0.35; else if (h.altura < 0) this.vel.y = this.noAr ? -l * 0.6 : l * 0.12;
      this.quicou = false; if (h.de.estado !== 'ataque' || !h.de.perseg) h.de.perseg = 0; this.muda('arremessado');
    } else if (this.estado !== 'arremessado') {
      this.vel.copy(h.dir).multiplyScalar(h.tipo === 'raio' ? 9 : leveRajada ? 3 : 5.5); this.atordoado = h.quebra ? 0.8 : leveRajada ? 0.2 : h.tipo === 'raio' ? 0.3 : Math.max(0.39, 0.5 - this.comboTomado * 0.012); this.chute ^= 1; this.muda('atingido');
    }
    if (this.vida <= 0) this.jogo.nocaute(this, h.de);
    return 'acertou';
  }

  voarLonge(dt, it) {
    this.vel.y -= 9 * dt; this.vel.multiplyScalar(Math.exp(-dt * 0.75)); const v = this.vel.length(), fx = this.jogo.fx;
    if (v > 14 && Math.random() < 0.8) fx.poeira.solta(this.meio(V()), V(0, 0.4, 0), fx.cor('#ffffff'), 0.3, 0.35, { alfa: 0.5, cresce: 0.8 });
    const p = this.jogo.arena.pedraEm(this.pos, 0.5);
    if (p && v > 12) { fx.quebrar(p); tocar('explosao'); if (!this.derrotado) { this.vida = Math.max(1, this.vida - 35); this.tCombo = 1.1; } this.vel.multiplyScalar(0.55); this.jogo.congelar(0.05); }
    if (this.pos.y <= 0.02 && this.vel.y < 0 && this.t > 0.05) {
      if (!this.quicou && v > 13) { this.quicou = true; this.vel.y = Math.min(9, -this.vel.y * 0.5 + 2.5); this.vel.x *= 0.7; this.vel.z *= 0.7; fx.po(this.pos, 3); fx.pedra(this.pos, 10, 0.8, 8); fx.tremor = Math.max(fx.tremor, 0.5); tocar('explosao'); }
      else { this.pos.y = 0; this.vel.y = 0; fx.po(this.pos, 1); this.muda('caido'); if (this.alvo) { this.alvo.perseg = 0; if (!this.derrotado) this.jogo.fala(this.alvo, 'provocacao'); } return; }
    }
    if (this.derrotado) return;
    if ((this.t > 0.75 && (it.dashP || it.subir || it.defesaP || it.dash)) || this.t > 1.5) { this.vel.multiplyScalar(0.2); this.invul = 0.3; this.muda('livre'); this.alvo.perseg = 0; fx.onda(this.meio(V()), this.cfg.cor, 2, 0.3); tocar('dash'); }
  }
  limites() {
    const p = this.pos; if (p.y < 0) { p.y = 0; if (this.vel.y < 0 && this.estado !== 'arremessado') this.vel.y = 0; } if (p.y > TETO) { p.y = TETO; this.vel.y = Math.min(0, this.vel.y); }
    const h = Math.hypot(p.x, p.z); if (h > RAIO_ARENA) { p.x *= RAIO_ARENA / h; p.z *= RAIO_ARENA / h; }
    if (this.estado === 'preso' || this.estado === 'agarrando' || this.estado === 'trovao' || this.alvo?.estado === 'trovao') return;
    if (this.estado !== 'arremessado') { const q = this.jogo.arena.pedraEm(p, 0.4); if (q) { const dx = p.x - q.x, dz = p.z - q.z, l = Math.hypot(dx, dz) || 1, r = q.r + 0.41; if (q.h - p.y < 0.7) p.y = q.h; else { p.x = q.x + dx / l * r; p.z = q.z + dz / l * r; } } }
    // não deixa um atravessar o outro
    const o = this.alvo; if (o && this.estado !== 'caido' && o.estado !== 'caido') { a.subVectors(p, o.pos); const l = a.length(); if (l < 0.95) { if (l < 0.01) a.set(1, 0, 0); a.y *= 0.3; p.addScaledVector(a.normalize(), (0.95 - l) * 0.5); if (p.y < 0) p.y = 0; } }
  }

  /** ponto do corpo onde um golpe pega, do lado de quem bate (d = direção do golpe) */
  ponto(zona, d, v) { const j = this.corpo.j, e = this.cfg.altura / 1.8; (zona === 'cabeca' ? j.head : zona === 'corpo' ? j.spine : j.shinL).getWorldPosition(v); v.y += (zona === 'cabeca' ? 0.07 : zona === 'corpo' ? 0.24 : 0) * e; return v.addScaledVector(d, -(zona === 'cabeca' ? 0.13 : 0.16) * e); }
  /** lembra como estava no passo anterior; entre() mostra o meio do caminho e devolve a função que desfaz */
  guardar() { const g = this.antes ||= { pos: V(), dir: V() }; g.pos.copy(this.pos); g.dir.copy(this.dir); g.t = this.t; g.estado = this.estado; }
  entre(u, meio) {
    const g = this.antes, pos = this.pos.clone(), dir = this.dir.clone(), t = this.t; if (!g) return () => {};
    meio(g.pos, this.pos, u); this.dir.lerpVectors(g.dir, dir, u); if (this.dir.lengthSq() < 0.01) this.dir.copy(dir); this.dir.normalize();
    if (g.estado === this.estado && g.t <= t) this.t = g.t + (t - g.t) * u; // o golpe também avança liso
    return () => { this.pos.copy(pos); this.dir.copy(dir); this.t = t; };
  }

  /** escolhe a pose conforme o estado; só visual */
  desenhar(dt, tempo) {
    if (this.bolaF?.visible && this.estado !== 'bola') this.bolaF.visible = false; if (this.laser && this.estado !== 'laser') this.pararRaio();
    const c = this.corpo, chao = !this.noAr; let pose = 'parado', k = 14, x = null, noChao = chao; const corria = this.correndo; this.correndo = false; if (chao && this.caindo < -7) this.tPouso = 0; this.caindo = chao ? 0 : this.vel.y; this.tPouso = (this.tPouso ?? 9) + dt;
    // som de pousar: pela altura, para valer também nas cenas; teletransporte (rápido demais) e tombo não contam
    if (dt > 0) { const q = ((this.yAntes ?? 0) - this.pos.y) / dt; this.yAntes = this.pos.y; if (!chao) { this.voou = Math.max(this.voou || 0, this.pos.y); if (q < 120) this.queda = Math.max(q, (this.queda || 0) * Math.exp(-dt * 2.5)); } else if (this.voou) { const v = q < 120 ? Math.max(q, this.queda || 0) : 0; if (this.voou > 0.35 && v > 1 && !['caido', 'arremessado', 'preso', 'menu'].includes(this.estado) && !(this.estado === 'cine' && /caido|arremessado|preso/.test(this.cine?.pose))) tocar(v > 20 ? 'pouso_forte' : 'pouso'); this.voou = this.queda = 0; } }
    switch (this.estado) {
      case 'livre': case 'espera': {
        const m = this.mexe, v = Math.hypot(m.x, m.z); if (this.estado === 'espera') m.set(0, 0, 0);
        if (this.tRajada < 0.22 && !this.pod.olhos) { pose = this.pod.fogo && this.grande ? 'lancaFogo' : this.maoAlt ? 'rajadaD' : 'rajadaE'; k = 30; }
        else if (this.dashing || v > 24) { const l = m.length() || 1; this.recua = m.z / l < (this.recua ? -0.15 : -0.4); pose = this.pod.heroi && !this.recua ? 'vooHeroi' : 'dash'; if (pose === 'vooHeroi') noChao = false; const w = Math.sin(tempo * 9), w2 = Math.sin(tempo * 6.3 + 1); x = { hips: [this.recua ? -110 : -Math.max(-1, Math.min(1, m.y / l)) * 55 + w2 * 1.5, m.x / l * -55, -m.x / l * 26 + w * 2], legL: [w * 5, 0, 0], legR: [-w * 5, 0, 0], shinL: [w2 * 6 + 4, 0, 0], shinR: [-w2 * 6 + 4, 0, 0], armL: [w2 * 4, 0, w * 2], head: [0, m.x / l * 25, 0] }; }
        else if (chao && v > (corria ? 1.8 : 2.5)) {
          // corrida capturada: o quadril aponta para onde anda e o peito continua virado para o rival
          this.recua = m.z < (this.recua ? -0.1 : -0.35) * v; this.pique = !this.recua && v > (this.pique ? 6.2 : 7.8); this.correndo = true;
          const tras = this.recua ? -1 : 1, quer = Math.max(-80, Math.min(80, -Math.atan2(m.x * tras, m.z * tras) * 57.3)), giro = this.giro = corria ? this.giro + (quer - this.giro) * amort(14, dt) : quer, clipe = this.pique ? 'Sprint_Loop' : 'Jog_Fwd_Loop';
          this.corre = (this.corre || 0) + dt * tras * Math.max(0.75, v / 9.5) / duracao(clipe); // em passadas: trocar de trote para corrida mantém o pé certo na frente
          pose = { clipe, t: this.corre * duracao(clipe) }; k = 16; x = { hips: [0, giro, 0], spine: [0, -giro * 0.55, 0], head: [0, -giro * 0.35, 0] };
        } else if (!chao) { pose = 'voando'; const w = Math.sin(tempo * 2.4) * 4; x = { hips: [m.z * 1.9 - m.y * 0.6, 0, -m.x * 1.7], legL: [w - m.z, 0, 0], legR: [-w + m.z, 0, 0], armL: [w, 0, w], armR: [-w, 0, -w] }; }
        else if (this.tPouso < 0.5) { pose = { clipe: 'Jump_Land', t: 0.2 + this.tPouso * 1.6 }; k = 40; }
        else { const w = Math.sin(tempo * 3.4) * 3.4, w2 = Math.sin(tempo * 1.7 + 0.6) * 3; x = { hips: [0, w2, 0], spine: [w, w2 * -0.4, 0], head: [-w * 0.5, -w2 * 0.6, 0], armL: [w * 1.4, 0, w2 * 0.6], armR: [-w * 1.2, 0, w2 * 0.6], foreL: [w2, 0, 0], foreR: [-w2, 0, 0], shinL: [w * 1.3, 0, 0], shinR: [w * 1.3, 0, 0], legL: [-w * 0.8, 0, 0], legR: [-w * 0.8, 0, 0] }; }
        this.tParado = pose === 'parado' && this.dist > 8 ? (this.tParado || 0) + dt : 0; if (this.cfg.repouso && this.tParado > 1) { pose = this.cfg.repouso; k = 7; }
        if (this.cfg.postura && this.tParado > 1.2) { pose = { clipe: this.cfg.postura, t: tempo }; x = null; k = 9; }
        if (this.pod.heroi && pose === 'voando') pose = 'pairar'; else if (this.pod.heroi && pose === 'parado' && this.dist > 6) pose = 'heroi';
        break;
      }
      case 'ataque': {
        const g = this.golpe, chega = this.aprox > 0.05 && this.t < 0.05; k = chega ? 25 : 46;
        if (chega) pose = this.pod.heroi ? 'vooHeroi' : 'dash'; else if (!g.anim) pose = g.pose;
        else {
          const an = g.anim[0], f = lerFase(g.anim, this.t, g.bate, g.dur, !!g.lanca), t = f.u < 1 ? f.i0 + (f.im - f.i0) * f.u : f.im + (f.fi - f.im) * f.v; pose = typeof an === 'string' ? { clipe: an, t } : { quadros: an, t }; pose.golpe = f; f.inteiro = g.inteiro; f.novo = this.golpeNovo; this.golpeNovo = false;
          if (!g.esp && (!g.efeito || g.efeito === 'onda')) { const L = lerGolpe(g.anim); f.membro = L.membro; if (/^(hand|foot)/.test(L.membro)) { if (this.t <= g.bate) this.mira = this.dist < 2.3 ? this.alvo.ponto(L.zona, this.d3, this.mira || V()) : null; f.mira = this.mira; } }
          if (g.gira && this.t < g.bate) { const v = this.t / g.bate; x = { hips: [0, g.gira * (1 - v * v * (3 - 2 * v)), 0] }; }
        }
        const cima = Math.asin(Math.max(-1, Math.min(1, this.d3.y))) * 57.3; if (Math.abs(cima) > 12 && !x) x = { hips: [-cima * 0.8, 0, 0] }; if (pose === 'vooHeroi') noChao = false; break;
      }
      case 'segurando': pose = 'armaD'; x = { armR: [Math.sin(tempo * 70) * 3, 0, 0] }; break;
      case 'defesa': pose = 'defesa'; k = 30; if (this.altGuarda > 0) x = { armL: [-38, 0, 0], armR: [-38, 0, 0], head: [-10, 0, 0] }; else if (this.altGuarda < 0) x = { hips: [14, 0, 0], armL: [30, 0, 0], armR: [30, 0, 0], legL: [-34, 0, 0], shinL: [44, 0, 0], legR: [-14, 0, 0], shinR: [44, 0, 0] }; break;
      case 'percepcao': pose = 'percepcao'; k = 20; x = { spine: [Math.sin(tempo * 5) * 2, 0, Math.sin(tempo * 3.1) * 4] }; break;
      case 'bola': pose = this.pod.fogo ? 'juntaFogo' : this.pod.olhos ? 'visaoCarga' : 'raioCarga'; k = 16; break;
      case 'trovao': { const f = this.golpeT.fase; pose = f === 0 ? 'saque' : f === 1 ? 'corteLado' : this.golpeT.t < 0.3 ? 'corteLadoFim' : 'embainha'; k = f === 0 ? 20 : 45; if (f === 1) { noChao = false; x = { hips: [26 - Math.asin(this.golpeT.dir.y) * 40, 0, 0] }; } else if (f === 0) x = { spine: [Math.sin(tempo * 70) * 1.5, 0, 0] }; break; }
      case 'metralha': { pose = this.maoAlt ? 'rajadaD' : 'rajadaE'; k = 48; const ci = Math.asin(Math.max(-1, Math.min(1, this.d3.y))) * 57.3; x = { hips: [-ci * 0.8, 0, 0], spine: [6, 0, 0] }; break; }
      case 'agarrar': pose = this.t < 0.13 ? 'armaD' : 'agarra'; k = 26; x = this.t < 0.13 ? null : { hips: [24, 0, 0], armR: [22, 0, 0] }; break;
      case 'agarrando': { const u = (this.t - 0.36) / 0.19; if (this.t < 0.36) { pose = 'agarra'; k = 24; } else if (this.t < 0.95) { pose = (u % 1) < 0.5 ? 'agarraBate' : 'agarra'; k = 44; } else { pose = this.t < 1.2 ? 'cortaCima' : 'cortaBaixo'; k = this.t < 1.2 ? 20 : 50; } break; }
      case 'preso': noChao = false; this.tremeu = (this.tremeu || 0) * Math.exp(-dt * 9); pose = this.alvo.t > 1.0 && this.alvo.estado === 'agarrando' ? 'arremessado' : 'preso'; k = 18; x = { spine: [this.tremeu * 34, 0, this.tremeu * 16], head: [this.tremeu * 20, 0, 0], legL: [Math.sin(tempo * 11) * 14, 0, 0], legR: [-Math.sin(tempo * 11) * 14, 0, 0] }; break;
      case 'onda': pose = this.t < 0.28 ? 'ki' : 'vitoria'; k = 26; break;
      case 'ki': { pose = 'ki'; const w = Math.sin(tempo * 55) * 1.6; x = { spine: [w, 0, 0], head: [-w, 0, w] }; break; }
      case 'laser': case 'raio': { if (this.pod.olhos) { const fg = !!this.laser || this.raio?.fase === 'fogo', ci = Math.asin(Math.max(-1, Math.min(1, (this.laser || this.raio)?.dir.y ?? 0))) * 57.3; pose = fg ? 'visaoFogo' : 'visaoCarga'; k = fg ? 30 : 11; x = { hips: [-ci * 0.35, 0, 0], head: [-ci * 0.6, 0, Math.sin(tempo * 60) * 0.6] }; break; }
        const fogo = this.raio?.fase === 'fogo', g = this.pod.duasMaos; pose = this.corpo.espada ? (fogo ? 'estocada' : 'espadaCarga') : g ? (fogo ? 'galickFogo' : 'galickCarga') : fogo ? 'raioFogo' : 'raioCarga'; k = fogo ? 34 : 11; const cima = Math.asin(Math.max(-1, Math.min(1, this.raio?.dir.y ?? 0))) * 57.3; x = { hips: [fogo ? -cima * 0.85 : 0, 0, Math.sin(tempo * 60)] }; break; }
      case 'sopro': pose = this.t < 0.32 ? 'inspira' : 'sopra'; k = 18; x = { hips: [-Math.asin(Math.max(-1, Math.min(1, this.d3.y))) * 40, 0, 0] }; break;
      case 'congelado': pose = 'atingido'; k = 0; break;
      case 'atingido': { const m = this.torce < 0 ? '_m' : '', p = this.zona === 'perna' ? 'atingidoPerna' + m : this.zona === 'cabeca' ? (this.varre ? 'atingidoLado' + m : 'atingido') : 'atingido2'; pose = { quadros: [[0, p], [0.4, p], [1, 'parado']], t: this.t / Math.max(0.3, this.atordoado || 0.4) }; k = 50; break; }
      case 'arremessado': noChao = false; if (this.t < 0.26) { pose = { clipe: 'Hit_Knockback', t: 0.06 + this.t * 1.1 }; k = 50; break; } pose = 'arremessado'; x = { hips: [0, 0, 0] }; if (this.vel.length() > 20) x.hips[2] = Math.sin(this.t * 9) * 18; break;
      case 'caido': k = 14; noChao = true; pose = this.derrotado || this.t < 0.35 ? 'caido' : { clipe: 'LayToIdle', t: 0.1 + (this.t - 0.35) * 2 }; break;
      case 'cine': if (this.cine) ({ pose, k, noChao, x } = this.cine); break;
      case 'especial': pose = this.t < 0.8 ? (this.noAr ? 'ki' : 'prepara') : this.pod.heroi ? 'vooHeroi' : 'dash'; k = this.t < 0.8 ? 10 : 30; if (this.t >= 0.8) { noChao = false; x = { hips: [-Math.asin(Math.max(-1, Math.min(1, this.d3.y))) * 55, 0, 0] }; } else x = { spine: [Math.sin(tempo * 60) * 1.5, 0, 0] }; break;
      case 'vitoria': pose = this.cfg.repouso ? (this.t < 0.9 ? 'embainha' : this.cfg.repouso) : this.cfg.postura ? { clipe: this.cfg.postura, t: tempo } : this.pod.heroi ? 'heroi' : 'vitoria'; k = 7; break;
      case 'menu': k = 8; if (this.cfg.repouso) { const w = Math.sin(tempo * 1.7) * 1.5; pose = this.cfg.repouso; x = { spine: [w, 0, 0], head: [-w * 0.7, Math.sin(tempo * 0.6) * 4, 0], armR: [0, 0, w] }; } else if (this.cfg.postura) pose = { clipe: this.cfg.postura, t: tempo }; else { const w = Math.sin(tempo * 1.8) * 1.6; pose = 'heroi'; x = { spine: [w, 0, 0], armL: [0, 0, -w], armR: [0, 0, w], head: [-w * 0.6, Math.sin(tempo * 0.7) * 3, 0] }; } break;
    }
    c.raiz.position.copy(this.pos);
    c.raiz.rotation.y = Math.atan2(this.dir.x, this.dir.z);
    const e = c.espada; if (e) this.usarEspada(e, dt);
    // no instante do impacto, só quem apanhou já aparece dobrado e estremece enquanto a imagem segura
    const susto = this.susto || 0; this.susto = 0; if (this.jogo.gelo > 0 && ['atingido', 'arremessado'].includes(this.estado)) { const q = this.jogo.gelo; c.raiz.position.addScaledVector(this.agressor?.dir || this.dir, Math.sin(q * 170) * 0.02 * Math.min(1, q / 0.04)); }
    c.animar(pose, dt + susto, k, noChao, x);
    if (e) { c.raiz.updateMatrixWorld(true); this.rastro.passo(e.base(V()), e.ponta(V()), e.fora && this.riscando, dt); }
    c.raiz.updateMatrixWorld(true);
  }
  // decide se a espada está na mão ou na bainha
  usarEspada(e, dt) {
    const s = this.estado, g = this.golpe; let fora = false, fio = 50, carga = 0; this.riscando = false;
    if (s === 'ataque' && g?.esp && !(this.aprox > 0.05 && this.t < 0.05)) { fora = true; fio = g.fio ?? 50; this.riscando = this.t > g.bate * 0.45 && this.t < g.bate + 0.14; carga = g.lanca ? 0.8 : 0.3; }
    else if (s === 'raio') { fora = true; const fogo = this.raio?.fase === 'fogo'; fio = fogo ? 86 : 30; carga = 1; if (Math.random() < 0.35) { const p = e.ponta(V()); this.jogo.fx.relampago(e.base(V()), p, this.corR, 0.03, 0.08, 0.14); if (fogo && this.raio.comp > 3) { const u = Math.random() * 0.8, L = Math.min(this.raio.comp, 40); this.jogo.fx.relampago(p.clone().addScaledVector(this.raio.dir, L * u), p.clone().addScaledVector(this.raio.dir, L * (u + 0.2)), this.corR, 0.09, 0.12, 0.16); } } }
    else if (s === 'trovao') { fora = this.golpeT.fase > 0 && !(this.golpeT.fase === 2 && this.golpeT.t > 0.38); this.riscando = fora && this.golpeT.fase === 2 && this.golpeT.t < 0.12; carga = 1; }
    else if (s === 'cine' && this.cine?.esp) { fora = true; fio = this.cine.esp.fio ?? 50; carga = this.cine.esp.carga ?? 0.4; this.riscando = !!this.cine.esp.risca; }
    if (fora) this.tFora = 0.22; else if ((this.tFora = (this.tFora || 0) - dt) > 0 && ['livre', 'ataque'].includes(s)) fora = true; // demora um instante para guardar
    if (e.fora && !fora && s === 'livre') tocar('clique'); e.fora = this.foraAntes = fora; e.fio = fio; e.carga = carga;
  }
  descartar() { this.bolaF?.removeFromParent(); this.rastro?.descartar(); this.corpo.descartar(); this.aura.descartar(); this.rv.descartar(); this.rv2?.descartar(); }
}
