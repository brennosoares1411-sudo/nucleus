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

/** Nome que a regra dá para esta descrição (a regra de trecho mais longo que tiver nome). */
export function nomePorRegra(descricao: string, regras: { trecho: string; nome?: string | null }[]) {
  const d = semAcento(descricao).toUpperCase()
  return regras.filter(r => r.nome && r.trecho && !generica(r.trecho) && d.includes(r.trecho)).sort((a, b) => b.trecho.length - a.trecho.length)[0]?.nome ?? null
}

const MARCAS: Record<string, string> = {
  IFOOD: 'iFood', IFD: 'iFood', UBER: 'Uber', '99APP': '99', '99 APP': '99', '99POP': '99', SPOTIFY: 'Spotify', NETFLIX: 'Netflix', AMAZON: 'Amazon', AMAZONPRIME: 'Amazon Prime',
  MERCADOLIVRE: 'Mercado Livre', 'MERCADO LIVRE': 'Mercado Livre', MERCADOPAGO: 'Mercado Pago', RAPPI: 'Rappi', DROGASIL: 'Drogasil', 'DROGA RAIA': 'Droga Raia', RAIA: 'Droga Raia',
  SHELL: 'Shell', IPIRANGA: 'Ipiranga', APPLE: 'Apple', 'APPLE.COM': 'Apple', GOOGLE: 'Google', STEAM: 'Steam', STEAMGAMES: 'Steam', ENEL: 'Enel (luz)', SABESP: 'Sabesp (água)',
  VIVO: 'Vivo', CLARO: 'Claro', TIM: 'TIM', SHOPEE: 'Shopee', SHEIN: 'Shein', ALIEXPRESS: 'AliExpress', PAYPAL: 'PayPal', DISNEY: 'Disney+', HBOMAX: 'Max', YOUTUBE: 'YouTube',
  SMARTFIT: 'Smart Fit', 'SMART FIT': 'Smart Fit', STARBUCKS: 'Starbucks', MCDONALDS: "McDonald's", 'MC DONALDS': "McDonald's", BURGERKING: 'Burger King', 'BURGER KING': 'Burger King',
}
const MINUSC = new Set(['da', 'de', 'do', 'das', 'dos', 'e', 'na', 'no', 'em'])
const titulo = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean).map((w, i) => i && MINUSC.has(w) ? w : w[0].toUpperCase() + w.slice(1)).join(' ')

/**
 * Nome legível tirado da descrição do banco, sem IA: tira intermediadora (PAG*, IFD*), códigos, cidade, domínio e número;
 * separa palavras coladas; reconhece marcas; Pix e TED viram "Pix · Nome".
 */
export function nomeLimpo(descricao: string) {
  let s = descricao.replace(/\s*[-–]?\s*\(?parc(?:ela)?\.?\s*\d+\s*(?:\/|de)\s*\d+\)?\s*$/i, '').trim()
  const pessoa = s.match(/^(?:PIX|TED|DOC|TRANSF(?:ERENCIA)?)(?:\s+(?:PIX|TRANSF|ENVIAD[OA]|RECEBID[OA]|REC|ENV|ENVIO|PARA|DE))*\s+(.+)$/i)
  if (pessoa) {
    const quem = pessoa[1].replace(/\b(LTDA|EIRELI|S\/?A|ME|EPP)\b\.?/gi, ' ').replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, '').replace(/[\d*.\-/]+/g, ' ').replace(/\s+/g, ' ').trim()
    const tipo = /^TED/i.test(s) ? 'TED' : /^DOC/i.test(s) ? 'DOC' : 'Pix'
    return quem ? `${tipo} · ${titulo(quem)}` : tipo
  }
  // Intermediadora antes do "*" sai; senão fica só o que vem antes dele ("UBER *TRIP" → UBER).
  s = s.replace(/^\s*([A-Za-z0-9]+)\s?\*\s?(.*)$/, (_, a: string, b: string) => INTERMEDIARIAS.includes(a.toUpperCase()) ? b : a)
  const acharMarca = (x: string) => { const k = semAcento(x).toUpperCase().replace(/\.(COM|NET)(\.BR)?\b.*$/, '').trim()
    const m = Object.keys(MARCAS).sort((a, b) => b.length - a.length).find(c => k === c || k.startsWith(c + ' ') || k.replace(/\s/g, '') === c)
    return m ? MARCAS[m] : null }
  s = s.replace(/^(COMPRA\s+(NO\s+)?(CARTAO|DEBITO|CREDITO)(\s+\d+)?|DEB(ITO)?\s+AUT(OMATICO)?|PAGAMENTO\s+(DE\s+)?|PAG\s+|CARTAO\s+\d+)\s*/i, '')
  const cedo = acharMarca(s); if (cedo) return cedo
  s = s.replace(/\b\S+\.(com|net|org)(\.br)?\S*/gi, ' ').replace(/\bhttps?:\S+/gi, ' ')
  s = s.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ').replace(/\b(LTDA|EIRELI|S\/?A|ME|EPP|AGENCIA DE|BR|BRA)\b\.?/gi, ' ')
  const colado = /[a-zà-ú][A-ZÀ-Ú]/.test(s)
  s = s.replace(/([a-zà-ú])([A-ZÀ-Ú])/g, '$1 $2') // "JosiasDaSilva" → "Josias da Silva"
  s = s.replace(/[_#*]+/g, ' ').replace(/(\s+[A-Z]{2})+\s*$/, '').replace(/[\s\d.\-/]+$/, '').replace(/^[\s\d.\-/]+/, '').replace(/\s+/g, ' ').trim()
  if (!s) return descricao.trim()
  const marca = acharMarca(s); if (marca) return marca
  return colado || s === s.toUpperCase() || s === s.toLowerCase() ? titulo(s) : s
}

/** O nome que aparece na tela: o que você deu (ou a regra deu); senão o limpo automático. */
export const nomeDe = (t: { nome?: string | null; descricao: string }) => t.nome?.trim() || nomeLimpo(t.descricao)

/** Descrição igual para qualquer compra (extrato do Bradesco: "CARTAO VISA ELECTRON"): não diz onde foi, então nunca vira regra. */
const GEN = /^(CARTAO|VISA|MASTER(CARD)?|ELO|ELECTRON|COMPRA|NO|DEBITO|CREDITO|SAQUE|TARIFA|PAGAMENTO|TRANSFERENCIA|TRANSF|PIX|TED|DOC|QR|CODE|BANCARIA)$/
const DIRECAO = /^(ENVIADO|ENVIADA|RECEBIDO|RECEBIDA|ENV|REC|ENVIO|PARA|DE|EMITIDO|EMITIDA)$/
/** Só palavras de meio de pagamento ("CARTAO VISA ELECTRON", "PIX ENVIADO"): não diz onde nem para quem, então não vira regra.
 *  Com nome depois ("PIX ENVIADO MARIA SILVA", "PAGAMENTO RECEBIDO") já é específico e pode virar regra. */
export const generica = (trecho: string) => {
  const p = trecho.split(/\s+/).filter(Boolean)
  let i = 0
  while (i < p.length && GEN.test(p[i])) i++
  if (!i) return false
  const resto = p.slice(i).filter(w => !/^\d+$/.test(w))
  return !resto.length || (/^(PIX|TED|DOC|TRANSF|TRANSFERENCIA)$/.test(p[0]) && resto.every(w => DIRECAO.test(w)))
}

/** Categoria pela regra cujo trecho aparece na descrição; a regra mais longa (mais específica) vence. */
export function categorizar(descricao: string, regras: { trecho: string; categoria_id: string | null }[]) {
  const d = semAcento(descricao).toUpperCase()
  return regras.filter(r => r.categoria_id && r.trecho && !generica(r.trecho) && d.includes(r.trecho)).sort((a, b) => b.trecho.length - a.trecho.length)[0]?.categoria_id ?? null
}

/** Categoria automática: regra; senão o nome de uma categoria escrito na descrição ("mercado 87,50"). */
export function categoriaAuto(descricao: string, regras: { trecho: string; categoria_id: string | null }[], categorias: { id: string; nome: string; pai_id: string | null }[]) {
  const porRegra = categorizar(descricao, regras)
  if (porRegra) return porRegra
  const so = (x: string) => ` ${semAcento(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `
  const palavras = so(descricao)
  return categorias.filter(c => palavras.includes(so(c.nome))).sort((a, b) => Number(Boolean(b.pai_id)) - Number(Boolean(a.pai_id)) || b.nome.length - a.nome.length)[0]?.id ?? null
}

/**
 * Regras fixas, pedidas pelo dono, que valem antes de qualquer outra:
 * - Metrô: gasto "VISA - - EMV Metrô 149829489 - DOCTO:" / "Visa - - Metro 1t261005-a8zc - Docto:", ou qualquer gasto de R$ 5,40 → nome Metrô, categoria Transporte.
 * - Pix (ou transferência) recebido de conta com o nome Brenno → Entre contas (é dinheiro dele mesmo).
 */
export function regraFixa(descricao: string, valor: number): { nome: string | null; categoria: 'Transporte' | 'Entre contas' } | null {
  const d = semAcento(descricao).toUpperCase()
  if (valor < 0 && (Math.abs(Math.abs(valor) - 5.4) < .005 || (/\bMETRO\b/.test(d) && /\b(VISA|EMV|DOCTO)\b/.test(d)))) return { nome: 'Metrô', categoria: 'Transporte' }
  if (valor > 0 && /\bBRENNO\b/.test(d) && /\b(PIX|TED|DOC|TRANSF\w*)\b/.test(d)) return { nome: null, categoria: 'Entre contas' }
  return null
}

/** Id da categoria que a regra fixa pede (a principal com esse nome). */
export const categoriaFixa = (categoria: string, categorias: { id: string; nome: string; pai_id: string | null }[]) =>
  categorias.find(c => !c.pai_id && semAcento(c.nome).toLowerCase() === semAcento(categoria).toLowerCase())?.id ?? null

/** Nome de compra sem a parcela ("Redvision 10/10", "Casas Bahia - Parcela 9/10", "MP *EMIMPORTS PARC 03/10"): só letras e números. */
export const nomeDaCompra = (d: string) => semAcento(d).toUpperCase()
  .replace(/\s*[-–]?\s*\(?(PARC(ELA)?\.?)?\s*\d{1,2}\s*(\/|DE)\s*\d{1,2}\)?\s*$/, '').replace(/[^A-Z0-9]+/g, '')

/**
 * A mesma parcela que o banco lançou sem dizer que é parcela: mesmo nome (um pode ser o começo do outro, o banco corta),
 * mesmo valor (centavos de diferença) e a mesma fatura (até 20 dias de diferença entre os vencimentos).
 */
export function mesmaParcela(a: { descricao: string; valor: number; fatura: string | null }, b: { descricao: string; valor: number; fatura: string | null }) {
  const x = nomeDaCompra(a.descricao), y = nomeDaCompra(b.descricao)
  if (Math.min(x.length, y.length) < 4 || !(x.startsWith(y) || y.startsWith(x))) return false
  if (Math.abs(Math.abs(a.valor) - Math.abs(b.valor)) > .1 || Math.sign(a.valor) !== Math.sign(b.valor)) return false
  return !!a.fatura && !!b.fatura && Math.abs(Date.parse(a.fatura) - Date.parse(b.fatura)) <= 20 * 864e5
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

// ---------- Categorias iniciais (aprovadas no protótipo da fase 2) ----------

// Revisadas uma por uma em 15/12 (sem Gás, Feira, Combustível, Estacionamento e Taxas e juros; aluguel e condomínio juntos).
export const CATEGORIAS_INICIAIS: { nome: string; icone: string; cor: string | null; grupo: 'despesa' | 'entrada' | 'movimento'; subs?: string[]; fixa?: boolean }[] = [
  { nome: 'Moradia', icone: 'house', cor: 'c1', grupo: 'despesa', fixa: true, subs: ['Aluguel e condomínio', 'Luz', 'Água', 'Internet', 'Manutenção'] },
  { nome: 'Mercado', icone: 'shopping-cart', cor: 'c2', grupo: 'despesa', subs: ['Supermercado', 'Padaria', 'Açougue'] },
  { nome: 'Comer fora', icone: 'utensils', cor: 'c3', grupo: 'despesa', subs: ['Restaurante', 'Delivery', 'Café e lanche', 'Bar'] },
  { nome: 'Transporte', icone: 'car', cor: 'c4', grupo: 'despesa', subs: ['Aplicativo', 'Ônibus e metrô'] },
  { nome: 'Lazer', icone: 'ticket', cor: 'c5', grupo: 'despesa', subs: ['Cinema e shows', 'Passeios', 'Viagem', 'Jogos'] },
  { nome: 'Saúde', icone: 'heart-pulse', cor: 'c6', grupo: 'despesa', subs: ['Farmácia', 'Consultas', 'Exames', 'Academia'] },
  { nome: 'Compras', icone: 'shopping-bag', cor: 'c7', grupo: 'despesa', subs: ['Roupas', 'Casa', 'Eletrônicos'] },
  { nome: 'Assinaturas', icone: 'repeat', cor: 'c8', grupo: 'despesa', fixa: true, subs: ['Streaming', 'Nuvem', 'Celular', 'Apps'] },
  { nome: 'Cuidados pessoais', icone: 'scissors', cor: null, grupo: 'despesa', subs: ['Barbearia', 'Higiene', 'Cosméticos'] },
  { nome: 'Presentes', icone: 'gift', cor: null, grupo: 'despesa' },
  { nome: 'Educação', icone: 'graduation-cap', cor: null, grupo: 'despesa', subs: ['Cursos', 'Livros'] },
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
  ['ENEL', 'Moradia'], ['SABESP', 'Moradia'], ['VIVO', 'Moradia'],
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

/** Achado no extrato: algo que se repete todo mês e ainda não é renda, fixa nem assinatura. */
export type Achado = { chave: string; nome: string; tipo: RecR['tipo']; valor: number; dia: number; meses: number; transacao_id: string; categoria_id: string | null; conta_id: string }

/**
 * Procura no extrato o que se repete mês a mês (mesmo trecho, valor parecido): salário, aluguel, Netflix...
 * Fica de fora: movimento (entre contas, fatura, caixinha), parcelas, o que já é recorrência e o que aparece muitas vezes no mês (iFood, Uber).
 */
export function acharRecorrentes(txs: (Pick<TxR, 'conta_id' | 'data' | 'descricao' | 'valor' | 'categoria_id' | 'parcelas'> & { id: string; nome?: string | null })[], cats: CatR[], recs: RecR[]): Achado[] {
  const mov = new Set(cats.filter(c => c.grupo === 'movimento').map(c => c.id))
  const assin = cats.find(c => !c.pai_id && semAcento(c.nome).toLowerCase() === 'assinaturas')
  const ehAssin = (id: string | null) => !!assin && !!id && (id === assin.id || cats.some(c => c.id === id && c.pai_id === assin.id))
  const grupos = new Map<string, typeof txs>()
  for (const t of txs) {
    if (!t.valor || (t.parcelas ?? 1) > 1 || (t.categoria_id && mov.has(t.categoria_id))) continue
    const chave = chaveRegra(t.descricao)
    if (chave.length < 3 || generica(chave)) continue
    const k = `${t.valor > 0 ? '+' : '-'}${chave}`
    grupos.set(k, [...(grupos.get(k) ?? []), t])
  }
  const achados: Achado[] = []
  for (const [k, g] of grupos) {
    g.sort((a, b) => b.data.localeCompare(a.data))
    const ult = g[0], v = Math.abs(Number(ult.valor))
    const parecidos = g.filter(t => Math.abs(Math.abs(Number(t.valor)) - v) <= Math.max(v * .2, 1))
    const meses = new Set(parecidos.map(t => t.data.slice(0, 7))).size
    if (meses < 2 || g.length > meses * 1.5 + 1) continue
    if (recorrenciaDe({ descricao: ult.descricao, valor: Number(ult.valor), categoria_id: ult.categoria_id }, recs)) continue
    const ds = parecidos.map(t => Number(t.data.slice(8, 10))).sort((a, b) => a - b)
    const tipo = ult.valor > 0 ? 'renda' : ehAssin(ult.categoria_id) || /NETFLIX|SPOTIFY|DISNEY|HBO|MAX|PRIME|YOUTUBE|APPLE|ICLOUD|GOOGLE|DEEZER|GLOBOPLAY|PARAMOUNT|CRUNCHYROLL|CHATGPT|OPENAI|CLAUDE|ANTHROPIC|MICROSOFT|ADOBE|CANVA|NOTION|DROPBOX|XBOX|PLAYSTATION|STEAM|NINTENDO|GYMPASS|WELLHUB|SMART ?FIT|TOTALPASS|AUDIBLE|KINDLE|DUOLINGO/.test(k) ? 'assinatura' : 'fixa'
    achados.push({ chave: k, nome: ult.nome?.trim() || nomeLimpo(ult.descricao), tipo, valor: v, dia: ds[Math.floor(ds.length / 2)], meses, transacao_id: ult.id, categoria_id: ult.categoria_id, conta_id: ult.conta_id })
  }
  const ordem = { renda: 0, fixa: 1, assinatura: 2 }
  return achados.sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || b.meses - a.meses || b.valor - a.valor).slice(0, 30)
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

/** VR do dia: o saldo dividido pelos dias até a próxima recarga (hoje conta; o dia da recarga já é do mês seguinte). */
export function vrDoDia(saldo: number, hoje: string, recargaDia = 1) {
  let recarga = diaNoMes(hoje.slice(0, 7), recargaDia)
  if (recarga <= hoje) recarga = diaNoMes(somarMeses(hoje.slice(0, 7), 1), recargaDia)
  const dias = Math.max(1, Math.round((Date.parse(`${recarga}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / 864e5))
  return { porDia: Math.max(0, saldo) / dias, dias, recarga }
}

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

/**
 * Transferências entre as suas próprias contas: saída numa conta e entrada do mesmo valor em outra, até 2 dias de distância.
 * Cada lançamento entra em no máximo um par; o par mais próximo no tempo ganha. Devolve os ids dos dois lados.
 */
export function paresEntreContas(txs: { id: string; conta_id: string; data: string; valor: number }[]) {
  const saidas = txs.filter(t => t.valor < 0), entradas = txs.filter(t => t.valor > 0)
  const usados = new Set<string>(), pares: [string, string][] = []
  const cand = saidas.flatMap(s => entradas
    .filter(e => e.conta_id !== s.conta_id && Math.abs(e.valor + s.valor) < .005 && Math.abs(dias(s.data, e.data) - 1) <= 2)
    .map(e => ({ s, e, d: Math.abs(dias(s.data, e.data) - 1) })))
    .sort((a, b) => a.d - b.d)
  for (const { s, e } of cand) if (!usados.has(s.id) && !usados.has(e.id)) { usados.add(s.id); usados.add(e.id); pares.push([s.id, e.id]) }
  return pares
}

// ---------- Mês contra a média e previsão do saldo ----------

/** Quanto o mês está acima ou abaixo da média dos meses anteriores (até 3). Menos de 2 meses de histórico: não compara. */
export function contraMedia(valor: number, anteriores: number[]) {
  const base = anteriores.slice(-3)
  if (base.length < 2) return null
  const media = base.reduce((s, v) => s + v, 0) / base.length
  if (media < 1) return valor < 1 ? null : { media, pct: null as number | null }
  return { media, pct: (valor - media) / media }
}

/**
 * Saldo dia a dia de hoje até o fim do mês financeiro: tira cada vencimento no seu dia e o gasto médio por dia (a partir de amanhã).
 * `zera` é o primeiro dia em que o saldo fica negativo.
 */
export function previsaoSaldo(a: { saldo: number; hoje: string; fim: string; pagamentos: { data: string; valor: number; nome: string }[]; ritmo: number }) {
  const pontos: { data: string; saldo: number }[] = []
  let s = a.saldo, zera: string | null = null
  for (let d = a.hoje; d <= a.fim; d = somarDias(d, 1)) {
    if (d > a.hoje) s -= a.ritmo
    for (const p of a.pagamentos) if (p.data === d) s -= p.valor
    pontos.push({ data: d, saldo: s })
    if (zera === null && s < 0) zera = d
  }
  return { pontos, zera, final: s }
}
