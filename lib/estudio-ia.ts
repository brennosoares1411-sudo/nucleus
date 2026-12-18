// Estúdio: o que pode ir ao Gemini e como pedir. Puro (sem rede), para testar com node.
// Pode: letra, acordes, título e o áudio de uma fita (para transcrever), sempre a pedido.
// Nunca: pessoas, Diário, Finanças, áudio de mix/master nem nada do Mural. O que volta é rascunho.
import { rimamPerfeito, rimamToante, terminacao } from './rimas.ts'

export type OrigemEstudio = 'letra' | 'acordes' | 'titulo' | 'palavra' | 'fita' | 'mix' | 'master' | 'pessoa' | 'diario' | 'financas' | 'mural' | 'anotacao' | 'documento'
const PODE: ReadonlySet<string> = new Set(['letra', 'acordes', 'titulo', 'palavra', 'fita'])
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
