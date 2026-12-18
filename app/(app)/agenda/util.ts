// Pequenas contas e textos da Agenda (cliente).
import type { Item, Tarefa } from '@/lib/agenda'
import { diaDaSemana } from '@/lib/linguagem'

export const PXH = 48 // pixels por hora (igual ao --pxh do CSS)
export const SEM = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']
export const SEML = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export const dn = (d: string) => Number(d.slice(8, 10))
export const mesDe = (d: string) => MES[Number(d.slice(5, 7)) - 1]
export const hm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const hmC = (m: number) => m % 60 ? hm(m) : `${Math.floor(m / 60)}h`
export const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : ''
/** "Segunda, 15 de dezembro". Tarefa sem data (painel da direita) vira "Sem data" em vez de quebrar a tela. */
export const longo = (d: string | null | undefined) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') ? `${cap(SEML[diaDaSemana(d!)])}, ${dn(d!)} de ${mesDe(d!)}` : 'Sem data'
export const snap = (m: number) => Math.round(m / 15) * 15
export const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
export const estilo = (o: Record<string, string | number>) => o as React.CSSProperties

/** Texto escuro sobre cor clara, branco sobre o resto (como o Google faz). */
export function tinta(cor: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(cor)
  if (!m) return '#fff'
  const n = parseInt(m[1], 16)
  return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 > 165 ? '#1f1f1f' : '#fff'
}

export const ordem = (a: Item, b: Item) => (a.ini ?? -1) - (b.ini ?? -1) || a.titulo.localeCompare(b.titulo)

/** Eventos que se cruzam dividem a largura, como no Google. */
export function colunas(itens: Item[]) {
  const pos = new Map<string, { c: number; n: number }>()
  let grupo: Item[] = [], fimGrupo = -1
  const fim = (i: Item) => Math.max(i.fim ?? 0, (i.ini ?? 0) + 30)
  const fechar = () => { const n = Math.max(...grupo.map(i => pos.get(i.chave)!.c)) + 1; grupo.forEach(i => pos.get(i.chave)!.n = n); grupo = [] }
  for (const i of itens) {
    if (grupo.length && i.ini! >= fimGrupo) fechar()
    const usados = grupo.filter(g => fim(g) > i.ini!).map(g => pos.get(g.chave)!.c)
    let c = 0; while (usados.includes(c)) c++
    pos.set(i.chave, { c, n: 1 }); grupo.push(i); fimGrupo = Math.max(fimGrupo, fim(i))
  }
  if (grupo.length) fechar()
  return pos
}

/** Camada a que o item pertence (liga e desliga no painel da esquerda). */
export function camadaDe(i: Item) {
  if (i.evento) return `g:${i.evento.agenda_id}`
  return ({ tarefa: 'tarefas', aniversario: 'aniversarios', conta: 'contas', casa: 'casa', refeicao: 'refeicoes', treino: 'treino', bilheteria: 'bilheteria', estudo: 'estudos', estudio: 'estudio', evento: 'g:' } as const)[i.tipo]
}

export const NOME_CAMADA: Record<string, string> = {
  tarefas: 'Tarefas', aniversarios: 'Aniversários', treino: 'Treino', contas: 'Contas', casa: 'Casa', refeicoes: 'Refeições', bilheteria: 'Bilheteria', estudos: 'Estudos', estudio: 'Estúdio',
}

/** Os campos que salvarTarefa recebe, a partir de uma tarefa carregada. */
export function dadosDe(t: Tarefa) {
  return { titulo: t.titulo, data: t.data, hora: t.hora, prazo: t.prazo, importante: t.importante, repeticao: t.repeticao, lembrete_min: t.lembrete_min,
    notas: t.notas, anexo_url: t.anexo_url, vinculo: t.vinculo, lista_id: t.lista_id, no_google: t.no_google }
}

export type Ret = { left: number; right: number; top: number; bottom: number }
export const ret = (el: Element): Ret => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }
