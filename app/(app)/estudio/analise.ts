'use client'
// Estúdio · o que o aparelho faz com o áudio de uma fita: decodificar, achar tom e BPM, montar o WAV.
// Nada disso sai do aparelho; o áudio do Drive chega por trechos pela nossa rota.
import { picos as calcularPicos } from '@/lib/estudio-audio'
import type { Analise } from '@/lib/fila-audio'
import { detectarBpm } from '@/lib/bpm'
import { detectarTom } from '@/lib/tom'
import { codificarWav, cortar } from '@/lib/wav'
import { audioLocal } from './fila'

/** Decodifica (null quando o aparelho não entende o formato, como .opus no Safari antigo). */
export async function decodificar(audio: Blob): Promise<AudioBuffer | null> {
  const ctx = new AudioContext()
  try { return await ctx.decodeAudioData(await audio.arrayBuffer()) } catch { return null } finally { ctx.close().catch(() => null) }
}

/** Mistura os canais em um (o tom e o BPM não precisam de estéreo). */
function mono(b: AudioBuffer) {
  if (b.numberOfChannels === 1) return b.getChannelData(0)
  const out = new Float32Array(b.length)
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) out[i] += d[i] / b.numberOfChannels }
  return out
}

/** Tom, BPM, duração e onda. Dá uma folga ao navegador antes (a conta leva alguns décimos de segundo). */
export async function analisar(b: AudioBuffer): Promise<{ analise: Analise; duracao: number; picos: number[] }> {
  await new Promise(r => setTimeout(r, 30))
  const d = mono(b)
  const t = detectarTom(d, b.sampleRate), p = detectarBpm(d, b.sampleRate)
  return { analise: { tom: t?.tom ?? null, tom_alt: t?.alt ?? null, bpm: p?.bpm ?? null, bpm_alt: p?.alt ?? null }, duracao: b.duration, picos: calcularPicos(d) }
}

/** O áudio inteiro de uma fita: do aparelho, se ainda está nele; senão do Drive, trecho a trecho. */
export async function audioDaFita(id: string, noDrive: boolean): Promise<Blob> {
  const local = await audioLocal(id)
  if (local) return local
  if (!noDrive) throw new Error('O áudio ainda está no aparelho onde foi gravado.')
  const partes: Blob[] = []
  let ini = 0, total = Infinity, tipo = ''
  while (ini < total) {
    const r = await fetch(`/api/estudio/audio/${id}`, { headers: { Range: `bytes=${ini}-` } })
    if (!r.ok) throw new Error('O Drive não entregou o áudio.')
    tipo ||= r.headers.get('content-type') ?? ''
    const faixa = /\/(\d+)$/.exec(r.headers.get('content-range') ?? '')
    const b = await r.blob()
    partes.push(b)
    total = faixa ? Number(faixa[1]) : b.size
    if (!b.size) break
    ini += b.size
  }
  return new Blob(partes, { type: tipo })
}

/** Baixa o WAV (com o aparado, se houver) para levar ao FL Studio. */
export function baixarWav(b: AudioBuffer, nome: string, ini = 0, fim = Infinity) {
  const canais = cortar(Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)), b.sampleRate, ini, fim)
  const url = URL.createObjectURL(new Blob([codificarWav(canais, b.sampleRate) as BlobPart], { type: 'audio/wav' }))
  const a = document.createElement('a')
  a.href = url; a.download = `${nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w .()-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'fita'}.wav`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
