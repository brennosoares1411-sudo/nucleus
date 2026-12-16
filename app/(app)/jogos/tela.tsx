'use client'
// Jogos: a TV de tubo no alto (um jogo por canal, o controle troca) e, embaixo, a estante de capas.
// Abas: Jogando, Quero jogar, Zerei, Abandonei. Dados do IGDB; o resto (horas, onde, nota) é seu.
import { useState } from 'react'
import { Gamepad2, Search, Sparkles } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { BotaoNovo, Topo } from '../topo'
import { ESTADOS_JOGO, ONDE, imgIgdb, type EstadoJogo, type JogoIgdb } from '@/lib/jogos'
import { Dialogo, dm, useRodar } from '../mundo-comum'
import { Capa, Estados, Estrelas, Indicacao, nomeDe, type PessoaMin } from '../cultura-comum'
import { Sala } from './sala'
import { Cartucho } from '../cultura-ia'
import { adicionarJogo, alterarJogo, apagarJogo, buscarNoIgdb } from './acoes'

export type Jogo = {
  id: string; igdb_id: number | null; titulo: string; ano: number | null; capa: string | null; fundo: string | null; generos: string[]; estudio: string | null; resumo: string | null
  onde: string | null; estado: EstadoJogo; nota: number | null; horas: number | null; comentario: string | null; zerado_em: string | null; indicou_id: string | null; indicado_para: string[]
}
const COR = Object.fromEntries(ESTADOS_JOGO.map(([id, , c]) => [id, c]))
const NOMES: Record<EstadoJogo, string> = { jogando: 'Jogando', quero: 'Quero jogar', zerei: 'Zerei', aband: 'Abandonei' }
const h = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

export function TelaJogos({ abrir, novo, abaInicial, jogos, pessoas, igdb }: { abrir: string | null; novo: boolean; abaInicial: EstadoJogo; jogos: Jogo[]; pessoas: PessoaMin[]; igdb: boolean }) {
  const [aba, setAba] = useState<EstadoJogo>(abaInicial)
  const [aberto, setAberto] = useState(abrir)
  const [criando, setCriando] = useState(novo)
  const [busca, setBusca] = useState('')
  const [sug, setSug] = useState(false)
  const [onde, setOnde] = useState<string | null>(null)
  const por = (e: EstadoJogo) => jogos.filter(j => j.estado === e)
  const base = aba === 'zerei' ? por('zerei').sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0) || (b.zerado_em ?? '').localeCompare(a.zerado_em ?? '')) : por(aba)
  const lista = base.filter(j => (!onde || j.onde === onde) && (!busca || j.titulo.toLowerCase().includes(busca.toLowerCase())))
  const lugares = ONDE.filter(o => jogos.some(j => j.onde === o))
  const total = jogos.reduce((t, j) => t + (Number(j.horas) || 0), 0)
  const jogo = jogos.find(j => j.id === aberto)
  const sub: Record<EstadoJogo, string> = {
    jogando: `${por('jogando').length} em andamento`, quero: `${por('quero').length} na fila`,
    zerei: `${por('zerei').length} zerados · melhores primeiro`, aband: 'sem culpa',
  }

  return (
    <main style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <Topo icone={Gamepad2} titulo="Jogos" resumo={`${sub[aba]}${total > 0 ? ` · ${h(total)} h jogadas no total` : ''}`}
        acoes={<><button className="btn-hoje topo-novo" onClick={() => setSug(true)} aria-label="Sugestões"><Sparkles size={16} /><span>Sugestões</span></button><BotaoNovo nome="Jogo" onClick={() => setCriando(true)} /></>}
        aba={aba} mudar={setAba} abas={ESTADOS_JOGO.map(([id, nome]) => ({ id, nome, n: por(id).length || (id === 'aband' ? null : 0) }))} />

      <div className="cu-barra-l">
        {lugares.length > 1 && <div className="mu-filtros" style={{ margin: 0 }}>
          <button className="mu-filtro" aria-pressed={!onde} onClick={() => setOnde(null)}>Tudo</button>
          {lugares.map(o => <button key={o} className="mu-filtro" aria-pressed={onde === o} onClick={() => setOnde(o)}>{o}</button>)}</div>}
        <label className="cu-busca"><Search size={16} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar na lista" aria-label="Buscar na lista" /></label>
      </div>

      {sug && <Sugestoes tipo="jogo" fechar={() => setSug(false)} />}
      <Sala key={`${aba}${onde ?? ''}`} lista={lista} abrir={setAberto} />

      {lista.length > 0 && <div className="fila-peca" aria-label="Cartuchos">{lista.slice(0, 24).map(j => <Cartucho key={j.id} titulo={j.titulo} ano={j.ano} onde={j.onde} cor={COR[j.estado]} aoAbrir={() => setAberto(j.id)} />)}</div>}
      <div className="cu-lobby jg-estante">
        {!lista.length && <p className="livre">{jogos.length ? 'Nada aqui.' : '"+ Jogo": procure no IGDB pelo nome. Cada jogo vira um canal da TV.'}</p>}
        <div className="cu-grade">{lista.map(j => (
          <button key={j.id} className="cu-item" style={{ '--e': COR[j.estado] } as React.CSSProperties} onClick={() => setAberto(j.id)}>
            <Capa img={imgIgdb(j.capa)} titulo={j.titulo} sub={j.ano ? String(j.ano) : undefined} selo={aba === 'zerei' && j.nota ? <em className="cu-selo">{j.nota}★</em> : j.horas ? <em className="cu-selo">{h(j.horas)} h</em> : undefined} />
            <b>{j.titulo}</b>
            <small>{[j.ano, j.onde].filter(Boolean).join(' · ')}</small>
            {j.estado === 'zerei' && <Estrelas nota={j.nota} />}
          </button>))}</div>
      </div>
      <p className="cu-credito">Dados de jogos: IGDB.com.</p>

      {jogo && <DetalheJogo key={jogo.id} j={jogo} pessoas={pessoas} fechar={() => setAberto(null)} />}
      {criando && <Adicionar igdb={igdb} fechar={() => setCriando(false)} />}
    </main>
  )
}

function DetalheJogo({ j, pessoas, fechar }: { j: Jogo; pessoas: PessoaMin[]; fechar: () => void }) {
  const { rodar } = useRodar()
  const [comentario, setComentario] = useState(j.comentario ?? '')
  const [horas, setHoras] = useState(j.horas != null ? String(j.horas).replace('.', ',') : '')
  const muda = (m: Parameters<typeof alterarJogo>[1]) => rodar(() => alterarJogo(j.id, m))
  const salvarHoras = (v: string) => { const n = v.trim() ? Number(v.replace(',', '.')) : null; if (n === null || (Number.isFinite(n) && n >= 0)) { if (n !== j.horas) muda({ horas: n }) } }
  return (
    <Dialogo titulo={j.titulo} fechar={fechar}>
      <div className="cu-det">
        <Capa img={imgIgdb(j.capa)} titulo={j.titulo} sub={String(j.ano ?? '')} />
        <div>
          <h3>{j.titulo}</h3><p>{[j.ano, j.estudio, nomeDe(pessoas, j.indicou_id) && `indicado por ${nomeDe(pessoas, j.indicou_id)}`].filter(Boolean).join(' · ')}</p>
          <div className="cu-rot">Estado</div>
          <Estados opcoes={ESTADOS_JOGO} valor={j.estado} aoMudar={estado => muda({ estado })} />
          <div className="cu-rot">Nota</div>
          <Estrelas nota={j.nota} aoMudar={nota => muda({ nota })} />
        </div>
      </div>
      <div className="cu-rot">Onde jogo</div>
      <div className="mu-chips">{ONDE.map(o => <button key={o} className="mu-chip" aria-pressed={j.onde === o} onClick={() => muda({ onde: j.onde === o ? null : o })}>{o}</button>)}</div>
      <div className="jg-linha">
        <label className="mu-campo"><span>Horas jogadas</span><input inputMode="decimal" value={horas} placeholder="0" onChange={e => setHoras(e.target.value)} onBlur={e => salvarHoras(e.target.value)} /></label>
        {j.estado === 'zerei' && <label className="mu-campo"><span>Zerei em</span><input type="date" defaultValue={j.zerado_em ?? ''} onBlur={e => e.target.value !== (j.zerado_em ?? '') && muda({ zerado_em: e.target.value || null })} /></label>}
      </div>
      {j.estado === 'zerei' && j.zerado_em && <p className="mu-suave">Zerado em {dm(j.zerado_em)} de {j.zerado_em.slice(0, 4)}.</p>}
      <label className="mu-campo"><span>Comentário</span><textarea rows={3} value={comentario} onChange={e => setComentario(e.target.value)} onBlur={() => comentario !== (j.comentario ?? '') && muda({ comentario })} /></label>
      {j.generos.length > 0 && <><div className="cu-rot">Gêneros</div><div className="mu-chips">{j.generos.map(g => <span key={g} className="chip">{g}</span>)}</div></>}
      {j.resumo && <><div className="cu-rot">Resumo</div><p className="mu-suave">{j.resumo}</p></>}
      <div className="mu-bloco"><Indicacao pessoas={pessoas} indicou={j.indicou_id} para={j.indicado_para} aoMudar={v => muda({ indicou_id: v.indicou, indicado_para: v.para })} /></div>
      {j.igdb_id && <p className="cu-credito">Dados: IGDB.com</p>}
      <div className="mu-acoes"><button className="botao secundario" onClick={() => confirm(`Tirar "${j.titulo}" da lista?`) && rodar(() => apagarJogo(j.id), 'Tirado da lista.', fechar)}>Apagar</button></div>
    </Dialogo>
  )
}

function Adicionar({ igdb, fechar }: { igdb: boolean; fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [q, setQ] = useState('')
  const [achados, setAchados] = useState<JogoIgdb[] | null>(null)
  const [procurando, setProcurando] = useState(false)
  const [manual, setManual] = useState(!igdb)
  const [onde, setOnde] = useState<string | null>(null)
  const procurar = async () => {
    setProcurando(true); const r = await buscarNoIgdb(q); setProcurando(false)
    if (r.erro) { avisar(r.erro); setManual(true) } else setAchados(r.achados ?? [])
  }
  const por = (r: JogoIgdb, estado: EstadoJogo) => rodar(() => adicionarJogo({ igdb_id: r.igdb_id, titulo: r.titulo, ano: r.ano, capa: r.capa, fundo: r.fundo, generos: r.generos, estudio: r.estudio, resumo: r.resumo, estado, onde }), `${r.titulo} entrou na lista.`)
  return (
    <Dialogo titulo="Adicionar jogo" fechar={fechar}>
      <div className="cu-rot">Onde vai jogar (opcional)</div>
      <div className="mu-chips">{ONDE.map(o => <button key={o} className="mu-chip" aria-pressed={onde === o} onClick={() => setOnde(onde === o ? null : o)}>{o}</button>)}</div>
      {!manual ? <>
        <form onSubmit={e => { e.preventDefault(); void procurar() }} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <label className="cu-busca" style={{ flex: 1 }}><Search size={16} /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar no IGDB" aria-label="Buscar no IGDB" /></label><button className="botao" disabled={procurando}>{procurando ? 'Buscando…' : 'Buscar'}</button></form>
        <div className="mu-bloco">{achados === null ? <p className="mu-suave">Escreva o nome e toque em Buscar.</p> : !achados.length ? <p className="mu-suave">Nada com esse nome. Tente o nome em inglês, ou cadastre à mão.</p> : achados.map(r => (
          <div key={r.igdb_id} className="cu-res"><Capa img={imgIgdb(r.capa, 'cover_big')} titulo={r.titulo} /><span><b>{r.titulo}</b><small>{[r.ano ?? '—', r.estudio, r.plataformas.slice(0, 4).join(', ')].filter(Boolean).join(' · ')}</small></span>
            <span className="mu-chips">{(['quero', 'jogando', 'zerei'] as const).map(e => <button key={e} className="mu-chip" disabled={ocupado} onClick={() => por(r, e)}>{NOMES[e]}</button>)}</span></div>))}</div>
      </> : <Manual onde={onde} fechar={fechar} />}
      <div className="mu-acoes"><button className="botao secundario" onClick={() => setManual(!manual)}>{manual && igdb ? 'Buscar no IGDB' : 'Cadastrar à mão'}</button></div>
      {!igdb && <p className="mu-suave">A busca de jogos ainda não está ligada. Por enquanto, cadastre à mão.</p>}
    </Dialogo>
  )
}
function Manual({ onde, fechar }: { onde: string | null; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [nome, setNome] = useState(''), [ano, setAno] = useState(''), [estado, setEstado] = useState<EstadoJogo>('quero')
  return <div className="mu-bloco">
    <label className="mu-campo"><span>Nome do jogo</span><input value={nome} onChange={e => setNome(e.target.value)} /></label>
    <label className="mu-campo"><span>Ano</span><input inputMode="numeric" value={ano} onChange={e => setAno(e.target.value)} /></label>
    <div className="cu-rot">Estado</div><Estados opcoes={ESTADOS_JOGO} valor={estado} aoMudar={setEstado} />
    <div className="mu-acoes"><button className="botao" disabled={ocupado || !nome.trim()} onClick={() => rodar(() => adicionarJogo({ igdb_id: null, titulo: nome, ano: Number(ano) || null, capa: null, fundo: null, generos: [], estudio: null, resumo: null, estado, onde }), 'Entrou na lista.', fechar)}>Salvar</button></div>
  </div>
}
