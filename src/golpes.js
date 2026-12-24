// Golpes de cada lutador. Nenhum golpe se repete entre eles.
// anim: [animação, início, instante do impacto, fim], ou [sequência de poses com o impacto no meio, começo, 0.5, 1]
// bate = quando acerta, dur = duração, lanca = arremessa, altura = 1 joga para cima e -1 para baixo, gira = volta completa no ar
// inteiro = movimento capturado que já traz o corpo todo no tempo certo: toca como veio, sem quadril na frente nem exagero
// "_m" no fim do nome de uma pose ou animação = espelhada (o outro lado do corpo)
const seq = (...q) => q.map((p, i) => [i / (q.length - 1), p, i === (q.length - 1) / 2 ? 'seco' : 0]);
const poses = (...q) => [seq(...q), 0.05, 0.5, 1];
// tempo a mais em todo golpe [até acertar, no total], para a preparação e a volta aparecerem; os números de cada golpe abaixo são sem isso. Os giratórios já preparam com a volta
export const PESO = { leve: [0.03, 0.04], forte: [0.05, 0.09] };
const G = (anim, bate, dur, dano, mais = {}) => { const p = mais.lanca ? PESO.forte : PESO.leve; return { anim, bate: bate + (mais.gira ? 0 : p[0]), dur: dur + p[1], dano, ...mais }; };

/* Dedos: punhos pesados, ombro, cabeçada, palmada que faz onda de choque e chutes de peso: solada, joelhada e pisão */
const jab = G(['Jab_Passo', 0.28, 0.57, 1.1], 0.1, 0.28, 16, { inteiro: true }), direto = G(['Punch_Cross', 0.14, 0.33, 0.78], 0.1, 0.31, 19);
const jab_m = G(['Punch_Jab_m', 0.12, 0.29, 0.62], 0.1, 0.28, 16), cruzado = G(poses('preCruzado', 'cruzado', 'parado'), 0.11, 0.31, 20), cruzado_m = G(poses('preCruzado_m', 'cruzado_m', 'parado'), 0.11, 0.31, 20);
const corpo = G(poses('armaD', 'corpo', 'parado'), 0.1, 0.3, 19), corpo_m = G(poses('armaE', 'corpo_m', 'parado'), 0.1, 0.3, 19);
const ombro = G(poses('prepara', 'ombrada', 'parado'), 0.12, 0.36, 24, { efeito: 'onda' }), cabeca = G(poses('preCabecada', 'cabecada', 'parado'), 0.14, 0.36, 24);
const ganchao = G(poses('prepara', 'armaD', 'gancho', 'gancho', 'parado'), 0.15, 0.56, 46, { lanca: 30, altura: 1 });
const marreta = G(poses('cortaCima', 'cortaCima', 'cortaBaixo', 'cortaBaixo', 'parado'), 0.18, 0.56, 48, { lanca: 30, altura: -1 });
const porCima = G(['OverhandThrow', 0.24, 0.52, 1.1], 0.17, 0.56, 47, { lanca: 32 }), palmada = G(poses('abre', 'palmas', 'parado'), 0.17, 0.58, 44, { lanca: 34, efeito: 'palmada' });
const diretao = G(['Punch_Cross_m', 0.05, 0.33, 0.9], 0.16, 0.56, 47, { lanca: 34 });

/* Marcão do Mal: chutes, joelhos, cotovelos e ki à queima-roupa */
const cotovelo = G(poses('armaD', 'cotovelo', 'parado'), 0.09, 0.28, 17), cotovelo_m = G(poses('armaE', 'cotovelo_m', 'parado'), 0.09, 0.28, 17);
const joelho = G(poses('armaE', 'joelhada', 'parado'), 0.1, 0.3, 20), joelho_m = G(poses('armaD', 'joelhada_m', 'parado'), 0.1, 0.3, 20);
const rasteira = G(poses('preChute', 'rasteira', 'parado'), 0.12, 0.34, 19), chute = G(poses('preChute', 'chute', 'preChute'), 0.11, 0.32, 19), chute_m = G(poses('preChute_m', 'chute_m', 'preChute_m'), 0.11, 0.32, 19);
const alto = G(['Chute_Lado_Alto', 0.35, 1.02, 2.1], 0.12, 0.34, 21, { inteiro: true }), voadora = G(poses('dash', 'voadora', 'preChute'), 0.12, 0.38, 24, { alcance: 0.42 }), costas = G(poses('preCostas', 'costas', 'parado'), 0.1, 0.3, 18);
const girado = G(poses('preChute', 'chute', 'preChute'), 0.17, 0.4, 24, { gira: -360 });
const giratorio = G(poses('preChute', 'preChute', 'chuteAlto', 'preChute', 'parado'), 0.2, 0.6, 47, { lanca: 32, gira: -360 });
const machado = G(poses('machadoCima', 'machadoCima', 'machadoBaixo', 'machadoBaixo', 'parado'), 0.2, 0.58, 48, { lanca: 30, altura: -1 });
const kiPerto = G(poses('galickCarga', 'galickCarga', 'galickFogo', 'galickFogo', 'parado'), 0.18, 0.6, 46, { lanca: 34, efeito: 'ki' });
const mortal = G(poses('prepara', 'machadoCima', 'machadoCima', 'preChute', 'parado'), 0.15, 0.58, 45, { lanca: 30, altura: 1 });

/* Boris: mão aberta e chutes com a espada guardada; os golpes fortes sacam, cortam e guardam (esp = usa a espada, fio = inclinação da lâmina, risco = ângulo do corte) */
const E = { esp: true, efeito: 'corte' };
const palma = G(poses('armaD', 'palma', 'parado'), 0.09, 0.27, 16), palma_m = G(poses('armaE', 'palma_m', 'parado'), 0.09, 0.27, 16);
const frontal = G(poses('joelhada', 'chuteFrente', 'parado'), 0.1, 0.3, 18), frontal_m = G(poses('joelhada_m', 'chuteFrente_m', 'parado'), 0.1, 0.3, 18);
const lateral = G(poses('preChuteLado', 'chuteLado', 'preChuteLado'), 0.11, 0.33, 20), calcanhar = G(['Chute_Calcanhar', 0.15, 0.75, 1.34], 0.14, 0.4, 23, { inteiro: true });
const talho = G(poses('saque', 'corteLado', 'corteLadoFim'), 0.1, 0.32, 21, { ...E, risco: 0.12 }), volta = G(poses('corteLadoFim', 'corteLado', 'saque'), 0.1, 0.32, 21, { ...E, risco: -0.25 });
const sobe = G(poses('ergueLado', 'corteSobe', 'corteSobeFim'), 0.1, 0.32, 21, { ...E, risco: 1.1 }), desce = G(poses('alto', 'corteDesce', 'corteDesceFim'), 0.1, 0.32, 22, { ...E, risco: -1.1 });
const estoca = G(poses('preEstocada', 'estocada', 'estocada'), 0.11, 0.36, 24, { ...E, fio: 86, risco: 0, alcance: 0.42 });
const saque = G(poses('saque', 'saque', 'saque', 'corteLado', 'corteLadoFim', 'corteLadoFim', 'parado'), 0.18, 0.6, 47, { ...E, lanca: 34, risco: 0.08 });
const lua = G(poses('ergueLado', 'ergueLado', 'corteSobe', 'corteSobeFim', 'corteSobeFim'), 0.17, 0.58, 46, { ...E, lanca: 30, altura: 1, risco: 1.2 });
const raioCai = G(poses('alto', 'alto', 'corteDesce', 'corteDesceFim', 'corteDesceFim'), 0.18, 0.58, 48, { ...E, lanca: 30, altura: -1, risco: -1.35 });
const ciclone = G(poses('saque', 'saque', 'corteLado', 'corteLadoFim', 'parado'), 0.19, 0.6, 46, { ...E, lanca: 32, gira: 360, risco: 0 });

// ki à queima-roupa que fecha um combo; gasta CUSTO_KI
export const CUSTO_KI = 8;
const olhar = G(poses('visaoCarga', 'visaoCarga', 'visaoFogo', 'visaoFogo', 'parado'), 0.18, 0.6, 52, { lanca: 34, efeito: 'olhos' });
const galick = { ...kiPerto, dano: 52 }, fogareu = G(poses('juntaFogo', 'juntaFogo', 'lancaFogo', 'lancaFogo', 'parado'), 0.18, 0.6, 52, { lanca: 34, efeito: 'fogo' });


/* Chutes do Dedos */
const sola = G(poses('preSola', 'sola', 'preSola'), 0.12, 0.34, 21), joelhao = G(poses('armaE', 'joelhao', 'parado'), 0.1, 0.3, 19), joelhao_m = G(poses('armaD', 'joelhao_m', 'parado'), 0.1, 0.3, 19);
const bicuda = G(poses('preBicuda', 'bicuda', 'parado'), 0.11, 0.32, 20), bicuda_m = G(poses('preBicuda_m', 'bicuda_m', 'parado'), 0.11, 0.32, 20), pisada = G(poses('preSola_m', 'pisao_m', 'parado'), 0.12, 0.34, 20);
const solaco = G(poses('preSola', 'preSola', 'sola', 'sola', 'parado'), 0.18, 0.58, 48, { lanca: 35, efeito: 'onda' }), joelhaco = G(poses('prepara', 'prepara', 'joelhao', 'joelhao', 'parado'), 0.16, 0.56, 46, { lanca: 30, altura: 1 });
const pisao = G(poses('preSola', 'preSola', 'pisao', 'pisao', 'parado'), 0.18, 0.58, 48, { lanca: 30, altura: -1, efeito: 'palmada' });
/* Socos do Marcão */
const garra = G(poses('armaD', 'agarra', 'parado'), 0.1, 0.3, 19), costas_m = G(poses('preCostas_m', 'costas_m', 'parado'), 0.1, 0.3, 18);
const cotoveloCeu = G(poses('prepara', 'armaD', 'cotoveloCima', 'cotoveloCima', 'parado'), 0.15, 0.56, 45, { lanca: 30, altura: 1 }), cotoveloChao = G(poses('cotoveloCima', 'cotoveloCima', 'cotoveloBaixo', 'cotoveloBaixo', 'parado'), 0.18, 0.56, 47, { lanca: 30, altura: -1 });
/* Chutes do Boris, com a espada guardada */
const lateral_m = G(poses('preChuteLado_m', 'chuteLado_m', 'preChuteLado_m'), 0.11, 0.33, 20), ladino = G(poses('preChuteLado', 'ladoAlto', 'preChuteLado'), 0.12, 0.34, 21);
const vendaval = G(poses('preChuteLado', 'preChuteLado', 'chuteLado', 'chuteLado', 'parado'), 0.2, 0.6, 47, { lanca: 34, gira: -360 }), foguete = G(poses('agacha', 'agacha', 'chuteCeu', 'chuteCeu', 'parado'), 0.17, 0.58, 46, { lanca: 30, altura: 1 });
const guilhotina = G(poses('ladoAlto', 'ladoAlto', 'ladoBaixo', 'ladoBaixo', 'parado'), 0.18, 0.58, 47, { lanca: 30, altura: -1 });

/* Combos. Cada letra é um botão apertado enquanto o golpe anterior acerta:
   s = soco, f = cima + soco, t = baixo + soco
   c = chute, u = cima + chute, b = baixo + chute
   k = ki, h = habilidade (gasta estoque)
   [nome, comandos, golpes]. Combos com o mesmo começo precisam ter os mesmos golpes nele.
   fim = o que f, t, u, b e k fazem do 3º golpe em diante, quando nenhum combo da lista usa aquele comando ali.
   solto = socos (s) e chutes (c) de quem mistura por conta própria; o 5º golpe é o fecha. */
const estilo = (E) => { // junta os combos numa árvore: { s: { golpe, s: {...}, f: {...} } }
  const arvore = (L) => { const r = {}; for (const [nome, cmd, gs] of L) { let n = r; [...cmd].forEach((c, i) => { if (c === 'h') return; n = n[c] ||= { golpe: gs[i] }; if (!gs[i] || n.golpe !== gs[i]) throw new Error(`Combo "${nome}": o golpe ${i + 1} falta ou é diferente em outro combo com o mesmo começo`); }); if (!cmd.endsWith('h')) n.nome = nome; } return r; };
  return { ...E, chao: arvore(E.combos), voo: arvore(E.ar) };
};
export const ESTILOS = {
  dedos: estilo({
    combos: [
      ['Punhos de Aço', 'sssss', [jab, direto, corpo_m, cruzado, diretao]],
      ['Elevador', 'ssf', [jab, direto, ganchao]],
      ['Bate-Estaca', 'ssst', [jab, direto, corpo_m, marreta]],
      ['Trator', 'fssc', [ombro, direto, cruzado_m, solaco]],
      ['Quebra-Costela', 'tss', [corpo, cabeca, palmada]],
      ['Bota de Chumbo', 'cccc', [bicuda, joelhao, sola, solaco]],
      ['Joelho no Queixo', 'ccu', [bicuda, joelhao, joelhaco]],
      ['Pisa na Uva', 'cccb', [bicuda, joelhao, sola, pisao]],
      ['Um-Dois-Bicuda', 'sscc', [jab, direto, bicuda_m, solaco]],
      ['Chuta e Soca', 'cscs', [bicuda, cruzado, joelhao_m, porCima]],
      ['Terremoto', 'bcsb', [pisada, bicuda, cruzado_m, pisao]],
      ['Olhar Fulminante', 'sck', [jab, sola, olhar]],
      ['Geladeira', 'ccsh', [bicuda, joelhao, corpo_m]],
    ],
    ar: [['Meteoro', 'ssst', [cruzado, cruzado_m, corpo, marreta]], ['Foguete', 'fss', [ombro, direto, diretao]], ['Bate-Asa', 'cscu', [sola, jab_m, bicuda, joelhaco]], ['Aterrissagem', 'ccb', [sola, joelhao, pisao]]],
    solto: { s: [cruzado, corpo_m, direto], c: [joelhao, bicuda_m, sola] }, fecha: { s: diretao, c: solaco },
    fim: { f: ganchao, t: marreta, u: joelhaco, b: pisao, k: olhar }, nomes: { f: 'Elevador', t: 'Bate-Estaca', u: 'Joelho no Queixo', b: 'Pisa na Uva', k: 'Olhar Fulminante' },
    forte: { 0: ganchao, 1: ganchao, '-1': porCima }, forteC: { 0: solaco, 1: joelhaco, '-1': pisao }, persegue: [marreta, ganchao, diretao], persegueC: [pisao, joelhaco, solaco], some: porCima,
  }),
  marcao: estilo({
    combos: [
      ['Surra do Mal', 'sssss', [cotovelo, cotovelo_m, garra, costas, kiPerto]],
      ['Cotovelo Voador', 'ssf', [cotovelo, cotovelo_m, cotoveloCeu]],
      ['Martelo do Mal', 'ssst', [cotovelo, cotovelo_m, garra, cotoveloChao]],
      ['Sem Conversa', 'fsc', [garra, costas_m, giratorio]],
      ['Tira o Chão', 'bss', [rasteira, cotovelo_m, kiPerto]],
      ['Chuva de Botina', 'ccccc', [chute, chute_m, joelho, alto, giratorio]],
      ['Mortal', 'ccu', [chute, chute_m, mortal]],
      ['Machado', 'cccb', [chute, chute_m, joelho, machado]],
      ['Pião', 'cscc', [chute, cotovelo_m, girado, giratorio]],
      ['Joelhada Suja', 'sscb', [cotovelo, cotovelo_m, joelho_m, machado]],
      ['Voadora Cruel', 'ucss', [voadora, joelho, cotovelo, kiPerto]],
      ['Galick na Cara', 'sck', [cotovelo, joelho, galick]],
      ['Vem Cá', 'ccsh', [chute, chute_m, garra]],
    ],
    ar: [['Queda Livre', 'cccb', [joelho, girado, chute_m, machado]], ['Hélice', 'csc', [joelho, cotovelo_m, giratorio]], ['Salto Mortal', 'scu', [costas, joelho_m, mortal]], ['Cotovelada Aérea', 'sst', [costas, cotovelo_m, cotoveloChao]]],
    solto: { s: [cotovelo, costas, cotovelo_m], c: [joelho, chute_m, alto] }, fecha: { s: kiPerto, c: giratorio },
    fim: { f: cotoveloCeu, t: cotoveloChao, u: mortal, b: machado, k: galick }, nomes: { f: 'Cotovelo Voador', t: 'Martelo do Mal', u: 'Mortal', b: 'Machado', k: 'Galick na Cara' },
    forte: { 0: kiPerto, 1: cotoveloCeu, '-1': cotoveloChao }, forteC: { 0: giratorio, 1: mortal, '-1': machado }, persegue: [cotoveloChao, kiPerto, cotoveloCeu], persegueC: [machado, giratorio, mortal], some: giratorio,
  }),
  boris: estilo({
    combos: [
      ['Cinco Trovões', 'sssss', [palma, palma_m, talho, volta, saque]],
      ['Lua Crescente', 'ssf', [palma, palma_m, lua]],
      ['Raio que Cai', 'ssst', [palma, palma_m, talho, raioCai]],
      ['Estocada Violeta', 'fsss', [estoca, talho, volta, ciclone]],
      ['Corte Duplo', 'tss', [desce, sobe, saque]],
      ['Vendaval', 'cccc', [frontal, lateral, calcanhar, vendaval]],
      ['Pé na Lua', 'ccu', [frontal, lateral, foguete]],
      ['Guilhotina', 'cccb', [frontal, lateral, calcanhar, guilhotina]],
      ['Dança da Lâmina', 'cscs', [frontal, palma_m, lateral_m, ciclone]],
      ['Chuta e Corta', 'sscs', [palma, palma_m, calcanhar, saque]],
      ['Meia-Lua', 'ucs', [ladino, frontal_m, lua]],
      ['Fogaréu', 'sck', [palma, frontal_m, fogareu]],
      ['Some e Corta', 'ccsh', [frontal, lateral, palma]],
    ],
    ar: [['Chuva de Lâminas', 'ssst', [talho, volta, desce, raioCai]], ['Tornado', 'csc', [calcanhar, talho, vendaval]], ['Lua Cheia', 'ssf', [talho, volta, lua]], ['Eclipse', 'ccb', [calcanhar, lateral_m, guilhotina]]],
    solto: { s: [palma, volta, palma_m], c: [lateral, frontal_m, ladino] }, fecha: { s: saque, c: vendaval },
    fim: { f: lua, t: raioCai, u: foguete, b: guilhotina, k: fogareu }, nomes: { f: 'Lua Crescente', t: 'Raio que Cai', u: 'Pé na Lua', b: 'Guilhotina', k: 'Fogaréu' },
    forte: { 0: saque, 1: lua, '-1': raioCai }, forteC: { 0: vendaval, 1: foguete, '-1': guilhotina }, persegue: [raioCai, ciclone, lua], persegueC: [guilhotina, vendaval, foguete], some: saque,
  }),
};
/** próximo golpe; no = onde o combo está (null = começo), c = comando, n = golpes já dados - 1. Devolve { no: { golpe, nome, s, c, ... }, c: comando que valeu } ou null */
export function proximoGolpe(E, no, c, noAr, n) {
  const r = no || (noAr ? E.voo : E.chao), base = 'sft'.includes(c) ? 's' : 'cub'.includes(c) ? 'c' : null; if (r[c]) return { no: r[c], c }; if (no?.golpe.lanca) return null;
  if (no && (c === 'k' || n >= 1) && E.fim[c]) return { no: { golpe: E.fim[c], nome: E.nomes[c] }, c };
  if (!base) return null; if (r[base]) return { no: r[base], c: base }; if (!no) return null;
  return { no: { golpe: n >= 3 ? E.fecha[base] : E.solto[base][n % 3] }, c: base };
}
