'use client'
// Jogos (fase 12): a sala é o fundo da página inteira (TV de tubo: 3D no PC, 2D no iPhone) e as funções ficam por cima,
// em painéis de vidro, como na Música. Modos: Sala (abas por estado, plataforma, grade de capas, canal e guia), Sugestões e Buscar.
import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { SalaModo } from '../sala-modo'
import { BuscaModal } from '../busca-modal'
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
const NOMES: Record<EstadoJogo, string> = { jogando: 'Jogando', quero: 'Quero jogar', zerei: 'Zerei', aband: 'Abandonei' }
const h = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
type Painel = EstadoJogo | 'sug'

// Jogos no modo sala: a TV ocupa a tela inteira; cada jogo da lista aberta vira um canal. Rótulos abrem o painel lateral.
export function TelaJogos({ abrir, novo, abaInicial, jogos, pessoas, igdb }: { abrir: string | null; novo: boolean; abaInicial: EstadoJogo; jogos: Jogo[]; pessoas: PessoaMin[]; igdb: boolean }) {
  const [painel, setPainel] = useState<Painel | null>(null)
  const [canais, setCanais] = useState<EstadoJogo>(abaInicial)
  const [aberto, setAberto] = useState(abrir)
  const [buscando, setBuscando] = useState(novo)
  const [manual, setManual] = useState(false)
  const [onde, setOnde] = useState<string | null>(null)
  const [tresD, setTresD] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setTresD(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const por = (e: EstadoJogo) => jogos.filter(j => j.estado === e)
  const ordenar = (e: EstadoJogo) => e === 'zerei' ? por('zerei').sort((a, b) => (b.zerado_em ?? '').localeCompare(a.zerado_em ?? '') || (b.nota ?? 0) - (a.nota ?? 0)) : por(e)
  const lista = ordenar(canais).filter(j => !onde || j.onde === onde)
  const lugares = ONDE.filter(o => ordenar(canais).some(j => j.onde === o))
  const ano = new Date().getFullYear()
  const zeradosAno = jogos.filter(j => j.estado === 'zerei' && j.zerado_em?.startsWith(String(ano))).length
  const jogo = jogos.find(j => j.id === aberto)
  const { idx, ir, noCanal, aoBotao } = useCanais(lista, setAberto)
  const noAr = lista[idx]
  const porOnde = ONDE.map(o => [o, jogos.filter(j => j.onde === o).reduce((t, j) => t + (Number(j.horas) || 0), 0)] as const).filter(([, n]) => n > 0)
  const maxH = Math.max(1, ...porOnde.map(([, n]) => n))
  const mudar = (x: string | null) => { setPainel(x as Painel | null); if (x && x !== 'sug') { setCanais(x as EstadoJogo); setOnde(null) } }

  return (
    <SalaModo titulo="Jogos" painel={painel} mudar={mudar} aoBuscar={() => setBuscando(true)}
      fundo={<div className="jvs-fundo"><TVDaSala noCanal={noCanal} aoBotao={aoBotao} tresD={tresD} /></div>}
      pontos={[
        { id: 'jogando', rotulo: 'Jogando', n: por('jogando').length, x: 50, y: 14 },
        { id: 'quero', rotulo: 'Quero jogar', n: por('quero').length, x: 15, y: 48 },
        { id: 'zerei', rotulo: 'Zerei', n: por('zerei').length, x: 85, y: 48 },
        { id: 'sug', rotulo: 'Sugestões', x: 30, y: 88 },
        { id: 'aband', rotulo: 'Abandonei', n: por('aband').length, x: 70, y: 88 },
      ]}
      acoes={<BotaoNovo nome="Jogo" onClick={() => setBuscando(true)} />}
      rodape={!painel && noAr ? <div className="sm-destaque jv-canal">
        <span className="jv-cp"><Capa img={imgIgdb(noAr.capa)} titulo={noAr.titulo} /></span>
        <span className="t"><small>Canal {numCanal(idx + 1)} · {NOMES[noAr.estado]}</small><b>{noAr.titulo}</b><small>{[noAr.ano, noAr.onde, noAr.horas ? `${h(noAr.horas)} h` : null].filter(Boolean).join(' · ')}</small></span>
        <span className="jv-ctl">
          <button onClick={() => aoBotao('esq')} aria-label="Canal anterior">◀</button>
          <button className="g" onClick={() => aoBotao('a')} aria-label="Abrir o jogo">A</button>
          <button onClick={() => aoBotao('dir')} aria-label="Próximo canal">▶</button>
          <button onClick={() => aoBotao('b')} aria-label="Canal aleatório" title="Sortear">B</button>
        </span>
      </div> : null}>

      {painel && painel !== 'sug' && <>
        {lugares.length > 1 && <div className="sm-filtro"><button aria-pressed={!onde} onClick={() => setOnde(null)}>Todas</button>
          {lugares.map(o => <button key={o} aria-pressed={onde === o} onClick={() => setOnde(onde === o ? null : o)}>{o}</button>)}</div>}
        {!lista.length && <p className="sm-vazio">{jogos.length ? 'Nada aqui.' : 'Use “Buscar” para procurar no IGDB pelo nome. Cada jogo vira um canal da TV.'}</p>}
        {lista.map((x, k) => <button key={x.id} className={`sm-linha${k === idx ? ' on' : ''}`} onClick={() => k === idx ? setAberto(x.id) : ir(k)}>
          <span className="jvs-cp"><Capa img={imgIgdb(x.capa)} titulo={x.titulo} /></span>
          <span className="t"><b>{x.titulo}</b><small>{[numCanal(k + 1), x.ano, x.onde, x.horas ? `${h(x.horas)} h` : null].filter(Boolean).join(' · ')}</small></span>
          <em>{x.nota ? `${x.nota}★` : ''}</em></button>)}
        {painel === 'zerei' && <h3 className="sm-sec">{zeradosAno} {zeradosAno === 1 ? 'zerado' : 'zerados'} em {ano}</h3>}
        {painel === 'jogando' && porOnde.length > 0 && <><h3 className="sm-sec">Horas por onde</h3>
          {porOnde.map(([o, n]) => <div key={o} className="jv-barra"><span>{o}</span><i style={{ width: `${n / maxH * 100}%` }} /><b>{h(n)} h</b></div>)}</>}
      </>}
      {painel === 'sug' && <Sugestoes tipo="jogo" />}

      {jogo && <DetalheJogo key={jogo.id} j={jogo} pessoas={pessoas} fechar={() => setAberto(null)} />}
      {buscando && (igdb ? <BuscaJogos jogos={jogos} fechar={() => setBuscando(false)} manual={() => { setBuscando(false); setManual(true) }} />
        : <Adicionar igdb={false} fechar={() => setBuscando(false)} />)}
      {manual && <Adicionar igdb={false} fechar={() => setManual(false)} />}
    </SalaModo>
  )
}

function BuscaJogos({ jogos, fechar, manual }: { jogos: Jogo[]; fechar: () => void; manual: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [onde, setOnde] = useState<string | null>(null)
  const [na, setNa] = useState(() => new Set(jogos.map(j => j.igdb_id).filter(Boolean) as number[]))
  const por = (r: JogoIgdb, estado: EstadoJogo) => rodar(async () => {
    const x = await adicionarJogo({ igdb_id: r.igdb_id, titulo: r.titulo, ano: r.ano, capa: r.capa, fundo: r.fundo, generos: r.generos, estudio: r.estudio, resumo: r.resumo, estado, onde })
    if (!x?.erro) setNa(v => new Set(v).add(r.igdb_id)); return x
  }, `${r.titulo} entrou na lista.`)
  return <BuscaModal<JogoIgdb> titulo="Buscar jogo" placeholder="Nome do jogo (em inglês acha mais)" fechar={fechar}
    buscar={(q, pagina) => buscarNoIgdb(q, pagina)} chave={r => String(r.igdb_id)}
    linha={r => <div className="bm-res"><Capa img={imgIgdb(r.capa, 'cover_big')} titulo={r.titulo} /><span className="t"><b>{r.titulo}</b><small>{[r.ano ?? '—', r.estudio, r.plataformas.slice(0, 3).join(', ')].filter(Boolean).join(' · ')}</small></span>
      <span className="acoes">{na.has(r.igdb_id) ? <span className="bm-bt" aria-disabled>Na lista</span>
        : (['quero', 'jogando', 'zerei'] as const).map((e, k) => <button key={e} className={`bm-bt${k === 0 ? ' p' : ''}`} disabled={ocupado} onClick={() => por(r, e)}>{NOMES[e]}</button>)}</span></div>}
    rodape={<>
      <select className="bm-sel" value={onde ?? ''} onChange={e => setOnde(e.target.value || null)} aria-label="Onde vai jogar"><option value="">Onde vai jogar?</option>{ONDE.map(o => <option key={o}>{o}</option>)}</select>
      <span className="sm-credito">Dados: IGDB.com</span>
      <button className="bm-bt" onClick={manual}>Cadastrar à mão</button></>} />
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
