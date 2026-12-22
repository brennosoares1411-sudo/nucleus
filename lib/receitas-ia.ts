// Importar receita (site, YouTube, Instagram, foto, texto) e "montar minha semana". Só no servidor.
// Sempre devolve um rascunho para o usuário revisar; nada é salvo aqui.
import { geminiJSON, type Parte } from '@/lib/gemini'
import { codigoDoPost, videoDoEmbed } from '@/lib/instagram'
import { lerIngrediente, timerDoTexto, type Ing, type Passo } from '@/lib/receitas'

export type Origem = 'site' | 'youtube' | 'instagram' | 'foto' | 'texto' | 'manual'
export type Rascunho = {
  nome: string; tempo: number | null; porcoes: number | null; dificuldade: 'Fácil' | 'Média' | 'Difícil' | null
  ingredientes: Ing[]; passos: Passo[]; duvidas: string[]; fonte_url: string | null; origem: Origem; foto: string | null
}
export type Leitura = { rascunho: Rascunho } | { planoB: true; fonte_url: string; capa: string | null; leuLegenda: boolean } | { erro: string }

const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; Nucleus/1.0)', 'Accept-Language': 'pt-BR,pt;q=0.9' }
const entidades = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;/g, "'").replace(/&nbsp;/g, ' ')

const PEDIDO = `Extraia a receita deste conteúdo, em português do Brasil. Responda só JSON:
{"receita": true ou false, "nome": "...", "tempo": minutos ou null, "porcoes": número ou null, "dificuldade": "Fácil" | "Média" | "Difícil" | null,
 "ingredientes": ["uma linha por ingrediente, com quantidade e unidade, ex.: 2 xícaras de farinha de trigo"],
 "passos": ["um passo por item, curto, na ordem"], "duvidas": ["o que não ficou claro e o usuário deve conferir"]}
Não invente quantidades nem passos: se faltar, deixe sem e cite em "duvidas". Se não for uma receita, responda {"receita": false}.`

type Resposta = { receita?: boolean; nome?: string; tempo?: number | null; porcoes?: number | null; dificuldade?: string | null; ingredientes?: string[]; passos?: string[]; duvidas?: string[] }

function montar(r: Resposta, fonte_url: string | null, origem: Origem, foto: string | null = null): Leitura {
  if (r.receita === false || !r.nome) return { erro: 'Não encontrei uma receita aí.' }
  const dif = ['Fácil', 'Média', 'Difícil'].includes(r.dificuldade ?? '') ? r.dificuldade as Rascunho['dificuldade'] : null
  return { rascunho: {
    nome: r.nome.trim().slice(0, 120), tempo: Number(r.tempo) > 0 ? Math.round(Number(r.tempo)) : null, porcoes: Number(r.porcoes) > 0 ? Math.round(Number(r.porcoes)) : null, dificuldade: dif,
    ingredientes: (r.ingredientes ?? []).filter(Boolean).slice(0, 60).map(l => lerIngrediente(String(l))),
    passos: (r.passos ?? []).filter(Boolean).slice(0, 40).map(t => ({ t: String(t).trim(), timer: timerDoTexto(String(t)) })),
    duvidas: (r.duvidas ?? []).filter(Boolean).slice(0, 10).map(String), fonte_url, origem, foto,
  } }
}

const youtubeId = (u: URL) => /(^|\.)youtu\.be$/.test(u.hostname) ? u.pathname.slice(1) : u.searchParams.get('v') ?? u.pathname.match(/\/(?:shorts|live|embed)\/([\w-]{6,})/)?.[1] ?? null

/** Lê uma receita de um link, de um texto ou de uma imagem (base64). */
export async function lerReceita(f: { url?: string; texto?: string; imagens?: { mime: string; base64: string }[] }): Promise<Leitura> {
  try {
    // Foto/prints e texto colado: o link (se veio, ex.: plano B do Instagram) fica só como fonte.
    const fonte = f.url && /^https?:\/\//i.test(f.url) ? f.url.trim() : null, insta = fonte != null && /instagram\.com/i.test(fonte)
    const partes: Parte[] = (f.imagens ?? []).slice(0, 6).map(i => ({ inline_data: { mime_type: i.mime, data: i.base64 } }))
    if (f.texto?.trim()) partes.push({ text: `Conteúdo:\n${f.texto.slice(0, 30000)}` })
    if (partes.length) return montar(await geminiJSON<Resposta>([{ text: PEDIDO }, ...partes], 50000), fonte, insta ? 'instagram' : f.imagens?.length ? 'foto' : 'texto')
    if (!f.url || !/^https?:\/\//i.test(f.url)) return { erro: 'Cole um link, uma foto ou o texto da receita.' }
    const u = new URL(f.url.trim())

    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) {
      const id = youtubeId(u)
      if (!id) return { erro: 'Não reconheci o vídeo do YouTube.' }
      const video = `https://www.youtube.com/watch?v=${id}`
      return montar(await geminiJSON<Resposta>([{ file_data: { file_uri: video } }, { text: PEDIDO }], 58000), video, 'youtube')
    }

    if (/(^|\.)instagram\.com$/.test(u.hostname)) {
      const limpo = `https://www.instagram.com${u.pathname}`
      const inicio = Date.now(), resta = () => 55000 - (Date.now() - inicio) // a função da Vercel vai até 60 s
      const [{ legenda, capa: link }, video] = await Promise.all([lerInstagram(limpo), videoInstagram(u.pathname)])
      // A capa do post vira a foto da receita. O link do Instagram expira: a imagem é baixada e guardada.
      const capa = link ? await baixarImagem(link) : null
      // Primeiro a legenda, que é rápida. Muito reel só ensina no vídeo: sem ingredientes ou sem passos nela, o Gemini assiste.
      let r: Resposta | null = null
      if (legenda && legenda.length > 120) r = await geminiJSON<Resposta>([{ text: `${PEDIDO}\n\nLegenda do post:\n${legenda}` }], 20000).catch(e => { if (!video) throw e; return null })
      if (!completa(r) && video) {
        const v = await geminiJSON<Resposta>([{ inline_data: { mime_type: 'video/mp4', data: video } }, { text: `${PEDIDO}\nA receita pode estar na fala, no texto que aparece na tela ou só no que é feito no vídeo.\n\nLegenda do post:\n${legenda ?? '(sem legenda)'}` }], Math.max(5000, resta()))
          .catch(e => { if (/limite/.test((e as Error).message)) throw e; return null })
        if (v && v.receita !== false && (v.ingredientes?.length || v.passos?.length)) r = v
      }
      if (!r || r.receita === false || !(r.ingredientes?.length || r.passos?.length)) return { planoB: true, fonte_url: limpo, capa, leuLegenda: legenda != null }
      return montar(r, limpo, 'instagram', capa)
    }

    const html = await (await fetch(u, { headers: UA, signal: AbortSignal.timeout(10000) })).text()
    const estruturada = receitaDaPagina(html, u.href)
    if (estruturada) return { rascunho: estruturada }
    const texto = entidades(html.replace(/<(script|style|nav|footer|header)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').slice(0, 30000)
    return montar(await geminiJSON<Resposta>([{ text: `${PEDIDO}\n\nPágina:\n${texto}` }], 30000), u.href, 'site', imagemDaPagina(html))
  } catch (e) {
    const m = (e as Error).message
    return { erro: /timeout|aborted/i.test(m) ? 'Demorou demais para ler. Tente de novo, ou cole o texto.' : m }
  }
}

/** Legenda e capa de post público: oEmbed da Meta (sem chave desde 2026) e, se faltar algo, as metatags da página. Pode não vir: aí é o plano B. */
async function lerInstagram(url: string): Promise<{ legenda: string | null; capa: string | null }> {
  let legenda: string | null = null, capa: string | null = null
  try {
    const r = await fetch(`https://graph.facebook.com/instagram_oembed?url=${encodeURIComponent(url)}`, { headers: UA, signal: AbortSignal.timeout(6000) })
    if (r.ok) { const j = await r.json() as { title?: string; thumbnail_url?: string }; if (j.title && j.title.length > 40) legenda = j.title; capa = j.thumbnail_url ?? null }
  } catch {}
  if (legenda && capa) return { legenda, capa }
  try {
    const html = await (await fetch(url, { headers: UA, signal: AbortSignal.timeout(6000) })).text()
    const meta = (nome: string) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${nome}["'][^>]+content=["']([^"']+)`, 'i'))?.[1]
    const d = meta('og:description') ?? meta('description')
    const l = d ? entidades(d).replace(/^[^:]*?:\s*["“]?/, '').replace(/["”]\.?\s*$/, '') : ''
    legenda ??= l.length > 60 ? l : null
    const img = meta('og:image')
    capa ??= img ? entidades(img) : null
  } catch {}
  return { legenda, capa }
}

const completa = (r: Resposta | null) => Boolean(r && r.receita !== false && r.ingredientes?.length && r.passos?.length)

/** O vídeo de um reel público, em base64, até 40 MB (o Gemini aceita pedidos de até 100 MB). Não é guardado. Pode não vir: aí vale só a legenda. */
async function videoInstagram(caminho: string): Promise<string | null> {
  const codigo = codigoDoPost(caminho)
  if (!codigo) return null
  try {
    const url = videoDoEmbed(await (await fetch(`https://www.instagram.com/p/${codigo}/embed/captioned/`, { headers: UA, signal: AbortSignal.timeout(8000) })).text())
    if (!url) return null
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(12000) })
    if (!r.ok || Number(r.headers.get('content-length')) > 40_000_000) return null
    const b = Buffer.from(await r.arrayBuffer())
    return b.length && b.length <= 40_000_000 ? b.toString('base64') : null
  } catch { return null }
}

/** Baixa uma imagem (até 3 MB) e devolve como data URL, para guardar junto da receita. */
export async function baixarImagem(url: string): Promise<string | null> {
  try {
    if (!/^https:\/\//i.test(url)) return null
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) })
    const tipo = r.headers.get('content-type')?.split(';')[0] ?? ''
    if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(tipo)) return null
    const b = Buffer.from(await r.arrayBuffer())
    return b.length && b.length <= 3_000_000 ? `data:${tipo};base64,${b.toString('base64')}` : null
  } catch { return null }
}

// ---------- Adaptar ----------
export type Adaptacao = { ingredientes: Ing[]; passos: Passo[]; mudancas: string[] }
/** Troca ingredientes (ou atende um pedido como "sem lactose") mantendo o resto da receita. Só recebe a receita. */
export async function adaptarComIA(r: { nome: string; porcoes: number; ingredientes: string[]; passos: string[] }, trocar: string[], pedido: string): Promise<Adaptacao> {
  const texto = `Adapte esta receita, em português do Brasil.
${trocar.length ? `Troque estes ingredientes (a pessoa não tem ou não quer): ${trocar.join(', ')}.` : ''}
${pedido.trim() ? `Pedido: ${pedido.trim().slice(0, 300)}` : ''}
Mude só o necessário: mantenha as porções (${r.porcoes}), o estilo e os outros ingredientes. Ajuste quantidades e passos que dependem da troca.
Use substitutos comuns no Brasil. Responda só JSON:
{"ingredientes": ["uma linha por ingrediente, com quantidade e unidade"], "passos": ["um passo por item"], "mudancas": ["o que mudou e por quê, curto"]}

Receita: ${r.nome}
Ingredientes:
${r.ingredientes.map(i => `- ${i}`).join('\n')}
Modo de preparo:
${r.passos.map((t, k) => `${k + 1}. ${t}`).join('\n')}`
  const x = await geminiJSON<{ ingredientes?: string[]; passos?: string[]; mudancas?: string[] }>([{ text: texto }], 40000, .3)
  const ingredientes = (x.ingredientes ?? []).filter(Boolean).slice(0, 60).map(l => lerIngrediente(String(l)))
  if (!ingredientes.length) throw new Error('O Gemini não devolveu a receita adaptada. Tente de novo.')
  return { ingredientes, passos: (x.passos ?? []).filter(Boolean).slice(0, 40).map(t => ({ t: String(t).trim(), timer: timerDoTexto(String(t)) })), mudancas: (x.mudancas ?? []).filter(Boolean).slice(0, 10).map(String) }
}

// ---------- Site com dados estruturados (schema.org/Recipe): lido sem IA ----------
type LD = Record<string, unknown>
function acharReceita(x: unknown): LD | null {
  if (Array.isArray(x)) { for (const y of x) { const r = acharReceita(y); if (r) return r } return null }
  if (!x || typeof x !== 'object') return null
  const o = x as LD, tipo = o['@type']
  if (tipo === 'Recipe' || (Array.isArray(tipo) && tipo.includes('Recipe'))) return o
  return acharReceita(o['@graph'])
}
const minutosISO = (d: unknown) => { const m = typeof d === 'string' ? d.match(/P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?/) : null; const t = m ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : 0; return t || null }
const textoLD = (s: unknown) => entidades(String(s ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
function passosLD(x: unknown): string[] {
  if (typeof x === 'string') return x.split(/\n+|(?<=\.)\s+(?=[A-ZÁÉÍÓÚ])/).map(textoLD).filter(Boolean)
  if (Array.isArray(x)) return x.flatMap(passosLD)
  if (x && typeof x === 'object') { const o = x as LD; return o.itemListElement ? passosLD(o.itemListElement) : o.text ? [textoLD(o.text)] : o.name ? [textoLD(o.name)] : [] }
  return []
}
function imagemLD(x: unknown): string | null {
  if (typeof x === 'string') return x
  if (Array.isArray(x)) return imagemLD(x[0])
  if (x && typeof x === 'object') return imagemLD((x as LD).url)
  return null
}
const imagemDaPagina = (html: string) => html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i)?.[1] ?? null

export function receitaDaPagina(html: string, url: string): Rascunho | null {
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let dados: unknown
    try { dados = JSON.parse(m[1].trim()) } catch { continue }
    const r = acharReceita(dados)
    if (!r?.name || !Array.isArray(r.recipeIngredient) || !r.recipeIngredient.length) continue
    const rend = Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield
    const passos = passosLD(r.recipeInstructions)
    return {
      nome: textoLD(r.name).slice(0, 120), tempo: minutosISO(r.totalTime) ?? minutosISO(r.cookTime), porcoes: Number(String(rend ?? '').match(/\d+/)?.[0]) || null, dificuldade: null,
      ingredientes: (r.recipeIngredient as unknown[]).map(l => lerIngrediente(textoLD(l))).slice(0, 60),
      passos: passos.slice(0, 40).map(t => ({ t, timer: timerDoTexto(t) })), duvidas: passos.length ? [] : ['A página não trouxe o modo de preparo: confira no site.'],
      fonte_url: url, origem: 'site', foto: imagemLD(r.image) ?? imagemDaPagina(html),
    }
  }
  return null
}

// ---------- Montar minha semana ----------
export type Proposta = { data: string; tipo: string; receita_id: string }
/** O Gemini distribui as receitas do próprio caderno nos espaços vazios. Só recebe nomes de receita e de ingrediente. */
export async function sugerirSemana(receitas: { id: string; nome: string; colecao: string | null; tempo: number | null }[], vencendo: string[], vazios: { data: string; tipo: string }[]): Promise<Proposta[]> {
  if (!receitas.length || !vazios.length) return []
  const pedido = `Monte um cardápio usando SÓ estas receitas (id: nome, coleção, minutos):
${receitas.map(r => `${r.id}: ${r.nome}${r.colecao ? `, ${r.colecao}` : ''}${r.tempo ? `, ${r.tempo} min` : ''}`).join('\n')}
Espaços a preencher (data e refeição): ${vazios.map(v => `${v.data} ${v.tipo}`).join('; ')}.
${vencendo.length ? `Use primeiro receitas com estes ingredientes, que vencem logo: ${vencendo.join(', ')}.` : ''}
Café e ceia: receitas leves ou de café da manhã; se não houver, deixe o espaço vazio. Varie; repetir em dias seguidos só para receitas de marmita.
Responda só JSON: {"plano": [{"data": "AAAA-MM-DD", "tipo": "cafe|almoco|jantar|ceia", "receita_id": "id"}]}`
  const r = await geminiJSON<{ plano?: Proposta[] }>([{ text: pedido }], 30000)
  const ids = new Set(receitas.map(x => x.id)), livres = new Set(vazios.map(v => `${v.data}|${v.tipo}`))
  return (r.plano ?? []).filter(p => ids.has(p.receita_id) && livres.delete(`${p.data}|${p.tipo}`))
}
