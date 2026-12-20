'use client'
// Livros no modo sala: a estante ocupa a tela inteira (3D no PC, 2D no iPhone). Rótulos na cena abrem um painel lateral
// (Lendo, Quero ler, Lidos com o ano, Citações, Sugestões, Abandonei); "/" ou Buscar abre a busca em modal.
// Sem capa real, o livro ganha uma capa desenhada (cor e estilo escolhidos no livro).
import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { BookOpen, Camera, Search } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { SalaModo } from '../sala-modo'
import { BuscaModal } from '../busca-modal'
import { useAoDigitar, useVez } from '../ao-digitar'
import { BotaoNovo } from '../topo'
import { CORES_CAPA, ESTILOS, arrumar, desenhoDe } from '@/lib/estante'
import { progresso } from '@/lib/cultura'
import type { LivroAchado } from '@/lib/livros-api'
import { Dialogo, EscolherFoto, MESES, fotoMundo, useRodar } from '../mundo-comum'
import { Capa, Estados, Estrelas, Indicacao, nomeDe, type PessoaMin } from '../cultura-comum'
import { CapaLivro, urlDaCapa, useCores } from './capas'
import { Estante2D } from './estante2d'
import { ParaMural } from '../mural/para-mural'
import { adicionarLivro, alterarLivro, apagarCitacao, apagarLivro, capaDoLivro, lerTextoDaFoto, procurarLivro, salvarCitacao } from './acoes'
import '../musica/sala.css'
import './sala-vidro.css'

const Estante3D = dynamic(() => import('./estante3d'), { ssr: false, loading: () => <div className="lv-3d carregando">Montando a estante…</div> })

export type Livro = { id: string; isbn: string | null; titulo: string; autor: string; capa: string | null; foto: string | null; paginas: number | null; estado: 'quero' | 'lendo' | 'lido' | 'aband'; pagina_atual: number | null; nota: number | null; formato: 'fisico' | 'digital'; terminado_em: string | null; indicou_id: string | null; indicado_para: string[]; desenho?: unknown }
export type Citacao = { id: string; livro_id: string; texto: string; pagina: number | null; foto: string | null }
const ESTADOS: [Livro['estado'], string, string][] = [['quero', 'Quero ler', '#5b8cff'], ['lendo', 'Lendo', '#d38bff'], ['lido', 'Lido', '#34d27f'], ['aband', 'Abandonei', '#9a9aa2']]
const COR = Object.fromEntries(ESTADOS.map(([id, , c]) => [id, c]))
type Painel = 'lendo' | 'quero' | 'lido' | 'aband' | 'cit' | 'sug'

export function TelaLivros({ abrir, novo, livros, citacoes, pessoas }: { abrir: string | null; novo: boolean; livros: Livro[]; citacoes: Citacao[]; pessoas: PessoaMin[] }) {
  const [painel, setPainel] = useState<Painel | null>(null)
  const [aberto, setAberto] = useState(abrir)
  const [buscando, setBuscando] = useState(novo)
  const [manual, setManual] = useState(false)
  const por = (e: Livro['estado']) => livros.filter(l => l.estado === e)
  const livro = livros.find(l => l.id === aberto)
  const [sel, setSel] = useState<string | null>(null)
  const [tresD, setTresD] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setTresD(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const { prateleiras, postos } = useMemo(() => arrumar(livros), [livros])
  const cores = useCores(livros)
  const ano = new Date().getFullYear()
  const doAno = livros.filter(l => l.estado === 'lido' && l.terminado_em?.startsWith(String(ano)))
  const porMes = MESES.map((_, m) => doAno.filter(l => Number(l.terminado_em!.slice(5, 7)) === m + 1).length)
  const maxMes = Math.max(1, ...porMes)
  const estado = painel && painel !== 'cit' && painel !== 'sug' ? painel : null
  const lista = estado === 'lido' ? por('lido').sort((a, b) => (b.terminado_em ?? '').localeCompare(a.terminado_em ?? '')) : estado ? por(estado) : []
  const escolhido = livros.find(l => l.id === sel) ?? null
  const tocar = (id: string) => sel === id ? setAberto(id) : setSel(id)
  const mudar = (x: string | null) => { setPainel(x as Painel | null); setSel(null) }

  const linha = (l: Livro) => <button key={l.id} className={`sm-linha${sel === l.id ? ' on' : ''}`} onClick={() => tocar(l.id)}>
    <span className="lvs-cp"><CapaLivro l={l} /></span>
    <span className="t"><b>{l.titulo}</b><small>{[l.autor, l.estado === 'lendo' && l.paginas ? `${progresso(l.pagina_atual, l.paginas)}%` : null, l.formato === 'digital' ? 'digital' : null].filter(Boolean).join(' · ') || '—'}</small>
      {l.estado === 'lendo' && l.paginas ? <span className="cu-barra"><i style={{ width: `${progresso(l.pagina_atual, l.paginas)}%` }} /></span> : null}</span>
    <em>{l.nota ? `${l.nota}★` : ''}</em></button>

  return (
    <SalaModo titulo="Livros" painel={painel} mudar={mudar} aoBuscar={() => setBuscando(true)}
      fundo={<div className="lvs-fundo">{livros.length > 0 && (tresD ? <Estante3D postos={postos} prateleiras={prateleiras} cores={cores} sel={sel} tocar={setSel} abrir={setAberto} />
        : <Estante2D livros={livros} cores={cores} sel={sel} tocar={setSel} abrir={setAberto} />)}</div>}
      pontos={[
        { id: 'lendo', rotulo: 'Lendo', n: por('lendo').length, x: 50, y: 18 },
        { id: 'quero', rotulo: 'Quero ler', n: por('quero').length, x: 16, y: 50 },
        { id: 'lido', rotulo: 'Lidos', n: por('lido').length, x: 84, y: 50 },
        { id: 'cit', rotulo: 'Citações', n: citacoes.length, x: 28, y: 86 },
        { id: 'sug', rotulo: 'Sugestões', x: 62, y: 86 },
        { id: 'aband', rotulo: 'Abandonei', n: por('aband').length, x: 88, y: 88 },
      ]}
      acoes={<BotaoNovo nome="Livro" onClick={() => setBuscando(true)} />}
      rodape={!painel && escolhido ? <div className="sm-destaque lvs-pego">
        <span className="lvs-capa"><CapaLivro l={escolhido} /></span>
        <div className="t"><small style={{ color: COR[escolhido.estado] }}>{ESTADOS.find(e => e[0] === escolhido.estado)?.[1]}</small><b>{escolhido.titulo}</b><small>{escolhido.autor}</small>
          <div className="acoes"><button className="bm-bt p" onClick={() => setAberto(escolhido.id)}><BookOpen size={15} /> Abrir</button></div></div>
      </div> : null}>

      {estado && <>
        {!lista.length && <p className="sm-vazio">{livros.length ? 'Nada aqui.' : 'A estante está vazia. Use “Buscar”: por título ou ISBN.'}</p>}
        {lista.map(linha)}
        {estado === 'lido' && <><h3 className="sm-sec">{ano} · {doAno.length} {doAno.length === 1 ? 'lido' : 'lidos'}</h3>
          <div className="lvs-meses">{porMes.map((n, m) => <span key={m} title={`${MESES[m]}: ${n}`}><i style={{ height: `${n / maxMes * 100}%` }} /><small>{MESES[m].slice(0, 1).toUpperCase()}</small></span>)}</div></>}
      </>}
      {painel === 'cit' && <>
        {!citacoes.length && <p className="sm-vazio">Nenhuma citação. Abra um livro e toque em “Citação com foto”.</p>}
        <div className="cu-citacoes">{citacoes.map(c => { const l = livros.find(x => x.id === c.livro_id); return (
          <button key={c.id} className="cu-cit" onClick={() => setAberto(c.livro_id)}>{c.foto && <img src={fotoMundo(c.foto)} alt="" loading="lazy" />}{c.texto && <i>“{c.texto}”</i>}<small>{l?.titulo}{c.pagina ? ` · p. ${c.pagina}` : ''}</small></button>) })}</div>
      </>}
      {painel === 'sug' && <Sugestoes tipo="livro" />}

      {livro && <DetalheLivro key={livro.id} l={livro} citacoes={citacoes.filter(c => c.livro_id === livro.id)} pessoas={pessoas} fechar={() => setAberto(null)} />}
      {buscando && <BuscaLivros livros={livros} fechar={() => setBuscando(false)} manual={() => { setBuscando(false); setManual(true) }} />}
      {manual && <Adicionar fechar={() => setManual(false)} />}
    </SalaModo>
  )
}

function BuscaLivros({ livros, fechar, manual }: { livros: Livro[]; fechar: () => void; manual: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [formato, setFormato] = useState<'fisico' | 'digital'>('fisico')
  const chave = (x: { isbn: string | null; titulo: string; autor: string }) => x.isbn ?? `${x.titulo}|${x.autor}`.toLowerCase()
  const [na, setNa] = useState(() => new Set(livros.map(chave)))
  const guardar = (x: LivroAchado, estado: string) => rodar(async () => {
    const r = await adicionarLivro({ ...x, estado, formato }); if (!r.erro) setNa(v => new Set(v).add(chave(x))); return r
  }, `${x.titulo} entrou na estante.`)
  return <BuscaModal<LivroAchado> titulo="Buscar livro" placeholder="Título, autor ou ISBN" fechar={fechar}
    filtros={[['livro', 'Livros']]}
    buscar={(q, pagina) => procurarLivro(q, pagina)}
    chave={chave}
    linha={x => <div className="bm-res"><Capa img={x.capa} titulo={x.titulo} forma="l" /><span className="t"><b>{x.titulo}</b><small>{x.autor || '—'}{x.paginas ? ` · ${x.paginas} págs.` : ''}</small></span>
      <span className="acoes">{na.has(chave(x)) ? <span className="bm-bt" aria-disabled>Na estante</span>
        : ([['quero', 'Quero ler'], ['lendo', 'Lendo'], ['lido', 'Lido']] as const).map(([e, n], k) => <button key={e} className={`bm-bt${k === 0 ? ' p' : ''}`} disabled={ocupado} onClick={() => guardar(x, e)}>{n}</button>)}</span></div>}
    rodape={<>
      <span className="bm-formato">{(['fisico', 'digital'] as const).map(f => <button key={f} className="bm-bt" aria-pressed={formato === f} onClick={() => setFormato(f)}>{f === 'fisico' ? 'Físico' : 'Digital'}</button>)}</span>
      <button className="bm-bt" onClick={manual}>Cadastrar à mão</button></>} />
}

function DetalheLivro({ l, citacoes, pessoas, fechar }: { l: Livro; citacoes: Citacao[]; pessoas: PessoaMin[]; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [citando, setCitando] = useState(false)
  const [pag, setPag] = useState(String(l.pagina_atual ?? ''))
  const muda = (m: Parameters<typeof alterarLivro>[1]) => rodar(() => alterarLivro(l.id, m))
  return (
    <Dialogo titulo={l.titulo} fechar={fechar}>
      <div className="cu-det"><CapaLivro l={l} />
        <div><h3>{l.titulo}</h3><p>{[l.autor, l.paginas && `${l.paginas} páginas`, nomeDe(pessoas, l.indicou_id) && `indicado por ${nomeDe(pessoas, l.indicou_id)}`].filter(Boolean).join(' · ')}</p>
          <div className="cu-rot">Estado</div><Estados opcoes={ESTADOS} valor={l.estado} aoMudar={estado => muda({ estado })} />
          <div className="cu-rot">Nota</div><Estrelas nota={l.nota} aoMudar={nota => muda({ nota })} /></div></div>
      {l.estado === 'lendo' && <div className="mu-bloco">
        <div className="mu-rot">Página atual<small>{l.paginas ? `de ${l.paginas} · ${progresso(l.pagina_atual, l.paginas)}%` : 'sem total de páginas'}</small></div>
        <form style={{ display: 'flex', gap: 8 }} onSubmit={e => { e.preventDefault(); muda({ pagina_atual: Number(pag) }) }}>
          <input className="mu-in" inputMode="numeric" value={pag} onChange={e => setPag(e.target.value)} aria-label="Página atual" /><button className="botao" disabled={ocupado}>Salvar</button></form>
        {!l.paginas && <label className="mu-campo"><span>Total de páginas</span><input inputMode="numeric" defaultValue="" onBlur={e => Number(e.target.value) > 0 && muda({ paginas: Number(e.target.value) })} /></label>}
      </div>}
      <div className="mu-chips" style={{ marginTop: 12 }}>{(['fisico', 'digital'] as const).map(f => <button key={f} className="mu-chip" aria-pressed={l.formato === f} onClick={() => muda({ formato: f })}>{f === 'fisico' ? 'Físico' : 'Digital'}</button>)}
        <EscolherFoto rotulo="Trocar a capa" aoEscolher={f => rodar(() => capaDoLivro(l.id, f), 'Capa trocada.')} /></div>
      {!urlDaCapa(l) && <DesenharCapa l={l} mudar={desenho => muda({ desenho })} />}
      <div className="mu-bloco"><Indicacao pessoas={pessoas} indicou={l.indicou_id} para={l.indicado_para} aoMudar={v => muda({ indicou_id: v.indicou, indicado_para: v.para })} /></div>
      <div className="cu-rot">Citações</div>
      {!citacoes.length && <p className="livre">Nenhuma citação.</p>}
      {citacoes.map(c => <div key={c.id} className="cu-cit" style={{ marginBottom: 8, background: 'var(--fundo)' }}>{c.foto && <img src={fotoMundo(c.foto)} alt="" />}{c.texto && <i>“{c.texto}”</i>}<small>{c.pagina ? `p. ${c.pagina} · ` : ''}<button onClick={() => rodar(() => apagarCitacao(c.id))}>apagar</button></small>{c.texto && <ParaMural texto={c.texto} autor={l.titulo} origem="livros" origemId={c.id} />}</div>)}
      {citando ? <NovaCitacao livroId={l.id} fechar={() => setCitando(false)} /> : <div className="mu-acoes"><button className="botao secundario" onClick={() => setCitando(true)}><Camera size={16} /> Citação com foto</button></div>}
      <div className="mu-acoes"><button className="botao secundario" onClick={() => confirm(`Tirar "${l.titulo}" da estante? As citações vão junto.`) && rodar(() => apagarLivro(l.id), 'Tirado.', fechar)}>Apagar livro</button></div>
    </Dialogo>
  )
}

function NovaCitacao({ livroId, fechar }: { livroId: string; fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [foto, setFoto] = useState<string | null>(null)
  const [t, setT] = useState(''), [p, setP] = useState('')
  const [lendo, setLendo] = useState(false)
  return (
    <div className="mu-bloco">
      <div className="mu-chips"><EscolherFoto rotulo={foto ? 'Outra foto' : 'Foto da página'} aoEscolher={setFoto} />
        {foto && <button className="botao secundario" disabled={lendo} onClick={async () => { setLendo(true); const r = await lerTextoDaFoto(foto); setLendo(false); if (r.erro) avisar(r.erro); else { setT(r.texto ?? ''); avisar('Texto lido: confira antes de salvar.') } }}>{lendo ? 'Lendo…' : 'Ler o texto da foto'}</button>}</div>
      {foto && <img src={foto} alt="" style={{ width: '100%', borderRadius: 10, marginTop: 10, maxHeight: 220, objectFit: 'cover' }} />}
      <label className="mu-campo"><span>Citação</span><textarea rows={3} value={t} onChange={e => setT(e.target.value)} /></label>
      <label className="mu-campo"><span>Página</span><input inputMode="numeric" value={p} onChange={e => setP(e.target.value)} /></label>
      <div className="mu-acoes"><button className="botao" disabled={ocupado} onClick={() => rodar(() => salvarCitacao({ livro_id: livroId, texto: t, pagina: Number(p) || null, foto }), 'Citação guardada.', fechar)}>Guardar</button><button className="botao secundario" onClick={fechar}>Cancelar</button></div>
      <p className="cu-credito">"Ler o texto da foto" manda só a foto da página ao Gemini; nada de documentos ou dados pessoais.</p>
    </div>
  )
}

function Adicionar({ fechar }: { fechar: () => void }) {
  return <Dialogo titulo="Adicionar livro" fechar={fechar}><PainelAdicionar fechar={fechar} /></Dialogo>
}

function PainelAdicionar({ fechar }: { fechar?: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [q, setQ] = useState('')
  const [achados, setAchados] = useState<LivroAchado[] | null>(null)
  const [manual, setManual] = useState(false)
  const [m, setM] = useState({ titulo: '', autor: '', paginas: '' })
  const [formato, setFormato] = useState<'fisico' | 'digital'>('fisico')
  const vez = useVez()
  const procurar = async (auto = false) => { const vale = vez(); const r = await procurarLivro(q); if (!vale()) return; if (r.erro) { if (!auto) avisar(r.erro) } else setAchados(r.achados ?? []) }
  useAoDigitar(q, () => procurar(true), [], 3)
  const guardar = (x: LivroAchado, estado: string) => rodar(() => adicionarLivro({ ...x, estado, formato }), `${x.titulo} entrou na estante.`)
  return (
    <div>
      <div className="mu-chips" style={{ marginBottom: 10 }}>{(['fisico', 'digital'] as const).map(f => <button key={f} className="mu-chip" aria-pressed={formato === f} onClick={() => setFormato(f)}>{f === 'fisico' ? 'Físico' : 'Digital'}</button>)}</div>
      {!manual ? <>
        <form onSubmit={e => { e.preventDefault(); void procurar() }} style={{ display: 'flex', gap: 8 }}><label className="cu-busca" style={{ flex: 1 }}><Search size={16} /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Título ou ISBN" aria-label="Título ou ISBN" /></label><button className="botao">Buscar</button></form>
        {achados && <div className="mu-bloco">{!achados.length ? <p className="mu-suave">Nada achado. Tente o ISBN ou cadastre à mão.</p> : achados.map((x, i) => (
          <div key={i} className="cu-res"><Capa img={x.capa} titulo={x.titulo} forma="l" /><span><b>{x.titulo}</b><small>{x.autor || '—'}{x.paginas ? ` · ${x.paginas} págs.` : ''}</small></span>
            <span className="mu-chips">{([['quero', 'Quero ler'], ['lendo', 'Lendo'], ['lido', 'Lido']] as const).map(([e, n]) => <button key={e} className="mu-chip" disabled={ocupado} onClick={() => guardar(x, e)}>{n}</button>)}</span></div>))}</div>}
      </> : <div className="mu-bloco">
        <label className="mu-campo"><span>Título</span><input value={m.titulo} onChange={e => setM({ ...m, titulo: e.target.value })} /></label>
        <label className="mu-campo"><span>Autor</span><input value={m.autor} onChange={e => setM({ ...m, autor: e.target.value })} /></label>
        <label className="mu-campo"><span>Páginas</span><input inputMode="numeric" value={m.paginas} onChange={e => setM({ ...m, paginas: e.target.value })} /></label>
        <div className="mu-acoes"><button className="botao" disabled={ocupado || !m.titulo.trim()} onClick={() => rodar(() => adicionarLivro({ isbn: null, titulo: m.titulo, autor: m.autor, capa: null, paginas: Number(m.paginas) || null, estado: 'quero', formato }), 'Entrou na estante.', fechar)}>Salvar em "Quero ler"</button></div>
      </div>}
      <div className="mu-acoes"><button className="botao secundario" onClick={() => setManual(!manual)}>{manual ? 'Buscar por título ou ISBN' : 'Cadastrar à mão'}</button></div>
      <p className="cu-credito">Capas e páginas: Open Library e Google Books.</p>
    </div>
  )
}

/** Sem capa real: escolher a cor e o estilo da capa desenhada (a lombada usa a mesma cor). */
function DesenharCapa({ l, mudar }: { l: Livro; mudar: (d: { cor: string; estilo: string }) => void }) {
  const d = desenhoDe(l)
  return (
    <div className="mu-bloco">
      <div className="mu-rot">Capa desenhada<small>este livro não tem capa: escolha cor e estilo</small></div>
      <div className="lv-cores">{CORES_CAPA.map(c => <button key={c} aria-label={`Cor ${c}`} aria-pressed={d.cor === c} style={{ background: c }} onClick={() => mudar({ ...d, cor: c })} />)}
        <label className="lv-outra" aria-label="Outra cor"><input type="color" value={d.cor} onChange={e => mudar({ ...d, cor: e.target.value })} /></label></div>
      <div className="lv-estilos">{ESTILOS.map(([e, n]) => <button key={e} aria-pressed={d.estilo === e} onClick={() => mudar({ ...d, estilo: e })}><CapaLivro l={{ ...l, desenho: { cor: d.cor, estilo: e } }} /><small>{n}</small></button>)}</div>
    </div>
  )
}
