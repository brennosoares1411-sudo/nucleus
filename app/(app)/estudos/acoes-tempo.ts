'use server'
// Estudos (M1), fase E8: certificados (PDF no bucket privado "estudos", pasta <você>/certificados).
import { revalidatePath } from 'next/cache'
import { tentar, usuario } from '@/lib/mundo-banco'
import { arquivoCertificado } from '@/lib/estudos-tempo'

/** Link de envio direto do aparelho para o bucket (o arquivo não passa pela Vercel). */
export async function prepararCertificado(nome: string): Promise<{ erro?: string; caminho?: string; token?: string }> {
  try {
    const { supabase, userId } = await usuario()
    const caminho = `${userId}/certificados/${arquivoCertificado(nome, Date.now())}`
    const r = await supabase.storage.from('estudos').createSignedUploadUrl(caminho)
    if (r.error) throw new Error(/bucket|not found/i.test(r.error.message) ? 'Falta rodar a migração 0034_estudos_pdf.sql (o bucket "estudos").' : r.error.message)
    return { caminho, token: r.data.token }
  } catch (e) { return { erro: (e as Error).message } }
}

export async function fimCertificado() { revalidatePath('/estudos/tempo') }

export async function apagarCertificado(caminho: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    if (!caminho.startsWith(`${userId}/certificados/`) || caminho.includes('..')) throw new Error('Arquivo inválido.')
    const r = await supabase.storage.from('estudos').remove([caminho])
    if (r.error) throw new Error(r.error.message)
  })
}
