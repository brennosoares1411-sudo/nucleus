// Página da pessoa nas Trocas de música: abre pelo link secreto, sem login, e só mostra a troca.
import type { Metadata } from 'next'
import { supabaseAdmin } from '@/lib/supabase/server'
import { amigoDoToken, nomeDoDono } from '@/lib/trocas-servidor'
import { CAMPOS_COMENTARIO, CAMPOS_REC, type Comentario, type Rec } from '@/lib/trocas'
import { TelaPessoa } from './tela'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params
  return {
    title: 'Trocas de música', robots: { index: false, follow: false },
    manifest: `/r/${token}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: 'Trocas', statusBarStyle: 'black-translucent' },
  }
}

export default async function Pagina({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const a = await amigoDoToken(token)
  if (!a) return (
    <main className="tr-pagina" style={{ justifyContent: 'center', textAlign: 'center' }}>
      <h1 className="titulo" style={{ fontSize: 56 }}>Link vencido</h1>
      <p>Este link de trocas de música não vale mais. Peça um novo para quem te mandou.</p>
    </main>
  )
  const admin = supabaseAdmin()
  const [{ data: recs }, dono, { data: comentarios }] = await Promise.all([
    admin.from('musica_recs').select(CAMPOS_REC).eq('amigo_id', a.id).order('criado_em', { ascending: false }).limit(300),
    nomeDoDono(a.user_id),
    admin.from('musica_rec_comentarios').select(CAMPOS_COMENTARIO).eq('amigo_id', a.id).order('criado_em').limit(3000),
    admin.from('musica_amigos').update({ ultimo_acesso: new Date().toISOString() }).eq('id', a.id),
  ])
  return <TelaPessoa token={token} nome={a.nome} dono={dono} recs={(recs ?? []) as Rec[]} comentarios={(comentarios ?? []) as Comentario[]} />
}
