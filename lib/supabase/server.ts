import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const CHAVE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

/** Cliente com a sessão do usuário: tudo passa pelo RLS. */
export async function supabaseServidor() {
  const jar = await cookies()
  return createServerClient(URL, CHAVE, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: lista => {
        // Em Server Components não dá para gravar cookie; o proxy renova a sessão.
        try { lista.forEach(({ name, value, options }) => jar.set(name, value, options)) } catch {}
      },
    },
  })
}

/** Chave secreta: ignora o RLS. Só no servidor, só para integrações e a tarefa diária. */
export function supabaseAdmin() {
  return createClient(URL, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } })
}
