// M18 Sala de teclado · T5: gravação do mês (uma por música por mês, a mais nova vale) e o A/B.
// Testes: node lib/teclado-gravacao.check.ts
export type Gravacao = { id: string; fita_id: string; mes: string; duracao: number | null; nota: string | null; criada_em: string }

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** "2026-12-18" → "2026-12-01". */
export const mesDe = (iso: string) => iso.slice(0, 7) + '-01'
/** "2026-12-01" → "dez/2026". */
export const nomeMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1] ?? '?'}/${mes.slice(0, 4)}`
export const nomeMesLongo = (mes: string) => new Date(mes + 'T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })
export const tituloGravacao = (musica: string, mes: string) => `Teclado · ${musica} · ${nomeMes(mes)}`.slice(0, 120)

/** Uma por mês: fica a mais nova de cada mês, do mês mais antigo ao mais novo. */
export function porMes(gs: Gravacao[]): Gravacao[] {
  const m = new Map<string, Gravacao>()
  for (const g of gs) { const a = m.get(g.mes); if (!a || g.criada_em > a.criada_em) m.set(g.mes, g) }
  return [...m.values()].sort((a, b) => a.mes.localeCompare(b.mes))
}

/** Falta gravar este mês? */
export const faltaGravar = (gs: Gravacao[], hoje: string) => !gs.some(g => g.mes === mesDe(hoje))

/** O A/B: a primeira contra a mais recente (precisa de duas). */
export function parAB(gs: Gravacao[]): [Gravacao, Gravacao] | null {
  const ms = porMes(gs)
  return ms.length >= 2 ? [ms[0], ms[ms.length - 1]] : null
}

/** Trocar A↔B no mesmo ponto: o mesmo segundo, sem passar do fim da outra. */
export const pontoNaTroca = (t: number, durOutra: number | null) => Math.max(0, durOutra && isFinite(durOutra) ? Math.min(t, durOutra - 0.05) : t)
