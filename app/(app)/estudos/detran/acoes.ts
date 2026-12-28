'use server'
// Simulado do Detran: grava uma prova ou treino terminado. O id nasce no aparelho: mandar de novo não duplica.
import { tentar, usuario } from '@/lib/mundo-banco'
import { validarPacote } from '@/lib/detran'

const certo = (r: { error: { message: string } | null }) => {
  if (r.error) throw new Error(/detran_|does not exist|schema cache/.test(r.error.message) ? 'Falta rodar a migração 0061_detran.sql no Supabase.' : r.error.message)
}

export async function gravarSessao(pacote: unknown) {
  return tentar(async () => {
    const p = validarPacote(pacote)
    const { supabase } = await usuario()
    certo(await supabase.from('detran_sessoes').upsert(p.sessao, { onConflict: 'id', ignoreDuplicates: true }))
    certo(await supabase.from('detran_respostas').upsert(p.respostas.map(r => ({ ...r, sessao_id: p.sessao.id, em: p.sessao.terminado_em })), { onConflict: 'sessao_id,ordem', ignoreDuplicates: true }))
  })
}
