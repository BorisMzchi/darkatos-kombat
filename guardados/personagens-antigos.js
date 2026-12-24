// ELENCO. Para trocar ou criar um lutador, mexa só aqui.
//
// modelo: null usa o boneco montado por código (campo "visual").
//         'modelos/fulano.glb' usa um modelo 3D (veja LEIAME.md).
// giro:   graus para virar o .glb, se ele nascer de costas (use 180).
// forca / velocidade / energia: 1 = normal. Fique entre 0.8 e 1.25.
// clarear: acima de 1 ilumina um .glb escuro demais.
// corRaio: cor do raio, se for diferente da aura.
// poderes (todos opcionais):
//   olhos: raio e rajadas saem dos olhos     heroi: postura e voo com o punho à frente
//   investida: soco durante o dash vira soco voador     resistencia: 0.8 = rajadas causam 80% do dano e não interrompem
//   sopro: 'Nome' dá um segundo poder que congela o rival (habilidade; sem ele, é a Onda Explosiva)
// capa: { cor, comprimento } põe uma capa de pano (comprimento em metros, para 1.80 de altura).
export const PERSONAGENS = [
  {
    id: 'dedos', nome: 'Dedos', estilo: 'Superpoderes', modelo: 'modelos/dedos.glb', giro: 0, clarear: 1.35,
    altura: 1.8, forca: 0.9, velocidade: 1.03, energia: 0.85,
    raio: 'Heat Vision', cor: '#9fc4ff', corRaio: '#ff2414', capa: { cor: '#2b2d3a', comprimento: 1.2 },
    poderes: { olhos: true, heroi: true, investida: true, resistencia: 0.8, sopro: 'Sopro Congelante' },
    visual: { pele: '#e0ab86', cabelo: '#2a201c', penteado: 'curto', camisa: '#2f3340', detalhe: '#c9ced8', calca: '#2f3340', sapato: '#23252e', porte: 1.2 },
  },
  {
    id: 'azul', nome: 'Kael', estilo: 'Equilibrado', modelo: null, giro: 0,
    altura: 1.8, forca: 1, velocidade: 1, energia: 1,
    raio: 'Onda Maré', cor: '#35b6ff',
    visual: { pele: '#e8b48a', cabelo: '#1d2233', penteado: 'espetado', camisa: '#1f6fd1', detalhe: '#ffd23f', calca: '#f1f3f7', sapato: '#26304a', porte: 1 },
  },
  {
    id: 'vermelho', nome: 'Brasa', estilo: 'Forte', modelo: null, giro: 0,
    altura: 1.86, forca: 1.12, velocidade: 0.95, energia: 0.95,
    raio: 'Rajada Vulcão', cor: '#ff5a2a',
    visual: { pele: '#a86a43', cabelo: '#f4f0e6', penteado: 'moicano', camisa: '#c62330', detalhe: '#1c1c22', calca: '#2a2a33', sapato: '#e8e2d2', porte: 1.1 },
  },
  {
    id: 'verde', nome: 'Tonelada', estilo: 'Pesado', modelo: null, giro: 0,
    altura: 2.05, forca: 1.24, velocidade: 0.84, energia: 0.9,
    raio: 'Canhão Trovão', cor: '#8cff4a',
    visual: { pele: '#c98d63', cabelo: '#3a2417', penteado: 'curto', barba: true, camisa: '#3f8f4e', detalhe: '#f2e6c8', calca: '#5b4636', sapato: '#2b211b', porte: 1.38 },
  },
  {
    id: 'rosa', nome: 'Faísca', estilo: 'Veloz', modelo: null, giro: 0,
    altura: 1.66, forca: 0.87, velocidade: 1.2, energia: 1.12,
    raio: 'Lança Estelar', cor: '#ff62d0',
    visual: { pele: '#f0c4a4', cabelo: '#7a2be0', penteado: 'longo', camisa: '#26262e', detalhe: '#ff62d0', calca: '#4a3b7c', sapato: '#ff62d0', porte: 0.86 },
  },
];
