// Estudos · grifos no PDF. Puro (sem rede), para testar com node.
// Posição do grifo: retângulos [x, y, largura, altura] em fração da página, então valem em qualquer zoom e tela.

export const CORES = ['amarelo', 'verde', 'azul', 'rosa'] as const
export type Cor = typeof CORES[number]
export const ehCor = (c: unknown): c is Cor => CORES.includes(c as Cor)
export type Ret = [number, number, number, number]
export type Grifo = { id: string; aula_id: string; fonte_id: string; pagina: number; cor: Cor; rects: Ret[]; texto: string; comentario: string; criado_em: string }

const f = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000

/** Junta os retângulos da seleção que estão na mesma linha e encostados (o navegador devolve um por pedaço de texto). */
export function juntar(rs: number[][]): Ret[] {
  const ord = [...rs].sort((a, b) => a[1] - b[1] || a[0] - b[0])
  const out: Ret[] = []
  for (const r of ord) {
    const u = out[out.length - 1]
    if (u && Math.abs(u[1] - r[1]) < u[3] * 0.5 && r[0] <= u[0] + u[2] + 0.01) {
      const x2 = Math.max(u[0] + u[2], r[0] + r[2]), y2 = Math.max(u[1] + u[3], r[1] + r[3])
      u[1] = Math.min(u[1], r[1]); u[2] = x2 - u[0]; u[3] = y2 - u[1]
    } else out.push([r[0], r[1], r[2], r[3]])
  }
  return out
}

/** O ponto (em fração) cai dentro de algum retângulo do grifo? */
export const dentro = (g: { rects: number[][] }, x: number, y: number) => g.rects.some(([a, b, w, h]) => x >= a && x <= a + w && y >= b && y <= b + h)

/** Confere o que chega do aparelho: só números, dentro da página, sem retângulo vazio; no máximo 200. Nulo se não sobrar nada. */
export function rectsValidos(v: unknown): Ret[] | null {
  if (!Array.isArray(v)) return null
  const out: Ret[] = []
  for (const r of v.slice(0, 200)) {
    if (!Array.isArray(r) || r.length !== 4 || !r.every(n => typeof n === 'number' && Number.isFinite(n))) continue
    const x = f(r[0]), y = f(r[1]), w = f(Math.min(r[2], 1 - x)), h = f(Math.min(r[3], 1 - y))
    if (w > 0 && h > 0) out.push([x, y, w, h])
  }
  return out.length ? out : null
}

/** Página válida de um PDF (1 até o total, se souber). */
export const paginaValida = (n: unknown, total?: number) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && (!total || n <= total) ? n : null

/** Ordem de leitura: página, depois de cima para baixo. */
export const emOrdemDeLeitura = <T extends { pagina: number; rects: number[][] }>(gs: T[]) =>
  [...gs].sort((a, b) => a.pagina - b.pagina || (a.rects[0]?.[1] ?? 0) - (b.rects[0]?.[1] ?? 0) || (a.rects[0]?.[0] ?? 0) - (b.rects[0]?.[0] ?? 0))

/** Caminho de PDF no bucket "estudos": sempre na pasta do usuário. */
export const caminhoPdf = (userId: string, id: string) => `${userId}/${id}.pdf`
export const caminhoDoUsuario = (c: unknown, userId: string): c is string =>
  typeof c === 'string' && new RegExp(`^${userId}/[0-9a-f-]{36}\\.pdf$`, 'i').test(c)
