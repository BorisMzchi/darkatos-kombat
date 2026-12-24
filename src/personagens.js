// ELENCO. Para trocar ou criar um lutador, mexa só aqui.
//
// modelo: null usa o boneco montado por código (campo "visual").
//         'modelos/fulano.glb' usa um modelo 3D (veja LEIAME.md).
// giro:   graus para virar o .glb, se ele nascer de costas (use 180).
// forca / velocidade / energia: 1 = normal. Fique entre 0.8 e 1.25.
// clarear: acima de 1 ilumina um .glb escuro demais.
// corRaio: cor do raio, se for diferente da aura. Cor quase preta vira energia escura com contorno claro.
// corUI: cor do retrato e dos menus, se for diferente do ki.
// poderes (todos opcionais):
//   olhos: raio e rajadas saem dos olhos     heroi: postura e voo com o punho à frente
//   investida: soco durante o dash vira soco voador     resistencia: 0.8 = rajadas causam 80% do dano e não interrompem
//   sopro: 'Nome' dá um segundo poder que congela o rival (habilidade; sem ele, é a Onda Explosiva)
//   agarrao: 'Nome' troca essa habilidade por um agarrão que passa pela defesa
//   metralha: segurar o ki solta várias rajadas seguidas     duasMaos: o raio sai das duas mãos juntas
//   fogo: rajadas viram bolinhas de fogo, e segurar o ki junta uma bola de fogo gigante acima da cabeça
//   trovao: 'Nome' troca a habilidade por uma arrancada que atravessa o rival cortando
// espada: { cor } espada e bainha na cintura; os golpes marcados com esp usam     oculos: { cor } óculos de armação fina
// repouso: pose de quando está parado de longe, na escolha e na vitória
// golpes: 'dedos', 'marcao' ou 'boris', o conjunto de sequências (src/golpes.js)
// especial: { nome, cena } ataque com cena própria (as cenas ficam em src/especial.js: 'aco', 'flash', 'tempestade' ou 'extincao')
// olhos: centro das duas pupilas no modelo (x, y, z divididos pela altura), para o brilho e o laser saírem do lugar certo
// tema: música que toca nas lutas dele (se os dois tiverem, vale a do jogador 1)
// musicaEscolha: { inicio: segundos } música da tela de escolha, com ele selecionado, e da entrada dele antes da luta (se não tiver tema). O áudio é musicas/escolha_<id>.mp3
// musicaEntrada: { inicio: segundos } música da fala de entrada dele, no lugar da de escolha e do tema. O áudio é musicas/entrada_<id>.mp3
// musicaUltimate: { inicio: segundos } música da cena final (ultimate) e da tela de resultado depois dela. O áudio é musicas/ultimate_<id>.mp3
// musicaEspecial: { inicio: segundos, trecho: n } música que entra no trecho n da cena do especial (0 é o primeiro) e some quando ela acaba.
//   O áudio é musicas/especial_<id>.mp3 (ou .ogg, .wav, .m4a), tocado a partir de inicio (src/temas.js)
//   batida: { trecho: n, em: segundos } a batida forte da música, que cai junto com o começo do trecho n
// voz: som do narrador ao escolher     postura: animação de quando está parado de longe
// capa: { cor, comprimento } põe uma capa de pano (comprimento em metros, para 1.80 de altura).
export const PERSONAGENS = [
  {
    id: 'dedos', nome: 'Dedos', estilo: 'Superpoderes', modelo: 'modelos/dedos.glb', giro: 0, olhos: [[-0.0171, 0.912, 0.0532], [0.0165, 0.912, 0.0538]], clarear: 1.35,
    altura: 1.8, forca: 0.9, velocidade: 1.03, energia: 0.85, golpes: 'dedos',
    raio: 'Heat Vision', cor: '#9fc4ff', corRaio: '#ff2414', capa: { cor: '#2b2d3a', comprimento: 1.2 },
    poderes: { olhos: true, heroi: true, investida: true, resistencia: 0.8, sopro: 'Sopro Congelante' },
    especial: { nome: 'Fúria de Aço', cena: 'aco' }, voz: 'vozes/dedos.mp3',
    musicaEscolha: { inicio: 0 }, musicaEspecial: { inicio: 0, trecho: 0, batida: { trecho: 6, em: 10.7 } }, // os arquivos já vêm cortados; a batida cai na explosão
    visual: { pele: '#e0ab86', cabelo: '#2a201c', penteado: 'curto', camisa: '#2f3340', detalhe: '#c9ced8', calca: '#2f3340', sapato: '#23252e', porte: 1.2 },
  },
  {
    id: 'marcao', nome: 'Marcão do Mal', estilo: 'Guerreiro impiedoso', modelo: 'modelos/marcao.glb', giro: 0, olhos: [[-0.023, 0.8985, 0.0692], [0.0226, 0.8992, 0.0692]], clarear: 1,
    altura: 1.7, forca: 1.02, velocidade: 1, energia: 1.02, golpes: 'marcao',
    raio: 'Galick Gun', cor: '#08070c', corRaio: '#08070c', corUI: '#ff2a2a',
    poderes: { duasMaos: true, metralha: true, agarrao: 'Agarrão' },
    especial: { nome: 'Final Flash', cena: 'flash' }, voz: 'vozes/marcao.mp3', tema: 'musicas/marcao.ogg', postura: 'Idle_FoldArms_Loop',
    visual: { pele: '#d39a78', cabelo: '#17161b', penteado: 'curto', camisa: '#1f2a52', detalhe: '#d8a93f', calca: '#1f2a52', sapato: '#f1f1f1', porte: 1.15 },
  },
  {
    id: 'boris', nome: 'Boris', estilo: 'Espadachim da tempestade', modelo: 'modelos/boris.glb', giro: 0, olhos: [[-0.0234, 0.9148, 0.0323], [0.0177, 0.9145, 0.0336]], clarear: 1.08,
    altura: 1.78, forca: 1.07, velocidade: 1.06, energia: 1.05, golpes: 'boris',
    raio: 'Rugido Violeta', cor: '#8a3cff', corRaio: '#7a2bff', espada: { cor: '#7a2bff' }, repouso: 'maoNaEspada',
    poderes: { fogo: true, trovao: 'Passo do Trovão' },
    especial: { nome: 'Tempestade Final', cena: 'tempestade' }, voz: 'vozes/boris.mp3',
    musicaEscolha: { inicio: 0 }, musicaEntrada: { inicio: 0 }, musicaUltimate: { inicio: 0 }, // os arquivos já vêm cortados
    visual: { pele: '#e6b596', cabelo: '#1d1c22', penteado: 'curto', camisa: '#e6e6ee', detalhe: '#6d5a9c', calca: '#3b3866', sapato: '#23222a', porte: 1 },
  },
];
