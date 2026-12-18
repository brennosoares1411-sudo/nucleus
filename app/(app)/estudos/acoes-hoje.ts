'use server'
// Estudos (M1), fase E6: Para estudar (links guardados), blocos de estudo e "virar tarefa".
import { dataOuNull, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { hojeSP } from '@/lib/linguagem'
import { horaValida, linkDoTexto } from '@/lib/estudos-hoje'
import { salvarAula } from './acoes'
import { concluirTarefa } from '../acoes'

const FALTA = 'Falta rodar a migração 0036_estudos_hoje.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudos_|tarefa_id|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}

/** Guarda um link para estudar depois (o + do Estudos; o Atalho usa /api/atalho/estudar). */
export async function guardarLink(link: string, titulo: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const url = linkDoTexto(link)
    if (!url) throw new Error('Cole um link que comece com https://')
    certo(await supabase.from('estudos_para_estudar').insert({ url, titulo: texto(titulo, 300) }))
  })
}

export async function apagarParaEstudar(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudos_para_estudar').delete().eq('id', id))
  })
}

/** Encaixa o link num curso: vira a última aula dele (o título do YouTube vem sozinho) e sai de "Para estudar". */
export async function encaixar(id: string, cursoId: string) {
  return tentar<{ aula: string }>(async () => {
    const { supabase } = await usuario()
    const item = certo<{ url: string; titulo: string | null }>(await supabase.from('estudos_para_estudar').select('url, titulo').eq('id', id).single())
    const r = await salvarAula({ curso_id: cursoId, modulo_id: '', titulo: item.titulo ?? '', texto: '', requisitos: [], link: item.url, professor: '', duracaoMin: null })
    if (r.erro || !r.id) throw new Error(r.erro ?? 'Não deu para criar a aula.')
    certo(await supabase.from('estudos_para_estudar').delete().eq('id', id))
    return { aula: r.id }
  })
}

/** Planeja um bloco de estudo: aparece na Agenda e, com hora, vira aviso no push na hora marcada. */
export async function planejarBloco(d: { curso_id: string; data: string; hora: string; minutos: number }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const curso = uuidOuNull(d.curso_id), data = dataOuNull(d.data)
    if (!curso || !data) throw new Error('Escolha o curso e o dia.')
    const minutos = Math.round(Number(d.minutos))
    if (!(minutos >= 5 && minutos <= 600)) throw new Error('Duração entre 5 min e 10 h.')
    certo(await supabase.from('estudos_blocos').insert({ curso_id: curso, data, hora: horaValida(d.hora), minutos }))
  })
}

export async function apagarBloco(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudos_blocos').delete().eq('id', id))
  })
}

/** "Virar tarefa": a aula vira uma tarefa de hoje nas Tarefas; concluir a aula conclui a tarefa. */
export async function virarTarefa(aulaId: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const a = certo<{ titulo: string; tarefa_id: string | null; estudos_cursos: { titulo: string } | null }>(
      await supabase.from('estudos_aulas').select('titulo, tarefa_id, estudos_cursos(titulo)').eq('id', aulaId).single())
    if (a.tarefa_id) {
      const t = await supabase.from('tarefas').select('id').eq('id', a.tarefa_id).maybeSingle()
      if (t.data) throw new Error('Esta aula já é uma tarefa.')
    }
    const t = certo<{ id: string }>(await supabase.from('tarefas').insert({
      titulo: `Estudar: ${a.titulo}`.slice(0, 300), data: hojeSP().data, importante: false, no_google: false,
      notas: `${a.estudos_cursos?.titulo ?? 'Estudos'} · /estudos/aula/${aulaId}`,
    }).select('id').single())
    certo(await supabase.from('estudos_aulas').update({ tarefa_id: t.id }).eq('id', aulaId))
  })
}

/** Depois de concluir (ou reabrir) a aula: a tarefa ligada acompanha. Sem a migração 0036, não faz nada. */
export async function acompanharTarefa(aulaId: string, feita: boolean) {
  try {
    const { supabase } = await usuario()
    const r = await supabase.from('estudos_aulas').select('tarefa_id').eq('id', aulaId).maybeSingle()
    const id = r.data?.tarefa_id as string | null | undefined
    if (!id) return
    const t = await supabase.from('tarefas').select('concluida_em').eq('id', id).maybeSingle()
    if (t.data && Boolean(t.data.concluida_em) !== feita) await concluirTarefa(id, feita)
  } catch { /* a aula já foi concluída; a tarefa fica como está */ }
}
