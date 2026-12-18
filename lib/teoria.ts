// Teoria para o Estúdio, sem IA: ler acorde, transpor, campo harmônico, graus, função e voicing no teclado.
// Cifra americana (C, Am7, G/B, F#m7(b5), Bb7M). Testada em lib/teoria.check.ts.
import { lerLinha, escreverLinha } from './chordpro.ts'

const SUST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const BEM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const LETRA: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const mod = (n: number) => ((n % 12) + 12) % 12

/** "C#", "Db", "Cb" → 1, 1, 11. Fora disso, null. */
export function pcDe(nome: string): number | null {
  const m = nome.trim().replace('♯', '#').replace('♭', 'b').match(/^([A-G])([#b]?)$/)
  if (!m) return null
  return mod(LETRA[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0))
}
export const nomeDe = (pc: number, bemol: boolean) => (bemol ? BEM : SUST)[mod(pc)]

// qualidade, número, sus/add e alterações entre parênteses ou não: "m7(b5)", "7M", "maj7", "7sus4", "6/9", "add9"
const SUFIXO = /^(m(?!aj)|maj|M|dim|°|º|ø|aug|\+)?(\d{1,2})?M?(sus[24]?|add(2|9|11))?(\d{1,2})?(\(?[#b+\-]?\d{1,2}\)?|\/9)*$/
export type Acorde = { raiz: number; sufixo: string; baixo: number | null; bemol: boolean }

/** "Am7", "G/B", "F#m7(b5)", "Bb7M" → partes. Não parece acorde: null. */
export function lerAcorde(s: string): Acorde | null {
  // "6/9" não é baixo: vira "6~9" para ler e volta depois
  const m = s.trim().replace(/♯/g, '#').replace(/♭/g, 'b').replace('6/9', '6~9').match(/^([A-G][#b]?)([a-zA-Z0-9()#b+°ºø.,~\-]*?)(?:\/([A-G][#b]?))?$/)
  if (!m) return null
  const raiz = pcDe(m[1])!, sufixo = (m[2] ?? '').replace('6~9', '6/9')
  if (!SUFIXO.test(sufixo)) return null
  return { raiz, sufixo, baixo: m[3] ? pcDe(m[3]) : null, bemol: m[1].includes('b') || Boolean(m[3]?.includes('b')) }
}
export const ehAcorde = (s: string) => lerAcorde(s) != null

export const escreverAcorde = (a: Acorde, bemol = a.bemol) => nomeDe(a.raiz, bemol) + a.sufixo + (a.baixo != null ? '/' + nomeDe(a.baixo, bemol) : '')

const ehMenor = (suf: string) => /^m(?!aj)/.test(suf)
const ehDim = (suf: string) => /^(dim|°|º)/.test(suf)
const ehMeioDim = (suf: string) => /^ø|^m7\(?b5/.test(suf)

/** Intervalos (semitons a partir da raiz) do acorde, na ordem 1, 3, 5, 7, extensões. */
export function intervalos(sufixo: string): number[] {
  const s = sufixo.replace(/[()]/g, '').replace(/maj7|7M|M7|Δ7?/g, 'MAJ7').replace(/º/g, '°')
  if (s === '5') return [0, 7]
  let terca = 4, quinta = 7
  const dim = ehDim(s), meio = ehMeioDim(sufixo)
  if (dim || meio) { terca = 3; quinta = 6 }
  else if (/^(aug|\+)/.test(s)) quinta = 8
  else if (ehMenor(s)) terca = 3
  if (/sus2/.test(s)) terca = 2
  else if (/sus/.test(s)) terca = 5
  if (/b5|-5/.test(s) && !meio) quinta = 6
  if (/#5|\+5/.test(s)) quinta = 8
  const out = [0, terca, quinta]
  const resto = s.replace(/add\d+/g, '')
  if (/MAJ7/.test(s)) out.push(11)
  else if (meio) out.push(10)
  else if (dim && /7/.test(s)) out.push(9)
  else if (/7|9|11|13/.test(resto.replace(/6\/?9/, ''))) out.push(10) // C9 = C7 com nona; 6/9 não tem sétima
  if (/6/.test(s) && !/13/.test(s)) out.push(9)
  if (/b9/.test(s)) out.push(13); else if (/#9/.test(s)) out.push(15); else if (/9|add2/.test(s)) out.push(14)
  if (/#11/.test(s)) out.push(18); else if (/11/.test(s)) out.push(17)
  if (/13/.test(s)) out.push(21)
  return [...new Set(out)]
}

/** Classes de nota do acorde (raiz primeiro). */
export const notasDe = (a: Acorde) => [...new Set(intervalos(a.sufixo).map(i => mod(a.raiz + i)))]

// ---------- tom ----------
export type Tom = { raiz: number; menor: boolean }
export const lerTom = (t: string | null | undefined): Tom | null => {
  if (!t) return null
  const m = t.match(/^([A-G][#b]?)(m?)$/)
  const r = m ? pcDe(m[1]) : null
  return r == null ? null : { raiz: r, menor: m![2] === 'm' }
}
const TONS_BEMOL = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'])
/** O tom se escreve com bemóis? (Fá, Si♭, Ré menor…) */
export const tomBemol = (t: string | null | undefined) => Boolean(t && TONS_BEMOL.has(t))
export const nomeDoTom = (tom: Tom) => { const nome = nomeDe(tom.raiz, false) + (tom.menor ? 'm' : ''); const b = nomeDe(tom.raiz, true) + (tom.menor ? 'm' : ''); return TONS_BEMOL.has(b) ? b : nome }

/** Transpõe um acorde n semitons. Texto que não é acorde volta igual. */
export function transpor(s: string, n: number, bemol?: boolean): string {
  const a = lerAcorde(s)
  if (!a) return s
  return escreverAcorde({ ...a, raiz: mod(a.raiz + n), baixo: a.baixo == null ? null : mod(a.baixo + n) }, bemol ?? a.bemol)
}
export const transporTom = (t: string, n: number): string => { const tom = lerTom(t); return tom ? nomeDoTom({ raiz: mod(tom.raiz + n), menor: tom.menor }) : t }

/** Transpõe os acordes de uma letra em ChordPro (o texto fica igual). */
export function transporLetra(letra: string, n: number, bemol?: boolean): string {
  if (!mod(n)) return letra
  return letra.split('\n').map(l => l.includes('[') ? escreverLinha(lerLinha(l).map(s => ({ ...s, acorde: s.acorde ? transpor(s.acorde, n, bemol) : '' }))) : l).join('\n')
}

// ---------- campo harmônico ----------
export type Funcao = 'casa' | 'passagem' | 'tensao' | 'fora'
export const NOME_FUNCAO: Record<Funcao, string> = { casa: 'casa', passagem: 'passagem', tensao: 'tensão', fora: 'fora do tom' }
export type Grau = { grau: string; acorde: string; funcao: Funcao; intervalo: number }

const MAIOR = { int: [0, 2, 4, 5, 7, 9, 11], suf: ['', 'm', 'm', '', '', 'm', 'dim'], grau: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], fn: ['casa', 'passagem', 'casa', 'passagem', 'tensao', 'casa', 'tensao'] as Funcao[] }
// menor natural com o V do menor harmônico (E em Lá menor)
const MENOR = { int: [0, 2, 3, 5, 7, 8, 10], suf: ['m', 'dim', '', 'm', '', '', ''], grau: ['i', 'ii°', 'III', 'iv', 'V', 'VI', 'VII'], fn: ['casa', 'passagem', 'casa', 'passagem', 'tensao', 'passagem', 'tensao'] as Funcao[] }

/** Os sete acordes do tom, com o grau e a função. */
export function campo(t: string | null | undefined): Grau[] {
  const tom = lerTom(t)
  if (!tom) return []
  const e = tom.menor ? MENOR : MAIOR, b = tomBemol(t)
  return e.int.map((i, k) => ({ grau: e.grau[k], acorde: nomeDe(tom.raiz + i, b) + e.suf[k], funcao: e.fn[k], intervalo: i }))
}

const ROMANO = ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII']
// no tom menor os graus contam a partir da escala menor: C em Lá menor é III, não bIII
const ROMANO_MENOR = ['I', 'bII', 'II', 'III', '#III', 'IV', '#IV', 'V', 'VI', '#VI', 'VII', '#VII']
const qualidade = (suf: string) => ehMeioDim(suf) ? 'meio' : ehDim(suf) ? 'dim' : ehMenor(suf) ? 'm' : /^(aug|\+)/.test(suf) ? 'aug' : 'M'

/** Grau de um acorde no tom ("vi7", "V/3", "bVII") e a função; fora do campo: "fora" (sem erro). */
export function grauDe(acorde: string, t: string | null | undefined): { grau: string; funcao: Funcao } | null {
  const a = lerAcorde(acorde), tom = lerTom(t)
  if (!a || !tom) return null
  const i = mod(a.raiz - tom.raiz), q = qualidade(a.sufixo)
  const R = tom.menor ? ROMANO_MENOR : ROMANO
  let g = R[i]
  if (q === 'm' || q === 'dim' || q === 'meio') g = g.replace(/[IV]+/, x => x.toLowerCase())
  const ext = a.sufixo.replace(/^(m(?!aj)|dim|°|º|ø|aug|\+)/, '').replace(/^7\(?b5\)?/, '7')
  g += (q === 'dim' ? '°' : q === 'meio' ? 'ø' : q === 'aug' ? '+' : '') + ext
  if (a.baixo != null) g += '/' + R[mod(a.baixo - tom.raiz)]
  const e = tom.menor ? MENOR : MAIOR
  const k = e.int.indexOf(i)
  let funcao: Funcao = 'fora'
  if (k >= 0) {
    const espera = qualidade(e.suf[k])
    if (espera === q || (espera === 'dim' && q === 'meio')) funcao = e.fn[k]
    else if (tom.menor && i === 7 && q === 'm') funcao = 'tensao' // v do menor natural
  }
  return { grau: g, funcao }
}

const DEPOIS_MAIOR: Record<string, string[]> = { I: ['IV', 'V', 'vi', 'ii'], ii: ['V', 'vii°', 'IV'], iii: ['vi', 'IV', 'ii'], IV: ['V', 'I', 'ii', 'vi'], V: ['I', 'vi', 'IV'], vi: ['IV', 'ii', 'V', 'iii'], 'vii°': ['I', 'iii'] }
const DEPOIS_MENOR: Record<string, string[]> = { i: ['iv', 'VI', 'VII', 'V'], 'ii°': ['V', 'i'], III: ['VI', 'iv', 'VII'], iv: ['V', 'i', 'VII', 'ii°'], V: ['i', 'VI'], VI: ['VII', 'iv', 'III', 'ii°'], VII: ['III', 'i', 'VI'] }

/** Os acordes que costumam vir depois deste, no tom. */
export function depoisDe(acorde: string, t: string | null | undefined): Grau[] {
  const g = grauDe(acorde, t), tom = lerTom(t), a = lerAcorde(acorde)
  if (!g || !tom || !a) return []
  const c = campo(t)
  const base = g.funcao === 'fora' ? null : c.find(x => x.intervalo === mod(a.raiz - tom.raiz))
  if (!base) return c.filter(x => x.funcao === 'casa').slice(0, 2)
  const tab = tom.menor ? DEPOIS_MENOR : DEPOIS_MAIOR
  return (tab[base.grau] ?? []).map(n => c.find(x => x.grau === n)!).filter(Boolean)
}

/** Palpite de tom pelos acordes: o que mais cabe no campo, com peso para o primeiro e o último. */
export function sugerirTom(acordes: string[]): string | null {
  const as = acordes.map(lerAcorde).filter((a): a is Acorde => a != null)
  if (!as.length) return null
  const bemol = as.filter(a => a.bemol).length > as.length / 3
  let melhor: { t: string; n: number } | null = null
  for (let r = 0; r < 12; r++) for (const menor of [false, true]) {
    const t = nomeDoTom({ raiz: r, menor })
    let n = 0
    as.forEach((a, i) => {
      const g = grauDe(escreverAcorde(a, bemol), t)
      if (g && g.funcao !== 'fora') n += 1 + (i === 0 ? 1 : 0) + (i === as.length - 1 ? 1 : 0) + (mod(a.raiz - r) === 0 ? 1 : 0)
    })
    if (!melhor || n > melhor.n) melhor = { t, n }
  }
  return melhor?.t ?? null
}

// ---------- teclado ----------
export type Voicing = { mao: number[]; baixo: number }
/** Notas MIDI para tocar: mão direita perto do acorde anterior (ou em torno do Dó central), baixo na esquerda. */
export function voicing(acorde: string, anterior?: number[] | null): Voicing | null {
  const a = lerAcorde(acorde)
  if (!a) return null
  let pcs = notasDe(a)
  if (pcs.length > 4) pcs = pcs.filter(p => p !== mod(a.raiz + 7)).slice(0, 4) // tira a quinta primeiro
  const cands: number[][] = []
  for (let r = 0; r < pcs.length; r++) {
    const ordem = [...pcs.slice(r), ...pcs.slice(0, r)]
    for (let base = 53; base <= 67; base++) {
      if (mod(base) !== ordem[0]) continue
      const notas = [base]
      for (const p of ordem.slice(1)) { let n = notas[notas.length - 1] + 1; while (mod(n) !== p) n++; notas.push(n) }
      cands.push(notas)
    }
  }
  const custo = (v: number[]) => {
    if (!anterior?.length) return Math.abs(v[0] - 60) + (mod(v[0]) === a.raiz ? 0 : 3) + Math.max(0, v[v.length - 1] - 76)
    const ant = [...anterior].sort((x, y) => x - y)
    return v.reduce((s, n) => s + Math.min(...ant.map(m => Math.abs(m - n))), 0) + ant.reduce((s, m) => s + Math.min(...v.map(n => Math.abs(m - n))), 0)
  }
  const mao = cands.sort((x, y) => custo(x) - custo(y))[0]
  return { mao, baixo: 36 + mod(a.baixo ?? a.raiz) }
}

/** Voicings encadeados de uma progressão: cada acorde perto do anterior. */
export function encadear(acordes: string[]): (Voicing | null)[] {
  let ant: number[] | null = null
  return acordes.map(c => { const v = voicing(c, ant); if (v) ant = v.mao; return v })
}

export const NOTA_PT = ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si']
/** Nome da nota MIDI para o Tone.js ("C4", "F#3"). */
export const notaTone = (midi: number) => SUST[mod(midi)] + (Math.floor(midi / 12) - 1)
