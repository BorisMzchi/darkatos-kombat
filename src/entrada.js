// Teclado e controle viram o mesmo pacote de comandos.
export const TECLAS = { KeyW: 'frente', KeyS: 'tras', KeyA: 'esq', KeyD: 'dir', ArrowUp: 'frente', ArrowDown: 'tras', ArrowLeft: 'esq', ArrowRight: 'dir', Space: 'subir', KeyC: 'descer', ShiftLeft: 'dash', ShiftRight: 'dash', KeyJ: 'soco', KeyN: 'chute', KeyK: 'ki', KeyL: 'defesa', KeyU: 'carregar', KeyI: 'raio', KeyO: 'esp2', KeyH: 'percep', KeyF: 'vinga', KeyP: 'ult' };
// dois jogadores no mesmo teclado: o segundo fica com as setas e o teclado numérico
const SETAS = { ArrowUp: 'frente', ArrowDown: 'tras', ArrowLeft: 'esq', ArrowRight: 'dir' };
export const TECLAS_J1 = { ...Object.fromEntries(Object.entries(TECLAS).filter(([k]) => !SETAS[k])), KeyV: 'dash' };
export const TECLAS_J2 = { ...SETAS, Numpad1: 'soco', Numpad2: 'chute', Numpad3: 'ki', Numpad0: 'dash', Numpad4: 'defesa', Numpad5: 'carregar', Numpad6: 'raio', Numpad7: 'esp2', Numpad8: 'percep', Numpad9: 'ult', NumpadAdd: 'subir', NumpadEnter: 'descer', NumpadDecimal: 'vinga' };
export const controles = () => [...(navigator.getGamepads?.() || [])].filter((g) => g?.connected);
// Controle de Xbox ou PlayStation. Índices: 0 A/✕, 1 B/○, 2 X/□, 3 Y/△, 4 LB/L1, 5 RB/R1, 6 LT/L2, 7 RT/R2, 10 e 11 apertar os analógicos
export const ESQUEMAS = {
  padrao: { nome: 'Padrão', b: { 0: 'dash', 1: 'chute', 2: 'soco', 3: 'ki', 4: 'subir', 5: 'defesa', 6: 'descer', 7: 'carregar', 10: 'percep', 11: 'vinga' }, t: { defesa: 'RB', subir: 'LB', descer: 'LT', carregar: 'RT', percep: 'L3' } },
  classico: { nome: 'Clássico', b: { 0: 'dash', 1: 'chute', 2: 'soco', 3: 'ki', 4: 'defesa', 5: 'subir', 6: 'carregar', 7: 'descer', 10: 'percep', 11: 'vinga' }, t: { defesa: 'LB', subir: 'RB', descer: 'RT', carregar: 'LT', percep: 'L3' } },
};
const SEGURA = ['subir', 'descer', 'defesa', 'carregar', 'percep'], BORDA = ['defesa', 'raio', 'esp2', 'percep', 'vinga'], COMBINA = ['soco', 'chute', 'ki', 'dash'];
/** comandos de um jogador. pad: 'auto' = o controle em uso, número = só aquele controle, -1 = nenhum */
export class Entrada {
  constructor(teclas = TECLAS, pad = 'auto') {
    this.teclas = teclas; this.pad = pad; this.mAntes = {}; this.k = {}; this.pend = {}; this.antes = {}; this.presos = {}; this.cru = {}; this.desvio = {}; this.n = 0; this.quando = {}; this.camera = { x: 0, y: 0 }; this.esquema = 'padrao'; this.ativa = false; this.controle = false; this.ps = false; this.qual = -1; this.usou = -1e4;
    addEventListener('keydown', (e) => { const a = this.teclas[e.code]; if (performance.now() - this.usou > 300) this.controle = false; if (!a || !this.ativa || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (!e.repeat) { this.k[e.code] = a; this.pend[a] = true; if (a === 'soco' || a === 'chute') { const v = Object.values(this.k); this.zSoco = (v.includes('frente') ? 1 : 0) - (v.includes('tras') ? 1 : 0); } } });
    addEventListener('keyup', (e) => { delete this.k[e.code]; });
    addEventListener('blur', () => { this.k = {}; });
  }
  /** o controle deste jogador; no 'auto', o último que foi mexido */
  aparelho() { const L = controles(); return this.pad === 'auto' ? L.find((g) => g.index === this.qual) || L[0] : L.find((g) => g.index === this.pad); }
  /** a cada quadro: vê qual aparelho está em uso e de que marca é o controle (ps = PlayStation; os outros usam os botões do Xbox). todos = nos menus, vale qualquer controle ligado. Devolve um texto que só muda quando a tela precisa trocar os ícones */
  olhar(todos = false) {
    const L = todos || this.pad === 'auto' ? controles() : [this.aparelho()].filter(Boolean), mexe = (g) => g.buttons.some((b) => b.pressed || b.value > 0.3) || (g.mapping === 'standard' && g.axes.some((v) => Math.abs(v) > 0.5));
    const atual = L.find((g) => g.index === this.qual) || L[0], g = atual && mexe(atual) ? atual : L.find(mexe);
    if (g) { this.qual = g.index; this.controle = true; this.usou = performance.now(); } else if (!L.length) this.controle = false;
    if (g || atual) this.ps = /054c|dualsense|dualshock|playstation|\bps[345]\b/i.test((g || atual).id);
    return (this.controle ? 'controle ' : 'teclado ') + (this.ps ? 'ps' : 'xbox');
  }
  limpar() { this.pend = {}; this.k = {}; }
  // um aperto rápido nunca se perde, mesmo entre dois quadros
  ler() {
    const s = {}; for (const c in this.k) s[this.k[c]] = true;
    const it = { x: (s.dir ? 1 : 0) - (s.esq ? 1 : 0), z: (s.frente ? 1 : 0) - (s.tras ? 1 : 0) };
    const gp = this.aparelho(), BOTOES = ESQUEMAS[this.esquema].b; this.camera.x = this.camera.y = 0;
    if (gp) {
      for (const i in this.presos) if (!gp.buttons[i]?.pressed) delete this.presos[i];
      for (const i in BOTOES) if (!this.presos[i] && (gp.buttons[i]?.pressed || gp.buttons[i]?.value > 0.3)) { s[BOTOES[i]] = true; this.controle = true; }
      const [x, y] = gp.axes; if (Math.hypot(x, y) > 0.25) { it.x = x; it.z = -y; this.controle = true; }
      const cx = gp.axes[2] || 0, cy = gp.axes[3] || 0; if (Math.hypot(cx, cy) > 0.2) { this.camera.x = cx; this.camera.y = cy; }
      const st = gp.buttons[9]?.pressed; if (st && !this.stAntes) this.pausa = true; this.stAntes = st;
      const vw = gp.buttons[8]?.pressed; if (vw && !this.vwAntes) this.recomecar = true; this.vwAntes = vw;
      const up = gp.buttons[12]?.pressed; if (up && !this.upAntes) this.verLista = true; this.upAntes = up;
    }
    if (this.pend.soco || this.pend.chute) it.zs = this.zSoco; // direção no instante do aperto, mesmo que já tenha soltado
    // carregar (RT) segurado muda o sentido de ataque, ki e dash
    const mod = !!s.carregar, bate = {}; this.n++;
    for (const a of COMBINA) {
      bate[a] = !!this.pend[a] || (!!s[a] && !this.cru[a]); this.cru[a] = !!s[a]; if (bate[a]) this.desvio[a] = mod; else if (!s[a]) this.desvio[a] = false;
      it[a] = !!s[a] && !this.desvio[a]; it[a + 'P'] = bate[a] && !mod;
    }
    for (const a of SEGURA) it[a] = !!s[a];
    if (mod && bate.chute) it.ultP = true; if (this.pend.ult) it.ultP = true;
    for (const a of BORDA) { it[a + 'P'] = !!this.pend[a] || (!!s[a] && !this.antes[a]); this.antes[a] = !!s[a]; }
    if (mod) { it.percep = false;
      if (bate.ki) it.raioP = true; if (bate.soco) it.esp2P = true;
      if (bate.dash) { if (this.n - (this.quando.mod ?? -99) <= 22) { it.burstP = true; this.quando.mod = -99; } else { it.dragaoP = true; this.quando.mod = this.n; } }
    } else if (bate.soco || bate.dash) { // ataque e dash juntos (até 0,1 s de diferença)
      if (bate.soco) this.quando.soco = this.n; if (bate.dash) this.quando.dash = this.n;
      if (Math.abs((this.quando.soco ?? -99) - (this.quando.dash ?? -50)) <= 6) { it.sumirP = true; this.quando.soco = -99; }
    }
    this.pend = {}; return it;
  }
  // o botão que confirmou o menu só volta a valer na luta depois de solto
  prender() { const b = this.aparelho()?.buttons || []; this.presos = {}; b.forEach((x, i) => { if (x.pressed) this.presos[i] = true; }); this.stAntes = !!b[9]?.pressed; this.vwAntes = !!b[8]?.pressed; this.upAntes = !!b[12]?.pressed; }
  /** o botão que abriu a pausa não vale de novo no menu até ser solto */
  segurarMenu(v) { for (const g of controles()) this.mAntes[g.index] = v; }
  /** nos menus, qualquer controle ligado manda: devolve 'esq', 'dir', 'cima', 'baixo', 'ok', 'volta', 'menu', 'nivel-', 'nivel+' ou 'ajuda' uma vez por aperto */
  menu() {
    let sai = null;
    for (const gp of controles()) {
      const b = (i) => gp.buttons[i]?.pressed, [x, y] = gp.axes, m = 0.6;
      const v = b(0) ? 'ok' : b(1) ? 'volta' : b(9) ? 'menu' : b(4) ? 'nivel-' : b(5) ? 'nivel+' : b(3) ? 'ajuda' : b(14) || x < -m ? 'esq' : b(15) || x > m ? 'dir' : b(12) || y < -m ? 'cima' : b(13) || y > m ? 'baixo' : null;
      if (v && v !== this.mAntes[gp.index]) sai ||= v; this.mAntes[gp.index] = v; if (v) this.controle = true;
    }
    return sai;
  }
}
