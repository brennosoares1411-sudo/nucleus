// Regras de Pessoas, Lugares e Wishlist. Sem imports: roda no aparelho, no servidor e no teste (node lib/mundo.check.ts).
// A importação de contatos acontece no aparelho: o arquivo não sai dele.

export const normal = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim()
const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 864e5)

// ---------- Pessoas ----------
/** Próximo aniversário a partir de hoje (29/02 vira 01/03 fora de ano bissexto). Ano 1900 = idade desconhecida. */
export function proximoAniversario(aniversario: string, hoje: string) {
  const [ano, mes, dia] = aniversario.split('-').map(Number)
  const em = (a: number) => new Date(Date.UTC(a, mes - 1, dia)).toISOString().slice(0, 10)
  let a = Number(hoje.slice(0, 4))
  if (em(a) < hoje) a++
  return { data: em(a), faltam: dias(hoje, em(a)), idade: ano > 1900 ? a - ano : null }
}

export function haQuanto(data: string | null, hoje: string) {
  if (!data) return 'sem encontro anotado'
  const n = dias(data, hoje)
  return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : n < 45 ? `há ${n} dias` : n < 700 ? `há ${Math.round(n / 30)} meses` : `há ${Math.floor(n / 365)} anos`
}
/** Só quem tem lembrete marcado atrasa. */
export const atrasado = (lembrar: number | null, visto: string | null, hoje: string) => Boolean(lembrar) && (!visto || dias(visto, hoje) > lembrar!)

/** Liga um texto livre a um cadastro: nome ou apelido iguais (sem acento/caixa) e um só candidato. */
export function reconhecer(texto: string, cadastros: { id: string; nome: string; apelido?: string | null }[]) {
  const t = normal(texto)
  const achados = cadastros.filter(c => normal(c.nome) === t || (c.apelido && normal(c.apelido) === t))
  if (achados.length === 1) return achados[0].id
  if (achados.length) return null
  const primeiro = cadastros.filter(c => normal(c.nome).split(' ')[0] === t)
  return primeiro.length === 1 ? primeiro[0].id : null
}

// ---------- Importação ----------
export type Contato = { nome: string; telefone?: string; email?: string; instagram?: string; aniversario?: string; cidade?: string }

const decodificarQP = (s: string) => {
  const bytes: number[] = []
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.slice(i + 1, i + 3))) { bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2 }
    else bytes.push(...new TextEncoder().encode(s[i]))
  }
  return new TextDecoder().decode(new Uint8Array(bytes))
}
const semEscape = (s: string) => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()
function dataVCard(v: string) {
  const m = v.match(/^(\d{4}|--)-?(\d{2})-?(\d{2})/)
  if (!m) return undefined
  const ano = m[1] === '--' || Number(m[1]) < 1901 || m[1] === '1604' ? '1900' : m[1] // o iPhone usa 1604 para "sem ano"
  return `${ano}-${m[2]}-${m[3]}`
}

/** vCard 2.1/3.0/4.0 (iPhone e Google Contatos). */
export function lerVCard(texto: string): Contato[] {
  const linhas = texto.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').replace(/=\n(?!BEGIN|END)/g, '').split('\n')
  const saida: Contato[] = []
  let c: Contato | null = null, n = ''
  for (const l of linhas) {
    const i = l.indexOf(':')
    if (i < 0) continue
    const [nomeCampo, ...params] = l.slice(0, i).split(';')
    const campo = nomeCampo.replace(/^item\d+\./i, '').toUpperCase()
    let v = l.slice(i + 1)
    if (params.some(p => /QUOTED-PRINTABLE/i.test(p))) v = decodificarQP(v)
    if (campo === 'BEGIN') { c = { nome: '' }; n = '' }
    else if (!c) continue
    else if (campo === 'END') { c.nome ||= n; if (c.nome) saida.push(c); c = null }
    else if (campo === 'FN') c.nome = semEscape(v)
    else if (campo === 'N') { const [sobre, primeiro, meio] = v.split(';'); n = [primeiro, meio, sobre].filter(Boolean).map(semEscape).join(' ') }
    else if (campo === 'TEL') c.telefone ||= v.replace(/^tel:/i, '').trim()
    else if (campo === 'EMAIL') c.email ||= v.trim()
    else if (campo === 'BDAY') c.aniversario = dataVCard(v)
    else if (campo === 'ADR') c.cidade ||= semEscape(v.split(';')[3] ?? '') || undefined
  }
  return saida
}

// O download da Meta grava UTF-8 como se fosse Latin-1 ("JoÃ£o").
const consertar = (s: string) => /[Ã-ô][\u0080-¿]/.test(s) ? new TextDecoder().decode(Uint8Array.from(s, ch => ch.charCodeAt(0))) : s

/** following.json / followers_N.json do Instagram e your_friends.json do Facebook. */
export function lerMeta(json: unknown): Contato[] {
  type Ig = { title?: string; string_list_data?: { value?: string; href?: string }[] }
  const o = json as { relationships_following?: Ig[]; friends_v2?: { name: string }[] }
  if (o?.friends_v2) return o.friends_v2.map(f => ({ nome: consertar(f.name) }))
  const lista = Array.isArray(json) ? json as Ig[] : o?.relationships_following
  if (!lista) throw new Error('Não reconheci o arquivo. Use following.json, followers_1.json ou your_friends.json.')
  return lista.map(x => x.string_list_data?.[0]?.value || x.title || x.string_list_data?.[0]?.href?.split('/').filter(Boolean).pop() || '')
    .filter(Boolean).map(u => ({ nome: u, instagram: u }))
}

export function lerCSV(texto: string) {
  const linhas: string[][] = [[]]
  let campo = '', aspas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (aspas) { if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++ } else if (c === '"') aspas = false; else campo += c }
    else if (c === '"') aspas = true
    else if (c === ',') { linhas.at(-1)!.push(campo); campo = '' }
    else if (c === '\n') { linhas.at(-1)!.push(campo); campo = ''; linhas.push([]) }
    else if (c !== '\r') campo += c
  }
  linhas.at(-1)!.push(campo)
  return linhas.filter(l => l.some(x => x.trim()))
}

// ---------- Lugares ----------
export type LugarImportado = { nome: string; endereco?: string; lat?: number; lng?: number; link?: string; notas?: string }
const coordenada = (lat: number, lng: number) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0) ? { lat, lng } : null

/** Nome e posição tirados de um link longo do Google Maps (ou do OpenStreetMap). */
export function doLink(link: string): { nome?: string; lat?: number; lng?: number } {
  let l = link
  try { l = decodeURIComponent(link.replace(/\+/g, ' ')) } catch { /* link torto: usa como veio */ }
  const m = l.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ?? l.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ?? l.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) ?? l.match(/#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/)
  const nome = l.match(/\/(?:place|search)\/([^/@?]+)/)?.[1]?.trim()
  return { ...(nome && !/^-?\d+\.\d+,/.test(nome) ? { nome } : {}), ...(m ? coordenada(Number(m[1]), Number(m[2])) : null) }
}

/** Google Takeout: CSV de uma lista (sem coordenadas) ou "Saved Places.json" (estrelas, com coordenadas). */
export function lerTakeout(texto: string): LugarImportado[] {
  if (texto.trimStart().startsWith('{')) {
    type F = { geometry?: { coordinates?: number[] }; properties?: Record<string, unknown> }
    return ((JSON.parse(texto) as { features?: F[] }).features ?? []).flatMap(f => {
      const p = f.properties ?? {}
      const loc = (p.location ?? p.Location ?? {}) as Record<string, string>
      const link = (p.google_maps_url ?? p['Google Maps URL']) as string | undefined
      const nome = loc.name ?? loc['Business Name'] ?? (p.name as string | undefined) ?? (p.Title as string | undefined) ?? (link ? doLink(link).nome : undefined)
      if (!nome) return []
      const [lng, lat] = f.geometry?.coordinates ?? [0, 0]
      return [{ nome, endereco: loc.address ?? loc.Address ?? (p.address as string | undefined), link, ...(coordenada(lat, lng) ?? {}) }]
    })
  }
  const [cab, ...linhas] = lerCSV(texto.replace(/^﻿/, ''))
  const col = (...nomes: string[]) => cab?.findIndex(c => nomes.includes(normal(c))) ?? -1
  const t = col('title', 'titulo'), n = col('note', 'nota'), u = col('url'), com = col('comment', 'comentario')
  if (t < 0) throw new Error('Não achei a coluna de título. Use o CSV de uma lista do Google Takeout.')
  return linhas.filter(l => l[t]?.trim()).map(l => {
    const link = l[u]?.trim() || undefined, d = link ? doLink(link) : {}
    return { nome: l[t].trim(), link, notas: [l[n], l[com]].filter(x => x?.trim()).join(' · ') || undefined, lat: d.lat, lng: d.lng }
  })
}

export type Filtro = { tipo?: string; precoMax?: number; fui?: 'novo' | 'volta'; bairro?: string }
export const candidatos = <T extends { id: string; tipo: string; preco: number | null; bairro: string | null; visitas: number }>(lugares: T[], f: Filtro) =>
  lugares.filter(l => (!f.tipo || l.tipo === f.tipo) && (f.precoMax == null || l.preco == null || l.preco <= f.precoMax)
    && (!f.fui || (f.fui === 'novo') === (l.visitas === 0)) && (!f.bairro || l.bairro === f.bairro))
/** Sorteia sem repetir o último (quando há outro). `r` em [0, 1). */
export function sortear<T extends { id: string }>(lista: T[], anterior: string | null, r: number): T | null {
  const outros = lista.filter(l => l.id !== anterior), de = outros.length ? outros : lista
  return de[Math.floor(r * de.length)] ?? null
}

// ---------- Wishlist ----------
export const menorPreco = (lojas: { preco: number | null }[]) => lojas.reduce<number | null>((m, l) => l.preco != null && (m == null || l.preco < m) ? Number(l.preco) : m, null)

/** Percentual de queda em relação ao último preço diferente do atual. 0 = não baixou. */
export function queda(historico: { data: string; valor: number }[]) {
  const h = [...historico].sort((a, b) => b.data.localeCompare(a.data))
  const antes = h.find(p => p.valor !== h[0].valor)
  return antes && antes.valor > h[0].valor ? { de: antes.valor, pct: Math.max(1, Math.round((1 - h[0].valor / antes.valor) * 100)) } : null
}
/** "Ainda quero?": 60 dias sem resposta. */
export const perguntar = (criado: string, confirmado: string | null, hoje: string) => dias(confirmado ?? criado.slice(0, 10), hoje) >= 60

/** "R$ 1.299,90" ou "1299.90" → 1299.9 */
export function numeroPreco(v: unknown) {
  if (typeof v === 'number') return v > 0 ? Math.round(v * 100) / 100 : null
  let s = String(v ?? '').replace(/[^\d.,]/g, '')
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  const n = Number(s)
  return n > 0 ? Math.round(n * 100) / 100 : null
}

export type Pagina = { nome: string | null; preco: number | null; imagem: string | null }
/** Preço, nome e foto de uma página de loja: dados estruturados (JSON-LD) e metatags. */
export function lerPagina(html: string): Pagina {
  const r: Pagina = { nome: null, preco: null, imagem: null }
  const meta = (nome: string) => {
    const tag = html.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${nome}["'][^>]*>`, 'i'))?.[0]
    return tag?.match(/content=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, '&').replace(/&quot;/g, '"') ?? null
  }
  const andar = (o: unknown, produto: boolean) => {
    if (Array.isArray(o)) return o.forEach(x => andar(x, produto))
    if (!o || typeof o !== 'object') return
    const x = o as Record<string, unknown>, tipo = String(x['@type'] ?? '')
    if (/Product/.test(tipo)) {
      r.nome ??= typeof x.name === 'string' ? x.name : null
      const img = Array.isArray(x.image) ? x.image[0] : x.image
      r.imagem ??= typeof img === 'string' ? img : null
      andar(x.offers, true)
    } else if (produto && /Offer/.test(tipo)) r.preco ??= numeroPreco(x.price ?? x.lowPrice)
    if (x['@graph']) andar(x['@graph'], produto)
  }
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { andar(JSON.parse(m[1]), false) } catch { /* bloco inválido: ignora */ }
  }
  r.preco ??= numeroPreco(meta('product:price:amount') ?? meta('og:price:amount') ?? meta('price'))
  r.nome ??= meta('og:title') ?? html.match(/<title[^>]*>([^<]+)/i)?.[1]?.trim() ?? null
  r.imagem ??= meta('og:image')
  return r
}

/** Lojas em VTEX (Electrolux e muitas outras) respondem por um catálogo público. */
export function lerVtex(json: unknown): Pagina {
  type P = { productName?: string; items?: { images?: { imageUrl?: string }[]; sellers?: { commertialOffer?: { Price?: number; AvailableQuantity?: number } }[] }[] }
  const p = (json as P[])?.[0], item = p?.items?.[0]
  const oferta = item?.sellers?.map(s => s.commertialOffer).find(o => o?.Price && o.AvailableQuantity !== 0)
  return { nome: p?.productName ?? null, preco: numeroPreco(oferta?.Price), imagem: item?.images?.[0]?.imageUrl ?? null }
}
