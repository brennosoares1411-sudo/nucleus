// Modo palco: a linha do tempo da música pela estrutura. Cada bloco dura os seus compassos no BPM (o do bloco, senão o da música).
// Bloco que repete outro conta o próprio tempo. Testada em lib/palco.check.ts.

export type BlocoTempo = { id: string; compassos: number; batidas: number; bpm: number | null }
export type Trecho = { id: string; ini: number; dur: number; bpm: number; batidas: number; compassos: number }

export const BPM_SEM_TEMPO = 80

/** Blocos (em ordem) → trechos com início e duração em segundos. */
export function linhaDoTempo(blocos: BlocoTempo[], bpmMusica: number | null): Trecho[] {
  let t = 0
  return blocos.map(b => {
    const bpm = b.bpm ?? bpmMusica ?? BPM_SEM_TEMPO
    const batidas = Math.max(1, b.batidas || 4), compassos = Math.max(1, b.compassos || 1)
    const dur = compassos * batidas * 60 / bpm
    const tr = { id: b.id, ini: t, dur, bpm, batidas, compassos }
    t += dur
    return tr
  })
}

export const duracaoTotal = (ts: Trecho[]) => ts.length ? ts[ts.length - 1].ini + ts[ts.length - 1].dur : 0

export type Posicao = { indice: number; fracao: number; batida: number; compasso: number; tempoNoCompasso: number; fim: boolean }

/** Onde está o tempo t: bloco, fração dentro dele (0–1), batida e compasso (contando de 0). */
export function posicao(ts: Trecho[], t: number): Posicao {
  if (!ts.length) return { indice: -1, fracao: 0, batida: 0, compasso: 0, tempoNoCompasso: 0, fim: true }
  const total = duracaoTotal(ts)
  if (t >= total) { const u = ts.length - 1; return { indice: u, fracao: 1, batida: ts[u].compassos * ts[u].batidas - 1, compasso: ts[u].compassos - 1, tempoNoCompasso: ts[u].batidas - 1, fim: true } }
  const tt = Math.max(0, t)
  let i = 0
  while (i < ts.length - 1 && tt >= ts[i + 1].ini) i++
  const tr = ts[i], dentro = tt - tr.ini
  const batida = Math.floor(dentro * tr.bpm / 60 + 1e-9)
  return { indice: i, fracao: Math.min(1, dentro / tr.dur), batida, compasso: Math.floor(batida / tr.batidas), tempoNoCompasso: batida % tr.batidas, fim: false }
}

/** O inverso: bloco e fração → tempo (arrastar a tela volta o ponto). */
export function tempoDe(ts: Trecho[], indice: number, fracao: number): number {
  if (!ts.length) return 0
  const i = Math.max(0, Math.min(ts.length - 1, indice))
  return ts[i].ini + ts[i].dur * Math.max(0, Math.min(1, fracao))
}

/** Início do compasso em que t está (para voltar ao começo do compasso, não no meio). */
export function inicioDoCompasso(ts: Trecho[], t: number): number {
  const p = posicao(ts, t)
  if (p.indice < 0) return 0
  const tr = ts[p.indice]
  return tr.ini + p.compasso * tr.batidas * 60 / tr.bpm
}

export const relogioPalco = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
