// Contas de calendário da Agenda (sem banco): que dias cada visão mostra e o que a página carrega.
// A semana começa no domingo, como no Google. Sem imports com alias: o teste roda com `node lib/agenda-vista.check.ts`.
import { diaDaSemana, somarDias } from './linguagem.ts'

export type Visao = 'dia' | '4dias' | 'semana' | 'mes' | 'prog'
export const VISOES: Visao[] = ['dia', '4dias', 'semana', 'mes', 'prog']
export const DIAS_PROG = 45

export const domingo = (d: string) => somarDias(d, -diaDaSemana(d))
export const primeiroDoMes = (d: string) => `${d.slice(0, 7)}-01`

/** Mês somado (n pode ser negativo); devolve o dia 1. */
export function outroMes(d: string, n: number) {
  const t = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1 + n
  return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}-01`
}

/** Quantos dias a grade mostra (o "4 dias" vira 3 no iPhone). */
export const nDias = (v: Visao, celular: boolean) => v === 'dia' ? 1 : v === '4dias' ? (celular ? 3 : 4) : 7

/** Primeiro e último dia que a visão precisa ter em mãos. */
export function precisa(v: Visao, foco: string, celular = false): [string, string] {
  if (v === 'mes') { const de = domingo(primeiroDoMes(foco)); return [de, somarDias(de, 41)] }
  if (v === 'prog') return [foco, somarDias(foco, DIAS_PROG)]
  const de = v === 'semana' ? domingo(foco) : foco
  return [de, somarDias(de, nDias(v, celular) - 1)]
}

/** O que a página carrega: o mês inteiro do foco e tudo que qualquer visão dele pede. Trocar de visão não volta ao servidor. */
export function faixaCarregada(foco: string): [string, string] {
  const todas = VISOES.map(v => precisa(v, foco))
  return [todas.map(x => x[0]).sort()[0], todas.map(x => x[1]).sort().at(-1)!]
}

/** Um passo para frente ou para trás, do tamanho da visão. */
export function passo(v: Visao, foco: string, n: number, celular = false) {
  if (v === 'mes') return outroMes(foco, n)
  return somarDias(foco, n * (v === 'dia' ? 1 : v === '4dias' ? nDias(v, celular) : v === 'semana' ? 7 : 30))
}
