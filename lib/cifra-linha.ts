// Uma linha em ChordPro → pedaços para mostrar a cifra sobre a sílaba e tocar numa sílaba para pôr acorde.
import { silabas } from './silabas.ts'

export type Pedaco = { pos: number; texto: string; acorde: string; silaba: boolean }

/** Corta o texto (sem acordes) nas sílabas, nos espaços e onde houver acorde. `pos` é a posição no texto sem acordes. */
export function pedacos(linha: string): Pedaco[] {
  const marcas = new Map<number, string>()
  let puro = ''
  for (const m of linha.matchAll(/\[([^\]]*)\]|([^[]+)/g)) { if (m[1] != null) marcas.set(puro.length, m[1].trim()); else puro += m[2] }
  const cortes = new Set<number>([0, puro.length, ...marcas.keys()])
  const letras = new Set<number>()
  for (const w of puro.matchAll(/[A-Za-zÀ-ÖØ-öø-ÿ]+/g)) {
    const ini = w.index!, ls = silabas(w[0]).map(s => s.length)
    cortes.add(ini); cortes.add(ini + w[0].length)
    if (ls.reduce((a, b) => a + b, 0) === w[0].length) { let p = ini; for (const n of ls) { p += n; cortes.add(p) } }
    for (let i = ini; i < ini + w[0].length; i++) letras.add(i)
  }
  const cs = [...cortes].filter(c => c <= puro.length).sort((a, b) => a - b)
  const out: Pedaco[] = []
  for (let k = 0; k < cs.length; k++) {
    const a = cs[k], b = cs[k + 1] ?? puro.length
    if (b === a && !(marcas.has(a) && a === puro.length)) continue
    out.push({ pos: a, texto: puro.slice(a, b), acorde: marcas.get(a) ?? '', silaba: letras.has(a) })
  }
  return out
}
