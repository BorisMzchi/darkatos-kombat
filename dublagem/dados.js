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
  const rivais = (id, L) => Object.entries(L).flatMap(([rival, evs]) => Object.entries(evs).map(([ev, [texto, como, arq]]) => ({
    grupo: 'Falas para cada rival', evento: ev, pose: pose(id, ev), arquivo: arq || `${id}_${ev}_${rival}`, texto, como,
    quando: (rival === 'darkatos' ? { entrada: 'Antes de lutar contra o Darkatos, o chefão' } : rival === id ? { entrada: 'Antes de lutar contra outro igual a ele', provocacao: 'Com o outro igual a ele caído', vitoria: 'Ganhando de outro igual a ele' } : { entrada: 'Antes de lutar contra ' + NOMES[rival], provocacao: 'Com ' + NOMES[rival] + ' caído', vitoria: 'Ganhando d' + NOMES[rival] })[ev] })));

  return [
    { id: 'dedos', nome: 'Dedos', jeito: 'Um deus que cansou de ser bonzinho. Voz grave, calma e gelada: ele descreve o que vai fazer com você como quem lê uma lista. Quando grita, dá medo.', falas: monta('dedos', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Hah!', 'Quebra!', 'Hrá!', 'Sangra!', 'Ha-tá!', 'Mais um osso!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Com força, no esforço do soco', ['COSPE OS DENTES!', 'HRAAAH!', 'VIRA PÓ!', 'FICA NO CHÃO E SANGRA!']],
        ['contra', 'Fazendo um contra-ataque', 'Seco e seguro', ['Eu ouvi o seu coração disparar.', 'Lento. E agora, morto.', 'Minha vez de machucar.']],
        ['vinganca', 'Explodindo para sair de um combo', 'Gritando, no limite da paciência', ['TIRA ESSAS MÃOS DE MIM!', 'EU VOU ARRANCAR OS SEUS BRAÇOS!']] ],
      'Poderes': [
        ['tiro', 'Soltando a visão de calor rapidinha', 'Curto, com o olhar travado', ['Tsá!', 'Fecha os olhos!', 'Derrete!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Hrrrrraaaaah...', ['HAAAAAAAAAH!', 'Começa baixo e explode no fim'], ['Eu escuto o seu sangue correndo...', 'Baixo, de olhos fechados, quase um sussurro']]],
        ['raio_carga', 'Preparando a Heat Vision', 'Baixo e ameaçador', ['Olha nos meus olhos...', 'Vai ser a última coisa que você vê...']],
        ['raio_fogo', 'Soltando a Heat Vision', 'Gritando', ['QUEIMA ATÉ O OSSO!', 'DERRETE!']],
        ['habilidade', 'Usando o Sopro Congelante', 'Debochado, antes de puxar o ar', ['Vou congelar o sangue nas suas veias.', 'Gelado... como um cadáver.', 'Para de respirar.']],
        ['palma', 'Batendo a Palma Sônica, transformado', 'Gritando, no tempo da palma', ['ESTOURA POR DENTRO!', 'CALA ESSA BOCA!']],
        ['volta', 'Partindo para a Volta ao Mundo, transformado', 'Rápido e confiante', ['Não dá tempo de rezar.', 'Conta os seus últimos segundos.']],
        ['choque', 'Disputando força, raio contra raio', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hrrrrngh... morre logo!', 'Eu vou... atravessar... você!']],
        ['transforma', 'Virando o Soberano', 'Grito de poder, solene', ['ACABOU A MISERICÓRDIA!', 'AJOELHA! O SEU DEUS CHEGOU!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Argh!', 'Hnf!', 'Gh!', 'Você me fez sangrar?', 'Tsc!']],
        ['dano_forte', 'Sendo arremessado', 'Dor de verdade', ['AAARGH!', 'VOCÊ VAI PAGAR POR ISSO!', 'GUAAAH!', 'Hrrrgh!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido, fazendo força para aguentar, 1 a 2 segundos', ['Aaaaargh!', 'Hnnnngh!', 'A minha pele... AAAH!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo e se soltando com força', ['Brrr... HAH!', 'Agora eu fiquei com raiva.']],
        ['vida_baixa', 'Com pouca vida', 'Cansado, respirando fundo', ['Sangue... meu? Você não sai vivo daqui.', 'Eu ainda consigo... quebrar o seu pescoço.']],
        ['derrota', 'Perdendo a luta', 'Fraco, perdendo a voz', ['Deuses... também... morrem...', 'Não me enterra... ainda...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hm!', 'Hgh!', 'Quebrou a mão?']],
        ['esquiva', 'Desviando na hora certa', 'Rápido e tranquilo', ['Aqui.', 'Errou. E eu não erro.', 'Atrás de você.']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Ultimate', 'Sério, entre os dentes', ['Eu jurei que nunca mais ia matar. Eu menti.', 'Você vai implorar, e eu não vou parar.']],
        ['angustia', 'No fim do Sem Escolha, de joelhos: o grito que racha o chão', 'Grito de angústia, longo, de 2 a 3 segundos. É tristeza, não raiva', ['NÃÃÃÃÃÃO!']],
        ['especial_acerto', 'No soco que abre a Fúria de Aço, transformado', 'Com raiva, na hora do soco', ['Vou te enterrar no céu!', 'Eu quero ouvir você quebrar!']],
        ['especial_grito', 'Na visão de calor em força total', 'Grito longo, de 2 a 3 segundos, com tudo', ['QUEIMAAAAAAA!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Tranquilo, provocando', ['Levanta. Ainda tem osso inteiro aí.', 'Rasteja. Combina com você.', 'Quer que eu acabe com a dor?', 'Já dá para sentir o cheiro de morte.']],
        ['vitoria', 'Ganhando a luta', 'Calmo, já de costas', ['Alguém recolhe o que sobrou.', 'Eu avisei que ia doer.', 'Mais um nome para a lápide.']] ],
    }).concat(rivais('dedos', {
      marcao: { entrada: ['Última chance, Marcão. Depois, eu mostro os seus dentes para você.', 'Calmo, sem piscar', 'dedos_entrada'], provocacao: ['Ri agora, Marcão. Com a boca cheia de sangue.', 'Tranquilo e cruel'], vitoria: ['Era com esta capa que você ia me enforcar? Limpa o seu sangue nela.', 'Calmo, olhando de cima'] },
      boris: { entrada: ['Pode cortar, Boris. Eu quero ver a sua cara quando a lâmina quebrar.', 'Tranquilo e irônico'], provocacao: ['Usa a espada como muleta.', 'Educado demais, cruel'], vitoria: ['Enterrem com a espada. Não serviu para mais nada.', 'Calmo, sem se gabar'] },
      raff: { entrada: ['Bicho raivoso, Raff, a gente sacrifica.', 'Calmo, com pena de verdade'], provocacao: ['Quieto. Vai passar logo.', 'Baixo, como quem acalma um animal'], vitoria: ['Descansa, monstro. Ninguém vai sentir falta.', 'Calmo'] },
      mario: { entrada: ['Eu já entrei no sol, Mario. O seu fogo me dá sono.', 'Frio, sem levantar a voz'], provocacao: ['Cadê o seu inferno? Só vejo um homem morrendo.', 'Irônico'], vitoria: ['Apagou. Como uma vela num velório.', 'Baixo, solene'] },
      dedos: { entrada: ['Só um de nós sai daqui com esse rosto.', 'Sério, olhando de cima a baixo'] } })) },

    { id: 'marcao', nome: 'Marcão do Mal', jeito: 'Sádico. Ele gosta de machucar e gosta que você saiba disso. Ri baixo antes de bater e saboreia cada palavra, até perder o controle e berrar.', falas: monta('marcao', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Tá!', 'Hyah!', 'Lixo!', 'Racha!', 'Sangra, verme!', 'Engole os dentes!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Com raiva, no esforço do chute', ['VOU ABRIR A SUA CABEÇA!', 'ESTOURA!', 'QUEBRA NO MEIO!', 'HYAAAH!']],
        ['contra', 'Fazendo um contra-ataque', 'Rindo', ['Agora eu quebro esse braço!', 'Que soco é esse? Já está morrendo?', 'Encostou em mim, perdeu a mão!']],
        ['vinganca', 'Explodindo para sair de um combo. Também quando o Portão da Morte abre no Ultimate', 'Gritando', ['EU VOU TE ESFOLAR!', 'CHEGA! EU QUERO SANGUE!']] ],
      'Poderes': [
        ['tiro', 'Soltando uma bola de energia rápida', CURTO, ['Pega!', 'Morre!', 'Fura ele!']],
        ['rajadas', 'Soltando rajadas ou a bola de energia gigante', 'Rápido e descontrolado, uns 2 segundos', ['Morre! Morre! Morre! Morre!', ['Vou espalhar você pelo chão!', 'Rindo e gritando']]],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Haaaaaaaah...', ['HRRRRAAAAAH!', 'Começa entre os dentes e explode'], ['Os meus músculos estão rasgando... e eu ADORO!', 'Sofrendo e gostando, crescendo']]],
        ['furacao', 'Furacão da Folha: arrancada com chute giratório', 'Gritando o nome do golpe', ['FURACÃO DA FOLHA!', 'GIRA A CABEÇA DELE!']],
        ['pavao', 'Pavão da Manhã, com o 6º Portão aberto', 'Gritando o nome do golpe', ['PAVÃO DA MANHÃ!', 'QUEIMA A CARNE DELE!']],
        ['elefante', 'Elefante Noturno, com o 8º Portão aberto', 'Gritando, no limite', ['ELEFANTE NOTURNO!', 'EU VOU ESMAGAR OS SEUS ÓRGÃOS!']],
        ['habilidade', 'Avançando para agarrar: Lótus Primária', 'Com raiva', ['Vem cá, que eu quero ouvir estalar!', 'LÓTUS PRIMÁRIA!', 'Não adianta correr sem pernas!']],
        ['habilidade_acerto', 'Quando consegue agarrar ou acertar a arrancada', 'Satisfeito, rindo', ['De cabeça no chão!', 'Ouviu? Era a sua coluna.', 'Chora! Eu gosto quando choram!']],
        ['choque', 'Disputando força com o rival', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hnnnngh... morre de uma vez!', 'Eu vou... te partir... no meio!']],
        ['portao6', 'Abrindo o 6º Portão', 'Grito de poder', ['SEXTO PORTÃO... ABRE!', 'O MEU SANGUE ESTÁ FERVENDO!']],
        ['portao8', 'Abrindo o 8º Portão, o da Morte', 'O grito mais forte de todos, rasgando a voz', ['OITAVO PORTÃO... DA MORTE!', 'EU MORRO, MAS TE LEVO JUNTO!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Maldito!', 'Hnf!', 'Bate mais!', 'Gah!', 'Eu vou te matar!']],
        ['dano_forte', 'Sendo arremessado', 'Dor e raiva', ['AAAAH!', 'DESGRAÇADO!', 'UAAAGH!', 'VOCÊ JÁ ESTÁ MORTO!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido e com raiva, 1 a 2 segundos', ['Aaaaargh!', 'A minha carne... AAAH!', 'Gaaaah... covarde!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo de frio e de raiva', ['Brrr... EU TE MATO!', 'Me congelou? Vou arrancar a sua pele!']],
        ['vida_baixa', 'Com pouca vida', 'Ofegante, com ódio', ['Isso é o meu sangue? Que delícia. Agora é o seu.', 'Se eu cair... eu te arrasto pro buraco!']],
        ['derrota', 'Perdendo a luta', 'Fraco, com raiva', ['Te espero... no inferno...', 'Eu volto... e mato todo mundo...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hnf!', 'Hm!', 'Só isso, defunto?']],
        ['esquiva', 'Desviando na hora certa', 'Rápido, rindo', ['Errou, morto-vivo!', 'Atrás de você, carniça.', 'Vou furar esses olhos cegos!']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Dragão do Oitavo Portão', 'Furioso', ['Hoje eu queimo a minha vida para acabar com a sua!', 'Cava a sua cova. Eu espero.']],
        ['especial_acerto', 'Juntando o dragão antes de partir', 'Baixo, tremendo de poder, e vai crescendo', ['Olha bem para mim... eu sou o rosto da sua morte.']],
        ['especial_grito', 'Partindo dentro do dragão', 'Grito longo, de 2 a 3 segundos, com tudo', ['MORREEEEEEE!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Debochado', ['Já morreu? Eu nem comecei a me divertir.', 'Levanta, carniça! Ainda tem dente aí!', 'Implora. Implora que eu gosto.', ['Há! Há! Há! Há!', 'Gargalhada doente, de quem está gostando do sangue']]],
        ['vitoria', 'Ganhando a luta', 'Orgulhoso, rindo no final', ['Aqui quem decide quem vive é o Marcão.', 'Deixa ele aí. Os urubus limpam.', 'Guardei um dente de lembrança.']] ],
    }).concat(rivais('marcao', {
      dedos: { entrada: ['Vou te enforcar com essa capa, herói.', 'Debochado, saboreando', 'marcao_entrada'], provocacao: ['Homem de aço também sangra? Que surpresa boa!', 'Rindo baixo'], vitoria: ['Vou usar o seu crânio de cinzeiro!', 'Gargalhando'] },
      boris: { entrada: ['Eu vou enfiar essa espadinha na sua garganta, Boris.', 'Sorrindo'], provocacao: ['Cadê o trovão? Só ouço você engasgando!', 'Debochado'], vitoria: ['Cortei o espadachim com a espada dele. Poesia!', 'Orgulhoso, rindo no final'] },
      raff: { entrada: ['Que bom que é grande, Raff. Tem mais osso para quebrar.', 'Debochado'], provocacao: ['O açougue abriu! Olha quanta carne!', 'Gritando, contente'], vitoria: ['Vai precisar de dois caixões!', 'Gargalhando'] },
      mario: { entrada: ['Vou apagar o seu fogo com o seu próprio sangue, Mario!', 'Rindo'], provocacao: ['Cheirinho de churrasco... é você!', 'Debochado'], vitoria: ['Varre essas cinzas daqui!', 'Gargalhando'] },
      marcao: { entrada: ['Vou arrancar essa cara. Ela é minha!', 'Ofendido, com ódio'] } })) },

    { id: 'boris', nome: 'Boris', jeito: 'Carrasco. Fala pouco, baixo e sem emoção nenhuma, como quem já matou muita gente. O silêncio entre as palavras assusta mais do que o grito.', falas: monta('boris', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Hah!', 'Tsc!', 'Sha!', 'Sangra.', 'Ssá!', 'Corta fundo!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Seco, no esforço do corte', ['ABRE!', 'HAAAH!', 'Em dois pedaços!', 'Morre.']],
        ['contra', 'Fazendo um contra-ataque', 'Seguro, seco', ['Eu já vi você morrer.', 'Garganta aberta demais.', 'Tarde. Já cortei.']],
        ['vinganca', 'Explodindo para sair de um combo', 'Gritando', ['SAI, OU EU CORTO AS SUAS MÃOS!', 'CHEGA! EU VOU TE RETALHAR!']] ],
      'Poderes': [
        ['tiro', 'Cuspindo uma bola de fogo pequena', 'Curto, soltando o ar', ['Fuh!', 'Vira cinza.', 'Hah!']],
        ['rajadas', 'Soltando a bola de fogo gigante', 'Rápido, provocando', ['Queima vivo.', 'GRITA NO FOGO!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Rrrraaaaah...', ['HAAAAAAH!', 'Começa quase mudo e explode'], ['O céu quer um corpo.', 'Baixo, de olhos fechados']]],
        ['chidori', 'Chidori: juntando o raio na mão antes de correr', 'Começa baixo e termina gritando', ['CHIDORI!', 'Vou atravessar o seu coração!']],
        ['negras', 'Chamas Negras, transformado', 'Baixo e ameaçador, sentindo dor no olho', ['Chamas negras. Só apagam quando você apagar.', 'Queima... até não sobrar nem o nome.']],
        ['puxao', 'Puxando o rival com a força do olho, transformado', 'Frio, mandando', ['Vem morrer.', 'Ninguém foge da própria morte.']],
        ['habilidade', 'Preparando o Passo do Trovão', 'Quase sussurrando', ['Um corte. Uma cabeça.', 'Não pisca. Você morre no meio.', 'Fica quieto. Dói menos.']],
        ['habilidade_acerto', 'Quando o corte ou o Chidori pega, já do outro lado', 'Seco, sem olhar para trás', ['Não se mexe. Você já está cortado.', 'Olha para baixo.', 'O sangue demora um segundo.']],
        ['choque', 'Disputando força, raio contra raio', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hrrrngh... abre a carne!', 'Eu vou... arrancar... esse braço!']],
        ['transforma', 'Virando o Olho da Tempestade', 'Grito de poder', ['ESSES OLHOS SÓ ENXERGAM CADÁVERES!', 'A TEMPESTADE VEIO BUSCAR VOCÊ!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Kh!', 'Tch!', 'Hgh!', 'Nngh!', 'Vai pagar...']],
        ['dano_forte', 'Sendo arremessado', 'Dor e raiva', ['AAARGH!', 'EU VOU TE MATAR!', 'GAAAH!', 'Kuh... aah!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido, segurando o grito, 1 a 2 segundos', ['Aaaaargh!', 'Hnnnngh!', 'Está... me rasgando!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo, e se solta com força', ['Hhh... HAH!', 'Frio é o que você vai ficar.']],
        ['vida_baixa', 'Com pouca vida', 'Ofegante, teimoso', ['Eu só preciso de um braço... para arrancar a sua cabeça.', 'Ainda tem sangue... e ainda tem lâmina.']],
        ['derrota', 'Perdendo a luta', 'Fraco, perdendo a voz', ['Finalmente... silêncio...', 'Enterra a espada... comigo...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hm!', 'Kh!', 'Patético.']],
        ['esquiva', 'Desviando na hora certa', 'Rápido e seco', ['Vazio.', 'Já estou nas suas costas.', 'Errou o seu último golpe.']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando a Tempestade Final', 'Baixo e ameaçador', ['Reza. Alguém pode ouvir.', 'Olha para cima. É o seu túmulo caindo.']],
        ['especial_acerto', 'Cortando o rival no ar', 'Frio, com raiva contida', ['Vou te cortar até sobrar silêncio.']],
        ['especial_grito', 'O dragão de raios mergulhando para cima do rival', 'Grito longo, de 2 a 3 segundos, com tudo', ['TEMPESTADE FINAAAAL!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Frio, olhando de cima', ['Levanta. Eu ainda não achei a sua veia.', 'Está ouvindo? É o seu coração desistindo.', 'O chão já bebeu bastante de você.', 'Morre logo. Está me atrasando.']],
        ['vitoria', 'Ganhando a luta', 'Calmo, já indo embora', ['Limpa a lâmina. Enterra o resto.', 'Mais um que o céu esqueceu.', 'Não tinha nada dentro de você. Eu olhei.']] ],
    }).concat(rivais('boris', {
      dedos: { entrada: ['Aço também sangra. Eu já vi.', 'Baixo, sem emoção'], provocacao: ['Achei a emenda do aço. Fica no pescoço.', 'Frio, olhando de cima'], vitoria: ['Derretam o corpo. Façam outra espada.', 'Calmo, guardando a lâmina'] },
      marcao: { entrada: ['Vou levar a sua língua, Marcão. O resto fica.', 'Respondendo ao Marcão, seco'], provocacao: ['Ri. Quero ver o corte abrir.', 'Quase sussurrando'], vitoria: ['Cortei a risada. Junto com a garganta.', 'Calmo, já indo embora'] },
      raff: { entrada: ['Não pisca. A sua cabeça cai antes.', 'Baixo, sem emoção. Vale também contra o Darkatos e contra outro Boris', 'boris_entrada'], provocacao: ['Monstro também tem artéria.', 'Frio'], vitoria: ['Muito grande. Deu trabalho separar.', 'Frio'] },
      mario: { entrada: ['Você queima os mortos, Mario. Eu faço os mortos.', 'Baixo, sem emoção'], provocacao: ['O seu fogo não vai cauterizar isso.', 'Frio'], vitoria: ['A chama apagou. O corpo também.', 'Seco'] } })) },

    { id: 'raff', nome: 'Raff', jeito: 'Um monstro sem coleira. Tudo é urro, com a voz rasgada. Quando ele fala baixo é pior, porque está escolhendo o que vai arrancar primeiro.', falas: monta('raff', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['RÁ!', 'GRÁ!', 'MORRE!', 'RASGA!', 'RRAH!', 'SANGRA!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Grito', ['EU ARRANCO A SUA CABEÇA!', 'QUEBRA A ESPINHA!', 'EXPLOOODE!', 'GRAAAAAH!']],
        ['contra', 'Fazendo um contra-ataque', 'Grito', ['ME DÁ ESSE BRAÇO!', 'NEM DOEU! AGORA É VOCÊ!', 'EU VOU TE COMER VIVO!']],
        ['vinganca', 'Explodindo para sair de um combo', 'Berro longo', ['EU VOU TE DESPEDAÇAAAR!', 'ME SOLTA, CADÁVEEER!']] ],
      'Poderes': [
        ['tiro', 'Soltando uma bola de energia rápida', CURTO, ['MORRE!', 'RÁ!', 'MAIS SANGUE!']],
        ['rajadas', 'Arremessando a esfera gigante', 'Grito', ['VIRA CARNE MOÍDA!', 'ENGOLE E EXPLODE!']],
        ['ki', 'Carregando energia', 'Força crescendo, uns 2 segundos', ['O SANGUE... SUBINDOOO!', 'GRRRRAAAAAAH!', ['Matar... MATAR... MATAAAR!', 'Cada um mais alto que o outro']]],
        ['raio_carga', 'Preparando o Canhão Aniquilador', 'Baixo, ameaçador e curto: a próxima fala emenda nela', ['Não vai sobrar corpo...', 'Fica parado e morre...']],
        ['raio_fogo', 'Soltando o Canhão Aniquilador', 'Berro longo', ['DESINTEGRAAAA!', 'NEM CINZA SOBRAAA!']],
        ['habilidade', 'Avançando para agarrar: Arrastão', 'Grito', ['EU VOU TE ESFOLAR!', 'VEM CÁ, CARNE!', 'A SUA CARA É MINHA!']],
        ['habilidade_acerto', 'Arrastando a cara do rival no chão', 'Grito', ['DEIXA A CARA NO CHÃO!', 'OLHA O RASTRO DE SANGUE!', 'AINDA TEM ROSTO?!']],
        ['choque', 'Disputando força, raio contra raio', 'Berro de esforço, uns 2 segundos', ['GRRRRRAAAAH! MORRE!', 'EU... TE... ESMAGO!']],
        ['furia', 'Com pouca vida, quando entra em Fúria', 'O berro mais descontrolado de todos, uns 2 segundos', ['AAAAAAAAARGH!', 'AGORA... NINGUÉM... SAI VIVO!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', 'Gemido curto, de raiva', ['Grr!', 'Ngh!', 'Argh!', 'Rrh!', 'MAIS! BATE MAIS!', 'Gah!']],
        ['dano_forte', 'Sendo arremessado', 'Urro de dor', ['GRAAAAH!', 'EU VOU BEBER O SEU SANGUE!', 'UAAARGH!', 'MALDITOOO!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Urro, aguentando no peito, 1 a 2 segundos', ['GRAAAAAH!', 'QUEIMA... E EU... NÃO MORRO!', 'RRRRRGH!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Explode para fora do gelo', ['RRRR... RAAAH!', 'AGORA EU QUEBRO VOCÊ IGUAL!']],
        ['vida_baixa', 'Com pouca vida', 'Grito ofegante', ['QUANTO MAIS EU SANGRO, MAIS EU MATO!', 'ARRANCA O MEU CORAÇÃO, QUE EU CONTINUO!']],
        ['derrota', 'Perdendo a luta', 'Fraco, sem ar', ['Eu volto do inferno... para te buscar...', 'O monstro... dormiu...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hrm!', 'Grr!', 'FRACO!']],
        ['esquiva', 'Desviando na hora certa', 'Grito curto', ['AQUI, CARNIÇA!', 'ERROU! MORREU!', 'ATRÁS!']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Meteoro Colossal', 'Grito', ['VAI MORRER TUDO QUE RESPIRA!', 'EU VOU MATAR ESTE PLANETA COM VOCÊ DENTRO!']],
        ['especial_acerto', 'Agarrando o rival na abertura', 'Grito de esforço, até 3 segundos', ['PEGUEI! VOU TE PLANTAR NA TERRA!']],
        ['especial_grito', 'Arremessando o meteoro', 'Berro longo, até 2 segundos', ['EXTERMÍNIOOOO!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Grito, com deboche', ['LEVANTA! AINDA TEM OSSO PRA QUEBRAR!', 'JÁ MORREU?! EU QUERO MAIS!', ['Eu escolho... primeiro as pernas.', 'Baixo e calmo. É a fala mais assustadora dele'], ['HAHAHAHA!', 'Gargalhada descontrolada, de monstro']]],
        ['vitoria', 'Ganhando a luta', 'Gargalhando', ['TRAZ MAIS UM! EU ESTOU COM FOME!', ['ISSO ERA UM CORPO!', 'Grito, com desprezo'], ['QUEM QUER MORRER AGORA?!', 'Grito, chamando todo mundo']]] ],
    }).concat(rivais('raff', {
      dedos: { entrada: ['Esse sorriso calmo... EU VOU ARRANCAR COM OS DENTES!', 'Começa baixo, termina gritando'], provocacao: ['CADÊ O SEU DEUS AGORA?!', 'Grito, deboche'], vitoria: ['ABRI O AÇO! TINHA TRIPA DENTRO!', 'Grito'] },
      marcao: { entrada: ['EU VOU RASGAR ESSA BOCA ATÉ A NUCA, MARCÃO!', 'Grito'], provocacao: ['RI SEM MANDÍBULA! RI!', 'Grito'], vitoria: ['ACABOU A RISADA! SOBROU O CRÂNIO!', 'Grito'] },
      boris: { entrada: ['Traz a espada... EU TE EMPALO NELA!', 'Começa baixo, termina gritando'], provocacao: ['CADÊ A SUA MÃO, ESPADACHIM?!', 'Grito, deboche'], vitoria: ['QUEBREI A ESPADA! E A COLUNA!', 'Grito'] },
      mario: { entrada: ['Fogo? EU APAGO PISANDO NO SEU PEITO!', 'Começa com desprezo, termina gritando'], provocacao: ['GRITA MAIS! O FOGO NÃO TE OUVE!', 'Grito, deboche'], vitoria: ['VIROU CARVÃO E SANGUE!', 'Grito'] },
      raff: { entrada: ['SÓ UM MONSTRO SAI DAQUI! E ELE VAI ESTAR DE BARRIGA CHEIA!', 'Grito'], provocacao: ['CÓPIA SANGRA IGUAL?! VAMOS VER!', 'Grito'], vitoria: ['SÓ EXISTE UM MONSTRO!', 'Grito'] },
      darkatos: { entrada: ['Sombra tem sangue? EU VOU DESCOBRIR!', 'Baixo e curioso, depois grito', 'raff_entrada'] } })) },

    { id: 'mario', nome: 'Mario Boros', jeito: 'Um fanático do fogo. Fala como pregador: bonito, sereno e sorrindo, e o que ele diz é horrível. Acredita que queimar você é um favor.', falas: monta('mario', {
      'Golpes': [
        ['ataque', 'Dando um golpe comum', CURTO, ['Hah!', 'Arde!', 'Hoh!', 'Queima!', 'Cinzas!', 'Hyah!']],
        ['forte', 'Dando o golpe final de uma sequência', 'Com força e brilho na voz', ['ARDE EM VIDA!', 'HAAAAH!', 'A CARNE É LENHA!', 'PARA A FOGUEIRA!']],
        ['contra', 'Fazendo um contra-ataque', 'Animado, firme', ['Você mesmo escolheu a fogueira.', 'Eu sinto o cheiro do seu medo.', 'Agora, a sua penitência!']],
        ['vinganca', 'Explodindo para sair de um combo', 'Gritando', ['O INFERNO SOU EU!', 'QUEIMEM TODOS!']] ],
      'Poderes': [
        ['tiro', 'Soltando uma chama rápida com a espada', CURTO, ['Fogo!', 'Hah!', 'Arda!']],
        ['rajadas', 'Soltando a fênix de fogo', 'Gritando, orgulhoso', ['DEVORA A CARNE, FÊNIX!', 'LEVA OS OLHOS DELE!']],
        ['ki', 'Carregando energia', 'Grito que vai crescendo, uns 2 segundos', ['Haaaaaaaah!', ['Respira... e sente a pele derreter.', 'Calmo, sorrindo, e cresce no fim'], 'MAIS ALTO! EU QUERO OUVIR GRITOS!']],
        ['raio_carga', 'Preparando o Dragão Carmesim', 'Baixo e concentrado, curto', ['Dragão... desperta com fome...', 'Eis a sua pira...']],
        ['raio_fogo', 'Soltando o Dragão Carmesim', 'Gritando e esticando a palavra', ['CARMESIIIM!', 'DEVORA ATÉ OS OSSOOOS!']],
        ['habilidade', 'Preparando o Passo da Brasa', 'Firme, com a mão na espada', ['Um passo, e você é cinza.', 'Ajoelha para o carrasco!', 'A lâmina já está em brasa.']],
        ['habilidade_acerto', 'Quando o corte pega, já do outro lado', 'Satisfeito', ['Que perfume tem a carne queimada!', 'O fogo entrou. Não sai mais.', 'Grita! É uma oração!']],
        ['choque', 'Disputando força, raio contra raio', 'Entre os dentes, fazendo força, uns 2 segundos', ['Hrrrngh... queima, pecador!', 'A sua alma... já é minha!']],
        ['furia', 'Com pouca vida, quando entra em Coração em Chamas', 'Grito de coragem, uns 2 segundos', ['O MEU CORAÇÃO É UMA FORNALHA!', 'EU QUEIMO, E VOCÊ QUEIMA COMIGO!']] ],
      'Sentindo dano': [
        ['dano', 'Apanhando de leve', CURTO, ['Ugh!', 'Hnf!', 'Gh!', 'Hah... dor!', 'Mais, irmão!', 'Argh!']],
        ['dano_forte', 'Sendo arremessado', 'Dor de verdade', ['AAAARGH!', 'ESTE SANGUE FERVE!', 'GUAAAH!', 'Hrrraah!']],
        ['dano_raio', 'Sendo atingido por um raio', 'Sofrido, aguentando com orgulho, 1 a 2 segundos', ['Aaaaargh!', 'A dor... é sagrada!', 'Hnnnngh!']],
        ['gelo', 'Quebrando o gelo que prendia ele', 'Tremendo, e depois animado', ['Brrr... ACENDE!', 'O gelo só adiou a sua cremação.']],
        ['vida_baixa', 'Com pouca vida', 'Ofegante, mas sorrindo', ['Um homem em chamas... não tem nada a perder!', 'Se eu for cinza... você será também!']],
        ['derrota', 'Perdendo a luta', 'Fraco, em paz', ['Espalha... as minhas cinzas...', 'Enfim... eu queimo...']] ],
      'Defesa': [
        ['defesa', 'Segurando um golpe na guarda', 'Som de esforço, bem curto', ['Hm!', 'Hoh!', 'Reze mais alto.']],
        ['esquiva', 'Desviando na hora certa', 'Rápido e animado', ['Só fumaça!', 'Quase, condenado!', 'Eu já estou atrás da pira.']] ],
      'Ultimate': [
        ['especial_inicio', 'Ativando o Purgatório Carmesim', 'Solene, com a espada erguida', ['Hoje o purgatório desce por você.', 'Confesse. Vai arder do mesmo jeito.']],
        ['especial_acerto', 'No corte final do Purgatório', 'Gritando, com tudo, até 3 segundos', ['PURGATÓRIO CARMESIIIM!']] ],
      'Fim da luta': [
        ['provocacao', 'Com o rival caído', 'Animado, sem maldade', ['Levante-se. A fogueira ainda está com fome.', 'Não chore. Lágrima não apaga nada.', 'Diga as suas últimas palavras, cinza.', ['Hahaha... que lindo você queimando.', 'Risada baixa e sincera, encantado']]],
        ['vitoria', 'Ganhando a luta', 'Nobre e sorridente', ['Do pó ao pó. Eu só apressei.', 'Guardem as cinzas numa caixa pequena.', 'Mais uma alma limpa pelo fogo.']] ],
    }).concat(rivais('mario', {
      dedos: { entrada: ['Até os deuses queimam, Dedos. Eu trouxe a lenha.', 'Sereno, sorrindo'], provocacao: ['O aço amolece... a carne, então...', 'Encantado'], vitoria: ['Um deus na minha fogueira. Que honra!', 'Reverente e doente'] },
      marcao: { entrada: ['Vou queimar a sua língua primeiro, Marcão. O silêncio é sagrado.', 'Sereno'], provocacao: ['Não ri mais? O fogo ensina.', 'Doce, cruel'], vitoria: ['O mal queima devagar. Eu fiquei para ver.', 'Sereno'] },
      boris: { entrada: ['Uma boa lâmina, Boris. Vou derreter na sua mão, com a mão junto.', 'Empolgado'], provocacao: ['O carrasco com medo do fogo? Que lindo.', 'Sorrindo'], vitoria: ['O raio passa. O fogo fica e come.', 'Solene'] },
      raff: { entrada: ['Toda fera teme o fogo, Raff. Venha aprender por quê.', 'Sereno'], provocacao: ['Grite, fera! Alimente a chama!', 'Exaltado'], vitoria: ['A fera virou fumaça. Respirem fundo.', 'Sereno'] },
      mario: { entrada: ['Dois carrascos, uma só pira. Deite-se primeiro, irmão.', 'Sorrindo'] },
      darkatos: { entrada: ['Vou acender a escuridão, e ela vai gritar.', 'Firme e solene', 'mario_entrada'] } })) },

    { id: 'narrador', nome: 'Narrador', jeito: 'Voz cavernosa, lenta e sem pena, como se já soubesse quem vai morrer.', falas: Object.entries({
      'Anúncios da luta': [['prontos', 'Antes da luta', 'Prontos?', 'Quase um sussurro, sinistro'], ['lutem', 'A luta começa', 'Lutem!', 'Gritando'], ['round_um', 'Começa o 1º round', 'Round um!'], ['round_dois', 'Começa o 2º round', 'Round dois!'], ['round_tres', 'Começa o 3º round', 'Round três!'], ['round_quatro', 'Começa o 4º round', 'Round quatro!'], ['round_final', 'Começa o round que decide a luta', 'Round final!', 'O mais dramático dos rounds'], ['tempo', 'O tempo do round acabou', 'Tempo esgotado!'], ['empate', 'As duas vidas terminaram iguais', 'Empate!'], ['ko', 'Alguém é nocauteado', 'Nocaute!', 'Como uma sentença de morte'], ['perfeito', 'Alguém ganha sem perder vida', 'Vitória impecável!', 'Devagar, com prazer']],
      'Nomes na escolha': [['dedos', 'Alguém escolhe o Dedos', 'Dedos!'], ['marcao', 'Alguém escolhe o Marcão', 'Marcão do Mal!'], ['boris', 'Alguém escolhe o Boris', 'Boris!'], ['raff', 'Alguém escolhe o Raff', 'Raff!'], ['mario', 'Alguém escolhe o Mario', 'Mario Boros!']],
      'Quem venceu': [['vence_dedos', 'O Dedos ganha', 'Dedos vence!'], ['vence_marcao', 'O Marcão ganha', 'Marcão do Mal vence!'], ['vence_boris', 'O Boris ganha', 'Boris vence!'], ['vence_raff', 'O Raff ganha', 'Raff vence!'], ['vence_mario', 'O Mario ganha', 'Mario Boros vence!']],
      'Ultimates': [['ultimate', 'O Ultimate acaba com a luta', 'Ultimate!', 'Gritando, o mais alto de todos'], ['ult_sem_escolha', 'Ultimate do Dedos', 'Sem Escolha!'], ['ult_dedos', 'Ultimate do Dedos transformado', 'Fim do Mundo!'], ['ult_marcao', 'Ultimate do Marcão', 'Dragão do Oitavo Portão!'], ['ult_olhar_negro', 'Ultimate do Boris', 'Olhar Negro!'], ['ult_tengai', 'Ultimate do Boris transformado', 'Tengai Shinsei!'], ['ult_raff', 'Ultimate do Raff', 'Galáxia Apagada!'], ['ult_mario', 'Ultimate do Mario', 'Purgatório Carmesim!']],
    }).flatMap(([grupo, L]) => L.map(([evento, quando, texto, como]) => ({ grupo, evento, arquivo: 'narrador_' + evento, quando, texto, como: como || 'Grave e sinistro, arrastando a palavra' }))) },
  ];
})();
