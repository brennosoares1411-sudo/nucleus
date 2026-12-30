'use server'
// Ações de Receitas e Cardápio. Tudo pelo cliente do usuário (RLS). A IA só lê; quem salva é sempre o usuário, depois de revisar.
import { geminiJSON } from '@/lib/gemini'
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { diasEntre, maisDias, normalizar, validadeSugerida, type Lugar } from '@/lib/casa'
import { lerIngrediente, pratosDaLista, timerDoTexto } from '@/lib/receitas'
import { baixarImagem, adaptarComIA, lerReceita, preencherPratos, sugerirSemana, type Adaptacao, type Leitura, type PratoPronto, type Proposta } from '@/lib/receitas-ia'
import { partesEmOrdem, type Marmita, type Parte, type Refeicao } from '@/lib/cardapio'
import { deLink, enderecoOk, estimativaOk, type Estimativa } from '@/lib/descobrir'
import { lerNova } from '@/lib/descobrir-ia'
import { adicionarAoMercado, estadoEstoque } from '../casa/acoes'

type Resultado = { erro?: string }
async function usuario() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) throw new Error('Sessão expirada; entre de novo.')
  return { supabase }
}
async function tentar(f: () => Promise<unknown>): Promise<Resultado> {
  try { await f(); return {} } catch (e) { return { erro: (e as Error).message } } finally { revalidatePath('/', 'layout') }
}
const ok = <T>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(r.error.message); return r.data as T }
const data = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null
const TIPOS = ['cafe', 'lanche_manha', 'almoco', 'lanche', 'jantar', 'ceia', 'extra']
type Supa = Awaited<ReturnType<typeof usuario>>['supabase']
/** Põe refeições só nos espaços livres (sobras não se misturam com o que você já planejou). */
async function inserirLivres(supabase: Supa, linhas: { data: string; tipo: string; [k: string]: unknown }[]) {
  if (!linhas.length) return
  const ocupados = ok<{ data: string; tipo: string }[]>(await supabase.from('refeicoes').select('data, tipo').in('data', [...new Set(linhas.map(l => l.data))]))
  const tem = new Set(ocupados.map(o => `${o.data}|${o.tipo}`))
  const livres = linhas.filter(l => !tem.has(`${l.data}|${l.tipo}`))
  if (livres.length) ok(await supabase.from('refeicoes').insert(livres))
}

// ---------- Receitas ----------
export type DadosReceita = {
  id?: string; nome: string; foto?: string | null; // undefined = manter a atual
  tempo: number | null; porcoes: number; dificuldade: string | null; colecao: string | null
  ingredientes: string; passos: string; fonte_url: string | null; origem: string; observacoes: string | null
  original_id?: string | null // versão própria: de qual receita veio (só ao criar)
}
/** Salva o que o usuário revisou: ingredientes e passos vêm como texto, uma linha cada. */
export async function salvarReceita(r: DadosReceita): Promise<Resultado & { id?: string }> {
  let id = r.id
  const res = await tentar(async () => {
    const { supabase } = await usuario()
    if (!r.nome.trim()) throw new Error('Dê um nome à receita.')
    if (r.foto && r.foto.length > 4_000_000) throw new Error('A foto ficou grande demais.')
    const linha = {
      nome: r.nome.trim().slice(0, 120), ...(r.foto !== undefined ? { foto: r.foto || null } : {}), tempo: Number(r.tempo) > 0 ? Math.round(Number(r.tempo)) : null, porcoes: Math.max(1, Math.round(Number(r.porcoes) || 2)),
      dificuldade: ['Fácil', 'Média', 'Difícil'].includes(r.dificuldade ?? '') ? r.dificuldade : null, colecao: r.colecao?.trim() || null,
      ingredientes: r.ingredientes.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 80).map(lerIngrediente),
      passos: r.passos.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 60).map(t => ({ t, timer: timerDoTexto(t) })),
      fonte_url: r.fonte_url?.trim() || null, origem: r.origem, observacoes: r.observacoes?.trim() || null, rascunho: false, atualizado_em: new Date().toISOString(),
    }
    if (id) ok(await supabase.from('receitas').update(linha).eq('id', id))
    else {
      // Versão própria: guarda de onde veio e, sem foto nova, leva a foto da original. A original não muda.
      const original_id = r.original_id && /^[0-9a-f-]{36}$/i.test(r.original_id) ? r.original_id : null
      const fotoOriginal = original_id && r.foto === undefined ? ok<{ foto: string | null }>(await supabase.from('receitas').select('foto').eq('id', original_id).single()).foto : undefined
      id = ok<{ id: string }>(await supabase.from('receitas').insert({ ...linha, original_id, ...(fotoOriginal ? { foto: fotoOriginal } : {}) }).select('id').single()).id
    }
  })
  return { ...res, id }
}
export async function apagarReceita(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('receitas').delete().eq('id', id)) })
}
/** Descobrir: lê a receita no site e guarda no caderno, em "Quero testar". Se já está lá, devolve a que existe. */
export async function guardarNova(u: string, est: Estimativa | null): Promise<Resultado & { id?: string; ja?: boolean }> {
  let id: string | undefined, ja = false
  const res = await tentar(async () => {
    const { supabase } = await usuario()
    if (!enderecoOk(u)) throw new Error('Link inválido.')
    const n = u.split('-')[0], velhas = ok<{ id: string; fonte_url: string | null }[]>(await supabase.from('receitas').select('id, fonte_url').like('fonte_url', `%tudogostoso.com.br/receita/${n}-%`))
    id = velhas.find(r => deLink(r.fonte_url) === n)?.id
    if (id) { ja = true; return }
    const r = await lerNova(u), e = estimativaOk(est)
    id = ok<{ id: string }>(await supabase.from('receitas').insert({
      nome: r.nome || 'Receita sem nome', foto: r.foto && (await baixarImagem(r.foto) ?? r.foto), tempo: r.tempo, porcoes: r.porcoes ?? 2, dificuldade: null, colecao: null, ingredientes: r.ingredientes, passos: r.passos, fonte_url: r.fonte_url, origem: 'site', testar: true, rascunho: false,
      observacoes: e ? `Estimativa da IA por porção: ${e.kcal} kcal e ${e.prot} g de proteína.` : null, atualizado_em: new Date().toISOString(),
    }).select('id').single()).id
  })
  return { ...res, id, ja }
}
/** Favorita, quero testar, nota e observações: mudam com um toque, sem abrir o editor. */
export async function marcarReceita(id: string, m: { favorita?: boolean; testar?: boolean; nota?: number | null; observacoes?: string | null }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linha: Record<string, unknown> = {}
    if (m.favorita !== undefined) linha.favorita = m.favorita
    if (m.testar !== undefined) linha.testar = m.testar
    if (m.nota !== undefined) linha.nota = m.nota && m.nota >= 1 && m.nota <= 5 ? Math.round(m.nota) : null
    if (m.observacoes !== undefined) linha.observacoes = m.observacoes?.trim().slice(0, 2000) || null
    ok(await supabase.from('receitas').update(linha).eq('id', id))
  })
}

/** Lê a receita de um link, texto ou fotos. Só devolve o rascunho: o usuário revisa antes de salvar. */
export async function importarReceita(f: { url?: string; texto?: string; imagens?: { mime: string; base64: string }[] }): Promise<Leitura> {
  await usuario()
  if (!process.env.GEMINI_API_KEY && !f.url) return { erro: 'A leitura por IA precisa da chave do Gemini.' }
  return lerReceita(f)
}

/** Lista de pratos: só os nomes vão ao Gemini, que devolve as fichas para conferir. Nada é salvo aqui. */
export async function lerPratos(texto: string): Promise<{ erro?: string; pratos?: PratoPronto[]; faltou?: string[] }> {
  try {
    const { supabase } = await usuario()
    if (!process.env.GEMINI_API_KEY) return { erro: 'Preencher os pratos precisa da chave do Gemini.' }
    const { novos } = pratosDaLista(String(texto).slice(0, 10000))
    if (!novos.length) return { erro: 'Escreva pelo menos um prato.' }
    if (novos.length > 40) return { erro: 'Mande até 40 pratos por vez.' }
    const cs = ok<{ colecao: string | null }[]>(await supabase.from('receitas').select('colecao').not('colecao', 'is', null))
    return await preencherPratos(novos, [...new Set(cs.map(c => c.colecao!))])
  } catch (e) {
    const m = (e as Error).message
    return { erro: /timeout|aborted/i.test(m) ? 'O Gemini demorou demais. Tente com menos pratos.' : m }
  }
}
/** Salva de uma vez os pratos conferidos; já entram prontos no caderno e no cardápio. */
export async function salvarPratos(pratos: PratoPronto[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linhas = pratos.slice(0, 40).filter(p => p.nome.trim()).map(p => ({
      nome: p.nome.trim().slice(0, 120), tempo: Number(p.tempo) > 0 ? Math.round(Number(p.tempo)) : null, porcoes: Math.max(1, Math.round(Number(p.porcoes) || 2)),
      dificuldade: ['Fácil', 'Média', 'Difícil'].includes(p.dificuldade ?? '') ? p.dificuldade : null, colecao: p.colecao.trim().slice(0, 60) || null,
      ingredientes: p.ingredientes.slice(0, 40).map(lerIngrediente), passos: p.passos.slice(0, 6).map(t => ({ t, timer: timerDoTexto(t) })), origem: 'texto',
    }))
    if (!linhas.length) throw new Error('Nenhum prato escolhido.')
    ok(await supabase.from('receitas').insert(linhas))
  })
}

/** Adaptar com o Gemini: devolve a receita trocada para revisar; nada é salvo aqui (salvar = versão própria). */
export async function adaptarReceita(id: string, trocar: string[], pedido: string): Promise<{ erro?: string; adaptacao?: Adaptacao }> {
  try {
    const { supabase } = await usuario()
    if (!process.env.GEMINI_API_KEY) return { erro: 'Adaptar com IA precisa da chave do Gemini.' }
    if (!trocar.length && !pedido.trim()) return { erro: 'Escolha o que trocar ou escreva o pedido.' }
    const r = ok<{ nome: string; porcoes: number; ingredientes: { nome: string; q: number | null; un: string }[]; passos: { t: string }[] }>(
      await supabase.from('receitas').select('nome, porcoes, ingredientes, passos').eq('id', id).single())
    const linha = (i: { nome: string; q: number | null; un: string }) => i.q == null ? i.nome : `${String(Math.round(i.q * 100) / 100).replace('.', ',')}${i.un && i.un !== 'un' ? ` ${i.un}` : ''} ${i.nome}`
    return { adaptacao: await adaptarComIA({ nome: r.nome, porcoes: r.porcoes, ingredientes: r.ingredientes.map(linha), passos: r.passos.map(p => p.t) }, trocar.slice(0, 10), pedido) }
  } catch (e) {
    const m = (e as Error).message
    return { erro: /timeout|aborted/i.test(m) ? 'O Gemini demorou demais. Tente de novo.' : m }
  }
}

// ---------- Cozinhei ----------
export type Cozinhado = {
  receita_id: string; porcoes: number
  baixas: { id: string; fica: number | null; estado: 'manter' | 'acabando' | 'acabou' }[]
  sobras: number; tipo: string; dias: string[]; lugar: Lugar
}
/** Registra o preparo, baixa o estoque e, se sobrou, guarda o lote e o põe no cardápio dos próximos dias. */
export async function cozinhei(c: Cozinhado) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const hoje = hojeSP().data
    const rec = ok<{ nome: string }>(await supabase.from('receitas').select('nome').eq('id', c.receita_id).single())
    const prep = ok<{ id: string }>(await supabase.from('preparos').insert({ receita_id: c.receita_id, data: hoje, porcoes: Math.max(1, Math.round(c.porcoes)) }).select('id').single())
    for (const b of c.baixas) {
      if (b.fica != null && b.fica > 0) ok(await supabase.from('estoque').update({ quantidade: b.fica, atualizado_em: new Date().toISOString() }).eq('id', b.id))
      const estado = b.fica === 0 ? 'acabou' : b.estado
      if (estado !== 'manter') { const r = await estadoEstoque(b.id, estado); if (r.erro) throw new Error(r.erro) }
    }
    if (c.sobras > 0) {
      const validade = validadeSugerida(rec.nome, c.lugar, hoje, true)
      ok(await supabase.from('estoque').insert({ nome: `${rec.nome} (lote)`, quantidade: c.sobras, unidade: 'porções', lugar: c.lugar, lote: true, validade }))
      // As sobras contam como marmitas ("Restam N"); sem a migração 0062, ficam só no cardápio, como antes.
      const marm = (await supabase.from('marmitas').insert({ data: hoje, itens: [{ l: 1, r: c.receita_id }], n: Math.min(60, c.sobras), vence: validade ?? maisDias(hoje, 4) }).select('id').single()).data as { id: string } | null
      const dias = c.dias.map(data).filter(Boolean) as string[]
      if (dias.length && TIPOS.includes(c.tipo) && c.tipo !== 'extra')
        await inserirLivres(supabase, dias.map(d => ({ data: d, tipo: c.tipo, espaco: 'sobra', receita_id: c.receita_id, preparo_id: prep.id, ...(marm ? { marmita_id: marm.id } : {}) })))
    }
  })
}

// ---------- Cardápio ----------
const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i
const SEM_0062 = 'Para usar as marmitas e o "Não comi", rode a migração 0062 no Supabase.'
/** Só os campos do cardápio, conferidos: vale para o que a tela manda e para o que volta do banco. */
function limpar(r: Refeicao, k = 0): Refeicao {
  if (!UUID.test(r.id) || !data(r.data) || !TIPOS.includes(r.tipo) || !['receita', 'sobra', 'delivery', 'fora'].includes(r.espaco)) throw new Error('Dia ou refeição inválidos.')
  const extra = r.tipo === 'extra', hora = r.hora_extra?.slice(0, 5) ?? ''
  return { id: r.id, data: r.data, tipo: r.tipo, espaco: r.espaco, receita_id: r.receita_id || null, texto: r.texto?.trim().slice(0, 200) || null, comeu: Boolean(r.comeu), nao_comi: Boolean(r.nao_comi),
    nome_extra: extra ? r.nome_extra?.trim().slice(0, 40) || 'Extra' : null, hora_extra: extra && /^\d{2}:\d{2}$/.test(hora) ? hora : null,
    preparo_id: r.preparo_id || null, marmita_id: r.marmita_id || null, criado_em: r.criado_em ?? new Date(Date.now() + k).toISOString() }
}
async function gravar(supabase: Supa, linhas: Refeicao[]) {
  if (!linhas.length) return
  let x = await supabase.from('refeicoes').upsert(linhas)
  if (x.error?.code === 'PGRST204') { // sem a migração 0062: o resto do cardápio segue funcionando
    if (linhas.some(l => l.marmita_id || l.nao_comi)) throw new Error(SEM_0062)
    x = await supabase.from('refeicoes').upsert(linhas.map(({ marmita_id: _m, nao_comi: _n, ...l }) => l))
  }
  if (x.error?.code === '23505') throw new Error('Para pôr mais de um prato, rode a migração 0060 no Supabase.')
  if (x.error?.code === '23514' && linhas.some(l => l.tipo === 'lanche_manha')) throw new Error('Para usar o lanche da manhã, rode a migração 0063 no Supabase.')
  ok(x)
}
export type Mudanca = { tirar: string[]; por: Refeicao[]; semMarmita?: string }
/** Toda mudança no cardápio passa por aqui: grava `por`, tira `tirar` e devolve o contrário, que é o "Desfazer". */
export async function mexerCardapio(m: Mudanca): Promise<Resultado & { antes?: Mudanca }> {
  let antes: Mudanca | undefined
  const res = await tentar(async () => {
    const { supabase } = await usuario()
    if (m.por.length > 150 || m.tirar.length > 150) throw new Error('São pratos demais de uma vez.')
    const por = m.por.map(limpar), tirar = m.tirar.filter(id => UUID.test(id) && !por.some(l => l.id === id)), ids = [...new Set([...tirar, ...por.map(l => l.id)])]
    const velhas = ids.length ? ok<Refeicao[]>(await supabase.from('refeicoes').select('*').in('id', ids)) : []
    await gravar(supabase, por)
    if (tirar.length) ok(await supabase.from('refeicoes').delete().in('id', tirar))
    if (m.semMarmita && UUID.test(m.semMarmita)) ok(await supabase.from('marmitas').delete().eq('id', m.semMarmita))
    antes = { tirar: por.filter(l => !velhas.some(v => v.id === l.id)).map(l => l.id), por: velhas.map(limpar) }
  })
  return { ...res, antes }
}
/** O cardápio de um período qualquer, para somar as compras. */
export async function lerCardapio(de: string, ate: string): Promise<{ erro?: string; refeicoes?: Refeicao[]; marmitas?: Marmita[] }> {
  try {
    const { supabase } = await usuario()
    if (!data(de) || !data(ate) || de > ate) throw new Error('Confira as datas.')
    const refeicoes = ok<Refeicao[]>(await supabase.from('refeicoes').select('*').gte('data', de).lte('data', ate).order('criado_em').limit(1000))
    const ids = [...new Set(refeicoes.map(r => r.marmita_id).filter(Boolean))] as string[]
    if (!ids.length) return { refeicoes, marmitas: [] }
    // As outras refeições dessas marmitas dizem se elas já foram cozidas.
    const [todas, marmitas] = await Promise.all([supabase.from('refeicoes').select('*').in('marmita_id', ids).limit(1000), supabase.from('marmitas').select('id, data, itens, n, ajuste, vence').in('id', ids)])
    return { refeicoes: [...refeicoes, ...ok<Refeicao[]>(todas).filter(r => r.data < de || r.data > ate)], marmitas: ok<Marmita[]>(marmitas) }
  } catch (e) { return { erro: (e as Error).message } }
}

/** Marmitas: guarda as partes e a quantidade e põe uma em cada espaço escolhido, no lugar do que estava lá. */
export async function salvarMarmita(m: { data: string; itens: Parte[]; n: number; espacos: { data: string; tipo: string }[] }): Promise<Resultado & { antes?: Mudanca }> {
  let antes: Mudanca | undefined
  const res = await tentar(async () => {
    const { supabase } = await usuario()
    const dia = data(m.data), itens = m.itens.filter(x => UUID.test(x.r ?? '') || x.t?.trim()).slice(0, 8).map(x => x.r ? { l: x.l, r: x.r } : { l: x.l, t: x.t!.trim().slice(0, 80) })
    if (!dia || !itens.length) throw new Error('Escolha pelo menos uma parte.')
    const espacos = m.espacos.filter(e => data(e.data) && TIPOS.includes(e.tipo)).slice(0, 30)
    const x = await supabase.from('marmitas').insert({ data: dia, itens, n: Math.min(60, Math.max(1, Math.round(m.n), espacos.length)), vence: maisDias(dia, 4) }).select('id').single()
    if (x.error?.code === 'PGRST205' || x.error?.code === '42P01') throw new Error(SEM_0062)
    const id = ok<{ id: string }>(x).id
    const la = espacos.length ? ok<Refeicao[]>(await supabase.from('refeicoes').select('*').in('data', [...new Set(espacos.map(e => e.data))])) : []
    const velhas = la.filter(r => espacos.some(e => e.data === r.data && e.tipo === r.tipo))
    let k = 0
    const novas = espacos.flatMap(e => partesEmOrdem(itens).map(p => limpar({ id: crypto.randomUUID(), ...e, espaco: 'receita', receita_id: p.r ?? null, texto: p.t ?? null, comeu: false, marmita_id: id, nome_extra: null, hora_extra: null, preparo_id: null }, k++)))
    try {
      await gravar(supabase, novas)
      if (velhas.length) ok(await supabase.from('refeicoes').delete().in('id', velhas.map(v => v.id)))
    } catch (e) { await supabase.from('marmitas').delete().eq('id', id); throw e }
    antes = { tirar: novas.map(n => n.id), por: velhas.map(limpar), semMarmita: id }
  })
  return { ...res, antes }
}
/** Corrige quantas restam (− e +). */
export async function ajustarMarmita(id: string, ajuste: number) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('marmitas').update({ ajuste: Math.max(-60, Math.min(60, Math.round(ajuste))) }).eq('id', id)) })
}

/** Ingredientes das receitas planejadas (de hoje em diante) que não estão no estoque vão para a lista do mercado. */
export async function faltantesParaLista(nomes: string[]) {
  const limpos = [...new Map(nomes.map(n => [normalizar(n), n.trim()])).values()].filter(Boolean).slice(0, 60)
  if (!limpos.length) return { erro: 'Nada escolhido.' }
  // Um por linha: vírgula dentro do nome do ingrediente não quebra o item.
  return adicionarAoMercado(limpos.map(n => n.replace(/,/g, ' ')).join(', '), 'cardápio')
}

/** "Montar minha semana": o Gemini sugere, a tela mostra para revisar; nada é salvo aqui. */
export async function montarSemana(inicio: string): Promise<{ erro?: string; propostas?: Proposta[] }> {
  try {
    const { supabase } = await usuario()
    if (!process.env.GEMINI_API_KEY) return { erro: 'Montar a semana precisa da chave do Gemini.' }
    const hoje = hojeSP().data, de = data(inicio) ?? hoje, ate = maisDias(de, 6)
    const [{ data: receitas }, { data: refs }, { data: est }] = await Promise.all([
      supabase.from('receitas').select('id, nome, colecao, tempo').eq('rascunho', false).limit(150),
      supabase.from('refeicoes').select('data, tipo').gte('data', de).lte('data', ate),
      supabase.from('estoque').select('nome, validade').gt('quantidade', 0).not('validade', 'is', null),
    ])
    if (!receitas?.length) return { erro: 'Salve algumas receitas primeiro: a semana usa só as suas.' }
    const ocupado = new Set((refs ?? []).map(r => `${r.data}|${r.tipo}`))
    const vazios = Array.from({ length: 7 }, (_, k) => maisDias(de, k)).filter(d => d >= hoje)
      .flatMap(d => ['almoco', 'jantar'].map(tipo => ({ data: d, tipo }))).filter(v => !ocupado.has(`${v.data}|${v.tipo}`))
    if (!vazios.length) return { erro: 'A semana já está cheia.' }
    const vencendo = (est ?? []).filter(e => diasEntre(hoje, e.validade!) <= 4).map(e => e.nome.replace(/\s*\(lote\)$/i, ''))
    return { propostas: await sugerirSemana(receitas, vencendo, vazios) }
  } catch (e) { return { erro: (e as Error).message } }
}
// ---------- Ideias com o que tenho (IA9) e substituições (IA14) ----------

export type Ideia = { nome: string; porcoes: number; tempo: number | null; ingredientes: string[]; passos: string[]; falta: string[] }

/** IA9: receitas NOVAS com o que está no estoque (só nomes de ingredientes vão ao Gemini). Nada é salvo até você escolher. */
export async function ideiasDoEstoque(pedido: string): Promise<{ erro?: string; ideias?: Ideia[] }> {
  try {
    const { supabase } = await usuario()
    const itens = ok<{ nome: string; validade: string | null }[]>(await supabase.from('estoque').select('nome, validade').eq('tipo', 'comida').gt('quantidade', 0).neq('estado', 'acabou').order('validade', { nullsFirst: false }).limit(80))
    if (itens.length < 3) throw new Error('O estoque está quase vazio. Dê entrada em alguns itens antes.')
    const r = await geminiJSON<{ ideias?: Partial<Ideia>[] }>([{ text: `Sugira 3 receitas brasileiras simples usando principalmente estes ingredientes que a pessoa tem em casa (os primeiros vencem antes): ${itens.map(i => i.nome).join(', ')}.
${pedido.trim() ? `Pedido da pessoa: ${pedido.trim().slice(0, 200)}.` : ''}
Pode assumir sal, óleo e água. Liste em "falta" só o que NÃO está na lista e é essencial (no máximo 3 itens por receita).
Responda só JSON {"ideias":[{"nome":"","porcoes":2,"tempo":30,"ingredientes":["200 g de arroz"],"passos":["passo curto"],"falta":[]}]}.` }], 30000)
    const ideias = (r.ideias ?? []).filter(i => i?.nome && Array.isArray(i.ingredientes) && Array.isArray(i.passos)).slice(0, 3).map((i): Ideia => ({
      nome: String(i.nome).slice(0, 120), porcoes: Math.max(1, Math.round(Number(i.porcoes) || 2)), tempo: Number(i.tempo) > 0 ? Math.round(Number(i.tempo)) : null,
      ingredientes: i.ingredientes!.map(String).slice(0, 30), passos: i.passos!.map(String).slice(0, 20), falta: (i.falta ?? []).map(String).slice(0, 3) }))
    if (!ideias.length) throw new Error('A IA não achou ideias agora. Tente de novo.')
    return { ideias }
  } catch (e) { return { erro: (e as Error).message } }
}

/** IA14: "não tenho creme de leite" → o que usar no lugar. Só o nome do ingrediente (e da receita, se houver) vai ao Gemini. */
export async function substituir(ingrediente: string, receita: string): Promise<{ erro?: string; opcoes?: { troca: string; como: string }[] }> {
  try {
    await usuario()
    const n = ingrediente.trim().slice(0, 80)
    if (!n) throw new Error('Qual ingrediente falta?')
    const r = await geminiJSON<{ opcoes?: { troca?: string; como?: string }[] }>([{ text: `Não tenho "${n}"${receita.trim() ? ` para a receita "${receita.trim().slice(0, 80)}"` : ''}. Sugira até 4 substituições comuns no Brasil, da melhor para a pior, dizendo a medida equivalente e o que muda no resultado.
Responda só JSON {"opcoes":[{"troca":"nome curto","como":"medida e observação em uma frase"}]}.` }])
    const opcoes = (r.opcoes ?? []).filter(o => o?.troca && o?.como).slice(0, 4).map(o => ({ troca: String(o.troca).slice(0, 80), como: String(o.como).slice(0, 200) }))
    if (!opcoes.length) throw new Error('Sem sugestão agora.')
    return { opcoes }
  } catch (e) { return { erro: (e as Error).message } }
}
