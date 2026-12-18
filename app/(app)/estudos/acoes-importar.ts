'use server'
// Estudos (M1), fase E3: importar do app Trilhas. A tela converte os arquivos no aparelho e manda em partes:
// o curso (com fases e módulos), as aulas com as fontes em lotes e, no fim, o progresso. Nada é duplicado: a origem marca o curso.
import { revalidatePath } from 'next/cache'
import { apagarArquivos, arquivosDe } from '@/lib/estudos-arquivos'
import type { AulaImp, CursoImp, ProgressoImp } from '@/lib/estudos-importar'
import { usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar no Supabase a migração 0031 (ou a 0032/0033) do Estudos.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudos_|does not exist|schema cache/.test(r.error.message) ? FALTA : /ref_check/.test(r.error.message) ? 'Falta rodar a migração 0033_estudos_ref.sql no Supabase.' : r.error.message)
  return r.data as T
}
async function rodar<T extends object>(f: () => Promise<T>): Promise<{ erro?: string } & Partial<T>> {
  try { return (await f()) as Partial<T> } catch (e) { return { erro: (e as Error).message } as { erro?: string } & Partial<T> }
}

/** Cursos que já vieram do Trilhas (pela origem). */
export async function jaImportados() {
  return rodar(async () => {
    const { supabase } = await usuario()
    return { origens: certo<{ origem: string }[]>(await supabase.from('estudos_cursos').select('origem').like('origem', 'trilhas:%')).map(c => c.origem) }
  })
}

/** Cria o curso com fases e módulos. Já existe: sem substituir, para; substituindo, apaga o antigo (com aulas, notas e progresso). */
export async function importarCurso(c: Omit<CursoImp, 'aulas'>, substituir: boolean) {
  return rodar(async () => {
    const { supabase } = await usuario()
    if (!/^(trilhas|telegram):/.test(c.origem)) throw new Error('Origem inválida.')
    const antigos = certo<{ id: string }[]>(await supabase.from('estudos_cursos').select('id').eq('origem', c.origem))
    if (antigos.length && !substituir) return { existe: true as const }
    if (antigos.length) certo(await supabase.from('estudos_cursos').delete().in('id', antigos.map(a => a.id)))
    const curso = certo<{ id: string }>(await supabase.from('estudos_cursos').insert({ titulo: c.titulo.slice(0, 200), descricao: c.descricao?.slice(0, 2000) ?? null, tipo: 'videoaulas', matiz: c.matiz, origem: c.origem }).select('id').single())
    const fases: Record<string, string> = {}, modulos: Record<string, string> = {}
    if (c.fases.length) {
      const fs = certo<{ id: string; ordem: number }[]>(await supabase.from('estudos_fases').insert(c.fases.map((f, i) => ({ curso_id: curso.id, ordem: i, titulo: f.titulo, porque: f.porque }))).select('id, ordem'))
      for (const f of fs) fases[c.fases[f.ordem].chave] = f.id
    }
    if (c.modulos.length) {
      const ms = certo<{ id: string; ordem: number }[]>(await supabase.from('estudos_modulos').insert(c.modulos.map((m, i) => ({ curso_id: curso.id, ordem: i, titulo: m.titulo, fase_id: m.fase ? fases[m.fase] ?? null : null }))).select('id, ordem'))
      for (const m of ms) modulos[c.modulos[m.ordem].chave] = m.id
    }
    return { id: curso.id, modulos }
  })
}

/** Um lote de aulas (com as fontes). Devolve os ids na mesma ordem, para o progresso achar cada aula pela chave. */
export async function importarAulas(cursoId: string, inicio: number, aulas: (Omit<AulaImp, 'modulo'> & { modulo_id: string | null })[]) {
  return rodar(async () => {
    const { supabase } = await usuario()
    if (!uuidOuNull(cursoId) || aulas.length > 500) throw new Error('Lote inválido.')
    const ids = certo<{ id: string; ordem: number }[]>(await supabase.from('estudos_aulas').insert(aulas.map((a, i) => ({
      curso_id: cursoId, modulo_id: uuidOuNull(a.modulo_id), ordem: inicio + i, titulo: a.titulo.slice(0, 200), texto: a.texto?.slice(0, 100000) ?? null,
    }))).select('id, ordem'))
    if (ids.length !== aulas.length) throw new Error('O banco não devolveu todas as aulas; tente de novo.')
    ids.sort((a, b) => a.ordem - b.ordem)
    const ordemCerta = ids.every((x, i) => x.ordem === inicio + i)
    if (!ordemCerta) throw new Error('As aulas voltaram fora de ordem; tente de novo.')
    const fontes = aulas.flatMap((a, i) => a.fontes.map((f, k) => ({ aula_id: ids[i].id, ordem: k, tipo: f.tipo, professor: f.professor, titulo: f.titulo, url: f.url, ref: f.ref, duracao: f.duracao, paginas: f.paginas })))
    for (let i = 0; i < fontes.length; i += 1000) certo(await supabase.from('estudos_fontes').insert(fontes.slice(i, i + 1000)))
    return { ids: ids.map(x => x.id) }
  })
}

type ProgressoCurso = { feitas: string[]; notas: ProgressoImp['notas']; marcas: ProgressoImp['marcas']; palavras: ProgressoImp['palavras']; aberto: boolean }

/** Concluídas, notas, notas no minuto e palavras de um curso, com as chaves "matéria/aula" já trocadas pelos ids. */
export async function importarProgresso(cursoId: string, idDe: Record<string, string>, p: ProgressoCurso, dia: string | null) {
  return rodar(async () => {
    const { supabase } = await usuario()
    const id = (k: string) => uuidOuNull(idDe[k])
    const feitas = p.feitas.map(id).filter(Boolean) as string[]
    const em = dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? `${dia}T15:00:00Z` : new Date().toISOString()
    for (let i = 0; i < feitas.length; i += 300) certo(await supabase.from('estudos_aulas').update({ concluida_em: em }).in('id', feitas.slice(i, i + 300)))
    // O vídeo da marca/palavra (id do Telegram ou do YouTube) → a fonte daquela aula.
    const aulasComVideo = [...new Set([...p.marcas, ...p.palavras].filter(x => x.ref).map(x => id(x.chave)).filter(Boolean) as string[])]
    const fonte = new Map<string, string>()
    for (let i = 0; i < aulasComVideo.length; i += 300) {
      for (const f of certo<{ id: string; aula_id: string; ref: string | null }[]>(await supabase.from('estudos_fontes').select('id, aula_id, ref').in('aula_id', aulasComVideo.slice(i, i + 300)))) if (f.ref) fonte.set(`${f.aula_id}|${f.ref}`, f.id)
    }
    const fonteDe = (k: string, ref: string | null) => ref ? fonte.get(`${id(k)}|${ref}`) ?? null : null
    const notas = [
      ...p.notas.filter(n => id(n.chave)).map(n => ({ curso_id: cursoId, aula_id: id(n.chave), texto: n.texto, segundo: null, fonte_id: null })),
      ...p.marcas.filter(n => id(n.chave)).map(n => ({ curso_id: cursoId, aula_id: id(n.chave), texto: n.texto, segundo: n.segundo, fonte_id: fonteDe(n.chave, n.ref) })),
    ]
    for (let i = 0; i < notas.length; i += 500) certo(await supabase.from('estudos_notas').insert(notas.slice(i, i + 500)))
    const palavras = p.palavras.filter(w => id(w.chave)).map(w => ({ curso_id: cursoId, aula_id: id(w.chave), palavra: w.palavra, significado: w.significado, segundo: w.segundo, fonte_id: fonteDe(w.chave, w.ref) }))
    for (let i = 0; i < palavras.length; i += 500) certo(await supabase.from('estudos_palavras').insert(palavras.slice(i, i + 500)))
    if (p.aberto) certo(await supabase.from('estudos_cursos').update({ aberto_em: new Date().toISOString() }).eq('id', cursoId))
    return { feitas: feitas.length, notas: notas.length, palavras: palavras.length }
  })
}

/** Curso que falhou no meio: apaga o que entrou, para tentar de novo sem duplicar. */
export async function desfazerCurso(cursoId: string) {
  return rodar(async () => {
    const { supabase } = await usuario()
    const pdfs = await arquivosDe(supabase, 'curso', cursoId)
    certo(await supabase.from('estudos_cursos').delete().eq('id', cursoId))
    await apagarArquivos(supabase, pdfs)
    return {}
  })
}

export async function fimImportacao() { revalidatePath('/', 'layout') }
