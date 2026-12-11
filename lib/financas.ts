// Lógica de dinheiro de Finanças, sem banco e sem tela: salário, mês financeiro, fatura, parcelas, regras, lançamento em texto.
// Sem imports com alias: o teste roda com `node lib/financas.check.ts`. Datas são texto AAAA-MM-DD (calendário, sem fuso).
import { hojeSP, somarDias } from './linguagem.ts'

const dt = (d: string) => new Date(`${d}T00:00:00Z`)
const txt = (d: Date) => d.toISOString().slice(0, 10)
const ymd = (a: number, m: number, d: number) => txt(new Date(Date.UTC(a, m - 1, d)))
/** "2026-12" + n meses */
export const somarMeses = (mes: string, n: number) => { const [a, m] = mes.split('-').map(Number); return ymd(a, m + n, 1).slice(0, 7) }
export const mesDeData = (d: string) => d.slice(0, 7)

// ---------- Salário: 5º dia útil, sábado conta ----------

/** Feriados nacionais (fixos + Sexta-feira Santa). ponytail: sem feriados estaduais/municipais; a confirmação do usuário corrige. */
function feriados(ano: number) {
  // Páscoa (algoritmo de Meeus)
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1
  const pascoa = ymd(ano, mes, dia)
  return new Set([...['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map(x => `${ano}-${x}`), somarDias(pascoa, -2)])
}

/** Dia previsto do salário no mês "AAAA-MM": 5º dia útil, contando sábado, sem domingo e feriado nacional. */
export function salarioPrevisto(mes: string) {
  const [ano] = mes.split('-').map(Number)
  const fer = feriados(ano)
  let d = `${mes}-01`, uteis = 0
  for (;;) {
    if (dt(d).getUTCDay() !== 0 && !fer.has(d)) uteis++
    if (uteis === 5) return d
    d = somarDias(d, 1)
  }
}

/** Começo do mês financeiro "AAAA-MM": o dia confirmado pelo usuário, ou o previsto. */
export const inicioDoMes = (mes: string, confirmados: Record<string, string>) => confirmados[mes] ?? salarioPrevisto(mes)

/** Mês financeiro de uma data: o mês M em que inicio(M) <= data < inicio(M+1). */
export function mesFinanceiro(data: string, confirmados: Record<string, string>) {
  let m = mesDeData(data)
  if (data < inicioDoMes(m, confirmados)) m = somarMeses(m, -1)
  else if (data >= inicioDoMes(somarMeses(m, 1), confirmados)) m = somarMeses(m, 1)
  return m
}

/** Intervalo [inicio, fim] (fim incluso) do mês financeiro. */
export const limitesDoMes = (mes: string, confirmados: Record<string, string>) =>
  ({ inicio: inicioDoMes(mes, confirmados), fim: somarDias(inicioDoMes(somarMeses(mes, 1), confirmados), -1) })

// ---------- Cartão: fatura e parcelas ----------

/**
 * Vencimento da fatura em que cai uma compra. Compra no dia do fechamento ou depois vai para a próxima
 * (no Nubank o "melhor dia de compra" é o próprio dia do fechamento). Vence no mesmo mês do fechamento se vence > fecha.
 */
export function vencimentoDaCompra(data: string, fecha: number, vence: number, parcela = 1) {
  const [a, m, d] = data.split('-').map(Number)
  const mesFecha = m + (d >= fecha ? 1 : 0) + (parcela - 1)
  const mesVence = mesFecha + (vence > fecha ? 0 : 1)
  const ultimo = new Date(Date.UTC(a, mesVence, 0)).getUTCDate()
  return ymd(a, mesVence, Math.min(vence, ultimo))
}

/** Período de compras da fatura que vence em `vencimento`: [dia do fechamento anterior, véspera do fechamento]. */
export function periodoDaFatura(vencimento: string, fecha: number, vence: number) {
  const [a, m] = vencimento.split('-').map(Number)
  const mesFecha = m - (vence > fecha ? 0 : 1)
  return { de: ymd(a, mesFecha - 1, fecha), ate: somarDias(ymd(a, mesFecha, fecha), -1) }
}

/** Divide em centavos; a diferença do arredondamento fica na 1ª parcela (como os bancos fazem). */
export function parcelar(total: number, n: number) {
  const cent = Math.round(total * 100), base = Math.floor(cent / n)
  return Array.from({ length: n }, (_, i) => (base + (i === 0 ? cent - base * n : 0)) / 100)
}

/** "AMAZON - Parcela 2/3" → { parcela: 2, de: 3, nome: "AMAZON" } */
export function lerParcela(descricao: string) {
  const r = descricao.match(/\s*[-–]?\s*\(?parc(?:ela)?\.?\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\)?\s*$/i)
  if (!r || +r[1] < 1 || +r[1] > +r[2]) return null
  return { parcela: +r[1], de: +r[2], nome: descricao.slice(0, r.index).trim() }
}

/** Identificador estável de uma parcela, igual venha do CSV, do OFX ou do lançamento manual: assim não duplica. */
export const idParcela = (nome: string, valorParcela: number, n: number, de: number) =>
  `parc:${chaveRegra(nome)}:${Math.round(Math.abs(valorParcela) * 100)}:${n}/${de}`

// ---------- Categorias por regra ----------

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '')

const INTERMEDIARIAS = ['MP', 'PAG', 'PG', 'PAGSEGURO', 'SUMUP', 'EC', 'IZ', 'STONE', 'PICPAY', 'EBANX', 'PP', 'HNA', 'DL', 'IFD']

/** Trecho que vira regra: maiúsculo, sem acento, sem o que vem depois do "*" e sem números soltos no fim. */
export function chaveRegra(descricao: string) {
  return semAcento(descricao).toUpperCase().replace(/\s*-?\s*PARC(ELA)?\.?\s*\d+\s*(\/|DE)\s*\d+.*$/, '')
    // Intermediadora antes do "*" (MP, PAG, SUMUP...) sai; senão o que vem depois do "*" é detalhe ("UBER *TRIP").
    .replace(/^\s*([A-Z]+)\s?\*\s?(.*)$/, (_, a: string, b: string) => INTERMEDIARIAS.includes(a) ? b : a)
    .replace(/[\s\d#.-]+$/, '').replace(/\s+/g, ' ').trim()
}

/** Descrição igual para qualquer compra (extrato do Bradesco: "CARTAO VISA ELECTRON"): não diz onde foi, então nunca vira regra. */
export const generica = (trecho: string) => /^(CARTAO (VISA|MASTER|ELO)|COMPRA (NO )?(DEBITO|CARTAO)|DEBITO|SAQUE|TARIFA|PAGAMENTO|TRANSFERENCIA|PIX|TED|DOC|TRANSF)(\s|$)/.test(trecho)

/** Categoria pela regra cujo trecho aparece na descrição; a regra mais longa (mais específica) vence. */
export function categorizar(descricao: string, regras: { trecho: string; categoria_id: string }[]) {
  const d = semAcento(descricao).toUpperCase()
  return regras.filter(r => r.trecho && !generica(r.trecho) && d.includes(r.trecho)).sort((a, b) => b.trecho.length - a.trecho.length)[0]?.categoria_id ?? null
}

/** Categoria automática: regra; senão o nome de uma categoria escrito na descrição ("mercado 87,50"). */
export function categoriaAuto(descricao: string, regras: { trecho: string; categoria_id: string }[], categorias: { id: string; nome: string; pai_id: string | null }[]) {
  const porRegra = categorizar(descricao, regras)
  if (porRegra) return porRegra
  const so = (x: string) => ` ${semAcento(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `
  const palavras = so(descricao)
  return categorias.filter(c => palavras.includes(so(c.nome))).sort((a, b) => Number(Boolean(b.pai_id)) - Number(Boolean(a.pai_id)) || b.nome.length - a.nome.length)[0]?.id ?? null
}

/** O Gemini só recebe descrição de estabelecimento. Pix/TED/transferência costumam ter nome de pessoa: não vão. */
export const podeIrAoGemini = (descricao: string) =>
  !/\b(PIX|TED|DOC|TRANSF|TRANSFERENCIA|DEPOSITO|SAQUE|RESGATE|APLICACAO|SALARIO|PAGTO|PAGAMENTO)\b/.test(semAcento(descricao).toUpperCase())

// ---------- Lançamento em texto: "mercado 87,50 nubank ontem", "notebook 4.800 10x", "recebi 71 pix" ----------

export type ContaNL = { id: string; nome: string; banco: string; tipo: string; principal?: boolean }
export type Gasto = { descricao: string; valor: number | null; parcelas: number; entrada: boolean; data: string; conta_id: string | null }

export function interpretarGasto(texto: string, contas: ContaNL[], agora = new Date()): Gasto {
  const hoje = hojeSP(agora).data
  let s = ` ${semAcento(texto.toLowerCase())} `
  const r: Gasto = { descricao: '', valor: null, parcelas: 1, entrada: false, data: hoje, conta_id: null }
  const tirar = (re: RegExp) => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m }
  if (tirar(/\s(recebi|ganhei|entrou|caiu)\s/)) r.entrada = true
  const px = tirar(/\s(\d{1,2})\s?x\s/); if (px) r.parcelas = Math.max(1, +px[1])
  const dd = tirar(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s/)
  if (dd) { const ano = dd[3] ? (dd[3].length === 2 ? 2000 + +dd[3] : +dd[3]) : +hoje.slice(0, 4); let d = ymd(ano, +dd[2], +dd[1]); if (!dd[3] && d > hoje) d = ymd(ano - 1, +dd[2], +dd[1]); r.data = d }
  else if (tirar(/\santeontem\s/)) r.data = somarDias(hoje, -2)
  else if (tirar(/\sontem\s/)) r.data = somarDias(hoje, -1)
  else tirar(/\shoje\s/)
  const v = tirar(/\s(?:r\$\s?)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s/)
  if (v) r.valor = Number(v[1].includes(',') ? v[1].replace(/\./g, '').replace(',', '.') : /\.\d{3}$/.test(v[1]) ? v[1].replace('.', '') : v[1])
  // Conta: nome da conta ou do banco ("nubank", "nu", "bradesco", "vr", "pix" e "debito" = conta corrente principal).
  for (const w of s.trim().split(/\s+/)) {
    const c = contas.find(c => semAcento(c.nome.toLowerCase()) === w || c.banco === w || (w === 'nu' && c.banco === 'nubank'))
      ?? (['pix', 'debito'].includes(w) ? contas.find(c => c.tipo === 'corrente' && c.principal) ?? contas.find(c => c.tipo === 'corrente') : undefined)
      ?? (w === 'cartao' || w === 'credito' ? contas.find(c => c.tipo === 'cartao') : undefined)
    if (c) {
      // "nubank" com cartão e conta: gasto vai no cartão; entrada vai na conta. "pix"/"debito" já escolheram a conta.
      const mesmoBanco = ['pix', 'debito'].includes(w) ? [c] : contas.filter(x => x.banco === c.banco)
      r.conta_id = (mesmoBanco.find(x => x.tipo === (r.entrada ? 'corrente' : 'cartao')) ?? c).id
      s = s.replace(` ${w} `, ' ')
      break
    }
  }
  if (!r.conta_id && r.parcelas > 1) r.conta_id = contas.find(c => c.tipo === 'cartao')?.id ?? null
  const desc = texto.trim() ? s.replace(/\s+/g, ' ').trim() : ''
  // Mantém a grafia original (acentos) quando der para achar a palavra no texto.
  r.descricao = desc.split(' ').map(w => texto.split(/\s+/).find(o => semAcento(o.toLowerCase()) === w) ?? w).join(' ')
  if (r.descricao) r.descricao = r.descricao[0].toUpperCase() + r.descricao.slice(1)
  return r
}

// ---------- Automação da Carteira (Apple Pay): o iPhone manda campos soltos ou a transação inteira como texto ----------

/** Valor em qualquer formato que o iPhone use: "R$ 1.234,56", "R$1,234.56", "87.5", "-R$ 10,00", "+R$ 5,00", 87.5. */
export function lerQuantia(v: unknown): { valor: number; sinal: -1 | 0 | 1 } | null {
  if (typeof v === 'number') return Number.isFinite(v) && v !== 0 ? { valor: Math.abs(v), sinal: v < 0 ? -1 : 0 } : null
  const s = String(v ?? '').replace(/[\s\u00a0]/g, '')
  const antes = s.match(/^[^\d]*/)![0] // o que vem antes do número: "-R$", "R$-", "+R$", "("
  const sinal = /[-−–(]/.test(antes) || /-$/.test(s) ? -1 : antes.includes('+') ? 1 : 0
  let n = s.replace(/[^\d.,]/g, '')
  if (!/\d/.test(n)) return null
  const virgula = n.lastIndexOf(','), ponto = n.lastIndexOf('.')
  if (virgula >= 0 && ponto >= 0) n = virgula > ponto ? n.replace(/\./g, '').replace(',', '.') : n.replace(/,/g, '')
  else if (virgula >= 0) n = /^\d{1,3}(,\d{3})+$/.test(n) ? n.replace(/,/g, '') : n.replace(/,(?=.*,)/g, '').replace(',', '.')
  else if (ponto >= 0 && /^\d{1,3}(\.\d{3})+$/.test(n)) n = n.replace(/\./g, '')
  const valor = Number(n)
  return Number.isFinite(valor) && valor > 0 ? { valor: Math.round(valor * 100) / 100, sinal } : null
}

/** Conta pelo nome do cartão da Carteira ("Nubank Ultravioleta", "Bradesco Débito"): débito vai na conta corrente do banco. */
export function contaDoCartao(cartao: string, contas: ContaNL[]) {
  const c = ` ${semAcento(cartao.toLowerCase()).replace(/[^a-z0-9]+/g, ' ')} `
  const tem = (x: string) => c.includes(` ${semAcento(x.toLowerCase()).replace(/[^a-z0-9]+/g, ' ').trim()} `) // palavra inteira: "vr" não casa com "livraria"
  const doBanco = contas.filter(x => (x.banco !== 'outro' && tem(x.banco)) || tem(x.nome) || (x.banco === 'nubank' && tem('nu')))
  const debito = /debito|debit/.test(c)
  return (debito ? doBanco.find(x => x.tipo === 'corrente') : doBanco.find(x => x.tipo === 'cartao')) ?? doBanco[0]
    ?? (debito ? contas.find(x => x.tipo === 'corrente' && x.principal) ?? contas.find(x => x.tipo === 'corrente') : contas.find(x => x.tipo === 'cartao'))
}

const MOEDA = /([-−–+]?)\s*(?:R\$|BRL|US\$|\$)\s*([-−–+]?)\s*(\d[\d.,]*\d|\d)/gi
const CHAVES = { valor: ['valor', 'quantia', 'amount', 'total'], estabelecimento: ['estabelecimento', 'comerciante', 'merchant', 'loja', 'nome', 'name'], cartao: ['cartao', 'cartão', 'card', 'cartao ou passe', 'card or pass'] }

/**
 * Lê o que a automação da Carteira mandou. Aceita os campos (valor/estabelecimento/cartao, em português ou inglês)
 * ou a transação inteira em `texto`. Sinal "+" (estorno, cashback) vira entrada; sem sinal ou "-" é gasto.
 * Devolve null quando não é da Carteira (sem valor em moeda nem campo de valor): aí é o Atalho "Gasto" ditado.
 */
export function lerCarteira(corpo: Record<string, unknown>, contas: ContaNL[], agora = new Date()): Gasto | null {
  const campo = (k: keyof typeof CHAVES) => { for (const [chave, v] of Object.entries(corpo)) if (CHAVES[k].includes(semAcento(chave.toLowerCase()).trim()) && v != null && String(v).trim()) return v; return undefined }
  const texto = typeof corpo.texto === 'string' ? corpo.texto : ''
  let q = campo('valor') != null ? lerQuantia(campo('valor')) : null
  let resto = texto
  if (!q && texto) {
    // A transação como texto: o primeiro valor com moeda é o da compra; o resto do texto é o estabelecimento.
    const achados = [...texto.matchAll(MOEDA)]
    if (!achados.length) return null
    // "desconto de R$ 10", "cashback R$ 2": não é o valor da compra.
    const m = achados.find(a => !/(desconto|economi|cashback|off)\W*(de)?\W*$/i.test(semAcento(texto.slice(Math.max(0, a.index! - 20), a.index)))) ?? achados[0]
    q = lerQuantia(`${m[1] || m[2]}${m[3]}`)
    for (const a of achados) resto = resto.replace(a[0], ' ')
  }
  if (!q && campo('valor') == null) return null
  const cartao = String(campo('cartao') ?? '')
  // Texto (Carteira ou Atalho ditado com "R$"): data, parcelas e conta pelo mesmo leitor do "+" ("ontem", "3x", "nubank").
  const nl = !campo('valor') ? interpretarGasto(resto, contas, agora) : null
  const conta = cartao ? contaDoCartao(cartao, contas) : contas.find(c => c.id === nl?.conta_id) ?? contaDoCartao(resto, contas)
  let descricao = String(campo('estabelecimento') ?? '').trim()
  if (!descricao) {
    // Tira do texto o nome do cartão/banco e palavras de sistema; sobra o estabelecimento.
    const fora = new Set(['nubank', 'nu', 'bradesco', 'santander', 'vr', 'cartao', 'credito', 'debito', 'visa', 'mastercard', 'elo', 'apple', 'pay', 'transacao', 'compra', 'desconto', 'cashback'].concat(conta ? semAcento(conta.nome.toLowerCase()).split(/\s+/) : []))
    descricao = (nl?.descricao ?? resto).split(/[\s,;|·•]+/).filter(w => w && !fora.has(semAcento(w.toLowerCase())) && !/^[-+:()]+$/.test(w)).join(' ').replace(/^((em|de|no|na|com)\s+)+|(\s+(em|de|no|na|com))+$/gi, '').trim()
    if (descricao) descricao = descricao[0].toUpperCase() + descricao.slice(1)
  }
  return {
    descricao: descricao.slice(0, 200), valor: q?.valor ?? null, parcelas: nl?.parcelas ?? 1, entrada: q?.sinal === 1 || Boolean(nl?.entrada),
    data: nl?.data ?? hojeSP(agora).data, conta_id: conta?.id ?? null,
  }
}

// ---------- Categorias iniciais (aprovadas no protótipo da fase 2) ----------

export const CATEGORIAS_INICIAIS: { nome: string; icone: string; cor: string | null; grupo: 'despesa' | 'entrada' | 'movimento'; subs?: string[]; fixa?: boolean }[] = [
  { nome: 'Moradia', icone: 'house', cor: 'c1', grupo: 'despesa', fixa: true, subs: ['Aluguel', 'Condomínio', 'Luz', 'Água', 'Gás', 'Internet', 'Manutenção'] },
  { nome: 'Mercado', icone: 'shopping-cart', cor: 'c2', grupo: 'despesa', subs: ['Supermercado', 'Feira', 'Açougue', 'Padaria'] },
  { nome: 'Comer fora', icone: 'utensils', cor: 'c3', grupo: 'despesa', subs: ['Restaurante', 'Delivery', 'Café e lanche', 'Bar'] },
  { nome: 'Transporte', icone: 'car', cor: 'c4', grupo: 'despesa', subs: ['Aplicativo', 'Ônibus e metrô', 'Combustível', 'Estacionamento'] },
  { nome: 'Lazer', icone: 'ticket', cor: 'c5', grupo: 'despesa', subs: ['Cinema e shows', 'Passeios', 'Viagem', 'Jogos'] },
  { nome: 'Saúde', icone: 'heart-pulse', cor: 'c6', grupo: 'despesa', subs: ['Farmácia', 'Consultas', 'Exames', 'Academia'] },
  { nome: 'Compras', icone: 'shopping-bag', cor: 'c7', grupo: 'despesa', subs: ['Roupas', 'Casa', 'Eletrônicos'] },
  { nome: 'Assinaturas', icone: 'repeat', cor: 'c8', grupo: 'despesa', fixa: true, subs: ['Streaming', 'Nuvem', 'Celular', 'Apps'] },
  { nome: 'Cuidados pessoais', icone: 'scissors', cor: null, grupo: 'despesa', subs: ['Barbearia', 'Higiene', 'Cosméticos'] },
  { nome: 'Presentes', icone: 'gift', cor: null, grupo: 'despesa' },
  { nome: 'Educação', icone: 'graduation-cap', cor: null, grupo: 'despesa', subs: ['Cursos', 'Livros'] },
  { nome: 'Taxas e juros', icone: 'receipt', cor: null, grupo: 'despesa', subs: ['Tarifas', 'IOF', 'Juros', 'Anuidade'] },
  { nome: 'Outros', icone: 'circle-dashed', cor: null, grupo: 'despesa' },
  { nome: 'Salário', icone: 'briefcase', cor: 'dinheiro', grupo: 'entrada' },
  { nome: 'Reembolso', icone: 'undo-2', cor: 'dinheiro', grupo: 'entrada' },
  { nome: 'Renda extra', icone: 'sparkles', cor: 'dinheiro', grupo: 'entrada' },
  { nome: 'Rendimento', icone: 'trending-up', cor: 'dinheiro', grupo: 'entrada' },
  { nome: 'Pagamento de fatura', icone: 'credit-card', cor: null, grupo: 'movimento' },
  { nome: 'Entre contas', icone: 'arrow-left-right', cor: null, grupo: 'movimento' },
  { nome: 'Caixinha', icone: 'piggy-bank', cor: 'dinheiro', grupo: 'movimento' },
]

/** Regras iniciais: estabelecimentos comuns → categoria (pelo nome). O usuário ensina o resto na revisão. */
export const REGRAS_INICIAIS: [string, string][] = [
  ['IFOOD', 'Comer fora'], ['RAPPI', 'Comer fora'], ['UBER', 'Transporte'], ['99 TECNOLOGIA', 'Transporte'], ['99APP', 'Transporte'],
  ['PAO DE ACUCAR', 'Mercado'], ['CARREFOUR', 'Mercado'], ['ASSAI', 'Mercado'], ['DIA BRASIL', 'Mercado'], ['ATACADAO', 'Mercado'],
  ['DROGASIL', 'Saúde'], ['DROGARIA', 'Saúde'], ['RAIA', 'Saúde'], ['PACHECO', 'Saúde'], ['SMARTFIT', 'Saúde'],
  ['NETFLIX', 'Assinaturas'], ['SPOTIFY', 'Assinaturas'], ['APPLE.COM/BILL', 'Assinaturas'], ['GOOGLE', 'Assinaturas'], ['AMAZON PRIME', 'Assinaturas'],
  ['ENEL', 'Moradia'], ['SABESP', 'Moradia'], ['COMGAS', 'Moradia'], ['VIVO', 'Moradia'],
  ['IOF', 'Taxas e juros'], ['TARIFA', 'Taxas e juros'], ['ANUIDADE', 'Taxas e juros'], ['JUROS', 'Taxas e juros'],
  ['PAGAMENTO RECEBIDO', 'Pagamento de fatura'], ['PAGTO FATURA', 'Pagamento de fatura'], ['PAGAMENTO DE FATURA', 'Pagamento de fatura'],
]

// ---------- Leva (b): o mês em números ----------

export type TxR = { conta_id: string; data: string; descricao: string; valor: number; categoria_id: string | null; fatura: string | null; parcela: number | null; parcelas: number | null }
export type ContaR = { id: string; tipo: string }
export type CatR = { id: string; nome: string; pai_id: string | null; grupo: string; orcamento?: number | null }
export type RecR = { id: string; nome: string; tipo: 'fixa' | 'assinatura' | 'renda'; valor: number; dia: number; trecho: string | null; categoria_id: string | null; ativa: boolean }

/** Data que decide o mês: no cartão, o vencimento da fatura (a compra conta no mês da fatura); no resto, a própria data. */
export const dataQueConta = (t: Pick<TxR, 'data' | 'fatura'>, tipoConta: string | undefined) => tipoConta === 'cartao' && t.fatura ? t.fatura : t.data

/** Recorrência (fixa/assinatura/renda) a que a transação pertence: pelo trecho; sem trecho, pela categoria com valor parecido (±15%). */
export function recorrenciaDe(t: Pick<TxR, 'descricao' | 'valor' | 'categoria_id'>, recs: RecR[]) {
  const chave = chaveRegra(t.descricao)
  return recs.find(r => r.ativa && (r.tipo === 'renda') === (t.valor > 0) && (r.trecho
    ? chave.includes(r.trecho)
    : r.categoria_id != null && r.categoria_id === t.categoria_id && Math.abs(Math.abs(t.valor) - r.valor) <= r.valor * .15)) ?? null
}

export const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 864e5) + 1

/**
 * "Quanto ainda posso gastar" do mês financeiro: renda − fixas − parcelas − guardado − gasto variável.
 * `txs` = transações que contam neste mês (ver dataQueConta). VR fica de fora (saldo à parte). Movimentos não contam,
 * exceto a Caixinha, que é "guardado". Renda: o que entrou, ou a prevista se ainda não entrou tudo.
 */
export function resumoDoMes(a: { txs: TxR[]; contas: ContaR[]; cats: CatR[]; recs: RecR[]; hoje: string; inicio: string; fim: string }) {
  const conta = new Map(a.contas.map(c => [c.id, c])), cat = new Map(a.cats.map(c => [c.id, c]))
  const raiz = (id: string | null) => { const c = id ? cat.get(id) : undefined; return c?.pai_id ? cat.get(c.pai_id) ?? c : c }
  const pagoPor = new Map<string, number>()
  let recebida = 0, parcelas = 0, guardado = 0, variavel = 0
  const porCat: Record<string, number> = {}, porVar: Record<string, number> = {}, variavelPorDia: Record<string, number> = {}
  for (const t of a.txs) {
    const ct = conta.get(t.conta_id)
    if (!ct || ct.tipo === 'vr') continue
    const c = raiz(t.categoria_id)
    if (c?.grupo === 'movimento') { if (c.nome === 'Caixinha' && ct.tipo !== 'poupanca') guardado -= t.valor; continue }
    if (ct.tipo === 'poupanca') continue // rendimento e movimentos dentro da caixinha não mexem no mês
    const r = recorrenciaDe(t, a.recs)
    if (r) { pagoPor.set(r.id, (pagoPor.get(r.id) ?? 0) + Math.abs(t.valor)); if (r.tipo === 'renda') recebida += t.valor; continue }
    if (c?.grupo === 'entrada') { recebida += t.valor; continue }
    if (t.valor > 0 && !c) continue // entrada sem categoria: espera a revisão
    const v = -t.valor
    if ((t.parcelas ?? 1) > 1) parcelas += v; else { variavel += v; variavelPorDia[t.data] = (variavelPorDia[t.data] ?? 0) + v }
    if (c) porCat[c.id] = (porCat[c.id] ?? 0) + v
    if (c && (t.parcelas ?? 1) <= 1) porVar[c.id] = (porVar[c.id] ?? 0) + v
  }
  const ativas = a.recs.filter(r => r.ativa)
  const prevista = ativas.filter(r => r.tipo === 'renda').reduce((s, r) => s + r.valor, 0)
  const rendaFaltando = ativas.filter(r => r.tipo === 'renda' && !pagoPor.get(r.id)).reduce((s, r) => s + r.valor, 0)
  const renda = recebida + rendaFaltando
  const fixasLista = ativas.filter(r => r.tipo !== 'renda').map(r => ({ ...r, pago: pagoPor.get(r.id) ?? 0 }))
  const fixas = fixasLista.reduce((s, r) => s + (r.pago || r.valor), 0)
  const livre = renda - fixas - parcelas - guardado - variavel
  const hojeNoMes = a.hoje < a.inicio ? a.inicio : a.hoje > a.fim ? a.fim : a.hoje
  const diasRestantes = a.hoje > a.fim ? 0 : dias(hojeNoMes, a.fim)
  const total = dias(a.inicio, a.fim)
  return {
    renda, recebida, prevista, fixas, parcelas, guardado, variavel, variavelPorDia, livre, porCat, porVar, diasRestantes,
    porDia: diasRestantes ? Math.max(0, livre) / diasRestantes : 0,
    ritmo: Math.min(1, (total - diasRestantes + (a.hoje >= a.inicio && a.hoje <= a.fim ? 1 : 0)) / total),
    fixasPendentes: fixasLista.filter(r => !r.pago),
  }
}

/** Selo do orçamento: passou (>100%), atenção (à frente do ritmo do mês ou ≥ 80%), tranquilo. */
export function seloOrcamento(gasto: number, limite: number, ritmo: number) {
  const p = gasto / limite
  return p > 1 ? 'passou' : p >= .8 || p > ritmo + .2 ? 'atencao' : 'tranquilo'
}

/** Saldo de hoje: o último saldo informado + tudo depois dele. */
export const saldoAtual = (saldo: number | null, saldoEm: string | null, txs: Pick<TxR, 'data' | 'valor'>[]) =>
  (saldo ?? 0) + txs.filter(t => !saldoEm || t.data > saldoEm).reduce((s, t) => s + t.valor, 0)

/** Dia da recarga no mês (dia 31 em mês curto = último dia). */
export const diaNoMes = (mes: string, dia: number) => { const [a, m] = mes.split('-').map(Number); return ymd(a, m, Math.min(dia, new Date(Date.UTC(a, m, 0)).getUTCDate())) }

/** Quitar uma dívida hoje: quanto de juros deixa de pagar (parcelas restantes × parcela − saldo). */
export function quitarAntes(saldo: number, parcela: number, juros: number) {
  const i = juros / 100
  const n = i > 0 ? Math.ceil(-Math.log(1 - (saldo * i) / parcela) / Math.log(1 + i)) : Math.ceil(saldo / parcela)
  if (!Number.isFinite(n)) return { parcelas: Infinity, economia: Infinity }
  return { parcelas: n, economia: Math.max(0, Math.round((n * parcela - saldo) * 100) / 100) }
}

// ---------- Leva (c): simulador ----------

export type Bloco =
  | { tipo: 'compra'; nome: string; valor: number; parcelas: number; juros: number; entrada: number; mes: number }
  | { tipo: 'renda_extra'; nome: string; valor: number; mes: number }
  | { tipo: 'salario'; valor: number; mes: number } // novo salário a partir do mês
  | { tipo: 'fixa'; nome: string; valor: number; mes: number } // nova fixa a partir do mês
  | { tipo: 'cancelar'; nome: string; valor: number; mes: number } // fixa cancelada a partir do mês

/** Parcela da tabela Price (juros % ao mês); sem juros, divide igual. */
export const parcelaPrice = (valor: number, n: number, juros: number) => {
  const i = juros / 100
  return i > 0 ? (valor * i) / (1 - (1 + i) ** -n) : valor / n
}

/**
 * Projeta 12 meses: renda − fixas − variável − parcelas já existentes ± blocos. `mes` dos blocos é o deslocamento (0 = este mês).
 * Veredito: não cabe (saldo fica negativo), aperta (fica abaixo do colchão), cabe.
 */
export function simular(a: { renda: number; fixas: number; variavel: number; parcelasExistentes: number[]; saldoInicial: number; colchao: number; limite: number | null; blocos: Bloco[] }) {
  let saldo = a.saldoInicial
  const linhas = Array.from({ length: 12 }, (_, m) => {
    let entra = a.renda, fixas = a.fixas, compras = 0, fatura = a.parcelasExistentes[m] ?? 0
    for (const b of a.blocos) {
      if (b.tipo === 'salario' && m >= b.mes) entra = entra - a.renda + b.valor
      if (b.tipo === 'renda_extra' && m === b.mes) entra += b.valor
      if (b.tipo === 'fixa' && m >= b.mes) fixas += b.valor
      if (b.tipo === 'cancelar' && m >= b.mes) fixas -= b.valor
      if (b.tipo === 'compra') {
        const n = Math.max(1, b.parcelas), financiado = Math.max(0, b.valor - b.entrada)
        const p = parcelaPrice(financiado, n, n > 1 ? b.juros : 0), primeiro = b.mes + (b.entrada > 0 ? 1 : 0)
        if (m === b.mes && b.entrada > 0) compras += b.entrada
        if (m >= primeiro && m < primeiro + n) { compras += p; fatura += p }
      }
    }
    const sai = fixas + a.variavel + (a.parcelasExistentes[m] ?? 0) + compras
    saldo += entra - sai
    return { entra, sai, sobra: entra - sai, saldo, fatura }
  })
  const livreLimite = a.limite == null ? null : linhas.map((_, m) => a.limite! - linhas.slice(m).reduce((s, l) => s + l.fatura, 0))
  const neg = linhas.findIndex(l => l.saldo < 0), aperto = linhas.findIndex(l => l.saldo < a.colchao)
  const veredito = neg >= 0 ? { tipo: 'nao' as const, mes: neg } : aperto >= 0 ? { tipo: 'aperta' as const, mes: aperto } : { tipo: 'cabe' as const, mes: -1 }
  return { linhas, livreLimite, veredito }
}
