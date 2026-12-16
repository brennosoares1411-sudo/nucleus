'use client'
// Pessoas, ideias escolhidas: agenda de abas (E44), galhos por grupo (E43), mapa por cidade (F66), encontros de grupo (F65) e os grupos em si.
import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { coordenadaDaCidade } from '@/lib/cidades'
import { dma, useRodar } from '../mundo-comum'
import { CORES_GRUPO, nomesDe, type Grupo } from '@/lib/familia'
import { apagarDe, apagarGrupo, responderEncontro, salvarEncontroGrupo, salvarGrupo } from './acoes'
import type { Pessoa } from './tela'

const Mapa = dynamic(() => import('../lugares/mapa'), { ssr: false, loading: () => <div className="mapa" /> })
const CORES_ABA = ['#ffb4a2', '#9bd1ff', '#c9e88a', '#ffd66b', '#d8b4fe', '#7fe0cf', '#ffc2dd', '#b8c4ff']
const curto = (p: Pessoa) => p.apelido || p.nome.split(' ')[0]
const inicial = (p: Pessoa) => (p.nome.normalize('NFD').replace(/\p{M}/gu, '')[0] ?? '#').toUpperCase().replace(/[^A-Z]/, '#')

export type EncontroGrupo = { id: string; grupo_id: string; nome: string; data: string; local: string | null; confirmados: Record<string, 'sim' | 'nao'> }

/** E44: agenda telefônica. As abas são as letras; a folha mostra o nome e a história de cada um (Como conheci). */
export function AgendaAbas({ pessoas, grupos, abrir }: { pessoas: Pessoa[]; grupos: Grupo[]; abrir: (id: string) => void }) {
  const letras = useMemo(() => [...new Set(pessoas.map(inicial))].sort(), [pessoas])
  const [letra, setLetra] = useState(letras[0] ?? 'A')
  const ativa = letras.includes(letra) ? letra : letras[0]
  const lista = pessoas.filter(p => inicial(p) === ativa)
  if (!pessoas.length) return <p className="livre">Ninguém ainda.</p>
  return (
    <div className="agenda-abas">
      <div className="abas-letras" role="tablist" aria-label="Letras">
        {letras.map((l, i) => <button key={l} role="tab" aria-selected={l === ativa} style={{ '--a': CORES_ABA[i % CORES_ABA.length] } as React.CSSProperties} onClick={() => setLetra(l)}>{l}</button>)}
      </div>
      <div className="folha-agenda">
        {lista.map(p => <button key={p.id} className="folha-item" onClick={() => abrir(p.id)}>
          <b>{p.nome}</b>
          <small>{[...nomesDe(p, grupos), p.cidade].filter(Boolean).join(' · ') || ' '}</small>
          <span>{p.como_conheci ? `“${p.como_conheci}”` : <i>Como conheci: ainda sem história</i>}</span>
        </button>)}
      </div>
    </div>
  )
}

/** E43: um galho por grupo; cada folha é uma pessoa. */
export function GalhosPorGrupo({ pessoas, grupos: todos, abrir }: { pessoas: Pessoa[]; grupos: Grupo[]; abrir: (id: string) => void }) {
  const grupos = useMemo(() => {
    const l: [string, Pessoa[], string][] = todos.filter(g => !g.discreto).map(g => [g.nome, pessoas.filter(p => p.grupos.includes(g.id)), g.cor])
    l.push(['Sem grupo', pessoas.filter(p => !p.grupos.length), CORES_ABA[7]])
    return l.filter(([, ps]) => ps.length).sort((a, b) => b[1].length - a[1].length)
  }, [pessoas, todos])
  if (!pessoas.length) return null
  return (
    <div className="mu-bloco galhos">
      <div className="mu-rot">Galhos<small>um por grupo</small></div>
      <div className="galhos-copa">
        {grupos.map(([g, ps, cor]) => <div key={g} className="galho" style={{ '--a': cor } as React.CSSProperties}>
          <b>{g}</b>
          <div className="folhas">{ps.map(p => <button key={p.id} className="folha" onClick={() => abrir(p.id)} title={p.nome}>{curto(p)}</button>)}</div>
        </div>)}
      </div>
      <div className="tronco" aria-hidden="true" />
    </div>
  )
}

/** F66: as pessoas num mapa, uma marca por cidade com o total. */
export function MapaPessoas({ pessoas, grupos, abrir }: { pessoas: Pessoa[]; grupos: Grupo[]; abrir: (id: string) => void }) {
  const [cidade, setCidade] = useState<string | null>(null)
  const { pinos, semLugar, porCidade } = useMemo(() => {
    const por = new Map<string, Pessoa[]>(), sem: Pessoa[] = []
    for (const p of pessoas) {
      const c = p.cidade?.trim()
      if (!c || !coordenadaDaCidade(c)) { sem.push(p); continue }
      const chave = c.split(/[,/–-]/)[0].trim()
      por.set(chave, [...(por.get(chave) ?? []), p])
    }
    const pinos = [...por].map(([nome, ps], i) => { const [lat, lng] = coordenadaDaCidade(nome)!; return { id: nome, lat, lng, letra: String(ps.length), cor: CORES_ABA[i % CORES_ABA.length], quero: false, nome } })
    return { pinos, semLugar: sem, porCidade: por }
  }, [pessoas])
  const lista = cidade ? porCidade.get(cidade) ?? [] : []
  return (
    <div className="mu-duas">
      <div className="mu-pilha">{pinos.length ? <Mapa pinos={pinos} aoAbrir={setCidade} /> : <p className="livre">Preencha a cidade nas fichas (ex.: “Curitiba, PR”) para ver o mapa.</p>}</div>
      <div className="mu-pilha">
        <div className="mu-bloco"><div className="mu-rot">{cidade ?? 'Toque numa cidade'}{cidade && <small>{lista.length}</small>}</div>
          {lista.map(p => <button key={p.id} className="mu-linha" onClick={() => abrir(p.id)}><span className="meio"><b>{p.nome}</b><small>{nomesDe(p, grupos).join(' · ') || ' '}</small></span></button>)}
          {!cidade && <p className="mu-suave">{[...porCidade].sort((a, b) => b[1].length - a[1].length).slice(0, 5).map(([c, ps]) => `${c} (${ps.length})`).join(' · ') || 'Nenhuma cidade ainda.'}</p>}</div>
        {semLugar.length > 0 && <div className="mu-bloco"><div className="mu-rot">Sem cidade no mapa<small>{semLugar.length}</small></div>
          <p className="mu-suave">{semLugar.map(curto).join(', ')}. Falta a cidade, ou ela ainda não está na lista do mapa.</p></div>}
      </div>
    </div>
  )
}

/** F65: encontros marcados com um grupo (o churrasco do mês), com quem vem. Embaixo, os grupos: criar, renomear, cor, lembrete e discreto. */
export function Grupos({ pessoas, encontros, grupos, hoje }: { pessoas: Pessoa[]; encontros: EncontroGrupo[]; grupos: Grupo[]; hoje: string }) {
  const { ocupado, rodar } = useRodar()
  const [novo, setNovo] = useState({ grupo_id: grupos[0]?.id ?? '', nome: '', data: hoje, local: '' })
  const proximos = encontros.filter(e => e.data >= hoje).sort((a, b) => a.data.localeCompare(b.data))
  const passados = encontros.filter(e => e.data < hoje).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5)
  const cartao = (e: EncontroGrupo) => {
    const g = grupos.find(x => x.id === e.grupo_id)
    const gente = pessoas.filter(p => p.grupos.includes(e.grupo_id))
    const vem = gente.filter(p => e.confirmados[p.id] === 'sim').length
    return <div key={e.id} className="mu-bloco">
      <div className="mu-rot">{e.nome}<small>{g?.nome} · {dma(e.data)}{e.local ? ` · ${e.local}` : ''}</small></div>
      <div className="mu-chips">{gente.map(p => { const r = e.confirmados[p.id]
        return <button key={p.id} className="mu-chip" aria-pressed={r === 'sim'} style={r === 'sim' ? { background: 'var(--cor)', color: '#000' } : r === 'nao' ? { textDecoration: 'line-through', opacity: .6 } : undefined}
          disabled={ocupado} onClick={() => rodar(() => responderEncontro(e.id, p.id))}>{r === 'sim' ? '✓ ' : r === 'nao' ? '✗ ' : '? '}{curto(p)}</button> })}
        {!gente.length && <span className="mu-suave">Ninguém está no grupo “{g?.nome}”.</span>}</div>
      <p className="mu-suave" style={{ marginTop: 8 }}>{vem} {vem === 1 ? 'confirmado' : 'confirmados'} de {gente.length}. Toque no nome para mudar: ? → ✓ → ✗.
        <button className="mu-chip" style={{ marginLeft: 8 }} disabled={ocupado} onClick={() => confirm(`Apagar “${e.nome}”?`) && rodar(() => apagarDe('encontros_grupo', e.id))}>apagar</button></p>
    </div>
  }
  return (
    <div className="mu-pilha">
      <form className="mu-bloco mu-em-linha" onSubmit={ev => { ev.preventDefault(); rodar(() => salvarEncontroGrupo(novo), 'Encontro marcado', () => setNovo({ ...novo, nome: '', local: '' })) }}>
        <select className="mu-in" value={novo.grupo_id} onChange={e => setNovo({ ...novo, grupo_id: e.target.value })} aria-label="Grupo"><option value="">Grupo…</option>{grupos.map(g => <option key={g.id} value={g.id}>{g.nome}</option>)}</select>
        <input className="mu-in" placeholder="Churrasco do mês" value={novo.nome} onChange={e => setNovo({ ...novo, nome: e.target.value })} aria-label="Nome" />
        <input className="mu-in" type="date" value={novo.data} onChange={e => setNovo({ ...novo, data: e.target.value })} aria-label="Dia" />
        <input className="mu-in" placeholder="Onde (opcional)" value={novo.local} onChange={e => setNovo({ ...novo, local: e.target.value })} aria-label="Local" />
        <button className="botao" disabled={ocupado || !novo.grupo_id || !novo.nome.trim()}>Marcar</button>
      </form>
      {proximos.map(cartao)}
      {!proximos.length && <p className="livre">Nenhum encontro marcado.</p>}
      {passados.length > 0 && <><div className="mu-rot">Já foram</div>{passados.map(cartao)}</>}
      <div className="mu-rot" style={{ marginTop: 16 }}>Seus grupos<small>{grupos.length}</small></div>
      {grupos.map(g => <EditarGrupo key={g.id} g={g} n={pessoas.filter(p => p.grupos.includes(g.id)).length} />)}
      <EditarGrupo key={`novo-${grupos.length}`} g={null} n={0} cor={CORES_GRUPO[grupos.length % CORES_GRUPO.length]} />
    </div>
  )
}

/** Um grupo numa linha: cor, nome, lembrete e discreto. Sem `g`: cria um grupo novo. */
function EditarGrupo({ g, n, cor }: { g: Grupo | null; n: number; cor?: string }) {
  const { ocupado, rodar } = useRodar()
  const inicial = { nome: g?.nome ?? '', cor: g?.cor ?? cor ?? CORES_GRUPO[0], lembrar: g?.lembrar_dias?.toString() ?? '', discreto: g?.discreto ?? false }
  const [f, setF] = useState(inicial)
  const mudou = JSON.stringify(f) !== JSON.stringify(inicial)
  return <form className="mu-bloco mu-em-linha" style={{ flexWrap: 'wrap' }} onSubmit={e => { e.preventDefault()
    rodar(() => salvarGrupo({ id: g?.id, nome: f.nome, cor: f.cor, lembrar_dias: f.lembrar ? Number(f.lembrar) : null, discreto: f.discreto }), g ? 'Grupo salvo' : 'Grupo criado', () => { if (!g) setF({ ...inicial, nome: '' }) }) }}>
    <input type="color" value={f.cor} onChange={e => setF({ ...f, cor: e.target.value })} aria-label="Cor" style={{ width: 36, height: 32, border: 0, background: 'none', padding: 0 }} />
    <input className="mu-in" style={{ flex: '1 1 140px' }} placeholder={g ? 'Nome' : '+ Novo grupo (ex.: Vôlei)'} value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} aria-label="Nome do grupo" />
    <input className="mu-in" style={{ width: 130 }} type="number" min={1} max={730} placeholder="lembrar (dias)" title="Avisar se eu não vir alguém do grupo nesse tempo" value={f.lembrar} onChange={e => setF({ ...f, lembrar: e.target.value })} aria-label="Lembrar se não vir em (dias)" />
    <label className="mu-chip" title="Fora do mural geral; aparece só quando você filtra pelo grupo"><input type="checkbox" checked={f.discreto} onChange={e => setF({ ...f, discreto: e.target.checked })} /> discreto</label>
    {g && <small className="mu-suave">{n} {n === 1 ? 'pessoa' : 'pessoas'}</small>}
    <button className="mu-chip" disabled={ocupado || !f.nome.trim() || !mudou}>{g ? 'Salvar' : 'Criar'}</button>
    {g && <button type="button" className="mu-chip" disabled={ocupado} onClick={() => confirm(`Apagar o grupo “${g.nome}”? Ninguém é apagado; o grupo sai de ${n} ${n === 1 ? 'pessoa' : 'pessoas'} e os encontros dele vão junto.`) && rodar(() => apagarGrupo(g.id), 'Grupo apagado')}>apagar</button>}
  </form>
}

/** "+ grupo" no meio de uma escolha de grupos: cria na hora e devolve o id para já ficar marcado. Se o nome já existe, marca esse. */
export function NovoGrupo({ grupos, aoCriar, classe = 'pv-chip pv-trac' }: { grupos: Grupo[]; aoCriar: (id: string) => void; classe?: string }) {
  const { ocupado, rodar } = useRodar()
  const [nome, setNome] = useState<string | null>(null)
  const criar = () => {
    const n = nome?.trim()
    if (!n) return setNome(null)
    const ja = grupos.find(g => g.nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() === n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase())
    if (ja) { aoCriar(ja.id); return setNome(null) }
    let id = ''
    rodar(async () => { const r = await salvarGrupo({ nome: n, cor: CORES_GRUPO[grupos.length % CORES_GRUPO.length], lembrar_dias: null, discreto: false }); id = r.id ?? ''; return r },
      `Grupo “${n}” criado`, () => { if (id) aoCriar(id); setNome(null) })
  }
  if (nome == null) return <button type="button" className={classe} onClick={() => setNome('')}>+ grupo</button>
  return <input className="mu-in" style={{ width: 150, padding: '6px 10px' }} autoFocus disabled={ocupado} placeholder="Nome do grupo" value={nome} aria-label="Nome do novo grupo"
    onChange={e => setNome(e.target.value)} onBlur={criar}
    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } if (e.key === 'Escape') setNome(null) }} />
}
