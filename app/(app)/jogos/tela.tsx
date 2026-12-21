'use client'
// Jogos: destaque do que você está jogando (com as horas ali mesmo) e fileiras (Quero jogar, Zerei), horas por plataforma; Abandonei recolhido no fim.
// Aba Descobrir com as sugestões. "/" ou o campo do alto abre a busca, que mostra primeiro o que já está na lista.
import { useState } from 'react'
import { Gamepad2, Play, Plus, Trophy } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { BuscaModal, type Meu } from '../busca-modal'
import { Cartao, Destaque, Fileira, Janela, Notas, PaginaCultura, Recolhido, VerTudo, useRecado, type AcaoCapa } from '../cultura-nova'
import { ESTADOS_JOGO, ONDE, imgIgdb, type EstadoJogo, type JogoIgdb } from '@/lib/jogos'
import { Dialogo, dm, useRodar } from '../mundo-comum'
import { Capa, Estados, Estrelas, Indicacao, nomeDe, type PessoaMin } from '../cultura-comum'
import { adicionarJogo, alterarJogo, apagarJogo, buscarNoIgdb } from './acoes'

export type Jogo = {
  id: string; igdb_id: number | null; titulo: string; ano: number | null; capa: string | null; fundo: string | null; generos: string[]; estudio: string | null; resumo: string | null
  onde: string | null; estado: EstadoJogo; nota: number | null; horas: number | null; comentario: string | null; zerado_em: string | null; indicou_id: string | null; indicado_para: string[]
}
const NOMES: Record<EstadoJogo, string> = { jogando: 'Jogando', quero: 'Quero jogar', zerei: 'Zerei', aband: 'Abandonei' }
const h = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
const larga = (j: Jogo) => j.fundo ? imgIgdb(j.fundo, '1080p') : null
const arteDe = (j: Jogo) => ({ titulo: j.titulo, capa: imgIgdb(j.capa), foto: null })

export function TelaJogos({ abrir, novo, tudoInicial, jogos, pessoas, igdb }: { abrir: string | null; novo: boolean; tudoInicial: EstadoJogo | null; jogos: Jogo[]; pessoas: PessoaMin[]; igdb: boolean }) {
  const [aba, setAba] = useState<'lista' | 'descobrir'>('lista')
  const [tudo, setTudo] = useState<EstadoJogo | null>(tudoInicial)
  const [aberto, setAberto] = useState(abrir)
  const [buscando, setBuscando] = useState(novo), [manual, setManual] = useState(false)
  const { rodar } = useRodar()
  const { recado, dizer } = useRecado()
  const por = (e: EstadoJogo) => jogos.filter(j => j.estado === e)
  const ordenado = (e: EstadoJogo) => e === 'zerei' ? por('zerei').sort((a, b) => (b.zerado_em ?? '').localeCompare(a.zerado_em ?? '') || (b.nota ?? 0) - (a.nota ?? 0)) : por(e)
  const jogando = por('jogando'), quero = por('quero'), zerei = ordenado('zerei'), aband = por('aband')
  const ano = new Date().getFullYear()
  const zeradosAno = zerei.filter(j => j.zerado_em?.startsWith(String(ano))).length
  const jogo = jogos.find(j => j.id === aberto)
  const porOnde = ONDE.map(o => [o, jogos.filter(j => j.onde === o).reduce((t, j) => t + (Number(j.horas) || 0), 0)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  const maxH = Math.max(1, ...porOnde.map(([, n]) => n))

  const muda = (j: Jogo, m: Parameters<typeof alterarJogo>[1]) => rodar(() => alterarJogo(j.id, m))
  const estado = (j: Jogo, e: EstadoJogo) => rodar(() => alterarJogo(j.id, { estado: e }), undefined, () => dizer({
    texto: `${j.titulo}: ${NOMES[e]}`, desfazer: () => muda(j, { estado: j.estado, zerado_em: j.zerado_em, nota: j.nota }),
    nota: e === 'zerei' ? { valor: j.nota, mudar: nota => muda(j, { nota }) } : undefined }))
  const acoesDe = (j: Jogo): AcaoCapa[] => j.estado === 'jogando' ? [{ nome: 'Zerei', icone: Trophy, fn: () => estado(j, 'zerei') }] : j.estado === 'zerei' ? []
    : [{ nome: 'Começar a jogar', icone: Play, fn: () => estado(j, 'jogando') }, { nome: 'Já zerei', icone: Trophy, fn: () => estado(j, 'zerei') }]
  const cartao = (j: Jogo) => <Cartao key={j.id} capa={<Capa img={imgIgdb(j.capa)} titulo={j.titulo} sub={String(j.ano ?? '')} />} titulo={j.titulo} abrir={() => setAberto(j.id)} acoes={acoesDe(j)}
    sub={[j.onde ?? j.ano, j.horas ? `${h(j.horas)} h` : null].filter(Boolean).join(' · ') || '—'}
    embaixo={j.estado === 'zerei' ? <Notas nota={j.nota} nome={j.titulo} mudar={nota => muda(j, { nota })} /> : undefined} />
  const destaques = (jogando.length ? jogando : quero.slice(0, 1)).map(j => ({
    id: j.id, titulo: j.titulo, rotulo: j.estado === 'jogando' ? 'Jogando agora' : 'Que tal começar este?', arte: arteDe(j), larga: larga(j), capa: <Capa img={imgIgdb(j.capa)} titulo={j.titulo} />,
    sub: [j.onde, j.horas ? `${h(j.horas)} horas jogadas` : null, j.estudio].filter(Boolean).join(' · ') || String(j.ano ?? ''),
    acoes: j.estado === 'jogando' ? <><button className="ct-bt" onClick={() => muda(j, { horas: (Number(j.horas) || 0) + 1 })}><Plus size={17} />1 hora</button><button className="ct-bt v" onClick={() => estado(j, 'zerei')}><Trophy size={17} />Zerei</button><button className="ct-bt v" onClick={() => setAberto(j.id)}>Detalhes</button></>
      : <><button className="ct-bt" onClick={() => estado(j, 'jogando')}><Play size={17} />Começar a jogar</button><button className="ct-bt v" onClick={() => setAberto(j.id)}>Detalhes</button></>,
  }))
  const meus: Meu[] = jogos.map(j => ({ id: j.id, titulo: j.titulo, sub: [NOMES[j.estado], j.onde].filter(Boolean).join(' · '), capa: <Capa img={imgIgdb(j.capa)} titulo={j.titulo} /> }))

  return (
    <PaginaCultura titulo="Jogos" busca="Buscar ou adicionar" aoBuscar={() => setBuscando(true)} aba={aba} mudar={a => { setAba(a); setTudo(null) }}
      numeros={zeradosAno > 0 && <><b>{zeradosAno}</b> {zeradosAno === 1 ? 'zerado' : 'zerados'} em {ano}</>}
      menu={[{ nome: 'Cadastrar à mão', icone: Gamepad2, onClick: () => setManual(true) }]}
      abas={[{ id: 'lista', nome: 'Minha lista' }, { id: 'descobrir', nome: 'Descobrir' }]}>
      {aba === 'descobrir' ? <Sugestoes tipo="jogo" />
        : tudo ? <VerTudo itens={ordenado(tudo)} estados={ESTADOS_JOGO.map(([id, n]) => [id, n])} estado={tudo} mudarEstado={e => setTudo(e as EstadoJogo)} voltar={() => setTudo(null)} cartao={cartao}
            filtros={{ rotulo: 'Todas as plataformas', opcoes: ONDE.filter(o => jogos.some(j => j.onde === o)).map(o => [o, o]), serve: (j, f) => j.onde === f }} />
        : <>
          <Destaque itens={destaques} abrir={setAberto} />
          {!jogos.length && <p className="ct-vazio"><b>Sua lista está vazia.</b> Busque um jogo no alto (em inglês acha mais) ou veja a aba Descobrir.</p>}
          {quero.length > 0 && <Fileira titulo="Quero jogar" n={quero.length} verTudo={() => setTudo('quero')}>{quero.slice(0, 24).map(cartao)}</Fileira>}
          {zerei.length > 0 && <Fileira titulo="Zerei" n={zerei.length} verTudo={() => setTudo('zerei')}>{zerei.slice(0, 24).map(cartao)}</Fileira>}
          {porOnde.length > 0 && <section className="ct-fil"><header><h3>Horas por plataforma<small>{h(porOnde.reduce((t, [, n]) => t + n, 0))} h</small></h3></header>
            <div className="ct-horas">{porOnde.map(([o, n]) => <div key={o}><span>{o}</span><i style={{ width: `${n / maxH * 100}%` }} /><b>{h(n)} h</b></div>)}</div></section>}
          <Recolhido titulo="Abandonei" n={aband.length}>{aband.map(cartao)}</Recolhido>
        </>}

      {jogo && <DetalheJogo key={jogo.id} j={jogo} pessoas={pessoas} fechar={() => setAberto(null)} />}
      {buscando && <BuscaJogos igdb={igdb} jogos={jogos} meus={meus} abrir={id => { setBuscando(false); setAberto(id) }} fechar={() => setBuscando(false)} manual={() => { setBuscando(false); setManual(true) }} />}
      {manual && <Manual fechar={() => setManual(false)} />}
      {recado}
    </PaginaCultura>
  )
}

function BuscaJogos({ igdb, jogos, meus, abrir, fechar, manual }: { igdb: boolean; jogos: Jogo[]; meus: Meu[]; abrir: (id: string) => void; fechar: () => void; manual: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [onde, setOnde] = useState<string | null>(null)
  const [na, setNa] = useState(() => new Set(jogos.map(j => j.igdb_id).filter(Boolean) as number[]))
  const por = (r: JogoIgdb, estado: EstadoJogo) => rodar(async () => {
    const x = await adicionarJogo({ igdb_id: r.igdb_id, titulo: r.titulo, ano: r.ano, capa: r.capa, fundo: r.fundo, generos: r.generos, estudio: r.estudio, resumo: r.resumo, estado, onde })
    if (!x?.erro) setNa(v => new Set(v).add(r.igdb_id)); return x
  }, `${r.titulo} entrou na lista.`)
  return <BuscaModal<JogoIgdb> titulo="Buscar jogo" placeholder="Nome do jogo (em inglês acha mais)" fechar={fechar} meus={meus} abrir={abrir}
    dica={igdb ? undefined : 'A busca de jogos não está ligada no servidor. Cadastre à mão.'}
    buscar={(q, pagina) => buscarNoIgdb(q, pagina)} chave={r => String(r.igdb_id)}
    linha={r => <div className="bm-res"><Capa img={imgIgdb(r.capa, 'cover_big')} titulo={r.titulo} /><span className="t"><b>{r.titulo}</b><small>{[r.ano ?? '—', r.estudio, r.plataformas.slice(0, 3).join(', ')].filter(Boolean).join(' · ')}</small></span>
      <span className="acoes">{na.has(r.igdb_id) ? <span className="bm-bt" aria-disabled>Na lista</span>
        : (['quero', 'jogando', 'zerei'] as const).map((e, k) => <button key={e} className={`bm-bt${k === 0 ? ' p' : ''}`} disabled={ocupado} onClick={() => por(r, e)}>{NOMES[e]}</button>)}</span></div>}
    rodape={<>
      <select className="bm-sel" value={onde ?? ''} onChange={e => setOnde(e.target.value || null)} aria-label="Onde vai jogar"><option value="">Onde vai jogar?</option>{ONDE.map(o => <option key={o}>{o}</option>)}</select>
      <span className="bm-fonte">Dados: IGDB.com</span>
      <button className="bm-bt" onClick={manual}>Cadastrar à mão</button></>} />
}

function DetalheJogo({ j, pessoas, fechar }: { j: Jogo; pessoas: PessoaMin[]; fechar: () => void }) {
  const { rodar } = useRodar()
  const [comentario, setComentario] = useState(j.comentario ?? '')
  const [horas, setHoras] = useState(j.horas != null ? String(j.horas).replace('.', ',') : '')
  const muda = (m: Parameters<typeof alterarJogo>[1]) => rodar(() => alterarJogo(j.id, m))
  const salvarHoras = (v: string) => { const n = v.trim() ? Number(v.replace(',', '.')) : null; if (n === null || (Number.isFinite(n) && n >= 0)) { if (n !== j.horas) muda({ horas: n }) } }
  return (
    <Janela titulo={j.titulo} arte={arteDe(j)} larga={larga(j)} capa={<Capa img={imgIgdb(j.capa)} titulo={j.titulo} />} fechar={fechar}
      sub={[j.ano, j.estudio, nomeDe(pessoas, j.indicou_id) && `indicado por ${nomeDe(pessoas, j.indicou_id)}`].filter(Boolean).join(' · ')}>
      <div className="ct-lin"><div><div className="cu-rot">Estado</div><Estados opcoes={ESTADOS_JOGO} valor={j.estado} aoMudar={estado => muda({ estado })} /></div>
        <div><div className="cu-rot">Nota</div><Estrelas nota={j.nota} aoMudar={nota => muda({ nota })} /></div></div>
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
    </Janela>
  )
}

function Manual({ fechar }: { fechar: () => void }) {
  const [onde, setOnde] = useState<string | null>(null)
  const { rodar, ocupado } = useRodar()
  const [nome, setNome] = useState(''), [ano, setAno] = useState(''), [estado, setEstado] = useState<EstadoJogo>('quero')
  return <Dialogo titulo="Cadastrar à mão" fechar={fechar}>
    <label className="mu-campo"><span>Nome do jogo</span><input value={nome} onChange={e => setNome(e.target.value)} /></label>
    <label className="mu-campo"><span>Ano</span><input inputMode="numeric" value={ano} onChange={e => setAno(e.target.value)} /></label>
    <div className="cu-rot">Onde vai jogar (opcional)</div>
    <div className="mu-chips">{ONDE.map(o => <button key={o} className="mu-chip" aria-pressed={onde === o} onClick={() => setOnde(onde === o ? null : o)}>{o}</button>)}</div>
    <div className="cu-rot">Estado</div><Estados opcoes={ESTADOS_JOGO} valor={estado} aoMudar={setEstado} />
    <div className="mu-acoes"><button className="botao" disabled={ocupado || !nome.trim()} onClick={() => rodar(() => adicionarJogo({ igdb_id: null, titulo: nome, ano: Number(ano) || null, capa: null, fundo: null, generos: [], estudio: null, resumo: null, estado, onde }), 'Entrou na lista.', fechar)}>Salvar</button></div>
  </Dialogo>
}
