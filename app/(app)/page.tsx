import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { agoraSP, dataCurtaSP } from '@/lib/tempo'
import { carregarPendentes, carregarPeriodo } from '@/lib/agenda'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { LinhaDoTempo } from './linha-do-tempo'
import Link from 'next/link'
import { carregarMes, saldos, vencimentos } from '@/lib/financas-dados'

const brl0 = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v)
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** Cartões de Finanças do Início; sem contas cadastradas (ou sem a migração), não aparece nada. */
async function resumoFinancas(supabase: Awaited<ReturnType<typeof supabaseServidor>>, userId: string, hoje: string) {
  try {
    const ctx = await carregarMes(supabase, userId, hoje)
    if (!ctx.contas.length) return null
    const vr = ctx.contas.filter(c => c.tipo === 'vr')
    const [proximas, sVr] = await Promise.all([vencimentos(supabase, userId, hoje, somarDias(hoje, 31), ctx), vr.length ? saldos(supabase, userId, vr, hoje) : {}])
    return { r: ctx.resumo, fim: ctx.fim, conta: proximas.find(v => v.tipo !== 'renda'), vr: vr.map(c => ({ nome: c.nome, valor: (sVr as Record<string, { valor: number }>)[c.id]?.valor ?? 0 })) }
  } catch { return null }
}

export default async function Inicio() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const meta = (data?.claims.user_metadata ?? {}) as { full_name?: string; name?: string }
  const nome = (meta.full_name ?? meta.name ?? '').split(' ')[0]
  const hoje = hojeSP().data, amanha = somarDias(hoje, 1)
  const [{ itens }, { atrasadas }, { data: integ }, fin] = await Promise.all([
    carregarPeriodo(supabase, hoje, amanha), carregarPendentes(supabase, hoje),
    supabaseAdmin().from('integracoes').select('ultimo_backup, google_refresh_token').eq('user_id', data!.claims.sub).maybeSingle(),
    resumoFinancas(supabase, data!.claims.sub, hoje),
  ])
  const { data: dataTexto, saudacao } = agoraSP()

  return (
    <main>
      <p className="data">{dataTexto}</p>
      <h1 className="saudacao titulo">{saudacao}{nome && `, ${nome}`}.</h1>
      <LinhaDoTempo hoje={itens.filter(i => i.data === hoje)} amanha={itens.filter(i => i.data === amanha)} atrasadas={atrasadas} />
      <dl className="placar placar-inicio">
        {fin && <>
          <div style={{ '--cor': 'var(--dinheiro)' } as React.CSSProperties}>
            <dt><Link href="/financas">Posso gastar</Link></dt>
            <dd className="titulo">{brl0(fin.r.porDia)}<small>por dia · {fin.r.livre >= 0 ? `${brl0(fin.r.livre)} até ${dm(somarDias(fin.fim, 1))}` : `passou ${brl0(-fin.r.livre)}`}</small></dd>
          </div>
          {fin.conta && <div style={{ '--cor': 'var(--dinheiro)' } as React.CSSProperties}>
            <dt><Link href={fin.conta.tipo === 'fatura' ? '/financas?aba=cartao' : '/financas?aba=fixas'}>Próxima conta</Link></dt>
            <dd className="titulo">{brl0(fin.conta.valor)}<small>{fin.conta.nome} · {dm(fin.conta.data)}</small></dd>
          </div>}
          {fin.vr.map(v => <div key={v.nome} style={{ '--cor': 'var(--dinheiro)' } as React.CSSProperties}>
            <dt><Link href="/financas">{v.nome}</Link></dt><dd className="titulo">{brl0(v.valor)}<small>saldo</small></dd></div>)}
        </>}
        <div style={{ '--cor': 'var(--hoje)' } as React.CSSProperties}>
          <dt>Backup no Drive</dt>
          <dd className="titulo">
            {integ?.ultimo_backup ? dataCurtaSP(integ.ultimo_backup) : integ?.google_refresh_token ? 'Pendente' : 'Desligado'}
            <small>{integ?.google_refresh_token ? 'semanal' : 'conecte em Ajustes'}</small>
          </dd>
        </div>
      </dl>
    </main>
  )
}
