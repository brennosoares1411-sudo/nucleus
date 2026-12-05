'use server'
import { createHash, randomBytes } from 'node:crypto'
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'

export async function gerarChaveAtalho() {
  const { data } = await (await supabaseServidor()).auth.getClaims()
  if (!data?.claims) throw new Error('Entre de novo.')
  const chave = randomBytes(32).toString('base64url')
  const { error } = await supabaseAdmin().from('integracoes').upsert({ user_id: data.claims.sub, atalho_chave_hash: createHash('sha256').update(chave).digest('hex') })
  if (error) throw new Error(error.message)
  return chave
}
