// M18 Sala de teclado: lógica pura. A música é uma linha do tempo em batidas (semínimas):
// a cifra (ChordPro com "# Seção") dá a ordem dos acordes, `duracoes` dá quantas batidas cada um dura,
// e a melodia são notas MIDI com batida de início e duração. Testes: node lib/teclado.check.ts
import { lerLinha, linhasDe } from './chordpro.ts'
import { escreverAcorde, lerAcorde, transpor, voicing, type Voicing } from './teoria.ts'

export const ESTADOS = ['Aprendendo', 'Acordes ok', 'Com melodia', 'De cor'] as const
export const COR_ESTADO = ['#ff8a3d', '#ffd23f', '#5b8cff', '#34d27f'] as const

export type Nota = { b: number; d: number; n: number; dedo?: number }
export type Evento = { b: number; d: number; acorde: string; k: number }
export type Trecho = { id: string; nome: string; ini: number; fim: number }
export type Segmento = { acorde: string; texto: string; k: number | null }
export type LinhaCifra = { tipo: 'secao'; nome: string } | { tipo: 'linha'; segs: Segmento[] }
export type Cifra = { linhas: LinhaCifra[]; acordes: string[]; secoes: { nome: string; k0: number }[] }

const mod = (n: number) => ((n % 12) + 12) % 12

/** Lê a cifra em ChordPro: linhas, acordes na ordem (k = posição) e seções (pelo primeiro acorde de cada uma). */
export function lerCifra(letra: string): Cifra {
  const linhas: LinhaCifra[] = [], acordes: string[] = [], secoes: { nome: string; k0: number }[] = []
  for (const l of linhasDe(letra ?? '')) {
    const sec = l.match(/^#\s*(.+)$/)
    if (sec) { linhas.push({ tipo: 'secao', nome: sec[1].trim() }); secoes.push({ nome: sec[1].trim(), k0: acordes.length }); continue }
    const segs = lerLinha(l).map(s => {
      if (s.acorde && lerAcorde(s.acorde)) { acordes.push(s.acorde); return { acorde: s.acorde, texto: s.texto, k: acordes.length - 1 } }
      return { acorde: '', texto: (s.acorde ? `[${s.acorde}]` : '') + s.texto, k: null }
    })
    linhas.push({ tipo: 'linha', segs })
  }
  return { linhas, acordes, secoes: secoes.filter((s, i, a) => s.k0 < acordes.length && a[i + 1]?.k0 !== s.k0) }
}

const meio = (x: number) => Math.round(x * 2) / 2
/** Durações limpas: uma por acorde, de meia batida a 64; o que faltar vira um compasso. */
export function duracoesValidas(v: unknown, n: number, porCompasso: number): number[] {
  const a = Array.isArray(v) ? v : []
  return Array.from({ length: n }, (_, i) => {
    const x = Number(a[i])
    return Number.isFinite(x) && x >= 0.5 ? Math.min(64, meio(x)) : porCompasso
  })
}

/** Melodia limpa: notas de Dó1 a Dó7, ordenadas, duração mínima de 1/4 de batida. */
export function melodiaValida(v: unknown): Nota[] {
  if (!Array.isArray(v)) return []
  const q = (x: number) => Math.round(x * 4) / 4
  return v.flatMap(x => {
    const b = Number(x?.b), d = Number(x?.d), n = Number(x?.n), dedo = Number(x?.dedo)
    if (!Number.isFinite(b) || b < 0 || b > 4000 || !Number.isFinite(d) || !Number.isInteger(n) || n < 24 || n > 96) return []
    return [{ b: q(b), d: Math.max(0.25, Math.min(32, q(d))), n, ...(Number.isInteger(dedo) && dedo >= 1 && dedo <= 5 ? { dedo } : {}) }]
  }).sort((x, y) => x.b - y.b || x.n - y.n).slice(0, 4000)
}

/** Acordes na linha do tempo, um depois do outro. */
export function linhaDoTempo(acordes: string[], duracoes: number[]): Evento[] {
  let b = 0
  return acordes.map((acorde, k) => { const e = { b, d: duracoes[k], acorde, k }; b += duracoes[k]; return e })
}

/** Total em batidas: o fim do último acorde ou da última nota. */
export const totalDe = (ev: Evento[], mel: Nota[]) => Math.max(0, ...ev.map(e => e.b + e.d), ...mel.map(n => n.b + n.d))

/** Trechos para o laço: um por seção da cifra (sem seções: a música inteira). */
export function trechosDe(c: Cifra, ev: Evento[], total: number): Trecho[] {
  if (!c.secoes.length || !ev.length) return total ? [{ id: 'tudo', nome: 'Inteira', ini: 0, fim: total }] : []
  const ts = c.secoes.map((s, i) => {
    const ini = i === 0 ? 0 : ev[s.k0].b
    const prox = c.secoes[i + 1]
    return { id: 's' + i, nome: s.nome, ini, fim: prox ? ev[prox.k0].b : total }
  })
  return [...ts, { id: 'tudo', nome: 'Inteira', ini: 0, fim: total }]
}

/** Versão fácil: tríade sem baixo trocado (C7M → C, Am7 → Am, G7sus4 → G, Bm7(b5) → Bdim). */
export function facil(acorde: string): string {
  const a = lerAcorde(acorde)
  if (!a) return acorde
  const s = a.sufixo
  const suf = /^(dim|°|º)/.test(s) || /m7?\(?b5/.test(s) || /ø/.test(s) ? 'dim'
    : /^(m(?!aj)|min|-)/.test(s) ? 'm'
    : /^aug|^\+/.test(s) ? 'aug' : ''
  return escreverAcorde({ ...a, sufixo: suf, baixo: null })
}

/** O acorde como vai tocar: transposto e, se pedido, na versão fácil. */
export const acordeFinal = (acorde: string, transp: number, ehFacil: boolean) => {
  const t = transp ? transpor(acorde, transp) : acorde
  return ehFacil ? facil(t) : t
}

export type Opcoes = { modo: 'acordes' | 'melodia'; nivel: 1 | 2 | 3; arpejo: boolean; comAcordes: boolean; transp: number; facil: boolean; porCompasso: number }
export type Toque = { b: number; d: number; n: number; mao: 'd' | 'e'; v: number; dedo?: number }

/** Tudo o que toca, em batidas, conforme o modo e o nível escolhidos. */
export function toques(ev: Evento[], mel: Nota[], o: Opcoes): Toque[] {
  const out: Toque[] = []
  let ant: number[] | null = null
  for (const e of ev) {
    const nome = acordeFinal(e.acorde, o.transp, o.facil)
    const vc: Voicing | null = voicing(nome, ant)
    if (!vc) continue
    ant = vc.mao
    const raiz = lerAcorde(nome)!.raiz, dd = dedos(vc.mao, raiz, 'd'), de = dedos(vc.mao, raiz, 'e')
    if (o.modo === 'melodia') {
      if (o.comAcordes) vc.mao.forEach((n, i) => out.push({ b: e.b, d: e.d, n: n - 12, mao: 'e', v: 0.4, dedo: de[i] }))
      continue
    }
    if (o.arpejo) {
      out.push({ b: e.b, d: e.d, n: vc.baixo, mao: 'e', v: 0.55, dedo: 5 })
      const ciclo = [...vc.mao, ...vc.mao.slice(1, -1).reverse()]
      for (let t = 0, i = 0; t < e.d; t += 0.5, i++) out.push({ b: e.b + t, d: Math.min(0.5, e.d - t), n: ciclo[i % ciclo.length], mao: 'd', v: 0.5, dedo: dd[vc.mao.indexOf(ciclo[i % ciclo.length])] })
    } else if (o.nivel === 3) {
      for (let t = 0; t < e.d; t++) {
        const noCompasso = (e.b + t) % o.porCompasso
        if (t === 0 || noCompasso === Math.floor(o.porCompasso / 2)) out.push({ b: e.b + t, d: Math.min(e.d - t, o.porCompasso / 2), n: vc.baixo, mao: 'e', v: 0.6, dedo: 5 })
        vc.mao.forEach((n, i) => out.push({ b: e.b + t, d: Math.min(0.8, e.d - t), n, mao: 'd', v: t === 0 ? 0.6 : 0.45, dedo: dd[i] }))
      }
    } else {
      vc.mao.forEach((n, i) => out.push({ b: e.b, d: e.d, n, mao: 'd', v: 0.55, dedo: dd[i] }))
      if (o.nivel === 2) out.push({ b: e.b, d: e.d, n: vc.baixo, mao: 'e', v: 0.6, dedo: 5 })
    }
  }
  if (o.modo === 'melodia') for (const m of mel) out.push({ b: m.b, d: m.d, n: m.n + o.transp, mao: 'd', v: 0.75, ...(m.dedo ? { dedo: m.dedo } : {}) })
  return out.sort((x, y) => x.b - y.b || x.n - y.n)
}

/** Faixa do teclado na tela: do Dó abaixo da nota mais grave ao Dó acima da mais aguda, com ao menos 2 oitavas. */
export function janela(notas: number[], minimo = 24): [number, number] {
  if (!notas.length) return [48, 72]
  let lo = Math.floor(Math.min(...notas) / 12) * 12, hi = Math.ceil((Math.max(...notas) + 1) / 12) * 12
  while (hi - lo < minimo) { if (hi - lo + 12 <= minimo || lo > 36) lo -= 12; else hi += 12 }
  return [Math.max(21, lo), Math.min(108, hi)]
}

/** Dedos de um acorde: direita 1-3-5 (ou 1-2-5 na 1ª inversão), esquerda 5-3-1 (ou 5-2-1 na 2ª). Tétrades: 1-2-3-5 / 5-3-2-1. */
export function dedos(mao: number[], raiz: number, lado: 'd' | 'e'): number[] {
  if (mao.length >= 4) return lado === 'd' ? [1, 2, 3, 5] : [5, 3, 2, 1]
  const inv = mao.findIndex(n => mod(n) === mod(raiz))
  if (lado === 'd') return inv === 2 ? [1, 2, 5] : [1, 3, 5]
  return inv === 1 ? [5, 2, 1] : [5, 3, 1]
}

/** Segundos por batida no andamento escolhido (tempo de 0,4 a 1). */
export const segPorBatida = (bpm: number, tempo: number) => 60 / (bpm * tempo)

/** Índice do acorde que soa na batida (ou -1 antes do primeiro). */
export function acordeEm(ev: Evento[], b: number): number {
  let i = -1
  for (let k = 0; k < ev.length && ev[k].b <= b + 1e-9; k++) i = k
  return i
}

/** Posição na música a partir das batidas tocadas desde o play, com contagem antes e o laço [ini, fim). */
export function posicaoNoLaco(batidas: number, contagem: number, ini: number, fim: number): number {
  const t = batidas - contagem
  if (t < 0) return t
  const len = fim - ini
  return len > 0 ? ini + (t % len) : ini
}

/** "Subir aos poucos": +5% por volta limpa, até 100%. */
export const subir = (tempo: number) => Math.min(1, Math.round((tempo + 0.05) * 100) / 100)

/** Uma linha da cifra para editar as durações: "4 2 2 4". */
export const lerDuracoes = (s: string) => s.split(/[\s,;]+/).filter(Boolean).map(Number)

// ---------- T2: tempo marcado no ritmo, arrastar a troca, melodia tocada na tela ----------

/** Toques no ritmo (em batidas, um por troca, a partir do 1º acorde) → durações; o último tocado e os seguintes ficam como estavam. */
export function duracoesDoToque(toques: number[], antigas: number[]): number[] {
  const out = antigas.slice()
  const ini = toques.map(meio)
  for (let i = 0; i < ini.length - 1 && i < out.length; i++) out[i] = Math.max(0.5, ini[i + 1] - ini[i])
  return out
}

/** Arrasta o começo do acorde k para a batida `novo`: o anterior encolhe ou estica, os seguintes não saem do lugar. */
export function moverTroca(dur: number[], k: number, novo: number): number[] {
  if (k < 1 || k >= dur.length) return dur
  let ini = 0
  for (let i = 0; i < k; i++) ini += dur[i]
  const antes = ini - dur[k - 1], fim = ini + dur[k]
  const b = Math.min(fim - 0.5, Math.max(antes + 0.5, meio(novo)))
  const out = dur.slice()
  out[k - 1] = b - antes
  out[k] = fim - b
  return out
}

/** Teclas apertadas na tela (batida de apertar e de soltar, já na música) → notas em 1/4 de batida, dentro do trecho. */
export function melodiaGravada(apertos: { b0: number; b1: number; n: number }[], ini: number, fim: number): Nota[] {
  const q = (x: number) => Math.round(x * 4) / 4
  const ns = apertos.map(a => ({ b: q(a.b0), b1: q(a.b1), n: a.n })).filter(a => a.b >= ini && a.b < fim).sort((x, y) => x.b - y.b)
  return ns.map((a, i) => {
    const prox = ns.slice(i + 1).find(x => x.b > a.b)?.b ?? fim
    return { b: a.b, d: Math.max(0.25, Math.min(a.b1, prox, fim) - a.b), n: a.n }
  })
}

/** Troca a melodia de um trecho [ini, fim) pela nova, mantendo o resto. */
export const trocarMelodia = (antiga: Nota[], nova: Nota[], ini: number, fim: number) =>
  [...antiga.filter(n => n.b < ini || n.b >= fim), ...nova].sort((x, y) => x.b - y.b || x.n - y.n)

// ---------- T3: modo aula e progresso por trecho ----------

export type Passo = { b: number; notas: Toque[] }
/** "Esperar e confirmar": cada passo é um instante do trecho em que algo começa (acorde, baixo ou nota). */
export function passosDaAula(ts: Toque[], ini: number, fim: number): Passo[] {
  const por = new Map<number, Toque[]>()
  for (const t of ts) if (t.b >= ini && t.b < fim) por.set(t.b, [...(por.get(t.b) ?? []), t])
  return [...por].sort((x, y) => x[0] - y[0]).map(([b, notas]) => ({ b, notas }))
}

/** O passo está feito quando cada nota dele foi tocada na tela (oitava livre para quem toca no teclado de verdade). */
export const passoFeito = (p: Passo, tocadas: number[]) => p.notas.every(t => tocadas.some(n => n % 12 === t.n % 12))

export type Progresso = Record<string, { melhor: number; voltas: number; em: string }>
/** Estrelas de 1 a 5 pelo maior andamento tocado limpo (0 = ainda nada). */
export const estrelasDe = (melhor: number | undefined) => !melhor ? 0 : melhor >= 1 ? 5 : melhor >= 0.85 ? 4 : melhor >= 0.7 ? 3 : melhor >= 0.55 ? 2 : 1

/** Registra uma volta limpa no trecho, no andamento em que foi tocada. */
export function comVolta(p: Progresso, trecho: string, tempo: number, dia: string): Progresso {
  const a = p[trecho]
  return { ...p, [trecho]: { melhor: Math.max(a?.melhor ?? 0, Math.round(tempo * 100) / 100), voltas: (a?.voltas ?? 0) + 1, em: dia } }
}

/** Progresso limpo do banco: só trechos com nome curto e números válidos. */
export function progressoValido(v: unknown): Progresso {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: Progresso = {}
  for (const [k, x] of Object.entries(v as Record<string, { melhor?: unknown; voltas?: unknown; em?: unknown }>).slice(0, 100)) {
    const melhor = Number(x?.melhor), voltas = Number(x?.voltas)
    if (k.length > 80 || !Number.isFinite(melhor) || melhor < 0 || melhor > 1 || !Number.isInteger(voltas) || voltas < 0) continue
    out[k] = { melhor, voltas, em: typeof x?.em === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.em) ? x.em : '' }
  }
  return out
}
