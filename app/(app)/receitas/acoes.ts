'use server'
// Ações de Receitas e Cardápio. Tudo pelo cliente do usuário (RLS). A IA só lê; quem salva é sempre o usuário, depois de revisar.
import { geminiJSON } from '@/lib/gemini'
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { diasEntre, maisDias, normalizar, validadeSugerida, type Lugar } from '@/lib/casa'
import { lerIngrediente, pratosDaLista, timerDoTexto } from '@/lib/receitas'
import { adaptarComIA, lerReceita, preencherPratos, sugerirSemana, type Adaptacao, type Leitura, type PratoPronto, type Proposta } from '@/lib/receitas-ia'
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
const TIPOS = ['cafe', 'almoco', 'lanche', 'jantar', 'ceia', 'extra']
type Supa = Awaited<ReturnType<typeof usuario>>['supabase']
/** Põe refeições só nos espaços livres (sobras e semana sugerida não se misturam com o que você já planejou). */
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
      ok(await supabase.from('estoque').insert({ nome: `${rec.nome} (lote)`, quantidade: c.sobras, unidade: 'porções', lugar: c.lugar, lote: true, validade: validadeSugerida(rec.nome, c.lugar, hoje, true) }))
      const dias = c.dias.map(data).filter(Boolean) as string[]
      if (dias.length && TIPOS.includes(c.tipo) && c.tipo !== 'extra')
        await inserirLivres(supabase, dias.map(d => ({ data: d, tipo: c.tipo, espaco: 'sobra', receita_id: c.receita_id, preparo_id: prep.id })))
    }
  })
}

// ---------- Semana ----------
export type DadosRefeicao = { id?: string; data: string; tipo: string; nome_extra: string | null; hora_extra: string | null; espaco: string; receita_id: string | null; texto: string | null; comeu: boolean }
export async function salvarRefeicao(r: DadosRefeicao) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!data(r.data) || !TIPOS.includes(r.tipo)) throw new Error('Dia ou refeição inválidos.')
    if (!['receita', 'sobra', 'delivery', 'fora'].includes(r.espaco)) throw new Error('Escolha o que vai ser.')
    if (r.tipo === 'extra' && !r.nome_extra?.trim()) throw new Error('Dê um nome à refeição extra (ex.: lanche).')
    const linha = { data: r.data, tipo: r.tipo, espaco: r.espaco, receita_id: r.espaco === 'receita' || r.espaco === 'sobra' ? r.receita_id || null : null, texto: r.texto?.trim().slice(0, 200) || null, comeu: r.comeu,
      nome_extra: r.tipo === 'extra' ? r.nome_extra!.trim().slice(0, 40) : null, hora_extra: r.tipo === 'extra' && /^\d{2}:\d{2}$/.test(r.hora_extra ?? '') ? r.hora_extra : null }
    if (r.id) ok(await supabase.from('refeicoes').update(linha).eq('id', r.id))
    else {
      const x = await supabase.from('refeicoes').insert(linha)
      if (x.error?.code === '23505') throw new Error('Para pôr mais de um prato, rode a migração 0060 no Supabase.')
      ok(x)
    }
  })
}
export async function comeuRefeicao(id: string, comeu: boolean) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('refeicoes').update({ comeu }).eq('id', id)) })
}
export async function apagarRefeicao(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('refeicoes').delete().eq('id', id)) })
}

/** Ingredientes das receitas planejadas (de hoje em diante) que não estão no estoque vão para a lista do mercado. */
export async function faltantesParaLista(nomes: string[]) {
  const limpos = [...new Map(nomes.map(n => [normalizar(n), n.trim()])).values()].filter(Boolean).slice(0, 60)
  if (!limpos.length) return { erro: 'Nada escolhido.' }
  // Um por linha: vírgula dentro do nome do ingrediente não quebra o item.
  return adicionarAoMercado(limpos.map(n => n.replace(/,/g, ' ')).join(', '), 'cardápio')
}

/** "Montar minha semana": o Gemini sugere, a tela mostra para revisar; só aplicarSemana salva. */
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
      .flatMap(d => ['almoco', 'jantar', 'cafe', 'ceia'].map(tipo => ({ data: d, tipo }))).filter(v => !ocupado.has(`${v.data}|${v.tipo}`))
    if (!vazios.length) return { erro: 'A semana já está cheia.' }
    const vencendo = (est ?? []).filter(e => diasEntre(hoje, e.validade!) <= 4).map(e => e.nome.replace(/\s*\(lote\)$/i, ''))
    return { propostas: await sugerirSemana(receitas, vencendo, vazios) }
  } catch (e) { return { erro: (e as Error).message } }
}
export async function aplicarSemana(p: Proposta[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linhas = p.filter(x => data(x.data) && TIPOS.includes(x.tipo) && x.tipo !== 'extra').map(x => ({ data: x.data, tipo: x.tipo, espaco: 'receita', receita_id: x.receita_id }))
    await inserirLivres(supabase, linhas)
  })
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
