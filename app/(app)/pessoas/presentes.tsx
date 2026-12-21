'use client'
// Presentes (M29), aba de Pessoas: o que falta dar, por ocasião (a mais próxima primeiro), com o próximo passo num toque.
// Ao lado, orçamento por ocasião, amigo secreto com link individual e recebidos (para agradecer). Nada daqui vai para a IA.
import { useMemo, useState } from 'react'
import { Check, Copy, Link2, Plus, RefreshCw, Share, Trash2 } from 'lucide-react'
import { OCASIOES, STATUS, gastoPorOcasiao, ocasioesProximas, proxima, sugerirPessoa, type PresenteL, type Status } from '@/lib/presentes'
import { Campo, Dialogo, brl, dm, dma, useRodar } from '../mundo-comum'
import { chamar } from '@/lib/letreiro'
import { Dobrado, NomeArte } from '../mundo-novo'
import { apagarAmigoSecreto, apagarDe, criarAmigoSecreto, resortearAmigo, salvarOrcamento, salvarPresente, type DadosPresente } from './acoes'
import type { Desejo, Pessoa, Presente } from './tela'

export type Orcamento = { ano: number; ocasiao: string; valor: number }
export type Participante = { id: string; sorteio_id: string; nome: string; pessoa_id: string | null; token: string; visto_em: string | null }
export type AmigoSecreto = { id: string; nome: string; data: string | null; valor: number | null; sorteado_em: string | null; participantes: Participante[] }

const NOME_STATUS: Record<Status, string> = { ideia: 'Ideia', comprado: 'Comprado', embrulhado: 'Embrulhado', entregue: 'Entregue' }
const curto = (p?: Pessoa) => p ? chamar(p) : '?'

/** Presente do banco nos campos da lógica (antes da migração 0026, os campos novos têm padrão). */
export const comoL = (x: Presente): PresenteL => ({ id: x.id, pessoa_id: x.pessoa_id, nome: x.nome, status: x.status ?? (x.dado_em ? 'entregue' : 'ideia'), ocasiao: x.ocasiao ?? 'Aniversário',
  para_data: x.para_data ?? null, dado_em: x.dado_em, preco: x.preco == null ? null : Number(x.preco), direcao: x.direcao ?? 'dei', agradeci: Boolean(x.agradeci) })

/** Ainda por dar: ideia, comprado ou embrulhado. */
export const aFazer = (x: Presente) => { const l = comoL(x); return l.direcao === 'dei' && l.status !== 'entregue' }

/** O próximo passo de um presente, com um toque. Só manda o que muda: o resto fica como está no banco. */
function BotaoPasso({ x, hoje, pronto, classe = 'v' }: { x: Presente; hoje: string; pronto: boolean; classe?: string }) {
  const { ocupado, rodar } = useRodar()
  const compra = pronto && comoL(x).status === 'ideia'
  const base = { id: x.id, pessoa_id: x.pessoa_id, nome: x.nome, desejo_id: x.desejo_id }
  return <button className={`mn-bt ${classe}`} disabled={ocupado} onClick={() => rodar(() => salvarPresente(compra ? { ...base, status: 'comprado', dado_em: null } : { ...base, status: 'entregue', dado_em: hoje }), compra ? 'Comprado' : 'Marcado como dado')}>{compra ? 'Comprei' : 'Já dei'}</button>
}

/** A linha do presente no destaque e na ficha. */
export function LinhaPresente({ x, hoje, pronto, apagar, deOnde }: { x: Presente; hoje: string; pronto: boolean; apagar?: boolean; deOnde?: string }) {
  const { ocupado, rodar } = useRodar()
  const l = comoL(x)
  return <div className="mn-pres"><span><b>{x.nome}</b><small>{[l.preco != null && brl(l.preco), l.status, l.ocasiao !== 'Aniversário' && l.ocasiao, deOnde].filter(Boolean).join(' · ')}</small></span>
    <BotaoPasso x={x} hoje={hoje} pronto={pronto} />
    {apagar && <button className="mn-x" disabled={ocupado} aria-label={`Apagar ${x.nome}`} onClick={() => confirm(`Apagar "${x.nome}"?`) && rodar(() => apagarDe('presentes', x.id))}>×</button>}</div>
}

type P = { pessoas: Pessoa[]; presentes: Presente[]; desejos: Desejo[]; orcamentos: Orcamento[]; amigos: AmigoSecreto[]; hoje: string; pronto: boolean; abrir: (id: string) => void }

export function AbaPresentes({ pessoas, presentes, desejos, orcamentos, amigos, hoje, pronto, abrir }: P) {
  const { ocupado, rodar } = useRodar()
  const ls = useMemo(() => presentes.map(comoL), [presentes])
  const pessoa = (id: string) => pessoas.find(p => p.id === id)
  const prox = useMemo(() => ocasioesProximas(pessoas, hoje, 60), [pessoas, hoje])
  const vazio = (pid: string): DadosPresente => { const p = pessoa(pid); return { pessoa_id: pid, nome: '', dado_em: null, status: 'ideia', ocasiao: 'Aniversário', para_data: p?.aniversario ? proxima(p.aniversario, hoje) : null, preco: null, link: '', direcao: 'dei', agradeci: false, notas: '' } }
  const [editando, setEditando] = useState<DadosPresente | null>(null)
  const [novoAmigo, setNovoAmigo] = useState(false)
  const ano = Number(hoje.slice(0, 4))
  const dei = ls.filter(x => x.direcao === 'dei')
  const dados = dei.filter(x => x.status === 'entregue').sort((a, b) => (b.dado_em ?? '').localeCompare(a.dado_em ?? ''))
  const gastos = gastoPorOcasiao(ls, ano)
  const ocasioesOrc = [...new Set([...OCASIOES.filter(o => o !== 'Outro'), ...orcamentos.filter(o => o.ano === ano).map(o => o.ocasiao), ...gastos.keys()])]
  const recebidos = ls.filter(x => x.direcao === 'recebi').sort((a, b) => (b.dado_em ?? b.para_data ?? '').localeCompare(a.dado_em ?? a.para_data ?? ''))
  const editar = (id: string) => { const o = presentes.find(y => y.id === id)!, x = comoL(o); setEditando({ id: o.id, pessoa_id: o.pessoa_id, nome: o.nome, dado_em: o.dado_em, desejo_id: o.desejo_id ?? null, status: x.status, ocasiao: x.ocasiao, para_data: x.para_data, preco: x.preco, link: o.link ?? '', direcao: x.direcao, agradeci: x.agradeci, notas: o.notas ?? '' }) }
  // Por ocasião, a mais próxima primeiro. Sem data marcada, vale o próximo aniversário da pessoa.
  const quando = (x: PresenteL) => { const a = pessoa(x.pessoa_id)?.aniversario; return x.para_data ?? (x.ocasiao === 'Aniversário' && a ? proxima(a, hoje) : null) }
  const porOcasiao = new Map<string, PresenteL[]>()
  for (const x of dei.filter(x => x.status !== 'entregue').sort((a, b) => (quando(a) ?? '9').localeCompare(quando(b) ?? '9'))) porOcasiao.set(x.ocasiao, [...porOcasiao.get(x.ocasiao) ?? [], x])
  const faltam = prox.filter(o => o.pessoa_id && pessoa(o.pessoa_id) && !dei.some(x => x.pessoa_id === o.pessoa_id && x.status !== 'entregue'))
  const linha = (x: PresenteL, fim: React.ReactNode, sub: string) => { const p = pessoa(x.pessoa_id)
    return p && <div key={x.id} className="pe-pl"><button className="mn-pc" aria-label={`Abrir ${p.nome}`} onClick={() => abrir(p.id)}><NomeArte id={p.id} nome={curto(p)} /></button>
      <button className="pe-pl-t" onClick={() => editar(x.id)}><b>{x.nome}</b><small>{sub}</small></button><span className="pe-pl-f">{fim}</span></div> }

  return (
    <div className="pr">
      {!pronto && <p className="pr-aviso">Para status, preço, orçamento e amigo secreto, rode a migração 0026 no Supabase.</p>}
      <div className="pe-duas">
        <div>
          <div className="mn-chs"><button className="mn-bt" disabled={!pessoas.length} onClick={() => setEditando(vazio(sugerirPessoa(prox, ls) ?? pessoas[0].id))}><Plus />Nova ideia</button></div>
          {faltam.length > 0 && <section className="pe-oc"><h3>Ainda sem ideia</h3><div className="mn-chs">{faltam.map(o => <button key={o.pessoa_id} className="mn-ch" onClick={() => setEditando(vazio(o.pessoa_id!))}><Plus />{curto(pessoa(o.pessoa_id!))}, {dm(o.data)}</button>)}</div></section>}
          {!porOcasiao.size && <p className="mn-nada">Nenhum presente para dar. Anote uma ideia aqui ou na ficha de alguém.</p>}
          {[...porOcasiao].map(([o, l]) => <section key={o} className="pe-oc"><h3>{o === 'Aniversário' ? 'Aniversários' : o}<small>{l.length}</small></h3>
            {l.map(x => { const d = quando(x)
              return linha(x, <><span className={`pe-est ${x.status}`}>{x.status}</span><BotaoPasso x={presentes.find(y => y.id === x.id)!} hoje={hoje} pronto={pronto} classe="s" /></>, [x.preco != null && brl(x.preco), d && dm(d)].filter(Boolean).join(' · ') || 'sem data') })}</section>)}
          {dados.length > 0 && <Dobrado titulo="Já dei" sub={dados.length}>{dados.map(x => linha(x, null, [x.dado_em && dma(x.dado_em), x.ocasiao, x.preco != null && brl(x.preco)].filter(Boolean).join(' · ')))}</Dobrado>}
        </div>

        <div>
          <section className="pr-box"><h3 className="mn-h3">Orçamento de {ano}</h3>
            {ocasioesOrc.map(o => <Orc key={o} ocasiao={o} gasto={gastos.get(o) ?? 0} limite={orcamentos.find(x => x.ano === ano && x.ocasiao === o)?.valor ?? null} pronto={pronto} salvar={v => rodar(() => salvarOrcamento(ano, o, v), 'Orçamento guardado')} />)}
            <p className="pr-suave">Conta o que você deu e já comprou, pela data do presente.</p>
          </section>
          <section className="pr-box"><header><h3 className="mn-h3">Amigo secreto</h3><button className="mn-bt s" disabled={!pronto} onClick={() => setNovoAmigo(true)}><Plus />Novo</button></header>
            {!amigos.length && <p className="pr-suave">Sorteio com um link para cada pessoa. Cada um vê só quem tirou; nem esta tela mostra o resultado.</p>}
            {amigos.map(a => <Amigo key={a.id} a={a} />)}
          </section>
          <section className="pr-box"><header><h3 className="mn-h3">Recebidos</h3><button className="mn-bt s" disabled={!pronto || !pessoas.length} onClick={() => setEditando({ ...vazio(pessoas[0].id), direcao: 'recebi', status: 'entregue', dado_em: hoje, para_data: null })}><Plus />Ganhei</button></header>
            {!recebidos.length && <p className="pr-suave">O que você ganha fica aqui, para lembrar de agradecer e não dar o mesmo de volta.</p>}
            {recebidos.map(x => <div key={x.id} className="pr-rec">
              <button className="pr-rec-t" onClick={() => editar(x.id)}><b>{x.nome}</b><small>de {curto(pessoa(x.pessoa_id))}{x.dado_em ?? x.para_data ? ` · ${dm((x.dado_em ?? x.para_data)!)}` : ''}</small></button>
              <button className="mn-ch" aria-pressed={x.agradeci} disabled={ocupado} onClick={() => { rodar(() => salvarPresente({ id: x.id, pessoa_id: x.pessoa_id, nome: x.nome, desejo_id: presentes.find(y => y.id === x.id)?.desejo_id, dado_em: x.dado_em, status: x.status, agradeci: !x.agradeci })) }}>{x.agradeci ? <><Check />Agradeci</> : 'Agradecer'}</button>
            </div>)}
          </section>
        </div>
      </div>

      {editando && <EditarPresente key={editando.id ?? `${editando.pessoa_id}${editando.direcao}`} d={editando} pessoas={pessoas} desejos={desejos} historico={ls.filter(x => x.pessoa_id === editando.pessoa_id && x.id !== editando.id)} hoje={hoje} pronto={pronto} fechar={() => setEditando(null)} abrirPessoa={abrir} />}
      {novoAmigo && <NovoAmigo pessoas={pessoas} hoje={hoje} fechar={() => setNovoAmigo(false)} />}
    </div>
  )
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
