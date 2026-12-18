// Sala de teclado · som. Usa o mesmo piano (Salamander, CC BY 3.0) e o clique do tocador do Estúdio.
// Tudo é agendado no Transport do Tone em batidas: contagem antes, depois o trecho em laço.
import { notaTone } from '@/lib/teoria'
import type { Toque } from '@/lib/teclado'
import { preparar } from '../../estudio/musica/[id]/motor'

export type Plano = {
  toques: Toque[]; ini: number; fim: number; bpm: number; contagem: number; porCompasso: number
  metronomo: { current: boolean }; mudo: { current: { d: boolean; e: boolean } }
}

/** Começa a tocar e devolve quantas batidas passaram desde o play (volta a `contagem` a cada laço). */
export async function tocar(p: Plano): Promise<() => number> {
  const k = await preparar()
  const { T } = k
  const tr = T.getTransport()
  tr.stop(); tr.cancel(0); tr.loop = false
  k.piano.releaseAll()
  tr.bpm.value = p.bpm
  const ppq = tr.PPQ
  const em = (b: number) => Math.round(b * ppq) + 'i'
  const seg = (b: number) => b * 60 / tr.bpm.value
  for (let i = 0; i < p.contagem; i++) tr.schedule(t => k.clique.triggerAttackRelease(i % p.porCompasso === 0 ? 'C6' : 'C5', '32n', t), em(i))
  for (let b = Math.ceil(p.ini); b < p.fim; b++) {
    const forte = b % p.porCompasso === 0
    tr.schedule(t => { if (p.metronomo.current) k.clique.triggerAttackRelease(forte ? 'C6' : 'C5', '32n', t) }, em(b - p.ini + p.contagem))
  }
  for (const x of p.toques) {
    if (x.b < p.ini || x.b >= p.fim) continue
    const d = Math.min(x.d, p.fim - x.b)
    tr.schedule(t => { if (!p.mudo.current[x.mao]) k.piano.triggerAttackRelease(notaTone(x.n), seg(d) * 0.97, t, x.v) }, em(x.b - p.ini + p.contagem))
  }
  tr.loopStart = em(p.contagem)
  tr.loopEnd = em(p.contagem + p.fim - p.ini)
  tr.loop = true
  tr.start('+0.05')
  return () => tr.state === 'started' ? tr.ticks / ppq : 0
}

export async function mudarAndamento(bpm: number) {
  const { T } = await preparar()
  T.getTransport().bpm.value = bpm
}

export async function parar() {
  const { T, piano } = await preparar()
  const tr = T.getTransport()
  tr.stop(); tr.cancel(0); tr.loop = false
  piano.releaseAll()
}

/** Uma tecla tocada na tela. */
export async function nota(n: number) {
  const { piano } = await preparar()
  piano.triggerAttackRelease(notaTone(n), 0.9, undefined, 0.7)
}

/** Um passo da aula, para ouvir. */
export async function acorde(ns: number[]) {
  const { piano, T } = await preparar()
  const t = T.now()
  ns.forEach(n => piano.triggerAttackRelease(notaTone(n), 1.2, t, 0.6))
}
