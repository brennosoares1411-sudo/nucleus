// Montar treino (tela interativa): a semana em blocos, os músculos e os exercícios escolhidos viram o mesmo
// pedido de sempre para a IA (PrefTreino). Também move exercícios no plano que volta. Sem alias: node lib/treino-montar.check.ts.
import type { Plano, PrefTreino } from './treino-ia.ts'
import { NOME_ZONA, ZONAS, type Zona } from './treino.ts'

export type Bloco = { id: string; nome: string; foco: string; cor: string }
export const BLOCOS: Bloco[] = [
  { id: 'peito', nome: 'Peito e tríceps', foco: 'peito, ombro e tríceps', cor: '#ff6d4d' },
  { id: 'costas', nome: 'Costas e bíceps', foco: 'costas, bíceps e ombro posterior', cor: '#4a6fd4' },
  { id: 'pernas', nome: 'Pernas', foco: 'perna completa e abdômen', cor: '#3d9a5a' },
  { id: 'ombros', nome: 'Ombros e abdômen', foco: 'ombros e abdômen', cor: '#f2b53c' },
  { id: 'superior', nome: 'Superiores', foco: 'peito, costas, ombros e braços', cor: '#c2557a' },
  { id: 'inferior', nome: 'Inferiores', foco: 'quadríceps, posteriores, glúteos e panturrilha', cor: '#2f8f8f' },
  { id: 'empurrar', nome: 'Empurrar', foco: 'peito, ombros e tríceps (empurrar)', cor: '#e0703a' },
  { id: 'puxar', nome: 'Puxar', foco: 'costas, bíceps e posterior de ombro (puxar)', cor: '#5a63c9' },
  { id: 'corpo', nome: 'Corpo todo', foco: 'corpo inteiro', cor: '#8a5cc7' },
  { id: 'cardio', nome: 'Só cardio', foco: 'cardio', cor: '#6fb7c9' },
]
export const blocoDe = (id: string | null | undefined) => BLOCOS.find(b => b.id === id) ?? null

/** Segunda a domingo (0 = segunda). null = descanso. */
export type Semana = { dias: (string | null)[]; cardio: boolean[] }
export const SEMANA_VAZIA: Semana = { dias: Array(7).fill(null), cardio: Array(7).fill(false) }
export const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

export const MODELOS: { nome: string; dias: (string | null)[] }[] = [
  { nome: 'ABC', dias: ['peito', 'costas', 'pernas', null, 'peito', 'costas', null] },
  { nome: 'ABCD', dias: ['peito', 'costas', null, 'pernas', 'ombros', null, null] },
  { nome: 'Superior / Inferior', dias: ['superior', 'inferior', null, 'superior', 'inferior', null, null] },
  { nome: 'Empurrar / Puxar / Pernas', dias: ['empurrar', 'puxar', 'pernas', null, 'empurrar', 'puxar', null] },
  { nome: 'Corpo todo 3x', dias: ['corpo', null, 'corpo', null, 'corpo', null, null] },
]

export type EstadoMusculo = 'priorizar' | 'poupar' | 'dor'
export const CICLO: (EstadoMusculo | null)[] = [null, 'priorizar', 'poupar', 'dor']
export type Montar = { semana: Semana; musculos: Partial<Record<Zona, EstadoMusculo>>; gosta: string[]; nao_gosta: string[]; cardioMin: number }
export const MONTAR_VAZIO: Montar = { semana: { dias: [...MODELOS[0].dias], cardio: Array(7).fill(false) }, musculos: {}, gosta: [], nao_gosta: [], cardioMin: 20 }

/** Lê o que ficou salvo, descartando o que não faz sentido. */
export function lerMontar(v: unknown): Montar {
  const o = (v ?? {}) as Partial<Montar>
  const dias = Array.isArray(o.semana?.dias) && o.semana.dias.length === 7 ? o.semana.dias.map(d => blocoDe(d) ? d : null) : MONTAR_VAZIO.semana.dias
  const cardio = Array.isArray(o.semana?.cardio) && o.semana.cardio.length === 7 ? o.semana.cardio.map(Boolean) : MONTAR_VAZIO.semana.cardio
  const musculos = Object.fromEntries(Object.entries(o.musculos ?? {}).filter(([z, e]) => (ZONAS as readonly string[]).includes(z) && CICLO.includes(e as EstadoMusculo)))
  const lista = (x: unknown) => Array.isArray(x) ? [...new Set(x.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim().slice(0, 80)))].slice(0, 30) : []
  return { semana: { dias, cardio }, musculos, gosta: lista(o.gosta), nao_gosta: lista(o.nao_gosta), cardioMin: Math.min(60, Math.max(5, Number(o.cardioMin) || 20)) }
}

/** Blocos diferentes na ordem da semana viram letras: A, B, C... */
export function letras(s: Semana) {
  const vistos: string[] = []
  for (const d of s.dias) if (d && d !== 'cardio' && !vistos.includes(d)) vistos.push(d)
  return vistos.map((id, i) => ({ letra: String.fromCharCode(65 + i), bloco: blocoDe(id)! }))
}

/** As escolhas da tela → os campos do pedido de sempre. */
export function paraPref(m: Montar, base: PrefTreino): PrefTreino {
  const ls = letras(m.semana)
  const treinos = m.semana.dias.filter(d => d && d !== 'cardio').length
  const comCardio = DIAS_SEMANA.filter((_, i) => m.semana.cardio[i] || m.semana.dias[i] === 'cardio')
  const so = (e: EstadoMusculo) => ZONAS.filter(z => m.musculos[z] === e).map(z => NOME_ZONA[z].toLowerCase())
  const pri = so('priorizar'), pou = so('poupar'), dor = so('dor')
  const extra = base.lesoes.replace(/^Dor ou desconforto em: [^.]*\.\s*/, '').trim()
  return {
    ...base,
    dias: String(Math.max(1, treinos)),
    divisao: ls.map(l => `${l.letra}: ${l.bloco.foco}`).join(' · '),
    cardio: comCardio.length ? `${m.cardioMin} min de cardio em: ${comCardio.join(', ')}` : '',
    prioridade: [pri.length && `priorizar ${pri.join(', ')}`, pou.length && `poupar ${pou.join(', ')}`].filter(Boolean).join('; '),
    lesoes: [dor.length ? `Dor ou desconforto em: ${dor.join(', ')}.` : '', extra].filter(Boolean).join(' '),
    gosta: m.gosta.join(', '), nao_gosta: m.nao_gosta.join(', '),
  }
}

// ---------- Mexer no plano que a IA devolveu ----------
export type Pos = { r: number; i: number }
/** Move um exercício para outra posição (mesma rotina ou outra). `para.i` é o índice de inserção antes de tirar. */
export function moverEx(p: Plano, de: Pos, para: Pos): Plano {
  const rotinas = p.rotinas.map(r => ({ ...r, exercicios: [...r.exercicios] }))
  const ex = rotinas[de.r]?.exercicios[de.i]
  if (!ex || !rotinas[para.r]) return p
  rotinas[de.r].exercicios.splice(de.i, 1)
  const i = de.r === para.r && para.i > de.i ? para.i - 1 : para.i
  rotinas[para.r].exercicios.splice(Math.max(0, Math.min(i, rotinas[para.r].exercicios.length)), 0, ex)
  return { ...p, rotinas }
}
export const mudarEx = (p: Plano, at: Pos, d: Partial<Plano['rotinas'][number]['exercicios'][number]>): Plano =>
  ({ ...p, rotinas: p.rotinas.map((r, k) => k !== at.r ? r : { ...r, exercicios: r.exercicios.map((e, j) => j === at.i ? { ...e, ...d } : e) }) })
export const tirarEx = (p: Plano, at: Pos): Plano =>
  ({ ...p, rotinas: p.rotinas.map((r, k) => k !== at.r ? r : { ...r, exercicios: r.exercicios.filter((_, j) => j !== at.i) }) })

/** Minutos estimados de uma rotina: séries × (40 s de execução + descanso), cardio pelo tempo. */
export const minutosDe = (r: Plano['rotinas'][number]) => Math.round(r.exercicios.reduce((t, e) => t + (e.minutos ?? e.series * (40 + e.descanso_s) / 60), 0))
