'use client'
// Cópia de trabalho do Diário e das Anotações no aparelho (memória + IndexedDB) e o disparo da sincronização.
// As telas só falam com este arquivo: funcionam igual com ou sem internet.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { lerGps } from './exif'
import { campos, sincronizar, TABELAS_SYNC, type Linha, type Local, type Remoto, type Tabela } from './sync'

export const novoId = () => crypto.randomUUID()
export const banco = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)

type Estado = { pronto: boolean; versao: number; pendentes: number; sincronizando: boolean; online: boolean; erro: string | null }
const memoria = Object.fromEntries(TABELAS_SYNC.map(t => [t, new Map<string, Linha>()])) as Record<Tabela, Map<string, Linha>>
let estado: Estado = { pronto: false, versao: 0, pendentes: 0, sincronizando: false, online: true, erro: null }
const parado = estado
const ouvintes = new Set<() => void>()
function mudou(p: Partial<Estado> = {}) {
  const pendentes = TABELAS_SYNC.reduce((s, t) => s + [...memoria[t].values()].filter(l => l._sujo).length, 0)
  estado = { ...estado, ...p, pendentes, versao: estado.versao + 1 }
  ouvintes.forEach(f => f())
}

// ---------- IndexedDB ----------
let idb: Promise<IDBDatabase> | null = null
let uid = ''
function abrir(nome: string) {
  return new Promise<IDBDatabase>((ok, falha) => {
    const p = indexedDB.open(nome, 1)
    p.onupgradeneeded = () => { for (const s of ['linhas', 'fotos', 'cache']) p.result.createObjectStore(s) }
    p.onsuccess = () => ok(p.result)
    p.onerror = () => falha(p.error)
  })
}
async function usar<T>(loja: 'linhas' | 'fotos' | 'cache', modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await idb!
  return new Promise<T>((ok, falha) => {
    const tx = db.transaction(loja, modo), r = f(tx.objectStore(loja))
    tx.oncomplete = () => ok(r.result)
    tx.onerror = tx.onabort = () => falha(tx.error)
  })
}

let canal: BroadcastChannel | null = null
function aplicar(t: Tabela, id: string, linha: Linha | null) {
  if (!memoria[t]) return // tabela que saiu do app (Notas, Artigos): ignora
  if (linha) memoria[t].set(id, linha); else memoria[t].delete(id)
}
/** Muda uma linha na memória na hora e grava no aparelho (e avisa outras abas). */
function mudarLinha(t: Tabela, id: string, f: (atual: Linha | undefined) => Linha | null | undefined) {
  const nova = f(memoria[t].get(id))
  if (nova === undefined) return Promise.resolve()
  aplicar(t, id, nova)
  canal?.postMessage({ t, id, linha: nova })
  mudou()
  return usar<unknown>('linhas', 'readwrite', s => (nova ? s.put({ tabela: t, linha: nova }, `${t}/${id}`) : s.delete(`${t}/${id}`)) as IDBRequest<unknown>)
    .then(() => {}, () => mudou({ erro: 'O aparelho não conseguiu guardar. Libere espaço e tente de novo.' }))
}

let iniciado: Promise<void> | null = null
export function iniciarLoja() {
  return iniciado ??= (async () => {
    // getSession lê o cookie (funciona sem internet); o id fica guardado para quando a sessão não puder ser renovada.
    const { data } = await banco().auth.getSession()
    uid = data.session?.user.id ?? localStorage.getItem('nucleus-uid') ?? 'sem-usuario'
    if (data.session) localStorage.setItem('nucleus-uid', uid)
    idb = abrir(`nucleus-${uid}`)
    for (const r of await usar<{ tabela: Tabela; linha: Linha }[]>('linhas', 'readonly', s => s.getAll())) {
      if (memoria[r.tabela]) aplicar(r.tabela, r.linha.id, r.linha)
      else usar('linhas', 'readwrite', s => s.delete(`${r.tabela}/${r.linha.id}`)).catch(() => null) // limpa o que sobrou de módulos removidos
    }
    canal = new BroadcastChannel('nucleus-loja')
    canal.onmessage = e => { aplicar(e.data.t, e.data.id, e.data.linha); mudou() }
    addEventListener('online', () => { mudou({ online: true }); pedirSync(true, 0) })
    addEventListener('offline', () => mudou({ online: false }))
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pedirSync(true, 0) })
    navigator.storage?.persist?.().catch(() => null) // pede ao navegador para não apagar o que ainda não subiu
    mudou({ pronto: true, online: navigator.onLine })
    pedirSync(true, 0)
  })()
}

// ---------- Escrita ----------
export function salvar(t: Tabela, id: string, dados: Record<string, unknown>) {
  if (t === 'registros' && Array.isArray(dados.fotos)) { // leva junto o lugar das fotos novas
    const antes = (memoria.registros.get(id)?.locais ?? {}) as Record<string, [number, number]>
    const locais = { ...antes }
    for (const f of dados.fotos as string[]) if (geotags.has(f)) locais[f] = geotags.get(f)!
    dados = { ...dados, locais }
  }
  const p = mudarLinha(t, id, a => ({ ...a, ...dados, id, _rev: a?._rev ?? null, _v: (a?._v ?? 0) + 1, _sujo: true, _apagado: false }))
  pedirSync(false)
  return p
}
export function apagar(t: Tabela, id: string) {
  const p = mudarLinha(t, id, a => a ? { ...a, _v: (a._v ?? 0) + 1, _sujo: true, _apagado: true } : undefined)
  pedirSync(false)
  return p
}
export const linhas = <T,>(t: Tabela) => [...memoria[t].values()].filter(l => !l._apagado) as unknown as T[]
export const linha = <T,>(t: Tabela, id: string) => { const l = memoria[t].get(id); return l && !l._apagado ? l as unknown as T : undefined }

export function useLoja() {
  const e = useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado, () => parado)
  useEffect(() => { iniciarLoja().catch(() => mudou({ erro: 'Este navegador não deixou guardar no aparelho.' })) }, [])
  return e
}

// ---------- Sincronização ----------
function remoto(): Remoto {
  const sb = banco()
  const falha = (e: { message: string } | null) => { if (e) throw new Error(e.message) }
  return {
    async listar(t) {
      const todas: Linha[] = []
      for (let de = 0; ; de += 1000) { // a API devolve no máximo 1000 por vez
        const { data, error } = await sb.from(t).select('*').order('id').range(de, de + 999)
        falha(error); todas.push(...(data as Linha[]))
        if (data!.length < 1000) return todas
      }
    },
    async obter(t, id) { const { data, error } = await sb.from(t).select('*').eq('id', id).maybeSingle(); falha(error); return data },
    async inserir(t, l) {
      const { data, error } = await sb.from(t).insert(campos(l)).select().single()
      if (error?.code === '23505') return null
      falha(error); return data
    },
    async atualizar(t, l, rev) { const { data, error } = await sb.from(t).update(campos(l)).eq('id', l.id).eq('atualizado_em', rev).select().maybeSingle(); falha(error); return data },
    async apagar(t, id, rev) {
      const antes = t === 'registros' ? anexosDe(memoria.registros.get(id)) : undefined
      const { data, error } = await sb.from(t).delete().eq('id', id).eq('atualizado_em', rev).select('id'); falha(error)
      const emUso = new Set([...memoria.registros.values()].filter(l => l.id !== id && !l._apagado).flatMap(l => anexosDe(l) ?? []))
      const soltas = antes?.filter(c => !emUso.has(c)) ?? [] // uma cópia de conflito pode usar a mesma foto
      if (data!.length && soltas.length) { await sb.storage.from('diario').remove(soltas); await sb.from('anexos').delete().in('caminho', soltas) }
      return data!.length > 0
    },
  }
}

const anexosDe = (l?: Linha) => l ? [...(l.fotos as string[] ?? []), ...(l.audios as string[] ?? [])] : undefined
type FotoLocal = { blob: Blob; enviada: boolean }
async function enviarFotosPendentes() {
  const sb = banco()
  const chaves = await usar<IDBValidKey[]>('fotos', 'readonly', s => s.getAllKeys())
  for (const caminho of chaves as string[]) {
    const f = await usar<FotoLocal>('fotos', 'readonly', s => s.get(caminho))
    if (f.enviada) continue
    const { error } = await sb.storage.from('diario').upload(caminho, f.blob, { contentType: f.blob.type })
    if (error && !/exists|duplicate/i.test(error.message)) throw new Error(error.message)
    const r = await sb.from('anexos').insert({ caminho })
    if (r.error && r.error.code !== '23505') throw new Error(r.error.message)
    await usar('fotos', 'readwrite', s => s.put({ ...f, enviada: true }, caminho))
  }
}

let espera: ReturnType<typeof setTimeout> | undefined
let puxarNaProxima = false
export function pedirSync(puxar: boolean, ms = 2500) {
  puxarNaProxima ||= puxar
  clearTimeout(espera)
  espera = setTimeout(rodar, ms)
}
async function rodar() {
  if (!navigator.onLine || !estado.pronto) return
  await navigator.locks.request('nucleus-sync', async () => {
    const puxar = puxarNaProxima; puxarNaProxima = false
    // Sem sessão não se sincroniza: o banco responderia vazio e pareceria que tudo foi apagado.
    const { data } = await banco().auth.getSession()
    if (data.session?.user.id !== uid) return mudou({ erro: 'Entre de novo para sincronizar. O que você escreveu está guardado no aparelho.' })
    mudou({ sincronizando: true })
    try {
      await enviarFotosPendentes()
      const local: Local = { todas: async t => [...memoria[t].values()].map(l => ({ ...l })), mudar: mudarLinha }
      const { erro } = await sincronizar(local, remoto(), novoId, puxar)
      mudou({ sincronizando: false, erro: erro && `Algo não subiu: ${erro}` })
    } catch (e) {
      puxarNaProxima ||= puxar
      mudou({ sincronizando: false, erro: navigator.onLine ? `Não sincronizou: ${(e as Error).message}` : null })
    }
  })
}

// ---------- Fotos ----------
/** Comprime no aparelho (JPEG, no máximo 1400 px) e guarda; sobe quando houver internet. */
const geotags = new Map<string, [number, number]>()
export async function guardarFoto(arquivo: Blob) {
  await iniciarLoja()
  const gps = await lerGps(arquivo)
  const bmp = await createImageBitmap(arquivo)
  const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const blob = await new Promise<Blob>((ok, falha) => c.toBlob(b => b ? ok(b) : falha(new Error('Foto não abriu')), 'image/jpeg', .82))
  const caminho = `${uid}/${novoId()}.jpg`
  await usar('fotos', 'readwrite', s => s.put({ blob, enviada: false } satisfies FotoLocal, caminho))
  if (gps) geotags.set(caminho, gps)
  pedirSync(false)
  return caminho
}

const EXT: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3' }
/** Guarda um áudio gravado no aparelho; sobe junto com as fotos quando houver internet. */
export async function guardarAudio(blob: Blob) {
  await iniciarLoja()
  const tipo = blob.type.split(';')[0]
  const caminho = `${uid}/${novoId()}.${EXT[tipo] ?? 'webm'}`
  await usar('fotos', 'readwrite', s => s.put({ blob: new Blob([blob], { type: tipo }), enviada: false } satisfies FotoLocal, caminho))
  pedirSync(false)
  return caminho
}

const enderecos = new Map<string, string>()
export function useFoto(caminho: string) {
  const [url, setUrl] = useState(enderecos.get(caminho))
  useEffect(() => {
    let vale = true
    ;(async () => {
      if (!enderecos.has(caminho)) {
        await iniciarLoja()
        let f = await usar<FotoLocal | undefined>('fotos', 'readonly', s => s.get(caminho))
        if (!f) { // foto de outro aparelho: baixa uma vez e guarda
          const { data } = await banco().storage.from('diario').download(caminho)
          if (!data) return
          f = { blob: data, enviada: true }
          await usar('fotos', 'readwrite', s => s.put(f!, caminho))
        }
        enderecos.set(caminho, URL.createObjectURL(f.blob))
      }
      if (vale) setUrl(enderecos.get(caminho))
    })().catch(() => null)
    return () => { vale = false }
  }, [caminho])
  return url
}

// ---------- Cache de leitura (linha do dia, itens que podem ser citados): mostra o último visto sem internet ----------
export function useCache<T>(chave: string, buscar: () => Promise<T>) {
  const [valor, setValor] = useState<T>()
  useEffect(() => {
    let vale = true
    ;(async () => {
      await iniciarLoja()
      const guardado = await usar<T | undefined>('cache', 'readonly', s => s.get(chave))
      if (vale) setValor(guardado)
      if (!navigator.onLine) return
      const novo = await buscar()
      await usar('cache', 'readwrite', s => s.put(novo, chave))
      if (vale) setValor(novo)
    })().catch(() => null)
    return () => { vale = false }
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps
  return valor
}
