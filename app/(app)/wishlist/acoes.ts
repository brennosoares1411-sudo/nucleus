'use server'
// Wishlist. "Comprei" não lança nada em Finanças.
import { hojeSP } from '@/lib/linguagem'
import { numeroPreco } from '@/lib/mundo'
import { anotarPreco, lerLoja, linkSeguro } from '@/lib/preco'
import { apagarCom, ok, tentar, texto, trocarFotoDe, usuario } from '@/lib/mundo-banco'

const nomeDaLoja = (link: string) => linkSeguro(link)?.hostname.replace(/^(www|loja|m|produto)\./, '').split('.')[0].replace(/^./, c => c.toUpperCase()) ?? 'Loja'

/** Lê nome, preço e foto do link, quando a loja deixa. */
export async function lerLink(link: string) {
  return tentar<{ nome: string | null; preco: number | null; imagem: string | null; loja: string }>(async () => {
    await usuario()
    if (!linkSeguro(link)) throw new Error('Cole um link que comece com https://')
    const p = await lerLoja(link).catch(() => ({ nome: null, preco: null, imagem: null }))
    return { ...p, loja: nomeDaLoja(link) }
  })
}

/** A foto do link é baixada aqui e vai para o aparelho comprimir. */
export async function baixarImagem(url: string) {
  return tentar<{ dataUrl: string }>(async () => {
    await usuario()
    const { abrirLink } = await import('@/lib/preco')
    const { r } = await abrirLink(url.replace(/^http:/, 'https:'))
    const tipo = r.headers.get('content-type')?.split(';')[0] ?? ''
    const bytes = r.ok && tipo.startsWith('image/') ? Buffer.from(await r.arrayBuffer()) : null
    if (!bytes || bytes.length > 4 * 1024 * 1024) throw new Error('Não consegui baixar a foto da loja.')
    return { dataUrl: `data:${tipo};base64,${bytes.toString('base64')}` }
  })
}

export type DadosItem = { id?: string; nome: string; categoria: string; prioridade: number; roupa: boolean }
export type DadosLoja = { id?: string; nome: string; link: string; preco: string; favorita: boolean }

export async function salvarItem(i: DadosItem, primeira?: DadosLoja) {
  return tentar<{ id: string }>(async () => {
    const { supabase, userId } = await usuario()
    const nome = texto(i.nome)
    if (!nome) throw new Error('Escreva o nome do item.')
    const linha = { nome, categoria: texto(i.categoria, 40), prioridade: [1, 2, 3].includes(i.prioridade) ? i.prioridade : 2, roupa: Boolean(i.roupa) }
    const r = ok<{ id: string }>(i.id ? await supabase.from('desejos').update(linha).eq('id', i.id).select('id').single() : await supabase.from('desejos').insert(linha).select('id').single())
    if (primeira && (primeira.link.trim() || numeroPreco(primeira.preco))) await gravarLoja(supabase, userId, r.id, primeira)
    return { id: r.id }
  })
}
async function gravarLoja(supabase: Awaited<ReturnType<typeof usuario>>['supabase'], userId: string, desejo_id: string, l: DadosLoja) {
  const link = texto(l.link, 2000)
  if (link && !linkSeguro(link)) throw new Error('O link precisa começar com https://')
  const linha = { desejo_id, nome: texto(l.nome, 60) ?? (link ? nomeDaLoja(link) : 'Loja'), link, preco: numeroPreco(l.preco), favorita: Boolean(l.favorita) }
  ok(l.id ? await supabase.from('lojas').update(linha).eq('id', l.id) : await supabase.from('lojas').insert(linha))
  await anotarPreco(supabase, userId, desejo_id, hojeSP().data)
}
export async function salvarLoja(desejoId: string, l: DadosLoja) {
  return tentar(async () => { const { supabase, userId } = await usuario(); await gravarLoja(supabase, userId, desejoId, l) })
}
export async function apagarLoja(id: string, desejoId: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    ok(await supabase.from('lojas').delete().eq('id', id))
    await anotarPreco(supabase, userId, desejoId, hojeSP().data)
  })
}
export const apagarItem = async (id: string) => tentar(() => apagarCom('desejos', id))
export const fotoItem = async (id: string, dataUrl: string | null) => tentar(() => trocarFotoDe('desejos', id, dataUrl))

export async function ainda(id: string, quero: boolean) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const hoje = hojeSP().data
    ok(await supabase.from('desejos').update(quero ? { confirmado_em: hoje } : { estado: 'desistido', resolvido_em: hoje }).eq('id', id))
  })
}
export async function comprei(id: string, pago: string, aoGuardaRoupa: boolean) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const item = ok<{ nome: string; foto: string | null }>(await supabase.from('desejos').select('nome, foto').eq('id', id).single())
    ok(await supabase.from('desejos').update({ estado: 'comprado', pago: numeroPreco(pago), resolvido_em: hojeSP().data }).eq('id', id))
    if (!aoGuardaRoupa || !item.foto) return
    // Vira peça "para revisar" no Guarda-roupa (cópia da foto no bucket de lá).
    const { data: arquivo } = await supabase.storage.from('mundo').download(item.foto)
    if (!arquivo) throw new Error('Arquivei, mas não consegui levar a foto ao Guarda-roupa.')
    const caminho = `${userId}/${crypto.randomUUID()}.${item.foto.split('.').pop()}`
    ok(await supabase.storage.from('guarda-roupa').upload(caminho, arquivo, { contentType: arquivo.type }))
    ok(await supabase.from('pecas').insert({ foto: caminho, nome: item.nome, compra: hojeSP().data }))
  })
}
export async function voltarParaLista(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    ok(await supabase.from('desejos').update({ estado: 'quero', pago: null, resolvido_em: null }).eq('id', id))
  })
}

// ---------- Print da loja (Gemini) ----------
export type LidoDoPrint = { nome: string | null; preco: number | null; loja: string | null; foto: [number, number, number, number] | null }
/** Só o print vai ao Gemini. Ele devolve nome, preço, loja e onde está a foto do produto (0–1000). */
export async function lerPrint(dataUrl: string) {
  return tentar<LidoDoPrint>(async () => {
    await usuario()
    const m = dataUrl.match(/^data:(image\/(?:png|jpeg|webp|heic|heif));base64,(.+)$/)
    if (!m) throw new Error('Mande uma imagem (print da tela).')
    if (m[2].length > 9_000_000) throw new Error('Print grande demais.')
    const { geminiJSON } = await import('@/lib/gemini')
    const r = await geminiJSON<{ nome?: string; preco?: number | string; loja?: string; foto?: number[] }>([
      { text: 'Este é um print de um produto numa loja online brasileira. Responda só JSON: {"nome": nome curto do produto, "preco": preço à vista atual em reais como número (o preço em destaque, não o riscado nem a parcela), "loja": nome da loja ou marketplace, "foto": [ymin, xmin, ymax, xmax] da foto principal do produto em escala 0-1000}. Use null no que não der para ler.' },
      { inline_data: { mime_type: m[1], data: m[2] } }], 30000)
    const f = Array.isArray(r.foto) && r.foto.length === 4 && r.foto.every(n => typeof n === 'number' && n >= 0 && n <= 1000) && r.foto[2] > r.foto[0] + 30 && r.foto[3] > r.foto[1] + 30 ? r.foto as LidoDoPrint['foto'] : null
    return { nome: texto(r.nome ?? '', 120) ?? null, preco: numeroPreco(r.preco ?? null), loja: texto(r.loja ?? '', 60) ?? null, foto: f }
  })
}

// ---------- Comparar preços pelo nome ----------
export async function comparar(nome: string) {
  return tentar<import('@/lib/comparar').Comparacao>(async () => {
    await usuario()
    const n = texto(nome, 120)
    if (!n) throw new Error('Item sem nome.')
    const { compararNome } = await import('@/lib/comparar')
    return compararNome(n)
  })
}
