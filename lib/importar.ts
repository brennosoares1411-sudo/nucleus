// Lê extratos e faturas: OFX (SGML antigo ou XML) e CSV (Nubank cartão, Nubank conta, genérico com cabeçalho).
// Devolve linhas com um id estável para não duplicar ao importar o mesmo arquivo (ou um período sobreposto) de novo.
import { chaveRegra, idParcela, lerParcela } from './financas.ts'

/** dica: nomes de categoria sugeridos pela fonte (o Pluggy), usados quando nenhuma regra sua bate. */
export type Linha = { data: string; descricao: string; valor: number; externo_id: string; parcela?: number; parcelas?: number; dica?: string[] }

/** UTF-8 se for válido; senão Windows-1252 (o padrão dos OFX antigos com CHARSET:1252). */
export function decodificar(bytes: ArrayBuffer | Uint8Array) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { return new TextDecoder('windows-1252').decode(bytes) }
}

/** "1.234,56", "-87,50", "1234.56", "R$ 12" → número */
export function lerValor(s: string) {
  let t = s.replace(/[R$\s]/g, '').replace(/^\((.*)\)$/, '-$1')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  const n = Number(t)
  return Number.isFinite(n) ? n : NaN
}

/** "2026-12-16", "16/12/2026", "16/12/26", "20261216..." → "2026-12-16" */
export function lerData(s: string) {
  const t = s.trim()
  let m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/)
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return null
}

/** Numera repetições do mesmo id dentro do arquivo: duas compras iguais no mesmo dia continuam sendo duas. */
function numerar(linhas: Linha[]) {
  const vistos = new Map<string, number>()
  for (const l of linhas) {
    const n = vistos.get(l.externo_id) ?? 0
    vistos.set(l.externo_id, n + 1)
    if (n) l.externo_id += `#${n + 1}`
  }
  return linhas
}

/** Parcela ganha o mesmo id do lançamento manual e de outra fatura; o resto, o id que o banco deu (ou um calculado). */
function linha(data: string, descricao: string, valor: number, id: string): Linha {
  const p = lerParcela(descricao)
  if (p) return { data, descricao, valor, externo_id: idParcela(p.nome, valor, p.parcela, p.de), parcela: p.parcela, parcelas: p.de }
  return { data, descricao, valor, externo_id: id }
}

export function lerOFX(texto: string): Linha[] {
  const tag = (bloco: string, nome: string) => bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i'))?.[1].trim() ?? ''
  const blocos = texto.split(/<STMTTRN>/i).slice(1).map(b => b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0])
  return numerar(blocos.flatMap(b => {
    const data = lerData(tag(b, 'DTPOSTED')), valor = lerValor(tag(b, 'TRNAMT'))
    if (!data || !valor) return []
    const descricao = (tag(b, 'MEMO') || tag(b, 'NAME')).replace(/&amp;/g, '&').replace(/\s+/g, ' ') || 'Sem descrição'
    const fitid = tag(b, 'FITID')
    return [linha(data, descricao, valor, fitid ? `ofx:${fitid}` : `ofx:${data}:${Math.round(valor * 100)}:${chaveRegra(descricao)}`)]
  }))
}

/** CSV com aspas, separador , ou ; (o que aparecer mais no cabeçalho). */
export function lerTabela(texto: string) {
  // O separador vem da primeira linha com 2 ou mais deles (extratos têm título antes do cabeçalho).
  const cab = texto.split('\n').find(l => (l.match(/;/g)?.length ?? 0) >= 2 || (l.match(/,/g)?.length ?? 0) >= 2) ?? ''
  const sep = (cab.match(/;/g)?.length ?? 0) > (cab.match(/,/g)?.length ?? 0) ? ';' : ','
  const linhas: string[][] = []
  let campo = '', atual: string[] = [], aspas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (aspas) { if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++ } else if (c === '"') aspas = false; else campo += c }
    else if (c === '"') aspas = true
    else if (c === sep) { atual.push(campo); campo = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; atual.push(campo); if (atual.some(x => x.trim())) linhas.push(atual); atual = []; campo = '' }
    else campo += c
  }
  atual.push(campo); if (atual.some(x => x.trim())) linhas.push(atual)
  return linhas
}

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/**
 * CSV com cabeçalho. Nubank cartão: date,title,amount (positivo = compra, vira negativo).
 * Nubank conta: Data,Valor,Identificador,Descrição. Outros: colunas com data, valor e descrição/histórico.
 * ponytail: formatos do Nubank pelo que se conhece; conferir com os arquivos reais quando chegarem.
 */
export function lerCSV(texto: string): Linha[] {
  const tabela = lerTabela(texto.replace(/^﻿/, ''))
  // Bradesco e Santander põem título e dados da conta antes do cabeçalho: ele é a primeira linha com data e valor (ou crédito/débito).
  const temCab = (r: string[]) => { const h = r.map(norm); return h.some(x => x === 'date' || x.startsWith('data')) && h.some(x => x === 'amount' || x.startsWith('valor') || x.startsWith('credito')) }
  const k = tabela.findIndex(temCab)
  if (k < 0) throw new Error('Não reconheci as colunas: o arquivo precisa ter data, valor e descrição.')
  const h = tabela[k].map(norm), resto = tabela.slice(k + 1)
  const col = (...nomes: string[]) => h.findIndex(x => nomes.some(n => x === n || x.startsWith(n)))
  const iData = col('date', 'data'), iValor = col('amount', 'valor'), iDesc = col('title', 'descricao', 'historico', 'estabelecimento', 'lancamento')
  const iCred = col('credito'), iDeb = col('debito')
  const iId = col('identificador', 'id')
  if (iData < 0 || (iValor < 0 && iCred < 0) || iDesc < 0) throw new Error('Não reconheci as colunas: o arquivo precisa ter data, valor e descrição.')
  const cartao = iValor >= 0 && h[iValor] === 'amount' // fatura do Nubank: compra vem positiva
  return numerar(resto.flatMap(r => {
    const data = lerData(r[iData] ?? ''), descricao = (r[iDesc] ?? '').replace(/\s+/g, ' ').trim()
    // Bradesco: Crédito e Débito em colunas separadas (Débito vem positivo, vira negativo).
    const bruto = iValor >= 0 ? lerValor(r[iValor] ?? '') : (lerValor(r[iCred] ?? '') || 0) - (lerValor(r[iDeb] ?? '') || 0)
    if (!data || !bruto || Number.isNaN(bruto)) return []
    const valor = cartao ? -bruto : bruto
    const id = iId >= 0 && r[iId]?.trim() ? `csv:${r[iId].trim()}` : `csv:${data}:${Math.round(valor * 100)}:${chaveRegra(descricao)}`
    return [linha(data, descricao || 'Sem descrição', valor, id)]
  }))
}

export const lerArquivo = (nome: string, texto: string) =>
  /\.ofx$/i.test(nome) || /<OFX>/i.test(texto.slice(0, 2000)) ? lerOFX(texto) : lerCSV(texto)
