// Estudos: leitura do banco para as páginas (cursos com progresso, um curso inteiro, uma aula).
import { supabaseServidor } from '@/lib/supabase/server'
import { lerTudo } from '@/lib/mundo-banco'
import { duracaoAula, emOrdem, progresso, proximaAula, segundosEstudados, sequencia, type Aula, type Fase, type Fonte, type Modulo, type TipoCurso } from '@/lib/estudos'

export type Curso = { id: string; titulo: string; descricao: string | null; tipo: TipoCurso; idioma: string | null; matiz: number; origem: string | null; aberto_em: string | null; criado_em: string }
export type CursoResumo = Curso & { feitas: number; total: number; pct: number; segundos: number; feitosSeg: number; fases: number }
export type Continuar = { aula: { id: string; titulo: string; posicao: number; ordem: number }; curso: { id: string; titulo: string; matiz: number }; modulo: string | null; dur: number; n: number; de: number }

type AulaLeve = { id: string; curso_id: string; modulo_id: string | null; ordem: number; titulo: string; concluida_em: string | null; posicao: number }
type FonteLeve = { aula_id: string; duracao: number | null; professor: string | null }

const FALTA = /estudos_|does not exist|schema cache/

/** Meu aprendizado: cursos com progresso, horas, sequência e a aula para continuar. */
export async function lerInicio(hoje: string) {
  const supabase = await supabaseServidor()
  const c = await supabase.from('estudos_cursos').select('*').order('criado_em')
  if (c.error) return { pronto: !FALTA.test(c.error.message), erro: c.error.message, cursos: [] as CursoResumo[], continuar: null, sequencia: 0, segundos: 0, aulasFeitas: 0 }
  const cursos = (c.data ?? []) as Curso[]
  const [aulas, fontes, modulos, fases] = await Promise.all([
    lerTudo<AulaLeve>((de, ate) => supabase.from('estudos_aulas').select('id, curso_id, modulo_id, ordem, titulo, concluida_em, posicao').order('id').range(de, ate)),
    lerTudo<FonteLeve>((de, ate) => supabase.from('estudos_fontes').select('aula_id, duracao, professor').order('id').range(de, ate)),
    lerTudo<Pick<Modulo, 'id' | 'ordem' | 'fase_id' | 'titulo'> & { curso_id: string }>((de, ate) => supabase.from('estudos_modulos').select('id, curso_id, ordem, fase_id, titulo').order('id').range(de, ate)),
    lerTudo<{ id: string; curso_id: string; ordem: number }>((de, ate) => supabase.from('estudos_fases').select('id, curso_id, ordem').order('id').range(de, ate)),
  ])
  const fontesDe = new Map<string, FonteLeve[]>()
  for (const f of fontes) fontesDe.set(f.aula_id, [...(fontesDe.get(f.aula_id) ?? []), f])
  const dur = new Map<string, number>()
  for (const [id, fs] of fontesDe) dur.set(id, duracaoAula({ fontes: fs }))
  const comDur = aulas.map(a => ({ ...a, fontes: [{ duracao: dur.get(a.id) ?? 0 }] }))
  const porCurso = new Map<string, typeof comDur>()
  for (const a of comDur) porCurso.set(a.curso_id, [...(porCurso.get(a.curso_id) ?? []), a])

  const resumos: CursoResumo[] = cursos.map(k => {
    const as = porCurso.get(k.id) ?? []
    return { ...k, ...progresso(as), segundos: as.reduce((t, a) => t + duracaoAula(a), 0), feitosSeg: segundosEstudados(as), fases: fases.filter(f => f.curso_id === k.id).length }
  })

  // Continuar: o último curso aberto (ou o último com aula concluída), na próxima aula dele.
  const ultimaFeita = (id: string) => (porCurso.get(id) ?? []).reduce((m, a) => a.concluida_em && a.concluida_em > m ? a.concluida_em : m, '')
  const vez = (k: Curso) => [k.aberto_em ?? '', ultimaFeita(k.id)].sort().at(-1)!
  const atual = cursos.filter(k => vez(k)).sort((a, b) => vez(b).localeCompare(vez(a)))[0]
  let continuar: Continuar | null = null
  if (atual) {
    const ord = emOrdem(porCurso.get(atual.id) ?? [], modulos.filter(m => m.curso_id === atual.id), fases.filter(f => f.curso_id === atual.id))
    const prox = proximaAula(ord)
    if (prox) continuar = { aula: { id: prox.id, titulo: prox.titulo, posicao: prox.posicao, ordem: prox.ordem }, curso: { id: atual.id, titulo: atual.titulo, matiz: atual.matiz },
      modulo: modulos.find(m => m.id === prox.modulo_id)?.titulo ?? null, dur: dur.get(prox.id) ?? 0, n: ord.indexOf(prox) + 1, de: ord.length }
  }
  const feitas = aulas.filter(a => a.concluida_em)
  return { pronto: true, erro: null, cursos: resumos, continuar, sequencia: sequencia(feitas.map(a => a.concluida_em!), hoje), segundos: segundosEstudados(comDur), aulasFeitas: feitas.length }
}

export type CursoCompleto = { curso: Curso; fases: Fase[]; modulos: Modulo[]; aulas: (Aula & { texto: string | null })[] }

/** Um curso inteiro, com as aulas em ordem de estudo e as fontes de cada uma. */
export async function lerCurso(id: string): Promise<CursoCompleto | null> {
  const supabase = await supabaseServidor()
  const c = await supabase.from('estudos_cursos').select('*').eq('id', id).maybeSingle()
  if (c.error || !c.data) return null
  const [fases, modulos, aulas] = await Promise.all([
    supabase.from('estudos_fases').select('id, ordem, titulo, porque').eq('curso_id', id).order('ordem'),
    supabase.from('estudos_modulos').select('id, fase_id, ordem, titulo').eq('curso_id', id).order('ordem'),
    lerTudo<Omit<Aula, 'fontes'> & { texto: string | null }>((de, ate) => supabase.from('estudos_aulas').select('id, curso_id, modulo_id, ordem, titulo, texto, requisitos, concluida_em, posicao, fonte_id').eq('curso_id', id).order('ordem').range(de, ate)),
  ])
  const ids = aulas.map(a => a.id)
  const fontes: (Fonte & { aula_id: string })[] = []
  for (let i = 0; i < ids.length; i += 300) fontes.push(...await lerTudo<Fonte & { aula_id: string }>((de, ate) => supabase.from('estudos_fontes').select('id, aula_id, ordem, tipo, professor, titulo, url, ref, duracao, paginas').in('aula_id', ids.slice(i, i + 300)).order('ordem').range(de, ate)))
  const porAula = new Map<string, Fonte[]>()
  for (const f of fontes) porAula.set(f.aula_id, [...(porAula.get(f.aula_id) ?? []), f])
  const fs = (fases.data ?? []) as Fase[], ms = (modulos.data ?? []) as Modulo[]
  return { curso: c.data as Curso, fases: fs, modulos: ms, aulas: emOrdem(aulas.map(a => ({ ...a, fontes: porAula.get(a.id) ?? [] })), ms, fs) }
}

/** O curso de uma aula. */
export async function cursoDaAula(aulaId: string) {
  const supabase = await supabaseServidor()
  const r = await supabase.from('estudos_aulas').select('curso_id').eq('id', aulaId).maybeSingle()
  return (r.data?.curso_id as string | undefined) ?? null
}

export type Nota = { id: string; aula_id: string; fonte_id: string | null; segundo: number | null; texto: string; da_ia: boolean; criado_em: string }
export type Palavra = { id: string; aula_id: string | null; fonte_id: string | null; segundo: number | null; palavra: string; significado: string | null; frase: string | null; criado_em: string }
export type NotasDaAula = { pronto: boolean; notas: Nota[]; palavras: Palavra[] }

/** Notas e palavras de uma aula. Sem a migração 0032, volta vazio com pronto = false. */
export async function lerNotasDaAula(aulaId: string): Promise<NotasDaAula> {
  const supabase = await supabaseServidor()
  const [n, p] = await Promise.all([
    supabase.from('estudos_notas').select('id, aula_id, fonte_id, segundo, texto, da_ia, criado_em').eq('aula_id', aulaId).order('criado_em'),
    supabase.from('estudos_palavras').select('id, aula_id, fonte_id, segundo, palavra, significado, frase, criado_em').eq('aula_id', aulaId).order('criado_em'),
  ])
  if (n.error || p.error) return { pronto: false, notas: [], palavras: [] }
  return { pronto: true, notas: (n.data ?? []) as Nota[], palavras: (p.data ?? []) as Palavra[] }
}

export type Anotacoes = { pronto: boolean; cursos: { id: string; titulo: string; matiz: number; idioma: string | null }[]; aulas: { id: string; curso_id: string; titulo: string; ordem: number }[]; notas: (Nota & { curso_id: string })[]; palavras: (Palavra & { curso_id: string })[] }

/** Todas as notas e palavras, de todos os cursos (página Anotações). */
export async function lerAnotacoes(): Promise<Anotacoes> {
  const supabase = await supabaseServidor()
  const [n, p] = await Promise.all([
    lerTudo<Nota & { curso_id: string }>((de, ate) => supabase.from('estudos_notas').select('id, curso_id, aula_id, fonte_id, segundo, texto, da_ia, criado_em').order('criado_em', { ascending: false }).range(de, ate)).catch(() => null),
    lerTudo<Palavra & { curso_id: string }>((de, ate) => supabase.from('estudos_palavras').select('id, curso_id, aula_id, fonte_id, segundo, palavra, significado, frase, criado_em').order('criado_em', { ascending: false }).range(de, ate)).catch(() => null),
  ])
  if (!n || !p) return { pronto: false, cursos: [], aulas: [], notas: [], palavras: [] }
  const ids = [...new Set([...n.map(x => x.aula_id), ...p.map(x => x.aula_id)].filter(Boolean) as string[])]
  const aulas: Anotacoes['aulas'] = []
  for (let i = 0; i < ids.length; i += 300) aulas.push(...((await supabase.from('estudos_aulas').select('id, curso_id, titulo, ordem').in('id', ids.slice(i, i + 300))).data ?? []) as Anotacoes['aulas'])
  const cursos = ((await supabase.from('estudos_cursos').select('id, titulo, matiz, idioma').order('titulo')).data ?? []) as Anotacoes['cursos']
  return { pronto: true, cursos, aulas, notas: n, palavras: p }
}
