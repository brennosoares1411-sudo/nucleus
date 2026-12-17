// Passaporte cultural, sem banco e sem tela: de onde vem cada coisa, contagens por país e continente, desafios e o jeito de cada carimbo.
// Sem imports com alias: o teste roda com `node lib/passaporte.check.ts`.
import { CONTINENTES, PAISES } from './paises.ts'

export type Origem = 'filme' | 'serie' | 'livro' | 'album' | 'receita' | 'lugar' | 'outro'
export const ORIGENS: Record<Origem, { nome: string; plural: string }> = {
  filme: { nome: 'Filme', plural: 'filmes' }, serie: { nome: 'Série', plural: 'séries' }, livro: { nome: 'Livro', plural: 'livros' }, album: { nome: 'Álbum', plural: 'álbuns' },
  receita: { nome: 'Receita', plural: 'receitas' }, lugar: { nome: 'Restaurante', plural: 'restaurantes' }, outro: { nome: 'Outro', plural: 'outros' },
}
export type Carimbo = { id: string; pais: string; origem: Origem; ref_id: string | null; titulo: string; auto: boolean; ignorado: boolean; criado_em: string }

const POR_ISO = new Map(PAISES.map(p => [p[0], p]))
export const nomePais = (iso: string) => POR_ISO.get(iso)?.[1] ?? iso
export const continenteDe = (iso: string) => POR_ISO.get(iso)?.[2] ?? 'Outros'
export const existe = (iso: string) => POR_ISO.has(iso)

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
// Adjetivos de cozinha (masculino e feminino) e alguns pratos que não deixam dúvida.
const COZINHAS: [RegExp, string][] = [
  [/\b(japones|japonesa|sushi|sashimi|temaki|ramen|izakaya|yakisoba|lamen)\b/, 'JP'], [/\b(italian[ao]|trattoria|cantina italiana|risoto|carbonara)\b/, 'IT'],
  [/\b(mexican[ao]|taqueria|tacos?|burritos?)\b/, 'MX'], [/\b(chines[a]?|dim sum)\b/, 'CN'], [/\b(tailandes[a]?|thai)\b/, 'TH'], [/\b(indian[ao]|curry)\b/, 'IN'],
  [/\b(frances[a]?|bistro|creperia)\b/, 'FR'], [/\b(libanes[a]?|esfiha|esfirra|kibe|quibe)\b/, 'LB'], [/\b(portugues[a]?|bacalhau)\b/, 'PT'],
  [/\b(espanhol[a]?|paella|tapas)\b/, 'ES'], [/\b(peruan[ao]|ceviche|cebicheria)\b/, 'PE'], [/\b(argentin[ao]|parrilla)\b/, 'AR'], [/\b(corean[ao]|kimchi|bibimbap)\b/, 'KR'],
  [/\b(vietnamit[ao]|pho)\b/, 'VN'], [/\b(greg[ao])\b/, 'GR'], [/\b(turc[ao]|kebab)\b/, 'TR'], [/\b(alema|alemao|alemaes)\b/, 'DE'], [/\b(norte-american[ao]|estadunidense|texana|barbecue|bbq)\b/, 'US'],
  [/\b(uruguai[ao])\b/, 'UY'], [/\b(colombian[ao])\b/, 'CO'], [/\b(venezuelan[ao]|arepas?)\b/, 'VE'], [/\b(marroquin[ao])\b/, 'MA'], [/\b(etiope)\b/, 'ET'],
  [/\b(russ[ao])\b/, 'RU'], [/\b(polones[a]?)\b/, 'PL'], [/\b(hungar[ao])\b/, 'HU'], [/\b(israelense|falafel)\b/, 'IL'], [/\b(iranian[ao]|persa)\b/, 'IR'],
  [/\b(cuban[ao])\b/, 'CU'], [/\b(chilen[ao])\b/, 'CL'], [/\b(bolivian[ao])\b/, 'BO'], [/\b(sueca|sueco)\b/, 'SE'], [/\b(inglesa?|ingles|britanic[ao]|fish and chips)\b/, 'GB'],
  [/\b(irlandes[a]?)\b/, 'IE'], [/\b(belga)\b/, 'BE'], [/\b(holandes[a]?)\b/, 'NL'], [/\b(suic[ao])\b/, 'CH'], [/\b(austriac[ao])\b/, 'AT'], [/\b(nigerian[ao])\b/, 'NG'],
  [/\b(sul-african[ao])\b/, 'ZA'], [/\b(australian[ao])\b/, 'AU'], [/\b(filipin[ao])\b/, 'PH'], [/\b(indonesi[ao])\b/, 'ID'], [/\b(malai[ao])\b/, 'MY'], [/\b(havaian[ao]|poke)\b/, 'US'],
  [/\b(brasileir[ao]|mineir[ao]|nordestin[ao]|baian[ao]|gaucha|gaucho|capixaba|paraense|amazonic[ao])\b/, 'BR'],
]
/** País de uma cozinha, pelo texto (nome, tipo, etiquetas). Só um, o primeiro que aparecer. */
export function paisDaCozinha(texto: string): string | null {
  const t = sem(texto)
  for (const [r, iso] of COZINHAS) if (r.test(t)) return iso
  return null
}

/** TMDB: filme usa origin_country (ou o primeiro país de produção); série, origin_country. No máximo dois. */
export function paisesDoTmdb(j: { origin_country?: string[]; production_countries?: { iso_3166_1: string }[] }) {
  const l = j.origin_country?.length ? j.origin_country : (j.production_countries ?? []).slice(0, 1).map(p => p.iso_3166_1)
  return [...new Set(l.filter(i => /^[A-Z]{2}$/.test(i)))].slice(0, 2)
}
/** MusicBrainz (busca de artista): o país do primeiro resultado com boa nota. */
export function paisDoMusicBrainz(j: { artists?: { score?: number; country?: string; area?: { 'iso-3166-1-codes'?: string[] } }[] }) {
  const a = (j.artists ?? []).find(x => (x.score ?? 0) >= 90)
  const iso = a?.country ?? a?.area?.['iso-3166-1-codes']?.[0]
  return iso && /^[A-Z]{2}$/.test(iso) && iso !== 'XW' && iso !== 'XE' ? iso : null
}
/** O artista principal de "A, B feat. C". */
export const artistaPrincipal = (s: string) => s.split(/,|;|&| feat\.? | ft\.? | e /i)[0].trim()

export type PorPais = { iso: string; nome: string; continente: string; total: number; origens: Partial<Record<Origem, number>>; primeiro: string }
export function porPais(cs: Carimbo[]): PorPais[] {
  const m = new Map<string, PorPais>()
  for (const c of cs) {
    if (c.ignorado) continue
    const p = m.get(c.pais) ?? { iso: c.pais, nome: nomePais(c.pais), continente: continenteDe(c.pais), total: 0, origens: {}, primeiro: c.criado_em }
    p.total++; p.origens[c.origem] = (p.origens[c.origem] ?? 0) + 1
    if (c.criado_em < p.primeiro) p.primeiro = c.criado_em
    m.set(c.pais, p)
  }
  return [...m.values()].sort((a, b) => a.primeiro.localeCompare(b.primeiro) || a.nome.localeCompare(b.nome, 'pt-BR'))
}
/** 0 (nada) a 4 (muito), para a cor do mapa. */
export const intensidade = (n: number) => n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 9 ? 3 : 4

export type Desafio = { id: string; nome: string; feito: number; meta: number; falta: string | null }
export function desafios(ps: PorPais[]): Desafio[] {
  const com = (o: Origem[]) => ps.filter(p => o.some(x => p.origens[x]))
  const conts = (l: PorPais[]) => new Set(l.map(p => p.continente).filter(c => (CONTINENTES as readonly string[]).includes(c)))
  const falta = (l: PorPais[]) => CONTINENTES.find(c => !conts(l).has(c)) ?? null
  const telas = com(['filme', 'serie']), mesa = com(['receita', 'lugar'])
  const tudo = ps.filter(p => (p.origens.filme || p.origens.serie) && p.origens.album && (p.origens.livro || p.origens.receita || p.origens.lugar))
  return [
    { id: 'telas-continentes', nome: 'Um filme ou série de cada continente', feito: conts(telas).size, meta: 6, falta: falta(telas) },
    { id: 'musica-10', nome: 'Música de 10 países', feito: com(['album']).length, meta: 10, falta: null },
    { id: 'livros-5', nome: 'Livros de 5 países', feito: com(['livro']).length, meta: 5, falta: null },
    { id: 'mesa-10', nome: 'Comer 10 cozinhas do mundo', feito: mesa.length, meta: 10, falta: null },
    { id: 'continentes', nome: 'Carimbos nos 6 continentes', feito: conts(ps).size, meta: 6, falta: falta(ps) },
    { id: 'tudo', nome: 'Um país na tela, no som e na mesa ou no livro', feito: tudo.length, meta: 3, falta: null },
    { id: 'paises-50', nome: '50 países no passaporte', feito: ps.length, meta: 50, falta: null },
  ]
}

/** Sugestão de países que faltam: dos continentes com menos carimbos, os mais conhecidos primeiro (ordem da lista). */
const CONHECIDOS = ['JP', 'KR', 'IN', 'FR', 'IT', 'ES', 'DE', 'GB', 'MX', 'AR', 'CO', 'CL', 'PE', 'NG', 'ZA', 'EG', 'MA', 'SN', 'ET', 'IR', 'TR', 'CN', 'TH', 'VN', 'SE', 'NO', 'DK', 'IE', 'PT', 'GR', 'PL', 'CU', 'AU', 'NZ', 'CA', 'US', 'IS', 'FI', 'HU', 'CZ', 'RU', 'GH', 'ML', 'CV', 'AO', 'MZ', 'LB', 'IL', 'PH', 'ID']
export function paisesQueFaltam(ps: PorPais[], n = 6) {
  const tem = new Set(ps.map(p => p.iso))
  const peso = new Map(CONTINENTES.map(c => [c as string, ps.filter(p => p.continente === c).length]))
  return CONHECIDOS.filter(i => !tem.has(i) && existe(i)).sort((a, b) => (peso.get(continenteDe(a)) ?? 0) - (peso.get(continenteDe(b)) ?? 0)).slice(0, n)
}

/** Forma, giro e tinta de cada carimbo: sempre as mesmas para o mesmo país. */
const TINTAS: Record<string, string> = { 'América do Sul': '#1f8a4c', 'América do Norte': '#1d4fa8', Europa: '#7a2fa0', África: '#c0461d', Ásia: '#b3122f', Oceania: '#0b7f8a', Antártida: '#4a5a6a', Outros: '#444' }
export function jeitoDoCarimbo(iso: string) {
  const h = [...iso].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)
  return { forma: (['redondo', 'retangulo', 'oval', 'octogono'] as const)[h % 4], giro: (h % 23) - 11, tinta: TINTAS[continenteDe(iso)] }
}
