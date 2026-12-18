// M18 Sala de teclado · T4: prática. Cronômetro que conta sozinho, meta do dia, sequência e sugestão do dia.
// Testes: node lib/teclado-pratica.check.ts
import { estrelasDe, type Progresso } from './teclado.ts'

export const META = 10, BOM = 25 // minutos
export const PARADO = 120 // segundos sem tocar até o cronômetro pausar

export type Dia = { dia: string; segundos: number }

/** Cronômetro: conta enquanto toca (ou a aula anda) e até 2 min depois do último sinal de vida. */
export type Relogio = { contado: number; ultimo: number; vida: number }
export const relogioNovo = (agora: number): Relogio => ({ contado: 0, ultimo: agora, vida: -Infinity })
export function tique(r: Relogio, agora: number, ativo: boolean): Relogio {
  const vida = ativo ? agora : r.vida
  const passo = Math.max(0, Math.min(agora - r.ultimo, 5)) // aba dormindo não conta de uma vez
  const conta = ativo || agora - vida <= PARADO
  return { contado: r.contado + (conta ? passo : 0), ultimo: agora, vida }
}
/** Um toque, um passo da aula: sinal de vida. */
export const vida = (r: Relogio, agora: number): Relogio => ({ ...r, vida: agora })

export const classeDia = (seg: number) => seg >= BOM * 60 ? 'bom' : seg >= META * 60 ? 'meta' : seg > 0 ? 'pouco' : ''

const somaDias = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

/** Dias seguidos com a meta cumprida, até hoje (ou até ontem, se hoje ainda não bateu). */
export function sequencia(dias: Dia[], hoje: string): number {
  const ok = new Set(dias.filter(d => d.segundos >= META * 60).map(d => d.dia))
  let d = ok.has(hoje) ? hoje : somaDias(hoje, -1), n = 0
  while (ok.has(d)) { n++; d = somaDias(d, -1) }
  return n
}

/** Os últimos `n` dias (o último é hoje), com 0 onde não tocou. */
export function ultimosDias(dias: Dia[], hoje: string, n = 7): Dia[] {
  const por = new Map(dias.map(d => [d.dia, d.segundos]))
  return Array.from({ length: n }, (_, i) => { const dia = somaDias(hoje, i - n + 1); return { dia, segundos: por.get(dia) ?? 0 } })
}

export const diasDesde = (iso: string, hoje: string) => Math.round((Date.parse(hoje + 'T12:00:00Z') - Date.parse(iso.slice(0, 10) + 'T12:00:00Z')) / 86400000)

export type MusicaSug = { id: string; titulo: string; estado: number; mexida_em: string; progresso: Progresso; trechos: string[] }
export type Sugestao = { id: string; titulo: string; detalhe: string; trecho?: string }

/** Lição de hoje: o trecho mais fraco da música da vez e a música que está parada há mais tempo. */
export function sugestaoDoDia(ms: MusicaSug[], hoje: string): Sugestao[] {
  const out: Sugestao[] = []
  const vez = ms.find(m => m.estado < 3 && m.trechos.length) ?? ms[0]
  if (vez) {
    const fraco = [...vez.trechos].sort((a, b) => estrelasDe(vez.progresso[a]?.melhor) - estrelasDe(vez.progresso[b]?.melhor))[0]
    const g = fraco ? vez.progresso[fraco] : undefined
    out.push({ id: vez.id, titulo: vez.titulo, trecho: fraco,
      detalhe: !fraco ? 'continuar de onde parou' : g ? `${fraco}: o trecho mais fraco (chegou a ${Math.round(g.melhor * 100)}%)` : `${fraco}: ainda sem volta limpa` })
  }
  const parada = ms.filter(m => m.id !== vez?.id && m.estado < 3).sort((a, b) => a.mexida_em.localeCompare(b.mexida_em))[0]
  if (parada) { const n = diasDesde(parada.mexida_em, hoje); out.push({ id: parada.id, titulo: parada.titulo, detalhe: n >= 2 ? `não toca há ${n} dias` : 'para não esquecer' }) }
  return out
}

/** Soma os segundos de uma música num dia (para o registro por música). */
export function somarNoDia(d: { segundos: number; musicas: Record<string, number> }, musica: string | null, seg: number) {
  const s = Math.max(0, Math.min(3600, Math.round(seg)))
  const musicas = { ...d.musicas }
  if (musica) musicas[musica] = Math.min(86400, (musicas[musica] ?? 0) + s)
  return { segundos: Math.min(86400, d.segundos + s), musicas }
}
