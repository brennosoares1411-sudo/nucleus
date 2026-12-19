// Sala de teclado · importar a melodia de um arquivo MIDI (.mid, por exemplo do MuseScore). Leitor próprio, sem pacote.
// Cada faixa/canal vira uma opção; a escolhida passa pelo "skyline" (a nota mais aguda de cada ataque) e vai para a
// oitava do teclado. Puro: roda em `node lib/midi.check.ts`.
import { melodiaValida, type Nota } from './teclado.ts'

export type FaixaMidi = { nome: string; notas: { b: number; d: number; n: number }[] }

/** Lê um MIDI padrão (formato 0 ou 1, divisão em tiques por semínima). Bateria (canal 10) fica de fora. */
export function lerMidi(buf: Uint8Array): { faixas: FaixaMidi[]; bpm: number | null } | null {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  const txt = (i: number) => String.fromCharCode(buf[i], buf[i + 1], buf[i + 2], buf[i + 3])
  if (buf.length < 14 || txt(0) !== 'MThd') return null
  const div = dv.getUint16(12)
  if (div & 0x8000) return null
  let p = 8 + dv.getUint32(4), bpm: number | null = null, trilha = 0
  const faixas = new Map<string, FaixaMidi>()
  while (p + 8 <= buf.length) {
    const tipo = txt(p), len = dv.getUint32(p + 4), fim = Math.min(buf.length, p + 8 + len)
    p += 8
    if (tipo !== 'MTrk') { p = fim; continue }
    trilha++
    let tick = 0, status = 0, nome = ''
    const abertas = new Map<string, number>()
    const vl = () => { let v = 0, b: number; do { b = buf[p++]; v = (v << 7) | (b & 0x7f) } while (b & 0x80 && p < fim); return v }
    const fx = (ch: number) => { const k = `${trilha}:${ch}`; let f = faixas.get(k); if (!f) { f = { nome: '', notas: [] }; faixas.set(k, f) } return f }
    const fechar = (ch: number, n: number) => { const k = `${ch}:${n}`, t0 = abertas.get(k); if (t0 == null) return; abertas.delete(k); if (ch !== 9 && tick > t0) fx(ch).notas.push({ b: t0 / div, d: (tick - t0) / div, n }) }
    while (p < fim) {
      tick += vl()
      let s = buf[p]
      if (s < 0x80) s = status; else p++
      if (s === 0xff) {
        const t = buf[p++], l = vl()
        if (t === 0x03) nome = new TextDecoder().decode(buf.subarray(p, p + l)).trim()
        if (t === 0x51 && bpm == null && l === 3) bpm = Math.round(60e6 / ((buf[p] << 16) | (buf[p + 1] << 8) | buf[p + 2]))
        if (t === 0x2f) { p = fim; break }
        p += l; continue
      }
      if (s === 0xf0 || s === 0xf7) { p += vl(); continue }
      status = s
      const ev = s & 0xf0, ch = s & 0x0f
      if (ev === 0x90 || ev === 0x80) {
        const n = buf[p++], v = buf[p++]
        if (ev === 0x90 && v > 0) { fechar(ch, n); abertas.set(`${ch}:${n}`, tick) } else fechar(ch, n)
      } else p += ev === 0xc0 || ev === 0xd0 ? 1 : 2
    }
    for (const [k, f] of faixas) if (k.startsWith(trilha + ':') && !f.nome) f.nome = nome || `Faixa ${trilha} · canal ${Number(k.split(':')[1]) + 1}`
    p = fim
  }
  return { faixas: [...faixas.values()].filter(f => f.notas.length).map(f => ({ ...f, notas: f.notas.sort((a, b) => a.b - b.b || b.n - a.n) })), bpm }
}

/** Faixa mais provável de ser a melodia: nome (voz, melodia, lead) e notas na região do canto. */
export function faixaDaMelodia(fs: FaixaMidi[]): number {
  let melhor = 0, nota = -Infinity
  fs.forEach((f, i) => {
    const canto = f.notas.filter(x => x.n >= 55 && x.n <= 84).length / f.notas.length
    const v = (/melod|voz|vocal|lead|canto|voice|sing/i.test(f.nome) ? 2 : 0) + canto + Math.min(1, f.notas.length / 100)
    if (v > nota) { nota = v; melhor = i }
  })
  return melhor
}

/** A nota mais aguda de cada ataque, sem sobreposição. */
export function skyline(ns: { b: number; d: number; n: number }[]) {
  const por = new Map<number, { b: number; d: number; n: number }>()
  for (const x of ns) { const k = Math.round(x.b * 4) / 4, a = por.get(k); if (!a || x.n > a.n) por.set(k, { ...x, b: k }) }
  const l = [...por.values()].sort((a, b) => a.b - b.b)
  return l.map((x, i) => ({ ...x, d: Math.max(0.25, Math.min(x.d, (l[i + 1]?.b ?? Infinity) - x.b)) }))
}

/** Oitava que põe a mediana perto do Sol4 (67), onde a mão direita toca. */
export function oitavaDoTeclado(ns: number[]) {
  if (!ns.length) return 0
  const s = [...ns].sort((a, b) => a - b), med = s[Math.floor(s.length / 2)]
  return Math.round((67 - med) / 12) * 12
}

/** Faixa → melodia da música, começando `deslocar` batidas depois do começo do MIDI. */
export function melodiaDoMidi(f: FaixaMidi, deslocar: number): Nota[] {
  const sk = skyline(f.notas), o = oitavaDoTeclado(sk.map(x => x.n))
  return melodiaValida(sk.map(x => ({ b: x.b + deslocar, d: x.d, n: x.n + o })).filter(x => x.b >= 0))
}

/** Notas da transcrição (Basic Pitch) → faixa em batidas: em cada quarto de batida, a nota mais forte na região do canto. */
export type Ouvida = { t: number; d: number; n: number; a: number }

/** Notas ouvidas → faixa: uma nota por quarto de batida (a mais forte, entre 52 e 88). Se a mesma janela tem a nota e a
 *  oitava de cima, fica a de baixo (o Basic Pitch costuma achar o harmônico da voz). */
export function faixaDaTranscricao(ns: Ouvida[], bpm: number, nome: string, faixa: [number, number] = [52, 88]): FaixaMidi {
  const f = bpm / 60, por = new Map<number, (Ouvida & { b: number })[]>()
  for (const x of ns) {
    if (x.n < faixa[0] || x.n > faixa[1] || x.a < 0.2) continue
    const b = Math.round(x.t * f * 4) / 4
    por.set(b, [...(por.get(b) ?? []), { ...x, b }])
  }
  const notas = [...por.entries()].sort((a, b) => a[0] - b[0]).map(([b, xs]) => {
    const sem = xs.filter(x => !xs.some(y => y.n === x.n - 12))
    const top = sem.reduce((m, x) => (x.a > m.a ? x : m))
    return { b, d: top.d * f, n: top.n }
  })
  return { nome, notas }
}

/** Voz pelo centro do estéreo: notas do canal do meio (E+D) que não aparecem nos lados (E−D) na mesma altura e hora.
 *  Voz principal costuma estar no centro; violão, teclado e efeitos, abertos para os lados. */
export function vozDoCentro(meio: Ouvida[], lados: Ouvida[]): Ouvida[] {
  return meio.filter(x => !lados.some(y => y.n === x.n && y.t < x.t + x.d && x.t < y.t + y.d && y.a > 0.5 * x.a))
}

/** Tutorial de piano ouvido → sequência da melodia, só a ordem das notas (quem ensina toca devagar e para, então o
 *  tempo não serve). Notas que começam juntas (até 70 ms) são um ataque; fica a mais aguda (a mão direita). Ataques só
 *  de mão esquerda (abaixo do Sol3) e notas fracas saem. A mesma nota repetida fica (a melodia repete notas). Vai para a
 *  oitava do teclado. */
export function sequenciaDoTutorial(ns: Ouvida[]): number[] {
  const xs = ns.filter(x => x.a >= 0.3 && x.d >= 0.06).sort((a, b) => a.t - b.t)
  const topo: number[] = []
  for (let i = 0; i < xs.length;) {
    let j = i, alto = xs[i].n
    while (j + 1 < xs.length && xs[j + 1].t - xs[i].t <= 0.07) { j++; alto = Math.max(alto, xs[j].n) }
    if (alto >= 55) topo.push(alto)
    i = j + 1
  }
  const o = oitavaDoTeclado(topo)
  return topo.map(n => n + o)
}

/** Ritmo batido: cada toque (b0–b1, em batidas) recebe a próxima nota da sequência, a partir de `pos`. */
export function notasNoRitmo(toques: { b0: number; b1: number }[], seq: number[], pos: number) {
  const ord = [...toques].sort((a, b) => a.b0 - b.b0)
  return { apertos: ord.slice(0, Math.max(0, seq.length - pos)).map((t, i) => ({ ...t, n: seq[pos + i] })), pos: Math.min(seq.length, pos + ord.length) }
}
