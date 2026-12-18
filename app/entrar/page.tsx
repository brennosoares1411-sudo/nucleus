import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { supabaseServidor } from '@/lib/supabase/server'

async function entrarComGoogle() {
  'use server'
  const origem = (await headers()).get('origin')
  const supabase = await supabaseServidor()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${origem}/auth/callback` },
  })
  if (error) redirect('/entrar?erro=1')
  redirect(data.url)
}

export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams
  return (
    <main className="entrar">
      <div className="faixa-cores">
        {['hoje', 'casa', 'dinheiro', 'eu', 'cultura', 'mundo', 'estudos', 'estudio'].map(a => <span key={a} style={{ '--cor': `var(--${a})` } as React.CSSProperties} />)}
      </div>
      <h1 className="titulo">Nucleus.</h1>
      <p>{erro ? 'Não deu para entrar. Este app aceita só a conta Google do dono; confira a conta escolhida e tente de novo.' : 'Sua vida pessoal num lugar só.'}</p>
      <form action={entrarComGoogle}><button className="botao">Entrar com o Google</button></form>
    </main>
  )
}
