'use server'
// Estudos · o campo do alto: procura em cursos, aulas e caderno, e lista os cursos para guardar um link colado.
import { usuario } from '@/lib/mundo-banco'

export type AchadoEstudo = { id: string; nome: string; onde: string; ir: string }

export async function buscarEstudos(termo: string): Promise<AchadoEstudo[]> {
  const t = String(termo).trim().slice(0, 60).replace(/[%_\\,()]/g, ' ')
  if (t.length < 2) return []
  const { supabase } = await usuario()
  const [c, a, n, g, p] = await Promise.all([
    supabase.from('estudos_cursos').select('id, titulo').ilike('titulo', `%${t}%`).order('titulo').limit(4),
    supabase.from('estudos_aulas').select('id, titulo, estudos_cursos(titulo)').ilike('titulo', `%${t}%`).order('ordem').limit(8),
    supabase.from('estudos_notas').select('id, aula_id, texto, segundo').ilike('texto', `%${t}%`).order('criado_em', { ascending: false }).limit(4),
    supabase.from('estudos_grifos').select('id, aula_id, fonte_id, pagina, texto, comentario').or(`texto.ilike.%${t}%,comentario.ilike.%${t}%`).order('criado_em', { ascending: false }).limit(4),
    supabase.from('estudos_palavras').select('id, aula_id, palavra, significado, segundo').or(`palavra.ilike.%${t}%,significado.ilike.%${t}%`).order('palavra').limit(4),
  ])
  return [
    ...(c.data ?? []).map(x => ({ id: x.id, nome: x.titulo, onde: 'Curso', ir: `/estudos/curso/${x.id}` })),
    ...(a.data ?? []).map(x => ({ id: x.id, nome: x.titulo, onde: (x.estudos_cursos as unknown as { titulo: string } | null)?.titulo ?? 'Aula', ir: `/estudos/aula/${x.id}` })),
    ...(n.data ?? []).map(x => ({ id: x.id, nome: String(x.texto).slice(0, 110), onde: 'Nota', ir: `/estudos/aula/${x.aula_id}${x.segundo != null ? `?t=${x.segundo}` : ''}` })),
    ...(g.data ?? []).map(x => ({ id: x.id, nome: String(x.texto || x.comentario || 'Grifo').slice(0, 110), onde: `Grifo, p. ${x.pagina}`, ir: `/estudos/aula/${x.aula_id}?pdf=${x.fonte_id}&p=${x.pagina}` })),
    ...(p.data ?? []).filter(x => x.aula_id).map(x => ({ id: x.id, nome: x.palavra, onde: x.significado ? `Palavra: ${x.significado}` : 'Palavra', ir: `/estudos/aula/${x.aula_id}${x.segundo != null ? `?t=${Math.max(0, x.segundo - 4)}` : ''}` })),
  ]
}

export async function cursosParaGuardar(): Promise<{ id: string; titulo: string }[]> {
  const { supabase } = await usuario()
  return (await supabase.from('estudos_cursos').select('id, titulo').order('aberto_em', { ascending: false, nullsFirst: false })).data ?? []
}
