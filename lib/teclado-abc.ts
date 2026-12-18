// Sala de teclado · T6: partitura. Converte o que toca (toques das duas mãos, já no tom e no nível escolhidos)
// em ABC para o abcjs desenhar: pauta dupla (sol na direita, fá na esquerda), cifra em cima, armadura do tom.
// Unidade = 1/16 (um quarto de batida, a grade da melodia). Puro: roda em `node lib/teclado-abc.check.ts`.
import type { Toque } from './teclado.ts'
import { lerTom } from './teoria.ts'

const NAT: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const LETRAS = 'CDEFGAB'
const QUINTAS: Record<number, number> = { 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 6: 6, 5: -1, 10: -2, 3: -3, 8: -4, 1: -5 }
const MAIOR = ['Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#']
const MENOR = ['Bbm', 'Fm', 'Cm', 'Gm', 'Dm', 'Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m']
const SUST = ['C', '^C', 'D', '^D', 'E', 'F', '^F', 'G', '^G', 'A', '^A', 'B']
const BEM = ['C', '_D', 'D', '_E', 'E', 'F', '_G', 'G', '_A', 'A', '_B', 'B']
const mod = (n: number) => ((n % 12) + 12) % 12

export type Armadura = { k: string; mapa: Record<string, number>; bemol: boolean }
/** Armadura do tom (já transposto). Sem tom: Dó maior. */
export function armadura(tom: string | null | undefined, transp = 0): Armadura {
  const t = lerTom(tom ?? '') ?? { raiz: 0, menor: false }
  const raiz = mod(t.raiz + transp), n = QUINTAS[mod(t.menor ? raiz + 3 : raiz)]
  const mapa: Record<string, number> = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 }
  for (let i = 0; i < Math.abs(n); i++) mapa[(n > 0 ? 'FCGDAEB' : 'BEADGCF')[i]] = n > 0 ? 1 : -1
  return { k: (t.menor ? MENOR : MAIOR)[n + 5], mapa, bemol: n < 0 }
}

/** Letra, alteração e oitava de uma nota MIDI: prefere a grafia da armadura. */
export function grafia(n: number, a: Armadura): { l: string; alt: number; oit: number } {
  const pc = mod(n)
  let l = '', alt = 0
  for (const x of LETRAS) if (mod(NAT[x] + a.mapa[x]) === pc) { l = x; alt = a.mapa[x] }
  if (!l) { const s = (a.bemol ? BEM : SUST)[pc]; l = s.slice(-1); alt = s[0] === '^' ? 1 : s[0] === '_' ? -1 : 0 }
  return { l, alt, oit: Math.floor((n - alt) / 12) - 1 }
}

const corpo = (l: string, oit: number) => oit >= 5 ? l.toLowerCase() + "'".repeat(oit - 5) : l + ','.repeat(Math.max(0, 4 - oit))

/** Durações que viram uma figura só (com ou sem ponto); o resto se liga. */
export function partes(u: number): number[] {
  const out: number[] = []
  for (const f of [16, 12, 8, 6, 4, 3, 2, 1]) while (u >= f) { out.push(f); u -= f }
  return out
}
const dur = (u: number) => u === 1 ? '' : String(u)

type Ev = { u0: number; u1: number; ns: number[] }
/** Junta os toques de uma mão em eventos (mesmo começo = acorde) sem sobreposição. */
export function eventos(ts: Toque[]): Ev[] {
  const por = new Map<number, Ev>()
  for (const t of ts) {
    const u0 = Math.round(t.b * 4), u1 = Math.max(u0 + 1, Math.round((t.b + t.d) * 4))
    const e = por.get(u0)
    if (e) { if (!e.ns.includes(t.n)) e.ns.push(t.n); e.u1 = Math.max(e.u1, u1) } else por.set(u0, { u0, u1, ns: [t.n] })
  }
  const evs = [...por.values()].sort((x, y) => x.u0 - y.u0)
  evs.forEach((e, i) => { e.ns.sort((x, y) => x - y); if (evs[i + 1]) e.u1 = Math.min(e.u1, evs[i + 1].u0) })
  return evs
}

/** Os compassos de uma voz, em ABC (um texto por compasso). */
export function voz(evs: Ev[], u0: number, u1: number, porBar: number, a: Armadura, cifras?: Map<number, string>): string[] {
  const bar = porBar * 4
  const pontos = new Set<number>([u0, u1])
  for (let x = Math.ceil(u0 / bar) * bar; x < u1; x += bar) pontos.add(x)
  for (const e of evs) { if (e.u0 > u0 && e.u0 < u1) pontos.add(e.u0); if (e.u1 > u0 && e.u1 < u1) pontos.add(e.u1) }
  if (cifras) for (const u of cifras.keys()) if (u > u0 && u < u1) pontos.add(u)
  const ps = [...pontos].sort((x, y) => x - y)
  const compassos: string[] = []
  let atual = '', estado = new Map<string, number>()
  for (let i = 0; i < ps.length - 1; i++) {
    const s = ps[i], f = ps[i + 1]
    if (s > u0 && s % bar === 0) { compassos.push(atual.trim()); atual = ''; estado = new Map() }
    const e = evs.find(x => x.u0 <= s && s < x.u1)
    const nome = cifras?.get(s)
    let txt = nome ? `"${nome.replace(/"/g, '')}"` : ''
    const fs = partes(f - s)
    if (!e) txt += fs.map(x => 'z' + dur(x)).join('')
    else {
      const continua = e.u0 < s, liga = f < e.u1
      const notas = e.ns.map(n => {
        const g = grafia(n, a), chave = g.l + g.oit
        const efetiva = estado.get(chave) ?? a.mapa[g.l]
        let ac = ''
        if (!continua && g.alt !== efetiva) { ac = g.alt === 1 ? '^' : g.alt === -1 ? '_' : '='; estado.set(chave, g.alt) }
        return ac + corpo(g.l, g.oit)
      })
      const fig = (x: number) => (notas.length > 1 ? `[${notas.join('')}]` : notas[0]) + dur(x)
      txt += fs.map((x, j) => fig(x) + (j < fs.length - 1 || liga ? '-' : '')).join('')
    }
    atual += (s % 4 === 0 ? ' ' : '') + txt
  }
  compassos.push(atual.trim())
  return compassos.filter((c, i) => c || i < compassos.length - 1)
}

export type DadosAbc = { toques: Toque[]; acordes: { b: number; nome: string }[]; ini: number; fim: number; porCompasso: number; bpm: number; tom: string | null; transp: number; porLinha?: number }
/** ABC completo do trecho. */
export function abcDe(d: DadosAbc): string {
  const a = armadura(d.tom, d.transp), u0 = Math.round(d.ini * 4), u1 = Math.round(d.fim * 4)
  const dentro = d.toques.filter(t => t.b >= d.ini && t.b < d.fim)
  const cifras = new Map(d.acordes.filter(x => x.b >= d.ini && x.b < d.fim).map(x => [Math.round(x.b * 4), x.nome] as const))
  const dir = voz(eventos(dentro.filter(t => t.mao === 'd')), u0, u1, d.porCompasso, a, cifras)
  const esqT = dentro.filter(t => t.mao === 'e')
  const esq = esqT.length ? voz(eventos(esqT), u0, u1, d.porCompasso, a) : null
  const porLinha = d.porLinha ?? 4
  const cab = ['X:1', `M:${d.porCompasso}/4`, 'L:1/16', `Q:1/4=${Math.round(d.bpm)}`]
  if (esq) cab.push('%%score {1 2}', 'V:1 clef=treble', 'V:2 clef=bass')
  cab.push(`K:${a.k}`)
  const linhas: string[] = []
  for (let i = 0; i < dir.length; i += porLinha) {
    const fim = i + porLinha >= dir.length ? ' |]' : ' |'
    linhas.push((esq ? '[V:1] ' : '') + dir.slice(i, i + porLinha).join(' | ') + fim)
    if (esq) linhas.push('[V:2] ' + esq.slice(i, i + porLinha).join(' | ') + fim)
  }
  return cab.join('\n') + '\n' + linhas.join('\n') + '\n'
}

/** Uma nota sozinha numa pauta (exercício de leitura). */
export function abcNota(n: number, clave: 'sol' | 'fa'): string {
  const a = armadura('C'), g = grafia(n, a)
  return `X:1\nM:none\nL:1/4\nK:C clef=${clave === 'sol' ? 'treble' : 'bass'}\n${g.alt === 1 ? '^' : g.alt === -1 ? '_' : ''}${corpo(g.l, g.oit)}4 |]\n`
}
