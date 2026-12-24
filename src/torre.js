// Modo Torre: sobe andar por andar contra o elenco e, no topo, enfrenta o chefão. Aqui ficam as regras e as telas; quem começa as lutas é o main.js (veja `api`).
const el = (tag, classe = '', ...filhos) => { const e = document.createElement(tag); if (classe) e.className = classe; e.append(...filhos); return e; };
const sorteia = (L) => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };

// andares de baixo para cima: dificuldade do computador; o último é o chefão. bate = força do chefão; couro = quanto do seu dano ele sente
export const TORRES = {
  novato: { nome: 'Torre do Novato', andares: ['facil', 'facil', 'normal', 'normal'], bate: 0.85, couro: 0.9 },
  guerreiro: { nome: 'Torre do Guerreiro', andares: ['facil', 'normal', 'normal', 'dificil', 'dificil', 'normal'], bate: 0.92, couro: 0.9 },
  campeao: { nome: 'Torre do Campeão', andares: ['normal', 'normal', 'normal', 'dificil', 'dificil', 'dificil', 'dificil', 'dificil'], bate: 0.9, couro: 0.88 },
};
export const CHEFE = 'Darkatos';
/** o chefão é a sombra de quem está subindo: mesmos golpes, maior, com brilho de brasa */
export const chefao = (p) => ({ ...p, id: 'darkatos', nome: CHEFE, estilo: 'A sombra no topo da torre', altura: p.altura * 1.28, cor: '#ff3a10', corRaio: '#ff2a08', corUI: '#ff3a10', sombra: '#ff2a08', forca: p.forca * 1.08, tema: undefined, voz: null, capa: p.capa && { ...p.capa, cor: '#0b0708' }, espada: p.espada && { ...p.espada, cor: '#ff2a08' }, frase: 'Você subiu até aqui... só para cair.' });
/** os rivais dos andares comuns: roda o elenco inteiro antes de repetir e nunca põe o mesmo duas vezes seguidas */
export function rivais(ids, eu, n) {
  const L = []; let saco = []; while (L.length < n) { if (!saco.length) { saco = sorteia(ids); if (!L.length) saco = [...saco.filter((x) => x === eu), ...saco.filter((x) => x !== eu)]; if (saco.at(-1) === L.at(-1) && saco.length > 1) saco.unshift(saco.pop()); } L.push(saco.pop()); } return L; // a luta contra si mesmo nunca é a primeira
}

/** api: { lutadores, foto(id), fotoChefe(id), opcao(k), trocar(k, d), lutar(), sair(), escolher(), som(n) } */
export class Torre {
  constructor(raiz, api) {
    this.raiz = raiz; this.api = api; this.eu = null; this.s = null; // s = subida em andamento: { eu, tipo, rivais, andar, quedas }
    try { const s = JSON.parse(localStorage.torre), ok = (id) => api.lutadores.some((p) => p.id === id), t = TORRES[s?.tipo]; if (t && ok(s.eu) && s.rivais.length === t.andares.length - 1 && s.rivais.every(ok) && s.andar >= 0 && s.andar < t.andares.length) this.s = { eu: s.eu, tipo: s.tipo, rivais: s.rivais, andar: s.andar | 0, quedas: s.quedas | 0 }; } catch { /* nada salvo */ }
    raiz.addEventListener('focusin', (e) => { if (e.target.matches('button') && !this.pintando) api.som('menu'); });
    raiz.addEventListener('pointermove', (e) => { const b = e.target.closest('button'); if (b && b !== document.activeElement) b.focus(); });
  }
  get aberta() { return !this.raiz.hidden; }
  get andares() { return TORRES[this.s.tipo].andares; }
  get venceu() { return this.s.andar >= this.andares.length; }
  get noChefe() { return this.s.andar === this.andares.length - 1; }
  lutador(id) { return this.api.lutadores.find((p) => p.id === id); }
  salvar() { try { if (this.s && !this.venceu) localStorage.torre = JSON.stringify(this.s); else localStorage.removeItem('torre'); } catch { /* sem armazenamento */ } }
  /** o que o main.js precisa para montar a luta do andar atual */
  get luta() { const t = TORRES[this.s.tipo], c = this.noChefe; return { eu: this.s.eu, rival: c ? chefao(this.lutador(this.s.eu)) : this.lutador(this.s.rivais[this.s.andar]), nivel: t.andares[this.s.andar], chefe: c, bate: c ? t.bate : null, couro: c ? t.couro : 1 }; }
  resultado(ganhou) { if (ganhou) this.s.andar++; else this.s.quedas++; this.salvar(); }
  fechar() { this.raiz.hidden = true; }
  voltar() { if (this.s && this.venceu) this.s = null; const escolhendo = !this.s && this.eu; this.fechar(); if (escolhendo) this.api.escolher(); else this.api.sair(); }
  botao(k, texto, acao, classe = '') { const b = el('button', classe, texto); b.dataset.k = k; b.onclick = acao; return b; }
  retrato(id) { const u = this.api.foto(id), im = new Image(); if (u) im.src = u; im.alt = ''; return im; }
  mostrar(tela, foco) { this.pintando = true; this.raiz.hidden = false; this.raiz.replaceChildren(tela); (this.raiz.querySelector(foco) || this.raiz.querySelector('.principal'))?.focus(); this.pintando = false; }
  /** depois de escolher o lutador: qual das três torres subir */
  escolher(eu, foco = '[data-k=guerreiro]') {
    this.eu = eu; this.s = null; const A = this.api;
    const opcoes = Object.entries(TORRES).map(([k, t]) => { const n = t.andares.length, b = this.botao(k, '', () => this.subir(k), 'opcao-torre'); b.append(el('span', 'mini', el('i', 'topo', this.retrato(eu)), ...Array.from({ length: n - 1 }, () => el('i')), el('i', 'base')), el('strong', '', t.nome), el('small', '', `${n} lutas`)); b.setAttribute('aria-label', `${t.nome}, ${n} lutas`); return b; });
    const gira = (k, rotulo) => { const b = this.botao(k, `◂  ${A.opcao(k)}  ▸`, () => { A.trocar(k, 1); this.escolher(eu, `[data-k=${k}]`); }, 'gira'); b.gira = (d) => { A.trocar(k, d); this.escolher(eu, `[data-k=${k}]`); }; b.setAttribute('aria-label', `${rotulo}: ${A.opcao(k)}`); return el('div', 'op', el('span', '', rotulo), b); };
    this.mostrar(el('section', 'escolha', el('h2', '', 'Escolha sua torre'), el('div', 'torres', ...opcoes), el('div', 'ops', gira('rounds', 'Rounds'), gira('tempo', 'Tempo do round')), el('p', 'acoes', this.botao('sai', 'Voltar', () => this.voltar()))), foco);
  }
  subir(tipo) { this.s = { eu: this.eu, tipo, rivais: rivais(this.api.lutadores.map((p) => p.id), this.eu, TORRES[tipo].andares.length - 1), andar: 0, quedas: 0 }; this.salvar(); this.abrir(); }
  /** a torre inteira, com o andar atual em destaque; subiu = acabou de vencer: a câmera sobe um andar */
  abrir(subiu = false) {
    const s = this.s, t = TORRES[s.tipo], n = this.andares.length, fim = this.venceu, eu = this.lutador(s.eu), dif = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' };
    const andar = (i) => { const c = i === n - 1, r = c ? null : this.lutador(s.rivais[i]), a = el('li', (c ? 'chefe ' : '') + (i < s.andar ? 'caiu' : i === s.andar ? 'agora' : ''), c && i <= s.andar && this.api.fotoChefe(s.eu) ? Object.assign(new Image(), { src: this.api.fotoChefe(s.eu), alt: '' }) : c ? el('i', 'sombra', this.retrato(s.eu)) : this.retrato(r.id), el('span', '', c ? CHEFE : r.nome, el('small', '', c ? 'Chefão' : i < s.andar ? 'Derrotado' : dif[this.andares[i]])), el('b', '', c ? '♛' : String(i + 1))); if (i === s.andar) a.setAttribute('aria-current', 'step'); return a; };
    const pilha = el('ol', 'pilha', ...Array.from({ length: n }, (_, k) => andar(n - 1 - k))); pilha.style.setProperty('--n', n);
    const alvo = Math.min(s.andar, n - 1), poe = (i) => pilha.style.setProperty('--sobe', i); poe(subiu ? Math.max(0, s.andar - 1) : alvo);
    const texto = fim ? [el('h2', '', 'Torre vencida!'), el('p', '', `${eu.nome} derrubou ${CHEFE} e chegou ao topo.`), el('p', '', s.quedas ? `Caiu ${s.quedas} ${s.quedas === 1 ? 'vez' : 'vezes'} no caminho.` : 'Sem perder nenhuma luta!')]
      : [el('h2', '', t.nome), el('p', 'andar', this.noChefe ? 'Último andar' : `Andar ${s.andar + 1} de ${n}`), el('p', 'versus', el('span', '', eu.nome), ' contra ', el('span', '', this.noChefe ? CHEFE : this.lutador(s.rivais[s.andar]).nome)), ...(s.quedas ? [el('p', '', `Quedas: ${s.quedas}`)] : [])];
    const acoes = el('p', 'acoes', ...(fim ? [this.botao('nova', 'Subir outra torre', () => { const e = s.eu; this.escolher(e); }, 'principal')] : [this.botao('ir', this.noChefe ? 'Enfrentar o chefão' : 'Lutar', () => this.api.lutar(), 'principal'), this.botao('outra', 'Trocar de lutador ou torre', () => { this.eu = null; this.fechar(); this.api.escolher(); })]), this.botao('sai', 'Menu principal', () => { if (fim) this.s = null; this.eu = null; this.fechar(); this.api.sair(); }));
    this.mostrar(el('section', 'subida' + (fim ? ' vencida' : ''), el('div', 'janela', pilha), el('div', 'texto', ...texto, acoes)));
    if (subiu) setTimeout(() => { poe(alvo); this.api.som('escolhe'); }, 450);
  }
}
