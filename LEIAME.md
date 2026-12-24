# Darkatos Kombat

Jogo de luta 3D em arena, com voo, ki e raios. Roda no navegador, sem instalar nada.

## Jogar

```bash
./jogar.sh          # Linux
python3 servir.py   # Windows (py servir.py), Mac ou Linux
```

Abrir o `index.html` com dois cliques não funciona: o navegador bloqueia os módulos. Use o comando acima.
`http://localhost:8124/?demo` mostra computador contra computador.

Há dois esquemas de controle, no estilo Sparking! ZERO. Troque em **Controles** ou na pausa: **Padrão** ou **Clássico**.

**DualSense e DualShock 4** funcionam direto no Chrome e no Edge, por cabo ou Bluetooth, sem programa extra: ligue o controle e aperte um botão. Os ícones da tela seguem o aparelho em uso, na hora: PlayStation, Xbox ou teclado. Com dois controles ligados, vale o último que foi mexido. Outras marcas aparecem como Xbox. No PlayStation, os botões são (A = ✕, B = ○, X = □, Y = △, LB/RB = L1/R1, LT/RT = L2/R2, Menu = Options, View = Create). Se o controle também mexer o mouse ou apertar teclas, feche a Steam: ela pode usar controles de PlayStation como mouse e teclado na área de trabalho.

| Ação | Teclado | Xbox Padrão | Xbox Clássico |
|---|---|---|---|
| Mover / câmera | W A S D / – | Analógicos esquerdo / direito | igual |
| Ataque (segurado = esmagador; cima = alto, baixo = baixo) | J | X | X |
| Chute (segurado = esmagador; cima = alto, baixo = baixo) | N | B | B |
| Rajada de ki (segurada: Dedos = laser contínuo dos olhos, que acaba e recarrega, Marcão = várias seguidas, Boris = bola de fogo gigante) | K | Y | Y |
| Passo (segurado = corrida) | Shift | A | A |
| Defesa (cima = alta, baixo = baixa) | L | RB | LB |
| Percepção (segurar) | H | apertar o analógico esquerdo | igual |
| Subir / descer | Espaço / C | LB / LT | RB / RT |
| Carregar ki | U | RT | LT |
| Raio especial (3 barras) | I | RT + Y | LT + Y |
| **Ataque especial com cena (5 barras, 1 por round)** | P | RT + B | LT + B |
| Habilidade (2 estoques): Sopro Congelante, Agarrão ou Passo do Trovão | O | RT + X | LT + X |
| Dragon Dash | U + Shift | RT + A | LT + A |
| Z Burst Dash (1 barra) | U + Shift Shift | RT + A A | LT + A A |
| Investida Desaparecedora (1 barra, espera de 4 s) | J + Shift | X + A | X + A |
| Z Counter (defesa no instante do golpe) | L | RB | LB |
| Super Contra-ataque (apanhando, na hora do golpe) | W + J | ↑ + X | ↑ + X |
| Vingança (apanhando, 2 estoques) | F | apertar o analógico direito | igual |
| Pausa / som | Esc / M (o M só vale fora da luta) | Menu (☰) | igual |
| Lista de combos (pausa a luta) | Tab | direcional ↑ | igual |
| Recomeçar (só no Treino) | R | View (⧉) | igual |

**Rounds e tempo:** depois de escolher os lutadores, a tela "Prepare a luta" define o número de rounds (1, melhor de 3 ou melhor de 5), o tempo de cada um (30, 60, 99 segundos, 3 minutos ou sem limite) e a música de fundo. As escolhas ficam salvas. Quando o tempo acaba, vence o round quem tem mais vida; com vidas iguais, o round se repete. O relógio para durante as cenas. No Treino não há rounds nem tempo.

**Especial e ultimate:** cada lutador tem um ataque especial por round ("ESPECIAL" fica riscado no placar depois de usado), mesmo que ele erre. O ultimate (cena final) só acontece quando o especial mata no round que fecha a luta para quem ataca, por exemplo com 1 a 0 ou 1 a 1 na melhor de 3. Nos outros rounds, o especial que mata termina em K.O. comum.

**Ataque especial:** com o ki cheio, o lutador carrega, avança e, se acertar, começa a cena (Dedos: Fúria de Aço; Marcão do Mal: Final Flash; Boris: Tempestade Final). Defender ou desviar do avanço evita a cena.

**Sequências:** cada lutador tem 13 combos no chão e mais alguns no ar, misturando soco, chute e ki. Fora da lista, soco e chute se misturam livremente em até 5 golpes. O agarrão do Marcão passa pela defesa; para escapar, aperte ataque várias vezes ou desvie com o passo.

**Boris** luta de mão aberta e chutes com a espada guardada; os golpes fortes sacam a espada. O Passo do Trovão atravessa o rival e corta depois; passa em parte pela defesa, mas a direção trava no início, então o passo para o lado escapa.

O ki tem 5 barras. Os losangos embaixo dele são os estoques de habilidade, que enchem sozinhos.

**Treino:** na tela de escolha, mude a dificuldade para "Treino" (Q e E, ou LB e RB). O rival fica parado, ninguém é nocauteado, o ki volta rápido e a vida enche sozinha.

## Torre

No menu principal, escolha "Torre", o seu lutador e uma das três torres: Novato (4 lutas), Guerreiro (6) ou Campeão (8). Cada vitória sobe um andar e o computador vai ficando mais forte. Quem perde tenta o mesmo andar de novo. A subida fica salva no navegador.

No topo está o chefão, Darkatos: a sombra do lutador que você escolheu, maior e com os mesmos golpes. Andares, dificuldade e força do chefão ficam em `TORRES`, em `src/torre.js`; a aparência fica em `chefao` (mesmo arquivo) e em `ensombrar` (`src/modelo.js`). `bate` é a força dele e `couro`, quanto do seu dano ele sente.

## Dois jogadores no mesmo PC

No menu principal, escolha "2 Jogadores". A tela se divide: J1 à esquerda, J2 à direita. Nos especiais, na disputa de raios e no K.O., ela vira uma só.

Em "Quem usa o quê", antes da luta, dá para escolher dois controles, teclado e controle, ou os dois no teclado. O controle só aparece depois que alguém aperta um botão dele.

| Os dois no teclado | Jogador 1 | Jogador 2 (teclado numérico, com Num Lock ligado) |
|---|---|---|
| Mover | W A S D | Setas |
| Soco, chute, ki | J, N, K | 1, 2, 3 |
| Passo | V ou Shift | 0 |
| Defesa | L | 4 |
| Carregar ki | U | 5 |
| Raio especial | I | 6 |
| Habilidade | O | 7 |
| Percepção | H | 8 |
| Ataque especial | P | 9 |
| Subir e descer | Espaço e C | + e Enter |
| Vingança | F | vírgula (Del) |

As teclas ficam em `src/entrada.js` (`TECLAS_J1` e `TECLAS_J2`). As câmeras e a divisão da tela ficam em `src/main.js` (`vistas`, `dividir` e `desenharLuta`).

## Colocar um amigo com modelo 3D

1. Gere o modelo na IA em **corpo inteiro, em pose T ou A**, com braços longe do corpo e mãos vazias.
2. Aplique o **rig automático** da ferramenta (ou suba o modelo no Mixamo). Sem esqueleto, o modelo entra no jogo, mas se mexe como estátua.
3. Exporte em **.glb**, com texturas de até 2048 px e, de preferência, até uns 30 mil triângulos. Não precisa de animações: os golpes são do jogo.
4. Na tela de escolha, clique em **Testar um .glb** para ver na hora.
5. Para deixar fixo, copie o arquivo para `modelos/` e edite `src/personagens.js`:

```js
{
  id: 'duda', nome: 'Duda', estilo: 'Veloz', modelo: 'modelos/duda.glb', giro: 0,
  altura: 1.75, forca: 0.95, velocidade: 1.1, energia: 1,
  raio: 'Atraso Supremo', cor: '#ff5a2a',
  visual: { /* boneco reserva, usado se o .glb falhar */ },
}
```

### Modelo pesado ou sem esqueleto

Modelos de IA costumam vir com milhões de triângulos. Para deixar leve e depois pôr o esqueleto (pose A ou T):

```bash
cd ~/luta-amigos/ferramentas
node --max-old-space-size=8000 reduzir.mjs ~/Downloads/modelo.glb /tmp/leve.glb
python3 ~/jjk-fangame/tools/autorig/autorig.py /tmp/leve.glb ../modelos/duda.glb
```

Para fechar as mãos em punho (melhor para socar), rode ainda `node punhos.mjs ../modelos/duda.glb ../modelos/duda2.glb`.

Se o rosto ficar com sombra em pedaços ou riscos, reduza de novo guardando o detalhe dele: `node --max-old-space-size=9000 reduzir.mjs entrada.glb saida.glb 60000 2048 0.845`. O último número é a altura do queixo dividida pela altura total. O Boris foi feito assim.

Depois do esqueleto, prenda o rosto ao osso da cabeça, senão a boca e o queixo ficam para trás quando ela vira e a cara entorta: `node rosto.mjs entrada.glb saida.glb 0.848` (o número é a altura do queixo dividida pela altura total). Os três lutadores passaram por isso.

Se a boca vier borrada da textura, `node boca.mjs entrada.glb saida.glb` limpa a região e desenha uma boca nítida por cima (medidas feitas para o Boris). É o último passo, depois do esqueleto.

**Textura realista (último passo):** `python3 detalhe.py original.glb modelos/fulano.glb saida.glb` (precisa de `numpy` e `opencv-python`). Ele leva para o modelo leve o relevo da malha original, a sombra das dobras e o tipo de material (pele, cabelo, metal, tecido). Guarde o `.glb` original da IA até fazer isso: sem ele o lutador entra só com a cor. O material fica em `real()`, no `src/modelo.js`. Rode sempre a partir do modelo sem os mapas, senão a cor é escurecida duas vezes. O script também limpa a pele do rosto; `labio=y` protege a boca (altura em milésimos do corpo: Dedos 871, Marcão 858) e `boca=877.4,1.5,18,3.9,3.7` pinta os lábios do Boris por cima da forma esculpida (com isso o `boca.mjs` não é mais necessário).

Se pontas das mãos ou dos pés esticarem nos golpes, rode `node pesos.mjs entrada.glb saida.glb`.

Se o autorig parar com "junta ... fora da mao", use `PYTHONPATH=~/jjk-fangame/tools/autorig python3 ferramentas/autorig_mao.py entrada.glb saida.glb`, que trata a mão como uma peça só.

Poderes especiais, como raio pelos olhos e sopro congelante, ficam no campo `poderes` do elenco.

As ferramentas dependem da pasta `~/jjk-fangame`. Gere o modelo sem capa e use `capa: { cor: '#222', comprimento: 1.2 }` no elenco.

Se o personagem nascer de costas, use `giro: 180`. Não use Draco nem Meshopt (compressão) na exportação: o jogo não lê.

## Dublagem

O roteiro com as falas e os nomes dos arquivos está em `vozes/roteiro-dublagem.pdf`. Ponha os áudios em `vozes/dedos/`, `vozes/marcao/`, `vozes/boris/` e `vozes/narrador/` e recarregue a página. As falas ficam em `src/falas.js`; depois de mudar, rode `node ferramentas/roteiro.mjs` para refazer o PDF.

Os amigos podem gravar pela página https://claude.ai/artifact/3DW6N9L3JYXiphz6yU1Tjb (código em `dublagem/`). Ela já corta o silêncio e dá o nome certo; o botão de baixar gera um zip para extrair dentro desta pasta. Se mudar as falas, rode também `node ferramentas/dublagem.mjs` (só entram as falas que ainda não têm gravação; `--todas` inclui todas) e atualize a página.

**Falas por rival:** `<lutador>_<evento>_<rival>.wav` só toca contra aquele adversário (ex.: `boris_vitoria_dedos.wav`). Existem para `entrada`, `vitoria`, `provocacao` e o `especial_acerto` do Marcão contra o Boris; ficam nos blocos `para(...)` do `src/falas.js`, e `PUXA` diz quem começa a conversa de cada dupla. Sem gravação, a entrada aparece só com legenda e os outros momentos usam a fala comum.

As falas do narrador já estão prontas em `vozes/narrador/`, na mesma voz da seleção de personagens. A voz do narrador é a gravação do Boris (`guardados/narrador.mp3` e `guardados/narrador_rounds.mp3`), cortada por `ferramentas/cortar_narrador.py`. `node ferramentas/narrador.mjs` gera com voz sintética só o que faltar, por exemplo o nome de um lutador novo.

As gravações originais dos amigos ficam em `guardados/dublagem-original/`. As que o jogo usa têm o volume nivelado: `python3 ferramentas/nivelar.py pasta_original vozes/marcao`.

## Onde mexer

| Arquivo | O que tem |
|---|---|
| `src/personagens.js` | Elenco: nome, atributos, cor, modelo |
| `src/lutador.js` | Regras e números de dano, ki e velocidade (no topo) |
| `src/modelo.js` | Poses dos golpes, boneco por código, adaptação de `.glb` |
| `src/finais.js` | Cenas finais (ultimate): tocam quando o ataque especial mata o rival no round que fecha a luta (Dedos: Fim do Mundo; Boris: Noite sem Lua; Marcão: Último Pôr do Sol) |
| `src/vitrine.js` | O fundo do menu principal: noite, lutador no meio e rosto gigante; a dupla troca a cada 9 s |
| `src/astros.js` | A lua e o sol das cenas finais |
| `src/terra.js` | O planeta Terra que racha e explode |
| `src/energia.js` | Raios, tiros, laser, aura, fogo, explosões, fagulhas e ondas de choque. As cores saem de `paleta`, a partir da cor de cada lutador |
| `src/pos.js` | Imagem final: clarão das luzes fortes (`FORCA` e `LIMIAR`, no topo) e ar entortado pelo calor |
| `src/fogo.js` | Bolas de fogo do Boris (campo `fogo` em `poderes`) |
| `src/fera.js` | Dragão de raios do especial Tempestade Final |
| `src/espada.js` | Espada, bainha, óculos e rastro do corte (campos `espada` e `oculos` do elenco) |
| `src/movimento.js` | Naturalidade dos movimentos: golpe em cadeia (quadril, tronco, braço, punho), baque de quem apanha, pés presos no chão, coluna e ombros |
| `src/golpes.js` | Golpes e sequências de cada lutador; `PESO`, no topo, é o tempo extra de preparação e volta dos golpes |
| `src/especial.js` | Cenas dos ataques especiais (campo `especial` do elenco) |
| `src/animacoes.json` | Animações prontas, geradas por `ferramentas/animacoes.mjs` |
| `vozes/` | Narrador dizendo o nome de cada lutador (campo `voz` do elenco) |
| `guardados/` | Elenco antigo, com Kael, Brasa, Tonelada e Faísca |
| `src/temas.js` | Músicas da escolha, da entrada, do especial e do ultimate (campos `musicaEscolha`, `musicaEntrada`, `musicaEspecial` e `musicaUltimate` do elenco), com os áudios de `musicas/` |
| `src/ia.js` | Rival do computador e dificuldades |
| `src/arena.js`, `src/efeitos.js`, `src/som.js` | Cenário, efeitos e sons |
| `src/cenario.js` | Materiais realistas (chão, pedra, mar, capim, destroços), com as fotos de `texturas/` (origens em `texturas/CREDITOS.md`) |
| `src/main.js` | Menu, câmera, placar e laço do jogo |

## Créditos

Animações de corrida, socos, quedas e postura: Universal Animation Library 1 e 2, de Quaternius (CC0). O jab do Dedos, o chute alto do Marcão e o chute de calcanhar do Boris vêm dos movimentos prontos do Tripo Studio (`box_01`, `front_kick_01` e `front_kick_02`). Os outros chutes, o voo e as cenas foram feitos para o jogo.

## Combos

Durante um golpe que acertou, o próximo botão escolhe o caminho: `s` = soco, `f` = cima + soco, `t` = baixo + soco, `c` = chute, `u` = cima + chute, `b` = baixo + chute, `k` = ki, `h` = habilidade. Os combos de cada lutador ficam em `ESTILOS`, no `src/golpes.js`, no formato `[nome, comandos, golpes]`. Combos com o mesmo começo precisam usar os mesmos golpes nele (o jogo avisa no console se não usarem). A lista só aparece na pausa, nunca durante a luta, com os botões do teclado ou do controle. Ela é feita a partir daí, então um combo novo entra sozinho. O computador também usa esses combos.

O gasto do laser do Dedos fica em `REGRAS`, no `src/lutador.js`: `laserKi` (ki por segundo) e `laserMin` (ki mínimo para começar).

## Efeitos sonoros

As músicas tema ficam em `musicas/` e são ligadas ao lutador pelo campo `tema`, em `src/personagens.js`. O tema só toca nas cenas do lutador: fala de entrada, ataque especial, ultimate e vitória. **Música de fundo:** qualquer outro áudio colocado em `musicas/` (mp3, ogg, wav...) aparece sozinho na tela "Prepare a luta", com o nome do arquivo. "Sorteada" escolhe uma por luta.

**Música da escolha:** toca na tela de escolha com o lutador selecionado, até outro ser selecionado, e volta na entrada dele antes da luta, se ele não tiver `tema` nem música de entrada. O áudio é `musicas/escolha_<id>.mp3`, e o campo do elenco é `musicaEscolha: { inicio: 0 }`, com o segundo da música em que ela começa.

**Música de entrada:** toca na fala de entrada do lutador antes da luta. O áudio é `musicas/entrada_<id>.mp3`, e o campo do elenco é `musicaEntrada: { inicio: 0 }`.

**Música do ultimate:** toca na cena final, a do golpe que fecha a luta, e segue mais baixa na tela de resultado. O áudio é `musicas/ultimate_<id>.mp3`, e o campo do elenco é `musicaUltimate: { inicio: 0 }`.

O Boris tem as três (escolha, entrada e ultimate), em arquivos já cortados e com o volume igualado ao das do Dedos (-18,7 LUFS). Sem o arquivo, fica o som de sempre.

**Música do especial:** toca durante a cena do ataque especial, no lugar do tema, e some aos poucos quando ela acaba. Se o golpe matar, segue pela cena final. Ponha o áudio em `musicas/especial_<id>.mp3` (ex.: `musicas/especial_dedos.mp3`; também vale .ogg, .wav e .m4a) e ajuste o campo `musicaEspecial` do elenco: `inicio` é o segundo da música em que ela começa (1:40 = 100) e `trecho` é a parte da cena em que ela entra, contando do 0 (no Dedos, 0 é o soco que abre a cena, 4 é quando os olhos acendem e 6 é a explosão). O campo opcional `batida` prende um segundo da música ao começo de um trecho da cena. Se o arquivo já estiver cortado, mais curto que `inicio`, ele toca do começo.

Os efeitos ficam em `sons/`: parte são gravações em domínio público (CC0) e parte são áudios enviados pelo Boris, recortados (os originais estão em `guardados/`, e os direitos deles não foram verificados). A lista de origens está em `sons/CREDITOS.md`. Para trocar um, substitua o arquivo de mesmo nome (`punho_1.ogg`, `punho_2.ogg`...). O jogo sorteia uma versão a cada vez; a quantidade de versões fica em `SONS`, no `src/som.js`. As misturas são feitas por `ferramentas/sons.py`.

**Equilíbrio do som:** a constante `MIX`, no topo do `src/som.js`, define o peso de efeitos, vozes e música, antes dos volumes das Opções. Cada grupo tem o próprio compressor, então uma explosão não abaixa a música, e a música abaixa um pouco enquanto alguém fala.
