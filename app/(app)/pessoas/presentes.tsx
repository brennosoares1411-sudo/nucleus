'use client'
// Presentes (M29), aba de Pessoas: um armário com uma prateleira por mês. Ideia é caixa de papelão aberta; comprado e
// embrulhado viram caixa com papel e fita; entregue fica com o selo. Orçamento por ocasião, recebidos (para agradecer)
// e amigo secreto com link individual. Nada daqui vai para a IA.
import { useMemo, useState } from 'react'
import { Check, Copy, Gift, Link2, Plus, RefreshCw, Share, Trash2 } from 'lucide-react'
import { OCASIOES, STATUS, gastoPorOcasiao, ocasioesProximas, prateleiras, proxima, sugerirPessoa, type PresenteL, type Status } from '@/lib/presentes'
import { Campo, Dialogo, MESES, brl, dm, useRodar } from '../mundo-comum'
import { apagarAmigoSecreto, apagarDe, criarAmigoSecreto, resortearAmigo, salvarOrcamento, salvarPresente, type DadosPresente } from './acoes'
import type { Desejo, Pessoa, Presente } from './tela'

export type Orcamento = { ano: number; ocasiao: string; valor: number }
export type Participante = { id: string; sorteio_id: string; nome: string; pessoa_id: string | null; token: string; visto_em: string | null }
export type AmigoSecreto = { id: string; nome: string; data: string | null; valor: number | null; sorteado_em: string | null; participantes: Participante[] }

const NOME_STATUS: Record<Status, string> = { ideia: 'Ideia', comprado: 'Comprado', embrulhado: 'Embrulhado', entregue: 'Entregue' }
const curto = (p?: Pessoa) => p ? p.apelido || p.nome.split(' ')[0] : '?'
const CORES_PAPEL = ['#ff6d4d', '#5b8cff', '#34d27f', '#d38bff', '#ffb51f', '#2dd2bf', '#ff7eb6']
const corPapel = (id: string) => CORES_PAPEL[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES_PAPEL.length]
const nomeMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}${m.slice(5, 7) === '01' ? ` ${m.slice(0, 4)}` : ''}`

/** Presente do banco nos campos da lógica (antes da migração 0026, os campos novos têm padrão). */
export const comoL = (x: Presente): PresenteL => ({ id: x.id, pessoa_id: x.pessoa_id, nome: x.nome, status: x.status ?? (x.dado_em ? 'entregue' : 'ideia'), ocasiao: x.ocasiao ?? 'Aniversário',
  para_data: x.para_data ?? null, dado_em: x.dado_em, preco: x.preco == null ? null : Number(x.preco), direcao: x.direcao ?? 'dei', agradeci: Boolean(x.agradeci) })

type P = { pessoas: Pessoa[]; presentes: Presente[]; desejos: Desejo[]; orcamentos: Orcamento[]; amigos: AmigoSecreto[]; hoje: string; pronto: boolean; abrir: (id: string) => void }

export function AbaPresentes({ pessoas, presentes, desejos, orcamentos, amigos, hoje, pronto, abrir }: P) {
  const { ocupado, rodar } = useRodar()
  const ls = useMemo(() => presentes.map(comoL), [presentes])
  const pessoa = (id: string) => pessoas.find(p => p.id === id)
  const prox = useMemo(() => ocasioesProximas(pessoas, hoje, 60), [pessoas, hoje])
  const sugerida = sugerirPessoa(prox, ls) ?? pessoas[0]?.id ?? ''
  const vazio = (pid: string): DadosPresente => { const p = pessoa(pid); return { pessoa_id: pid, nome: '', dado_em: null, status: 'ideia', ocasiao: 'Aniversário', para_data: p?.aniversario ? proxima(p.aniversario, hoje) : null, preco: null, link: '', direcao: 'dei', agradeci: false, notas: '' } }
  const [ideia, setIdeia] = useState<DadosPresente>(() => vazio(sugerida))
  const [editando, setEditando] = useState<DadosPresente | null>(null)
  const [recebi, setRecebi] = useState(false)
  const [novoAmigo, setNovoAmigo] = useState(false)
  const ano = Number(hoje.slice(0, 4))
  const dei = ls.filter(x => x.direcao === 'dei')
  const arm = prateleiras(dei.filter(x => x.status !== 'entregue' || (x.dado_em ?? x.para_data ?? '') >= hoje.slice(0, 7)), hoje, x => pessoa(x.pessoa_id)?.aniversario ?? null)
  const gastos = gastoPorOcasiao(ls, ano)
  const ocasioesOrc = [...new Set([...OCASIOES.filter(o => o !== 'Outro'), ...orcamentos.filter(o => o.ano === ano).map(o => o.ocasiao), ...gastos.keys()])]
  const recebidos = ls.filter(x => x.direcao === 'recebi').sort((a, b) => (b.dado_em ?? b.para_data ?? '').localeCompare(a.dado_em ?? a.para_data ?? ''))
  const editar = (x: PresenteL) => { const o = presentes.find(y => y.id === x.id)!; setEditando({ id: o.id, pessoa_id: o.pessoa_id, nome: o.nome, dado_em: o.dado_em, desejo_id: o.desejo_id ?? null, status: x.status, ocasiao: x.ocasiao, para_data: x.para_data, preco: x.preco, link: o.link ?? '', direcao: x.direcao, agradeci: x.agradeci, notas: o.notas ?? '' }) }
  const ordemPessoas = [...new Set([...prox.map(o => o.pessoa_id).filter(Boolean) as string[], ...pessoas.map(p => p.id)])]

  return (
    <div className="pr">
      {!pronto && <p className="pr-aviso">Para status, preço, orçamento e amigo secreto, rode a migração 0026 no Supabase.</p>}

      <form className="pr-nova" onSubmit={e => { e.preventDefault(); rodar(() => salvarPresente(ideia), 'Ideia guardada no armário', () => setIdeia(vazio(ideia.pessoa_id))) }}>
        <Gift size={20} />
        <span className="pr-nova-t titulo">Ideia para</span>
        <select value={ideia.pessoa_id} onChange={e => setIdeia({ ...vazio(e.target.value), nome: ideia.nome, preco: ideia.preco })} aria-label="Para quem">
          {ordemPessoas.map(id => { const p = pessoa(id)!; const o = prox.find(x => x.pessoa_id === id); return <option key={id} value={id}>{p.nome}{o ? ` · ${o.faltam === 0 ? 'hoje' : `em ${o.faltam} d`}` : ''}</option> })}
        </select>
        <input required value={ideia.nome} placeholder="o que ela comentou que queria" onChange={e => setIdeia({ ...ideia, nome: e.target.value })} aria-label="Presente" />
        <input type="number" min={0} inputMode="decimal" className="pr-preco" value={ideia.preco ?? ''} placeholder="R$" onChange={e => setIdeia({ ...ideia, preco: e.target.value === '' ? null : Number(e.target.value) })} aria-label="Preço" />
        <button className="botao" disabled={ocupado || !ideia.pessoa_id}>Guardar</button>
      </form>

      {prox.length > 0 && <div className="pr-vem"><span className="pr-rot">Vem aí</span>{prox.slice(0, 8).map(o => {
        const n = o.pessoa_id ? dei.filter(x => x.pessoa_id === o.pessoa_id && x.status !== 'entregue').length : dei.filter(x => x.ocasiao === 'Natal' && x.status !== 'entregue').length
        return <button key={`${o.titulo}${o.data}`} className="pr-vem-it" onClick={() => o.pessoa_id ? setIdeia(vazio(o.pessoa_id)) : setIdeia({ ...ideia, ocasiao: 'Natal', para_data: o.data })}>
          <b>{o.pessoa_id ? curto(pessoa(o.pessoa_id)) : o.titulo}</b><small>{o.faltam === 0 ? 'hoje' : `${dm(o.data)} · ${o.faltam} d`}</small><em className={n ? '' : 'nada'}>{n ? `${n} ${n === 1 ? 'presente' : 'presentes'}` : 'sem ideia'}</em></button> })}</div>}

      <div className="pr-grade">
        <section className="pr-armario" aria-label="Armário de presentes">
          <div className="pr-armario-topo titulo">Armário</div>
          {arm.meses.map(m => <div key={m.mes} className="pr-prat">
            <span className="pr-mes">{nomeMes(m.mes)}</span>
            <div className="pr-caixas">
              {m.caixas.map(x => <Caixa key={x.id} x={x} p={pessoa(x.pessoa_id)} onClick={() => editar(x)} />)}
              {prox.filter(o => o.data.startsWith(m.mes) && o.pessoa_id && !m.caixas.some(x => x.pessoa_id === o.pessoa_id)).map(o =>
                <button key={o.pessoa_id} className="pr-vaga" onClick={() => setIdeia(vazio(o.pessoa_id!))} title="Anotar uma ideia"><Plus size={14} />{curto(pessoa(o.pessoa_id!))} · {dm(o.data)}</button>)}
            </div>
          </div>)}
          {arm.sem.length > 0 && <div className="pr-prat"><span className="pr-mes">sem data</span><div className="pr-caixas">{arm.sem.map(x => <Caixa key={x.id} x={x} p={pessoa(x.pessoa_id)} onClick={() => editar(x)} />)}</div></div>}
        </section>

        <div className="pr-lado">
          <section className="pr-box"><div className="pr-rot">Orçamento {ano}</div>
            {ocasioesOrc.map(o => <Orc key={o} ocasiao={o} gasto={gastos.get(o) ?? 0} limite={orcamentos.find(x => x.ano === ano && x.ocasiao === o)?.valor ?? null} pronto={pronto} salvar={v => rodar(() => salvarOrcamento(ano, o, v), 'Orçamento guardado')} />)}
            <p className="pr-suave">Conta o que você deu e já comprou, pela data do presente.</p>
          </section>

          <section className="pr-box"><div className="pr-rot">Recebidos<button className="pv-chip" disabled={!pronto} onClick={() => setRecebi(true)}><Plus size={13} />Ganhei</button></div>
            {!recebidos.length && <p className="pr-suave">O que você ganha fica aqui, para lembrar de agradecer e não dar o mesmo de volta.</p>}
            {recebidos.slice(0, 12).map(x => <div key={x.id} className="pr-rec">
              <button className="pr-rec-t" onClick={() => editar(x)}><b>{x.nome}</b><small>de {curto(pessoa(x.pessoa_id))}{x.dado_em ?? x.para_data ? ` · ${dm((x.dado_em ?? x.para_data)!)}` : ''}</small></button>
              <button className={`pv-chip${x.agradeci ? ' pr-ok' : ''}`} disabled={ocupado} onClick={() => { rodar(() => salvarPresente({ id: x.id, pessoa_id: x.pessoa_id, nome: x.nome, dado_em: x.dado_em, status: x.status, agradeci: !x.agradeci })) }}>{x.agradeci ? <><Check size={13} />agradeci</> : 'agradecer'}</button>
            </div>)}
          </section>

          <section className="pr-box"><div className="pr-rot">Amigo secreto<button className="pv-chip" disabled={!pronto} onClick={() => setNovoAmigo(true)}><Plus size={13} />Novo</button></div>
            {!amigos.length && <p className="pr-suave">Sorteio com um link para cada pessoa. Cada um vê só quem tirou; nem esta tela mostra o resultado.</p>}
            {amigos.map(a => <Amigo key={a.id} a={a} />)}
          </section>
        </div>
      </div>

      {editando && <EditarPresente d={editando} pessoas={pessoas} desejos={desejos} historico={ls.filter(x => x.pessoa_id === editando.pessoa_id && x.id !== editando.id)} hoje={hoje} pronto={pronto} fechar={() => setEditando(null)} abrirPessoa={abrir} />}
      {recebi && <EditarPresente d={{ ...vazio(pessoas[0]?.id ?? ''), direcao: 'recebi', status: 'entregue', dado_em: hoje, para_data: null }} pessoas={pessoas} desejos={desejos} historico={[]} hoje={hoje} pronto={pronto} fechar={() => setRecebi(false)} abrirPessoa={abrir} />}
      {novoAmigo && <NovoAmigo pessoas={pessoas} hoje={hoje} fechar={() => setNovoAmigo(false)} />}
    </div>
  )
}

function Caixa({ x, p, onClick }: { x: PresenteL; p?: Pessoa; onClick: () => void }) {
  return <button className={`pr-caixa pr-${x.status}`} style={{ '--papel': corPapel(x.id) } as React.CSSProperties} onClick={onClick} title={`${x.nome} · ${NOME_STATUS[x.status]}`}>
    <span className="pr-tampa" aria-hidden /><span className="pr-corpo" aria-hidden />
    <span className="pr-etq"><b>{curto(p)}</b><small>{x.nome}</small>{x.preco != null && <small>{brl(x.preco)}</small>}</span>
  </button>
}

function Orc({ ocasiao, gasto, limite, pronto, salvar }: { ocasiao: string; gasto: number; limite: number | null; pronto: boolean; salvar: (v: number | null) => void }) {
  const [v, setV] = useState(limite == null ? '' : String(limite))
  const passou = limite != null && gasto > limite
  return <div className="pr-orc">
    <span>{ocasiao}</span>
    <span className="pr-orc-b"><i className={passou ? 'passou' : ''} style={{ width: `${limite ? Math.min(100, gasto / limite * 100) : gasto ? 100 : 0}%` }} /></span>
    <small className={passou ? 'pr-passou' : ''}>{brl(gasto)}{limite != null ? ` de` : ''}</small>
    <input type="number" min={0} inputMode="decimal" placeholder="limite" disabled={!pronto} value={v} onChange={e => setV(e.target.value)}
      onBlur={() => { const n = v === '' ? null : Number(v); if (n !== limite) salvar(n) }} aria-label={`Limite para ${ocasiao}`} />
  </div>
}

function EditarPresente({ d, pessoas, desejos, historico, hoje, pronto, fechar, abrirPessoa }: { d: DadosPresente; pessoas: Pessoa[]; desejos: Desejo[]; historico: PresenteL[]; hoje: string; pronto: boolean; fechar: () => void; abrirPessoa: (id: string) => void }) {
  const { ocupado, rodar } = useRodar()
  const [f, setF] = useState(d)
  const recebido = f.direcao === 'recebi'
  const jaDei = historico.filter(x => x.direcao === 'dei' && x.status === 'entregue')
  return (
    <Dialogo titulo={d.id ? (recebido ? 'Presente recebido' : 'Presente') : recebido ? 'Ganhei um presente' : 'Novo presente'} fechar={fechar}>
      <form onSubmit={e => { e.preventDefault(); rodar(() => salvarPresente(f), 'Guardado', fechar) }}>
        <div className="mu-grade2">
          <Campo nome={recebido ? 'O que ganhei' : 'Presente'}><input autoFocus={!d.id} required value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} list="pr-desejos" /></Campo>
          <Campo nome={recebido ? 'De quem' : 'Para quem'}><select value={f.pessoa_id} onChange={e => setF({ ...f, pessoa_id: e.target.value })}>{pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
        </div>
        <datalist id="pr-desejos">{desejos.map(w => <option key={w.id} value={w.nome} />)}</datalist>
        {pronto && <>
          {!recebido && <Campo nome="Andamento"><span className="mu-chips">{STATUS.map(s => <button type="button" key={s} className="mu-chip" aria-pressed={f.status === s} onClick={() => setF({ ...f, status: s, dado_em: s === 'entregue' ? f.dado_em ?? hoje : null })}>{NOME_STATUS[s]}</button>)}</span></Campo>}
          <div className="mu-grade2">
            <Campo nome="Ocasião"><select value={f.ocasiao} onChange={e => setF({ ...f, ocasiao: e.target.value })}>{[...new Set([...OCASIOES, f.ocasiao ?? 'Aniversário'])].map(o => <option key={o}>{o}</option>)}</select></Campo>
            <Campo nome={recebido ? 'Quando ganhei' : f.status === 'entregue' ? 'Dei em' : 'Para quando'}>
              <input type="date" value={(f.status === 'entregue' ? f.dado_em : f.para_data) ?? ''} onChange={e => setF(f.status === 'entregue' ? { ...f, dado_em: e.target.value || null } : { ...f, para_data: e.target.value || null })} /></Campo>
            <Campo nome="Preço (R$)"><input type="number" min={0} step="0.01" inputMode="decimal" value={f.preco ?? ''} onChange={e => setF({ ...f, preco: e.target.value === '' ? null : Number(e.target.value) })} /></Campo>
            <Campo nome="Link"><input type="url" value={f.link ?? ''} placeholder="https://" onChange={e => setF({ ...f, link: e.target.value })} /></Campo>
          </div>
          {recebido && <label className="pr-check"><input type="checkbox" checked={Boolean(f.agradeci)} onChange={e => setF({ ...f, agradeci: e.target.checked })} />Já agradeci</label>}
          <Campo nome="Notas"><input value={f.notas ?? ''} placeholder="tamanho M, cor azul, ela falou no aniversário da Lia" onChange={e => setF({ ...f, notas: e.target.value })} /></Campo>
        </>}
        {!recebido && jaDei.length > 0 && <p className="pr-suave">Já deu para essa pessoa: {jaDei.map(x => x.nome).join(', ')}.</p>}
        <div className="mu-acoes">
          <button className="botao" disabled={ocupado}>Guardar</button>
          {f.link && <a className="botao secundario" href={f.link} target="_blank" rel="noreferrer"><Link2 size={15} />Abrir link</a>}
          <button type="button" className="botao secundario" onClick={() => { fechar(); abrirPessoa(f.pessoa_id) }}>Ver a pessoa</button>
          {d.id && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => confirm(`Apagar ${f.nome}?`) && rodar(() => apagarDe('presentes', d.id!), 'Apagado', fechar)}><Trash2 size={15} /></button>}
        </div>
      </form>
    </Dialogo>
  )
}

function Amigo({ a }: { a: AmigoSecreto }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [aberto, setAberto] = useState(false)
  const link = (t: string) => `${location.origin}/amigo/${t}`
  const mandar = async (x: Participante) => {
    const url = link(x.token), texto = `Amigo secreto "${a.nome}": abra para ver quem você tirou (só você vê).`
    try { if (navigator.share) await navigator.share({ title: a.nome, text: texto, url }); else { await navigator.clipboard.writeText(`${texto} ${url}`); avisar(`Link de ${x.nome} copiado`) } } catch { /* cancelou */ }
  }
  const vistos = a.participantes.filter(x => x.visto_em).length
  return <div className="pr-amigo">
    <button className="pr-amigo-t" onClick={() => setAberto(!aberto)}><b>{a.nome}</b><small>{[a.data && dm(a.data), a.valor != null && `até ${brl(a.valor)}`, `${a.participantes.length} pessoas`, `${vistos} já viram`].filter(Boolean).join(' · ')}</small></button>
    {aberto && <>
      {a.participantes.map(x => <div key={x.id} className="pr-part"><span>{x.nome}{x.visto_em ? <Check size={13} /> : null}</span>
        <button className="pv-chip" onClick={() => mandar(x)}>{'share' in navigator ? <Share size={13} /> : <Copy size={13} />}Mandar link</button></div>)}
      <div className="mu-acoes">
        <button className="pv-chip" disabled={ocupado} onClick={() => confirm('Sortear de novo? Quem já viu verá outro nome.') && rodar(() => resortearAmigo(a.id), 'Sorteado de novo')}><RefreshCw size={13} />Sortear de novo</button>
        <button className="pv-chip" disabled={ocupado} onClick={() => confirm(`Apagar "${a.nome}"? Os links param de funcionar.`) && rodar(() => apagarAmigoSecreto(a.id), 'Apagado')}><Trash2 size={13} />Apagar</button>
      </div>
      <p className="pr-suave">Você também tem um link, se participa. Abrir o link de outra pessoa mostra o resultado dela.</p>
    </>}
  </div>
}

function NovoAmigo({ pessoas, hoje, fechar }: { pessoas: Pessoa[]; hoje: string; fechar: () => void }) {
  const { ocupado, rodar } = useRodar()
  const [nome, setNome] = useState(`Amigo secreto ${Number(hoje.slice(0, 4)) + (hoje.slice(5) > '12-26' ? 1 : 0)}`)
  const [data, setData] = useState(proxima('12-24', hoje))
  const [valor, setValor] = useState<number | null>(null)
  const [ps, setPs] = useState<{ nome: string; pessoa_id: string | null }[]>([{ nome: 'Eu', pessoa_id: null }])
  const [livre, setLivre] = useState('')
  const [busca, setBusca] = useState('')
  const tem = (id: string) => ps.some(x => x.pessoa_id === id)
  const achadas = busca.trim() ? pessoas.filter(p => !tem(p.id) && `${p.nome} ${p.apelido ?? ''}`.toLowerCase().includes(busca.toLowerCase())).slice(0, 8) : []
  return (
    <Dialogo titulo="Novo amigo secreto" fechar={fechar}>
      <form onSubmit={e => { e.preventDefault(); rodar(() => criarAmigoSecreto({ nome, data, valor, participantes: ps }), 'Sorteado! Agora mande o link de cada um.', fechar) }}>
        <Campo nome="Nome"><input required value={nome} onChange={e => setNome(e.target.value)} /></Campo>
        <div className="mu-grade2">
          <Campo nome="Dia da troca"><input type="date" value={data} onChange={e => setData(e.target.value)} /></Campo>
          <Campo nome="Valor sugerido (R$)"><input type="number" min={0} inputMode="decimal" value={valor ?? ''} onChange={e => setValor(e.target.value === '' ? null : Number(e.target.value))} /></Campo>
        </div>
        <Campo nome={`Participantes (${ps.length})`}><span className="mu-chips">{ps.map((x, i) => <button type="button" key={`${x.nome}${i}`} className="mu-chip" aria-pressed onClick={() => setPs(ps.filter((_, k) => k !== i))} title="Tirar">{x.nome} ×</button>)}</span></Campo>
        <div className="mu-grade2">
          <Campo nome="Das suas pessoas"><input value={busca} placeholder="procurar" onChange={e => setBusca(e.target.value)} /></Campo>
          <Campo nome="Ou só o nome"><span className="pr-livre"><input value={livre} placeholder="ex.: Tio Beto" onChange={e => setLivre(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (livre.trim()) { setPs([...ps, { nome: livre.trim(), pessoa_id: null }]); setLivre('') } } }} />
            <button type="button" className="pv-chip" disabled={!livre.trim()} onClick={() => { setPs([...ps, { nome: livre.trim(), pessoa_id: null }]); setLivre('') }}>+</button></span></Campo>
        </div>
        {achadas.length > 0 && <span className="mu-chips">{achadas.map(p => <button type="button" key={p.id} className="mu-chip" onClick={() => { setPs([...ps, { nome: curto(p), pessoa_id: p.id }]); setBusca('') }}>+ {p.nome}</button>)}</span>}
        <p className="pr-suave">O sorteio forma uma roda: ninguém tira a si mesmo e ninguém tira quem o tirou. O resultado fica guardado só no servidor.</p>
        <div className="mu-acoes"><button className="botao" disabled={ocupado || ps.length < 3}>Sortear</button></div>
      </form>
    </Dialogo>
  )
}
