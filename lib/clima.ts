// Previsão do dia em São Paulo pelo Open-Meteo (grátis, sem chave, uso pessoal; ~10 mil consultas/dia).
// Ponto entre a Vila Prudente e a Paulista. Guardado 30 min pelo cache do Next. Sem internet ou erro: null (a sugestão segue sem clima).
import type { Clima } from '@/lib/guarda-roupa'

const URL_SP = 'https://api.open-meteo.com/v1/forecast?latitude=-23.57&longitude=-46.60&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code'
  + '&hourly=precipitation_probability&timezone=America%2FSao_Paulo&forecast_days=1'

export async function climaDeHoje(): Promise<Clima | null> {
  try {
    const r = await fetch(URL_SP, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(4000) })
    if (!r.ok) return null
    const j = await r.json() as { daily: Record<string, number[]>; hourly: { time: string[]; precipitation_probability: number[] } }
    // Primeira hora, das 7h em diante, com chance de chuva ≥ 50%.
    const k = j.hourly.precipitation_probability.findIndex((p, i) => p >= 50 && Number(j.hourly.time[i].slice(11, 13)) >= 7)
    return {
      min: Math.round(j.daily.temperature_2m_min[0]), max: Math.round(j.daily.temperature_2m_max[0]),
      chuva: j.daily.precipitation_probability_max[0] ?? 0, codigo: j.daily.weather_code[0] ?? 0,
      chuvaHora: k >= 0 ? `${Number(j.hourly.time[k].slice(11, 13))}h` : null,
    }
  } catch { return null }
}

/** Texto curto do tempo pelo código WMO. */
export function tempoTexto(c: number) {
  return c === 0 ? 'Céu limpo' : c <= 2 ? 'Sol entre nuvens' : c === 3 ? 'Nublado' : c <= 48 ? 'Neblina' : c <= 57 ? 'Garoa' : c <= 67 ? 'Chuva' : c <= 77 ? 'Frio intenso' : c <= 82 ? 'Pancadas de chuva' : 'Tempestade'
}

export type DiaPrevisao = { min: number; max: number; chuva: number; codigo: number }
const URL_SEMANA = 'https://api.open-meteo.com/v1/forecast?latitude=-23.57&longitude=-46.60&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code'
  + '&timezone=America%2FSao_Paulo&forecast_days=7'

/** Previsão dos próximos 7 dias, por data (cabeçalho da Agenda). Erro: vazio. */
export async function previsaoSemana(): Promise<Record<string, DiaPrevisao>> {
  try {
    const r = await fetch(URL_SEMANA, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) })
    if (!r.ok) return {}
    const j = await r.json() as { daily: { time: string[] } & Record<string, number[]> }
    return Object.fromEntries(j.daily.time.map((d, i) => [d, {
      min: Math.round(j.daily.temperature_2m_min[i]), max: Math.round(j.daily.temperature_2m_max[i]),
      chuva: j.daily.precipitation_probability_max[i] ?? 0, codigo: j.daily.weather_code[i] ?? 0,
    }]))
  } catch { return {} }
}
