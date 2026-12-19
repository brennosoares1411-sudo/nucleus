// Sala de teclado · T8: rascunho de acordes pela IA (Gemini, a pedido). Vai só o título, o artista e o tom: nada mais.
// A resposta entra como rascunho "não conferido". Só acordes, sem a letra. Puro: roda em `node lib/teclado-ia.check.ts`.
import { escreverAcorde, lerAcorde } from './teoria.ts'
import { tomValido } from './estudio.ts'

export function pedidoAcordes(titulo: string, artista: string | null, tom: string | null) {
  return `Você ajuda um iniciante a tocar teclado. Para a música "${titulo.slice(0, 120)}"${artista ? ` de ${artista.slice(0, 120)}` : ''}${tom ? `, no tom ${tom}` : ''}, escreva a progressão de acordes por seção.
Não escreva a letra. Use cifra americana (C, Am, F7M, G/B). Cada item de "compassos" é UM compasso; se dois acordes dividem o compasso, escreva os dois no mesmo item separados por espaço ("C G"). Repita o acorde em compassos seguidos quando ele continua.
Se não conhecer a música, devolva "secoes": [].
Responda só JSON: {"tom": "C", "bpm": 90, "secoes": [{"nome": "Verso", "compassos": ["C", "G", "Am F"]}]}`
}

export type RascunhoIA = { letra: string; duracoes: number[]; tom: string | null; bpm: number | null; acordes: number }
/** Lê a resposta: acordes válidos, até 16 seções e 256 acordes; letra em ChordPro e as batidas de cada acorde. */
export function lerAcordesIA(r: unknown, porCompasso: number): RascunhoIA | null {
  const o = r as { tom?: unknown; bpm?: unknown; secoes?: unknown }
  if (!o || !Array.isArray(o.secoes)) return null
  const linhas: string[] = [], duracoes: number[] = []
  for (const s of o.secoes.slice(0, 16) as { nome?: unknown; compassos?: unknown }[]) {
    if (!s || !Array.isArray(s.compassos)) continue
    const nome = typeof s.nome === 'string' && s.nome.trim() ? s.nome.trim().replace(/[#\[\]\n]/g, '').slice(0, 40) : 'Parte'
    const barras: string[][] = []
    for (const c of s.compassos.slice(0, 64)) {
      if (typeof c !== 'string') continue
      const as = c.trim().split(/\s+/).map(x => lerAcorde(x.replace(/[\[\]]/g, ''))).filter(a => a != null).slice(0, 4).map(a => escreverAcorde(a))
      if (as.length) barras.push(as)
    }
    if (!barras.length || duracoes.length >= 256) continue
    linhas.push(`# ${nome}`)
    for (let i = 0; i < barras.length; i += 4) linhas.push(barras.slice(i, i + 4).map(b => b.map(a => `[${a}]`).join(' ')).join('  '))
    for (const b of barras) for (const _ of b) duracoes.push(Math.max(0.5, Math.round(porCompasso / b.length * 2) / 2))
  }
  if (!duracoes.length) return null
  const bpm = Number(o.bpm)
  return { letra: linhas.join('\n'), duracoes: duracoes.slice(0, 256), tom: tomValido(o.tom), bpm: isFinite(bpm) && bpm >= 40 && bpm <= 220 ? Math.round(bpm) : null, acordes: Math.min(256, duracoes.length) }
}

// ---------- pedir qualquer música: confirmar qual é e trazer tudo ----------
export type Candidata = { titulo: string; artista: string; ano: number | null }
export function pedidoIdentificar(pedido: string) {
  return `Alguém quer aprender no teclado a música pedida assim: "${pedido.slice(0, 200)}".
Diga quais músicas reais podem ser (até 3, a mais provável primeiro), com título e artista exatos. Se nada combinar, devolva [].
Responda só JSON: {"musicas": [{"titulo": "...", "artista": "...", "ano": 2020}]}`
}
const txt = (v: unknown, n: number) => typeof v === 'string' && v.trim() ? v.trim().replace(/[\n\r]/g, ' ').slice(0, n) : null
export function lerCandidatas(r: unknown): Candidata[] {
  const l = (r as { musicas?: unknown })?.musicas
  if (!Array.isArray(l)) return []
  return l.slice(0, 3).map(x => {
    const o = x as Record<string, unknown>, ano = Number(o?.ano)
    return { titulo: txt(o?.titulo, 120), artista: txt(o?.artista, 120), ano: Number.isInteger(ano) && ano > 1000 && ano < 2100 ? ano : null }
  }).filter((c): c is Candidata => !!c.titulo && !!c.artista)
}

export function pedidoCompleta(titulo: string, artista: string) {
  return `Para tocar no teclado "${titulo.slice(0, 120)}" de ${artista.slice(0, 120)}: dê o tom original, o BPM, os tempos por compasso e a letra com os acordes, por seção.
Em cada linha da letra, ponha o acorde entre colchetes logo antes da sílaba onde ele entra, em cifra americana: "[C]Hoje eu [G]acordei". Partes só instrumentais: uma linha só de acordes ("[Am] [F] [C] [G]").
Responda só JSON: {"tom": "C", "bpm": 90, "compasso": 4, "secoes": [{"nome": "Verso 1", "linhas": ["[C]...", "..."]}]}`
}

export type CompletaIA = { letra: string; tom: string | null; bpm: number | null; compasso: number; acordes: number; comLetra: boolean }
/** Lê letra + acordes: acordes inválidos entre colchetes saem; até 24 seções e 300 linhas. */
export function lerCompletaIA(r: unknown): CompletaIA | null {
  const o = r as { tom?: unknown; bpm?: unknown; compasso?: unknown; secoes?: unknown }
  if (!o || !Array.isArray(o.secoes)) return null
  const saida: string[] = []
  let acordes = 0, letras = 0, linhas = 0
  for (const s of o.secoes.slice(0, 24) as { nome?: unknown; linhas?: unknown }[]) {
    if (!s || !Array.isArray(s.linhas)) continue
    const corpo: string[] = []
    for (const l of s.linhas) {
      if (typeof l !== 'string' || linhas >= 300) continue
      const limpa = l.replace(/[\r\n#]/g, ' ').slice(0, 300).replace(/\[([^\]]*)\]/g, (_, a: string) => {
        const ac = lerAcorde(a.trim())
        if (!ac) return ''
        acordes++
        return `[${escreverAcorde(ac)}]`
      }).replace(/\s+$/, '')
      if (!limpa.trim()) continue
      if (/[A-Za-zÀ-ÿ]{2,}/.test(limpa.replace(/\[[^\]]*\]/g, ''))) letras++
      corpo.push(limpa); linhas++
    }
    if (!corpo.length) continue
    saida.push(`# ${txt(s.nome, 40)?.replace(/[\[\]]/g, '') ?? 'Parte'}`, ...corpo)
  }
  if (!acordes) return null
  const bpm = Number(o.bpm), c = Number(o.compasso)
  return { letra: saida.join('\n'), tom: tomValido(o.tom), bpm: isFinite(bpm) && bpm >= 40 && bpm <= 220 ? Math.round(bpm) : null,
    compasso: [2, 3, 4, 6].includes(c) ? c : 4, acordes, comLetra: letras >= 2 }
}
