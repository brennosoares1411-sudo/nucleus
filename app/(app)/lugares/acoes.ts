'use server'
// Lugares e visitas.
import { hojeSP } from '@/lib/linguagem'
import { doLink, normal, type LugarImportado } from '@/lib/mundo'
import { abrirLink } from '@/lib/preco'
import { apagarCom, dataOuNull, ok, subirFoto, tentar, texto, trocarFotoDe, usuario, uuidOuNull } from '@/lib/mundo-banco'

export type DadosLugar = { id?: string; nome: string; tipo: string; endereco: string; bairro: string; lat: number | null; lng: number | null; preco: number | null; indicou_id: string; indicou: string; link: string; notas: string
  /** Casa de alguém. undefined = não mexe (funciona mesmo antes da migração 0023). */
  pessoa_id?: string | null }
const coord = (v: unknown, max: number) => typeof v === 'number' && Math.abs(v) <= max ? v : null

export async function salvarLugar(l: DadosLugar) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(l.nome)
    if (!nome) throw new Error('Escreva o nome do lugar.')
    const linha = {
      nome, tipo: texto(l.tipo, 40) ?? 'Restaurante', endereco: texto(l.endereco, 300), bairro: texto(l.bairro, 60), lat: coord(l.lat, 90), lng: coord(l.lng, 180),
      preco: l.preco != null && l.preco >= 0 && l.preco <= 4 ? l.preco : null, indicou_id: uuidOuNull(l.indicou_id), indicou: texto(l.indicou, 80),
      link: texto(l.link, 600)?.match(/^https?:\/\//) ? texto(l.link, 600) : null, notas: texto(l.notas, 2000),
      ...(l.pessoa_id !== undefined ? { pessoa_id: uuidOuNull(l.pessoa_id ?? '') } : {}),
    }
    const r = ok<{ id: string }>(l.id ? await supabase.from('lugares').update(linha).eq('id', l.id).select('id').single() : await supabase.from('lugares').insert(linha).select('id').single())
    return { id: r.id }
  })
}
export const apagarLugar = async (id: string) => tentar(() => apagarCom('lugares', id))

export type DadosVisita = { lugar_id: string; data: string; pessoas: string[]; comida: string; nota: number | null; texto: string; foto: string | null }
const linhaVisita = (v: Omit<DadosVisita, 'lugar_id' | 'foto'>) => ({
  data: dataOuNull(v.data) ?? hojeSP().data, pessoas: v.pessoas.filter(uuidOuNull).slice(0, 30), comida: texto(v.comida, 300),
  nota: v.nota && v.nota >= 1 && v.nota <= 5 ? v.nota : null, texto: texto(v.texto, 2000),
})
export async function salvarVisita(v: DadosVisita) {
  return tentar<{ id: string }>(async () => {
    const { supabase, userId } = await usuario()
    const foto = v.foto ? await subirFoto(supabase, userId, v.foto) : null
    return { id: ok<{ id: string }>(await supabase.from('visitas').insert({ lugar_id: v.lugar_id, ...linhaVisita(v), foto }).select('id').single()).id }
  })
}
/** Completa ou corrige uma visita já guardada (o "Fui" guarda só o dia). A foto muda por `fotoVisita`. */
export async function mudarVisita(id: string, v: Omit<DadosVisita, 'lugar_id' | 'foto'>) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('visitas').update(linhaVisita(v)).eq('id', id)) })
}
export const apagarVisita = async (id: string) => tentar(() => apagarCom('visitas', id))
export const fotoVisita = async (id: string, dataUrl: string | null) => tentar(() => trocarFotoDe('visitas', id, dataUrl))

/** Link curto do Google Maps: segue o redirecionamento no servidor para achar nome e posição. */
export async function abrirLinkMapa(link: string) {
  return tentar<{ nome?: string; lat?: number; lng?: number; link: string }>(async () => {
    await usuario()
    const direto = doLink(link)
    if (direto.lat != null) return { ...direto, link }
    if (!/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.)/.test(link)) return { ...direto, link }
    const { url } = await abrirLink(link)
    return { ...direto, ...doLink(url.href), link }
  })
}

/** Só os marcados. Nome repetido não entra de novo. */
export async function importarLugares(lista: LugarImportado[]) {
  return tentar<{ novos: number }>(async () => {
    const { supabase } = await usuario()
    const ja = new Set(ok<{ nome: string }[]>(await supabase.from('lugares').select('nome')).map(l => normal(l.nome)))
    const novos = lista.slice(0, 2000).filter(l => { const n = normal(l.nome ?? ''); if (!n || ja.has(n)) return false; ja.add(n); return true })
      .map(l => ({ nome: l.nome.slice(0, 120), endereco: texto(l.endereco, 300), lat: coord(l.lat, 90), lng: coord(l.lng, 180), link: texto(l.link, 600), notas: texto(l.notas, 2000) }))
    if (novos.length) ok(await supabase.from('lugares').insert(novos))
    return { novos: novos.length }
  })
}

/** Posição achada pela busca de endereço (feita no aparelho, a pedido). */
export async function posicionar(lista: { id: string; lat: number; lng: number; bairro: string | null; endereco: string | null }[]) {
  return tentar(async () => {
    const { supabase } = await usuario()
    for (const l of lista.slice(0, 50)) {
      if (coord(l.lat, 90) == null || coord(l.lng, 180) == null) continue
      ok(await supabase.from('lugares').update({ lat: l.lat, lng: l.lng, ...(l.bairro ? { bairro: l.bairro.slice(0, 60) } : {}), ...(l.endereco ? { endereco: l.endereco.slice(0, 300) } : {}) }).eq('id', l.id))
    }
  })
}

// ---------- Categorias livres ----------
const COR = /^#[0-9a-fA-F]{6}$/
export async function salvarCategoria(c: { id?: string; nome: string; icone: string; cor: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const nome = texto(c.nome, 40)
    if (!nome) throw new Error('Dê um nome à categoria.')
    const linha = { nome, icone: (texto(c.icone, 30) ?? 'map-pin').replace(/[^a-z-]/g, ''), cor: COR.test(c.cor) ? c.cor : '#2dd2bf' }
    if (c.id) ok(await supabase.from('lugar_categorias').update(linha).eq('id', c.id))
    else ok(await supabase.from('lugar_categorias').upsert(linha, { onConflict: 'user_id,nome' }))
  })
}
export const apagarCategoria = async (id: string) => tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('lugar_categorias').delete().eq('id', id)) })

// ---------- Guia (camada "Comer", migração 0025) ----------
const semMigracao = (e: unknown) => /column|relation|does not exist|schema cache/i.test(String((e as Error)?.message ?? e))
  ? new Error('Falta rodar a migração 0025 (guia gastronômico) no Supabase.') : e

export type DadosGuia = { talheres: number | null; ocasioes: string[]; cozinha: string; horario: string; preco_pessoa: number | null; indicacao_link: string }
export async function salvarGuia(id: string, g: DadosGuia) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const link = texto(g.indicacao_link, 600)
    const r = await supabase.from('lugares').update({
      talheres: g.talheres && g.talheres >= 1 && g.talheres <= 3 ? Math.round(g.talheres) : null,
      ocasioes: [...new Set(g.ocasioes.map(o => o.trim().slice(0, 30)).filter(Boolean))].slice(0, 8),
      cozinha: texto(g.cozinha, 40), horario: texto(g.horario, 300),
      preco_pessoa: g.preco_pessoa != null && g.preco_pessoa >= 0 && g.preco_pessoa < 100000 ? g.preco_pessoa : null,
      indicacao_link: link?.match(/^https?:\/\//) ? link : null,
    }).eq('id', id)
    if (r.error) throw semMigracao(r.error)
  })
}

export type DadosPrato = { id?: string; lugar_id: string; nome: string; categoria: string; nota: number | null; veredito: 'sempre' | 'bom' | 'nunca'; preco: number | null; notas: string }
export async function salvarPrato(p: DadosPrato) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const nome = texto(p.nome, 120)
    if (!nome) throw new Error('Escreva o nome do prato.')
    const linha = { lugar_id: p.lugar_id, nome, categoria: texto(p.categoria, 40), nota: p.nota && p.nota >= 1 && p.nota <= 5 ? p.nota : null,
      veredito: ['sempre', 'bom', 'nunca'].includes(p.veredito) ? p.veredito : 'bom', preco: p.preco != null && p.preco >= 0 && p.preco < 100000 ? p.preco : null, notas: texto(p.notas, 1000) }
    const r = p.id ? await supabase.from('pratos').update(linha).eq('id', p.id) : await supabase.from('pratos').insert(linha)
    if (r.error) throw semMigracao(r.error)
  })
}
export const apagarPrato = async (id: string) => tentar(async () => { const { supabase } = await usuario(); const r = await supabase.from('pratos').delete().eq('id', id); if (r.error) throw semMigracao(r.error) })
