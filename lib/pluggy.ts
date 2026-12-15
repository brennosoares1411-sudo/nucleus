// Meu Pluggy: tradução do que a API devolve para contas e linhas de importação (sem rede: testável).
import { idParcela } from './financas.ts'
import type { Linha } from './importar.ts'

/** completo: já trouxe o histórico inteiro com o banco em dia (antes disso, cada sincronização busca 12 meses). resumo: o que a última trouxe. */
export type ItemPluggy = { id: string; nome: string; status: string; sincronizado_em: string | null; erro: string | null; expira: string | null; completo?: boolean; resumo?: string }

export type ContaPluggy = {
  id: string; type: 'BANK' | 'CREDIT'; subtype?: string; name: string; marketingName?: string | null; balance?: number | null
  creditData?: { balanceCloseDate?: string | null; balanceDueDate?: string | null; creditLimit?: number | null } | null
}
export type TxPluggy = {
  id: string; date: string; description: string; amount: number; type: 'DEBIT' | 'CREDIT'; status?: string
  creditCardMetadata?: { installmentNumber?: number | null; totalInstallments?: number | null; purchaseDate?: string | null } | null
}

const ITEM = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const itemValido = (s: string) => ITEM.test(s.trim())

/** Banco pelo nome (define o logo). */
export function bancoDe(...nomes: (string | null | undefined)[]) {
  const t = nomes.filter(Boolean).join(' ').toLowerCase()
  if (/nubank|nu pagamentos|\bnu\b/.test(t)) return 'nubank'
  if (/bradesco/.test(t)) return 'bradesco'
  if (/santander/.test(t)) return 'santander'
  return 'outro'
}

export function tipoDe(c: ContaPluggy): 'corrente' | 'cartao' | 'poupanca' {
  if (c.type === 'CREDIT' || c.subtype === 'CREDIT_CARD') return 'cartao'
  return c.subtype === 'SAVINGS_ACCOUNT' ? 'poupanca' : 'corrente'
}

const dia = (d?: string | null) => d && /^\d{4}-\d{2}-\d{2}/.test(d) ? Number(d.slice(8, 10)) : null

/** Campos da conta no Nucleus. Saldo só fora do cartão (no cartão o "balance" é a fatura). */
export function contaDoPluggy(c: ContaPluggy, conector: string, hoje: string) {
  const tipo = tipoDe(c)
  const cartao = tipo === 'cartao'
  return {
    pluggy_id: c.id, nome: (c.marketingName || c.name || 'Conta').trim().slice(0, 60), banco: bancoDe(c.marketingName, c.name, conector), tipo,
    fecha: cartao ? dia(c.creditData?.balanceCloseDate) : null, vence: cartao ? dia(c.creditData?.balanceDueDate) : null,
    limite: cartao ? c.creditData?.creditLimit ?? null : null,
    ...(cartao || c.balance == null ? {} : { saldo: Math.round(c.balance * 100) / 100, saldo_em: hoje }),
  }
}

/** Só as já lançadas. Débito vira negativo; parcela vem do cartão (mesmo id do CSV/OFX, para não duplicar). */
export function linhasDoPluggy(txs: TxPluggy[]): Linha[] {
  return txs.filter(t => (t.status ?? 'POSTED') === 'POSTED').map(t => {
    const valor = Math.round((t.type === 'DEBIT' ? -Math.abs(t.amount) : Math.abs(t.amount)) * 100) / 100
    const descricao = (t.description || 'Sem descrição').trim()
    const m = t.creditCardMetadata
    const n = m?.installmentNumber ?? 0, de = m?.totalInstallments ?? 0
    if (n >= 1 && de > 1 && n <= de) {
      const nome = descricao.replace(/\s*[-–]?\s*\(?parc(?:ela)?\.?\s*\d+\s*(?:\/|de)\s*\d+\)?\s*$/i, '').replace(/\s+\d{1,2}\/\d{1,2}$/, '')
      const data = (m?.purchaseDate ?? t.date).slice(0, 10)
      return { data, descricao: `${nome} - Parcela ${n}/${de}`, valor, externo_id: idParcela(nome, valor, n, de), parcela: n, parcelas: de }
    }
    return { data: t.date.slice(0, 10), descricao, valor, externo_id: `pluggy:${t.id}` }
  })
}

/** Estado legível da conexão. */
export function estadoDoItem(status: string, erro?: string | null) {
  if (status === 'UPDATED') return 'ok'
  if (status === 'UPDATING') return 'atualizando'
  if (status === 'LOGIN_ERROR' || /AUTHORIZATION_EXPIRED|consent/i.test(erro ?? '')) return 'renovar'
  return 'erro'
}
