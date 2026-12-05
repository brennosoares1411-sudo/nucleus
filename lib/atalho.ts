import { createHash } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase/server'

// Atalhos do iPhone: a chave gerada em Ajustes vem em Authorization: Bearer <chave>. O banco guarda só o hash.
export const texto = (t: string, status = 200) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

/** Dono da chave, ou a resposta de erro pronta para devolver. */
export async function donoDaChave(req: Request): Promise<{ userId: string } | { erro: Response }> {
  const chave = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  if (chave.length < 20) return { erro: texto('Chave ausente. Gere a chave em Ajustes no Nucleus.', 401) }
  const hash = createHash('sha256').update(chave).digest('hex')
  const { data } = await supabaseAdmin().from('integracoes').select('user_id').eq('atalho_chave_hash', hash).maybeSingle()
  return data ? { userId: data.user_id } : { erro: texto('Chave inválida. Gere uma nova em Ajustes no Nucleus.', 401) }
}
