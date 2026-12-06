// Painéis das áreas do Início. Cada um tem formato próprio e só aparece se houver dado (nada quebra se faltar).
import Link from 'next/link'
import { somarDias } from '@/lib/linguagem'
import { diasEntre } from '@/lib/casa'
import { diasPara, quando } from '@/lib/documentos'
import { progresso } from '@/lib/cultura'
import { dm, brl0 } from './inicio-util'

const estilo = (o: Record<string, string>) => o as React.CSSProperties
const cor = (a: string) => estilo({ '--cor': `var(--${a})` })
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const quandoDias = (n: number) => n < 0 ? 'venceu' : n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`

export type Fin = { r: { porDia: number; livre: number; variavelPorDia: Record<string, number> }; inicio: string; fim: string; conta?: { nome: string; valor: number; data: string; tipo: string }; vr: { nome: string; valor: number }[] }

export function Dinheiro({ fin, hoje }: { fin: Fin; hoje: string }) {
  const dias: string[] = []
  for (let d = fin.inicio; d <= fin.fim && dias.length < 40; d = somarDias(d, 1)) dias.push(d)
  const gasto = dias.map(d => fin.r.variavelPorDia[d] ?? 0)
  const topo = Math.max(fin.r.porDia * 1.6, ...gasto.filter((_, i) => dias[i] <= hoje), 1)
  return (
    <Link href="/financas" className="in-bl in-dn" style={cor('dinheiro')}>
      <h3>Dinheiro</h3>
      <div className="gr titulo">{brl0(fin.r.porDia)}<small>por dia · {fin.r.livre >= 0 ? `${brl0(fin.r.livre)} livres até ${dm(somarDias(fin.fim, 1))}` : `passou ${brl0(-fin.r.livre)}`}</small></div>
      <div className="barras" aria-label="Gasto por dia no mês">
        {dias.map((d, i) => d > hoje ? <i key={d} className="f" style={{ height: '10%' }} /> : <i key={d} className={gasto[i] > fin.r.porDia ? 'a' : ''} style={{ height: `${Math.max(4, gasto[i] / topo * 100)}%` }} />)}
        <span className="lim" style={{ bottom: `${fin.r.porDia / topo * 100}%` }} />
      </div>
      <div className="pilulas">
        {fin.conta && <span className={diasEntre(hoje, fin.conta.data) <= 1 ? 'v' : ''}>{fin.conta.nome} {brl0(fin.conta.valor)} · {dm(fin.conta.data)}</span>}
        {fin.vr.map(v => <span key={v.nome}>{v.nome} {brl0(v.valor)}</span>)}
      </div>
    </Link>
  )
}

export function Casa({ casa, refeicoes, agora, hoje }: { casa: { atrasadas: unknown[]; pend: number; vencendo: { nome: string; validade: string | null }[] }; refeicoes: { titulo: string; ini: number }[]; agora: number; hoje: string }) {
  const n = casa.atrasadas.length + casa.pend
  return (
    <Link href="/casa" className="in-bl" style={cor('casa')}>
      <h3>Casa e comida</h3>
      <div className="grande titulo">{n}<small>{[casa.pend && `${casa.pend} ${casa.pend > 1 ? 'pendências' : 'pendência'}`, casa.atrasadas.length && `${casa.atrasadas.length} ${casa.atrasadas.length > 1 ? 'rotinas atrasadas' : 'rotina atrasada'}`].filter(Boolean).join(' · ') || 'tudo em dia'}</small></div>
      {refeicoes.length > 0 && <div className="fichas">{refeicoes.slice(0, 3).map(r => <span key={r.titulo + r.ini} className={r.ini < agora ? 'ok' : ''}>{r.titulo}<small>{`${Math.floor(r.ini / 60)}h${r.ini % 60 ? String(r.ini % 60).padStart(2, '0') : ''}`}</small></span>)}</div>}
      {casa.vencendo.length > 0 && <div className="etq">{casa.vencendo.slice(0, 3).map(e => { const d = diasEntre(hoje, e.validade!); return <span key={e.nome} className={d <= 0 ? 'v' : ''}>{e.nome} · {quandoDias(d)}</span> })}</div>}
    </Link>
  )
}

export function Look({ look }: { look: { clima: { min: number; max: number; chuva: number; chuvaHora: string | null } | null; usado: boolean; nomes: string[]; ocasiao: string } }) {
  const c = look.clima, esc = (t: number) => Math.min(100, Math.max(0, (t - 5) / 35 * 100))
  return (
    <Link href="/guarda-roupa" className="in-bl" style={cor('casa')}>
      <h3>{look.usado ? 'Look de hoje' : 'Look e clima'}</h3>
      <div className="grande titulo">{c ? `${c.min}°–${c.max}°` : look.ocasiao}</div>
      {c && <><div className="termo"><b style={{ left: `${esc(c.min)}%`, width: `${Math.max(4, esc(c.max) - esc(c.min))}%` }} /></div><div className="termo-esc"><span>5°</span><span>40°</span></div>
        {c.chuva >= 50 && <span className="chuva">Chuva {c.chuva}%{c.chuvaHora ? ` por volta das ${c.chuvaHora}` : ''}</span>}</>}
      <div className="pecas">{look.nomes.map(n => <span key={n}>{n}</span>)}</div>
    </Link>
  )
}

export function Eu({ diario, treino }: { diario: { hoje: number; umAno: string | null }; treino: string | null }) {
  const pontas = <div className="pontas"><span>{diario.hoje ? `${diario.hoje} registro${diario.hoje > 1 ? 's' : ''} hoje` : 'nada escrito hoje'}</span>{treino && <span>treino hoje: {treino}</span>}</div>
  return (
    <Link href="/diario" className="in-bl in-eu" style={cor('eu')}>
      <h3>Eu · Diário e treino</h3>
      <div className="corpo">
        {diario.umAno ? <><div className="aspa">“</div><q>{diario.umAno}<small>Diário · há um ano, hoje</small></q></> : <><div className="grande titulo">{diario.hoje || '—'}</div><q>Escreva o que aconteceu hoje.</q></>}
        {pontas}
      </div>
    </Link>
  )
}

type F7 = { ep: { id: string; titulo: string; proximo_ep: string | null; proximo_ep_info: string | null } | null; livro: { id: string; titulo: string; pagina_atual: number | null; paginas: number | null } | null; album: { id: string; titulo: string; artista: string } | null }
export function Cultura({ f7, hoje }: { f7: F7; hoje: string }) {
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i))
  const href = f7.ep ? `/filmes?t=${f7.ep.id}` : f7.livro ? `/livros?l=${f7.livro.id}` : `/musica?a=${f7.album!.id}`
  const pct = f7.livro?.paginas ? progresso(f7.livro.pagina_atual, f7.livro.paginas) : null
  return (
    <Link href={href} className="in-bl" style={cor('cultura')}>
      <h3>Cultura</h3>
      {f7.ep && <><div className="semana">{dias.map(d => <i key={d} className={`${d === hoje ? 'h' : ''} ${d === f7.ep!.proximo_ep ? 'e' : ''}`}>{DIA[new Date(`${d}T00:00:00Z`).getUTCDay()]}</i>)}</div>
        <p>{f7.ep.titulo}{f7.ep.proximo_ep_info ? ` · ${f7.ep.proximo_ep_info}` : ''} <small>· {f7.ep.proximo_ep === hoje ? 'sai hoje' : `sai ${dm(f7.ep.proximo_ep!)}`}</small></p></>}
      {f7.livro && <><p>{f7.livro.titulo} <small>· {pct != null ? `${pct}%` : `p. ${f7.livro.pagina_atual ?? 0}`}</small></p>{pct != null && <div className="prog"><i style={{ width: `${pct}%` }} /></div>}</>}
      {f7.album && <p><span className="eq"><i /><i /><i /></span>{f7.album.titulo} <small>· {f7.album.artista}</small></p>}
    </Link>
  )
}

export function Mundo({ aniv, doc, hoje }: { aniv: { id: string; nome: string; faltam: number; data: string; outros: number } | null; doc: { id: string; nome: string; vence_em: string | null } | null; hoje: string }) {
  const dd = doc?.vence_em ? diasPara(doc.vence_em, hoje) : null
  const pos = dd == null ? 0 : Math.min(100, Math.max(0, dd / 60 * 100))
  return (
    <Link href={aniv ? `/pessoas?p=${aniv.id}` : `/documentos?d=${doc!.id}`} className="in-bl in-mn" style={cor('mundo')}>
      <h3>Pessoas e documentos</h3>
      {aniv && <div className="topo"><div className="rasgo"><header>{MES[Number(aniv.data.slice(5, 7)) - 1]}</header><b className="titulo">{aniv.data.slice(8, 10)}</b><small>{aniv.faltam === 0 ? 'hoje' : `em ${aniv.faltam} ${aniv.faltam > 1 ? 'dias' : 'dia'}`}</small></div>
        <div><b>Aniversário · {aniv.nome}</b>{aniv.outros > 0 && <p><small>mais {aniv.outros} em 30 dias</small></p>}</div></div>}
      {doc?.vence_em && dd != null && <><p>{doc.nome} <small>· {quando(doc.vence_em, hoje)}</small></p>
        <div className="regua"><span style={{ left: '0%', transform: 'none' }}>hoje</span>{dd >= 0 && <span style={{ left: `${Math.max(pos, 12)}%` }}>{dd} dias</span>}<span className="b" style={{ left: '100%', transform: 'translateX(-100%)' }}>60 dias</span></div></>}
    </Link>
  )
}
