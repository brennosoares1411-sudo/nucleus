// Cifra em ChordPro, uma linha por vez: "[Am]A cidade apaga a [F]luz devagar". Testada em lib/chordpro.check.ts.

export type Segmento = { acorde: string; texto: string }

/** Linha → segmentos: cada acorde com o texto que vem depois dele (o primeiro pode vir sem acorde). */
export function lerLinha(s: string): Segmento[] {
  const segs: Segmento[] = []
  const re = /\[([^\]]*)\]/g
  let ult = 0, ac = '', m: RegExpExecArray | null
  while ((m = re.exec(s))) {
    if (m.index > ult || ac) segs.push({ acorde: ac, texto: s.slice(ult, m.index) })
    ac = m[1].trim(); ult = re.lastIndex
  }
  segs.push({ acorde: ac, texto: s.slice(ult) })
  return segs.filter((x, i) => x.acorde || x.texto || i === 0)
}

/** Texto sem os acordes. */
export const textoPuro = (s: string) => s.replace(/\[[^\]]*\]/g, '')

/** Acordes da linha, na ordem. */
export const acordesDe = (s: string) => lerLinha(s).map(x => x.acorde).filter(Boolean)

/** Segmentos → linha ChordPro. */
export const escreverLinha = (segs: Segmento[]) => segs.map(x => (x.acorde ? `[${x.acorde}]` : '') + x.texto).join('')

/** Põe, troca ou tira (acorde vazio) o acorde na posição `pos` do texto sem acordes. */
export function porAcorde(s: string, pos: number, acorde: string): string {
  const marcas: { p: number; a: string }[] = []
  let puro = ''
  const re = /\[([^\]]*)\]|([^[]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(s))) { if (m[1] != null) marcas.push({ p: puro.length, a: m[1] }); else puro += m[2] }
  const i = marcas.findIndex(x => x.p === pos)
  if (i >= 0) { if (acorde) marcas[i].a = acorde; else marcas.splice(i, 1) }
  else if (acorde) marcas.push({ p: Math.max(0, Math.min(pos, puro.length)), a: acorde })
  marcas.sort((x, y) => x.p - y.p)
  let out = '', k = 0
  for (const mk of marcas) { out += puro.slice(k, mk.p) + `[${mk.a}]`; k = mk.p }
  return out + puro.slice(k)
}

/** Texto inteiro (várias linhas) → linhas. Tira espaços do fim, mantém as linhas vazias do meio. */
export const linhasDe = (letra: string) => letra.replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, ''))
