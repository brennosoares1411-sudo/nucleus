'use client'
// Estúdio · importar do WhatsApp: o que o aparelho faz com o .zip e onde o progresso fica guardado (IndexedDB, neste navegador).
import { faixaDaEntrada, type EntradaZip, type Ler, type TipoLido } from '@/lib/whats'
import { codificarWav } from '@/lib/wav'
import type { Analise } from '@/lib/fila-audio'

/** O que já se sabe de cada mensagem. `id` é o do áudio no Estúdio (escolhido uma vez, para nunca duplicar). */
export type Nota = { fora?: boolean; lido?: boolean; falha?: string; tipo?: TipoLido; titulo?: string; letra?: string; falado?: string
  id?: string; analise?: Analise; duracao?: number; picos?: number[]; feito?: boolean }
export type Grupo = { id: string; titulo: string; itens: string[]; destino: string | null; fora?: boolean; feito?: boolean }
export type Guardado = { notas: Record<string, Nota>; grupos: Grupo[] }

let aberto: Promise<IDBDatabase> | null = null
const abrir = () => aberto ??= new Promise((ok, falha) => {
  const r = indexedDB.open('nucleus-importar', 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('whats') }
  r.onsuccess = () => ok(r.result)
  r.onerror = () => { aberto = null; falha(r.error) }
})
async function pedir<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const t = (await abrir()).transaction('whats', modo), r = f(t.objectStore('whats'))
  return new Promise((ok, falha) => { t.oncomplete = () => ok(r.result as T); t.onerror = () => falha(t.error); t.onabort = () => falha(t.error) })
}
export const lerGuardado = async (): Promise<Guardado> => await pedir<Guardado | undefined>('readonly', s => s.get('estado')) ?? { notas: {}, grupos: [] }
export const guardar = (g: Guardado) => pedir<void>('readwrite', s => s.put(g, 'estado'))

export const lerDe = (f: File): Ler => async (a, b) => new Uint8Array(await f.slice(a, b).arrayBuffer())

/** Um arquivo de dentro do zip, sem ler o resto. */
export async function abrirEntrada(f: File, e: EntradaZip, mime: string): Promise<Blob> {
  const { ini, fim } = await faixaDaEntrada(lerDe(f), e), pedaco = f.slice(ini, fim)
  if (e.metodo !== 0 && e.metodo !== 8) throw new Error('Este arquivo está comprimido de um jeito que o navegador não abre.')
  const fluxo = e.metodo === 8 ? pedaco.stream().pipeThrough(new DecompressionStream('deflate-raw')) : pedaco.stream()
  return new Blob([await new Response(fluxo).arrayBuffer()], { type: mime })
}

/** Começo do áudio em WAV leve (16 kHz, mono, até 2 min 10 s), para o que não cabe no envio: vídeo e áudio longo. */
export async function comecoLeve(b: AudioBuffer): Promise<Blob> {
  const s = Math.min(b.duration, 130), ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(s * 16000)), 16000), src = ctx.createBufferSource()
  src.buffer = b; src.connect(ctx.destination); src.start()
  return new Blob([codificarWav([(await ctx.startRendering()).getChannelData(0)], 16000) as BlobPart], { type: 'audio/wav' })
}
