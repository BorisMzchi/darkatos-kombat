# Darkatos Kombat

Jogo de luta 3D com os amigos como personagens: Dedos, Marcão do Mal e Boris. Roda no navegador.

## Jogar

Você precisa do [Git](https://git-scm.com/downloads) e do [Python 3](https://www.python.org/downloads/).

```bash
git clone https://github.com/BorisMzchi/darkatos-kombat.git
cd darkatos-kombat
python3 servir.py
```

No Windows, a última linha é `py servir.py`. Abrir o `index.html` com dois cliques não funciona.

## Contribuir

1. Antes de começar, pegue as novidades: `git checkout main` e `git pull`.
2. Crie um ramo para a sua mudança: `git checkout -b minha-mudanca`.
3. Mude, jogue uma luta para testar e veja se o console do navegador (F12) não mostra erros.
4. Envie: `git add -A`, `git commit -m "o que mudou"` e `git push -u origin minha-mudanca`.
5. Abra um pull request no GitHub.

Mudanças pequenas são mais fáceis de juntar. Os modelos `.glb` e os áudios não se misturam: se duas pessoas mudarem o mesmo arquivo, só uma versão fica. Avise antes de mexer neles.

| Quero mudar | Onde |
|---|---|
| Personagem, atributos, cor | `src/personagens.js` |
| Golpes e combos | `src/golpes.js` |
| Dano, ki, velocidade | topo de `src/lutador.js` |
| Falas | `src/falas.js` e áudios em `vozes/` |
| Efeitos sonoros e músicas | `sons/`, `musicas/`, `src/som.js` |
| Cenário | `src/arena.js`, `src/cenario.js` |

Controles, como criar um personagem novo, dublagem e o resto dos arquivos estão no [LEIAME.md](LEIAME.md). Algumas ferramentas da pasta `ferramentas/` dependem de programas que só existem no computador do Boris; o jogo não precisa delas.
