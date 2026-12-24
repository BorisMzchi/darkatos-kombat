// Músicas próprias de cada lutador, além do tema de luta:
//   escolha:  toca na tela de escolha com ele selecionado, até outro ser selecionado, e na entrada dele antes da luta, se não houver "tema" (campo "musicaEscolha" do elenco)
//   entrada:  toca na fala de entrada dele antes da luta, no lugar da de escolha e do "tema" (campo "musicaEntrada")
//   especial: toca na cena do ataque especial e some quando ela acaba (campo "musicaEspecial")
//   ultimate: toca na cena final, a que fecha a luta, e segue na tela de resultado (campo "musicaUltimate")
// O áudio é musicas/<escolha, entrada, especial ou ultimate>_<id>.<mp3, ogg, wav, m4a...>. Sem o arquivo, fica o som de sempre.
import { musica, listarMusicas } from './som.js';

const temas = {}, CAMPO = { escolha: 'musicaEscolha', entrada: 'musicaEntrada', especial: 'musicaEspecial', ultimate: 'musicaUltimate' };
const lista = listarMusicas().then((L) => Object.fromEntries(L.map((u) => [u.slice(8).replace(/\.[^.]+$/, '').toLowerCase(), u]))); // nome sem extensão -> arquivo

/** deixa a música carregada. tipo: 'escolha', 'entrada', 'especial' ou 'ultimate' */
export async function prepararMusica(tipo, cfg) {
  const n = `${tipo}_${cfg.id}`, op = cfg[CAMPO[tipo]]; if (!op || temas[n]) return; const T = temas[n] = { inicio: op.inicio || 0 }, u = (await lista)[n];
  if (!u) return console.info(`Sem musicas/${n}.mp3: fica o som de sempre`);
  // vai inteiro para a memória: o servir.py não deixa pular para o meio de um arquivo
  try { const r = await fetch(u); if (!r.ok) throw 0; const url = URL.createObjectURL(await r.blob()), a = new Audio(); await new Promise((ok, erro) => { a.onloadedmetadata = ok; a.onerror = erro; a.src = url; }); if (a.duration <= T.inicio) T.inicio = 0; T.url = url; } catch { console.warn('Não consegui abrir a música', u); } // arquivo já cortado: toca do começo
}
/** chamada a cada quadro enquanto a música vale; devolve false se não há áudio ou se ele já acabou (só a do especial não repete). volta = recomeçar */
export function tocarMusica(tipo, cfg, nivel, volta = false) { const T = temas[`${tipo}_${cfg.id}`]; return !!T?.url && !musica(T.url, nivel, false, { inicio: T.inicio, volta, unica: tipo === 'especial' }); }
