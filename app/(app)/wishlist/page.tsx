import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { saldos } from '@/lib/financas-dados'
import { TelaWishlist, type Item } from './tela'

export default async function Wishlist({ searchParams }: { searchParams: Promise<{ i?: string; novo?: string; link?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const { data: auth } = await supabase.auth.getClaims()
  const hoje = hojeSP().data
  const [itens, contas] = await Promise.all([
    supabase.from('desejos').select('id, nome, categoria, prioridade, roupa, foto, estado, pago, resolvido_em, confirmado_em, criado_em, lojas(id, nome, link, preco, favorita, automatico, conferido_em), precos(data, valor)').order('criado_em', { ascending: false }),
    supabase.from('contas').select('*').eq('tipo', 'poupanca').eq('arquivada', false),
  ])
  const s = contas.data?.length ? await saldos(supabase, auth!.claims.sub, contas.data, hoje) as Record<string, { valor: number }> : {}
  const caixinha = contas.data?.length ? contas.data.reduce((t, c) => t + (s[c.id]?.valor ?? 0), 0) : null
  const lista = (itens.data ?? []).map(i => ({
    ...i, pago: i.pago == null ? null : Number(i.pago),
    lojas: i.lojas.map(l => ({ ...l, preco: l.preco == null ? null : Number(l.preco) })), precos: i.precos.map(p => ({ data: p.data, valor: Number(p.valor) })),
  })) as Item[]
  return <TelaWishlist key={`${q.i ?? ''}${q.novo ?? ''}`} hoje={hoje} abrir={q.i ?? null} novo={Boolean(q.novo)} itens={lista} caixinha={caixinha} />
}
