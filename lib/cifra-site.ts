// Colar cifra de site (acordes na linha de cima da letra) → letra em ChordPro com "# Bloco".
// Testada em lib/teoria.check.ts.
import { porAcorde } from './chordpro.ts'
import { ehAcorde } from './teoria.ts'
import { tituloDe } from './letra-texto.ts'

const SOBRA = /^(\||x\d+|\d+x|\(x?\d+x?\)|-+|\.+|%|\/)$/i
/** Linha só de acordes (e barras, "x2"…)? */
export function linhaDeAcordes(l: string): boolean {
  const ts = l.trim().split(/\s+/).filter(Boolean)
  return ts.length > 0 && ts.some(ehAcorde) && ts.every(t => ehAcorde(t) || SOBRA.test(t))
}
const acordesComColuna = (l: string) => [...l.matchAll(/\S+/g)].filter(m => ehAcorde(m[0])).map(m => ({ c: m.index!, a: m[0] }))
const TAB = /^\s*[eBGDAE]\|/
// "[Intro] Am F", "[Refrão]", "Parte 2:" → título (e os acordes que vierem junto)
const CAB = /^\s*\[([^\]]+)\]\s*(.*)$/

/** Converte. Texto que já está em ChordPro passa igual. */
export function converterCifra(texto: string): string {
  const ls = texto.replace(/\r/g, '').replace(/\t/g, '    ').split('\n')
  const out: string[] = []
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i].replace(/\s+$/, '')
    if (TAB.test(l)) continue
    const cab = l.match(CAB)
    if (cab && !ehAcorde(cab[1])) {
      out.push('# ' + cab[1].trim())
      if (cab[2].trim() && linhaDeAcordes(cab[2])) out.push(acordesComColuna(cab[2]).map(x => `[${x.a}]`).join(' '))
      continue
    }
    if (!linhaDeAcordes(l)) { const t = tituloDe(l); out.push(t && !l.trim().startsWith('#') ? '# ' + t : l); continue }
    const prox = ls[i + 1]?.replace(/\s+$/, '') ?? ''
    if (prox.trim() && !linhaDeAcordes(prox) && !CAB.test(prox) && !TAB.test(prox) && !tituloDe(prox)) {
      // acordes em cima da letra: cada um entra na coluna em que estava
      let linha = prox
      for (const { c, a } of acordesComColuna(l)) {
        if (c > linha.length) linha = linha.padEnd(c, ' ')
        const puro = linha.replace(/\[[^\]]*\]/g, '')
        const pos = puro[c] === ' ' && puro[c + 1] && puro[c + 1] !== ' ' ? c + 1 : c // caiu no espaço: vai para a palavra seguinte
        linha = porAcorde(linha, pos, a)
      }
      out.push(linha.replace(/\s+$/, '')); i++
    } else out.push(acordesComColuna(l).map(x => `[${x.a}]`).join(' '))
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
