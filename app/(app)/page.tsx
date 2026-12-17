// A tela inicial é a Agenda (revisão de 14/12): eventos, tarefas e as camadas dos outros módulos, no jeito do Google Agenda.
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { carregarPendentes, carregarPeriodo, type Tarefa } from '@/lib/agenda'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { faixaCarregada, VISOES, type Visao } from '@/lib/agenda-vista'
import { climaDeHoje, previsaoSemana } from '@/lib/clima'
import { sugestaoDoDia } from '@/lib/guarda-roupa-dados'
import { saldos, type ContaSaldo } from '@/lib/financas-dados'
import { vrDoDia } from '@/lib/financas'
import { Calendario } from './agenda/calendario'

/** O look do dia (o registrado ou a sugestão). Sem peças ou com erro, nada. */
async function lookDoDia(supabase: Awaited<ReturnType<typeof supabaseServidor>>, userId: string, hoje: string) {
  try {
    const d = await sugestaoDoDia(supabase, userId, hoje)
    if (!d.pecas.some(p => !p.rascunho)) return null
    const nomes = d.usadoHoje ? d.usadoHoje.pecas.map(id => d.pecas.find(p => p.id === id)?.nome).filter(Boolean) : d.sugestao.slice(0, 3).map(s => s.peca.nome)
    return { usado: Boolean(d.usadoHoje), nomes: nomes as string[] }
  } catch { return null }
}

/** VR do dia: quanto dá para usar hoje para o saldo durar até a recarga. Sem conta de VR, nada. */
async function vrHoje(supabase: Awaited<ReturnType<typeof supabaseServidor>>, userId: string, hoje: string) {
  try {
    const { data } = await supabase.from('contas').select('*').eq('tipo', 'vr').eq('arquivada', false)
    const contas = (data ?? []) as ContaSaldo[]
    if (!contas.length) return null
    const s = await saldos(supabase, userId, contas, hoje)
    const saldo = contas.reduce((t, c) => t + (s[c.id]?.valor ?? 0), 0)
    return { saldo, ...vrDoDia(saldo, hoje, contas[0].recarga_dia ?? 1) }
  } catch { return null }
}

export default async function Agenda({ searchParams }: { searchParams: Promise<{ d?: string; v?: string; google?: string }> }) {
  const p = await searchParams
  const hoje = hojeSP().data
  const foco = /^\d{4}-\d{2}-\d{2}$/.test(p.d ?? '') ? p.d! : hoje
  const visao = VISOES.includes(p.v as Visao) ? p.v as Visao : null // sem v: a última usada (no aparelho), ou semana no PC e dia no iPhone
  const [de, ate] = faixaCarregada(foco)

  const supabase = await supabaseServidor()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims!.claims.sub
  const [periodo, pend, { data: feitas }, { data: integ }, { data: pessoas }, clima, previsao, look, vr] = await Promise.all([
    carregarPeriodo(supabase, de, ate),
    carregarPendentes(supabase, hoje),
    supabase.from('tarefas').select('*').not('concluida_em', 'is', null).gte('concluida_em', `${somarDias(hoje, -14)}T00:00:00-03:00`).order('concluida_em', { ascending: false }).limit(30),
    supabaseAdmin().from('integracoes').select('google_escopos, agenda_erro').eq('user_id', userId).maybeSingle(),
    supabase.from('pessoas').select('id, nome, aniversario').not('aniversario', 'is', null).order('nome'),
    climaDeHoje(), previsaoSemana(), lookDoDia(supabase, userId, hoje), vrHoje(supabase, userId, hoje),
  ])

  return (
    <Calendario
      visao={visao} foco={foco} hoje={hoje} de={de} ate={ate} itens={periodo.itens}
      atrasadas={pend.atrasadas} semData={pend.semData} feitas={(feitas ?? []) as Tarefa[]}
      agendas={periodo.agendas} camadas={periodo.camadas} avisos={periodo.avisos} pessoas={pessoas ?? []}
      clima={clima} previsao={previsao} look={look} vr={vr}
      google={{ conectado: Boolean(integ?.google_escopos?.includes('calendar.events')), erro: integ?.agenda_erro ?? null, retorno: p.google ?? null }}
    />
  )
}
