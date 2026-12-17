// Bilheteria, sem banco e sem tela: próximos eventos, contagem, setlist, turnês e o mural de canhotos.
// Sem imports com alias: o teste roda com `node lib/bilheteria.check.ts`.

export const TIPOS = { show: 'Show', teatro: 'Teatro', standup: 'Stand-up', festival: 'Festival', exposicao: 'Exposição', outro: 'Evento' } as const
export type TipoEv = keyof typeof TIPOS
export const STATUS = { quero: 'Quero ir', comprado: 'Ingresso na mão', fui: 'Fui', perdi: 'Não fui' } as const
export type StatusEv = keyof typeof STATUS
export const COR_TIPO: Record<TipoEv, string> = { show: '#d38bff', teatro: '#ff6d4d', standup: '#ffb51f', festival: '#2dd2bf', exposicao: '#5b8cff', outro: '#9aa4b2' }

type Ev = { status: StatusEv; data: string | null; hora: string | null }
const quando = (e: Ev) => `${e.data ?? '9999-12-31'}T${e.hora ?? '23:59'}`

/** O que vem: comprados e "quero ir" de hoje em diante, por data; "quero ir" sem data vai para o fim. */
export function proximos<T extends Ev>(evs: T[], hoje: string) {
  return evs.filter(e => (e.status === 'comprado' || e.status === 'quero') && (!e.data || e.data >= hoje)).sort((a, b) => quando(a).localeCompare(quando(b)))
}
/** Para o letreiro: o próximo com ingresso; sem nenhum, o próximo "quero ir" com data. */
export function noLetreiro<T extends Ev>(evs: T[], hoje: string) {
  const p = proximos(evs, hoje).filter(e => e.data)
  return p.find(e => e.status === 'comprado') ?? p[0] ?? null
}
/** Já passou e ainda está como comprado: pergunta se foi. */
export const passados = <T extends Ev>(evs: T[], hoje: string) => evs.filter(e => e.status === 'comprado' && e.data != null && e.data < hoje)

const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 864e5)
/** "hoje", "amanhã", "em 5 dias", "em 3 semanas", "em 2 meses". */
export function contagem(data: string, hoje: string) {
  const n = dias(hoje, data)
  if (n < 0) return n === -1 ? 'ontem' : `há ${-n} dias`
  if (n === 0) return 'hoje'
  if (n === 1) return 'amanhã'
  if (n < 14) return `em ${n} dias`
  if (n < 60) return `em ${Math.round(n / 7)} semanas`
  return `em ${Math.round(n / 30)} meses`
}

/** Setlist digitada: uma música por linha, sem numeração. */
export const lerSetlist = (t: string) => t.split('\n').map(l => l.replace(/^\s*(\d+[.)-]|[-•*])\s*/, '').trim()).filter(Boolean).slice(0, 80).map(l => l.slice(0, 160))

/** Resposta do setlist.fm (search/setlists): as músicas do primeiro setlist que tiver alguma. */
export function setlistDoFm(j: unknown): { musicas: string[]; local: string | null; url: string | null } | null {
  const lista = (j as { setlist?: { url?: string; venue?: { name?: string; city?: { name?: string } }; sets?: { set?: { song?: { name?: string }[]; encore?: number }[] } }[] })?.setlist ?? []
  for (const s of lista) {
    const musicas = (s.sets?.set ?? []).flatMap(x => (x.song ?? []).map(m => m.name?.trim()).filter((m): m is string => Boolean(m)))
    if (musicas.length) return { musicas, local: [s.venue?.name, s.venue?.city?.name].filter(Boolean).join(', ') || null, url: s.url ?? null }
  }
  return null
}
/** "2026-12-17" → "17-12-2026" (formato do setlist.fm). */
export const dataFm = (d: string) => `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}`

export type Turne = { data: string; local: string; cidade: string; pais: string; link: string | null }
/** Resposta do Bandsintown (artists/{nome}/events): datas futuras, as do Brasil primeiro. */
export function turnesDoBandsintown(j: unknown, hoje: string): Turne[] {
  if (!Array.isArray(j)) return []
  return (j as { datetime?: string; url?: string; offers?: { url?: string }[]; venue?: { name?: string; city?: string; country?: string } }[])
    .filter(e => e.datetime && e.datetime.slice(0, 10) >= hoje)
    .map(e => ({ data: e.datetime!.slice(0, 16), local: e.venue?.name ?? '', cidade: e.venue?.city ?? '', pais: e.venue?.country ?? '', link: e.offers?.[0]?.url ?? e.url ?? null }))
    .sort((a, b) => Number(b.pais === 'Brazil') - Number(a.pais === 'Brazil') || a.data.localeCompare(b.data))
    .slice(0, 30)
}
export const noBrasil = (t: Turne[]) => t.filter(x => x.pais === 'Brazil' || x.pais === 'Brasil')

/** Artistas para acompanhar: os das suas músicas, sem repetir, com "feat." cortado. */
export function artistasDaMusica(nomes: string[]) {
  const vistos = new Map<string, string>()
  for (const n of nomes) for (const p of n.split(/,|;|&| e | feat\.? | ft\.? /i)) {
    const x = p.trim(); if (x.length < 2) continue
    const k = x.toLowerCase(); if (!vistos.has(k)) vistos.set(k, x)
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** Inclinação e posição de cada canhoto no mural: sempre as mesmas para o mesmo evento. */
export function jeitoDoCanhoto(id: string) {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const u = (n: number) => ((h >>> n) & 255) / 255
  return { giro: Math.round((u(0) * 10 - 5) * 10) / 10, sobe: Math.round(u(8) * 14 - 7), furo: Math.round(u(16) * 60 + 20) }
}

/** Quanto foi em ingressos num ano (status comprado ou fui). */
export const gastoNoAno = (evs: { status: StatusEv; data: string | null; preco: number | null }[], ano: string) =>
  evs.filter(e => (e.status === 'fui' || e.status === 'comprado') && e.data?.startsWith(ano)).reduce((s, e) => s + (e.preco ?? 0), 0)

/** Rota até o lugar (coordenadas do Lugar, ou o texto do local). */
export const rota = (l: { lat: number | null; lng: number | null } | null, local: string | null) =>
  l?.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}` : local ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(local)}` : null
