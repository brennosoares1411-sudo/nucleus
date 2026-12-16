// Gravação de Finanças, usada pelas ações da tela, pelo Atalho e pela importação. Recebe o cliente (RLS ou admin) e o dono.
import type { SupabaseClient } from '@supabase/supabase-js'
import { CATEGORIAS_INICIAIS, REGRAS_INICIAIS, categoriaAuto, categoriaFixa, mesmaParcela, nomeLimpo, nomePorRegra, regraFixa, idParcela, parcelar, podeIrAoGemini, vencimentoDaCompra } from './financas'
import type { Linha } from './importar'
import { categoriaPorNome } from './pluggy'
import { sugerirCategorias } from './gemini'

export type Conta = { id: string; nome: string; banco: string; tipo: 'corrente' | 'cartao' | 'poupanca' | 'vr'; principal: boolean; fecha: number | null; vence: number | null; limite: number | null; arquivada: boolean }
export type Categoria = { id: string; nome: string; pai_id: string | null; grupo: 'despesa' | 'entrada' | 'movimento'; icone: string | null; cor: string | null; fixa: boolean; ordem: number }
export type Regra = { trecho: string; categoria_id: string | null; nome?: string | null }
export type Transacao = {
  id: string; conta_id: string; data: string; descricao: string; nome?: string | null; valor: number; categoria_id: string | null; revisar: boolean; sugestao_id: string | null
  fatura: string | null; compra_id: string | null; parcela: number | null; parcelas: number | null; origem: string; notas: string | null; criado_em: string
}

/** Primeira visita: cria as categorias e regras iniciais aprovadas. */
export async function garantirCategorias(db: SupabaseClient, userId: string) {
  const { count } = await db.from('categorias').select('id', { count: 'exact', head: true }).eq('user_id', userId)
  if (count) return
  const pais = await db.from('categorias').insert(CATEGORIAS_INICIAIS.map((c, i) => ({ user_id: userId, nome: c.nome, grupo: c.grupo, icone: c.icone, cor: c.cor, fixa: Boolean(c.fixa), ordem: i })))
    .select('id, nome')
  if (pais.error) throw new Error(pais.error.message)
  const id = (nome: string) => pais.data.find(p => p.nome === nome)!.id
  const subs = CATEGORIAS_INICIAIS.flatMap(c => (c.subs ?? []).map((s, i) => ({ user_id: userId, nome: s, pai_id: id(c.nome), grupo: c.grupo, ordem: i })))
  await db.from('categorias').insert(subs)
  await db.from('regras').insert(REGRAS_INICIAIS.map(([trecho, cat]) => ({ user_id: userId, trecho, categoria_id: id(cat) })))
}

export const faturaDe = (conta: Pick<Conta, 'tipo' | 'fecha' | 'vence'>, data: string, parcela = 1) =>
  conta.tipo === 'cartao' && conta.fecha && conta.vence ? vencimentoDaCompra(data, conta.fecha, conta.vence, parcela) : null

type Nova = { data: string; descricao: string; valor: number; parcelas?: number; categoria_id?: string | null; origem: 'manual' | 'atalho'; notas?: string | null }

/** Lançamento à mão (ou pelo Atalho). Parcelado vira uma linha por parcela, cada uma na sua fatura. */
export async function lancar(db: SupabaseClient, userId: string, conta: Conta, n: Nova) {
  const total = Math.abs(n.valor), sinal = n.valor < 0 ? -1 : 1, qtd = Math.max(1, Math.min(48, n.parcelas ?? 1))
  if (!total) throw new Error('Falta o valor.')
  if (qtd > 1 && conta.tipo !== 'cartao') throw new Error('Parcelado só no cartão.')
  const compra_id = qtd > 1 ? crypto.randomUUID() : null
  const linhas = parcelar(total, qtd).map((v, i) => ({
    user_id: userId, conta_id: conta.id, data: n.data, descricao: n.descricao.trim() || 'Sem descrição', valor: sinal * v,
    categoria_id: n.categoria_id ?? null, revisar: !n.categoria_id, origem: n.origem, notas: n.notas ?? null,
    fatura: faturaDe(conta, n.data, i + 1), compra_id, parcela: qtd > 1 ? i + 1 : null, parcelas: qtd > 1 ? qtd : null,
    externo_id: qtd > 1 ? idParcela(n.descricao, v, i + 1, qtd) : null,
  }))
  const { error } = await db.from('transacoes').insert(linhas)
  if (error) throw new Error(error.message)
  return linhas.length
}

export type ResultadoImportacao = { novas: number; repetidas: number; ligadas: number; revisar: number }

/**
 * Importa sem duplicar: (1) o id externo já existe nesta conta → pula; (2) bate com um lançamento à mão
 * (mesmo valor, até 3 dias de diferença, ou mesma parcela) → só liga o id, mantendo a categoria escolhida; (3) senão insere.
 * No cartão, parcela n/m cria também as parcelas seguintes, cada uma na sua fatura (o id é o mesmo da próxima fatura importada).
 * `faturaArquivo`: vencimento tirado do nome do arquivo (o Nubank nomeia "Nubank_2027-01-14.csv"); senão calcula pela data.
 */
export async function importar(db: SupabaseClient, userId: string, conta: Conta, linhas: Linha[], faturaArquivo: string | null, origem: 'ofx' | 'csv' | 'pluggy'): Promise<ResultadoImportacao> {
  const r: ResultadoImportacao = { novas: 0, repetidas: 0, ligadas: 0, revisar: 0 }
  if (!linhas.length) return r
  const datas = linhas.map(l => l.data).sort()
  const [{ data: existentes }, { data: manuais }, { data: regras }, { data: categorias }] = await Promise.all([
    db.from('transacoes').select('externo_id').eq('conta_id', conta.id).not('externo_id', 'is', null),
    db.from('transacoes').select('id, data, valor, parcela, parcelas, compra_id, externo_id').eq('conta_id', conta.id).in('origem', ['manual', 'atalho'])
      .gte('data', somar(datas[0], -40)).lte('data', somar(datas.at(-1)!, 3)),
    db.from('regras').select('trecho, categoria_id, nome').eq('user_id', userId),
    db.from('categorias').select('id, nome, pai_id, grupo').eq('user_id', userId),
  ])
  const ja = new Set((existentes ?? []).map(e => e.externo_id))
  // Parcelas já na conta (as que o Nucleus previu a partir da 1ª): o banco pode mandar a mesma com centavos de diferença.
  const nomeBase = (d: string) => d.replace(/\s*[-–]?\s*\(?parc(?:ela)?\.?\s*\d+\s*(?:\/|de)\s*\d+\)?\s*$/i, '').trim().toLowerCase()
  const { data: previstas } = await db.from('transacoes').select('id, descricao, valor, parcela, parcelas, fatura').eq('conta_id', conta.id).not('parcela', 'is', null)
  const parcelasJa = (previstas ?? []).map(t => ({ ...t, valor: Number(t.valor), nome: nomeBase(t.descricao) }))
  const livres = (manuais ?? []).filter(m => !m.externo_id || m.externo_id.startsWith('parc:'))
  const inserir: Record<string, unknown>[] = []

  for (const l of linhas) {
    if (ja.has(l.externo_id)) { r.repetidas++; continue }
    if (l.parcela && l.parcelas) {
      const mesma = parcelasJa.find(t => t.parcela === l.parcela && t.parcelas === l.parcelas && t.nome === nomeBase(l.descricao) && Math.abs(t.valor - l.valor) <= .1)
      if (mesma) {
        await db.from('transacoes').update({ externo_id: l.externo_id, valor: l.valor }).eq('id', mesma.id)
        parcelasJa.splice(parcelasJa.indexOf(mesma), 1); ja.add(l.externo_id); r.repetidas++; continue
      }
    }
    // Parcela que o banco mandou sem dizer que é parcela ("Redvision 10/10", ou só "Casas Bahia"), já prevista pelo Nucleus: é a mesma.
    if (!l.parcela && conta.tipo === 'cartao') {
      const f = faturaArquivo ?? faturaDe(conta, l.data, 1)
      const mesma = parcelasJa.find(t => mesmaParcela({ descricao: l.descricao, valor: l.valor, fatura: f }, t))
      if (mesma) { parcelasJa.splice(parcelasJa.indexOf(mesma), 1); ja.add(l.externo_id); r.repetidas++; continue }
    }
    // Lançamento à mão que é esta mesma compra
    const par = l.parcela
      ? livres.find(m => m.parcela === l.parcela && m.parcelas === l.parcelas && Math.abs(m.valor - l.valor) < .02 && !ja.has(`ligada:${m.id}`))
      : livres.find(m => !m.parcela && Math.abs(m.valor - l.valor) < .005 && Math.abs(dias(m.data, l.data)) <= 3 && !ja.has(`ligada:${m.id}`))
    if (par) {
      ja.add(`ligada:${par.id}`)
      if (par.compra_id && l.parcela && l.parcelas) {
        // A compra parcelada inteira passa a usar os ids do banco.
        const nome = l.descricao.replace(/\s*[-–]?\s*\(?parc(?:ela)?\.?\s*\d+\s*(?:\/|de)\s*\d+\)?\s*$/i, '')
        const { data: grupo } = await db.from('transacoes').select('id, parcela, valor').eq('compra_id', par.compra_id)
        for (const g of grupo ?? []) {
          const id = idParcela(nome, g.valor, g.parcela!, l.parcelas)
          await db.from('transacoes').update({ externo_id: id }).eq('id', g.id)
          ja.add(id)
        }
      } else await db.from('transacoes').update({ externo_id: l.externo_id }).eq('id', par.id)
      ja.add(l.externo_id); r.ligadas++; continue
    }
    // Movimento (transferência, fatura, caixinha) que a fonte reconheceu vale antes das regras; o resto, regra primeiro.
    const dica = categoriaPorNome(l.dica, categorias ?? [])
    const movimento = dica != null && (categorias ?? []).find(c => c.id === dica)?.grupo === 'movimento'
    const fixa = regraFixa(l.descricao, l.valor), idFixa = fixa && categoriaFixa(fixa.categoria, categorias ?? [])
    const categoria_id = l.valor === 0 ? null : idFixa ? idFixa : movimento ? dica : categoriaAuto(l.descricao, regras ?? [], categorias ?? []) ?? dica
    const fatura = conta.tipo === 'cartao' ? (faturaArquivo ?? faturaDe(conta, l.data, l.parcela ?? 1)) : null
    const compra_id = l.parcela ? crypto.randomUUID() : null
    const base = { user_id: userId, conta_id: conta.id, data: l.data, valor: l.valor, categoria_id, revisar: !categoria_id, origem, compra_id, parcelas: l.parcelas ?? null }
    inserir.push({ ...base, descricao: l.descricao, nome: fixa ? fixa.nome ?? nomeLimpo(l.descricao) : nomePorRegra(l.descricao, regras ?? []), fatura, parcela: l.parcela ?? null, externo_id: l.externo_id })
    ja.add(l.externo_id); r.novas++
    if (!categoria_id) r.revisar++
    // Parcelas futuras desta compra (as passadas já foram pagas em faturas antigas: não entram).
    if (conta.tipo === 'cartao' && l.parcela && l.parcelas && fatura) {
      const nome = l.descricao.replace(/\s*[-–]?\s*\(?parc(?:ela)?\.?\s*\d+\s*(?:\/|de)\s*\d+\)?\s*$/i, '')
      for (let k = l.parcela + 1; k <= l.parcelas; k++) {
        const id = idParcela(nome, l.valor, k, l.parcelas)
        if (ja.has(id)) continue
        inserir.push({ ...base, descricao: `${nome} - Parcela ${k}/${l.parcelas}`, nome: nomePorRegra(l.descricao, regras ?? []), fatura: somarMesesData(fatura, k - l.parcela), parcela: k, externo_id: id })
        ja.add(id)
      }
    }
  }
  if (inserir.length) {
    const { error } = await db.from('transacoes').insert(inserir)
    if (error) throw new Error(error.message)
    await sugerir(db, userId, (inserir as { externo_id: string; descricao: string; categoria_id: string | null }[]).filter(x => !x.categoria_id).map(x => x.externo_id), conta.id, categorias ?? [])
  }
  return r
}

/** Palpite do Gemini só para as sem categoria, só com a descrição. Falha do Gemini não atrapalha a importação. */
async function sugerir(db: SupabaseClient, userId: string, ids: string[], contaId: string, categorias: { id: string; nome: string; pai_id: string | null; grupo: string }[]) {
  if (!ids.length || !process.env.GEMINI_API_KEY) return
  const { data } = await db.from('transacoes').select('id, descricao, valor').eq('conta_id', contaId).in('externo_id', ids.slice(0, 200))
  const alvo = (data ?? []).filter(t => podeIrAoGemini(t.descricao))
  const nomes = categorias.filter(c => !c.pai_id && c.grupo !== 'movimento')
  const palpites = await sugerirCategorias([...new Set(alvo.map(t => t.descricao))], nomes.map(c => c.nome)).catch(() => ({} as Record<string, string>))
  for (const t of alvo) {
    const cat = nomes.find(c => c.nome === palpites[t.descricao])
    if (cat) await db.from('transacoes').update({ sugestao_id: cat.id }).eq('id', t.id).eq('user_id', userId)
  }
}

const somar = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const dias = (a: string, b: string) => (Date.parse(a) - Date.parse(b)) / 864e5
function somarMesesData(d: string, n: number) {
  const [a, m, dia] = d.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate()
  return new Date(Date.UTC(a, m - 1 + n, Math.min(dia, ultimo))).toISOString().slice(0, 10)
}

/**
 * Aplica as regras fixas (Metrô, Pix do Brenno) ao que já está na conta. Só mexe em quem ainda não tem nome:
 * ao aplicar, grava o nome, então cada transação é corrigida uma vez e uma troca feita à mão depois é respeitada.
 */
export async function aplicarRegrasFixas(db: SupabaseClient, userId: string) {
  const [{ data: txs }, { data: categorias }] = await Promise.all([
    db.from('transacoes').select('id, descricao, valor').eq('user_id', userId).is('nome', null).or('valor.eq.-5.4,descricao.ilike.%metr%,descricao.ilike.%brenno%').limit(2000),
    db.from('categorias').select('id, nome, pai_id').eq('user_id', userId),
  ])
  for (const t of txs ?? []) {
    const fixa = regraFixa(t.descricao, Number(t.valor)), categoria_id = fixa && categoriaFixa(fixa.categoria, categorias ?? [])
    if (!fixa || !categoria_id) continue
    await db.from('transacoes').update({ nome: fixa.nome ?? nomeLimpo(t.descricao), categoria_id, revisar: false, sugestao_id: null }).eq('id', t.id)
  }
}

/**
 * Fatura com a mesma parcela duas vezes: a prevista pelo Nucleus ("Casas Bahia · 9 de 10") e a que o banco lançou sem marca
 * de parcela ("Casas Bahia", "Redvision 10/10"). Fica a parcela; a categoria e as notas da outra passam para ela.
 */
export async function tirarParcelasSemMarca(db: SupabaseClient, userId: string, desde: string) {
  const { data: cartoes } = await db.from('contas').select('id').eq('user_id', userId).eq('tipo', 'cartao')
  for (const c of cartoes ?? []) {
    const { data } = await db.from('transacoes').select('id, descricao, valor, fatura, parcela, categoria_id, revisar, notas').eq('conta_id', c.id).gte('fatura', desde).limit(3000)
    const parcelas = (data ?? []).filter(t => t.parcela).map(t => ({ ...t, valor: Number(t.valor) }))
    const soltas = (data ?? []).filter(t => !t.parcela).map(t => ({ ...t, valor: Number(t.valor) }))
    const sair: string[] = []
    for (const s of soltas) {
      const p = parcelas.find(t => mesmaParcela(s, t))
      if (!p) continue
      parcelas.splice(parcelas.indexOf(p), 1); sair.push(s.id)
      const cat = p.categoria_id && !p.revisar ? p.categoria_id : s.categoria_id ?? p.categoria_id
      if (cat !== p.categoria_id || (!p.notas && s.notas)) await db.from('transacoes').update({ categoria_id: cat, revisar: !cat, notas: p.notas ?? s.notas }).eq('id', p.id)
    }
    if (sair.length) await db.from('transacoes').delete().in('id', sair)
  }
}
