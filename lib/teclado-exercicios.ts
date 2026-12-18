// Sala de teclado · T6: os quatro exercícios (ler notas, campo harmônico, inversões, escalas). Sem banco: placar da sessão.
// `rnd` entra de fora para o teste ser determinístico. Puro: roda em `node lib/teclado-exercicios.check.ts`.
import { campo, lerAcorde, nomeDe, notasDe } from './teoria.ts'

export type Rnd = () => number
const um = <T>(xs: readonly T[], rnd: Rnd) => xs[Math.floor(rnd() * xs.length) % xs.length]
const mod = (n: number) => ((n % 12) + 12) % 12
const BRANCAS = [0, 2, 4, 5, 7, 9, 11]
export const TONS_EX = ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Am', 'Em', 'Dm', 'Bm']

// ---------- ler notas ----------
/** Nota natural na pauta e nas primeiras linhas suplementares. Sol: Dó4–Lá5. Fá: Mi2–Dó4. */
export function notaLeitura(clave: 'sol' | 'fa', rnd: Rnd, antes?: number): number {
  const [lo, hi] = clave === 'sol' ? [60, 81] : [40, 60]
  const ns: number[] = []
  for (let n = lo; n <= hi; n++) if (BRANCAS.includes(mod(n)) && n !== antes) ns.push(n)
  return um(ns, rnd)
}
export const confereLeitura = (alvo: number, tocada: number) => mod(alvo) === mod(tocada)

// ---------- campo harmônico ----------
export type PerguntaCampo = { tom: string; texto: string; opcoes: string[]; certo: string }
/** "Qual é o V de G?" (escolhe o acorde) ou "Em G, Em é qual grau?" (escolhe o grau). */
export function perguntaCampo(rnd: Rnd, tons: readonly string[] = TONS_EX): PerguntaCampo {
  const tom = um(tons, rnd), c = campo(tom), g = c[Math.floor(rnd() * 7) % 7]
  return rnd() < 0.5
    ? { tom, texto: `Qual é o ${g.grau} de ${tom}?`, opcoes: c.map(x => x.acorde), certo: g.acorde }
    : { tom, texto: `Em ${tom}, ${g.acorde} é qual grau?`, opcoes: c.map(x => x.grau), certo: g.grau }
}

// ---------- inversões ----------
export type PerguntaInversao = { acorde: string; inv: 0 | 1 | 2; pcs: number[]; baixo: number }
export const NOME_INV = ['estado fundamental', '1ª inversão (a terça no baixo)', '2ª inversão (a quinta no baixo)']
export function perguntaInversao(rnd: Rnd, antes?: string): PerguntaInversao {
  let acorde = ''
  do { acorde = nomeDe(Math.floor(rnd() * 12) % 12, rnd() < 0.4) + (rnd() < 0.5 ? '' : 'm') } while (acorde === antes)
  const pcs = notasDe(lerAcorde(acorde)!), inv = (Math.floor(rnd() * 3) % 3) as 0 | 1 | 2
  return { acorde, inv, pcs, baixo: pcs[inv] }
}
/** null enquanto não há três notas diferentes; depois, certo se são as do acorde e a mais grave é a pedida. */
export function confereInversao(q: PerguntaInversao, tocadas: number[]): boolean | null {
  const unicas = [...new Set(tocadas)]
  if (new Set(unicas.map(mod)).size < 3) return null
  const grave = Math.min(...unicas)
  return unicas.every(n => q.pcs.includes(mod(n))) && q.pcs.every(p => unicas.some(n => mod(n) === p)) && mod(grave) === q.baixo
}
/** As três notas da resposta, a partir do Dó central. */
export function respostaInversao(q: PerguntaInversao): number[] {
  const ordem = [...q.pcs.slice(q.inv), ...q.pcs.slice(0, q.inv)]
  const out = [60 + ordem[0]]
  for (const p of ordem.slice(1)) { let n = out[out.length - 1] + 1; while (mod(n) !== p) n++; out.push(n) }
  return out
}

// ---------- escalas ----------
const INT = { maior: [0, 2, 4, 5, 7, 9, 11, 12], menor: [0, 2, 3, 5, 7, 8, 10, 12] }
export type PerguntaEscala = { nome: string; notas: number[] }
export function perguntaEscala(rnd: Rnd, antes?: string): PerguntaEscala {
  let tipo: 'maior' | 'menor', raiz: number, nome: string
  do { tipo = rnd() < 0.6 ? 'maior' : 'menor'; raiz = Math.floor(rnd() * 12) % 12; nome = `${nomeDe(raiz, [1, 3, 5, 8, 10].includes(raiz))} ${tipo === 'maior' ? 'maior' : 'menor natural'}` } while (nome === antes)
  return { nome, notas: INT[tipo].map(i => 60 + raiz + i) }
}
/** Quantas notas certas em sequência (oitava livre) e se a última errou. */
export function confereEscala(q: PerguntaEscala, tocadas: number[]): { feitas: number; erro: boolean; pronta: boolean } {
  let feitas = 0
  for (const n of tocadas) { if (mod(n) === mod(q.notas[feitas])) feitas++; else return { feitas, erro: true, pronta: false } }
  return { feitas, erro: false, pronta: feitas >= q.notas.length }
}
