// Sincronização do Diário e das Anotações: o aparelho é a cópia de trabalho; o banco é o ponto de encontro.
// Regra de conflito (mesma linha mudada nos dois lados): guardar os dois. Sem imports: testado em lib/diario.check.ts.

export const TABELAS_SYNC = ['dias', 'registros', 'cadernos', 'notas', 'artigos', 'versoes'] as const
export type Tabela = (typeof TABELAS_SYNC)[number]

/** _rev: atualizado_em do banco em que a edição se baseou (null = nunca subiu). _v: contador de edições no aparelho. */
export type Linha = { id: string; atualizado_em?: string; _rev?: string | null; _v?: number; _sujo?: boolean; _apagado?: boolean; [campo: string]: unknown }

export type Local = {
  todas(t: Tabela): Promise<Linha[]>
  /** Lê e grava de uma vez só (nada se intromete no meio). Devolver null apaga; undefined não mexe. */
  mudar(t: Tabela, id: string, f: (atual: Linha | undefined) => Linha | null | undefined): Promise<void>
}
export type Remoto = {
  listar(t: Tabela): Promise<Linha[]>
  obter(t: Tabela, id: string): Promise<Linha | null>
  inserir(t: Tabela, l: Linha): Promise<Linha | null> // null = já existe
  atualizar(t: Tabela, l: Linha, rev: string): Promise<Linha | null> // null = o banco não está mais nessa versão
  apagar(t: Tabela, id: string, rev: string): Promise<boolean>
}

/** Só os campos de conteúdo, em ordem estável, para saber se dois lados dizem a mesma coisa. */
const estavel = (v: unknown): string => Array.isArray(v) ? `[${v.map(estavel)}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => `${k}:${estavel((v as Record<string, unknown>)[k])}`)}}` : JSON.stringify(v ?? null)
export const campos = (l: Linha) => Object.fromEntries(Object.entries(l).filter(([k]) => !k.startsWith('_') && k !== 'atualizado_em' && k !== 'user_id'))
const IGNORAR_NA_COMPARACAO = ['editada_em', 'criada_em']
export const iguais = (a: Linha, b: Linha) => {
  const x = campos(a), y = campos(b)
  return Object.keys(x).every(k => IGNORAR_NA_COMPARACAO.includes(k) || estavel(x[k]) === estavel(y[k]))
}
const limpa = (srv: Linha, v = 0): Linha => ({ ...srv, _rev: srv.atualizado_em, _v: v, _sujo: false, _apagado: false })

/** A cópia criada num conflito, marcada para a pessoa reconhecer. */
export function copiaDeConflito(t: Tabela, l: Linha, id: string): Linha {
  const marca = t === 'registros' ? { texto: `(cópia de outro aparelho)\n${l.texto ?? ''}` } : 'titulo' in l ? { titulo: `${l.titulo || 'Sem título'} (cópia)` } : {}
  return { ...l, ...marca, id, atualizado_em: undefined, _rev: null, _v: 1, _sujo: true, _apagado: false }
}

async function enviar(local: Local, remoto: Remoto, t: Tabela, l: Linha, novoId: () => string): Promise<void> {
  // O banco confirmou: limpa. Se a pessoa editou enquanto subia, continua suja, agora sobre a versão nova.
  const assentar = (srv: Linha) => local.mudar(t, l.id, atual => !atual ? undefined
    : atual._v === l._v ? limpa(srv, atual._v) : { ...atual, _rev: srv.atualizado_em })

  if (l._apagado) {
    if (l._rev && await remoto.apagar(t, l.id, l._rev)) return local.mudar(t, l.id, () => null)
    // Não apagou: ou já não existe, ou foi alterada em outro aparelho (aí ela volta, em vez de sumir).
    const srv = await remoto.obter(t, l.id)
    return local.mudar(t, l.id, () => srv ? limpa(srv) : null)
  }
  const feito = l._rev ? await remoto.atualizar(t, l, l._rev) : await remoto.inserir(t, l)
  if (feito) return assentar(feito)
  const srv = await remoto.obter(t, l.id)
  if (!srv) { // apagada em outro aparelho, mas editada aqui: recria
    const nova = await remoto.inserir(t, l)
    if (nova) await assentar(nova)
    return
  }
  if (iguais(l, srv)) return assentar(srv) // já tinha subido (a resposta se perdeu)
  if (t === 'dias' || t === 'cadernos') { // humor e nome de caderno: vale o último, não há o que duplicar
    const por = await remoto.atualizar(t, l, srv.atualizado_em!)
    if (por) await assentar(por)
    return
  }
  let copia: Linha | undefined
  await local.mudar(t, l.id, atual => { copia = copiaDeConflito(t, atual ?? l, novoId()); return limpa(srv) })
  await local.mudar(t, copia!.id, () => copia!)
  await enviar(local, remoto, t, copia!, novoId)
}

/** Envia o que está sujo e, se `puxar`, traz o resto. Uma linha com erro não trava as outras. */
export async function sincronizar(local: Local, remoto: Remoto, novoId: () => string, puxar = true) {
  let erro: string | null = null
  for (const t of TABELAS_SYNC) {
    for (const l of (await local.todas(t)).filter(x => x._sujo)) {
      try { await enviar(local, remoto, t, l, novoId) } catch (e) { erro = (e as Error).message }
    }
    if (!puxar) continue
    const antes = await local.todas(t)
    const doBanco = await remoto.listar(t)
    for (const srv of doBanco) await local.mudar(t, srv.id, atual => !atual || (!atual._sujo && atual._rev !== srv.atualizado_em) ? limpa(srv, atual?._v) : undefined)
    const ids = new Set(doBanco.map(x => x.id))
    // Sumiu do banco e não tem edição pendente: foi apagada em outro aparelho.
    for (const l of antes) if (!ids.has(l.id)) await local.mudar(t, l.id, atual => atual && !atual._sujo && atual._rev ? null : undefined)
  }
  return { erro }
}
