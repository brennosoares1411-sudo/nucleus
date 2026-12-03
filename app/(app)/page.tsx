import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { agoraSP, dataCurtaSP } from '@/lib/tempo'

export default async function Inicio() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const meta = (data?.claims.user_metadata ?? {}) as { full_name?: string; name?: string }
  const nome = (meta.full_name ?? meta.name ?? '').split(' ')[0]
  const { data: integ } = await supabaseAdmin().from('integracoes').select('ultimo_backup, google_refresh_token').eq('user_id', data!.claims.sub).maybeSingle()

  const { hora, hhmm, data: hoje, saudacao } = agoraSP()
  const pos = `${Math.min(100, Math.max(0, (hora - 6) / 18 * 100))}%`

  return (
    <main>
      <p className="data">{hoje}</p>
      <h1 className="saudacao titulo">{saudacao}{nome && `, ${nome}`}.</h1>

      <h2 className="titulo">Seu dia <small>nada marcado</small></h2>
      <div className="raia">
        <div className="trilho"><div className="passado" style={{ width: pos }} /></div>
        <div className="agora" style={{ left: pos }}><span className="titulo">Agora {hhmm}</span></div>
        <div className="marcas">{['06h', '09h', '12h', '15h', '18h', '21h', '24h'].map(h => <span key={h}>{h}</span>)}</div>
      </div>

      <div className="corpo">
        <section>
          <h2 className="titulo">A seguir</h2>
          <div className="faixas">
            <p className="livre">Dia livre por enquanto. Compromissos, tarefas, refeições e treinos entram aqui em faixas coloridas conforme cada módulo chegar; a Agenda é a próxima.</p>
          </div>
        </section>
        <section>
          <h2 className="titulo">Placar</h2>
          <dl className="placar">
            <div style={{ '--cor': 'var(--hoje)' } as React.CSSProperties}>
              <dt>Backup no Drive</dt>
              <dd className="titulo">
                {integ?.ultimo_backup ? dataCurtaSP(integ.ultimo_backup) : integ?.google_refresh_token ? 'Pendente' : 'Desligado'}
                <small>{integ?.google_refresh_token ? 'semanal' : 'conecte em Ajustes'}</small>
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </main>
  )
}
