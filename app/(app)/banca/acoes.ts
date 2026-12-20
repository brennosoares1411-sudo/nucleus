'use server'
// Banca (M39): assuntos, fontes (feed de um site ou busca no Google Notícias) e as manchetes. Os feeds são lidos aqui no servidor.
import { caminhosComuns, ehFeed, feedsDaPagina, googleNoticias, lerNoticias, nomeDoSite, type Lido } from '@/lib/banca'
import { ok, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar a migração 0028 no Supabase.'
const traduzir = (m: string) => /banca_|does not exist|schema cache/.test(m) ? FALTA : m
const DIAS = 14

async function baixar(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: 'follow', cache: 'no-store',
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Nucleus/1.0; leitor pessoal de feeds)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8' } })
  if (!r.ok) throw new Error(`o site respondeu ${r.status}`)
  const t = await r.text()
  return { texto: t.slice(0, 3_000_000), url: r.url || url }
}

/** Do endereço de um site (ou do próprio feed) até um feed que funciona. */
async function acharFeed(endereco: string): Promise<{ feed: string; site: string; lido: Lido }> {
  const url = /^https?:\/\//i.test(endereco) ? endereco : `https://${endereco}`
  try { new URL(url) } catch { throw new Error('Endereço inválido.') }
  const pagina = await baixar(url)
  if (ehFeed(pagina.texto)) { const lido = lerNoticias(pagina.texto, pagina.url); return { feed: pagina.url, site: new URL(pagina.url).origin, lido } }
  const candidatos = [...feedsDaPagina(pagina.texto, pagina.url), ...caminhosComuns(pagina.url)]
  for (const c of candidatos.slice(0, 9)) {
    try { const x = await baixar(c); if (ehFeed(x.texto)) { const lido = lerNoticias(x.texto, x.url); if (lido.noticias.length) return { feed: x.url, site: new URL(pagina.url).origin, lido } } } catch { /* tenta o próximo */ }
  }
  throw new Error('Não achei o feed desse site. Se ele tiver um link "RSS", cole esse endereço.')
}

type Sb = Awaited<ReturnType<typeof usuario>>['supabase']
async function gravar(supabase: Sb, fonte_id: string, lido: Lido) {
  const limite = Date.now() - DIAS * 864e5
  const linhas = lido.noticias.map(n => ({ fonte_id, guid: n.guid, titulo: n.titulo, link: n.link, resumo: n.resumo, imagem: n.imagem, publicado_em: n.publicado_em ?? new Date().toISOString() }))
    .filter(n => new Date(n.publicado_em).getTime() >= limite)
  if (linhas.length) ok(await supabase.from('banca_itens').upsert(linhas, { onConflict: 'fonte_id,guid', ignoreDuplicates: true }))
  ok(await supabase.from('banca_fontes').update({ atualizado_em: new Date().toISOString(), erro: null }).eq('id', fonte_id))
}

export async function salvarAssunto(a: { id?: string; nome: string; cor: string | null }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const nome = texto(a.nome, 40)
    if (!nome) throw new Error('Dê um nome ao assunto.')
    const linha = { nome, cor: a.cor && /^#[0-9a-f]{6}$/i.test(a.cor) ? a.cor : null }
    const r = a.id ? await supabase.from('banca_assuntos').update(linha).eq('id', a.id).select('id').single() : await supabase.from('banca_assuntos').insert(linha).select('id').single()
    if (r.error) throw new Error(traduzir(r.error.message))
    return { id: r.data.id as string }
  })
}
export const apagarAssunto = async (id: string) => tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('banca_assuntos').delete().eq('id', id)) })

/** Fonte nova: o endereço de um site, de um feed, ou (com busca) um termo para o Google Notícias. */
export async function adicionarFonte(f: { assunto_id: string; endereco: string; busca: boolean }) {
  return tentar<{ nome: string; n: number }>(async () => {
    const { supabase } = await usuario()
    if (!uuidOuNull(f.assunto_id)) throw new Error('Escolha o assunto.')
    const e = texto(f.endereco, 600)
    if (!e) throw new Error(f.busca ? 'Escreva o que buscar.' : 'Cole o endereço do site.')
    const achado = f.busca
      ? { feed: googleNoticias(e), site: null as string | null, nome: `Busca: ${e}` }
      : await acharFeed(e).then(x => ({ feed: x.feed, site: x.site, nome: x.lido.titulo || nomeDoSite(x.site), lido: x.lido }))
    const lido = 'lido' in achado ? achado.lido : lerNoticias((await baixar(achado.feed)).texto, achado.feed)
    const r = await supabase.from('banca_fontes').upsert({ assunto_id: f.assunto_id, nome: achado.nome.slice(0, 120), site: achado.site, feed: achado.feed.slice(0, 1000) }, { onConflict: 'assunto_id,feed' }).select('id').single()
    if (r.error) throw new Error(traduzir(r.error.message))
    await gravar(supabase, r.data.id, lido)
    return { nome: achado.nome, n: lido.noticias.length }
  })
}
export async function renomearFonte(id: string, nome: string, assunto_id: string) {
  return tentar(async () => { const { supabase } = await usuario(); const n = texto(nome, 120); if (!n) throw new Error('Dê um nome.'); ok(await supabase.from('banca_fontes').update({ nome: n, ...(uuidOuNull(assunto_id) ? { assunto_id } : {}) }).eq('id', id)) })
}
export const apagarFonte = async (id: string) => tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('banca_fontes').delete().eq('id', id)) })

/** Relê as fontes com mais de 20 minutos (ou todas, com `tudo`) e apaga o que passou de 14 dias e não foi guardado. */
export async function atualizarBanca(tudo = false) {
  return tentar<{ novas: number; erros: number }>(async () => {
    const { supabase } = await usuario()
    const fontes = ok<{ id: string; feed: string; atualizado_em: string | null }[]>(await supabase.from('banca_fontes').select('id, feed, atualizado_em'))
      .filter(f => tudo || !f.atualizado_em || Date.now() - new Date(f.atualizado_em).getTime() > 20 * 60e3)
    if (!fontes.length) return { novas: 0, erros: 0 }
    const conta = async () => (await supabase.from('banca_itens').select('id', { count: 'exact', head: true })).count ?? 0
    const antes = await conta()
    let erros = 0
    // De 6 em 6, para não abrir conexões demais de uma vez.
    for (let i = 0; i < fontes.length; i += 6) {
      await Promise.all(fontes.slice(i, i + 6).map(async f => {
        try { const x = await baixar(f.feed); if (!ehFeed(x.texto)) throw new Error('o endereço não é mais um feed'); await gravar(supabase, f.id, lerNoticias(x.texto, x.url)) }
        catch (e) { erros++; await supabase.from('banca_fontes').update({ erro: (e as Error).message.slice(0, 300), atualizado_em: new Date().toISOString() }).eq('id', f.id) }
      }))
    }
    await supabase.from('banca_itens').delete().eq('guardado', false).lt('publicado_em', new Date(Date.now() - DIAS * 864e5).toISOString())
    return { novas: Math.max(0, (await conta()) - antes), erros }
  })
}

/** Marca lidas sem recarregar a página (chamada ao abrir a notícia). */
export async function marcarLidas(ids: string[], lido = true) {
  try { const { supabase } = await usuario(); const v = ids.filter(uuidOuNull).slice(0, 500); if (v.length) await supabase.from('banca_itens').update({ lido }).in('id', v); return {} }
  catch (e) { return { erro: (e as Error).message } }
}
export async function guardar(id: string, sim: boolean) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('banca_itens').update({ guardado: sim }).eq('id', id)) })
}

// ---------- Sugestões de fontes: catálogo por assunto + Gemini, só as que têm feed que funciona ----------
const CATALOGO: [RegExp, string[]][] = [
  [/brasil|nacional|geral/, ['g1.globo.com', 'folha.uol.com.br', 'agenciabrasil.ebc.com.br', 'cnnbrasil.com.br', 'estadao.com.br']],
  [/mundo|internacional/, ['bbc.com/portuguese', 'dw.com/pt-br', 'rfi.fr/br', 'g1.globo.com/mundo']],
  [/econom|finan|mercado|negocio/, ['valor.globo.com', 'infomoney.com.br', 'exame.com', 'g1.globo.com/economia']],
  [/tecnolog|tech|games|jogos/, ['tecmundo.com.br', 'tecnoblog.net', 'olhardigital.com.br', 'canaltech.com.br']],
  [/ciencia|saude|espaco/, ['revistapesquisa.fapesp.br', 'super.abril.com.br', 'jornal.usp.br', 'g1.globo.com/ciencia']],
  [/cultura|cinema|filme|serie|musica|arte/, ['omelete.com.br', 'papelpop.com', 'tenhomaisdiscosqueamigos.com', 'g1.globo.com/pop-arte']],
  [/esporte|futebol|formula|f1/, ['ge.globo.com', 'lance.com.br', 'espn.com.br']],
  [/politic|governo|eleic/, ['poder360.com.br', 'congressoemfoco.com.br', 'agenciabrasil.ebc.com.br']],
]
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const host = (u: string) => { try { return new URL(/^https?:/.test(u) ? u : `https://${u}`).hostname.replace(/^www\./, '') } catch { return u } }

export async function sugerirFontes(assunto_id: string) {
  try {
    const { supabase } = await usuario()
    const a = ok<{ nome: string }[]>(await supabase.from('banca_assuntos').select('nome').eq('id', assunto_id))[0]
    if (!a) throw new Error('Assunto não encontrado.')
    const ja = new Set(ok<{ site: string | null; feed: string }[]>(await supabase.from('banca_fontes').select('site, feed').eq('assunto_id', assunto_id)).flatMap(f => [f.site, f.feed].filter(Boolean).map(x => host(x!))))
    const n = semAcento(a.nome)
    const doCatalogo = CATALOGO.filter(([re]) => re.test(n)).flatMap(([, s]) => s).map(site => ({ site, nome: '', porque: 'Catálogo' }))
    let daIa: { site: string; nome: string; porque: string }[] = []
    try {
      const { geminiJSON } = await import('@/lib/gemini')
      const r = await geminiJSON<{ fontes?: { site?: string; nome?: string; porque?: string }[] }>([{ text: `Sugira até 8 sites de notícias ou blogs confiáveis, de preferência brasileiros e em português, sobre o assunto "${a.nome}". Só sites que publicam com frequência e costumam ter feed RSS. Responda só JSON {"fontes":[{"site":"dominio.com.br/secao","nome":"Nome do site","porque":"uma frase curta"}]}.` }], 20000)
      daIa = (r.fontes ?? []).map(f => ({ site: texto(f.site, 200) ?? '', nome: texto(f.nome, 80) ?? '', porque: texto(f.porque, 140) ?? '' })).filter(f => f.site)
    } catch { /* sem IA: fica só o catálogo */ }
    const vistos = new Set<string>()
    const candidatos = [...doCatalogo, ...daIa].filter(c => { const k = c.site.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); if (vistos.has(k) || ja.has(host(c.site))) return false; vistos.add(k); return true }).slice(0, 12)
    const verificados = await Promise.all(candidatos.map(async c => {
      try { const x = await acharFeed(c.site); return { nome: c.nome || x.lido.titulo || nomeDoSite(x.site), site: x.site, feed: x.feed, porque: c.porque, n: x.lido.noticias.length } } catch { return null }
    }))
    return { sugestoes: verificados.filter((x): x is NonNullable<typeof x> => Boolean(x && x.n)) }
  } catch (e) { return { erro: (e as Error).message } }
}

// ---------- Leitor: o texto da notícia dentro do app (o link do original fica sempre à mão) ----------
const PRIVADO = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/i
export async function lerArtigo(link: string) {
  try {
    await usuario()
    const u = new URL(link)
    if (!/^https?:$/.test(u.protocol) || PRIVADO.test(u.hostname)) throw new Error('Endereço não permitido.')
    const r = await fetch(u.href, { signal: AbortSignal.timeout(10000), redirect: 'follow', cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Nucleus/1.0; leitor pessoal)', Accept: 'text/html' } })
    if (!r.ok) throw new Error(`o site respondeu ${r.status}`)
    const html = (await r.text()).slice(0, 2_000_000)
    const { desescapar } = await import('@/lib/banca')
    const corpo = html.match(/<article[\s\S]*?<\/article>/i)?.[0] ?? html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html
    const limpo = corpo.replace(/<(script|style|noscript|figure|aside|nav|footer|form)[\s\S]*?<\/\1>/gi, '')
    const paragrafos = [...limpo.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(m => desescapar(m[1])).filter(t => t.length > 40).slice(0, 80)
    const imagem = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? null
    return { paragrafos, imagem }
  } catch (e) { return { erro: (e as Error).message } }
}
