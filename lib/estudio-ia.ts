// Estúdio: o que pode ir ao Gemini e como pedir. Puro (sem rede), para testar com node.
// Pode: letra, acordes, título, o áudio de uma fita (para transcrever) e as mensagens do WhatsApp que a pessoa deixou marcadas ao importar, sempre a pedido.
// Nunca: pessoas, Diário, Finanças, áudio de mix/master nem nada do Mural. O que volta é rascunho.
import { rimamPerfeito, rimamToante, terminacao } from './rimas.ts'

export type OrigemEstudio = 'letra' | 'acordes' | 'titulo' | 'palavra' | 'fita' | 'mix' | 'master' | 'pessoa' | 'diario' | 'financas' | 'mural' | 'anotacao' | 'documento' | 'whats'
const PODE: ReadonlySet<string> = new Set(['letra', 'acordes', 'titulo', 'palavra', 'fita', 'whats'])
export const podeIrAoGemini = (o: string) => PODE.has(o)

export type Trecho = { origem: string; texto: string }
const LIMITE = 12000

/** Só o que pode sair, cortado no limite. Origem proibida dá erro (nunca passa calada). */
export function trechosSeguros(trechos: Trecho[]): Trecho[] {
  const proibido = trechos.find(t => !podeIrAoGemini(t.origem))
  if (proibido) throw new Error(`"${proibido.origem}" não vai para a IA.`)
  const out: Trecho[] = []
  let total = 0
  for (const t of trechos) {
    const texto = String(t.texto ?? '').trim()
    if (!texto) continue
    const cabe = texto.slice(0, Math.max(0, LIMITE - total))
    if (!cabe) break
    total += cabe.length
    out.push({ origem: t.origem, texto: cabe })
  }
  return out
}

/** "Rimas com sentido": palavras que rimam com a escolhida e cabem no tema da letra. */
export function pedidoRimas(palavra: string, trechos: Trecho[]) {
  const seguros = trechosSeguros([{ origem: 'palavra', texto: palavra }, ...trechos])
  const contexto = seguros.filter(t => t.origem !== 'palavra').map(t => `[${t.origem}]\n${t.texto}`).join('\n\n')
  return `Você ajuda um compositor brasileiro. Sugira até 16 palavras ou expressões curtas em português do Brasil que rimem com "${seguros[0]?.texto ?? ''}" (rima perfeita ou toante) e que façam sentido com o tema e o clima da letra abaixo. Prefira palavras do dia a dia, nada rebuscado. Não repita a própria palavra.
Responda só um objeto JSON {"rimas": [{"palavra": "...", "porque": "frase curta de por que combina"}]}.

${contexto || '(sem letra ainda)'}`
}

export type RimaIA = { palavra: string; porque: string; tipo: 'perfeita' | 'toante' | null }

/** Lê a resposta com desconfiança: só texto curto, sem repetir, marcando se rima mesmo. */
export function lerRimasIA(palavra: string, r: unknown): RimaIA[] {
  const lista = (r as { rimas?: unknown })?.rimas
  if (!Array.isArray(lista)) return []
  const visto = new Set([palavra.trim().toLowerCase()])
  const out: RimaIA[] = []
  for (const x of lista) {
    const p = String((x as { palavra?: unknown })?.palavra ?? '').trim().slice(0, 40)
    if (!p || visto.has(p.toLowerCase()) || !terminacao(p.split(/\s+/).pop() ?? '')) continue
    visto.add(p.toLowerCase())
    const ultima = p.split(/\s+/).pop()!
    const tipo = rimamPerfeito(palavra, ultima) ? 'perfeita' : rimamToante(palavra, ultima) ? 'toante' : null
    out.push({ palavra: p, porque: String((x as { porque?: unknown })?.porque ?? '').trim().slice(0, 140), tipo })
    if (out.length >= 16) break
  }
  return out.sort((a, b) => ord(a.tipo) - ord(b.tipo))
}
const ord = (t: RimaIA['tipo']) => t === 'perfeita' ? 0 : t === 'toante' ? 1 : 2

/** Transcrever a letra cantada de uma fita: o áudio vai junto (só a fita, a pedido). Rascunho, nunca vira letra sozinho. */
export function pedidoTranscricao(origem: string) {
  if (origem !== 'fita' || !podeIrAoGemini(origem)) throw new Error(`"${origem}" não vai para a IA.`)
  return `Este áudio é uma ideia musical gravada no celular por um compositor brasileiro (voz, às vezes com teclado ou beat).
Transcreva só o que é CANTADO ou falado como letra, em português do Brasil, uma linha por frase cantada.
Não invente palavras: onde não der para entender, escreva (?) no lugar. Cantarolado sem palavra (lá-lá, hm) vira (cantarolado).
Não comente, não corrija a letra, não ponha títulos.
Responda só um objeto JSON {"letra": "linha 1\\nlinha 2"}. Se não houver letra, {"letra": ""}.`
}

/** Lê a transcrição com desconfiança: só texto, sem marcação, no máximo 4000 caracteres. */
export function lerTranscricao(r: unknown): string {
  const t = String((r as { letra?: unknown })?.letra ?? '')
  return t.replace(/\r/g, '').replace(/[<>]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000)
}

/** Até quanto o áudio vai junto no pedido (o Gemini aceita 20 MB por pedido, e o base64 engorda um terço). */
export const MAX_AUDIO_IA = 14 * 1024 * 1024
/** O tipo que o Gemini entende para cada áudio de fita (m4a do iPhone vai como audio/mp4; webm do Chrome, como vídeo). */
export function mimeParaGemini(mime: string) {
  const t = mime.split(';')[0].trim().toLowerCase()
  if (/webm/.test(t)) return 'video/webm'
  if (/mp4|m4a|x-m4a/.test(t)) return 'audio/mp4'
  if (/opus|ogg/.test(t)) return 'audio/ogg'
  if (/mpeg|mp3/.test(t)) return 'audio/mp3'
  if (/wav/.test(t)) return 'audio/wav'
  if (/aac|flac|aiff/.test(t)) return t
  return 'audio/mp4'
}
