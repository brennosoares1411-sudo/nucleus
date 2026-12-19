'use client'
// Jogos (fase 12): a sala é o fundo da página inteira (TV de tubo: 3D no PC, 2D no iPhone) e as funções ficam por cima,
// em painéis de vidro, como na Música. Modos: Sala (abas por estado, plataforma, grade de capas, canal e guia), Sugestões e Buscar.
import { useEffect, useState } from 'react'
import { Gamepad2, Search, Sparkles, Tv } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { useAoDigitar, useVez } from '../ao-digitar'
import { BotaoNovo } from '../topo'
import { ESTADOS_JOGO, ONDE, imgIgdb, type EstadoJogo, type JogoIgdb } from '@/lib/jogos'
import { Dialogo, dm, useRodar } from '../mundo-comum'
import { Capa, Estados, Estrelas, Indicacao, nomeDe, type PessoaMin } from '../cultura-comum'
import { TVDaSala, numCanal, useCanais } from './sala'
import { adicionarJogo, alterarJogo, apagarJogo, buscarNoIgdb } from './acoes'
import '../musica/sala.css'
import './sala-vidro.css'

export type Jogo = {
  id: string; igdb_id: number | null; titulo: string; ano: number | null; capa: string | null; fundo: string | null; generos: string[]; estudio: string | null; resumo: string | null
  onde: string | null; estado: EstadoJogo; nota: number | null; horas: number | null; comentario: string | null; zerado_em: string | null; indicou_id: string | null; indicado_para: string[]
}
const COR = Object.fromEntries(ESTADOS_JOGO.map(([id, , c]) => [id, c]))
const NOMES: Record<EstadoJogo, string> = { jogando: 'Jogando', quero: 'Quero jogar', zerei: 'Zerei', aband: 'Abandonei' }
const h = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
type Modo = 'sala' | 'sug' | 'busca'

export function TelaJogos({ abrir, novo, abaInicial, jogos, pessoas, igdb }: { abrir: string | null; novo: boolean; abaInicial: EstadoJogo; jogos: Jogo[]; pessoas: PessoaMin[]; igdb: boolean }) {
  const [modo, setModo] = useState<Modo>('sala')
  const [aba, setAba] = useState<EstadoJogo>(abaInicial)
  const [aberto, setAberto] = useState(abrir)
  const [criando, setCriando] = useState(novo)
  const [busca, setBusca] = useState('')
  const [onde, setOnde] = useState<string | null>(null)
  const [tresD, setTresD] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setTresD(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const por = (e: EstadoJogo) => jogos.filter(j => j.estado === e)
  const base = aba === 'zerei' ? por('zerei').sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0) || (b.zerado_em ?? '').localeCompare(a.zerado_em ?? '')) : por(aba)
  const lista = base.filter(j => (!onde || j.onde === onde) && (!busca || j.titulo.toLowerCase().includes(busca.toLowerCase())))
  const lugares = ONDE.filter(o => jogos.some(j => j.onde === o))
  const total = jogos.reduce((t, j) => t + (Number(j.horas) || 0), 0)
  const ano = new Date().getFullYear()
  const zeradosAno = jogos.filter(j => j.estado === 'zerei' && j.zerado_em?.startsWith(String(ano))).length
  const jogo = jogos.find(j => j.id === aberto)
  const { idx, ir, noCanal, aoBotao } = useCanais(modo === 'sala' ? lista : [], setAberto)
  const noAr = lista[idx]
  const porOnde = ONDE.map(o => [o, jogos.filter(j => j.onde === o).reduce((t, j) => t + (Number(j.horas) || 0), 0)] as const).filter(([, n]) => n > 0)
  const maxH = Math.max(1, ...porOnde.map(([, n]) => n))

  return (
    <main className={`ms ms-${modo} jv`} style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <div className="ms-fundo jv-fundo">
        <TVDaSala noCanal={noCanal} aoBotao={aoBotao} tresD={tresD} />
        <div className={`ms-sombra${modo === 'sala' ? '' : ' forte'}`} />
      </div>

      <div className="ms-cima">
        <header className="ms-cab">
          <div>
            <h1 className="titulo ms-tit">Jogos</h1>
            <nav className="ms-modos" aria-label="Modos">
              {([['sala', 'Sala', Tv], ['sug', 'Sugestões', Sparkles], ['busca', 'Buscar', Search]] as const).map(([id, nome, I]) =>
                <button key={id} aria-pressed={modo === id} onClick={() => setModo(id)}><I size={17} />{nome}</button>)}
            </nav>
          </div>
          <div className="ms-placar">
            <span><b>{por('jogando').length}</b>jogando</span>
            <span><b>{zeradosAno}</b>zerados em {ano}</span>
            <span><b>{h(total)}</b>horas</span>
          </div>
          <div className="ms-acoes"><BotaoNovo nome="Jogo" onClick={() => setCriando(true)} /></div>
        </header>

        {modo === 'sala' && <div className="ms-grade">
          <section className="ms-vidro ms-esq">
            <div className="ms-abas">{ESTADOS_JOGO.map(([id, nome]) => <button key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{nome} <b className="jv-n">{por(id).length}</b></button>)}</div>
            {lugares.length > 1 && <div className="ms-abas jv-plat">
              <button aria-pressed={!onde} onClick={() => setOnde(null)}>Todas</button>
              {lugares.map(o => <button key={o} aria-pressed={onde === o} onClick={() => setOnde(onde === o ? null : o)}>{o}</button>)}</div>}
            <label className="ms-q jv-q"><Search size={14} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar na lista" aria-label="Buscar na lista" /></label>
            <div className="ms-rolar">
              {!lista.length && <p className="ms-suave">{jogos.length ? 'Nada aqui.' : '“+ Jogo” ou “Buscar”: procure no IGDB pelo nome. Cada jogo vira um canal da TV.'}</p>}
              <div className="ms-capas">{lista.map((j, k) => <button key={j.id} className={k === idx ? 'sel' : ''} onClick={() => k === idx ? setAberto(j.id) : ir(k)} title={j.titulo}>
                <Capa img={imgIgdb(j.capa)} titulo={j.titulo} />
                {j.estado === 'zerei' && j.nota ? <small>{'★'.repeat(j.nota)}</small> : j.horas ? <em>{h(j.horas)} h</em> : j.onde ? <em>{j.onde.split(' ')[0]}</em> : null}
              </button>)}</div>
            </div>
          </section>

          <div className="ms-meio">
            {noAr && <div className="ms-vidro jv-canal">
              <span className="jv-cp"><Capa img={imgIgdb(noAr.capa)} titulo={noAr.titulo} /></span>
              <span className="ms-pt"><small>No canal {numCanal(idx + 1)} · {NOMES[noAr.estado]}</small><b>{noAr.titulo}</b><small>{[noAr.ano, noAr.onde, noAr.horas ? `${h(noAr.horas)} h` : null].filter(Boolean).join(' · ')}</small></span>
              <span className="jv-ctl">
                <button onClick={() => aoBotao('esq')} aria-label="Canal anterior">◀</button>
                <button className="g" onClick={() => aoBotao('a')} aria-label="Abrir o jogo">A</button>
                <button onClick={() => aoBotao('dir')} aria-label="Próximo canal">▶</button>
                <button onClick={() => aoBotao('b')} aria-label="Canal aleatório" title="Sortear">B</button>
              </span>
            </div>}
          </div>

          <div className="ms-dir">
            <section className="ms-vidro ms-col">
              <div className="ms-col-cab"><Tv size={18} /><h2 className="titulo">Guia de canais</h2></div>
              <div className="ms-rolar">{lista.slice(0, 99).map((x, k) => <button key={x.id} className={`ms-it jv-guia${k === idx ? ' on' : ''}`} onClick={() => k === idx ? setAberto(x.id) : ir(k)}>
                <span className="n">{numCanal(k + 1)}</span><span className="ms-tx"><b>{x.titulo}</b><small>{[x.ano, x.onde].filter(Boolean).join(' · ') || '—'}</small></span>
                {x.estado === 'zerei' && x.nota ? <small className="jv-nota">{x.nota}★</small> : <span />}</button>)}</div>
            </section>
            {porOnde.length > 0 && <section className="ms-vidro">
              <div className="ms-col-cab"><Gamepad2 size={18} /><h2 className="titulo">Horas por onde</h2></div>
              {porOnde.map(([o, n]) => <div key={o} className="jv-barra"><span>{o}</span><i style={{ width: `${n / maxH * 100}%` }} /><b>{h(n)} h</b></div>)}
            </section>}
          </div>
        </div>}

        {modo === 'sug' && <section className="ms-vidro ms-central"><Sugestoes tipo="jogo" /></section>}
        {modo === 'busca' && <section className="ms-vidro ms-central"><PainelAdicionar igdb={igdb} /></section>}
        <p className="cu-credito jv-cred">Dados de jogos: IGDB.com.</p>
      </div>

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
  return <Dialogo titulo="Adicionar jogo" fechar={fechar}><PainelAdicionar igdb={igdb} fechar={fechar} /></Dialogo>
}

function PainelAdicionar({ igdb, fechar }: { igdb: boolean; fechar?: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [q, setQ] = useState('')
  const [achados, setAchados] = useState<JogoIgdb[] | null>(null)
  const [procurando, setProcurando] = useState(false)
  const [manual, setManual] = useState(!igdb)
  const [onde, setOnde] = useState<string | null>(null)
  const vez = useVez()
  const procurar = async (auto = false) => {
    const vale = vez()
    setProcurando(true); const r = await buscarNoIgdb(q)
    if (!vale()) return
    setProcurando(false)
    if (r.erro) { if (!auto) { avisar(r.erro); setManual(true) } } else setAchados(r.achados ?? [])
  }
  useAoDigitar(q, () => procurar(true))
  const por = (r: JogoIgdb, estado: EstadoJogo) => rodar(() => adicionarJogo({ igdb_id: r.igdb_id, titulo: r.titulo, ano: r.ano, capa: r.capa, fundo: r.fundo, generos: r.generos, estudio: r.estudio, resumo: r.resumo, estado, onde }), `${r.titulo} entrou na lista.`)
  return (
    <div className="jv-add">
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
    </div>
  )
}
function Manual({ onde, fechar }: { onde: string | null; fechar?: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [nome, setNome] = useState(''), [ano, setAno] = useState(''), [estado, setEstado] = useState<EstadoJogo>('quero')
  return <div className="mu-bloco">
    <label className="mu-campo"><span>Nome do jogo</span><input value={nome} onChange={e => setNome(e.target.value)} /></label>
    <label className="mu-campo"><span>Ano</span><input inputMode="numeric" value={ano} onChange={e => setAno(e.target.value)} /></label>
    <div className="cu-rot">Estado</div><Estados opcoes={ESTADOS_JOGO} valor={estado} aoMudar={setEstado} />
    <div className="mu-acoes"><button className="botao" disabled={ocupado || !nome.trim()} onClick={() => rodar(() => adicionarJogo({ igdb_id: null, titulo: nome, ano: Number(ano) || null, capa: null, fundo: null, generos: [], estudio: null, resumo: null, estado, onde }), 'Entrou na lista.', fechar)}>Salvar</button></div>
  </div>
}
