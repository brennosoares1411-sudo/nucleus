// Criação em linguagem natural, sem IA: "dentista sexta 15h" → evento hoje (se for sexta) às 15:00.
// Tudo no fuso de São Paulo. Sem imports com alias: o teste roda com `node lib/linguagem.check.ts`.

export type Interpretado = {
  titulo: string
  data: string | null // AAAA-MM-DD
  hora: number | null // minutos desde 00:00
  repeticao: string | null // RRULE sem o prefixo, ex. FREQ=WEEKLY;BYDAY=MO
  importante: boolean
  lista: string | null // nome digitado depois de #
  tipo: 'evento' | 'tarefa'
}

const FUSO = 'America/Sao_Paulo'
const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']
const RR_DIAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const DIA_RE = '(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?s?'

/** Data e minuto de agora em São Paulo. */
export function hojeSP(agora = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(agora).map(x => [x.type, x.value]))
  return { data: `${p.year}-${p.month}-${p.day}`, minuto: Number(p.hour) * 60 + Number(p.minute) }
}

// Aritmética de datas de calendário em UTC puro (sem horário de verão no meio).
const paraDate = (d: string) => new Date(`${d}T00:00:00Z`)
const paraTexto = (d: Date) => d.toISOString().slice(0, 10)
export const somarDias = (d: string, n: number) => { const x = paraDate(d); x.setUTCDate(x.getUTCDate() + n); return paraTexto(x) }
export const diaDaSemana = (d: string) => paraDate(d).getUTCDay()

export function interpretar(texto: string, agora = new Date()): Interpretado {
  const { data: hoje, minuto: agoraMin } = hojeSP(agora)
  // Versão sem acento e minúscula com o MESMO comprimento do original, para recortar o título do texto original.
  const orig = ` ${texto} `
  let s = Array.from(orig, c => c.normalize('NFD')[0].toLowerCase()).join('')
  if (s.length !== orig.length) s = orig.toLowerCase() // caractere fora do comum: segue sem tirar acento
  const tirados: [number, number][] = []
  const tirar = (re: RegExp) => {
    const m = re.exec(s)
    if (!m) return null
    tirados.push([m.index, m.index + m[0].length])
    s = s.slice(0, m.index) + ' '.repeat(m[0].length) + s.slice(m.index + m[0].length)
    return m
  }

  const r: Interpretado = { titulo: '', data: null, hora: null, repeticao: null, importante: false, lista: null, tipo: 'tarefa' }
  let m: RegExpExecArray | null
  let diaSemana: number | null = null
  let proxima = false

  // Repetição
  if (tirar(/ (?:todos os |todo )?dias? uteis /)) r.repeticao = 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'
  else if ((m = tirar(/ a cada (\d+) (dia|semana|mes|meses|ano)s? /))) {
    const f = { dia: 'DAILY', semana: 'WEEKLY', mes: 'MONTHLY', meses: 'MONTHLY', ano: 'YEARLY' }[m[2]]
    r.repeticao = `FREQ=${f};INTERVAL=${m[1]}`
  } else if ((m = tirar(new RegExp(` (?:todo|toda|todos|todas) (?:os |as )?(?:${DIA_RE}(?: e ${DIA_RE})*|(dia|semana|mes|ano)) `)))) {
    if (m[3]) r.repeticao = `FREQ=${{ dia: 'DAILY', semana: 'WEEKLY', mes: 'MONTHLY', ano: 'YEARLY' }[m[3]]}`
    else {
      const dias = [...m[0].matchAll(new RegExp(DIA_RE, 'g'))].map(x => DIAS.indexOf(x[1]))
      r.repeticao = `FREQ=WEEKLY;BYDAY=${dias.map(d => RR_DIAS[d]).join(',')}`
      diaSemana = dias[0]
    }
  }

  // Data
  if (tirar(/ depois de amanha /)) r.data = somarDias(hoje, 2)
  else if (tirar(/ amanha /)) r.data = somarDias(hoje, 1)
  else if (tirar(/ hoje /)) r.data = hoje
  if ((m = tirar(/ (?:daqui a|em) (\d+) (dia|semana)s? /))) r.data = somarDias(hoje, Number(m[1]) * (m[2] === 'semana' ? 7 : 1))
  if (tirar(/ (?:na |no )?(?:semana que vem|proxima semana) /)) r.data = somarDias(hoje, ((8 - diaDaSemana(hoje)) % 7) || 7)
  if ((m = tirar(new RegExp(` (?:na |no |nesta |neste |nessa |nesse |esta |este |essa |esse )?(proxima |proximo )?${DIA_RE}(?: que vem)? `)))) {
    diaSemana = DIAS.indexOf(m[2]); proxima = Boolean(m[1]) || m[0].includes('que vem')
  }
  if ((m = tirar(/ (?:dia |em |no dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))? /))) r.data = dataFutura(hoje, +m[1], +m[2], m[3])
  else if ((m = tirar(new RegExp(` (?:dia |em |no dia )?(\\d{1,2}) de (${MESES.join('|')})(?: de (\\d{4}))? `)))) r.data = dataFutura(hoje, +m[1], MESES.indexOf(m[2]) + 1, m[3])
  else if ((m = tirar(/ (?:no )?dia (\d{1,2}) /))) r.data = dataFutura(hoje, +m[1], null)

  // Hora
  if (tirar(/ (?:ao |as |a )?meio-?dia /)) r.hora = 12 * 60
  else if (tirar(/ (?:a |as )?meia-?noite /)) r.hora = 0
  else if ((m = tirar(/ (?:as |a |ate |por volta das )?(\d{1,2})(?:(?:h|:)(\d{2})|h| horas?)(?: da (manha|tarde|noite))? /))
    || (m = tirar(/ (?:as |a )(\d{1,2})()(?: da (manha|tarde|noite))? /))
    || (m = tirar(/ (\d{1,2})() da (manha|tarde|noite) /))) {
    let h = Number(m[1]); const min = Number(m[2] || 0)
    if ((m[3] === 'tarde' || m[3] === 'noite') && h < 12) h += 12
    if (h <= 23 && min <= 59) r.hora = h * 60 + min
  }

  if (tirar(/ (?:!+|importante|urgente) /)) r.importante = true
  if ((m = tirar(/ #([\w-]+) /))) r.lista = orig.slice(m.index + 2, m.index + 2 + m[1].length)

  // Dia da semana: o próximo (hoje conta, a não ser que a hora já tenha passado ou seja "próxima").
  if (diaSemana != null && !r.data) {
    let n = (diaSemana - diaDaSemana(hoje) + 7) % 7
    if (n === 0 && (proxima || (r.hora != null && r.hora <= agoraMin))) n = 7
    r.data = somarDias(hoje, n)
  }
  // Só hora, sem data: hoje se ainda não passou, senão amanhã.
  if (r.hora != null && !r.data) r.data = r.hora > agoraMin ? hoje : somarDias(hoje, 1)
  // Repetição sem data começa hoje.
  if (r.repeticao && !r.data) r.data = hoje

  r.titulo = Array.from(orig, (c, i) => tirados.some(([a, b]) => i >= a && i < b) ? ' ' : c).join('')
    .replace(/\s+/g, ' ').trim()
    .replace(/^(?:(?:de|na|no|em|as|às|para|a|o)\s+)+/i, '').replace(/(?:\s+(?:de|na|no|em|as|às|para|e|a|o))+$/i, '')
  r.titulo = r.titulo.charAt(0).toUpperCase() + r.titulo.slice(1)
  r.tipo = r.hora != null ? 'evento' : 'tarefa'
  return r
}

function dataFutura(hoje: string, dia: number, mes: number | null, ano?: string) {
  const [a, mHoje] = hoje.split('-').map(Number)
  const ajustarAno = (x: number) => x < 100 ? 2000 + x : x
  if (ano) return fmt(ajustarAno(Number(ano)), mes!, dia)
  if (mes == null) { // "dia 12": este mês ou o próximo
    const neste = fmt(a, mHoje, dia)
    return neste >= hoje ? neste : fmt(mHoje === 12 ? a + 1 : a, mHoje === 12 ? 1 : mHoje + 1, dia)
  }
  const neste = fmt(a, mes, dia)
  return neste >= hoje ? neste : fmt(a + 1, mes, dia)
}
const fmt = (a: number, m: number, d: number) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/** Próxima data de uma repetição a partir de `data` (exclusiva). Cobre o que o interpretador e o diálogo geram. */
export function proximaData(data: string, rrule: string): string {
  const p = Object.fromEntries(rrule.split(';').map(x => x.split('=')))
  const intervalo = Number(p.INTERVAL || 1)
  if (p.FREQ === 'DAILY') return somarDias(data, intervalo)
  if (p.FREQ === 'WEEKLY') {
    if (!p.BYDAY) return somarDias(data, 7 * intervalo)
    const dias = (p.BYDAY as string).split(',').map(d => RR_DIAS.indexOf(d))
    for (let n = 1; n <= 7; n++) {
      const d = somarDias(data, n)
      if (dias.includes(diaDaSemana(d))) return diaDaSemana(d) <= diaDaSemana(data) && intervalo > 1 ? somarDias(d, 7 * (intervalo - 1)) : d
    }
  }
  const [a, m, d] = data.split('-').map(Number)
  if (p.FREQ === 'MONTHLY') { const t = a * 12 + (m - 1) + intervalo; return fmt(Math.floor(t / 12), t % 12 + 1, Math.min(d, ultimoDia(Math.floor(t / 12), t % 12 + 1))) }
  if (p.FREQ === 'YEARLY') return fmt(a + intervalo, m, Math.min(d, ultimoDia(a + intervalo, m)))
  return somarDias(data, 1)
}
const ultimoDia = (a: number, m: number) => new Date(Date.UTC(a, m, 0)).getUTCDate()

/** Texto curto de uma repetição, para a tela. */
export function descreverRepeticao(rrule: string | null) {
  if (!rrule) return 'Não repete'
  const p = Object.fromEntries(rrule.split(';').map(x => x.split('=')))
  const n = Number(p.INTERVAL || 1)
  const nomes = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
  if (p.FREQ === 'WEEKLY' && p.BYDAY === 'MO,TU,WE,TH,FR') return 'Dias úteis'
  if (p.FREQ === 'WEEKLY' && p.BYDAY) return `${n > 1 ? `A cada ${n} semanas, ` : 'Toda '}${(p.BYDAY as string).split(',').map(d => nomes[RR_DIAS.indexOf(d)]).join(', ')}`
  const u = { DAILY: ['Todo dia', 'dias'], WEEKLY: ['Toda semana', 'semanas'], MONTHLY: ['Todo mês', 'meses'], YEARLY: ['Todo ano', 'anos'] }[p.FREQ as string]
  return !u ? 'Repete' : n > 1 ? `A cada ${n} ${u[1]}` : u[0]
}
