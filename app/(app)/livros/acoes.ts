'use server'
import { validarDesenho } from '@/lib/estante'
// Livros. Dados por título ou ISBN (Open Library e Google Books). Citações com foto; o Gemini só lê o texto da foto quando você pede, e você revisa.
import { hojeSP } from '@/lib/linguagem'
import { geminiJSON } from '@/lib/gemini'
import { POR_PAGINA, buscarLivros, type LivroAchado } from '@/lib/livros-api'
import { dataOuNull, ok, subirFoto, tentar, texto, trocarFotoDe, usuario, uuidOuNull } from '@/lib/mundo-banco'

const ESTADOS = ['quero', 'lendo', 'lido', 'aband']
const nota = (n: unknown) => typeof n === 'number' && n >= 1 && n <= 5 ? Math.round(n) : null

/** Busca com páginas (rolagem infinita). Sem tentar(): buscar não muda dados. */
export async function procurarLivro(q: string, pagina = 1): Promise<{ erro?: string; achados?: LivroAchado[]; mais?: boolean }> {
  try {
    await usuario()
    if (q.trim().length < 2) return { achados: [], mais: false }
    const achados = await buscarLivros(q.trim().slice(0, 120), pagina)
    return { achados, mais: achados.length >= POR_PAGINA && pagina < 10 }
  } catch (e) { return { erro: (e as Error).message } }
}

export type NovoLivro = { isbn: string | null; titulo: string; autor: string; capa: string | null; paginas: number | null; estado: string; formato: string }
export async function adicionarLivro(l: NovoLivro) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const titulo = texto(l.titulo, 200)
    if (!titulo) throw new Error('Escreva o título.')
    const estado = ESTADOS.includes(l.estado) ? l.estado : 'quero'
    const linha = { isbn: texto(l.isbn, 20), titulo, autor: texto(l.autor, 200) ?? '', capa: l.capa, paginas: l.paginas && l.paginas > 0 ? Math.round(l.paginas) : null, estado, formato: l.formato === 'digital' ? 'digital' : 'fisico', pagina_atual: estado === 'lendo' ? 0 : null }
    return { id: ok<{ id: string }>(await supabase.from('livros').insert(linha).select('id').single()).id }
  })
}

export type MudancaLivro = { estado?: string; nota?: number | null; pagina_atual?: number | null; paginas?: number | null; formato?: string; indicou_id?: string | null; indicado_para?: string[]; terminado_em?: string | null; desenho?: unknown; comentario?: string }
export async function alterarLivro(id: string, m: MudancaLivro) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linha: Record<string, unknown> = {}
    if (m.estado !== undefined) {
      if (!ESTADOS.includes(m.estado)) throw new Error('Estado desconhecido.')
      linha.estado = m.estado
      const l = ok<{ paginas: number | null; pagina_atual: number | null }>(await supabase.from('livros').select('paginas, pagina_atual').eq('id', id).single())
      if (m.estado === 'lido') { linha.terminado_em = m.terminado_em === undefined ? hojeSP().data : dataOuNull(m.terminado_em); if (l.paginas) linha.pagina_atual = l.paginas }
      if (m.estado === 'lendo' && l.pagina_atual == null) linha.pagina_atual = 0
    }
    if (m.nota !== undefined) linha.nota = nota(m.nota)
    if (m.pagina_atual !== undefined) linha.pagina_atual = m.pagina_atual != null && m.pagina_atual >= 0 ? Math.round(m.pagina_atual) : null
    if (m.paginas !== undefined) linha.paginas = m.paginas && m.paginas > 0 ? Math.round(m.paginas) : null
    if (m.formato !== undefined) linha.formato = m.formato === 'digital' ? 'digital' : 'fisico'
    if (m.indicou_id !== undefined) linha.indicou_id = uuidOuNull(m.indicou_id)
    if (m.indicado_para !== undefined) linha.indicado_para = m.indicado_para.filter(x => uuidOuNull(x))
    if (m.comentario !== undefined) linha.comentario = texto(m.comentario, 2000)
    if (m.desenho !== undefined) linha.desenho = validarDesenho(m.desenho)
    ok(await supabase.from('livros').update(linha).eq('id', id))
  })
}
export async function apagarLivro(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const fotos = [
      ...ok<{ foto: string | null }[]>(await supabase.from('citacoes').select('foto').eq('livro_id', id)).map(c => c.foto),
      ok<{ foto: string | null }>(await supabase.from('livros').select('foto').eq('id', id).single()).foto,
    ].filter((f): f is string => Boolean(f))
    ok(await supabase.from('livros').delete().eq('id', id))
    if (fotos.length) await supabase.storage.from('mundo').remove(fotos)
  })
}
export const capaDoLivro = async (id: string, dataUrl: string | null) => tentar(() => trocarFotoDe('livros', id, dataUrl))

/** Citação: texto, página e, se quiser, a foto da página (já comprimida no aparelho). */
export async function salvarCitacao(c: { livro_id: string; texto: string; pagina: number | null; foto: string | null }) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    if (!texto(c.texto, 3000) && !c.foto) throw new Error('Escreva a citação ou tire uma foto.')
    const foto = c.foto ? await subirFoto(supabase, userId, c.foto) : null
    ok(await supabase.from('citacoes').insert({ livro_id: c.livro_id, texto: texto(c.texto, 3000) ?? '', pagina: c.pagina && c.pagina > 0 ? Math.round(c.pagina) : null, foto }))
  })
}
export async function apagarCitacao(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const foto = ok<{ foto: string | null }>(await supabase.from('citacoes').select('foto').eq('id', id).single()).foto
    ok(await supabase.from('citacoes').delete().eq('id', id))
    if (foto) await supabase.storage.from('mundo').remove([foto])
  })
}

/** Lê o texto impresso numa foto de página (Gemini). Só a foto da página do livro vai; você revisa antes de salvar. */
export async function lerTextoDaFoto(dataUrl: string) {
  return tentar<{ texto: string }>(async () => {
    await usuario()
    const m = dataUrl.match(/^data:(image\/(?:png|webp|jpeg));base64,(.+)$/)
    if (!m || m[2].length > 6_000_000) throw new Error('Foto em formato ou tamanho não aceito.')
    const r = await geminiJSON<{ texto?: string }>([{ text: 'Copie fielmente o texto impresso desta foto de página de livro, em português, sem comentar. Responda só JSON: {"texto": "..."}. Se não houver texto legível, {"texto": ""}.' }, { inline_data: { mime_type: m[1], data: m[2] } }], 25000)
    return { texto: (r.texto ?? '').trim().slice(0, 3000) }
  })
}
