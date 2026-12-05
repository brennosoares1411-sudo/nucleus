'use server'
// Ações da Casa: planta, rotinas, pendências, mercado e estoque. Tudo pelo cliente do usuário (RLS).
import { revalidatePath } from 'next/cache'
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { corredorSugerido, interpretarItens, normalizar, type Lugar, type PrefCasa } from '@/lib/casa'

type Resultado = { erro?: string }

async function usuario() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) throw new Error('Sessão expirada; entre de novo.')
  return { supabase, userId: data.claims.sub }
}
async function tentar(f: () => Promise<unknown>): Promise<Resultado> {
  try { await f(); return {} } catch (e) { return { erro: (e as Error).message } } finally { revalidatePath('/', 'layout') }
}
const ok = <T>(r: { error: { message: string } | null; data?: unknown }) => { if (r.error) throw new Error(r.error.message); return r.data as T }
const dataOuNull = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null
const texto = (s: unknown, max = 200) => typeof s === 'string' && s.trim() ? s.trim().slice(0, max) : null

export async function lerPrefCasa(): Promise<PrefCasa> {
  const { supabase } = await usuario()
  const { data } = await supabase.from('preferencias').select('casa').maybeSingle()
  return (data?.casa ?? {}) as PrefCasa
}
async function salvarPrefCasa(mudar: Partial<PrefCasa>) {
  const { supabase } = await usuario()
  const atual = await lerPrefCasa()
  ok(await supabase.from('preferencias').upsert({ casa: { ...atual, ...mudar }, atualizado_em: new Date().toISOString() }))
}

// ---------- Planta ----------
export type DadosComodo = { id?: string; nome: string; x: number; y: number; w: number; h: number; icone: string }
/** Salva a planta inteira de uma vez (o editor manda todos os cômodos); apaga os que saíram. */
export async function salvarPlanta(comodos: DadosComodo[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const atuais = ok<{ id: string }[]>(await supabase.from('comodos').select('id'))
    const ficam = new Set(comodos.filter(c => c.id).map(c => c.id))
    const sair = atuais.filter(c => !ficam.has(c.id)).map(c => c.id)
    if (sair.length) ok(await supabase.from('comodos').delete().in('id', sair))
    const linha = (c: DadosComodo) => ({ nome: c.nome.trim() || 'Cômodo', x: Math.max(0, Math.round(c.x)), y: Math.max(0, Math.round(c.y)), w: Math.max(1, Math.round(c.w)), h: Math.max(1, Math.round(c.h)), icone: c.icone })
    for (const c of comodos.filter(c => c.id)) ok(await supabase.from('comodos').update(linha(c)).eq('id', c.id!))
    const novos = comodos.filter(c => !c.id).map(linha)
    if (novos.length) ok(await supabase.from('comodos').insert(novos))
  })
}

// ---------- Rotinas ----------
export async function salvarRotina(r: { id?: string; nome: string; cada: number; comodo_id: string | null; ultima?: string | null }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!r.nome.trim()) throw new Error('Dê um nome à rotina.')
    if (!(r.cada >= 1 && r.cada <= 730)) throw new Error('De quanto em quanto tempo? Entre 1 e 730 dias.')
    const linha = { nome: r.nome.trim(), cada: Math.round(r.cada), comodo_id: r.comodo_id || null, ...(r.ultima !== undefined ? { ultima: dataOuNull(r.ultima) } : {}) }
    ok(r.id ? await supabase.from('rotinas').update(linha).eq('id', r.id) : await supabase.from('rotinas').insert(linha))
  })
}
export async function apagarRotina(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('rotinas').delete().eq('id', id)) })
}
/** Marca como feita (hoje ou outro dia): o prazo recomeça dessa data. */
export async function rotinaFeita(id: string, dia?: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const quando = dataOuNull(dia) ?? hojeSP().data
    const rot = ok<{ ultima: string | null }>(await supabase.from('rotinas').select('ultima').eq('id', id).single())
    ok(await supabase.from('rotina_feitas').insert({ rotina_id: id, feita_em: quando }))
    if (!rot.ultima || quando > rot.ultima) ok(await supabase.from('rotinas').update({ ultima: quando }).eq('id', id))
  })
}

// ---------- Pendências ----------
export type DadosPendencia = { id?: string; nome: string; comodo_id: string | null; status: 'afazer' | 'aguardando' | 'feito'; prazo: string | null; quem: string | null; obs: string | null }
export async function salvarPendencia(p: DadosPendencia) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!p.nome.trim()) throw new Error('O que precisa ser feito?')
    const linha = { nome: p.nome.trim().slice(0, 200), comodo_id: p.comodo_id || null, status: p.status, prazo: dataOuNull(p.prazo), quem: texto(p.quem), obs: texto(p.obs, 1000),
      feito_em: p.status === 'feito' ? hojeSP().data : null }
    ok(p.id ? await supabase.from('pendencias').update(linha).eq('id', p.id) : await supabase.from('pendencias').insert(linha))
  })
}
export async function statusPendencia(id: string, status: DadosPendencia['status']) {
  return tentar(async () => {
    const { supabase } = await usuario()
    ok(await supabase.from('pendencias').update({ status, feito_em: status === 'feito' ? hojeSP().data : null }).eq('id', id))
  })
}
export async function apagarPendencia(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('pendencias').delete().eq('id', id)) })
}

// ---------- Mercado ----------
/** "2 leite, banana" → itens na lista, cada um no corredor sugerido (memória do usuário primeiro). */
export async function adicionarAoMercado(textoLivre: string, origem?: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const itens = interpretarItens(textoLivre.slice(0, 2000))
    if (!itens.length) throw new Error('Escreva o que comprar.')
    const memoria = (await lerPrefCasa()).memoria ?? {}
    ok(await supabase.from('mercado').insert(itens.map(i => ({ nome: i.nome.slice(0, 120), quantidade: i.quantidade, corredor: corredorSugerido(i.nome, memoria), origem: origem ?? null }))))
  })
}
/** Editar item; trocar o corredor ensina a memória para as próximas vezes. */
export async function editarItemMercado(id: string, m: { nome: string; quantidade: string | null; corredor: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!m.nome.trim()) throw new Error('Nome do item.')
    ok(await supabase.from('mercado').update({ nome: m.nome.trim(), quantidade: texto(m.quantidade, 40), corredor: m.corredor, atualizado_em: new Date().toISOString() }).eq('id', id))
    const memoria = (await lerPrefCasa()).memoria ?? {}
    if (corredorSugerido(m.nome, memoria) !== m.corredor) await salvarPrefCasa({ memoria: { ...memoria, [normalizar(m.nome)]: m.corredor } })
  })
}
export async function apagarItemMercado(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('mercado').delete().eq('id', id)) })
}
export async function salvarCorredores(corredores: string[]) {
  return tentar(async () => {
    const lista = [...new Set(corredores.map(c => c.trim()).filter(Boolean))]
    if (!lista.length) throw new Error('Deixe pelo menos um corredor.')
    await salvarPrefCasa({ corredores: lista })
  })
}

export type Guardar = { id: string; nome: string; quantidade: number; unidade: string; lugar: Lugar | 'fora'; validade: string | null }
/** Compras marcadas entram no estoque (somando ao item que já existe com o mesmo nome) e saem da lista. "fora" = não vai ao estoque. */
export async function guardarCompras(itens: Guardar[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const estoque = ok<{ id: string; nome: string; quantidade: number; unidade: string }[]>(await supabase.from('estoque').select('id, nome, quantidade, unidade'))
    const lista = ok<{ id: string; estoque_id: string | null }[]>(await supabase.from('mercado').select('id, estoque_id').in('id', itens.map(i => i.id)))
    for (const i of itens) {
      if (i.lugar !== 'fora') {
        const ligado = lista.find(l => l.id === i.id)?.estoque_id
        const existe = estoque.find(e => e.id === ligado) ?? estoque.find(e => normalizar(e.nome) === normalizar(i.nome))
        const q = Number(i.quantidade) > 0 ? Number(i.quantidade) : 1
        const agora = new Date().toISOString()
        ok(existe
          ? await supabase.from('estoque').update({ quantidade: (existe.unidade === i.unidade ? Number(existe.quantidade) : 0) + q, unidade: i.unidade, lugar: i.lugar, validade: dataOuNull(i.validade), estado: 'ok', atualizado_em: agora }).eq('id', existe.id)
          : await supabase.from('estoque').insert({ nome: i.nome.trim(), quantidade: q, unidade: i.unidade || 'un', lugar: i.lugar, validade: dataOuNull(i.validade) }))
      }
      ok(await supabase.from('mercado').delete().eq('id', i.id))
    }
  })
}

// ---------- Estoque ----------
export type DadosEstoque = { id?: string; nome: string; quantidade: number; unidade: string; lugar: Lugar; validade: string | null }
export async function salvarEstoque(e: DadosEstoque) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!e.nome.trim()) throw new Error('Nome do item.')
    const linha = { nome: e.nome.trim().slice(0, 120), quantidade: Math.max(0, Number(e.quantidade) || 0), unidade: e.unidade.trim() || 'un', lugar: e.lugar, validade: dataOuNull(e.validade), atualizado_em: new Date().toISOString(),
      ...(Number(e.quantidade) > 0 ? { estado: 'ok' } : {}) }
    ok(e.id ? await supabase.from('estoque').update(linha).eq('id', e.id) : await supabase.from('estoque').insert(linha))
  })
}
export async function apagarEstoque(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('estoque').delete().eq('id', id)) })
}
/** Acabando ou acabou manda o item para a lista do mercado (uma vez só). */
export async function estadoEstoque(id: string, estado: 'ok' | 'acabando' | 'acabou') {
  return tentar(async () => {
    const { supabase } = await usuario()
    const item = ok<{ nome: string }>(await supabase.from('estoque').select('nome').eq('id', id).single())
    ok(await supabase.from('estoque').update({ estado, ...(estado === 'acabou' ? { quantidade: 0 } : {}), atualizado_em: new Date().toISOString() }).eq('id', id))
    if (estado === 'ok') return
    const { count } = await supabase.from('mercado').select('id', { count: 'exact', head: true }).eq('estoque_id', id)
    if (count) return
    const memoria = (await lerPrefCasa()).memoria ?? {}
    ok(await supabase.from('mercado').insert({ nome: item.nome.replace(/\s*\(lote\)$/i, ''), corredor: corredorSugerido(item.nome, memoria), estoque_id: id, origem: `${estado} no estoque` }))
  })
}
