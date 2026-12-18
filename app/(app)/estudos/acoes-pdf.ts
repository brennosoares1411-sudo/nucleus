'use server'
// Estudos (M1), fase E4: o PDF dentro da aula. O arquivo vai do aparelho direto para o bucket "estudos" (link de envio
// de uso único), sem passar pela Vercel; os grifos e a página guardam sem recarregar a tela.
import { geminiJSON } from '@/lib/gemini'
import { lerTexto, pedidoExplicar, pedidoQuestoes } from '@/lib/estudos-ia'
import { caminhoDoUsuario, caminhoPdf, ehCor, paginaValida, rectsValidos } from '@/lib/estudos-grifos'
import { apagarArquivos } from '@/lib/estudos-arquivos'
import { tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar a migração 0034_estudos_pdf.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudos_grifos|arquivo|ultima_pagina|does not exist|schema cache|[Bb]ucket not found/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}
const semRevalidar = async <T extends object>(f: () => Promise<T>): Promise<T & { erro?: string }> => {
  try { return await f() } catch (e) { return { erro: (e as Error).message } as T & { erro?: string } }
}

/** Link de envio de uso único para um PDF novo, na pasta do usuário. */
export async function prepararEnvio() {
  return semRevalidar(async () => {
    const { supabase, userId } = await usuario()
    const caminho = caminhoPdf(userId, crypto.randomUUID())
    const d = certo<{ token: string }>(await supabase.storage.from('estudos').createSignedUploadUrl(caminho))
    return { caminho, token: d.token }
  })
}

/** Põe o PDF enviado numa fonte (que já existe) ou cria a fonte PDF na aula. Apaga o arquivo que a fonte tinha antes. */
export async function anexarPdf(d: { caminho: string; fonte_id?: string; aula_id?: string; titulo?: string }) {
  return tentar<{ id: string }>(async () => {
    const { supabase, userId } = await usuario()
    if (!caminhoDoUsuario(d.caminho, userId)) throw new Error('Arquivo inválido.')
    const fonteId = uuidOuNull(d.fonte_id)
    if (fonteId) {
      const f = certo<{ arquivo: string | null; tipo: string }>(await supabase.from('estudos_fontes').select('arquivo, tipo').eq('id', fonteId).single())
      if (f.tipo !== 'pdf') throw new Error('Essa fonte não é PDF.')
      certo(await supabase.from('estudos_fontes').update({ arquivo: d.caminho, ultima_pagina: null }).eq('id', fonteId))
      if (f.arquivo && f.arquivo !== d.caminho) await apagarArquivos(supabase, [f.arquivo])
      return { id: fonteId }
    }
    const aulaId = uuidOuNull(d.aula_id)
    if (!aulaId) throw new Error('Aula desconhecida.')
    const n = (await supabase.from('estudos_fontes').select('id', { count: 'exact', head: true }).eq('aula_id', aulaId)).count ?? 0
    return certo<{ id: string }>(await supabase.from('estudos_fontes').insert({ aula_id: aulaId, tipo: 'pdf', titulo: texto(d.titulo, 300), arquivo: d.caminho, ordem: n }).select('id').single())
  })
}

/** Tira o arquivo da fonte (a fonte e os grifos ficam; o caminho no PC, se houver, também). */
export async function tirarPdf(fonteId: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const f = certo<{ arquivo: string | null }>(await supabase.from('estudos_fontes').select('arquivo').eq('id', fonteId).single())
    certo(await supabase.from('estudos_fontes').update({ arquivo: null }).eq('id', fonteId))
    if (f.arquivo) await apagarArquivos(supabase, [f.arquivo])
  })
}

/** Onde você parou de ler (sem recarregar a tela). */
export async function guardarPagina(fonteId: string, pagina: number) {
  return semRevalidar(async () => {
    const n = paginaValida(pagina)
    if (!n || !uuidOuNull(fonteId)) return {}
    const { supabase } = await usuario()
    certo(await supabase.from('estudos_fontes').update({ ultima_pagina: n }).eq('id', fonteId))
    return {}
  })
}

/** Cria ou altera um grifo. O id vem do aparelho, para a tela não esperar o banco. */
export async function salvarGrifo(g: { id: string; fonte_id: string; pagina: number; cor: string; rects?: unknown; texto?: string; comentario?: string; novo: boolean }) {
  return semRevalidar(async () => {
    const { supabase } = await usuario()
    const id = uuidOuNull(g.id)
    if (!id) throw new Error('Grifo inválido.')
    const cor = ehCor(g.cor) ? g.cor : 'amarelo'
    const comentario = (g.comentario ?? '').slice(0, 5000)
    if (!g.novo) { certo(await supabase.from('estudos_grifos').update({ cor, comentario }).eq('id', id)); return {} }
    const rects = rectsValidos(g.rects), pagina = paginaValida(g.pagina)
    if (!rects || !pagina) throw new Error('Grifo sem lugar na página.')
    const f = certo<{ aula_id: string; estudos_aulas: { curso_id: string } }>(await supabase.from('estudos_fontes').select('aula_id, estudos_aulas!inner(curso_id)').eq('id', g.fonte_id).single())
    certo(await supabase.from('estudos_grifos').insert({ id, curso_id: f.estudos_aulas.curso_id, aula_id: f.aula_id, fonte_id: g.fonte_id, pagina, cor, rects, texto: (g.texto ?? '').replace(/\s+/g, ' ').trim().slice(0, 5000), comentario }))
    return {}
  })
}
export async function apagarGrifo(id: string) {
  return semRevalidar(async () => { const { supabase } = await usuario(); certo(await supabase.from('estudos_grifos').delete().eq('id', id)); return {} })
}

const tituloDaAula = async (supabase: Awaited<ReturnType<typeof usuario>>['supabase'], aulaId: string) =>
  certo<{ titulo: string }>(await supabase.from('estudos_aulas').select('titulo').eq('id', aulaId).single()).titulo

/** Gemini explica um grifo (o trecho e o seu comentário). Rascunho. */
export async function iaExplicarGrifo(aulaId: string, grifoId: string) {
  return semRevalidar(async () => {
    const { supabase } = await usuario()
    const g = certo<{ texto: string; comentario: string }>(await supabase.from('estudos_grifos').select('texto, comentario').eq('id', grifoId).eq('aula_id', aulaId).single())
    if (!g.texto.trim()) throw new Error('Grifo de área não tem texto para a IA ler. Escreva no comentário o que está ali, ou grife o texto.')
    const trecho = g.comentario.trim() ? `${g.texto}\n(Meu comentário: ${g.comentario})` : g.texto
    return { texto: lerTexto(await geminiJSON([{ text: pedidoExplicar(await tituloDaAula(supabase, aulaId), { origem: 'grifo', texto: trecho.slice(0, 3000) }) }], 30000, 0.2)) }
  })
}

/** Gemini escreve questões a partir dos grifos de um PDF da aula. Rascunho (os simulados vêm na E7). */
export async function iaQuestoes(aulaId: string, fonteId: string) {
  return semRevalidar(async () => {
    const { supabase } = await usuario()
    const gs = certo<{ texto: string }[]>(await supabase.from('estudos_grifos').select('texto').eq('aula_id', aulaId).eq('fonte_id', fonteId).order('pagina').limit(200))
    return { texto: lerTexto(await geminiJSON([{ text: pedidoQuestoes(await tituloDaAula(supabase, aulaId), gs.map(g => ({ origem: 'grifo', texto: g.texto }))) }], 40000, 0.3)) }
  })
}
