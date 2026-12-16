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
export async function salvarVisita(v: DadosVisita) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const foto = v.foto ? await subirFoto(supabase, userId, v.foto) : null
    ok(await supabase.from('visitas').insert({
      lugar_id: v.lugar_id, data: dataOuNull(v.data) ?? hojeSP().data, pessoas: v.pessoas.filter(uuidOuNull).slice(0, 30), comida: texto(v.comida, 300),
      nota: v.nota && v.nota >= 1 && v.nota <= 5 ? v.nota : null, texto: texto(v.texto, 2000), foto,
    }))
  })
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
