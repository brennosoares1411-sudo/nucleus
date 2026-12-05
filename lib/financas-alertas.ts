// Alertas de Finanças, uma vez por dia (o relógio de 1 minuto chama às 9h de São Paulo). Também lança as recargas (VR).
// Cada alerta tem uma chave estável: a trava em avisos_enviados garante que não repete.
import type { SupabaseClient } from '@supabase/supabase-js'
import { somarDias } from './linguagem'
import { diaNoMes, recorrenciaDe, seloOrcamento } from './financas'
import { carregarMes, vencimentos } from './financas-dados'

export type Alerta = { chave: string; titulo: string; corpo: string; url: string }
const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v % 1 ? 2 : 0 }).format(v)

/** Recarga do mês (VR: +360 no dia 1, mesmo não útil). O id externo impede lançar duas vezes. */
export async function lancarRecargas(db: SupabaseClient, userId: string, hoje: string) {
  const { data: contas } = await db.from('contas').select('id, nome, recarga, recarga_dia').eq('user_id', userId).eq('arquivada', false).not('recarga', 'is', null)
  for (const c of contas ?? []) {
    const dia = diaNoMes(hoje.slice(0, 7), c.recarga_dia ?? 1)
    if (hoje < dia) continue
    await db.from('transacoes').upsert({ user_id: userId, conta_id: c.id, data: dia, descricao: `Recarga ${c.nome}`, valor: Number(c.recarga), revisar: false,
      externo_id: `recarga:${hoje.slice(0, 7)}`, origem: 'manual' }, { onConflict: 'conta_id,externo_id', ignoreDuplicates: true })
  }
}

export async function alertasDoDia(db: SupabaseClient, userId: string, hoje: string): Promise<Alerta[]> {
  const ctx = await carregarMes(db, userId, hoje)
  const alertas: Alerta[] = []
  const amanha = somarDias(hoje, 1), depois = somarDias(hoje, 2)

  // Fatura: 2 dias antes e no dia. Fixa: na véspera, se ainda não foi paga.
  for (const v of await vencimentos(db, userId, hoje, depois, ctx)) {
    if (v.tipo === 'fatura' && (v.data === hoje || v.data === depois))
      alertas.push({ chave: `f:${v.conta_id}:${v.data}:${v.data === hoje ? 0 : 2}`, titulo: v.data === hoje ? `${v.nome} vence hoje` : `${v.nome} vence em 2 dias`, corpo: brl(v.valor), url: '/financas?aba=cartao' })
    if (v.tipo === 'fixa' && v.data === amanha)
      alertas.push({ chave: `x:${v.nome}:${v.data}`, titulo: `${v.nome} vence amanhã`, corpo: brl(v.valor), url: '/financas?aba=fixas' })
  }

  // Orçamento: ao passar de 80% e de 100%.
  for (const c of ctx.categorias.filter(c => c.orcamento && !c.pai_id)) {
    const gasto = ctx.resumo.porCat[c.id] ?? 0, lim = Number(c.orcamento), p = gasto / lim
    if (p >= 1) alertas.push({ chave: `o:${ctx.mes}:${c.id}:100`, titulo: `${c.nome}: passou do limite`, corpo: `${brl(gasto)} de ${brl(lim)} neste mês`, url: '/financas?aba=orcamento' })
    else if (p >= .8) alertas.push({ chave: `o:${ctx.mes}:${c.id}:80`, titulo: `${c.nome}: 80% do limite`, corpo: `${brl(gasto)} de ${brl(lim)}; ${seloOrcamento(gasto, lim, ctx.resumo.ritmo) === 'atencao' ? 'à frente do ritmo do mês' : ''}`.replace(/; $/, ''), url: '/financas?aba=orcamento' })
  }

  // Transações novas (últimos 2 dias): assinatura mais cara e gasto fora do padrão.
  const { data: novas } = await db.from('transacoes').select('id, conta_id, data, descricao, valor, categoria_id, fatura, parcela, parcelas')
    .eq('user_id', userId).lt('valor', 0).gte('criado_em', `${somarDias(hoje, -2)}T00:00:00-03:00`)
  const recs = ctx.recorrencias.map(r => ({ ...r, valor: Number(r.valor) }))
  for (const t of novas ?? []) {
    const r = recorrenciaDe({ ...t, valor: Number(t.valor) }, recs)
    if (r?.tipo === 'assinatura' && -t.valor > r.valor * 1.05)
      alertas.push({ chave: `a:${t.id}`, titulo: `${r.nome} ficou mais cara`, corpo: `${brl(-t.valor)} (era ${brl(r.valor)})`, url: '/financas?aba=fixas' })
  }
  const grandes = (novas ?? []).filter(t => -t.valor >= 100 && t.categoria_id && !(t.parcelas && t.parcelas > 1) && !recorrenciaDe({ ...t, valor: Number(t.valor) }, recs))
  for (const t of grandes) {
    const { data: antes } = await db.from('transacoes').select('valor').eq('user_id', userId).eq('categoria_id', t.categoria_id).lt('valor', 0)
      .gte('data', somarDias(hoje, -90)).lt('data', t.data).limit(200)
    const vals = (antes ?? []).map(x => -Number(x.valor))
    if (vals.length < 5) continue // pouco histórico para saber o que é normal
    const media = vals.reduce((s, x) => s + x, 0) / vals.length
    if (-t.valor > media * 3) {
      const cat = ctx.categorias.find(c => c.id === t.categoria_id)?.nome ?? ''
      alertas.push({ chave: `p:${t.id}`, titulo: 'Gasto fora do padrão', corpo: `${t.descricao}: ${brl(-t.valor)} (em ${cat} costuma ser ${brl(Math.round(media))})`, url: '/financas?aba=transacoes' })
    }
  }
  return alertas
}

