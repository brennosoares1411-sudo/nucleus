import { supabaseServidor } from '@/lib/supabase/server'

// Marcações da lista de mercado. Rota fixa (e não ação do servidor) porque a fila feita sem internet
// pode ser enviada por uma página antiga em cache, de antes de uma publicação.
//   POST { ops: [{ id, feito }] }  →  { ok, aplicadas }
export async function POST(req: Request) {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) return Response.json({ ok: false, erro: 'sessão' }, { status: 401 })
  const corpo = await req.json().catch(() => ({})) as { ops?: { id?: unknown; feito?: unknown }[] }
  const ops = (corpo.ops ?? []).filter(o => typeof o.id === 'string' && typeof o.feito === 'boolean').slice(0, 500)
  // A última marcação de cada item vale.
  const final = new Map(ops.map(o => [o.id as string, o.feito as boolean]))
  for (const [id, feito] of final) {
    const { error } = await supabase.from('mercado').update({ feito, atualizado_em: new Date().toISOString() }).eq('id', id)
    if (error) return Response.json({ ok: false, erro: error.message }, { status: 500 })
  }
  return Response.json({ ok: true, aplicadas: final.size })
}
