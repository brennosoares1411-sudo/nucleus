'use server'
// Estudos (M1), fase E5: a ponte do PC. Aqui só o que vai ao banco: o código de ligação, o canal que virou curso
// e a sugestão de padrão do Gemini. Os vídeos e arquivos vão direto do aparelho à ponte, sem passar pela Vercel.
import { geminiJSON } from '@/lib/gemini'
import { codigoDe, ehPadrao, lerCodigo, lerPadrao, pedidoPadrao } from '@/lib/estudos-ponte'
import { tentar, usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar a migração 0035_estudos_canais.sql no Supabase.'
const certo = <T = unknown>(r: { error: { message: string } | null; data?: unknown }) => {
  if (r.error) throw new Error(/estudos|does not exist|schema cache/.test(r.error.message) ? FALTA : r.error.message)
  return r.data as T
}

/** Guarda (ou tira, com vazio) o código de ligação que a ponte mostra ao iniciar. */
export async function salvarPonte(codigo: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const p = codigo.trim() ? lerCodigo(codigo) : null
    if (codigo.trim() && !p) throw new Error('Código não reconhecido. Copie a linha inteira que começa com https:// na janela da ponte.')
    const atual = certo<{ estudos: Record<string, unknown> } | null>(await supabase.from('preferencias').select('estudos').maybeSingle())
    const estudos = { ...(atual?.estudos ?? {}), ponte: p ? codigoDe(p) : null }
    certo(await supabase.from('preferencias').upsert({ user_id: userId, estudos }, { onConflict: 'user_id' }))
  })
}

/** Gemini olha as legendas (texto do curso, nada da conta) e sugere como ler. Só a pedido. */
export async function sugerirPadrao(amostra: string[]): Promise<{ erro?: string; padrao?: string; porque?: string }> {
  try {
    await usuario()
    const linhas = amostra.filter(x => typeof x === 'string').slice(0, 30).map(x => x.slice(0, 400))
    return lerPadrao(await geminiJSON([{ text: pedidoPadrao(linhas) }], 25000, 0))
  } catch (e) { return { erro: (e as Error).message } }
}

/** Anota o canal que virou curso (para mostrar "já é curso" e lembrar o padrão). */
export async function registrarCanal(d: { canal: string; titulo: string; padrao: string; curso_id: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!/^-?\d{1,20}$/.test(d.canal) || !ehPadrao(d.padrao)) throw new Error('Canal inválido.')
    certo(await supabase.from('estudos_canais').upsert({ canal: d.canal, titulo: d.titulo.trim().slice(0, 300) || 'Canal', padrao: d.padrao, curso_id: uuidOuNull(d.curso_id), indexado_em: new Date().toISOString() }, { onConflict: 'user_id,canal' }))
  })
}
