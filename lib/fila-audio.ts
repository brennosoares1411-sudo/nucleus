// Estúdio · fila de fitas no aparelho. A gravação fica guardada aqui (IndexedDB no navegador)
// até o Drive confirmar; nenhuma etapa apaga o áudio antes disso. Lógica pura: o armazém e a rede
// são injetados, para o teste em `node lib/fila-audio.check.ts` e para o plano B do envio (pela nossa rota).
import { proximoPedaco } from './estudio-audio.ts'

export type Etapa = 'registrar' | 'enviar' | 'confirmar'
/** Tom e BPM detectados no aparelho (S7); vão junto quando a fita é registrada. */
export type Analise = { tom: string | null; tom_alt: string | null; bpm: number | null; bpm_alt: number | null }
export type ItemFila = {
  id: string; titulo: string; mime: string; tamanho: number; duracao: number; picos: number[]
  origem: 'nucleus' | 'importada' | 'whats'; musica_id: string | null; criada_em: string; papel?: string | null
  nova?: boolean // a fita cria a música dela ao ser registrada
  etapa: Etapa; sessao: string | null; enviados: number
  tentativas: number; proxima: number; erro: string | null
  analise?: Analise | null
}
export type Pedaco = { size: number }
export interface Armazem<B extends Pedaco = Pedaco> {
  listar(): Promise<ItemFila[]>
  guardar(i: ItemFila): Promise<void>
  tirar(id: string): Promise<void>
  /** O áudio guardado (o Blob no navegador). */
  audio(id: string): Promise<B & { slice(a: number, b: number): B } | null>
}
export interface Rede<B extends Pedaco = Pedaco> {
  /** Cria a linha da fita no banco (sem o áudio); repetir não duplica. */
  registrar(i: ItemFila): Promise<void>
  /** Abre a sessão de envio no Drive e devolve o endereço dela. */
  abrirSessao(i: ItemFila): Promise<string>
  /** Quantos bytes o Drive já recebeu nessa sessão (para continuar de onde parou). */
  recebido(i: ItemFila, sessao: string, total: number): Promise<number>
  /** Envia um pedaço; 'pronto' quando o Drive fecha o arquivo. */
  enviar(i: ItemFila, sessao: string, ini: number, fim: number, pedaco: B): Promise<'continua' | 'pronto'>
  /** O servidor acha o arquivo no Drive e guarda o id na fita. */
  confirmar(i: ItemFila): Promise<void>
}

/** offline: sem internet (tenta de novo quando voltar, sem contar tentativa). sessao: a sessão do Drive venceu (abre outra). */
export class ErroFila extends Error {
  tipo: 'offline' | 'sessao' | 'outro'
  constructor(tipo: 'offline' | 'sessao' | 'outro', msg: string) { super(msg); this.tipo = tipo }
}

/** Espera entre tentativas: 5 s, 10 s, 20 s… até 30 min. */
export const atraso = (n: number) => Math.min(30 * 60_000, 5000 * 2 ** Math.max(0, n - 1))

export function novoItem(d: Pick<ItemFila, 'id' | 'titulo' | 'mime' | 'tamanho' | 'duracao' | 'picos'> & Partial<Pick<ItemFila, 'origem' | 'musica_id' | 'criada_em' | 'analise' | 'papel' | 'nova'>>): ItemFila {
  const definidos = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) as typeof d
  return { origem: 'nucleus', musica_id: null, criada_em: new Date().toISOString(), ...definidos, etapa: 'registrar', sessao: null, enviados: 0, tentativas: 0, proxima: 0, erro: null }
}

export type Relatorio = { prontas: string[]; falhas: string[]; offline: boolean }

/** Leva cada fita da fila o mais longe possível. Só tira da fila depois de 'confirmar'. */
export async function processar<B extends Pedaco>(arm: Armazem<B>, rede: Rede<B>, agora = Date.now(), aoAvancar?: (i: ItemFila) => void): Promise<Relatorio> {
  const rel: Relatorio = { prontas: [], falhas: [], offline: false }
  const itens = (await arm.listar()).filter(i => i.proxima <= agora).sort((a, b) => a.criada_em.localeCompare(b.criada_em))
  for (const original of itens) {
    let i = { ...original }
    const salvar = async (mudar: Partial<ItemFila>) => { i = { ...i, ...mudar }; await arm.guardar(i); aoAvancar?.(i) }
    try {
      if (i.etapa === 'registrar') { await rede.registrar(i); await salvar({ etapa: 'enviar' }) }
      if (i.etapa === 'enviar') {
        const audio = await arm.audio(i.id)
        if (!audio) throw new ErroFila('outro', 'O áudio sumiu do aparelho.')
        if (!i.sessao) await salvar({ sessao: await rede.abrirSessao(i), enviados: 0 })
        else if (i.enviados > 0) await salvar({ enviados: await rede.recebido(i, i.sessao!, audio.size) })
        let fim = i.enviados >= audio.size
        while (!fim) {
          const t = proximoPedaco(i.enviados, audio.size)
          const r = await rede.enviar(i, i.sessao!, t.ini, t.fim, audio.slice(t.ini, t.fim + 1))
          fim = r === 'pronto'
          await salvar({ enviados: fim ? audio.size : t.fim + 1 })
        }
        await salvar({ etapa: 'confirmar' })
      }
      if (i.etapa === 'confirmar') { await rede.confirmar(i); await arm.tirar(i.id); rel.prontas.push(i.id) }
    } catch (e) {
      const tipo = e instanceof ErroFila ? e.tipo : 'outro'
      if (tipo === 'offline') { rel.offline = true; break }
      const n = i.tentativas + 1
      await salvar({ tentativas: n, proxima: agora + atraso(n), erro: (e as Error).message, ...(tipo === 'sessao' && { sessao: null, enviados: 0 }) })
      rel.falhas.push(i.id)
    }
  }
  return rel
}
