// Lê a página de uma loja no servidor (melhor esforço) e confere os preços da Wishlist.
import type { SupabaseClient } from '@supabase/supabase-js'
import { lerPagina, lerVtex, menorPreco, type Pagina } from '@/lib/mundo'

/** Só endereços públicos por https: o link vem do usuário e é aberto pelo servidor. */
export function linkSeguro(link: string) {
  let u: URL
  try { u = new URL(link) } catch { return null }
  const h = u.hostname
  if (u.protocol !== 'https:' || u.port || !h.includes('.') || /^[\d.]+$|^\[|localhost|\.(local|internal|lan|home)$/i.test(h)) return null
  return u
}

export async function abrirLink(link: string) {
  let u = linkSeguro(link)
  for (let salto = 0; u && salto < 5; salto++) {
    const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(8000), cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Nucleus/1.0)', 'Accept-Language': 'pt-BR' } })
    const para = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null
    if (!para) return { r, url: u }
    u = linkSeguro(new URL(para, u).href)
  }
  throw new Error('Link não aceito.')
}

export async function lerLoja(link: string): Promise<Pagina> {
  const { r, url } = await abrirLink(link)
  const pagina = r.ok ? lerPagina((await r.text()).slice(0, 3_000_000)) : { nome: null, preco: null, imagem: null }
  // Página de verificação (Mercado Livre) não é o produto.
  if (/account-verification|captcha|challenge/i.test(url.href)) return { nome: null, preco: null, imagem: null }
  if (pagina.preco == null && url.pathname.endsWith('/p')) {
    const api = await abrirLink(`${url.origin}/api/catalog_system/pub/products/search${url.pathname}`).catch(() => null)
    if (api?.r.ok) { const v = lerVtex(await api.r.json().catch(() => [])); if (v.preco != null) return v }
  }
  return pagina
}

/** Anota o menor preço de hoje do item (1 linha por dia). */
export async function anotarPreco(sb: SupabaseClient, userId: string, desejoId: string, hoje: string) {
  const { data } = await sb.from('lojas').select('preco').eq('user_id', userId).eq('desejo_id', desejoId)
  const valor = menorPreco(data ?? [])
  if (valor == null) return null
  const { error } = await sb.from('precos').upsert({ user_id: userId, desejo_id: desejoId, data: hoje, valor }, { onConflict: 'desejo_id,data' })
  if (error) throw new Error(error.message)
  return valor
}

/** Conferência diária (servidor). Devolve os itens que ficaram mais baratos hoje. */
export async function conferirPrecos(admin: SupabaseClient, userId: string, hoje: string, prazo = Date.now() + 40_000) {
  const { data: itens } = await admin.from('desejos').select('id, nome, lojas(id, link, preco, conferido_em), precos(data, valor)').eq('user_id', userId).eq('estado', 'quero')
  const baratos: { nome: string; de: number; para: number }[] = []
  // Os conferidos há mais tempo primeiro: se o tempo acabar, os outros ficam para amanhã.
  const idade = (i: { lojas: { conferido_em: string | null }[] }) => i.lojas.reduce((m, l) => (l.conferido_em ?? '') < m ? l.conferido_em ?? '' : m, '9')
  for (const i of (itens ?? []).sort((a, b) => idade(a).localeCompare(idade(b)))) {
    if (Date.now() > prazo) break
    await Promise.all(i.lojas.filter(l => l.link).map(async l => {
      const p = await lerLoja(l.link!).catch(() => null)
      await admin.from('lojas').update({ automatico: p?.preco != null, conferido_em: new Date().toISOString(), ...(p?.preco != null ? { preco: p.preco } : {}) }).eq('id', l.id)
    }))
    const para = await anotarPreco(admin, userId, i.id, hoje)
    const antes = [...i.precos].filter(p => p.data < hoje).sort((a, b) => b.data.localeCompare(a.data))[0]
    if (para != null && antes && para < Number(antes.valor)) baratos.push({ nome: i.nome, de: Number(antes.valor), para })
  }
  return baratos
}
