// Amigo secreto: a página de cada participante. Abre pelo link, sem login, e mostra só quem ESSA pessoa tirou.
// O resultado é lido pelo servidor (service role); o app do dono não consegue ler quem tirou quem.
import type { Metadata } from 'next'
import { supabaseAdmin } from '@/lib/supabase/server'
import { nomeDoDono } from '@/lib/trocas-servidor'
import { Revelar } from './revelar'
import './amigo.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Amigo secreto', robots: { index: false, follow: false } }

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export default async function Pagina({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const eu = /^[A-Za-z0-9_-]{20,64}$/.test(token)
    ? (await admin.from('amigo_participantes').select('id, user_id, nome, tirou_id, sorteio_id').eq('token', token).maybeSingle()).data : null
  if (!eu?.tirou_id) return <main className="am"><h1 className="titulo">Link vencido</h1><p>Este amigo secreto não existe mais ou ainda não foi sorteado. Peça um link novo para quem organizou.</p></main>
  const [{ data: tirou }, { data: s }, dono] = await Promise.all([
    admin.from('amigo_participantes').select('nome').eq('id', eu.tirou_id).single(),
    admin.from('amigos_secretos').select('nome, data, valor').eq('id', eu.sorteio_id).single(),
    nomeDoDono(eu.user_id),
    admin.from('amigo_participantes').update({ visto_em: new Date().toISOString() }).eq('id', eu.id),
  ])
  const quando = s?.data ? `${Number(s.data.slice(8, 10))} de ${MESES[Number(s.data.slice(5, 7)) - 1]}` : null
  const valor = s?.valor != null ? Number(s.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : null
  return (
    <main className="am">
      <small className="am-de">{s?.nome ?? 'Amigo secreto'} · organizado por {dono}</small>
      <h1 className="titulo">Oi, {eu.nome}</h1>
      <Revelar nome={tirou?.nome ?? '?'} />
      <ul className="am-info">{quando && <li>Troca em <b>{quando}</b></li>}{valor && <li>Até <b>{valor}</b></li>}</ul>
      <p className="am-pe">Só você vê este resultado. Não mande este link para ninguém.</p>
    </main>
  )
}
