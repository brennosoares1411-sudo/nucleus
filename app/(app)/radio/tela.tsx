'use client'
// Rádio (M38): podcasts, rádios ao vivo e audiolivros num rádio de válvula. O dial gira entre os programas; a válvula acende quando toca.
// Audiolivros ficam numa estante de fitas cassete. O player é global (player.tsx): sair da página não para o som.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAoDigitar, useVez } from '../ao-digitar'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Check, ListPlus, ListX, Pause, Play, Radio, RefreshCw, RotateCcw, RotateCw, Scissors, Search, Trash2 } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import { Campo, Dialogo, dm, useRodar } from '../mundo-comum'
import { estilo } from '../agenda/util'
import { falta, horas, mmss } from '@/lib/radio'
import { apagarPrograma, apagarRecorte, assinar, atualizar, buscar, marcarOuvido, naFila, ordenarFila, salvarRecorte, type Achado, type Tipo } from './acoes'
import { useRadio, VELOCIDADES, type Faixa } from './player'
import './radio.css'

export type Programa = { id: string; tipo: Tipo; titulo: string; autor: string | null; capa: string | null; fonte: string; ouvido_s: number; atualizado_em: string | null }
export type Episodio = { id: string; programa_id: string; titulo: string; audio: string; publicado_em: string | null; capitulo: number | null; duracao: number | null; pos: number; terminado: boolean; fila: number | null; ouvido_em: string | null }
export type Recorte = { id: string; episodio_id: string; inicio: number; fim: number; nota: string | null; criado_em: string }
type Aba = 'dial' | 'fila' | 'estante' | 'recortes' | 'ouvido'

const faixaDe = (e: Episodio, p: Programa | undefined, inicio?: number): Faixa => ({ ep: e.id, programa: e.programa_id, titulo: e.titulo, nomePrograma: p?.titulo ?? '', capa: p?.capa ?? null, audio: e.audio,
  pos: inicio ?? (e.terminado ? 0 : e.pos), duracao: e.duracao, aoVivo: false })
const faixaAoVivo = (p: { id: string; titulo: string; capa: string | null; fonte: string }): Faixa => ({ ep: null, programa: p.id, titulo: p.titulo, nomePrograma: p.titulo, capa: p.capa, audio: p.fonte, pos: 0, duracao: null, aoVivo: true })

export function TelaRadio({ pronto, programas, episodios, recortes, abaInicial }: { pronto: boolean; programas: Programa[]; episodios: Episodio[]; recortes: Recorte[]; abaInicial: Aba }) {
  const r = useRadio()
  const router = useRouter()
  const { rodar } = useRodar()
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [buscando, setBuscando] = useState(false)
  const [recortando, setRecortando] = useState<{ ep: string; inicio: number; fim: number } | null>(null)
  const noDial = programas.filter(p => p.tipo !== 'audiolivro'), livros = programas.filter(p => p.tipo === 'audiolivro')
  const prog = (id: string) => programas.find(p => p.id === id)
  const eps = useMemo(() => { const m = new Map<string, Episodio[]>(); for (const e of episodios) m.set(e.programa_id, [...(m.get(e.programa_id) ?? []), e]); return m }, [episodios])
  const fila = episodios.filter(e => e.fila != null).sort((a, b) => a.fila! - b.fila!)
  const continuar = episodios.filter(e => e.pos > 30 && !e.terminado && e.ouvido_em).sort((a, b) => b.ouvido_em!.localeCompare(a.ouvido_em!)).slice(0, 4)
  const [sel, setSel] = useState<string | null>(() => r.faixa && programas.some(p => p.id === r.faixa!.programa) ? r.faixa.programa : (continuar[0]?.programa_id ?? noDial[0]?.id ?? livros[0]?.id ?? null))
  const atual = sel ? prog(sel) : undefined
  const total = programas.reduce((s, p) => s + p.ouvido_s, 0)
  const maior = Math.max(1, ...programas.map(p => p.ouvido_s))

  // Feeds com mais de 6 horas sem leitura: relê ao abrir, sem esperar.
  const lido = useRef(false)
  useEffect(() => { if (lido.current || !pronto || !programas.some(p => p.tipo !== 'radio')) return; lido.current = true; void atualizar().then(x => { if (x.novos) router.refresh() }) }, [pronto, programas, router])

  if (!pronto) return (
    <main className="rd" style={estilo({ '--cor': 'var(--cultura)' })}>
      <Topo icone={Radio} titulo="Rádio" />
      <p className="rd-vazio">Falta rodar a migração <b>0027_radio.sql</b> no Supabase para o Rádio funcionar.</p>
    </main>
  )

  /** Toca um episódio; se já é o que está carregado, só pausa ou continua. */
  const tocarEp = (e: Episodio, inicio?: number) => {
    if (r.faixa?.ep === e.id && inicio == null) return r.alternar()
    r.tocar(faixaDe(e, prog(e.programa_id), inicio))
  }
  const girar = (d: number) => { if (!noDial.length) return; const i = noDial.findIndex(p => p.id === sel); setSel(noDial[(i + d + noDial.length) % noDial.length].id); setAba('dial') }
  const idx = Math.max(0, noDial.findIndex(p => p.id === sel))

  return (
    <main className="rd" style={estilo({ '--cor': 'var(--cultura)' })}>
      <Topo icone={Radio} titulo="Rádio" resumo={[noDial.length ? `${noDial.length} no dial` : 'Nada sintonizado ainda', livros.length ? `${livros.length} ${livros.length === 1 ? 'livro' : 'livros'}` : '', total ? `${horas(total)} ouvidas` : ''].filter(Boolean).join(' · ')}
        acoes={<><MenuMais itens={[{ nome: 'Atualizar os feeds', icone: RefreshCw, onClick: () => rodar(() => atualizar(), 'Feeds lidos') }]} /><BotaoNovo nome="Sintonizar" onClick={() => setBuscando(true)} /></>}
        abas={[{ id: 'dial', nome: 'Dial' }, { id: 'fila', nome: 'Fila', n: fila.length || null }, { id: 'estante', nome: 'Estante', n: livros.length || null }, { id: 'recortes', nome: 'Recortes', n: recortes.length || null }, { id: 'ouvido', nome: 'Ouvido' }]}
        aba={aba} mudar={setAba} />

      <Aparelho dial={noDial} idx={idx} girar={girar} escolher={id => { setSel(id); setAba('dial') }} recortar={() => r.faixa?.ep && setRecortando({ ep: r.faixa.ep, inicio: Math.max(0, r.pos - 30), fim: Math.max(1, r.pos) })} />

      {aba === 'dial' && <>
        {continuar.length > 0 && <section className="rd-cont"><h2 className="rd-rot">Continuar</h2>
          <div className="rd-cont-l">{continuar.map(e => { const p = prog(e.programa_id); return (
            <button key={e.id} className="rd-cont-i" onClick={() => tocarEp(e)}>
              <span className="rd-capa">{p?.capa ? <img src={p.capa} alt="" /> : <Radio size={18} />}</span>
              <span><b>{e.titulo}</b><small>{p?.titulo} · {falta(e)}</small></span>
              <i style={{ width: `${e.duracao ? e.pos / e.duracao * 100 : 0}%` }} />
            </button>) })}</div>
        </section>}
        {atual ? <Painel p={atual} eps={eps.get(atual.id) ?? []} tocarEp={tocarEp} apagado={() => setSel(null)} />
          : <div className="rd-vazio"><p>O dial está vazio. Sintonize um podcast, uma rádio do mundo ou um audiolivro do LibriVox.</p><button className="botao" onClick={() => setBuscando(true)}><Search size={16} /> Sintonizar</button></div>}
      </>}

      {aba === 'fila' && <section className="rd-sec">
        {!fila.length ? <p className="rd-vazio">A fila está vazia. Use o <ListPlus size={14} /> num episódio para pôr aqui; quando um acaba, o próximo da fila começa sozinho.</p>
          : <ol className="rd-eps">{fila.map((e, i) => (
            <li key={e.id} className={r.faixa?.ep === e.id ? 'agora' : ''}>
              <BotaoTocar e={e} tocar={() => tocarEp(e)} />
              <div className="rd-ep-t"><b>{e.titulo}</b><small>{prog(e.programa_id)?.titulo} · {falta(e)}</small></div>
              <div className="rd-ep-a">
                <button className="btn-ic" disabled={i === 0} aria-label="Subir" onClick={() => { const ids = fila.map(x => x.id); [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; rodar(() => ordenarFila(ids)) }}><ArrowUp size={15} /></button>
                <button className="btn-ic" disabled={i === fila.length - 1} aria-label="Descer" onClick={() => { const ids = fila.map(x => x.id); [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]]; rodar(() => ordenarFila(ids)) }}><ArrowDown size={15} /></button>
                <button className="btn-ic" aria-label="Tirar da fila" onClick={() => rodar(() => naFila(e.id, false))}><ListX size={15} /></button>
              </div>
            </li>))}</ol>}
      </section>}

      {aba === 'estante' && <section className="rd-sec">
        {!livros.length ? <div className="rd-vazio"><p>Nenhuma fita na estante. Os audiolivros do LibriVox são livres e gravados por voluntários.</p><button className="botao" onClick={() => setBuscando(true)}>Procurar audiolivro</button></div>
          : <div className="rd-estante">{livros.map(l => { const caps = eps.get(l.id) ?? [], feitos = caps.filter(c => c.terminado).length
            return <button key={l.id} className={`rd-fita${r.faixa?.programa === l.id && r.tocando ? ' gira' : ''}${sel === l.id ? ' sel' : ''}`} onClick={() => setSel(l.id)}>
              <span className="rd-fita-rot"><b>{l.titulo}</b><small>{l.autor ?? 'LibriVox'}</small></span>
              <span className="rd-fita-janela"><i /><i /></span>
              <span className="rd-fita-prog"><i style={{ width: `${caps.length ? feitos / caps.length * 100 : 0}%` }} /></span>
              <small className="rd-fita-n">{feitos}/{caps.length} cap.</small>
            </button> })}</div>}
        {atual?.tipo === 'audiolivro' && <Painel p={atual} eps={eps.get(atual.id) ?? []} tocarEp={tocarEp} apagado={() => setSel(null)} />}
      </section>}

      {aba === 'recortes' && <section className="rd-sec">
        {!recortes.length ? <p className="rd-vazio">Ouviu algo bom? Toque na tesoura do rádio: guarda os últimos 30 segundos com uma nota.</p>
          : <ul className="rd-recs">{recortes.map(c => { const e = episodios.find(x => x.id === c.episodio_id), p = e && prog(e.programa_id)
            return <li key={c.id}>
              <button className="rd-tocar" aria-label="Ouvir o recorte" disabled={!e} onClick={() => e && tocarEp(e, c.inicio)}><Play size={16} /></button>
              <div><b>{c.nota || 'Sem nota'}</b><small>{e?.titulo ?? 'Episódio apagado'}{p ? ` · ${p.titulo}` : ''} · {mmss(c.inicio)}–{mmss(c.fim)} · {dm(c.criado_em.slice(0, 10))}</small></div>
              <button className="btn-ic" aria-label="Apagar recorte" onClick={() => rodar(() => apagarRecorte(c.id), 'Recorte apagado')}><Trash2 size={15} /></button>
            </li> })}</ul>}
      </section>}

      {aba === 'ouvido' && <section className="rd-sec">
        <p className="rd-total"><b className="titulo">{horas(total)}</b> ouvidas no Rádio</p>
        <ul className="rd-barras">{[...programas].filter(p => p.ouvido_s > 0).sort((a, b) => b.ouvido_s - a.ouvido_s).map(p => (
          <li key={p.id}><span>{p.titulo}<small>{p.tipo === 'radio' ? 'rádio' : p.tipo}</small></span><i style={{ width: `${p.ouvido_s / maior * 100}%` }} /><b>{horas(p.ouvido_s)}</b></li>
        ))}</ul>
        {!total && <p className="rd-vazio">Ainda não há tempo ouvido. Conta só o que tocou de verdade, não o que foi pulado.</p>}
      </section>}

      {buscando && <Sintonizar fechar={() => setBuscando(false)} ja={new Set(programas.map(p => `${p.tipo} ${p.fonte}`))} assinado={id => { setSel(id); setBuscando(false) }} />}
      {recortando && <Dialogo titulo="Recorte de 30 s" fechar={() => setRecortando(null)}>
        <form onSubmit={e => { e.preventDefault(); const nota = new FormData(e.currentTarget).get('nota') as string; rodar(() => salvarRecorte({ episodio: recortando.ep, inicio: recortando.inicio, fim: recortando.fim, nota }), 'Recorte guardado', () => setRecortando(null)) }}>
          <p className="rd-rec-faixa">{r.faixa?.titulo} · {mmss(recortando.inicio)}–{mmss(recortando.fim)}</p>
          <Campo nome="Nota"><textarea name="nota" rows={3} autoFocus placeholder="O que te pegou nesse trecho?" /></Campo>
          <button className="botao">Guardar</button>
        </form>
      </Dialogo>}
    </main>
  )
}

/** O rádio de válvula: dial com os programas, ponteiro, válvulas que acendem, grade do alto-falante e os dois botões de sintonia. */
function Aparelho({ dial, idx, girar, escolher, recortar }: { dial: Programa[]; idx: number; girar: (d: number) => void; escolher: (id: string) => void; recortar: () => void }) {
  const r = useRadio()
  const f = r.faixa
  const n = Math.max(1, dial.length)
  return (
    <section className={`rd-ap${r.tocando ? ' ligado' : ''}${r.carregando ? ' aquecendo' : ''}`} aria-label="Rádio">
      <div className="rd-valvulas" aria-hidden><i /><i /><i /></div>
      <div className="rd-dial">
        <div className="rd-escala" />
        {dial.map((p, i) => <button key={p.id} className={i === idx ? 'sel' : ''} style={{ left: `${(i + .5) / n * 100}%` }} onClick={() => escolher(p.id)} title={p.titulo}>{p.titulo.slice(0, 14)}</button>)}
        <i className="rd-ponteiro" style={{ left: `${(idx + .5) / n * 100}%` }} aria-hidden />
      </div>
      <div className="rd-frente">
        <div className="rd-grade" aria-hidden />
        <div className="rd-visor">
          {f ? <>
            <small className="rd-v-prog">{f.aoVivo ? <><span className="rd-aovivo" /> Ao vivo · </> : null}{f.nomePrograma}</small>
            <b className="rd-v-tit">{f.titulo}</b>
            {!f.aoVivo && <div className="rd-tempo"><small>{mmss(r.pos)}</small>
              <input type="range" min={0} max={Math.max(1, r.dur)} step={1} value={Math.min(r.pos, r.dur || r.pos)} onChange={e => r.ir(Number(e.target.value))} aria-label="Posição" style={estilo({ '--p': `${r.dur ? r.pos / r.dur * 100 : 0}%` })} />
              <small>{r.dur ? `-${mmss(r.dur - r.pos)}` : '--:--'}</small></div>}
            <div className="rd-ctl">
              {!f.aoVivo && <button onClick={() => r.pular(-15)} aria-label="Voltar 15 segundos"><RotateCcw size={19} /><small>15</small></button>}
              <button className="g" onClick={r.alternar} aria-label={r.tocando ? 'Pausar' : 'Tocar'}>{r.tocando ? <Pause size={24} /> : <Play size={24} />}</button>
              {!f.aoVivo && <button onClick={() => r.pular(30)} aria-label="Avançar 30 segundos"><RotateCw size={19} /><small>30</small></button>}
            </div>
            {!f.aoVivo && <div className="rd-ctl2">
              <button onClick={() => r.mudarVel(VELOCIDADES[(VELOCIDADES.indexOf(r.vel) + 1) % VELOCIDADES.length])} aria-label="Velocidade">{String(r.vel).replace('.', ',')}×</button>
              {f.ep && <button onClick={recortar} aria-label="Recortar os últimos 30 segundos"><Scissors size={15} /> Recortar</button>}
            </div>}
            {r.erro && <p className="rd-erro">{r.erro}</p>}
          </> : <p className="rd-v-vazio">{dial.length ? 'Gire o dial e escolha um episódio.' : 'Sintonize algo para começar.'}</p>}
        </div>
      </div>
      <div className="rd-botoes">
        <button className="rd-knob" style={estilo({ '--g': `${idx * 40}deg` })} onClick={() => girar(-1)} aria-label="Sintonia anterior" />
        <span className="rd-marca titulo">Nucleus</span>
        <button className="rd-knob" style={estilo({ '--g': `${idx * 40}deg` })} onClick={() => girar(1)} aria-label="Próxima sintonia" />
      </div>
    </section>
  )
}

function BotaoTocar({ e, tocar }: { e: Episodio; tocar: () => void }) {
  const r = useRadio()
  const agora = r.faixa?.ep === e.id && r.tocando
  return <button className="rd-tocar" onClick={tocar} aria-label={agora ? 'Pausar' : 'Tocar'}>{agora ? <Pause size={16} /> : <Play size={16} />}</button>
}

/** Programa aberto: cabeçalho e lista de episódios (ou capítulos). */
function Painel({ p, eps, tocarEp, apagado }: { p: Programa; eps: Episodio[]; tocarEp: (e: Episodio) => void; apagado: () => void }) {
  const r = useRadio()
  const { rodar, ocupado } = useRodar()
  const [mais, setMais] = useState(30)
  const [ocultar, setOcultar] = useState(false)
  const livro = p.tipo === 'audiolivro'
  const lista = (livro ? [...eps].sort((a, b) => (a.capitulo ?? 0) - (b.capitulo ?? 0)) : eps).filter(e => !ocultar || !e.terminado)
  return (
    <section className="rd-painel">
      <header className="rd-p-cab">
        <span className="rd-capa g">{p.capa ? <img src={p.capa} alt="" /> : <Radio size={28} />}</span>
        <div><small className="rd-tipo">{p.tipo === 'radio' ? 'Rádio ao vivo' : livro ? 'Audiolivro' : 'Podcast'}</small><h2 className="titulo">{p.titulo}</h2>
          <small>{[p.autor, p.ouvido_s ? `${horas(p.ouvido_s)} ouvidas` : '', !livro && p.tipo !== 'radio' ? `${eps.length} episódios` : ''].filter(Boolean).join(' · ')}</small></div>
        <div className="rd-p-acoes">
          {p.tipo === 'radio' && <button className="botao" onClick={() => r.faixa?.aoVivo && r.faixa.programa === p.id ? r.alternar() : r.tocar(faixaAoVivo(p))}>{r.faixa?.aoVivo && r.faixa.programa === p.id && r.tocando ? <><Pause size={16} /> Pausar</> : <><Play size={16} /> Ouvir ao vivo</>}</button>}
          {p.tipo !== 'radio' && <button className="btn-ic" disabled={ocupado} aria-label="Atualizar o feed" onClick={() => rodar(() => atualizar(p.id), 'Feed lido')}><RefreshCw size={16} /></button>}
          <button className="btn-ic" aria-label="Tirar do rádio" onClick={() => confirm(`Tirar "${p.titulo}" do rádio? Posições, fila e recortes dele vão junto.`) && rodar(() => apagarPrograma(p.id), 'Removido', apagado)}><Trash2 size={16} /></button>
        </div>
      </header>
      {p.tipo !== 'radio' && <>
        {eps.some(e => e.terminado) && <label className="rd-ocultar"><input type="checkbox" checked={ocultar} onChange={e => setOcultar(e.target.checked)} /> Esconder os já ouvidos</label>}
        <ol className="rd-eps">{lista.slice(0, mais).map(e => (
          <li key={e.id} className={`${r.faixa?.ep === e.id ? 'agora' : ''}${e.terminado ? ' ouvido' : ''}`}>
            <BotaoTocar e={e} tocar={() => tocarEp(e)} />
            <div className="rd-ep-t"><b>{livro && e.capitulo ? `${e.capitulo}. ` : ''}{e.titulo}</b>
              <small>{[e.publicado_em && !livro ? dm(e.publicado_em.slice(0, 10)) : '', falta(e)].filter(Boolean).join(' · ')}</small>
              {e.pos > 0 && !e.terminado && e.duracao ? <i className="rd-ep-prog" style={{ width: `${e.pos / e.duracao * 100}%` }} /> : null}</div>
            <div className="rd-ep-a">
              <button className="btn-ic" aria-pressed={e.fila != null} aria-label={e.fila != null ? 'Tirar da fila' : 'Pôr na fila'} onClick={() => rodar(() => naFila(e.id, e.fila == null), e.fila == null ? 'Na fila' : undefined)}>{e.fila != null ? <ListX size={15} /> : <ListPlus size={15} />}</button>
              <button className="btn-ic" aria-pressed={e.terminado} aria-label={e.terminado ? 'Marcar como não ouvido' : 'Marcar como ouvido'} onClick={() => rodar(() => marcarOuvido(e.id, !e.terminado))}><Check size={15} /></button>
            </div>
          </li>))}</ol>
        {lista.length > mais && <button className="botao secundario rd-mais" onClick={() => setMais(mais + 50)}>Mostrar mais ({lista.length - mais})</button>}
        {!eps.length && <p className="rd-vazio">O feed não trouxe episódios ainda. Tente atualizar.</p>}
      </>}
    </section>
  )
}

/** Busca: podcasts (iTunes ou o endereço do feed), rádios do mundo (Radio Browser) e audiolivros (LibriVox). */
function Sintonizar({ fechar, ja, assinado }: { fechar: () => void; ja: Set<string>; assinado: (id: string) => void }) {
  const r = useRadio()
  const { rodar, ocupado, avisar } = useRodar()
  const [tipo, setTipo] = useState<Tipo>('podcast')
  const [termo, setTermo] = useState('')
  const [achados, setAchados] = useState<Achado[] | null>(null)
  const [buscandoAgora, setBuscandoAgora] = useState(false)
  const vez = useVez()
  const ir = async (auto = false) => { const vale = vez(); setBuscandoAgora(true); const x = await buscar(tipo, termo); if (!vale()) return; setBuscandoAgora(false); if (x.erro) { if (!auto) avisar(x.erro) } else setAchados(x.achados ?? []) }
  useAoDigitar(termo, () => ir(true), [tipo])
  return (
    <Dialogo titulo="Sintonizar" fechar={fechar}>
      <div className="rd-tipos" role="group" aria-label="O que procurar">
        {([['podcast', 'Podcast'], ['radio', 'Rádio'], ['audiolivro', 'Audiolivro']] as const).map(([t, n]) => <button type="button" key={t} aria-pressed={tipo === t} onClick={() => { setTipo(t); setAchados(null) }}>{n}</button>)}
      </div>
      <form className="rd-busca" onSubmit={e => { e.preventDefault(); void ir() }}>
        <input autoFocus value={termo} onChange={e => setTermo(e.target.value)} placeholder={tipo === 'podcast' ? 'Nome do podcast ou endereço do feed' : tipo === 'radio' ? 'Nome da rádio (ex.: CBN, Jazz)' : 'Título em inglês ou português (LibriVox)'} />
        <button className="botao" disabled={buscandoAgora}><Search size={16} /></button>
      </form>
      {buscandoAgora && <p className="rd-dica">Procurando…</p>}
      {achados && !achados.length && !buscandoAgora && <p className="rd-dica">Nada encontrado.</p>}
      <ul className="rd-achados">{achados?.map(a => { const tem = ja.has(`${a.tipo} ${a.fonte}`); return (
        <li key={a.fonte}>
          <span className="rd-capa">{a.capa ? <img src={a.capa} alt="" /> : <Radio size={18} />}</span>
          <div><b>{a.titulo}</b><small>{[a.autor, a.extra].filter(Boolean).join(' · ')}</small></div>
          {a.tipo === 'radio' && <button type="button" className="btn-ic" aria-label="Ouvir antes" onClick={() => r.tocar(faixaAoVivo({ id: '', titulo: a.titulo, capa: a.capa, fonte: a.fonte }))}><Play size={15} /></button>}
          <button type="button" className="botao secundario" disabled={tem || ocupado} onClick={() => rodar(async () => { const x = await assinar(a); if (x.id) assinado(x.id); return x }, a.tipo === 'audiolivro' ? 'Fita na estante' : 'Sintonizado')}>{tem ? 'Já tem' : a.tipo === 'audiolivro' ? 'Pôr na estante' : 'Sintonizar'}</button>
        </li>) })}</ul>
      <p className="rd-dica">Podcasts pelo iTunes, rádios pelo Radio Browser e audiolivros de domínio público pelo LibriVox. Tudo de graça, sem conta.</p>
    </Dialogo>
  )
}
