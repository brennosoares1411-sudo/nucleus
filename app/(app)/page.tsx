import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { agoraSP, dataCurtaSP } from '@/lib/tempo'
import { carregarPendentes, carregarPeriodo } from '@/lib/agenda'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { LinhaDoTempo } from './linha-do-tempo'
import Link from 'next/link'
import { carregarMes, saldos, vencimentos } from '@/lib/financas-dados'
import { diasEntre, frescor } from '@/lib/casa'
import { sugestaoDoDia } from '@/lib/guarda-roupa-dados'
import { agoraDoDiario, semMarcas, umAnoAntes } from '@/lib/diario'
import { proximoAniversario } from '@/lib/mundo'
import { diasPara, quando } from '@/lib/documentos'
import { progresso } from '@/lib/cultura'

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
  const hoje = hojeSP().data, amanha = somarDias(hoje, 1)
  const [{ itens }, { atrasadas }, { data: integ }, fin, casa, look, diario, aniv, f7] = await Promise.all([
    carregarPeriodo(supabase, hoje, amanha), carregarPendentes(supabase, hoje),
    supabaseAdmin().from('integracoes').select('ultimo_backup, google_refresh_token').eq('user_id', data!.claims.sub).maybeSingle(),
    resumoFinancas(supabase, data!.claims.sub, hoje), resumoCasa(supabase, hoje), resumoLook(supabase, data!.claims.sub, hoje),
    resumoDiario(supabase), resumoPessoas(supabase, hoje), resumoFase7(supabase, hoje),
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
        {casa && (casa.atrasadas.length > 0 || casa.pend > 0) && <div style={{ '--cor': 'var(--casa)' } as React.CSSProperties}>
          <dt><Link href="/casa">Casa</Link></dt>
          <dd className="titulo">{casa.atrasadas.length + casa.pend}<small>{[casa.atrasadas.length && `${casa.atrasadas.length} ${casa.atrasadas.length > 1 ? 'rotinas atrasadas' : 'rotina atrasada'}`, casa.pend && `${casa.pend} ${casa.pend > 1 ? 'pendências' : 'pendência'}`].filter(Boolean).join(' · ')}</small></dd>
        </div>}
        {casa && casa.vencendo.length > 0 && <div style={{ '--cor': 'var(--casa)' } as React.CSSProperties}>
          <dt><Link href="/casa?aba=estoque">Vencendo</Link></dt>
          <dd className="titulo">{casa.vencendo.length}<small>{casa.vencendo.slice(0, 3).map(e => `${e.nome} ${(n => n < 0 ? 'venceu' : n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)(diasEntre(hoje, e.validade!))}`).join(' · ')}</small></dd>
        </div>}
        {look && <div style={{ '--cor': 'var(--casa)' } as React.CSSProperties}>
          <dt><Link href="/guarda-roupa">{look.usado ? 'Look de hoje' : 'Look e clima'}</Link></dt>
          <dd className="titulo">{look.clima ? `${look.clima.min}°–${look.clima.max}°` : look.ocasiao}
            <small>{[look.clima && look.clima.chuva >= 50 && `chuva${look.clima.chuvaHora ? ` ${look.clima.chuvaHora}` : ''}`, look.nomes.join(' + ')].filter(Boolean).join(' · ')}</small></dd>
        </div>}
        {diario && <div style={{ '--cor': 'var(--eu)' } as React.CSSProperties}>
          <dt><Link href="/diario">Diário</Link></dt>
          <dd className="titulo">{diario.hoje || '—'}<small>{diario.umAno ? `há um ano: ${diario.umAno}` : diario.hoje ? `registro${diario.hoje > 1 ? 's' : ''} hoje` : 'nada escrito hoje'}</small></dd>
        </div>}
        {f7?.doc?.vence_em && <div style={{ '--cor': 'var(--casa)' } as React.CSSProperties}>
          <dt><Link href={`/documentos?d=${f7.doc.id}`}>Documento a vencer</Link></dt>
          <dd className="titulo">{diasPara(f7.doc.vence_em, hoje) < 0 ? 'Venceu' : `${diasPara(f7.doc.vence_em, hoje)} dias`}<small>{f7.doc.nome} · {quando(f7.doc.vence_em, hoje)}</small></dd></div>}
        {f7?.treino && <div style={{ '--cor': 'var(--eu)' } as React.CSSProperties}>
          <dt><Link href="/treino">Último treino</Link></dt>
          <dd className="titulo">{(n => n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : `${n} dias`)(diasPara(hoje, f7.treino.dia))}<small>{f7.treino.titulo}</small></dd></div>}
        {f7?.ep && <div style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
          <dt><Link href={`/filmes?t=${f7.ep.id}`}>Episódio novo</Link></dt>
          <dd className="titulo">{f7.ep.proximo_ep === hoje ? 'Hoje' : dm(f7.ep.proximo_ep!)}<small>{f7.ep.titulo}{f7.ep.proximo_ep_info ? ` · ${f7.ep.proximo_ep_info}` : ''}</small></dd></div>}
        {f7?.livro && <div style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
          <dt><Link href={`/livros?l=${f7.livro.id}`}>Lendo</Link></dt>
          <dd className="titulo">{f7.livro.paginas ? `${progresso(f7.livro.pagina_atual, f7.livro.paginas)}%` : `p. ${f7.livro.pagina_atual ?? 0}`}<small>{f7.livro.titulo}</small></dd></div>}
        {f7?.album && <div style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
          <dt><Link href={`/musica?a=${f7.album.id}`}>Ouvindo</Link></dt>
          <dd className="titulo">♪<small>{f7.album.titulo} · {f7.album.artista}</small></dd></div>}
        {aniv && <div style={{ '--cor': 'var(--mundo)' } as React.CSSProperties}>
          <dt><Link href={`/pessoas?p=${aniv.id}`}>Aniversário</Link></dt>
          <dd className="titulo">{aniv.faltam === 0 ? 'Hoje' : dm(aniv.data)}<small>{aniv.nome}{aniv.outros > 0 && ` · mais ${aniv.outros} em 30 dias`}</small></dd>
        </div>}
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
