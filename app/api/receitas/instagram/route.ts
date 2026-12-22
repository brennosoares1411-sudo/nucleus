import { supabaseServidor } from '@/lib/supabase/server'
import { codigoDoPost } from '@/lib/instagram'
import { lerReceita } from '@/lib/receitas-ia'

// Importar os salvos do Instagram: um post por pedido, entra em "Para revisar". É rota, e não ação, porque ações
// do servidor andam em fila e travariam o resto do app enquanto a IA assiste ao vídeo.
export const maxDuration = 60

export async function POST(req: Request) {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) return Response.json({ erro: 'Entre de novo no Nucleus.', parar: true }, { status: 401 })
  const f = await req.json().catch(() => ({})) as { url?: unknown; legenda?: unknown }
  const caminho = String(f.url ?? '').match(/^https:\/\/www\.instagram\.com(\/[\w./-]+)$/)?.[1], codigo = caminho && codigoDoPost(caminho)
  if (!codigo) return Response.json({ erro: 'Link inválido.' }, { status: 400 })
  const ja = await supabase.from('receitas').select('id').like('fonte_url', `%/${codigo.replace(/_/g, '\\_')}%`).limit(1)
  if (ja.error) return Response.json({ erro: ja.error.message }, { status: 500 })
  if (ja.data.length) return Response.json({ estado: 'ja' })
  const r = await lerReceita({ url: `https://www.instagram.com${caminho}` }, typeof f.legenda === 'string' ? f.legenda.slice(0, 6000) : '')
  if ('erro' in r && !/Não encontrei/.test(r.erro)) return Response.json({ erro: r.erro, limite: /limite/.test(r.erro), parar: /sem chave/.test(r.erro) })
  if (!('rascunhos' in r)) return Response.json({ estado: 'sem' })
  const { error } = await supabase.from('receitas').insert(r.rascunhos.map(x => ({
    rascunho: true, nome: x.nome || 'Receita para revisar', origem: 'instagram', fonte_url: x.fonte_url, tempo: x.tempo, porcoes: x.porcoes ?? 2, dificuldade: x.dificuldade, foto: x.foto,
    ingredientes: x.ingredientes, passos: x.passos, observacoes: x.duvidas.length ? `Conferir: ${x.duvidas.join('; ')}`.slice(0, 2000) : null,
  })))
  return error ? Response.json({ erro: error.message }, { status: 500 }) : Response.json({ estado: 'ok', n: r.rascunhos.length })
}
