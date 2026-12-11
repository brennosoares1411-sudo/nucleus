// Agendas por link .ics (calendário do trabalho: Outlook/Microsoft 365, Google Workspace, iCloud…). Só leitura.
// Lê o arquivo, expande as recorrências (com exceções e EXDATE) na janela pedida e devolve linhas no formato de `eventos`.
// Sem banco: testado em lib/ics.check.ts.
import ICAL from 'ical.js'

export type EventoIcs = {
  google_id: string; serie_id: string | null; titulo: string
  inicio: string | null; fim: string | null; dia_inicio: string | null; dia_fim: string | null
  local: string | null; descricao: string | null; meet_url: string | null; organizador: string | null
}

const SP = -3 * 60 // Brasil sem horário de verão desde 2019
const LINK_REUNIAO = /https:\/\/(?:teams\.microsoft\.com\/l\/meetup-join\/|teams\.live\.com\/meet\/|meet\.google\.com\/|[\w.-]*zoom\.us\/j\/|[\w.-]*webex\.com\/)[^\s<>"')\]]+/i

/** Minutos de diferença do UTC para um fuso IANA num instante (via Intl). null se o nome não for IANA. */
function desvioIana(tzid: string, ms: number) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tzid, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(ms).map(x => [x.type, Number(x.value)]))
    return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms) / 60000
  } catch { return null }
}

/** Instante (ms) de um horário do ICS. Fuso conhecido (VTIMEZONE ou UTC) vai direto; IANA sem VTIMEZONE via Intl; o resto é horário de São Paulo. */
function instante(t: ICAL.Time, dica?: string | null): number {
  const parede = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second)
  const zona = t.zone
  if (zona === ICAL.Timezone.utcTimezone) return parede
  if (zona && zona !== ICAL.Timezone.localTimezone && zona.tzid && zona.tzid !== 'floating') return t.toUnixTime() * 1000
  const tzid = (t as ICAL.Time & { timezone?: string }).timezone || dica // as ocorrências geradas perdem o TZID: vem do DTSTART da série
  if (tzid && tzid !== 'floating') {
    const d1 = desvioIana(tzid, parede)
    if (d1 != null) return parede - (desvioIana(tzid, parede - d1 * 60000) ?? d1) * 60000
  }
  return parede - SP * 60000
}

const dia = (t: ICAL.Time) => `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`
const somarUmDia = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 864e5).toISOString().slice(0, 10)
const texto = (v: unknown, max = 2000) => typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null

function linha(item: ICAL.Event, ini: ICAL.Time, fim: ICAL.Time, id: string, serie: string | null): EventoIcs {
  const descricao = texto(item.description)
  const local = texto(item.location, 300)
  const org = item.component.getFirstProperty('organizer')
  const nomeOrg = org ? texto(org.getParameter('cn'), 120) ?? texto(String(org.getFirstValue() ?? '').replace(/^mailto:/i, ''), 120) : null
  const base = {
    google_id: id.slice(0, 500), serie_id: serie, titulo: texto(item.summary, 300) ?? '(sem título)', local, descricao,
    meet_url: (descricao ?? '').match(LINK_REUNIAO)?.[0] ?? (local ?? '').match(LINK_REUNIAO)?.[0] ?? null,
    organizador: nomeOrg,
  }
  if (ini.isDate) {
    const d0 = dia(ini), d1 = fim && fim.isDate && dia(fim) > d0 ? dia(fim) : somarUmDia(d0)
    return { ...base, inicio: null, fim: null, dia_inicio: d0, dia_fim: d1 }
  }
  const tz = (p: string) => item.component.getFirstProperty(p)?.getParameter('tzid') as string | undefined
  const a = instante(ini, tz('dtstart')), b = fim ? Math.max(a, instante(fim, tz('dtend') ?? tz('dtstart'))) : a
  return { ...base, inicio: new Date(a).toISOString(), fim: new Date(b).toISOString(), dia_inicio: null, dia_fim: null }
}

const cancelado = (c: ICAL.Component) => String(c.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED'

/** Eventos do .ics que tocam a janela [de, ate] (ISO). Recorrências viram uma linha por ocorrência. */
export function lerIcs(conteudo: string, de: string, ate: string): EventoIcs[] {
  const raiz = new ICAL.Component(ICAL.parse(conteudo))
  for (const tz of raiz.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(tz)
  const msDe = Date.parse(de), msAte = Date.parse(ate)
  const mestres = new Map<string, ICAL.Event>()
  const soltas: ICAL.Event[] = []
  const excecoes: ICAL.Event[] = []
  for (const v of raiz.getAllSubcomponents('vevent')) {
    const e = new ICAL.Event(v)
    if (!e.startDate) continue
    if (e.isRecurrenceException()) excecoes.push(e)
    else if (e.uid && !mestres.has(e.uid)) mestres.set(e.uid, e)
    else soltas.push(e)
  }
  for (const x of excecoes) { const m = mestres.get(x.uid); if (m) m.relateException(x); else soltas.push(x) }

  const fora = (r: EventoIcs) => r.inicio ? Date.parse(r.fim!) < msDe || Date.parse(r.inicio) > msAte
    : Date.parse(`${r.dia_fim}T00:00:00Z`) <= msDe - 864e5 || Date.parse(`${r.dia_inicio}T00:00:00Z`) > msAte
  const saida: EventoIcs[] = []
  const vistos = new Set<string>()
  const pôr = (r: EventoIcs) => { if (!fora(r) && !vistos.has(r.google_id)) { vistos.add(r.google_id); saida.push(r) } }

  for (const e of [...mestres.values(), ...soltas]) {
    if (cancelado(e.component)) continue
    const uid = e.uid || `${dia(e.startDate)}:${e.summary}`
    if (!e.isRecurring()) {
      const id = e.isRecurrenceException() ? `${uid}_${e.recurrenceId.toString()}` : uid
      pôr(linha(e, e.startDate, e.endDate, id, null)); continue
    }
    const it = e.iterator()
    // Trava de segurança: série diária antiga demais não roda para sempre.
    for (let passo = 0, prox = it.next(); prox && passo < 20000; passo++, prox = it.next()) {
      const det = e.getOccurrenceDetails(prox)
      if (instante(det.startDate, e.component.getFirstProperty('dtstart')?.getParameter('tzid') as string | undefined) > msAte + 864e5) break
      if (cancelado(det.item.component)) continue
      pôr(linha(det.item, det.startDate, det.endDate, `${uid}_${det.recurrenceId.toString()}`, uid.slice(0, 500)))
    }
  }
  return saida
}

/** Aceita webcal:// e http(s)://; recusa o que não é endereço público. */
export function linkIcs(url: string) {
  const u = new URL(url.trim().replace(/^webcals?:\/\//i, 'https://'))
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('O link precisa começar com https:// ou webcal://')
  const h = u.hostname.toLowerCase()
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^(\d+\.){3}\d+$/.test(h) || h.includes(':')) throw new Error('Use o link público do calendário (o endereço .ics).')
  return u.toString()
}
