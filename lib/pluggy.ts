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
  /** Categoria do Pluggy (em inglês; nem todo plano manda), tipo de operação do banco e quem pagou/recebeu. */
  category?: string | null; operationType?: string | null
  paymentData?: { payer?: Pessoa | null; receiver?: Pessoa | null } | null
}
type Pessoa = { documentNumber?: { value?: string | null } | null } | null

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

/**
 * Débito vira negativo; parcela vem do cartão (mesmo id do CSV/OFX, para não duplicar).
 * As pendentes (compra de hoje que o banco ainda não lançou) entram com id "pend:": quando o banco lança, chega com outro id
 * e a pendente sai (ver trocarPendentes), passando para a lançada o que você mudou nela.
 */
export function linhasDoPluggy(txs: TxPluggy[]): Linha[] {
  return txs.filter(t => ['POSTED', 'PENDING'].includes(t.status ?? 'POSTED')).map(t => {
    const valor = Math.round((t.type === 'DEBIT' ? -Math.abs(t.amount) : Math.abs(t.amount)) * 100) / 100
    const descricao = (t.description || 'Sem descrição').trim()
    const dica0 = dicaDoPluggy(t)
    if (t.status === 'PENDING') return { data: t.date.slice(0, 10), descricao, valor, externo_id: `pend:${t.id}`, ...(dica0 && { dica: dica0 }) }
    const m = t.creditCardMetadata
    const n = m?.installmentNumber ?? 0, de = m?.totalInstallments ?? 0
    const dica = dicaDoPluggy(t)
    if (n >= 1 && de > 1 && n <= de) {
      const nome = descricao.replace(/\s*[-–]?\s*\(?parc(?:ela)?\.?\s*\d+\s*(?:\/|de)\s*\d+\)?\s*$/i, '').replace(/\s+\d{1,2}\/\d{1,2}$/, '')
      const data = (m?.purchaseDate ?? t.date).slice(0, 10)
      return { data, descricao: `${nome} - Parcela ${n}/${de}`, valor, externo_id: idParcela(nome, valor, n, de), parcela: n, parcelas: de, ...(dica && { dica }) }
    }
    return { data: t.date.slice(0, 10), descricao, valor, externo_id: `pluggy:${t.id}`, ...(dica && { dica }) }
  })
}

/** Estado legível da conexão. */
export function estadoDoItem(status: string, erro?: string | null) {
  if (status === 'UPDATED') return 'ok'
  if (status === 'UPDATING') return 'atualizando'
  if (status === 'LOGIN_ERROR' || /AUTHORIZATION_EXPIRED|consent/i.test(erro ?? '')) return 'renovar'
  return 'erro'
}

// ---------- Categoria sugerida pelo que o banco/Pluggy conta da transação ----------
const sem = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const doc = (p?: Pessoa) => (p?.documentNumber?.value ?? '').replace(/\D/g, '')

/** Categoria do Pluggy (árvore em inglês) → nomes do Nucleus, do mais específico ao mais geral. */
const POR_CATEGORIA: [RegExp, string[]][] = [
  [/^same person transfer/, ['Entre contas']],
  [/^credit card payment/, ['Pagamento de fatura']],
  [/^salary/, ['Salário']],
  [/^(retirement|government aid|entrepreneurial activities|non-recurring income|income)$/, ['Renda extra']],
  [/^proceeds interests and dividends/, ['Rendimento']],
  [/^(investments|automatic investment|fixed income|mutual funds|variable income|pension|margin)$/, ['Caixinha']],
  [/^groceries/, ['Supermercado', 'Mercado']],
  [/^eating out/, ['Restaurante', 'Comer fora']], [/^food delivery/, ['Delivery', 'Comer fora']], [/^food and drinks/, ['Comer fora']],
  [/^taxi and ride-hailing/, ['Aplicativo', 'Transporte']], [/^(public transportation|bus tickets)/, ['Ônibus e metrô', 'Transporte']],
  [/^(transportation|automotive|gas stations|parking|tolls|car rental|bicycle|vehicle)/, ['Transporte']],
  [/^pharmacy/, ['Farmácia', 'Saúde']], [/^gyms and fitness/, ['Academia', 'Saúde']],
  [/^(healthcare|dentist|optometry|hospital|wellness|sports practice)/, ['Saúde']],
  [/^(video streaming|music streaming|digital services)/, ['Streaming', 'Assinaturas']], [/^gaming/, ['Jogos', 'Lazer']],
  [/^mobile$/, ['Celular', 'Assinaturas']], [/^internet$/, ['Internet', 'Moradia']], [/^(tv|telecommunications)$/, ['Moradia']],
  [/^electricity/, ['Luz', 'Moradia']], [/^water$/, ['Água', 'Moradia']], [/^rent$/, ['Aluguel e condomínio', 'Moradia']],
  [/^(housing|utilities|gas|urban land)/, ['Moradia']], [/^houseware/, ['Casa', 'Compras']],
  [/^clothing/, ['Roupas', 'Compras']], [/^electronics/, ['Eletrônicos', 'Compras']], [/^bookstore/, ['Livros', 'Educação']],
  [/^(shopping|online shopping|pet supplies|kids and toys|sports goods|office supplies)/, ['Compras']],
  [/^(education|online courses|university|school|kindergarten)/, ['Cursos', 'Educação']],
  [/^(travel|airport|accommodation|mileage)/, ['Viagem', 'Lazer']], [/^(tickets|stadiums|landmarks|cinema)/, ['Cinema e shows', 'Lazer']],
  [/^leisure/, ['Lazer']], [/^donations/, ['Presentes']],
  [/^(bank fees|account fees|wire transfer fees|credit card fees|taxes|income taxes|tax on|insurance|life insurance|home insurance|health insurance|vehicle insurance|loans|interests charged|late payment)/, ['Outros']],
]

/**
 * Nomes de categoria sugeridos (o primeiro que existir no Nucleus vale). Ordem de confiança:
 * mesmo CPF dos dois lados → tipo de operação do banco → descrição → categoria do Pluggy. Transferência para terceiros fica para a revisão.
 */
export function dicaDoPluggy(t: TxPluggy): string[] | null {
  const a = doc(t.paymentData?.payer), b = doc(t.paymentData?.receiver)
  if (a && a === b) return ['Entre contas']
  const op = t.operationType ?? ''
  if (op === 'PAGAMENTO_FATURA') return ['Pagamento de fatura']
  if (op === 'FOLHA_PAGAMENTO' || op === 'PORTABILIDADE_SALARIO') return ['Salário']
  if (op === 'RENDIMENTO_APLIC_FINANCEIRA') return ['Rendimento']
  if (op === 'RESGATE_APLIC_FINANCEIRA') return ['Caixinha']
  const d = sem(t.description ?? '')
  if (/pagamento (de )?fatura|pagto\.? fatura|pag fatura|pagamento recebido|fatura (do )?cartao/.test(d)) return ['Pagamento de fatura']
  if (/mesma titularidade|entre contas|transf(erencia)? propria/.test(d)) return ['Entre contas']
  if (/\b(aplicacao|resgate|rdb|cdb|caixinha|porquinho|cofrinho|guardad[oa])\b/.test(d)) return ['Caixinha']
  if (/\brendimento/.test(d)) return ['Rendimento']
  if (/\bsalario\b/.test(d) && t.type === 'CREDIT') return ['Salário']
  if (op === 'PACOTE_TARIFA_SERVICOS' || op === 'TARIFA_SERVICOS_AVULSOS' || op === 'TARIFA' || op === 'ENCARGOS_JUROS_CHEQUE_ESPECIAL') return ['Outros']
  const c = sem(t.category ?? '').trim()
  return c ? POR_CATEGORIA.find(([r]) => r.test(c))?.[1] ?? null : null
}

/** Primeira categoria existente com um dos nomes (sem acento, sem maiúscula). */
export function categoriaPorNome(nomes: string[] | undefined, categorias: { id: string; nome: string }[]) {
  for (const n of nomes ?? []) { const c = categorias.find(x => sem(x.nome) === sem(n)); if (c) return c.id }
  return null
}
