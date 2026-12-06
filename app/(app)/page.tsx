import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { agoraSP, dataCurtaSP } from '@/lib/tempo'
import { carregarPendentes, carregarPeriodo } from '@/lib/agenda'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { LinhaDoTempo } from './linha-do-tempo'
import Link from 'next/link'
import './inicio.css'
import { Casa, Cultura, Dinheiro, Eu, Look, Mundo } from './inicio-blocos'
import { carregarMes, saldos, vencimentos } from '@/lib/financas-dados'
import { frescor } from '@/lib/casa'
import { sugestaoDoDia } from '@/lib/guarda-roupa-dados'
import { agoraDoDiario, semMarcas, umAnoAntes } from '@/lib/diario'
import { proximoAniversario } from '@/lib/mundo'

/** Um bloco que falha (tabela ausente, rede) some em vez de derrubar o Início. */
const seguro = <T,>(p: PromiseLike<T>, vazio: T) => Promise.resolve(p).catch(() => vazio)

/** Cartões de Finanças do Início; sem contas cadastradas (ou sem a migração), não aparece nada. */
async function resumoFinancas(supabase: Awaited<ReturnType<typeof supabaseServidor>>, userId: string, hoje: string) {
  try {
    const ctx = await carregarMes(supabase, userId, hoje)
    if (!ctx.contas.length) return null
    const vr = ctx.contas.filter(c => c.tipo === 'vr')
    const [proximas, sVr] = await Promise.all([vencimentos(supabase, userId, hoje, somarDias(hoje, 31), ctx), vr.length ? saldos(supabase, userId, vr, hoje) : {}])
    return { r: ctx.resumo, inicio: ctx.inicio, fim: ctx.fim, conta: proximas.find(v => v.tipo !== 'renda'), vr: vr.map(c => ({ nome: c.nome, valor: (sVr as Record<string, { valor: number }>)[c.id]?.valor ?? 0 })) }
  } catch { return null }
}

/** Cartões da Casa: o que está atrasado (rotinas e pendências) e o que vence no estoque. */
async function resumoCasa(supabase: Awaited<ReturnType<typeof supabaseServidor>>, hoje: string) {
  try {
    const [{ data: rot }, { count: pend }, { data: est }] = await Promise.all([
      supabase.from('rotinas').select('nome, cada, ultima'),
      supabase.from('pendencias').select('id', { count: 'exact', head: true }).neq('status', 'feito'),
      supabase.from('estoque').select('nome, validade').gt('quantidade', 0).not('validade', 'is', null).lte('validade', somarDias(hoje, 2)).order('validade'),
    ])
    const atrasadas = (rot ?? []).filter(r => frescor(r.cada, r.ultima, hoje).estado === 'atrasada')
    return { atrasadas, pend: pend ?? 0, vencendo: est ?? [] }
  } catch { return null }
}

/** Cartão "look e clima": o look registrado hoje ou a sugestão do dia. Sem peças, não aparece. */
async function resumoLook(supabase: Awaited<ReturnType<typeof supabaseServidor>>, userId: string, hoje: string) {
  try {
    const d = await sugestaoDoDia(supabase, userId, hoje)
    if (!d.pecas.some(p => !p.rascunho)) return null
    const nomes = d.usadoHoje ? d.usadoHoje.pecas.map(id => d.pecas.find(p => p.id === id)?.nome).filter(Boolean) : d.sugestao.slice(0, 3).map(s => s.peca.nome)
    return { clima: d.clima, usado: Boolean(d.usadoHoje), nomes: nomes as string[], ocasiao: d.usadoHoje?.ocasiao ?? d.ocasiao }
  } catch { return null }
}

/** Cartão do Diário: quantos registros hoje e o que foi escrito há um ano. */
async function resumoDiario(supabase: Awaited<ReturnType<typeof supabaseServidor>>) {
  const dia = agoraDoDiario().data
  const [{ count, error }, { data: antes }] = await Promise.all([
    supabase.from('registros').select('id', { count: 'exact', head: true }).eq('data', dia),
    supabase.from('registros').select('texto').eq('data', umAnoAntes(dia)).neq('texto', '').order('hora').limit(1),
  ])
  return error ? null : { hoje: count ?? 0, umAno: antes?.[0] ? semMarcas(antes[0].texto).slice(0, 70) : null }
}

/** Cartão de Pessoas: o próximo aniversário nos próximos 30 dias. */
async function resumoPessoas(supabase: Awaited<ReturnType<typeof supabaseServidor>>, hoje: string) {
  const { data } = await supabase.from('pessoas').select('id, nome, aniversario').not('aniversario', 'is', null)
  const lista = (data ?? []).map(p => ({ ...p, ...proximoAniversario(p.aniversario, hoje) })).filter(p => p.faltam <= 30).sort((a, b) => a.faltam - b.faltam)
  return lista[0] ? { ...lista[0], outros: lista.length - 1 } : null
}

/** Cartões mínimos de Cultura, Treino e Documentos. Sem a migração ou sem dados, nada aparece. */
async function resumoFase7(supabase: Awaited<ReturnType<typeof supabaseServidor>>, hoje: string) {
  try {
    const [{ data: ult }, { data: ep }, { data: lendo }, { data: ouvindo }, { data: docs }] = await Promise.all([
      supabase.from('treinos').select('titulo, inicio').order('inicio', { ascending: false }).limit(1),
      supabase.from('titulos').select('id, titulo, proximo_ep, proximo_ep_info').eq('estado', 'vendo').gte('proximo_ep', hoje).order('proximo_ep').limit(1),
      supabase.from('livros').select('id, titulo, pagina_atual, paginas').eq('estado', 'lendo').order('criado_em', { ascending: false }).limit(1),
      supabase.from('albuns').select('id, titulo, artista').eq('estado', 'ouvindo').order('ouvido_em', { ascending: false }).limit(1),
      supabase.from('documentos').select('id, nome, vence_em').not('vence_em', 'is', null).lte('vence_em', somarDias(hoje, 60)).order('vence_em').limit(1),
    ])
    return { treino: ult?.[0] ? { ...ult[0], dia: hojeSP(new Date(ult[0].inicio)).data } : null, ep: ep?.[0] ?? null, livro: lendo?.[0] ?? null, album: ouvindo?.[0] ?? null, doc: docs?.[0] ?? null }
  } catch { return null }
}

export default async function Inicio() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const meta = (data?.claims.user_metadata ?? {}) as { full_name?: string; name?: string }
  const nome = (meta.full_name ?? meta.name ?? '').split(' ')[0]
  const { data: hoje, minuto: agora } = hojeSP(), amanha = somarDias(hoje, 1)
  const [periodo, atrasadas, integ, fin, casa, look, diario, aniv, f7] = await Promise.all([
    seguro(carregarPeriodo(supabase, hoje, amanha), null), seguro(carregarPendentes(supabase, hoje), { atrasadas: [], semData: [] }),
    seguro(supabaseAdmin().from('integracoes').select('ultimo_backup, google_refresh_token').eq('user_id', data!.claims.sub).maybeSingle().then(r => r.data), null),
    resumoFinancas(supabase, data!.claims.sub, hoje), resumoCasa(supabase, hoje), resumoLook(supabase, data!.claims.sub, hoje),
    seguro(resumoDiario(supabase), null), seguro(resumoPessoas(supabase, hoje), null), resumoFase7(supabase, hoje),
  ])
  const itens = periodo?.itens ?? []
  const hojeItens = itens.filter(i => i.data === hoje)
  const refeicoes = hojeItens.filter(i => i.tipo === 'refeicao' && i.ini != null).map(i => ({ titulo: i.titulo, ini: i.ini! })).sort((a, b) => a.ini - b.ini)
  const treinoHoje = f7?.treino && f7.treino.dia === hoje ? f7.treino.titulo : null
  const temCultura = Boolean(f7 && (f7.ep || f7.livro || f7.album))
  const temMundo = Boolean(aniv || f7?.doc?.vence_em)
  const { data: dataTexto, saudacao } = agoraSP()
  const blocos = [fin, casa && (casa.atrasadas.length || casa.pend || casa.vencendo.length || refeicoes.length), look, diario, temCultura, temMundo].some(Boolean)

  return (
    <main>
      <Link href="/testes" className="in-teste">Roteiro de testes: passo a passo do que conferir, com links e anotações →</Link>
      <div className="in-cab"><div><p className="data">{dataTexto}</p><h1 className="saudacao titulo">{saudacao}{nome && `, ${nome}`}.</h1></div></div>
      <div className="in-grade">
        <LinhaDoTempo hoje={hojeItens} amanha={itens.filter(i => i.data === amanha)} atrasadas={atrasadas.atrasadas} />
        <div className="in-areas">
          {fin && <Dinheiro fin={fin} hoje={hoje} />}
          {casa && (casa.atrasadas.length > 0 || casa.pend > 0 || casa.vencendo.length > 0 || refeicoes.length > 0) && <Casa casa={casa} refeicoes={refeicoes} agora={agora} hoje={hoje} />}
          {look && <Look look={look} />}
          {diario && <Eu diario={diario} treino={treinoHoje} />}
          {temCultura && f7 && <Cultura f7={f7} hoje={hoje} />}
          {temMundo && <Mundo aniv={aniv} doc={f7?.doc ?? null} hoje={hoje} />}
          {!blocos && <p className="livre in-vazio">Os painéis aparecem aqui conforme você usa o Nucleus: contas em Finanças, rotinas em Casa, o Diário e o resto.</p>}
        </div>
      </div>
      <p className="data" style={{ marginTop: 24, fontSize: 13 }}>Backup no Drive: {integ?.ultimo_backup ? dataCurtaSP(integ.ultimo_backup) : integ?.google_refresh_token ? 'pendente' : 'desligado (conecte em Ajustes)'}</p>
    </main>
  )
}
