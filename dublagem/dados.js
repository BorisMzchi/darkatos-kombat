// Roteiro da dublagem do jogo em Unreal (darkatos-kombat-unreal). Escrito à mão: ferramentas/dublagem.mjs é do jogo antigo, não use aqui.
// Cada texto vira um arquivo <lutador>_<evento>[_N].wav, e o jogo sorteia entre os que existirem (até 9 por evento).
// VARIAS: eventos em que a primeira gravação já se chama _1. Nos outros a primeira não tem número, e as seguintes são _1, _2...
const ROTEIRO = (() => {
  const VARIAS = new Set('ataque forte dano dano_forte provocacao vitoria tiro defesa esquiva dano_raio gelo choque transforma furia palma volta furacao pavao elefante portao6 portao8 chidori negras puxao'.split(' '));
  const CURTO = 'Curto, menos de 1 segundo', NOMES = { dedos: 'o Dedos', marcao: 'o Marcão', boris: 'o Boris', raff: 'o Raff', mario: 'o Mario' };
  // pose: qual das oito fotos de cada lutador (poses/<id>_<pose>.webp, tiradas do jogo com -DKRecorte) mostrar em cada momento
  const POSE = Object.fromEntries(Object.entries({ parado: 'entrada provocacao vitoria esquiva habilidade_acerto', golpe: 'ataque contra especial_acerto', forte: 'forte vinganca volta furacao pavao elefante habilidade', poder: 'ki transforma furia portao6 portao8 especial_inicio especial_grito angustia chidori', tiro: 'tiro rajadas raio_carga raio_fogo palma choque negras puxao', defesa: 'defesa', dano: 'dano dano_raio gelo vida_baixa', caido: 'dano_forte derrota' }).flatMap(([foto, L]) => L.split(' ').map((ev) => [ev, foto])));
  const pose = (id, ev) => POSE[ev] || 'parado';
  const monta = (id, grupos) => Object.entries(grupos).flatMap(([grupo, L]) => L.flatMap(([evento, quando, como, textos]) => textos.map((t, i) => {
    const n = VARIAS.has(evento) ? i + 1 : i, [texto, jeito] = [].concat(t);
    return { grupo, evento, pose: pose(id, evento), arquivo: `${id}_${evento}${n ? '_' + n : ''}`, quando, texto, como: jeito || como };
  })));
  const rivais = (id, L) => Object.entries(L).flatMap(([rival, evs]) => Object.entries(evs).flatMap(([ev, [texto, como, arq, outra]]) => [texto, outra].flatMap((t, i) => !t ? [] : [{
    grupo: 'Falas para cada rival', evento: ev, pose: pose(id, ev), arquivo: (arq || `${id}_${ev}_${rival}`) + (i ? '_' + i : ''), texto: t, como: i ? como.replace(/ Vale também.*/, '') : como,
    quando: (rival === 'darkatos' ? { entrada: 'Antes de lutar contra o Darkatos, o chefão' } : rival === id ? { entrada: 'Antes de lutar contra outro igual a ele', provocacao: 'Com o outro igual a ele caído', vitoria: 'Ganhando de outro igual a ele' } : { entrada: 'Antes de lutar contra ' + NOMES[rival], provocacao: 'Com ' + NOMES[rival] + ' caído', vitoria: 'Ganhando d' + NOMES[rival] })[ev] }])));

  return [
    { id: 'dedos', nome: 'Dedos', jeito: 'O herói mais forte do mundo, e o mais calmo. Pensa antes de falar, tem voz grave e serena, e segura a força porque sabe o estrago que faz. Não humilha ninguém. Só grita quando não sobra escolha.', falas: monta('dedos', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Hah!', 'Hup!', 'Hrá!', 'Ha-tá!', 'Hmph!', 'Mais um!', 'Com calma!', 'Firme!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Com força, no esforço do soco', ['Sai da minha frente!', 'HRAAAH!', 'Já chega!', 'Fica no chão!', 'Me desculpa por isso!', 'Você pediu!', 'Voa!']],
        ['contra', 'Fazendo um contra-ataque', 'Seco e seguro', ['Previsível.', 'Pensa antes de bater.', 'Minha vez.', 'Eu ouvi o seu músculo se mexer.', 'Eu vi chegando.', 'Não precisava ser assim.']],
        ['vinganca', 'Explodindo para sair de um combo', 'Gritando, no limite da paciência', ['CHEGA!', 'EU PEDI PARA PARAR!', 'AGORA VOCÊ PASSOU DO LIMITE!', 'NÃO ME OBRIGA A ISSO!']] ],
      'Poderes': [
        ['tiro', 'Soltando a visão de calor rapidinha', 'Curto, com o olhar travado', ['Tsá!', 'Para trás!', 'Cuidado com os olhos!', 'Só um aviso!', 'Afasta!', 'Aqui!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Hrrrrraaaaah...', ['Haaaaaaaaah!', 'Começa baixo e explode no fim'], ['Respira... concentra...', 'Baixo, de olhos fechados'], ['O sol ainda está comigo.', 'Sereno, sentindo o calor'], ['Só o necessário... nem um grama a mais.', 'Baixo, controlando a própria força']]],
        ['raio_carga', 'Preparando a Heat Vision', 'Baixo e ameaçador', ['Olha bem para mim...', 'Último aviso...', 'Sai da frente...', 'Eu não queria...']],
        ['raio_fogo', 'Soltando a Heat Vision', 'Gritando', ['QUEIMA!', 'PARA TRÁS!', 'ACABOU!', 'HAAAAAH!']],
        ['habilidade', 'Usando o Sopro Congelante', 'Debochado, antes de puxar o ar', ['Esfria a cabeça.', 'Respira fundo. Eu também vou.', 'Um pouco de ar frio.', 'Calma. Vai passar.']],
        ['palma', 'Batendo a Palma Sônica, transformado', 'Gritando, no tempo da palma', ['ESCUTA ISSO!', 'SILÊNCIO!', 'TAPA OS OUVIDOS!']],
        ['volta', 'Partindo para a Volta ao Mundo, transformado', 'Rápido e confiante', ['Já volto.', 'Uma volta no mundo. Não sai daí.', 'Conta até três.', 'Preciso de espaço.']],
        ['choque', 'Disputando força, raio contra raio', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hrrrrngh... mais!', 'Eu... não... recuo!', 'Tem gente... contando comigo!', 'Eu ainda... estou me segurando!']],
        ['transforma', 'Virando o Soberano', 'Grito de poder, solene', ['EU TENTEI DO JEITO CALMO!', 'AGORA EU PARO DE ME SEGURAR!', 'EU SOU O SOBERANO!', 'O MUNDO PRECISA DE MIM INTEIRO!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Argh!', 'Hnf!', 'Gh!', 'Tsc!', 'Essa eu senti.', 'Hm... forte.', 'Boa.']],
        ['dano_forte', 'Sendo arremessado', 'Dor de verdade', ['AAARGH!', 'Não!', 'Hrrrgh!', 'GUAAAH!', 'Que... força!', 'Agh... o prédio não!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido, fazendo força para aguentar, 1 a 2 segundos', ['Aaaaargh!', 'Hnnnngh!', 'Isso... arde!', 'Eu... aguento... mais!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo e se soltando com força', ['Brrr... HAH!', 'Meu próprio truque?', 'Já passei frio pior no espaço.']],
        ['vida_baixa', 'Com pouca vida', 'Cansado, respirando fundo', ['Então é assim que dói...', 'Ainda... estou de pé.', 'Enquanto alguém precisar... eu levanto.', 'Eu já caí de mais alto.']],
        ['derrota', 'Perdendo a luta', 'Fraco, perdendo a voz', ['Alguém... cuida deles... por mim...', 'Eu só precisava... de mais um pouco de sol...', 'Impossível... eu prometi... voltar...', 'A capa... pesou...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hm!', 'Hgh!', 'Nem senti.', 'Pode bater.', 'Estou aqui.']],
        ['esquiva', 'Desviando na hora certa', 'Rápido e tranquilo', ['Aqui.', 'Devagar.', 'Atrás de você.', 'Eu ouvi antes.', 'Não vou brigar com o vento.']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Ultimate', 'Sério, entre os dentes', ['Você não me deixou escolha.', 'Eu passei a vida inteira me segurando. Hoje não.', 'Perdão. É por eles que eu faço isso.']],
        ['angustia', 'No fim do Sem Escolha, de joelhos: o grito que racha o chão', 'Grito de angústia, longo, de 2 a 3 segundos. É tristeza, não raiva', ['NÃÃÃÃÃÃO!']],
        ['especial_acerto', 'No soco que abre a Fúria de Aço, transformado', 'Com raiva, na hora do soco', ['Vem comigo!', 'Longe daqui, onde ninguém se machuca!', 'Isto acaba agora!']],
        ['especial_grito', 'Na visão de calor em força total', 'Grito longo, de 2 a 3 segundos, com tudo', ['AAAAAAAAAH!', 'CHEEEEEEGA!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Tranquilo, provocando', ['Levanta. Eu espero.', 'Ainda dá para parar.', 'Quer uma mão?', 'Você não precisa provar nada para mim.', 'Fica no chão. Por favor.', 'Pensa bem antes de levantar.', 'A raiva cansa, não cansa?']],
        ['vitoria', 'Ganhando a luta', 'Calmo, já de costas', ['Dever cumprido.', 'Acabou. Vai descansar.', 'Ser forte é saber a hora de parar.', 'Ninguém precisava ter se machucado.', 'Chama um médico. Eu espero com ele.', 'Amanhã a gente conversa. Sem punhos.']] ],
    }).concat(rivais('dedos', {
      marcao: { entrada: ['Última chance, Marcão. Vai para casa.', 'Calmo, quase com pena', 'dedos_entrada', 'Tanto treino, Marcão. Para isso?'], provocacao: ['Cadê a risada agora, Marcão?', 'Tranquilo, sem maldade', undefined, 'Você tem valor. Só escolheu mal.'], vitoria: ['A capa continua aqui, Marcão. E a mão também, se quiser levantar.', 'Calmo, estendendo a mão', undefined, 'Você é forte. Imagina se fosse bom.'] },
      boris: { entrada: ['Eu sei que dói, Boris. Mas isso não traz ninguém de volta.', 'Baixo, com respeito', undefined, 'Essa raiva vai matar você antes de mim.'], provocacao: ['Larga esse ódio, Boris. Ele pesa mais que eu.', 'Calmo', undefined, 'Ninguém precisa ficar sozinho assim.'], vitoria: ['Você não perdeu para mim. Perdeu para o ódio.', 'Sereno, já de costas', undefined, 'Quando quiser conversar, eu escuto. De longe, até.'] },
      raff: { entrada: ['Calma, Raff. Olha para mim. Respira.', 'Calmo, de mãos abertas', undefined, 'Eu sei como é ter medo da própria força.'], provocacao: ['Respira, Raff. Já passou.', 'Calmo', undefined, 'Fica aí. Deixa a raiva ir embora.'], vitoria: ['Descansa, Raff. Ninguém vai te machucar.', 'Calmo, com carinho', undefined, 'A força não é culpa sua. O que faz com ela, é.'] },
      mario: { entrada: ['Eu respeito você, Mario. Por isso não vou pegar leve.', 'Firme, com respeito', undefined, 'Guarda a espada, Mario. Eu nasci do lado do sol.'], provocacao: ['Boa luta, Mario. Respira.', 'Com respeito', undefined, 'A sua chama ainda está aí. Eu consigo ver.'], vitoria: ['Se eu cair um dia, quero que você esteja lá.', 'Com respeito', undefined, 'Lutou bem, Mario. O mundo dorme melhor com você.'] },
      dedos: { entrada: ['Se você sou eu, já sabe que não precisa disso.', 'Sério, olhando de cima a baixo', undefined, 'Um de nós dois esqueceu por que usa a capa.'] } })) },

    { id: 'marcao', nome: 'Marcão do Mal', jeito: 'O lutador que treinou mais do que todo mundo e ficou ruim da cabeça por isso. Energia de mestre de kung fu, fogo de juventude, só que vilão: despreza quem nasceu com poder. Fala alto, ri dos outros e grita o nome dos golpes.', falas: monta('marcao', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Tá!', 'Hyah!', 'Lixo!', 'Hoá!', 'Uatá!', 'Engole!', 'De novo!', 'Postura!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Com raiva, no esforço do chute', ['DESAPARECE!', 'TOMA ESSA!', 'VAI PRA LUA!', 'ISSO É TREINO!', 'CHUTE NÚMERO MIL!', 'APRENDE!', 'HYAAAH!']],
        ['contra', 'Fazendo um contra-ataque', 'Rindo', ['Lento demais!', 'Que soco é esse?', 'Achou que ia pegar?', 'Eu treinei isso dormindo!', 'Guarda aberta, lixo!', 'Volta pro básico!']],
        ['vinganca', 'Explodindo para sair de um combo. Também quando o Portão da Morte abre no Ultimate', 'Gritando', ['TIRA A MÃO DE MIM!', 'EU MANDEI PARAR!', 'EU NÃO TREINEI PRA APANHAR!', 'SAI, SEU MIMADO DE BERÇO!']] ],
      'Poderes': [
        ['tiro', 'Soltando uma bola de energia rápida', CURTO, ['Pega!', 'Há!', 'Essa também!', 'Segura!', 'Mais uma!']],
        ['rajadas', 'Soltando rajadas ou a bola de energia gigante', 'Rápido e descontrolado, uns 2 segundos', ['Morre! Morre! Morre! Morre!', ['Engole essa bola!', 'Rindo e gritando'], ['Mil por dia! Mil por dia!', 'Contando, no ritmo dos golpes'], 'Não para! Não para! Não para!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Haaaaaaaah...', ['Hrrrraaaaah!', 'Começa entre os dentes e explode'], ['Sente essa pressão!', 'Orgulhoso, crescendo'], ['A juventude... tá FERVENDO!', 'Começa baixo, termina gritando'], ['Mais peso! Mais dor! Mais!', 'Como quem treina no limite']]],
        ['furacao', 'Furacão da Folha: arrancada com chute giratório', 'Gritando o nome do golpe', ['FURACÃO DA FOLHA!', 'RODA, OTÁRIO!', 'OLHA O CHUTE!', 'GIRA COM ELE!']],
        ['pavao', 'Pavão da Manhã, com o 6º Portão aberto', 'Gritando o nome do golpe', ['PAVÃO DA MANHÃ!', 'QUEIMA TUDO!', 'MIL PUNHOS!']],
        ['elefante', 'Elefante Noturno, com o 8º Portão aberto', 'Gritando, no limite', ['ELEFANTE NOTURNO!', 'NEM O AR ESCAPA!', 'PISA NELE!']],
        ['habilidade', 'Avançando para agarrar: Lótus Primária', 'Com raiva', ['Vem cá, seu verme!', 'LÓTUS PRIMÁRIA!', 'Não foge!', 'Vou te ensinar a cair!']],
        ['habilidade_acerto', 'Quando consegue agarrar ou acertar a arrancada', 'Satisfeito, rindo', ['Te peguei!', 'De cabeça!', 'Agora aguenta!', 'Isso é técnica!', 'Doeu, foi?']],
        ['choque', 'Disputando força com o rival', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hnnnngh... cai!', 'Você... não... aguenta!', 'Eu suei... por isso!', 'Suor... ganha... de talento!']],
        ['portao6', 'Abrindo o 6º Portão', 'Grito de poder', ['SEXTO PORTÃO... ABRE!', 'AGORA ESQUENTOU!', 'SENTE O CALOR DO MEU TREINO!']],
        ['portao8', 'Abrindo o 8º Portão, o da Morte', 'O grito mais forte de todos, rasgando a voz', ['OITAVO PORTÃO... ABRE!', 'NEM QUE EU MORRA!', 'MINHA ÚLTIMA PRIMAVERA... É SUA!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Maldito!', 'Hnf!', 'Gah!', 'Ai!', 'Seu...!', 'Só isso?', 'Boa, lixo!']],
        ['dano_forte', 'Sendo arremessado', 'Dor e raiva', ['AAAAH!', 'Desgraçado!', 'UAAAGH!', 'Minhas costas!', 'Isso... não tava no treino!', 'Você vai ver só!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido e com raiva, 1 a 2 segundos', ['Aaaaargh!', 'Tá queimando!', 'Gaaaah... covarde!', 'Luta... com a mão... covarde!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo de frio e de raiva', ['Brrr... QUE FRIO!', 'Me congelou, desgraçado?', 'Já treinei na neve, otário!']],
        ['vida_baixa', 'Com pouca vida', 'Ofegante, com ódio', ['Eu não perco... pra gente como você!', 'Isso... foi sorte!', 'Mais cem flexões... e eu te mato!', 'Dor? Dor é aquecimento!']],
        ['derrota', 'Perdendo a luta', 'Fraco, com raiva', ['Isso não... acabou...', 'Eu... escorreguei...', 'Eu treinei... tanto...', 'Amanhã... eu treino dobrado...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hnf!', 'Hm!', 'Cosquinha!', 'Fraco!', 'Bate direito!']],
        ['esquiva', 'Desviando na hora certa', 'Rápido, rindo', ['Errou!', 'Cadê? Cadê?', 'Tá cego?', 'Trabalho de pés!', 'Muito lento!']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Dragão do Oitavo Portão', 'Furioso', ['Você pediu por isso!', 'Hoje eu queimo até o fim!', 'A minha vida inteira... num chute só!']],
        ['especial_acerto', 'Juntando o dragão antes de partir', 'Baixo, tremendo de poder, e vai crescendo', ['Olha bem... é a última coisa que você vai ver!', 'Uma vida de treino... contra a sua sorte!']],
        ['especial_grito', 'Partindo dentro do dragão', 'Grito longo, de 2 a 3 segundos, com tudo', ['DRAGÃÃÃÃO!', 'QUEIMA, JUVENTUUUUDE!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Debochado', ['Já caiu? Que vergonha.', 'Levanta, inútil!', 'Quer travesseiro?', 'Paga cem flexões aí mesmo!', ['Há! Há! Há! Há!', 'Gargalhada de vilão'], 'Seu talento não te levanta, não?', 'Eu acordo às quatro pra isso?']],
        ['vitoria', 'Ganhando a luta', 'Orgulhoso, rindo no final', ['Aqui quem manda é o Marcão!', 'Volta quando aprender a lutar.', 'Nem suei a franja!', 'Suor ganha de talento. Anota aí!', 'Nasceu com poder e perdeu pra um chute!', 'Agora, mais quinhentos agachamentos!']] ],
    }).concat(rivais('marcao', {
      dedos: { entrada: ['Hoje eu arranco essa capa e faço de pano de chão.', 'Debochado, de braços cruzados', 'marcao_entrada', 'Você nasceu forte. Eu fiquei. Adivinha quem vai chorar?'], provocacao: ['Levanta, lata velha!', 'Debochado', undefined, 'Cem flexões, Homem de Lata! Vai!'], vitoria: ['Homem de aço? Virou sucata!', 'Gargalhando', undefined, 'Poder de berço! Nunca treinou um dia na vida!'] },
      boris: { entrada: ['Olha o geniozinho do clã! Vou quebrar esse nariz empinado!', 'Rindo da cara dele', undefined, 'Olho mágico? Eu tenho é perna!'], provocacao: ['Cadê o olhinho agora, Boris?', 'Debochado', undefined, 'Copia esse chute aí, gênio!'], vitoria: ['Mil horas de treino valem mais que dois olhos!', 'Orgulhoso, rindo no final', undefined, 'Gênio no chão! Que delícia!'] },
      raff: { entrada: ['Tamanho não é documento, Raff. Ajoelha!', 'Debochado', undefined, 'Músculo sem técnica é só carne!'], provocacao: ['Caiu, grandão? Fez até buraco!', 'Debochado', undefined, 'Berra menos e treina mais!'], vitoria: ['Quanto maior, mais bonito o tombo!', 'Debochado', undefined, 'Lenda? Eu chutei a lenda!'] },
      mario: { entrada: ['Belo topete, Mario. Vou apagar com um sopro!', 'Rindo', undefined, 'Dois animados no mesmo ringue? Um vai calar a boca!'], provocacao: ['Apagou, foguinho?', 'Debochado', undefined, 'Cadê o sorriso? Caiu com os dentes?'], vitoria: ['Fogo de palha! Eu avisei!', 'Gargalhando', undefined, 'A minha juventude queima mais que a sua!'] },
      marcao: { entrada: ['Marcão só tem um. Some daqui, imitação barata!', 'Ofendido, com raiva', undefined, 'Quantas flexões você faz? Eu faço uma a mais!'] } })) },

    { id: 'boris', nome: 'Boris', jeito: 'O último do clã. Frio, arrogante e movido a ódio: fala baixo, olha de cima e trata o rival como um obstáculo no caminho da vingança. Raio, fogo negro e olhos amaldiçoados. Quando grita, sai tudo o que ele guardou.', falas: monta('boris', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Hah!', 'Tsc!', 'Sha!', 'Hmph!', 'Ssá!', 'Sai.', 'Fraco.', 'Irritante.']],
        ['forte', 'Dando o golpe final de uma sequência', 'Seco, no esforço do corte', ['Cai!', 'HAAAH!', 'Sai do meu caminho!', 'Você não é nada!', 'Ajoelha!', 'Some!', 'Acabou!']],
        ['contra', 'Fazendo um contra-ataque', 'Seguro, seco', ['Eu já tinha visto.', 'Estes olhos leem você.', 'Tarde.', 'Previsível até demais.', 'Esse era o seu melhor?', 'Você se move como quem já perdeu.']],
        ['vinganca', 'Explodindo para sair de um combo', 'Gritando', ['SAI DE PERTO DE MIM!', 'NÃO ENCOSTA EM MIM!', 'VOCÊ NÃO SABE O QUE É ÓDIO!', 'EU NÃO MORRO AQUI!']] ],
      'Poderes': [
        ['tiro', 'Cuspindo uma bola de fogo pequena', 'Curto, soltando o ar', ['Fuh!', 'Queima.', 'Hah!', 'Cinzas.', 'Sai da frente.']],
        ['rajadas', 'Soltando a bola de fogo gigante', 'Rápido, provocando', ['BOLA DE FOGO!', 'Desvia dessa!', 'O fogo do meu clã!', 'Vira cinza!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Rrrraaaaah...', ['Haaaaaah!', 'Começa quase mudo e explode'], ['Mais ódio... mais...', 'Baixo, entre os dentes'], ['A escuridão me escuta.', 'Baixo, de olhos fechados'], ['Eu abri mão de tudo por este poder.', 'Frio, e a voz vai ficando pesada']]],
        ['chidori', 'Chidori: juntando o raio na mão antes de correr', 'Começa baixo e termina gritando', ['CHIDORI!', 'Ouve... os pássaros!', 'Direto no coração!', 'Este raio tem o seu nome!']],
        ['negras', 'Chamas Negras, transformado', 'Baixo e ameaçador, sentindo dor no olho', ['Chamas negras!', 'Queima... até virar nada.', 'Este fogo não se apaga.', 'Os meus olhos sangram. Você queima.']],
        ['puxao', 'Puxando o rival com a força do olho, transformado', 'Frio, mandando', ['Vem.', 'Você não vai a lugar nenhum.', 'Eu não mandei você ir embora.', 'De joelhos. Aqui.']],
        ['habilidade', 'Preparando o Passo do Trovão', 'Quase sussurrando', ['Um passo só.', 'Trovão...', 'Não pisca.', 'Tenta me seguir.']],
        ['habilidade_acerto', 'Quando o corte ou o Chidori pega, já do outro lado', 'Seco, sem olhar para trás', ['Lento.', 'Já passou.', 'Sentiu?', 'Você nem viu.', 'Patético.']],
        ['choque', 'Disputando força, raio contra raio', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hrrrngh... quebra!', 'O meu ódio... é maior!', 'Eu não vim... até aqui... para perder!', 'Some... da minha... frente!']],
        ['transforma', 'Virando o Olho da Tempestade', 'Grito de poder', ['ESSES OLHOS... JÁ VIRAM O SEU FIM!', 'ESTE É O PODER DO MEU CLÃ!', 'AGORA VOCÊ VAI VER O QUE EU VI!', 'EU CARREGO TODA A ESCURIDÃO!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Kh!', 'Tch!', 'Hgh!', 'Nngh!', 'Tsc...', 'Maldito...', 'Insolente.']],
        ['dano_forte', 'Sendo arremessado', 'Dor e raiva', ['AAARGH!', 'GAAAH!', 'Kuh... aah!', 'Desgraçado!', 'Você vai se arrepender!', 'Não... agora não!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido, segurando o grito, 1 a 2 segundos', ['Aaaaargh!', 'Hnnnngh!', 'Kh... que força!', 'Isso... não chega perto... da minha dor!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo, e se solta com força', ['Hhh... HAH!', 'Gelo não segura raio.', 'Eu já nasci no frio.']],
        ['vida_baixa', 'Com pouca vida', 'Ofegante, teimoso', ['Eu não posso morrer. Ainda não.', 'Eu já perdi muito mais do que sangue.', 'Este corpo... ainda tem ódio.', 'Eu enxergo pouco... e ainda vejo o seu fim.']],
        ['derrota', 'Perdendo a luta', 'Fraco, perdendo a voz', ['Eu ainda... não me vinguei...', 'Irmão...', 'Está... tudo escuro...', 'Então... era só isso...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hm!', 'Kh!', 'Fraco.', 'Só isso?', 'Inútil.']],
        ['esquiva', 'Desviando na hora certa', 'Rápido e seco', ['Vazio.', 'Atrás.', 'Lento demais.', 'Era uma ilusão.', 'Olha de novo.']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando a Tempestade Final', 'Baixo e ameaçador', ['Escuta... o céu está vindo.', 'Olha nos meus olhos. Você já perdeu.', 'Eu vou cortar o último laço.']],
        ['especial_acerto', 'Cortando o rival no ar', 'Frio, com raiva contida', ['Desaparece com o seu mundo.', 'Isto é o que sobra quando tiram tudo de você.']],
        ['especial_grito', 'O dragão de raios mergulhando para cima do rival', 'Grito longo, de 2 a 3 segundos, com tudo', ['TEMPESTADE FINAAAAL!', 'SOOOOOOME!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Frio, olhando de cima', ['Levanta. Eu ainda nem usei os olhos.', 'Você é fraco porque lhe falta ódio.', 'É por isso que você está no chão.', 'Que perda de tempo.', 'Eu treinei para matar alguém. Não era você.', 'Fica aí. O chão é o seu lugar.', 'Não me faz esperar.']],
        ['vitoria', 'Ganhando a luta', 'Calmo, já indo embora', ['Você nunca foi o meu alvo.', 'Mais um no meu caminho.', 'Eu não luto por vitória. Luto por vingança.', 'Volta quando tiver motivo para me odiar.', 'Silêncio, enfim.', 'Esquece o meu nome. Vai viver mais.']] ],
    }).concat(rivais('boris', {
      dedos: { entrada: ['Um herói. Nenhum apareceu quando eu precisei.', 'Baixo, com rancor', undefined, 'Você salva todo mundo. Quem vai salvar você?'], provocacao: ['É esse o herói deles?', 'Frio, olhando de cima', undefined, 'Você teve um mundo inteiro. Eu não tive ninguém.'], vitoria: ['Heróis chegam tarde. Sempre.', 'Calmo, com amargura', undefined, 'Até o aço cede quando o ódio é maior.'] },
      marcao: { entrada: ['Cala a boca, Marcão. A sua voz me irrita.', 'Seco', undefined, 'Pode treinar mil anos. Estes olhos veem tudo.'], provocacao: ['Tanto suor. Para nada.', 'Quase sussurrando', undefined, 'Ri agora.'], vitoria: ['Esforço não apaga a diferença entre nós.', 'Calmo, já indo embora', undefined, 'Finalmente, calado.'] },
      raff: { entrada: ['Não me olha assim. Eu já vi monstros piores no espelho.', 'Baixo, sem emoção. Vale também contra o Darkatos e contra outro Boris', 'boris_entrada', 'Sai do meu caminho. Eu não aviso duas vezes.'], provocacao: ['Tanta raiva, e nenhum motivo.', 'Frio', undefined, 'Um animal. Só isso.'], vitoria: ['Ódio sem alvo é só barulho.', 'Frio', undefined, 'Você grita a sua dor. Eu uso a minha.'] },
      mario: { entrada: ['Esse sorriso, Mario. Eu vou apagar.', 'Baixo, sem emoção', undefined, 'O seu fogo ilumina. O meu consome.'], provocacao: ['Continua sorrindo. Quero ver.', 'Frio', undefined, 'A sua luz não chega até aqui.'], vitoria: ['Fogo nenhum clareia o lugar de onde eu vim.', 'Seco', undefined, 'Você me lembra alguém. Por isso está vivo.'] } })) },

    { id: 'raff', nome: 'Raff', jeito: 'O guerreiro lendário que não controla o próprio poder. Quase não fala: urra. As frases são curtas, quebradas, como um bicho ferido. Quando ele fala baixo é porque ainda está tentando se segurar.', falas: monta('raff', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['RÁ!', 'GRÁ!', 'UÁH!', 'RRAH!', 'MORRE!', 'TOMA!', 'HRAAA!', 'QUEBRA!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Grito', ['GRAAAAH!', 'SAI DA FRENTE!', 'VOOOA!', 'ESMAGA!', 'QUEBRA TUDO!', 'EU TE PARTO!', 'MAIS FORTE!']],
        ['contra', 'Fazendo um contra-ataque', 'Grito', ['MINHA VEZ!', 'NEM DOEU!', 'BATE MAIS FORTE!', 'ISSO FOI UM SOCO?!', 'ME DÁ ESSE BRAÇO!', 'GRRR... NÃO!']],
        ['vinganca', 'Explodindo para sair de um combo', 'Berro longo', ['CHEGAAAA!', 'ME SOLTAAAA!', 'SAI DE CIMAAAA!', 'NINGUÉM ME SEGURAAAA!']] ],
      'Poderes': [
        ['tiro', 'Soltando uma bola de energia rápida', CURTO, ['PEGA!', 'RÁ!', 'MAIS!', 'SOME!', 'EXPLODE!']],
        ['rajadas', 'Arremessando a esfera gigante', 'Grito', ['ENGOLE ISSO!', 'SEGURA ESSA!', 'LEVA TUDO!', 'NÃO TEM PRA ONDE FUGIR!']],
        ['ki', 'Carregando energia', 'Força crescendo, uns 2 segundos', ['TÁ... SUBINDOOO!', 'GRRRRAAAAAAH!', ['Mais... MAIS... MAAAIS!', 'Cada um mais alto que o outro'], ['Não... consigo... PARAAAR!', 'Tentando se segurar, até perder o controle'], ['A lenda... ACORDOOOU!', 'Começa baixo e explode']]],
        ['raio_carga', 'Preparando o Canhão Aniquilador', 'Baixo, ameaçador e curto: a próxima fala emenda nela', ['Nem corre...', 'Fica parado...', 'Não chora...', 'Olha pra cá...']],
        ['raio_fogo', 'Soltando o Canhão Aniquilador', 'Berro longo', ['SOOOOME!', 'VIRA PÓÓÓÓ!', 'APAGAAAA!', 'NÃO SOBRA NADAAA!']],
        ['habilidade', 'Avançando para agarrar: Arrastão', 'Grito', ['VEM CÁ!', 'NÃO CORRE!', 'TE PEGO!', 'A SUA CARA É MINHA!']],
        ['habilidade_acerto', 'Arrastando a cara do rival no chão', 'Grito', ['COME TERRA!', 'LIMPA O CHÃO!', 'GOSTOU?!', 'ABRE CAMINHO COM A CARA!', 'MAIS UMA VOLTA!']],
        ['choque', 'Disputando força, raio contra raio', 'Berro de esforço, uns 2 segundos', ['GRRRRRAAAAH!', 'EU... SOU... MAIS FORTE!', 'QUEBRA... LOGO!', 'NÃO TEM... LIMITEEE!']],
        ['furia', 'Com pouca vida, quando entra em Fúria', 'O berro mais descontrolado de todos, uns 2 segundos', ['AAAAAAAAARGH!', 'AGORA... EU... EXPLODO!', 'CORRE... CORRE DE MIIIIM!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', 'Gemido curto, de raiva', ['Grr!', 'Ngh!', 'Argh!', 'Rrh!', 'Hã?!', 'Gah!', 'MAIS!', 'DE NOVO!']],
        ['dano_forte', 'Sendo arremessado', 'Urro de dor', ['GRAAAAH!', 'UAAARGH!', 'MALDITOOO!', 'VOCÊ VAI PAGAR!', 'ISSO DOEU!', 'EU TE MATOOO!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Urro, aguentando no peito, 1 a 2 segundos', ['GRAAAAAH!', 'ISSO... NÃO... É NADA!', 'RRRRRGH!', 'QUEIMA MAIS... EU GOSTO!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Explode para fora do gelo', ['RRRR... RAAAH!', 'GELO?! PRA MIM?!', 'NADA ME PRENDE!']],
        ['vida_baixa', 'Com pouca vida', 'Grito ofegante', ['AGORA EU FIQUEI COM RAIVA!', 'EU... NÃO... CAIO!', 'QUANTO MAIS DÓI, MAIS EU CRESÇO!', 'SAI DAQUI... ANTES QUE EU...!']],
        ['derrota', 'Perdendo a luta', 'Fraco, sem ar', ['Eu volto... e te... ESMAGO...', 'A raiva... acabou...', 'Tá... quieto... enfim...', 'Pai... eu parei...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hrm!', 'Grr!', 'FRACO!', 'BATE!', 'NADA!']],
        ['esquiva', 'Desviando na hora certa', 'Grito curto', ['AQUI!', 'ERROU!', 'ATRÁS!', 'GRANDE E RÁPIDO!', 'OLHA PRA TRÁS!']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Meteoro Colossal', 'Grito', ['NÃO VAI SOBRAR NADA!', 'EU VOU ACABAR COM TUDO!', 'ESTE PLANETA É PEQUENO DEMAIS!']],
        ['especial_acerto', 'Agarrando o rival na abertura', 'Grito de esforço, até 3 segundos', ['PEGUEI VOCÊ! PRO CHÃO!', 'AGORA VOCÊ É MEU!']],
        ['especial_grito', 'Arremessando o meteoro', 'Berro longo, até 2 segundos', ['DESAPAREEEECE!', 'ACABOOOOOU!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Grito, com deboche', ['LEVANTA! EU NÃO TERMINEI!', 'JÁ QUEBROU?!', 'DE PÉ! DE PÉ!', ['HAHAHAHA!', 'Gargalhada descontrolada'], ['Não levanta. Eu não vou conseguir parar.', 'Baixo, quase um pedido. É a fala mais assustadora dele'], 'BRINQUEDO QUEBRADO!', 'CADÊ O RESTO?!']],
        ['vitoria', 'Ganhando a luta', 'Gargalhando', ['MAIS UM! TRAZ MAIS UM!', ['FRACO! TODOS FRACOS!', 'Grito, com desprezo'], ['QUEM É O PRÓXIMO?!', 'Grito, chamando todo mundo'], ['Eu avisei... pra correr.', 'Baixo, sem fôlego'], ['EU SOU A LENDA!', 'Berro longo, para o céu'], ['Fui eu... que fiz isso?', 'Baixo, voltando a si, olhando as mãos']]] ],
    }).concat(rivais('raff', {
      dedos: { entrada: ['Esse sorriso calmo... EU VOU ARRANCAR!', 'Começa baixo, termina gritando', undefined, 'NÃO ME MANDA... TER CALMAAA!'], provocacao: ['CADÊ O HERÓI?!', 'Grito, deboche', undefined, 'ME ACALMA AGORA!'], vitoria: ['HOMEM DE AÇO? EU AMASSEI!', 'Grito', undefined, 'ELE FALOU PRA EU RESPIRAR! RESPIREI!'] },
      marcao: { entrada: ['CALA A BOCA, MARCÃO!', 'Grito', undefined, 'PEQUENO! BARULHENTO! MORTO!'], provocacao: ['RI AGORA, MARCÃO! RI!', 'Grito', undefined, 'CADÊ O TREINO?!'], vitoria: ['ACABOU A RISADA, MARCÃO!', 'Grito', undefined, 'EU NUNCA TREINEI! NUNCA!'] },
      boris: { entrada: ['Esse olho... PARA DE ME OLHAR!', 'Começa baixo, termina gritando', undefined, 'ILUSÃO NÃO SEGURA SOCO!'], provocacao: ['OLHA PRA MIM AGORA!', 'Grito, deboche', undefined, 'CADÊ O SEU ÓDIO?! O MEU TÁ AQUI!'], vitoria: ['O MEU ÓDIO É MAIOR! MAIOR!', 'Grito', undefined, 'FECHA ESSES OLHOS! DORME!'] },
      mario: { entrada: ['Foguinho? EU APAGO NO SOCO!', 'Começa com desprezo, termina gritando', undefined, 'PARA... DE SORRIIIR!'], provocacao: ['CADÊ O FOGO?!', 'Grito, deboche', undefined, 'SORRI AGORA! SORRI!'], vitoria: ['VIROU CINZA!', 'Grito', undefined, 'ELE SORRIU ATÉ O FIM! POR QUÊ?!'] },
      raff: { entrada: ['SÓ VAI SOBRAR UM!', 'Grito', undefined, 'OUTRO MONSTRO? MEU!'], provocacao: ['LEVANTA, CÓPIA!', 'Grito', undefined, 'EU BATO MAIS FORTE QUE EU!'], vitoria: ['SÓ EXISTE UM RAFF!', 'Grito', undefined, 'MATEI O MONSTRO! AINDA TEM UM!'] },
      darkatos: { entrada: ['Sombra? EU TE RASGO NO MEIO!', 'Desprezo, depois grito', 'raff_entrada', 'VOCÊ É MAIS FORTE?! PROVA!'] } })) },

    { id: 'mario', nome: 'Mario Boros', jeito: 'O espadachim das chamas: alegre, honrado e barulhento, com um fogo que não apaga. Fala alto e claro, elogia o rival de coração e sorri até sangrando. Para ele, lutar é um dever e uma alegria.', falas: monta('mario', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Hah!', 'Sei!', 'Hoh!', 'Tá!', 'Arde!', 'Hyah!', 'Bela guarda!', 'Avante!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Com força e brilho na voz', ['ACENDE!', 'HAAAAH!', 'PRA CIMA!', 'QUEIMA, CORAÇÃO!', 'COM TODA A ALMA!', 'SEM HESITAR!', 'RECEBA A CHAMA!']],
        ['contra', 'Fazendo um contra-ataque', 'Animado, firme', ['Bela tentativa!', 'Eu senti o seu calor!', 'Agora sou eu!', 'Magnífico! Mas não basta!', 'Quase, guerreiro!', 'A sua lâmina hesitou!']],
        ['vinganca', 'Explodindo para sair de um combo', 'Gritando', ['A CHAMA NÃO APAGA!', 'ABRAM CAMINHO!', 'ENQUANTO EU ESTIVER AQUI, NINGUÉM CAI!', 'EU NÃO DOU UM PASSO ATRÁS!']] ],
      'Poderes': [
        ['tiro', 'Soltando uma chama rápida com a espada', CURTO, ['Fogo!', 'Hah!', 'Outra!', 'Faísca!', 'Acenda!']],
        ['rajadas', 'Soltando a fênix de fogo', 'Gritando, orgulhoso', ['VOA, FÊNIX!', 'ABRE AS ASAS!', 'ILUMINA O CÉU!', 'CANTA, FÊNIX!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Haaaaaaaah!', ['Respira... e acende!', 'Começa calmo e cresce'], 'MAIS ALTO, MINHA CHAMA!', ['Ombros firmes. Peito aberto. Fogo!', 'Como um mestre ensinando, e cresce no fim'], ['Mãe... olha como ela brilha!', 'Emocionado, com um sorriso']]],
        ['raio_carga', 'Preparando o Dragão Carmesim', 'Baixo e concentrado, curto', ['Dragão...', 'Desperta...', 'Ouça o rugido...', 'Minha chama...']],
        ['raio_fogo', 'Soltando o Dragão Carmesim', 'Gritando e esticando a palavra', ['CARMESIIIM!', 'DEVORAAA!', 'RUGE, DRAGÃÃÃO!', 'QUEIMA O CÉEEEU!']],
        ['habilidade', 'Preparando o Passo da Brasa', 'Firme, com a mão na espada', ['Passo da Brasa!', 'Num piscar de olhos!', 'Lá vou eu!', 'Um passo, um corte!']],
        ['habilidade_acerto', 'Quando o corte pega, já do outro lado', 'Satisfeito', ['Magnífico!', 'Que calor!', 'Um corte limpo!', 'Esplêndido!', 'Sentiu a brasa?']],
        ['choque', 'Disputando força, raio contra raio', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hrrrngh... não... cedo!', 'Isso! Mais forte!', 'Que força... maravilhosa!', 'Meu coração... não... apaga!']],
        ['furia', 'Com pouca vida, quando entra em Coração em Chamas', 'Grito de coragem, uns 2 segundos', ['CORAÇÃO EM CHAMAS!', 'EU AINDA NÃO TERMINEI!', 'VOU CUMPRIR O MEU DEVER!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Hnf!', 'Gh!', 'Ora!', 'Argh!', 'Hah... boa!', 'Belo golpe!', 'Excelente!']],
        ['dano_forte', 'Sendo arremessado', 'Dor de verdade', ['AAAARGH!', 'GUAAAH!', 'Hrrraah!', 'Que golpe!', 'Essa... foi linda!', 'Ainda... respiro!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido, aguentando com orgulho, 1 a 2 segundos', ['Aaaaargh!', 'Eu... aguento!', 'Hnnnngh!', 'Que calor... esplêndido!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo, e depois animado', ['Brrr... ACENDE!', 'Gelo contra fogo? Boa!', 'Meu sangue já derreteu isso!']],
        ['vida_baixa', 'Com pouca vida', 'Ofegante, mas sorrindo', ['Enquanto eu respirar... eu queimo!', 'Ainda há brasa em mim!', 'Um olho me basta para ver a vitória!', 'É na hora escura que o fogo serve!']],
        ['derrota', 'Perdendo a luta', 'Fraco, em paz', ['Foi... uma bela luta...', 'Cuida... da chama...', 'Mãe... eu cumpri... o meu dever?', 'O sol... está nascendo... que lindo...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hm!', 'Hoh!', 'Firme!', 'Inabalável!', 'Mais uma!']],
        ['esquiva', 'Desviando na hora certa', 'Rápido e animado', ['Por aqui!', 'Quase!', 'Só a fumaça!', 'Mais rápido, amigo!', 'Bela lâmina!']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Purgatório Carmesim', 'Solene, com a espada erguida', ['Que a minha alma queime inteira!', 'Este é o meu fogo mais alto!', 'Olhe bem! É assim que se vive!']],
        ['especial_acerto', 'No corte final do Purgatório', 'Gritando, com tudo, até 3 segundos', ['PURGATÓRIO CARMESIIIM!', 'ARDEEEE, MINHA ALMAAAA!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Animado, sem maldade', ['Levante-se! Mostre a sua chama!', 'Já cansou? Eu mal aqueci!', 'De pé, guerreiro!', ['Hahaha! Que luta!', 'Risada aberta, sincera'], 'Cabeça erguida! O fogo também cai e sobe!', 'Respire! Eu espero por você!', 'Ainda vejo brasa nos seus olhos!']],
        ['vitoria', 'Ganhando a luta', 'Nobre e sorridente', ['Que luta magnífica! Obrigado!', 'A chama segue adiante!', 'Não tenha vergonha de cair. Tenha orgulho de ter lutado!', 'Você é forte! Volte mais forte!', 'Agora, um banquete! Eu pago!', 'Que o seu coração nunca esfrie!']] ],
    }).concat(rivais('mario', {
      dedos: { entrada: ['Que honra lutar com o senhor! Não segure nada!', 'Animado, com respeito', undefined, 'O homem que carrega o sol! Vamos arder juntos!'], provocacao: ['Até o aço descansa! Levante-se!', 'Animado', undefined, 'O mundo ainda espera pelo senhor!'], vitoria: ['Um herói de verdade! Aprendi muito!', 'Nobre', undefined, 'Eu cuido deles enquanto o senhor descansa!'] },
      marcao: { entrada: ['Você treina com paixão, Marcão! Pena que odeia com ela!', 'Alto e claro', undefined, 'Esse fogo de juventude! Eu adoro! Vamos!'], provocacao: ['Vamos, Marcão! Mais uma repetição!', 'Animado, sem maldade', undefined, 'Tanto esforço merece coisa melhor!'], vitoria: ['Largue o rancor, Marcão, e ninguém segura você!', 'Firme e gentil', undefined, 'Que chutes magníficos! Treine comigo amanhã!'] },
      boris: { entrada: ['Vejo dor nesses olhos, Boris. Deixe o meu fogo aquecê-los!', 'Firme e gentil', undefined, 'Bela presença! Fria como o inverno! Gostei!'], provocacao: ['Ainda há luz em você! Eu vejo!', 'Animado, sincero', undefined, 'Levante-se! O seu clã merece mais que ódio!'], vitoria: ['Ninguém deveria carregar tanta escuridão sozinho!', 'Nobre', undefined, 'Volte quando quiser. Haverá fogo e comida!'] },
      raff: { entrada: ['Que força! Venha, Raff! Eu aguento!', 'Empolgado', undefined, 'Grite o quanto quiser! Eu fico!'], provocacao: ['Isso! Ponha tudo para fora!', 'Animado', undefined, 'Respire comigo, Raff! De novo!'], vitoria: ['Você não é um monstro! É um incêndio sem lareira!', 'Nobre e gentil', undefined, 'Que rugido esplêndido! Descanse!'] },
      mario: { entrada: ['Dois fogos, um só céu! Vamos ver qual sobe mais!', 'Rindo, empolgado', undefined, 'Que belo sorriso o seu! Em guarda!'] },
      darkatos: { entrada: ['Quanto mais escuro, mais alto eu queimo!', 'Firme e solene', 'mario_entrada', 'Nenhuma sombra passa por mim esta noite!'] } })) },

    { id: 'narrador', nome: 'Narrador', jeito: 'Voz cavernosa, lenta e sem pena, como se já soubesse quem vai morrer.', falas: Object.entries({
      'Anúncios da luta': [['prontos', 'Antes da luta', 'Prontos?', 'Quase um sussurro, sinistro'], ['lutem', 'A luta começa', 'Lutem!', 'Gritando'], ['round_um', 'Começa o 1º round', 'Round um!'], ['round_dois', 'Começa o 2º round', 'Round dois!'], ['round_tres', 'Começa o 3º round', 'Round três!'], ['round_quatro', 'Começa o 4º round', 'Round quatro!'], ['round_final', 'Começa o round que decide a luta', 'Round final!', 'O mais dramático dos rounds'], ['tempo', 'O tempo do round acabou', 'Tempo esgotado!'], ['empate', 'As duas vidas terminaram iguais', 'Empate!'], ['ko', 'Alguém é nocauteado', 'Nocaute!', 'Como uma sentença de morte'], ['perfeito', 'Alguém ganha sem perder vida', 'Vitória impecável!', 'Devagar, com prazer']],
      'Nomes na escolha': [['dedos', 'Alguém escolhe o Dedos', 'Dedos!'], ['marcao', 'Alguém escolhe o Marcão', 'Marcão do Mal!'], ['boris', 'Alguém escolhe o Boris', 'Boris!'], ['raff', 'Alguém escolhe o Raff', 'Raff!'], ['mario', 'Alguém escolhe o Mario', 'Mario Boros!']],
      'Quem venceu': [['vence_dedos', 'O Dedos ganha', 'Dedos vence!'], ['vence_marcao', 'O Marcão ganha', 'Marcão do Mal vence!'], ['vence_boris', 'O Boris ganha', 'Boris vence!'], ['vence_raff', 'O Raff ganha', 'Raff vence!'], ['vence_mario', 'O Mario ganha', 'Mario Boros vence!']],
      'Ultimates': [['ultimate', 'O Ultimate acaba com a luta', 'Ultimate!', 'Gritando, o mais alto de todos'], ['ult_sem_escolha', 'Ultimate do Dedos', 'Sem Escolha!'], ['ult_dedos', 'Ultimate do Dedos transformado', 'Fim do Mundo!'], ['ult_marcao', 'Ultimate do Marcão', 'Dragão do Oitavo Portão!'], ['ult_olhar_negro', 'Ultimate do Boris', 'Olhar Negro!'], ['ult_tengai', 'Ultimate do Boris transformado', 'Tengai Shinsei!'], ['ult_raff', 'Ultimate do Raff', 'Galáxia Apagada!'], ['ult_mario', 'Ultimate do Mario', 'Purgatório Carmesim!']],
    }).flatMap(([grupo, L]) => L.map(([evento, quando, texto, como]) => ({ grupo, evento, arquivo: 'narrador_' + evento, quando, texto, como: como || 'Grave e sinistro, arrastando a palavra' }))) },
  ];
})();
// gravações de 23 e 24/12 cujo texto não mudou: continuam valendo
const VALEM = new Set('dedos_ataque_1 dedos_ataque_3 dedos_forte_1 dedos_forte_2 dedos_contra dedos_vinganca dedos_ki dedos_raio_fogo dedos_habilidade dedos_dano_1 dedos_dano_2 dedos_dano_3 dedos_dano_forte_1 dedos_dano_forte_2 dedos_vida_baixa dedos_especial_acerto dedos_especial_grito dedos_provocacao_1 dedos_vitoria_2 dedos_provocacao_marcao marcao_ataque_1 marcao_ataque_2 marcao_ataque_3 marcao_forte_1 marcao_forte_2 marcao_contra marcao_vinganca marcao_rajadas marcao_ki marcao_habilidade marcao_habilidade_acerto marcao_dano_1 marcao_dano_2 marcao_dano_3 marcao_dano_forte_1 marcao_dano_forte_2 marcao_vida_baixa marcao_derrota marcao_especial_inicio marcao_provocacao_1 marcao_provocacao_2 marcao_vitoria_1 marcao_vitoria_2 marcao_entrada marcao_provocacao_dedos marcao_vitoria_dedos marcao_entrada_marcao boris_ataque_1 boris_ataque_2 boris_ataque_3 boris_forte_2 boris_contra boris_ki boris_habilidade boris_habilidade_acerto boris_dano_1 boris_dano_2 boris_dano_3 boris_dano_forte_1 boris_especial_inicio boris_especial_grito'.split(' '));
