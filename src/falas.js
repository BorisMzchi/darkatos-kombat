// Roteiro de dublagem. O jogo procura os áudios em vozes/<pasta>/ com exatamente estes nomes
// (mp3, wav, ogg, opus, m4a...). Várias versões da mesma fala: termine com _2, _3... e o jogo sorteia.
// chance: 1 = sempre fala; prio: fala mais importante interrompe a menos importante; espera: segundos até poder repetir.
const F = (evento, quando, texto, como, op = {}) => ({ evento, quando, texto, como, chance: 1, prio: 2, espera: 0, ...op });
const comuns = {
  ataque: { chance: 0.35, prio: 0, espera: 0.7 }, forte: { chance: 0.7, prio: 1, espera: 1 }, dano: { chance: 0.4, prio: 0, espera: 0.9 }, dano_forte: { chance: 0.8, prio: 1, espera: 1.2 },
  provocacao: { chance: 0.35, prio: 1, espera: 12 }, rajadas: { chance: 0.8, prio: 1, espera: 4 }, ki: { chance: 0.6, prio: 1, espera: 6 },
};
// rival (6º item): esta fala só combina com esse adversário
const monta = (id, lista) => lista.flatMap(([ev, quando, textos, como, prio = 2, rival]) => [].concat(textos).map((t, i, T) => ({ ...F(ev, quando, t, como, { prio, ...comuns[ev] }), ...(rival && { rival }), arquivo: `${id}_${ev}${T.length > 1 ? '_' + (i + 1) : ''}` })));

// Falas para um rival específico: evento vira <evento>_<rival> (ex.: dedos_vitoria_boris.wav). Sem gravação, o jogo usa a fala comum do mesmo momento.
const para = (id, rivais) => Object.entries(rivais).flatMap(([rival, [nome, L]]) => Object.entries(L).map(([ev, [texto, como]]) => {
  const [quando, prio] = { entrada: [rival === id ? 'Antes da luta contra outro igual a ele' : 'Antes da luta contra ' + nome, 3], vitoria: ['Ganhando d' + nome, 6], provocacao: ['Com ' + nome + ' caído', 2], especial_acerto: ['Contra ' + nome + ': abrindo os braços e juntando energia', 5] }[ev];
  return { ...F(ev + '_' + rival, quando, texto, como, { prio, ...comuns[ev] }), base: ev, rival, arquivo: `${id}_${ev}_${rival}` };
}));
// quem fala primeiro na entrada; o outro responde. Dupla que não está aqui: começa o jogador 1
const PUXA = { 'dedos marcao': 'dedos', 'boris dedos': 'boris', 'boris marcao': 'marcao' };
export const quemComeca = (a, b) => PUXA[[a, b].sort().join(' ')] || a;
/** a fala deste lutador contra este rival: a própria para ele ou a comum, se servir para qualquer um */
export const falaPara = (id, ev, rival) => { const L = ROTEIRO[id]?.falas || []; return L.find((f) => f.base === ev && f.rival === rival) || L.find((f) => f.evento === ev && (!f.rival || f.rival === rival)); };

export const ROTEIRO = {
  dedos: { nome: 'Dedos', jeito: 'Voz firme e calma, de quem sabe que é o mais forte. Herói sério, mas com ironia.', falas: monta('dedos', [
    ['entrada', 'Antes da luta começar', 'Última chance, Marcão. Vai pra casa.', 'Calmo, quase com pena', 3, 'marcao'],
    ['ataque', 'Dando um golpe comum', ['Hah!', 'Toma!', 'Hrá!'], 'Curto, menos de 1 segundo'],
    ['forte', 'Dando o golpe final de uma sequência', ['Sai da minha frente!', 'HRAAAH!'], 'Com força, no esforço do soco'],
    ['ki', 'Carregando energia', 'Hrrrrraaaaah...', 'Grito que vai crescendo, uns 2 segundos'],
    ['raio_carga', 'Preparando a Heat Vision', 'Olha bem pra mim...', 'Baixo e ameaçador', 3],
    ['raio_fogo', 'Soltando a Heat Vision', 'QUEIMA!', 'Gritando', 3],
    ['habilidade', 'Usando o Sopro Congelante', 'Esfria a cabeça!', 'Debochado, antes de puxar o ar', 3],
    ['especial_inicio', 'Ativando a Fúria de Aço', 'Agora eu cansei de brincadeira.', 'Sério, entre os dentes', 4],
    ['especial_acerto', 'No soco que abre a cena', 'Vem comigo!', 'Com raiva, na hora do soco', 5],
    ['especial_grito', 'Na visão de calor em força total', 'AAAAAAAAAH!', 'Grito longo, de 2 a 3 segundos, com tudo', 5],
    ['especial_fim', 'Descendo depois da explosão', 'Eu avisei.', 'Frio e baixo', 5],
    ['final', 'Na cena Fim do Mundo, quando o ataque especial acaba com a luta: com as mãos na cintura no espaço, na frente da Terra destruída', 'Eu mandei ir pra casa. Agora não tem mais casa.', 'Calmo e frio, sem pressa', 6],
    ['dano', 'Apanhando de leve', ['Ugh!', 'Argh!', 'Hnf!'], 'Curto, menos de 1 segundo'],
    ['dano_forte', 'Sendo arremessado', ['AAARGH!', 'Não!'], 'Dor de verdade'],
    ['contra', 'Fazendo um contra-ataque', 'Previsível.', 'Seco e seguro', 3],
    ['vinganca', 'Explodindo para sair de um combo', 'CHEGA!', 'Gritando, no limite da paciência', 3],
    ['provocacao', 'Com o rival caído', ['Levanta. Eu espero.', 'Só isso?'], 'Tranquilo, provocando'],
    ['vida_baixa', 'Com pouca vida', 'Então é assim que dói...', 'Cansado, respirando fundo', 3],
    ['vitoria', 'Ganhando a luta', ['Nem precisei usar as duas mãos.', 'Acabou. Vai descansar.'], 'Calmo, já de costas', 6],
    ['derrota', 'Perdendo a luta', 'Impossível... eu era... de aço...', 'Fraco, perdendo a voz', 6],
  ]).concat(para('dedos', {
    marcao: ['o Marcão', { vitoria: ['A capa continua aqui, Marcão. E você, no chão.', 'Calmo, com um sorriso no canto da boca'], provocacao: ['Cadê a risada agora, Marcão?', 'Tranquilo, provocando'] }],
    boris: ['o Boris', { entrada: ['Cuidado, Boris. Essa espada vai ficar cega.', 'Respondendo ao Boris, tranquilo e irônico'], vitoria: ['Guarda a espada, Boris. Ela perdeu o fio em mim.', 'Calmo, sem se gabar'], provocacao: ['Quer que eu pegue a espada pra você?', 'Educado demais, provocando'] }],
    dedos: ['outro Dedos', { entrada: ['Bela roupa. Agora devolve.', 'Sério, olhando de cima a baixo'] }],
  })) },
  marcao: { nome: 'Marcão do Mal', jeito: 'Vilão orgulhoso e debochado. Fala com desprezo e perde a paciência fácil.', falas: monta('marcao', [
    ['entrada', 'Antes da luta começar', 'Hoje eu arranco essa capa e faço de pano de chão.', 'Debochado, de braços cruzados', 3, 'dedos'],
    ['ataque', 'Dando um golpe comum', ['Tá!', 'Hyah!', 'Lixo!'], 'Curto, menos de 1 segundo'],
    ['forte', 'Dando o golpe final de uma sequência', ['Desaparece!', 'TOMA ESSA!'], 'Com raiva, no esforço do chute'],
    ['ki', 'Carregando energia', 'Haaaaaaaah...', 'Grito que vai crescendo, uns 2 segundos'],
    ['rajadas', 'Soltando rajadas seguidas', 'Morre! Morre! Morre! Morre!', 'Rápido e descontrolado, uns 2 segundos'],
    ['raio_carga', 'Preparando o Galick Gun', 'Galick...', 'Baixo, segurando a energia', 3],
    ['raio_fogo', 'Soltando o Galick Gun', 'GUN!', 'Gritando e esticando a palavra', 3],
    ['habilidade', 'Avançando para o agarrão', 'Vem cá, seu verme!', 'Com raiva', 3],
    ['habilidade_acerto', 'Quando consegue agarrar', 'Te peguei!', 'Satisfeito, rindo', 3],
    ['especial_inicio', 'Ativando o Final Flash', 'Você pediu por isso!', 'Furioso', 4],
    ['especial_acerto', 'Abrindo os braços e juntando energia', 'Não vai sobrar nem a capa! Final...', 'Começa rindo e vai crescendo até "Final"', 5],
    ['especial_grito', 'Soltando o Final Flash', 'FLAAAAASH!', 'Grito longo, de 2 a 3 segundos, com tudo', 5],
    ['especial_fim', 'De braços cruzados, depois da explosão', 'Hmpf. Patético.', 'Com desprezo', 5],
    ['final', 'Na cena Último Pôr do Sol, quando o ataque especial acaba com a luta: de braços cruzados no espaço, com o sol se apagando atrás dele', 'Apaguei a luz. Pode dormir, otário.', 'Debochado, sem pressa', 6],
    ['dano', 'Apanhando de leve', ['Ugh!', 'Maldito!', 'Hnf!'], 'Curto, menos de 1 segundo'],
    ['dano_forte', 'Sendo arremessado', ['AAAAH!', 'Desgraçado!'], 'Dor e raiva'],
    ['contra', 'Fazendo um contra-ataque', 'Lento demais!', 'Rindo', 3],
    ['vinganca', 'Explodindo para sair de um combo', 'TIRA A MÃO DE MIM!', 'Gritando', 3],
    ['provocacao', 'Com o rival caído', ['Já caiu? Que vergonha.', 'Levanta, inútil!'], 'Debochado'],
    ['vida_baixa', 'Com pouca vida', 'Eu não perco... pra gente como você!', 'Ofegante, com ódio', 3],
    ['vitoria', 'Ganhando a luta', ['Aqui quem manda é o Marcão!', 'Volta quando aprender a lutar.'], 'Orgulhoso, rindo no final', 6],
    ['derrota', 'Perdendo a luta', 'Isso não... acabou...', 'Fraco, com raiva', 6],
  ]).concat(para('marcao', {
    dedos: ['o Dedos', { vitoria: ['Homem de aço? Virou sucata!', 'Gargalhando'], provocacao: ['Levanta, lata velha!', 'Debochado'] }],
    boris: ['o Boris', { entrada: ['Trouxe a espadinha, Boris? Pra lutar ou fazer churrasco?', 'Rindo da cara dele'], vitoria: ['Vou usar essa espada de palito de dente!', 'Orgulhoso, rindo no final'], provocacao: ['Cadê o trovão, Boris? Acabou a pilha?', 'Debochado'], especial_acerto: ['Nem a espada vai sobrar! Final...', 'Começa rindo e vai crescendo até "Final"'] }],
    marcao: ['outro Marcão', { entrada: ['Marcão só tem um. Some daqui, imitação barata!', 'Ofendido, com raiva'] }],
  })) },
  boris: { nome: 'Boris', jeito: 'Espadachim frio e calado. Fala pouco, baixo e seco, e só levanta a voz nos golpes grandes.', falas: monta('boris', [
    ['entrada', 'Antes da luta começar', 'Não pisca. Vai acabar rápido.', 'Baixo, sem emoção', 3],
    ['ataque', 'Dando um golpe comum', ['Hah!', 'Tsc!', 'Sha!'], 'Curto, menos de 1 segundo'],
    ['forte', 'Dando o golpe final de uma sequência', ['Corta!', 'HAAAH!'], 'Seco, no esforço do corte'],
    ['ki', 'Carregando energia', 'Rrrraaaaah...', 'Grito que vai crescendo, uns 2 segundos'],
    ['rajadas', 'Arremessando a bola de fogo gigante', 'Desvia dessas!', 'Rápido, provocando'],
    ['raio_carga', 'Preparando o Rugido Violeta', 'Rugido...', 'Baixo, segurando a energia', 3],
    ['raio_fogo', 'Soltando o Rugido Violeta', 'VIOLETA!', 'Gritando e esticando a palavra', 3],
    ['habilidade', 'Preparando o Passo do Trovão', 'Um passo só.', 'Quase sussurrando', 3],
    ['habilidade_acerto', 'Quando o corte pega, já do outro lado', 'Lento.', 'Seco, sem olhar para trás', 3],
    ['especial_inicio', 'Ativando a Tempestade Final', 'Escuta... o céu está vindo.', 'Baixo e ameaçador', 4],
    ['especial_acerto', 'Cortando o rival no ar', 'Você nem vai ver a lâmina.', 'Frio, com raiva contida', 5],
    ['especial_grito', 'O dragão de raios mergulhando para cima do rival', 'TEMPESTADE FINAAAAL!', 'Grito longo, de 2 a 3 segundos, com tudo', 5],
    ['especial_fim', 'De costas para a explosão, espada guardada', 'Acabou a chuva.', 'Calmo e baixo', 5],
    ['final', 'Na cena Noite sem Lua, quando o ataque especial acaba com a luta: guardando a espada no escuro, depois que o dragão engole a lua', 'Você piscou. E a lua sumiu.', 'Baixo e frio, com uma pausa no meio', 6],
    ['dano', 'Apanhando de leve', ['Ugh!', 'Kh!', 'Tch!'], 'Curto, menos de 1 segundo'],
    ['dano_forte', 'Sendo arremessado', ['AAARGH!', 'Droga!'], 'Dor e raiva'],
    ['contra', 'Fazendo um contra-ataque', 'Eu já tinha visto.', 'Seguro, seco', 3],
    ['vinganca', 'Explodindo para sair de um combo', 'SAI DE PERTO!', 'Gritando', 3],
    ['provocacao', 'Com o rival caído', ['Levanta. Ainda nem suei.', 'É só isso que você treinou?'], 'Frio, olhando de cima'],
    ['vida_baixa', 'Com pouca vida', 'Ainda... consigo segurar a espada.', 'Ofegante, teimoso', 3],
    ['vitoria', 'Ganhando a luta', ['Não valeu nem afiar a lâmina.', 'Volta quando o céu fechar.'], 'Calmo, já indo embora', 6],
    ['derrota', 'Perdendo a luta', 'O trovão... parou...', 'Fraco, perdendo a voz', 6],
  ]).concat(para('boris', {
    dedos: ['o Dedos', { entrada: ['Dizem que você é de aço. Vim testar.', 'Baixo, sem emoção'], vitoria: ['Até o aço tem emenda. Eu achei a sua.', 'Calmo, guardando a espada'], provocacao: ['O aço caiu. Fez barulho.', 'Frio, olhando de cima'] }],
    marcao: ['o Marcão', { entrada: ['Eu vim cortar essa sua risada.', 'Respondendo ao Marcão, seco'], vitoria: ['Você falou demais. Eu cortei a conversa.', 'Calmo, já indo embora'], provocacao: ['Caladinho fica melhor, Marcão.', 'Quase sussurrando'] }],
  })) },
  narrador: { nome: 'Narrador', jeito: 'Voz grave, lenta e dramática, de jogo de luta. As falas já estão prontas; gravar é opcional.', falas: monta('narrador', [
    ['dedos', 'Alguém escolhe o Dedos', 'Dedos!', 'Grave e arrastado', 5],
    ['marcao', 'Alguém escolhe o Marcão do Mal', 'Marcão do Mal!', 'Grave e arrastado', 5],
    ['boris', 'Alguém escolhe o Boris', 'Boris!', 'Grave e arrastado', 5],
    ['prontos', 'Antes da luta', 'Prontos?', 'Suspense', 5],
    ['round_um', 'Começa o 1º round', 'Round um!', 'Forte e solene', 5],
    ['round_dois', 'Começa o 2º round', 'Round dois!', 'Forte e solene', 5],
    ['round_tres', 'Começa o 3º round, na melhor de 5', 'Round três!', 'Forte e solene', 5],
    ['round_quatro', 'Começa o 4º round, na melhor de 5', 'Round quatro!', 'Forte e solene', 5],
    ['round_final', 'Começa o round que decide a luta para os dois', 'Round final!', 'O mais dramático dos rounds', 5],
    ['tempo', 'O tempo do round acabou', 'Tempo esgotado!', 'Bem forte', 5],
    ['empate', 'O tempo acabou com as duas vidas iguais', 'Empate!', 'Solene', 5],
    ['lutem', 'A luta começa', 'Lutem!', 'Gritando', 5],
    ['ko', 'Alguém é nocauteado', 'Nocaute!', 'Bem forte', 5],
    ['vence_dedos', 'O Dedos ganha', 'Dedos vence!', 'Solene', 5],
    ['vence_marcao', 'O Marcão ganha', 'Marcão do Mal vence!', 'Solene', 5],
    ['vence_boris', 'O Boris ganha', 'Boris vence!', 'Solene', 5],
    ['ultimate', 'O ataque especial acaba com a luta: aparece ULTIMATE na tela', 'Ultimate!', 'Gritando, o mais alto de todos', 7],
    ['ult_dedos', 'Logo depois de "Ultimate!", na cena do Dedos', 'Fim do Mundo!', 'Bem forte e solene', 7],
    ['ult_marcao', 'Logo depois de "Ultimate!", na cena do Marcão', 'Último Pôr do Sol!', 'Bem forte e solene', 7],
    ['ult_boris', 'Logo depois de "Ultimate!", na cena do Boris', 'Noite sem Lua!', 'Bem forte e solene', 7],
    ['perfeito', 'Alguém ganha sem perder vida', 'Vitória impecável!', 'Solene', 6],
  ]) },
};
