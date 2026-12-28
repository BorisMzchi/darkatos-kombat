// Roteiro da dublagem do jogo em Unreal (darkatos-kombat-unreal). Escrito à mão: ferramentas/dublagem.mjs é do jogo antigo, não use aqui.
// Cada texto vira um arquivo <lutador>_<evento>[_N].wav, e o jogo sorteia entre os que existirem (até 9 por evento).
// VARIAS: eventos em que a primeira gravação já se chama _1. Nos outros a primeira não tem número, e as seguintes são _1, _2...
const ROTEIRO = (() => {
  const VARIAS = new Set('ataque forte dano dano_forte provocacao vitoria tiro defesa esquiva dano_raio gelo choque transforma furia palma volta furacao pavao elefante portao6 portao8 chidori negras puxao'.split(' '));
  const CURTO = 'Curto, menos de 1 segundo', NOMES = { dedos: 'o Dedos', marcao: 'o Marcão', boris: 'o Boris', raff: 'o Raff', mario: 'o Mario' };
  // pose: qual foto mostrar quando o evento não tem a sua
  const POSE = { tiro: 'raio_fogo', defesa: 'contra', esquiva: 'contra', dano_raio: 'dano_forte', gelo: 'dano', choque: 'raio_fogo', transforma: 'ki', palma: 'forte', volta: 'forte', chidori: 'raio_carga', negras: 'raio_carga', puxao: 'habilidade', angustia: 'especial_grito' };
  const COM_FOTO = new Set(['dedos', 'boris']), PARADO = new Set('entrada provocacao vitoria defesa esquiva contra derrota vida_baixa'.split(' '));
  const pose = (id, ev) => COM_FOTO.has(id) ? POSE[ev] || ev : PARADO.has(ev) ? 'parado' : 'poder';
  const monta = (id, grupos) => Object.entries(grupos).flatMap(([grupo, L]) => L.flatMap(([evento, quando, como, textos]) => textos.map((t, i) => {
    const n = VARIAS.has(evento) ? i + 1 : i, [texto, jeito] = [].concat(t);
    return { grupo, evento, pose: pose(id, evento), arquivo: `${id}_${evento}${n ? '_' + n : ''}`, quando, texto, como: jeito || como };
  })));
  const rivais = (id, L) => Object.entries(L).flatMap(([rival, evs]) => Object.entries(evs).map(([ev, [texto, como, arq]]) => ({
    grupo: 'Falas para cada rival', evento: ev, pose: pose(id, ev), arquivo: arq || `${id}_${ev}_${rival}`, texto, como,
    quando: (rival === 'darkatos' ? { entrada: 'Antes de lutar contra o Darkatos, o chefão' } : rival === id ? { entrada: 'Antes de lutar contra outro igual a ele', provocacao: 'Com o outro igual a ele caído', vitoria: 'Ganhando de outro igual a ele' } : { entrada: 'Antes de lutar contra ' + NOMES[rival], provocacao: 'Com ' + NOMES[rival] + ' caído', vitoria: 'Ganhando d' + NOMES[rival] })[ev] })));

  return [
    { id: 'dedos', nome: 'Dedos', jeito: 'Voz firme e calma, de quem sabe que é o mais forte. Herói sério, mas com ironia.', falas: monta('dedos', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Hah!', 'Toma!', 'Hrá!', 'Hup!', 'Ha-tá!', 'Mais um!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Com força, no esforço do soco', ['Sai da minha frente!', 'HRAAAH!', 'Voa!', 'Fica no chão!']],
        ['contra', 'Fazendo um contra-ataque', 'Seco e seguro', ['Previsível.', 'Eu vi chegando.', 'Minha vez.']],
        ['vinganca', 'Explodindo para sair de um combo', 'Gritando, no limite da paciência', ['CHEGA!', 'ACABOU A PACIÊNCIA!']] ],
      'Poderes': [
        ['tiro', 'Soltando a visão de calor rapidinha', 'Curto, com o olhar travado', ['Tsá!', 'Olha aqui!', 'Queima!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Hrrrrraaaaah...', ['Haaaaaaaaah!', 'Começa baixo e explode no fim'], ['Respira... concentra...', 'Baixo, de olhos fechados']]],
        ['raio_carga', 'Preparando a Heat Vision', 'Baixo e ameaçador', ['Olha bem pra mim...', 'Não pisca...']],
        ['raio_fogo', 'Soltando a Heat Vision', 'Gritando', ['QUEIMA!', 'DERRETE!']],
        ['habilidade', 'Usando o Sopro Congelante', 'Debochado, antes de puxar o ar', ['Esfria a cabeça!', 'Tá com calor?', 'Leva um casaco!']],
        ['palma', 'Batendo a Palma Sônica, transformado', 'Gritando, no tempo da palma', ['ESCUTA ISSO!', 'SAI!']],
        ['volta', 'Partindo para a Volta ao Mundo, transformado', 'Rápido e confiante', ['Já volto.', 'Conta até três.']],
        ['choque', 'Disputando força, raio contra raio', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hrrrrngh... mais!', 'Eu... não... recuo!']],
        ['transforma', 'Virando o Soberano', 'Grito de poder, solene', ['AGORA É SEM FREIO!', 'EU SOU O SOBERANO!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Argh!', 'Hnf!', 'Gh!', 'Oof!', 'Tsc!']],
        ['dano_forte', 'Sendo arremessado', 'Dor de verdade', ['AAARGH!', 'Não!', 'GUAAAH!', 'Hrrrgh!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido, fazendo força para aguentar, 1 a 2 segundos', ['Aaaaargh!', 'Hnnnngh!', 'Isso arde!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo e se soltando com força', ['Brrr... HAH!', 'Meu próprio truque?']],
        ['vida_baixa', 'Com pouca vida', 'Cansado, respirando fundo', ['Então é assim que dói...', 'Ainda... estou de pé.']],
        ['derrota', 'Perdendo a luta', 'Fraco, perdendo a voz', ['Impossível... eu era... de aço...', 'A capa... pesou...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hm!', 'Hgh!', 'Nem senti.']],
        ['esquiva', 'Desviando na hora certa', 'Rápido e tranquilo', ['Aqui.', 'Errou.', 'Atrás de você.']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Ultimate', 'Sério, entre os dentes', ['Agora eu cansei de brincadeira.', 'Você não me deixou escolha.']],
        ['angustia', 'No fim do Sem Escolha, de joelhos: o grito que racha o chão', 'Grito de angústia, longo, de 2 a 3 segundos. É tristeza, não raiva', ['NÃÃÃÃÃÃO!']],
        ['especial_acerto', 'No soco que abre a Fúria de Aço, transformado', 'Com raiva, na hora do soco', ['Vem comigo!', 'Segura essa!']],
        ['especial_grito', 'Na visão de calor em força total', 'Grito longo, de 2 a 3 segundos, com tudo', ['AAAAAAAAAH!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Tranquilo, provocando', ['Levanta. Eu espero.', 'Só isso?', 'Quer uma mão?', 'Pode ficar aí, se quiser.']],
        ['vitoria', 'Ganhando a luta', 'Calmo, já de costas', ['Nem precisei usar as duas mãos.', 'Acabou. Vai descansar.', 'Dever cumprido.']] ],
    }).concat(rivais('dedos', {
      marcao: { entrada: ['Última chance, Marcão. Vai pra casa.', 'Calmo, quase com pena', 'dedos_entrada'], provocacao: ['Cadê a risada agora, Marcão?', 'Tranquilo, provocando'], vitoria: ['A capa continua aqui, Marcão. E você, no chão.', 'Calmo, com um sorriso no canto da boca'] },
      boris: { entrada: ['Cuidado, Boris. Essa espada vai ficar cega.', 'Tranquilo e irônico'], provocacao: ['Quer que eu pegue a espada pra você?', 'Educado demais, provocando'], vitoria: ['Guarda a espada, Boris. Ela perdeu o fio em mim.', 'Calmo, sem se gabar'] },
      raff: { entrada: ['Calma, Raff. Ninguém precisa se machucar hoje.', 'Calmo'], provocacao: ['Respira, Raff. Já passou.', 'Calmo'], vitoria: ['Descansa, Raff. A raiva passa.', 'Calmo'] },
      mario: { entrada: ['Guarda essa espada, Mario. Eu não queimo.', 'Firme, com respeito'], provocacao: ['A chama tá baixinha, Mario.', 'Irônico, sem maldade'], vitoria: ['Lutou bem, Mario. Mas aço não vira cinza.', 'Com respeito'] },
      dedos: { entrada: ['Bela roupa. Agora devolve.', 'Sério, olhando de cima a baixo'] } })) },

    { id: 'marcao', nome: 'Marcão do Mal', jeito: 'Vilão orgulhoso e debochado, mestre dos Oito Portões. Fala com desprezo e perde a paciência fácil.', falas: monta('marcao', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Tá!', 'Hyah!', 'Lixo!', 'Uatá!', 'Hoá!', 'Engole!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Com raiva, no esforço do chute', ['Desaparece!', 'TOMA ESSA!', 'VAI PRA LUA!', 'HYAAAH!']],
        ['contra', 'Fazendo um contra-ataque', 'Rindo', ['Lento demais!', 'Achou que ia pegar?', 'Que soco é esse?']],
        ['vinganca', 'Explodindo para sair de um combo. Também quando o Portão da Morte abre no Ultimate', 'Gritando', ['TIRA A MÃO DE MIM!', 'EU MANDEI PARAR!']] ],
      'Poderes': [
        ['tiro', 'Soltando uma bola de energia rápida', CURTO, ['Pega!', 'Há!', 'Essa também!']],
        ['rajadas', 'Soltando rajadas ou a bola de energia gigante', 'Rápido e descontrolado, uns 2 segundos', ['Morre! Morre! Morre! Morre!', ['Engole essa bola!', 'Rindo e gritando']]],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Haaaaaaaah...', ['Hrrrraaaaah!', 'Começa entre os dentes e explode'], ['Sente essa pressão!', 'Orgulhoso, crescendo']]],
        ['furacao', 'Furacão da Folha: arrancada com chute giratório', 'Gritando o nome do golpe', ['FURACÃO DA FOLHA!', 'RODA, OTÁRIO!']],
        ['pavao', 'Pavão da Manhã, com o 6º Portão aberto', 'Gritando o nome do golpe', ['PAVÃO DA MANHÃ!', 'QUEIMA TUDO!']],
        ['elefante', 'Elefante Noturno, com o 8º Portão aberto', 'Gritando, no limite', ['ELEFANTE NOTURNO!', 'NEM O AR ESCAPA!']],
        ['habilidade', 'Avançando para agarrar: Lótus Primária', 'Com raiva', ['Vem cá, seu verme!', 'LÓTUS PRIMÁRIA!', 'Não foge!']],
        ['habilidade_acerto', 'Quando consegue agarrar ou acertar a arrancada', 'Satisfeito, rindo', ['Te peguei!', 'Agora aguenta!', 'Doeu, foi?']],
        ['choque', 'Disputando força com o rival', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hnnnngh... cai!', 'Você... não... aguenta!']],
        ['portao6', 'Abrindo o 6º Portão', 'Grito de poder', ['SEXTO PORTÃO... ABRE!', 'AGORA ESQUENTOU!']],
        ['portao8', 'Abrindo o 8º Portão, o da Morte', 'O grito mais forte de todos, rasgando a voz', ['OITAVO PORTÃO... ABRE!', 'NEM QUE EU MORRA!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Maldito!', 'Hnf!', 'Ai!', 'Gah!', 'Seu...!']],
        ['dano_forte', 'Sendo arremessado', 'Dor e raiva', ['AAAAH!', 'Desgraçado!', 'UAAAGH!', 'Minhas costas!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido e com raiva, 1 a 2 segundos', ['Aaaaargh!', 'Tá queimando!', 'Gaaaah... covarde!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo de frio e de raiva', ['Brrr... QUE FRIO!', 'Me congelou, desgraçado?']],
        ['vida_baixa', 'Com pouca vida', 'Ofegante, com ódio', ['Eu não perco... pra gente como você!', 'Isso... foi sorte!']],
        ['derrota', 'Perdendo a luta', 'Fraco, com raiva', ['Isso não... acabou...', 'Eu... escorreguei...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hnf!', 'Hm!', 'Cosquinha!']],
        ['esquiva', 'Desviando na hora certa', 'Rápido, rindo', ['Errou!', 'Cadê? Cadê?', 'Tá cego?']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Dragão do Oitavo Portão', 'Furioso', ['Você pediu por isso!', 'Hoje eu queimo até o fim!']],
        ['especial_acerto', 'Juntando o dragão antes de partir', 'Baixo, tremendo de poder, e vai crescendo', ['Olha bem... é a última coisa que você vai ver!']],
        ['especial_grito', 'Partindo dentro do dragão', 'Grito longo, de 2 a 3 segundos, com tudo', ['DRAGÃÃÃÃO!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Debochado', ['Já caiu? Que vergonha.', 'Levanta, inútil!', 'Quer travesseiro?', ['Há! Há! Há! Há!', 'Gargalhada de vilão']]],
        ['vitoria', 'Ganhando a luta', 'Orgulhoso, rindo no final', ['Aqui quem manda é o Marcão!', 'Volta quando aprender a lutar.', 'Nem suei a franja!']] ],
    }).concat(rivais('marcao', {
      dedos: { entrada: ['Hoje eu arranco essa capa e faço de pano de chão.', 'Debochado, de braços cruzados', 'marcao_entrada'], provocacao: ['Levanta, lata velha!', 'Debochado'], vitoria: ['Homem de aço? Virou sucata!', 'Gargalhando'] },
      boris: { entrada: ['Trouxe a espadinha, Boris? Pra lutar ou fazer churrasco?', 'Rindo da cara dele'], provocacao: ['Cadê o trovão, Boris? Acabou a pilha?', 'Debochado'], vitoria: ['Vou usar essa espada de palito de dente!', 'Orgulhoso, rindo no final'] },
      raff: { entrada: ['Tamanho não é documento, Raff. Ajoelha!', 'Debochado'], provocacao: ['Caiu, grandão? Fez até buraco!', 'Debochado'], vitoria: ['Quanto maior, mais bonito o tombo!', 'Debochado'] },
      mario: { entrada: ['Belo topete, Mario. Vou apagar com um sopro!', 'Rindo'], provocacao: ['Apagou, foguinho?', 'Debochado'], vitoria: ['Fogo de palha! Eu avisei!', 'Gargalhando'] },
      marcao: { entrada: ['Marcão só tem um. Some daqui, imitação barata!', 'Ofendido, com raiva'] } })) },

    { id: 'boris', nome: 'Boris', jeito: 'Espadachim frio e calado. Fala pouco, baixo e seco, e só levanta a voz nos golpes grandes.', falas: monta('boris', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Hah!', 'Tsc!', 'Sha!', 'Hm!', 'Ssá!', 'Corte!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Seco, no esforço do corte', ['Corta!', 'HAAAH!', 'Cai!', 'Acabou!']],
        ['contra', 'Fazendo um contra-ataque', 'Seguro, seco', ['Eu já tinha visto.', 'Aberto demais.', 'Tarde.']],
        ['vinganca', 'Explodindo para sair de um combo', 'Gritando', ['SAI DE PERTO!', 'CHEGA DISSO!']] ],
      'Poderes': [
        ['tiro', 'Cuspindo uma bola de fogo pequena', 'Curto, soltando o ar', ['Fuh!', 'Queima.', 'Hah!']],
        ['rajadas', 'Soltando a bola de fogo gigante', 'Rápido, provocando', ['Desvia dessa!', 'BOLA DE FOGO!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Rrrraaaaah...', ['Haaaaaah!', 'Começa quase mudo e explode'], ['O céu escuta.', 'Baixo, de olhos fechados']]],
        ['chidori', 'Chidori: juntando o raio na mão antes de correr', 'Começa baixo e termina gritando', ['CHIDORI!', 'Ouve... os pássaros!']],
        ['negras', 'Chamas Negras, transformado', 'Baixo e ameaçador, sentindo dor no olho', ['Chamas negras!', 'Queima... até virar nada.']],
        ['puxao', 'Puxando o rival com a força do olho, transformado', 'Frio, mandando', ['Vem.', 'Você não vai a lugar nenhum.']],
        ['habilidade', 'Preparando o Passo do Trovão', 'Quase sussurrando', ['Um passo só.', 'Não pisca.', 'Trovão...']],
        ['habilidade_acerto', 'Quando o corte ou o Chidori pega, já do outro lado', 'Seco, sem olhar para trás', ['Lento.', 'Já passou.', 'Sentiu?']],
        ['choque', 'Disputando força, raio contra raio', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hrrrngh... quebra!', 'Eu não... solto!']],
        ['transforma', 'Virando o Olho da Tempestade', 'Grito de poder', ['ABRE, TEMPESTADE!', 'ESSES OLHOS... JÁ VIRAM O SEU FIM!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Kh!', 'Tch!', 'Hgh!', 'Nngh!', 'Tsc...']],
        ['dano_forte', 'Sendo arremessado', 'Dor e raiva', ['AAARGH!', 'Droga!', 'GAAAH!', 'Kuh... aah!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido, segurando o grito, 1 a 2 segundos', ['Aaaaargh!', 'Hnnnngh!', 'Kh... que força!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo, e se solta com força', ['Hhh... HAH!', 'Gelo não segura raio.']],
        ['vida_baixa', 'Com pouca vida', 'Ofegante, teimoso', ['Ainda... consigo segurar a espada.', 'Só mais... um corte.']],
        ['derrota', 'Perdendo a luta', 'Fraco, perdendo a voz', ['O trovão... parou...', 'A lâmina... falhou...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hm!', 'Kh!', 'Fraco.']],
        ['esquiva', 'Desviando na hora certa', 'Rápido e seco', ['Vazio.', 'Atrás.', 'Lento demais.']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando a Tempestade Final', 'Baixo e ameaçador', ['Escuta... o céu está vindo.', 'Olha pra cima.']],
        ['especial_acerto', 'Cortando o rival no ar', 'Frio, com raiva contida', ['Você nem vai ver a lâmina.']],
        ['especial_grito', 'O dragão de raios mergulhando para cima do rival', 'Grito longo, de 2 a 3 segundos, com tudo', ['TEMPESTADE FINAAAAL!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Frio, olhando de cima', ['Levanta. Ainda nem suei.', 'É só isso que você treinou?', 'O chão combina com você.', 'Eu espero.']],
        ['vitoria', 'Ganhando a luta', 'Calmo, já indo embora', ['Não valeu nem afiar a lâmina.', 'Volta quando o céu fechar.', 'Silêncio, enfim.']] ],
    }).concat(rivais('boris', {
      dedos: { entrada: ['Dizem que você é de aço. Vim testar.', 'Baixo, sem emoção'], provocacao: ['O aço caiu. Fez barulho.', 'Frio, olhando de cima'], vitoria: ['Até o aço tem emenda. Eu achei a sua.', 'Calmo, guardando a espada'] },
      marcao: { entrada: ['Eu vim cortar essa sua risada.', 'Respondendo ao Marcão, seco'], provocacao: ['Caladinho fica melhor, Marcão.', 'Quase sussurrando'], vitoria: ['Você falou demais. Eu cortei a conversa.', 'Calmo, já indo embora'] },
      raff: { entrada: ['Não pisca. Vai acabar rápido.', 'Baixo, sem emoção. Vale também contra o Darkatos e contra outro Boris', 'boris_entrada'], provocacao: ['Grande demais pra errar.', 'Frio'], vitoria: ['Força sem direção é só barulho.', 'Frio'] },
      mario: { entrada: ['Fogo faz barulho. O raio chega antes.', 'Baixo, sem emoção'], provocacao: ['A brasa esfriou.', 'Frio'], vitoria: ['Boa lâmina, Mario. Mão pesada.', 'Seco, quase um elogio'] } })) },

    { id: 'raff', nome: 'Raff', jeito: 'Raiva pura. Quase tudo é grito, com a voz rasgada. Quando fala baixo, é pior ainda.', falas: monta('raff', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['RÁ!', 'GRÁ!', 'MORRE!', 'UÁH!', 'RRAH!', 'TOMA!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Grito', ['SAI DA FRENTE!', 'QUEBRA!', 'VOOOA!', 'GRAAAAH!']],
        ['contra', 'Fazendo um contra-ataque', 'Grito', ['MINHA VEZ!', 'NEM DOEU!', 'BATE MAIS FORTE!']],
        ['vinganca', 'Explodindo para sair de um combo', 'Berro longo', ['CHEGAAAA!', 'ME SOLTAAAA!']] ],
      'Poderes': [
        ['tiro', 'Soltando uma bola de energia rápida', CURTO, ['PEGA!', 'RÁ!', 'MAIS!']],
        ['rajadas', 'Arremessando a esfera gigante', 'Grito', ['ENGOLE ISSO!', 'SEGURA ESSA!']],
        ['ki', 'Carregando energia', 'Força crescendo, uns 2 segundos', ['TÁ... SUBINDOOO!', 'GRRRRAAAAAAH!', ['Mais... MAIS... MAAAIS!', 'Cada um mais alto que o outro']]],
        ['raio_carga', 'Preparando o Canhão Aniquilador', 'Baixo, ameaçador e curto: a próxima fala emenda nela', ['Nem corre...', 'Fica parado...']],
        ['raio_fogo', 'Soltando o Canhão Aniquilador', 'Berro longo', ['SOOOOME!', 'VIRA PÓÓÓÓ!']],
        ['habilidade', 'Avançando para agarrar: Arrastão', 'Grito', ['VEM CÁ!', 'NÃO CORRE!', 'TE PEGO!']],
        ['habilidade_acerto', 'Arrastando a cara do rival no chão', 'Grito', ['COME TERRA!', 'LIMPA O CHÃO!', 'GOSTOU?!']],
        ['choque', 'Disputando força, raio contra raio', 'Berro de esforço, uns 2 segundos', ['GRRRRRAAAAH!', 'EU... SOU... MAIS FORTE!']],
        ['furia', 'Com pouca vida, quando entra em Fúria', 'O berro mais descontrolado de todos, uns 2 segundos', ['AAAAAAAAARGH!', 'AGORA... EU... EXPLODO!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', 'Gemido curto, de raiva', ['Grr!', 'Ngh!', 'Argh!', 'Rrh!', 'Hã?!', 'Gah!']],
        ['dano_forte', 'Sendo arremessado', 'Urro de dor', ['GRAAAAH!', 'VOCÊ VAI PAGAR!', 'UAAARGH!', 'MALDITOOO!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Urro, aguentando no peito, 1 a 2 segundos', ['GRAAAAAH!', 'ISSO... NÃO... É NADA!', 'RRRRRGH!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Explode para fora do gelo', ['RRRR... RAAAH!', 'GELO?! PRA MIM?!']],
        ['vida_baixa', 'Com pouca vida', 'Grito ofegante', ['AGORA EU FIQUEI COM RAIVA!', 'EU... NÃO... CAIO!']],
        ['derrota', 'Perdendo a luta', 'Fraco, sem ar', ['Eu volto... e te... ESMAGO...', 'A raiva... acabou...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hrm!', 'Grr!', 'FRACO!']],
        ['esquiva', 'Desviando na hora certa', 'Grito curto', ['AQUI!', 'ERROU!', 'ATRÁS!']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Meteoro Colossal', 'Grito', ['NÃO VAI SOBRAR NADA!', 'EU VOU ACABAR COM TUDO!']],
        ['especial_acerto', 'Agarrando o rival na abertura', 'Grito de esforço, até 3 segundos', ['PEGUEI VOCÊ! PRO CHÃO!']],
        ['especial_grito', 'Arremessando o meteoro', 'Berro longo, até 2 segundos', ['DESAPAREEEECE!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Grito, com deboche', ['LEVANTA! EU NÃO TERMINEI!', 'JÁ QUEBROU?!', 'DE PÉ! DE PÉ!', ['HAHAHAHA!', 'Gargalhada descontrolada']]],
        ['vitoria', 'Ganhando a luta', 'Gargalhando', ['MAIS UM! TRAZ MAIS UM!', ['FRACO! TODOS FRACOS!', 'Grito, com desprezo'], ['QUEM É O PRÓXIMO?!', 'Grito, chamando todo mundo']]] ],
    }).concat(rivais('raff', {
      dedos: { entrada: ['Esse sorriso calmo... EU VOU ARRANCAR!', 'Começa baixo, termina gritando'], provocacao: ['CADÊ O HERÓI?!', 'Grito, deboche'], vitoria: ['HOMEM DE AÇO? EU AMASSEI!', 'Grito'] },
      marcao: { entrada: ['CALA A BOCA, MARCÃO!', 'Grito'], provocacao: ['RI AGORA, MARCÃO! RI!', 'Grito'], vitoria: ['ACABOU A RISADA, MARCÃO!', 'Grito'] },
      boris: { entrada: ['Pode vir com a espada. EU QUEBRO ELA E VOCÊ!', 'Começa baixo, termina gritando'], provocacao: ['PEGA A ESPADA! EU QUEBRO DE NOVO!', 'Grito, deboche'], vitoria: ['NEM COM DEZ ESPADAS!', 'Grito'] },
      mario: { entrada: ['Foguinho? EU APAGO NO SOCO!', 'Começa com desprezo, termina gritando'], provocacao: ['CADÊ O FOGO?!', 'Grito, deboche'], vitoria: ['VIROU CINZA!', 'Grito'] },
      raff: { entrada: ['SÓ VAI SOBRAR UM!', 'Grito'], provocacao: ['LEVANTA, CÓPIA!', 'Grito'], vitoria: ['SÓ EXISTE UM RAFF!', 'Grito'] },
      darkatos: { entrada: ['Sombra? EU TE RASGO NO MEIO!', 'Desprezo, depois grito', 'raff_entrada'] } })) },

    { id: 'mario', nome: 'Mario Boros', jeito: 'Espadachim das chamas: alegre, nobre e intenso. Fala alto e claro, elogia o rival e sorri até na hora ruim.', falas: monta('mario', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Hah!', 'Sei!', 'Hoh!', 'Tá!', 'Arde!', 'Hyah!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Com força e brilho na voz', ['ACENDE!', 'HAAAAH!', 'QUEIMA, CORAÇÃO!', 'PRA CIMA!']],
        ['contra', 'Fazendo um contra-ataque', 'Animado, firme', ['Bela tentativa!', 'Eu senti o seu calor!', 'Agora sou eu!']],
        ['vinganca', 'Explodindo para sair de um combo', 'Gritando', ['A CHAMA NÃO APAGA!', 'ABRAM CAMINHO!']] ],
      'Poderes': [
        ['tiro', 'Soltando uma chama rápida com a espada', CURTO, ['Fogo!', 'Hah!', 'Outra!']],
        ['rajadas', 'Soltando a fênix de fogo', 'Gritando, orgulhoso', ['VOA, FÊNIX!', 'ABRE AS ASAS!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Haaaaaaaah!', ['Respira... e acende!', 'Começa calmo e cresce'], 'MAIS ALTO, MINHA CHAMA!']],
        ['raio_carga', 'Preparando o Dragão Carmesim', 'Baixo e concentrado, curto', ['Dragão...', 'Desperta...']],
        ['raio_fogo', 'Soltando o Dragão Carmesim', 'Gritando e esticando a palavra', ['CARMESIIIM!', 'DEVORAAA!']],
        ['habilidade', 'Preparando o Passo da Brasa', 'Firme, com a mão na espada', ['Passo da Brasa!', 'Num piscar de olhos!', 'Lá vou eu!']],
        ['habilidade_acerto', 'Quando o corte pega, já do outro lado', 'Satisfeito', ['Magnífico!', 'Que calor!', 'Um corte limpo!']],
        ['choque', 'Disputando força, raio contra raio', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hrrrngh... não... cedo!', 'Isso! Mais forte!']],
        ['furia', 'Com pouca vida, quando entra em Coração em Chamas', 'Grito de coragem, uns 2 segundos', ['CORAÇÃO EM CHAMAS!', 'EU AINDA NÃO TERMINEI!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Hnf!', 'Gh!', 'Ora!', 'Hah... boa!', 'Argh!']],
        ['dano_forte', 'Sendo arremessado', 'Dor de verdade', ['AAAARGH!', 'Que golpe!', 'GUAAAH!', 'Hrrraah!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido, aguentando com orgulho, 1 a 2 segundos', ['Aaaaargh!', 'Eu... aguento!', 'Hnnnngh!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo, e depois animado', ['Brrr... ACENDE!', 'Gelo contra fogo? Boa!']],
        ['vida_baixa', 'Com pouca vida', 'Ofegante, mas sorrindo', ['Enquanto eu respirar... eu queimo!', 'Ainda há brasa em mim!']],
        ['derrota', 'Perdendo a luta', 'Fraco, em paz', ['Foi... uma bela luta...', 'Cuida... da chama...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hm!', 'Hoh!', 'Firme!']],
        ['esquiva', 'Desviando na hora certa', 'Rápido e animado', ['Por aqui!', 'Quase!', 'Só a fumaça!']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Purgatório Carmesim', 'Solene, com a espada erguida', ['Que a minha alma queime inteira!', 'Este é o meu fogo mais alto!']],
        ['especial_acerto', 'No corte final do Purgatório', 'Gritando, com tudo, até 3 segundos', ['PURGATÓRIO CARMESIIIM!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Animado, sem maldade', ['Levante-se! Mostre a sua chama!', 'Já cansou? Eu mal aqueci!', 'De pé, guerreiro!', ['Hahaha! Que luta!', 'Risada aberta, sincera']]],
        ['vitoria', 'Ganhando a luta', 'Nobre e sorridente', ['Que luta magnífica! Obrigado!', 'Mantenha o coração aceso!', 'A chama segue adiante!']] ],
    }).concat(rivais('mario', {
      dedos: { entrada: ['Que olhar firme! Mostre toda a sua força, Dedos!', 'Animado'], provocacao: ['Até o aço fica mole no fogo, Dedos!', 'Animado'], vitoria: ['Aço nobre, Dedos! Só faltou calor!', 'Com respeito'] },
      marcao: { entrada: ['Ria enquanto pode, Marcão. O meu fogo não ri!', 'Sério'], provocacao: ['Cadê o deboche, Marcão?', 'Firme'], vitoria: ['A maldade queima rápido, Marcão.', 'Sério'] },
      boris: { entrada: ['Uma espada digna, Boris! Que as nossas lâminas conversem!', 'Empolgado'], provocacao: ['Levante a lâmina, Boris! Ainda não acabou!', 'Empolgado'], vitoria: ['O trovão foi lindo, Boris. O fogo ficou!', 'Com respeito'] },
      raff: { entrada: ['Quanta raiva, Raff! Venha, eu aguento o calor!', 'Animado'], provocacao: ['Respire, Raff! E levante!', 'Animado'], vitoria: ['Use essa força para o bem, Raff!', 'Nobre'] },
      mario: { entrada: ['Magnífico! Dois corações, uma só chama!', 'Empolgado'] },
      darkatos: { entrada: ['Toda sombra some quando a chama acende!', 'Firme e solene', 'mario_entrada'] } })) },

    { id: 'narrador', nome: 'Narrador', jeito: 'Voz grave, lenta e dramática, de jogo de luta.', falas: Object.entries({
      'Anúncios da luta': [['prontos', 'Antes da luta', 'Prontos?', 'Suspense'], ['lutem', 'A luta começa', 'Lutem!', 'Gritando'], ['round_um', 'Começa o 1º round', 'Round um!'], ['round_dois', 'Começa o 2º round', 'Round dois!'], ['round_tres', 'Começa o 3º round', 'Round três!'], ['round_quatro', 'Começa o 4º round', 'Round quatro!'], ['round_final', 'Começa o round que decide a luta', 'Round final!', 'O mais dramático dos rounds'], ['tempo', 'O tempo do round acabou', 'Tempo esgotado!'], ['empate', 'As duas vidas terminaram iguais', 'Empate!'], ['ko', 'Alguém é nocauteado', 'Nocaute!', 'Bem forte'], ['perfeito', 'Alguém ganha sem perder vida', 'Vitória impecável!']],
      'Nomes na escolha': [['dedos', 'Alguém escolhe o Dedos', 'Dedos!'], ['marcao', 'Alguém escolhe o Marcão', 'Marcão do Mal!'], ['boris', 'Alguém escolhe o Boris', 'Boris!'], ['raff', 'Alguém escolhe o Raff', 'Raff!'], ['mario', 'Alguém escolhe o Mario', 'Mario Boros!']],
      'Quem venceu': [['vence_dedos', 'O Dedos ganha', 'Dedos vence!'], ['vence_marcao', 'O Marcão ganha', 'Marcão do Mal vence!'], ['vence_boris', 'O Boris ganha', 'Boris vence!'], ['vence_raff', 'O Raff ganha', 'Raff vence!'], ['vence_mario', 'O Mario ganha', 'Mario Boros vence!']],
      'Ultimates': [['ultimate', 'O Ultimate acaba com a luta', 'Ultimate!', 'Gritando, o mais alto de todos'], ['ult_sem_escolha', 'Ultimate do Dedos', 'Sem Escolha!'], ['ult_dedos', 'Ultimate do Dedos transformado', 'Fim do Mundo!'], ['ult_marcao', 'Ultimate do Marcão', 'Dragão do Oitavo Portão!'], ['ult_olhar_negro', 'Ultimate do Boris', 'Olhar Negro!'], ['ult_tengai', 'Ultimate do Boris transformado', 'Tengai Shinsei!'], ['ult_raff', 'Ultimate do Raff', 'Galáxia Apagada!'], ['ult_mario', 'Ultimate do Mario', 'Purgatório Carmesim!']],
    }).flatMap(([grupo, L]) => L.map(([evento, quando, texto, como]) => ({ grupo, evento, arquivo: 'narrador_' + evento, quando, texto, como: como || 'Forte e solene' }))) },
  ];
})();
