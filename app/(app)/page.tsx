import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { agoraSP, dataCurtaSP } from '@/lib/tempo'
import { carregarPendentes, carregarPeriodo } from '@/lib/agenda'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { LinhaDoTempo } from './linha-do-tempo'

export default async function Inicio() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const meta = (data?.claims.user_metadata ?? {}) as { full_name?: string; name?: string }
  const nome = (meta.full_name ?? meta.name ?? '').split(' ')[0]
  const hoje = hojeSP().data, amanha = somarDias(hoje, 1)
  const [{ itens }, { atrasadas }, { data: integ }] = await Promise.all([
    carregarPeriodo(supabase, hoje, amanha), carregarPendentes(supabase, hoje),
    supabaseAdmin().from('integracoes').select('ultimo_backup, google_refresh_token').eq('user_id', data!.claims.sub).maybeSingle(),
  ])
  const { data: dataTexto, saudacao } = agoraSP()

  return (
    <main>
      <p className="data">{dataTexto}</p>
      <h1 className="saudacao titulo">{saudacao}{nome && `, ${nome}`}.</h1>
      <LinhaDoTempo hoje={itens.filter(i => i.data === hoje)} amanha={itens.filter(i => i.data === amanha)} atrasadas={atrasadas} />
      <dl className="placar placar-inicio">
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
