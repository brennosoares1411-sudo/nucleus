// Sílabas em português, sem IA: divisão, sílaba tônica e contagem poética (com elisões que dá para desfazer).
// Heurística de regras; erra em casos raros. Testada em lib/silabas.check.ts.
import { textoPuro } from './chordpro.ts'

const VOG = 'aeiouáéíóúâêôãõàü'
const ehV = (c: string) => c !== '' && VOG.includes(c)
const GRUPOS = new Set(['bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'tr', 'vr', 'ch', 'lh', 'nh', 'qu', 'gu'])

const limpar = (pal: string) => pal.toLowerCase().normalize('NFC').replace(/[^a-záéíóúâêôãõàüç]/g, '')

/** "cidade" → ["ci", "da", "de"]. Sem acentos de entrada: devolve em minúsculas. */
export function silabas(pal: string): string[] {
  const p = limpar(pal)
  if (!p) return []
  // "u" de "qu"/"gu" antes de vogal é consoante (quando, guerra, água)
  const tipo = [...p].map((c, i) => !ehV(c) ? 'C' : (c === 'u' || c === 'ü') && (p[i - 1] === 'q' || p[i - 1] === 'g') && ehV(p[i + 1] ?? '') ? 'C' : 'V')
  // núcleos: vogais juntas formam ditongo só em alguns casos; o resto é hiato
  const nuc: [number, number][] = []
  let i = 0
  while (i < p.length) {
    if (tipo[i] !== 'V') { i++; continue }
    let f = i + 1
    while (f < p.length && tipo[f] === 'V' && f - i < 2) {
      const a = p[f - 1], b = p[f], dep = p.slice(f + 1)
      const semivogal = ('iu'.includes(b) && !'iuíú'.includes(a)) || (a === 'i' && b === 'u') || (a === 'u' && b === 'i')
      // rainha, ainda, raiz, cair, juiz: o i/u seguido de nh ou de l/m/n/r/z fechando a sílaba é hiato
      const fechada = /^nh/.test(dep) || /^[lmnrz]([^aeiouáéíóúâêôãõ]|$)/.test(dep)
      const nasal = (a === 'ã' && 'eo'.includes(b)) || (a === 'õ' && b === 'e')
      if ((semivogal && !fechada) || nasal) f++
      else break
    }
    // tritongo de "qu/gu" + ditongo (Uruguai, enxaguou) fica no mesmo núcleo pela regra acima
    nuc.push([i, f]); i = f
  }
  if (!nuc.length) return [p]
  const cortes: number[] = []
  for (let k = 0; k < nuc.length - 1; k++) {
    const ini = nuc[k][1], fim = nuc[k + 1][0], cons = p.slice(ini, fim)
    if (cons.length <= 1) cortes.push(ini)
    else if (cons.length === 2) cortes.push(GRUPOS.has(cons) ? ini : ini + 1)
    else cortes.push(GRUPOS.has(cons.slice(-2)) ? fim - 2 : fim - 1)
  }
  const sil: string[] = []
  let a = 0
  for (const c of cortes) { sil.push(p.slice(a, c)); a = c }
  sil.push(p.slice(a))
  return sil
}

/** Índice da sílaba tônica. */
export function tonica(pal: string, sil = silabas(pal)): number {
  const n = sil.length
  if (n <= 1) return 0
  let k = sil.findIndex(s => /[áéíóúâêô]/.test(s))
  if (k >= 0) return k
  k = sil.findIndex(s => /[ãõ]/.test(s))
  if (k >= 0) return k
  const p = limpar(pal)
  // terminadas em a, e, o (com s), am, em, ens: paroxítonas; o resto (i, u, l, r, z, x, n…): oxítonas
  return /(a|e|o|as|es|os|am|em|ens)$/.test(p) ? n - 2 : n - 1
}

const PALAVRA = /[A-Za-zÀ-ÖØ-öø-ÿ]+/g
export const palavrasDe = (linha: string) => textoPuro(linha).match(PALAVRA) ?? []

export type Parte = { palavra: string; silabas: string[]; junta: boolean; i: number }
export type Metrica = { gramaticais: number; poeticas: number; partes: Parte[]; atonasFinais: number; elisoes: number }

/**
 * Contagem de uma linha (aceita ChordPro). Gramaticais: todas as sílabas.
 * Poéticas: junta a vogal final de uma palavra com a vogal inicial da seguinte (elisão)
 * e para na última tônica. `desfeitas` são índices de palavras cuja elisão com a seguinte foi desfeita.
 */
export function metrica(linha: string, desfeitas: number[] = []): Metrica {
  const pals = palavrasDe(linha)
  let gram = 0, elisoes = 0
  const partes = pals.map((w, i) => {
    const s = silabas(w)
    gram += s.length
    const prox = pals[i + 1]
    const junta = Boolean(prox) && ehV(limpar(w).slice(-1)) && /^h?[aeiouáéíóúâêôàü]/i.test(prox!) && !desfeitas.includes(i)
    if (junta) elisoes++
    return { palavra: w, silabas: s, junta, i }
  })
  const ult = pals[pals.length - 1]
  const atonasFinais = ult ? silabas(ult).length - 1 - tonica(ult) : 0
  return { gramaticais: gram, poeticas: Math.max(0, gram - elisoes - atonasFinais), partes, atonasFinais, elisoes }
}

/** A mediana das contagens poéticas de um bloco (para apontar linha muito fora). */
export function mediana(ns: number[]) {
  if (!ns.length) return 0
  const o = [...ns].sort((a, b) => a - b)
  return o[Math.floor(o.length / 2)]
}
