import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { carregarPendentes, carregarPeriodo } from '@/lib/agenda'
import { diaDaSemana, hojeSP, somarDias } from '@/lib/linguagem'
import { Calendario, type Visao } from './calendario'

const VISOES = ['semana', 'dia', 'mes', 'lista'] as const

export default async function PaginaAgenda({ searchParams }: { searchParams: Promise<{ d?: string; v?: string; google?: string }> }) {
  const p = await searchParams
  const hoje = hojeSP().data
  const foco = /^\d{4}-\d{2}-\d{2}$/.test(p.d ?? '') ? p.d! : hoje
  const visao = VISOES.includes(p.v as Visao) ? p.v as Visao : null // sem v: semana no PC, dia no iPhone (decidido na tela)

  const segunda = (d: string) => somarDias(d, -((diaDaSemana(d) + 6) % 7))
  let de = segunda(foco), ate = somarDias(de, 6)
  if (visao === 'mes') { de = segunda(`${foco.slice(0, 7)}-01`); ate = somarDias(de, 41) }
  if (visao === 'lista') { de = foco; ate = somarDias(foco, 30) }

  const supabase = await supabaseServidor()
  const { data: claims } = await supabase.auth.getClaims()
  const [periodo, { semData }, { data: integ }, { data: pessoas }] = await Promise.all([
    carregarPeriodo(supabase, de, ate),
    carregarPendentes(supabase, hoje),
    supabaseAdmin().from('integracoes').select('google_escopos, agenda_sincronizada_em, agenda_erro').eq('user_id', claims!.claims.sub).maybeSingle(),
    supabase.from('pessoas').select('id, nome, aniversario').not('aniversario', 'is', null).order('nome'),
  ])

  return (
    <Calendario
      visao={visao} foco={foco} hoje={hoje} de={de} itens={periodo.itens} semData={semData}
      agendas={periodo.agendas} camadas={periodo.camadas} avisos={periodo.avisos} pessoas={pessoas ?? []}
      google={{ conectado: Boolean(integ?.google_escopos?.includes('calendar.events')), erro: integ?.agenda_erro ?? null, retorno: p.google ?? null }}
    />
  )
}
