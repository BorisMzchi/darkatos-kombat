// Rival controlado pelo computador. Devolve os mesmos comandos que um jogador daria.
import { REGRAS } from './lutador.js';
export const NIVEIS = {
  treino: { nome: 'Treino', parado: true },
  facil: { nome: 'Fácil', reacao: 0.4, defende: 0.05, desvia: 0, combo: 0.3, ritmo: 2.6, choque: 2, forca: 0.5, mole: true },
  normal: { nome: 'Normal', reacao: 0.12, defende: 0.42, desvia: 0.1, combo: 0.89, ritmo: 1, choque: 6.3 },
  dificil: { nome: 'Difícil', reacao: 0.07, defende: 0.66, desvia: 0.26, combo: 0.97, ritmo: 0.65, choque: 8.5 },
};
const ale = (a, b) => a + Math.random() * (b - a);
export class IA {
  constructor(nivel) { this.n = NIVEIS[nivel]; this.plano = 'cercar'; this.t = 0.8; this.apertar = 0; this.lado = 1; this.guarda = 0; this.viu = null; this.antes = {}; this.solta = 0; this.alto = 0; }
  pensar(dt, eu, jogo) {
    if (this.n.parado) return { x: 0, z: 0 };
    const n = this.n, o = eu.alvo, d = eu.dist ?? 20, it = { x: 0, z: 0 };
    this.t -= dt; this.apertar -= dt; this.guarda -= dt;
    // reação a ameaças: decide uma única vez por golpe do rival
    const ameaca = (o.estado === 'ataque' && d < 7) ? o.golpe : (o.estado === 'raio' && o.raio?.fase === 'fogo') ? o.raio : o.estado === 'laser' ? o.laser : o.estado === 'sopro' && d < 16 ? o.sopro : o.estado === 'especial' && o.t > 0.8 ? o.cfg : o.estado === 'trovao' ? o.golpeT : null;
    if (ameaca && ameaca !== this.viu) { const s = Math.random(); this.zGuarda = ameaca.altura && Math.random() < n.defende ? ameaca.altura : 0; this.usaPercep = Math.random() < n.desvia * 1.6 && eu.ki > 35; this.superC = eu.estado === 'atingido' && ameaca === o.golpe && Math.random() < 0.45; if (s < n.desvia && ameaca !== o.sopro) { this.atraso = n.reacao * 0.4; this.guarda = 0.1; this.desvio = true; } else if (s < n.desvia + n.defende) { this.atraso = n.reacao; this.guarda = ameaca === o.raio || ameaca === o.sopro || ameaca === o.cfg || ameaca === o.golpeT ? 1.1 : ale(0.35, 0.8); this.desvio = false; } }
    this.viu = ameaca; this.atraso = (this.atraso || 0) - dt;
    if (this.t <= 0) this.escolher(eu, o, d);
    if (o.estado === 'congelado' && this.plano !== 'bater' && this.plano !== 'avancar') this.novo('avancar', 1.5);
    if (eu.estado === 'congelado' || eu.estado === 'preso') it.soco = Math.random() < dt * 3 / n.ritmo;
    if (eu.raio?.choque) { it.forca = n.choque; }
    else if (this.guarda > 0 && this.atraso <= 0) { if (this.desvio && this.superC) { it.z = 1; it.soco = true; this.antes.soco = false; this.guarda = 0; } else if (this.usaPercep && !this.desvio && o.estado === 'ataque') it.percep = true; else { it.defesa = true; it.z = this.zGuarda; } }
    else switch (this.plano) {
      case 'cercar': it.x = this.lado * 0.8; it.z = d > 14 ? 0.7 : d < 7 ? -0.5 : 0; if (d < 3 && this.apertar <= 0) this.novo('bater', 1.4); break;
      case 'avancar': it.z = 1; if (!n.mole && d > 12 && !this.cacou && eu.ki > 30) { it.dragao = true; this.cacou = true; } it.dash = d > 5 && eu.dragao <= 0; if (d < 9) this.novo('bater', ale(1, 2)); break;
      case 'bater':
        if (this.solta > 0) { this.solta -= dt; it[this.pe ? 'chute' : 'soco'] = this.solta > 0; it.z = this.zSolta; }
        else if (eu.estado === 'arremessado') break;
        else if (o.estado === 'percepcao' && d < 3 && eu.estado === 'livre') { this.solta = 1.1; this.pe = false; it.soco = true; this.zSolta = 0; }
        else if (this.apertar <= 0) {
          this.apertar = ale(0.13, 0.22) * (n.mole ? 2.6 : 1);
          if (d > 14 && o.estado !== 'arremessado') this.t = 0;
          else if (eu.estado === 'ataque' && !eu.acertou) break;
          else if (eu.estado === 'livre' || Math.random() < n.combo) { const L = eu.noAr ? eu.estilo.ar : eu.estilo.combos; if (eu.estado === 'livre') this.cmd = L[Math.floor(Math.random() * L.length)][1]; let c = eu.estado === 'livre' ? this.cmd[0] : (this.cmd || '')[eu.n + 1] || 's'; if ((c === 'h' && eu.hab < REGRAS.habCusto) || (c === 'k' && eu.ki < 8)) c = 's'; it.soco = 'sft'.includes(c); it.chute = 'cub'.includes(c); this.pe = it.chute; it.ki = c === 'k'; it.esp2 = c === 'h'; it.z = c === 'f' || c === 'u' ? 1 : c === 't' || c === 'b' ? -1 : 0; if ((it.soco || it.chute) && eu.estado === 'ataque' && eu.n >= 1 && Math.random() < 0.14) { this.solta = ale(0.5, 1.1); this.zSolta = Math.floor(ale(-1, 2)); } }
          else this.t = 0;
        } break;
      case 'atirar': it.x = this.lado * 0.6; if (this.apertar <= 0) { this.apertar = 0.19 * n.ritmo; it.ki = true; } if (eu.ki < 8) this.t = 0; break;
      case 'olhar': it.x = this.lado * 0.35; break;
      case 'ult': it.ult = true; if (eu.estado === 'especial') this.novo('bater', 1); break;
      case 'bola': it.ki = true; if (eu.pod.olhos) { if (eu.estado !== 'laser' && this.viuL) this.t = 0; this.viuL = eu.estado === 'laser'; break; } if (eu.estado === 'bola' && eu.t > 0.7) { it.ki = false; this.t = 0; } break;
      case 'sumir': it.sumir = true; this.novo('bater', 1.2); break;
      case 'carregar': it.carregar = true; if (d < 9 || eu.ki >= (this.querUlt ? 99.9 : 92)) this.t = 0; break;
      case 'raio': it.raio = true; this.novo('cercar', 1.2); break;
      case 'sopro': it.esp2 = true; if (eu.estado === 'sopro' || eu.estado === 'onda' || eu.estado === 'agarrar' || eu.estado === 'trovao') this.novo('cercar', 1.1); break;
      case 'fugir': it.z = -1; it.dash = true; it.x = this.lado * 0.7; if (d > 26) this.novo('carregar', 1.6); break;
    }
    if (!it.defesa && eu.estado === 'livre' && !it.soco && !it.chute) { const dy = o.pos.y + this.alto - eu.pos.y; if (dy > 1.5) it.subir = true; else if (dy < -1.5) it.descer = true; }
    if (eu.estado === 'atingido' && eu.comboTomado >= 4 && Math.random() < n.desvia * dt * 6) it.vinga = true;
    if (eu.estado === 'arremessado' && Math.random() < dt * 4 / n.ritmo) it.dash = true;
    if ((o.raio?.fase === 'fogo' || (o.laser && !n.mole)) && !it.defesa && Math.random() < n.defende) { it.x = this.lado; it.dash = true; }
    if (o.estado === 'agarrar' && o.t > 0.15 && Math.random() < (n.defende + n.desvia) * dt * 5) { it.dash = true; it.x = this.lado; it.defesa = false; }
    if (o.estado === 'trovao' && o.t > 0.2 && o.golpeT.fase < 2 && !it.defesa && Math.random() < (n.defende + n.desvia) * dt * 5) { it.dash = true; it.x = this.lado; it.z = 0; }
    // bordas: transforma "segurando" em "apertou agora"
    for (const k of ['soco', 'chute', 'ki', 'defesa', 'dash', 'raio', 'esp2', 'percep', 'vinga', 'dragao', 'sumir', 'ult']) { it[k + 'P'] = it[k] && !this.antes[k]; this.antes[k] = it[k]; }
    if (this.solta <= 0) this.antes.soco = this.antes.chute = false; if (it.ki) this.antes.ki = false; if (it.esp2) this.antes.esp2 = false;
    return it;
  }
  novo(p, t) { this.cacou = false; this.plano = p; this.t = t; }
  escolher(eu, o, d) {
    const r = Math.random(), k = this.n.ritmo; this.lado = Math.random() < 0.5 ? -1 : 1; this.alto = Math.random() < 0.35 ? ale(1, 7) : 0;
    this.querUlt = !this.n.mole && eu.temEspecial && Math.random() < 0.5;
    if (this.n.mole && Math.random() < 0.5) return this.novo('olhar', ale(0.8, 2)); // no Fácil ele hesita bastante
    if (!this.n.mole && eu.temEspecial && eu.ki >= 99.5 && d < 40 && o.estado !== 'caido') return this.novo('ult', 0.5);
    const aberto = ['ki', 'atingido', 'arremessado', 'caido', 'congelado'].includes(o.estado);
    if (eu.pod.sopro && eu.hab >= REGRAS.habCusto && o.cdGelo <= 0 && d > 2.5 && d < 12 && r < 0.24) return this.novo('sopro', 0.6);
    if (eu.pod.agarrao && eu.hab >= REGRAS.habCusto && d > 1.5 && d < 11 && !['caido', 'arremessado'].includes(o.estado) && r < (o.estado === 'defesa' ? 0.5 : 0.24)) return this.novo('sopro', 0.6);
    if (eu.pod.trovao && eu.hab >= REGRAS.habCusto && d > 4 && d < 21 && !['caido', 'arremessado'].includes(o.estado) && r < (aberto ? 0.45 : 0.22)) return this.novo('sopro', 0.6);
    if (!eu.pod.sopro && !eu.pod.agarrao && !eu.pod.trovao && eu.hab >= REGRAS.habCusto + 1 && d < 4.5 && r < 0.2) return this.novo('sopro', 0.6);
    if (!this.n.mole && eu.ki >= 45 && eu.cdSumir <= 0 && o.estado !== 'caido' && Math.random() < 0.3 * this.n.combo * this.n.combo - 0.08) return this.novo('sumir', 0.3);
    if (eu.ki >= REGRAS.raioKi && d > 8 && r < (aberto ? 0.6 : 0.26)) return this.novo('raio', 0.3);
    if (eu.ki < (this.querUlt && r < 0.35 ? 80 : 25) && d > 15 && r < 0.75) return this.novo('carregar', ale(0.8, 2));
    if (eu.ki < 18 && d < 10 && r < 0.3) return this.novo('fugir', 1);
    if (d > 9) return r < 0.5 ? this.novo('avancar', 2) : r < 0.6 && eu.ki > 30 && !eu.recarga ? (this.viuL = false, this.novo('bola', eu.pod.olhos ? 3 : 1.6)) : r < 0.78 && eu.ki > 20 ? this.novo('atirar', ale(0.6, 1.3)) : this.novo('cercar', ale(0.4, 0.9) * k);
    return r < 0.66 / Math.sqrt(k) ? this.novo('bater', ale(0.9, 1.8)) : r < 0.85 ? this.novo('cercar', ale(0.4, 0.9) * k) : this.novo('fugir', 0.7);
  }
}
