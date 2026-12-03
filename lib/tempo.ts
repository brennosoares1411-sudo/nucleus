// O servidor roda em UTC; tudo que é "hoje" e "agora" é calculado no fuso de São Paulo.
const FUSO = 'America/Sao_Paulo'

export function agoraSP(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'long', day: 'numeric', month: 'long',
  }).formatToParts(d).map(x => [x.type, x.value]))
  const hora = Number(p.hour) + Number(p.minute) / 60
  const data = `${p.weekday[0].toUpperCase()}${p.weekday.slice(1)}, ${p.day} de ${p.month}`
  const saudacao = hora < 5 ? 'Boa noite' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'
  return { hora, hhmm: `${p.hour}:${p.minute}`, data, saudacao }
}

export const dataCurtaSP = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
