'use server'
// Estudos (M1), fase E7: banco de questões, simulados e respostas.
// O Gemini só lê notas e grifos do curso (a pedido); o que ele escreve entra como rascunho até você aprovar.
import { geminiJSON } from '@/lib/gemini'
import { tentar, usuario, uuidOuNull } from '@/lib/mundo-banco'
import { corrigir, escolher, lerQuestoesIA, pedidoSimulado, validarQuestao, type QuestaoNova } from '@/lib/estudos-simulado'

const FALTA = 'Falta rodar a migração 0037_estudos_simulados.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudos_|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}
const idOk = (v: unknown, nome = 'curso') => { const id = uuidOuNull(v); if (!id) throw new Error(`Escolha o ${nome}.`); return id }
const linha = (q: QuestaoNova) => ({ tema: q.tema, tipo: q.tipo, enunciado: q.enunciado, opcoes: q.opcoes, resposta: q.resposta, tolerancia: q.tolerancia, explicacao: q.explicacao })

export async function salvarQuestao(cursoId: string, d: Partial<Record<keyof QuestaoNova, unknown>> & { id?: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const q = validarQuestao(d)
    if (d.id) certo(await supabase.from('estudos_questoes').update({ ...linha(q), rascunho: false }).eq('id', idOk(d.id, 'questão')))
    else certo(await supabase.from('estudos_questoes').insert({ ...linha(q), curso_id: idOk(cursoId), origem: 'voce' }))
  })
}

export async function apagarQuestao(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudos_questoes').delete().eq('id', idOk(id, 'questão')))
  })
}

/** Aprova rascunhos do Gemini (um ou todos do curso). */
export async function aprovarQuestoes(cursoId: string, id?: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const q = supabase.from('estudos_questoes').update({ rascunho: false }).eq('curso_id', idOk(cursoId)).eq('rascunho', true)
    certo(await (id ? q.eq('id', idOk(id, 'questão')) : q))
  })
}

/** Quizzes do Trilhas: entram aprovados; a mesma questão (mesmo enunciado) não entra duas vezes. */
export async function importarQuizzes(cursoId: string, questoes: unknown[]) {
  return tentar<{ novas: number; repetidas: number }>(async () => {
    const { supabase } = await usuario()
    const curso = idOk(cursoId)
    const ja = new Set(certo<{ enunciado: string }[]>(await supabase.from('estudos_questoes').select('enunciado').eq('curso_id', curso).limit(5000)).map(q => q.enunciado))
    const novas: QuestaoNova[] = []
    for (const x of questoes.slice(0, 2000)) {
      try { const q = validarQuestao(x as Partial<Record<keyof QuestaoNova, unknown>>); if (!ja.has(q.enunciado)) { ja.add(q.enunciado); novas.push(q) } } catch { /* pula */ }
    }
    for (let i = 0; i < novas.length; i += 200)
      certo(await supabase.from('estudos_questoes').insert(novas.slice(i, i + 200).map(q => ({ ...linha(q), curso_id: curso, origem: 'trilhas' }))))
    return { novas: novas.length, repetidas: questoes.length - novas.length }
  })
}

/** O Gemini escreve questões a partir das suas notas e grifos do curso. Voltam como rascunho. */
export async function gerarQuestoes(cursoId: string) {
  return tentar<{ novas: number }>(async () => {
    const { supabase } = await usuario()
    const curso = idOk(cursoId)
    const [c, notas, grifos] = await Promise.all([
      supabase.from('estudos_cursos').select('titulo').eq('id', curso).single(),
      supabase.from('estudos_notas').select('texto').eq('curso_id', curso).order('criado_em', { ascending: false }).limit(150),
      supabase.from('estudos_grifos').select('texto, comentario').eq('curso_id', curso).order('criado_em', { ascending: false }).limit(150),
    ])
    const trechos = [
      ...(notas.data ?? []).map(n => ({ origem: 'nota', texto: n.texto as string })),
      ...(grifos.data ?? []).map(g => ({ origem: 'grifo', texto: [g.texto, g.comentario].filter(Boolean).join(' · ') })),
    ]
    const qs = lerQuestoesIA(await geminiJSON([{ text: pedidoSimulado(c.data?.titulo ?? 'Curso', trechos) }], 50000, 0.4))
    certo(await supabase.from('estudos_questoes').insert(qs.map(q => ({ ...linha(q), curso_id: curso, origem: 'gemini', rascunho: true }))))
    return { novas: qs.length }
  })
}

/** Cria um simulado: n questões aprovadas (de um tema ou de todos), ou exatamente as que você mandar (refazer as erradas). */
export async function criarSimulado(d: { curso_id: string; n: number; tema: string | null; tempo_min: number | null; ids?: string[]; titulo?: string }) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const curso = idOk(d.curso_id)
    const todas = certo<{ id: string; tema: string | null; rascunho: boolean }[]>(await supabase.from('estudos_questoes').select('id, tema, rascunho').eq('curso_id', curso).limit(5000))
    const validas = new Set(todas.filter(q => !q.rascunho).map(q => q.id))
    const ids = d.ids?.length ? d.ids.filter(id => validas.has(id)).slice(0, 200) : escolher(todas, { n: Math.round(d.n) || 10, tema: d.tema, semente: Date.now() % 2147483647 })
    if (!ids.length) throw new Error('Não há questões aprovadas para esse simulado.')
    const tempo = d.tempo_min && d.tempo_min >= 1 && d.tempo_min <= 600 ? Math.round(d.tempo_min) : null
    const titulo = (d.titulo ?? (d.ids?.length ? 'Refazer as que errei' : d.tema ? `Simulado · ${d.tema}` : 'Simulado')).slice(0, 200)
    return { id: certo<{ id: string }>(await supabase.from('estudos_simulados').insert({ curso_id: curso, titulo, questoes: ids, tempo_min: tempo, total: ids.length }).select('id').single()).id }
  })
}

/** Fecha o simulado: corrige no servidor (não confia no aparelho), guarda as respostas e a nota. Aberta/ensaio vêm com a sua autoavaliação. */
export async function terminarSimulado(id: string, respostas: { questao_id: string; resposta: string; certa?: boolean | null }[], segundos: number) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const s = certo<{ questoes: string[] }>(await supabase.from('estudos_simulados').select('questoes').eq('id', idOk(id, 'simulado')).single())
    const qs = certo<{ id: string; tipo: QuestaoNova['tipo']; resposta: string | null; tolerancia: number | null }[]>(
      await supabase.from('estudos_questoes').select('id, tipo, resposta, tolerancia').in('id', s.questoes))
    const porId = new Map(respostas.map(r => [r.questao_id, r]))
    const linhas = qs.map(q => {
      const r = porId.get(q.id), resp = String(r?.resposta ?? '').slice(0, 20000)
      const auto = corrigir(q, resp)
      return { simulado_id: id, questao_id: q.id, resposta: resp, certa: auto ?? (typeof r?.certa === 'boolean' ? r.certa : null) }
    })
    certo(await supabase.from('estudos_respostas').upsert(linhas, { onConflict: 'simulado_id,questao_id' }))
    certo(await supabase.from('estudos_simulados').update({
      terminado_em: new Date().toISOString(), segundos: Math.max(0, Math.round(segundos) || 0), certas: linhas.filter(l => l.certa).length, total: linhas.length,
    }).eq('id', id))
  })
}

export async function apagarSimulado(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    certo(await supabase.from('estudos_simulados').delete().eq('id', idOk(id, 'simulado')))
  })
}
