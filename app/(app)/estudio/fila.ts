'use client'
// Estúdio · a fila de fitas no aparelho (IndexedDB) e a rede de verdade (Drive direto, com a nossa rota de plano B).
// A lógica (pedaços, tentativas, nada se perde) fica em lib/fila-audio.ts.
import { ErroFila, novoItem, processar, type Armazem, type ItemFila, type Rede } from '@/lib/fila-audio'
import { confirmarFita, registrarFita } from './acoes-fitas'

// ---------- armazém: IndexedDB ----------
const BANCO = 'nucleus-estudio'
let aberto: Promise<IDBDatabase> | null = null
function abrir() {
  return aberto ??= new Promise((ok, falha) => {
    const r = indexedDB.open(BANCO, 1)
    r.onupgradeneeded = () => { r.result.createObjectStore('fila', { keyPath: 'id' }); r.result.createObjectStore('audios') }
    r.onsuccess = () => ok(r.result)
    r.onerror = () => { aberto = null; falha(r.error) }
  })
}
async function pedir<T>(loja: 'fila' | 'audios', modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrir()
  return new Promise((ok, falha) => {
    const t = db.transaction(loja, modo), r = f(t.objectStore(loja))
    t.oncomplete = () => ok(r.result as T)
    t.onerror = () => falha(t.error)
  })
}
export const armazem: Armazem<Blob> = {
  listar: () => pedir<ItemFila[]>('fila', 'readonly', s => s.getAll()),
  guardar: async i => { await pedir('fila', 'readwrite', s => s.put(i)) },
  tirar: async id => { await pedir('fila', 'readwrite', s => s.delete(id)); await pedir('audios', 'readwrite', s => s.delete(id)) },
  audio: async id => (await pedir<Blob | undefined>('audios', 'readonly', s => s.get(id))) ?? null,
}
export const audioLocal = (id: string) => armazem.audio(id).catch(() => null)

// ---------- rede ----------
const MODO = 'estudio-envio' // 'direto' (aparelho → Drive) ou 'rota' (aparelho → nossa rota → Drive)
const PRONTA = 'pronta:'
const semRede = (e: unknown) => e instanceof TypeError && typeof navigator !== 'undefined' && !navigator.onLine
function deServidor<T>(r: { erro?: string } & T): T {
  if (r.erro) throw new ErroFila('outro', r.erro)
  return r
}
async function json(url: string, init: RequestInit) {
  let r: Response
  try { r = await fetch(url, init) } catch (e) { throw new ErroFila(semRede(e) ? 'offline' : 'outro', 'Sem conexão com o servidor.') }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new ErroFila('outro', j.erro ?? `Erro ${r.status}`)
  return j
}
function resposta(j: { estado?: string; recebido?: number }, total: number) {
  if (j.estado === 'vencida') throw new ErroFila('sessao', 'A sessão de envio venceu; abrindo outra.')
  return j.estado === 'pronto' ? total : j.recebido ?? 0
}

export const rede: Rede<Blob> = {
  async registrar(i) {
    try { deServidor(await registrarFita(i)) } catch (e) { if (semRede(e)) throw new ErroFila('offline', 'Sem internet.'); throw e }
  },
  async abrirSessao(i) {
    const j = await json('/api/estudio/envio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: i.id }) })
    return j.pronta ? PRONTA + i.id : j.sessao
  },
  async recebido(i, sessao, total) {
    if (sessao.startsWith(PRONTA)) return total
    return resposta(await json('/api/estudio/envio', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: i.id }) }), total)
  },
  async enviar(i, sessao, ini, fim, pedaco) {
    if (sessao.startsWith(PRONTA)) return 'pronto'
    if (localStorage.getItem(MODO) !== 'rota') {
      try {
        const r = await fetch(sessao, { method: 'PUT', headers: { 'Content-Range': `bytes ${ini}-${fim}/${i.tamanho}` }, body: pedaco })
        if (r.status === 200 || r.status === 201) return 'pronto'
        if (r.status === 404 || r.status === 410) throw new ErroFila('sessao', 'A sessão de envio venceu; abrindo outra.')
        if (r.status === 308) {
          const m = /bytes=0-(\d+)/.exec(r.headers.get('range') ?? '')
          if (m && Number(m[1]) !== fim) throw new ErroFila('outro', 'O Drive recebeu só parte do pedaço; retomando.')
          return 'continua'
        }
        throw new ErroFila('outro', `O Drive recusou o pedaço (${r.status}).`)
      } catch (e) {
        if (e instanceof ErroFila) throw e
        if (semRede(e)) throw new ErroFila('offline', 'Sem internet.')
        // Com internet e mesmo assim bloqueado: o navegador não deixou falar direto com o Google (CORS). Vai pela rota.
        localStorage.setItem(MODO, 'rota')
      }
    }
    const j = await json(`/api/estudio/envio?id=${i.id}&ini=${ini}&fim=${fim}`, { method: 'PUT', body: pedaco })
    const n = resposta(j, i.tamanho)
    if (n === i.tamanho) return 'pronto'
    if (n !== fim + 1) throw new ErroFila('outro', 'O Drive recebeu só parte do pedaço; retomando.')
    return 'continua'
  },
  async confirmar(i) {
    try { deServidor(await confirmarFita(i.id)) } catch (e) { if (semRede(e)) throw new ErroFila('offline', 'Sem internet.'); throw e }
  },
}

// ---------- quem roda e quem ouve ----------
export type EstadoFila = { itens: ItemFila[]; rodando: boolean; offline: boolean }
let estado: EstadoFila = { itens: [], rodando: false, offline: false }
const ouvintes = new Set<(e: EstadoFila) => void>()
const avisar = (mudar: Partial<EstadoFila>) => { estado = { ...estado, ...mudar }; ouvintes.forEach(f => f(estado)) }
export function ouvirFila(f: (e: EstadoFila) => void) { ouvintes.add(f); f(estado); return () => { ouvintes.delete(f) } }
export const estadoFila = () => estado

let pendente = false
/** Roda a fila (uma de cada vez). Devolve os ids que chegaram ao Drive. */
export async function rodarFila(forcar = false): Promise<string[]> {
  if (estado.rodando) { pendente = true; return [] }
  avisar({ rodando: true })
  const prontas: string[] = []
  try {
    if (forcar) for (const i of await armazem.listar()) await armazem.guardar({ ...i, proxima: 0 })
    do {
      pendente = false
      const r = await processar(armazem, rede, Date.now(), () => armazem.listar().then(itens => avisar({ itens })))
      prontas.push(...r.prontas)
      avisar({ offline: r.offline })
    } while (pendente)
  } catch { /* IndexedDB indisponível: a fita já foi avisada na hora de guardar */ }
  finally { avisar({ rodando: false, itens: await armazem.listar().catch(() => []) }) }
  return prontas
}

/** Guarda a gravação no aparelho primeiro (nada se perde) e tenta subir. */
export async function guardarFita(d: { id: string; titulo: string; audio: Blob; mime?: string; duracao: number; picos: number[]; origem?: ItemFila['origem']; musica_id?: string | null; analise?: ItemFila['analise']; papel?: string | null; nova?: boolean; criada_em?: string }) {
  const item = novoItem({ criada_em: d.criada_em, nova: d.nova, id: d.id, titulo: d.titulo, mime: d.mime || d.audio.type || 'audio/mp4', tamanho: d.audio.size, duracao: d.duracao, picos: d.picos, origem: d.origem, musica_id: d.musica_id ?? null, analise: d.analise ?? null, papel: d.papel ?? undefined })
  await pedir('audios', 'readwrite', s => s.put(d.audio, d.id))
  await armazem.guardar(item)
  avisar({ itens: await armazem.listar() })
  return item
}

/** Muda algo da fita que ainda não chegou ao banco (título, música). */
export async function mudarNaFila(id: string, mudar: Partial<Pick<ItemFila, 'titulo' | 'musica_id' | 'nova'>>) {
  const i = (await armazem.listar()).find(x => x.id === id)
  if (!i) return false
  await armazem.guardar({ ...i, ...mudar })
  avisar({ itens: await armazem.listar() })
  return i.etapa === 'registrar'
}

/** Desiste de uma fita que está no aparelho. */
export async function tirarDaFila(id: string) {
  await armazem.tirar(id).catch(() => null)
  avisar({ itens: await armazem.listar().catch(() => []) })
}
