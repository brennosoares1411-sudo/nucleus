'use client'
// Passaporte cultural (M45): um passaporte com uma página por continente e um carimbo por país, o mapa-múndi pela intensidade e desafios.
// Os carimbos vêm sozinhos do que você já viu, ouviu, comeu e cozinhou; livros e o resto entram à mão.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Earth, Plus, RefreshCw, Stamp, Trash2, Undo2 } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import { Campo, Dialogo, MESES, useRodar } from '../mundo-comum'
import { estilo } from '../agenda/util'
import { CONTINENTES, PAISES } from '@/lib/paises'
import { ORIGENS, continenteDe, desafios, intensidade, jeitoDoCarimbo, nomePais, paisesQueFaltam, porPais, type Carimbo, type Origem, type PorPais } from '@/lib/passaporte'
import { carimbar, conferir, descarimbar, devolver, sugestoesDe, type Sugestao } from './acoes'
import { adicionarTitulo } from '../filmes/acoes'
import './passaporte.css'

type Aba = 'passaporte' | 'mapa' | 'desafios'
type Livro = { id: string; titulo: string; autor: string }
const dataCarimbo = (iso: string) => `${Number(iso.slice(8, 10))} ${MESES[Number(iso.slice(5, 7)) - 1].toUpperCase()} ${iso.slice(0, 4)}`
const ORDEM_PAGINAS = [...CONTINENTES, 'Antártida', 'Outros']

export function TelaPassaporte({ pronto, carimbos, livros, abrir, abaInicial }: { pronto: boolean; carimbos: Carimbo[]; livros: Livro[]; abrir: string | null; abaInicial: Aba }) {
  const router = useRouter()
  const { rodar, avisar } = useRodar()
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [aberto, setAberto] = useState<string | null>(abrir)
  const [manual, setManual] = useState<string | null>(null) // país pré-escolhido ('' = nenhum)
  const [conferindo, setConferindo] = useState(false)
  const [novos, setNovos] = useState<Set<string>>(new Set())
  const ps = useMemo(() => porPais(carimbos), [carimbos])
  const conts = new Set(ps.map(p => p.continente).filter(c => (CONTINENTES as readonly string[]).includes(c)))

  // Carimbo novo depois de uma conferida: anima só os países que acabaram de chegar.
  const antes = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!antes.current) return
    const n = ps.filter(p => !antes.current!.has(p.iso)).map(p => p.iso)
    antes.current = null
    if (n.length) setNovos(new Set(n))
  }, [ps])

  const rodarConferida = async () => {
    setConferindo(true)
    antes.current = new Set(ps.map(p => p.iso))
    let total = 0
    for (let i = 0; i < 4; i++) {
      const r = await conferir()
      if (r.erro) { avisar(r.erro); break }
      total += r.novos ?? 0
      if (!r.faltam) break
    }
    setConferindo(false)
    try { sessionStorage.setItem('passaporte-conferido', String(Date.now())) } catch { /* sem espaço */ }
    if (total) avisar(`${total} ${total === 1 ? 'carimbo novo' : 'carimbos novos'}`)
    router.refresh()
  }
  // Ao abrir, confere sozinho (no máximo a cada 30 minutos).
  useEffect(() => {
    if (!pronto) return
    const ultima = Number(sessionStorage.getItem('passaporte-conferido') ?? 0)
    if (Date.now() - ultima > 30 * 60e3) void rodarConferida()
  }, [pronto]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!pronto) return <main className="pp" style={estilo({ '--cor': 'var(--cultura)' })}><Topo icone={Earth} titulo="Passaporte" /><p className="pp-vazio">Falta rodar a migração <b>0030_passaporte.sql</b> no Supabase para o Passaporte funcionar.</p></main>

  return (
    <main className="pp" style={estilo({ '--cor': 'var(--cultura)' })}>
      <Topo icone={Earth} titulo="Passaporte" resumo={[`${ps.length} ${ps.length === 1 ? 'país' : 'países'}`, `${conts.size} de 6 continentes`, `${carimbos.filter(c => !c.ignorado).length} carimbos`].join(' · ')}
        acoes={<><MenuMais itens={[{ nome: conferindo ? 'Conferindo…' : 'Conferir carimbos agora', icone: RefreshCw, onClick: () => !conferindo && void rodarConferida() }]} /><BotaoNovo nome="Carimbo" onClick={() => setManual('')} /></>}
        abas={[{ id: 'passaporte', nome: 'Passaporte', n: ps.length || null }, { id: 'mapa', nome: 'Mapa' }, { id: 'desafios', nome: 'Desafios' }]} aba={aba} mudar={setAba} />
      {conferindo && <p className="pp-conf"><Stamp size={14} /> Conferindo filmes, álbuns, restaurantes e receitas…</p>}

      {aba === 'passaporte' && (!ps.length
        ? <div className="pp-capa"><Earth size={64} strokeWidth={1.2} /><b className="titulo">Passaporte cultural</b><span>República do Nucleus</span>
            <p>{conferindo ? 'Procurando de onde vem o que você já viu e ouviu…' : 'Ainda sem carimbos. Filmes e séries vistos, álbuns ouvidos, restaurantes visitados e receitas carimbam sozinhos; livros, à mão.'}</p>
            {!conferindo && <button className="botao" onClick={() => setManual('')}><Stamp size={16} /> Carimbar à mão</button>}</div>
        : <div className="pp-livro">{ORDEM_PAGINAS.map(c => { const doC = ps.filter(p => p.continente === c); if (!doC.length && !(CONTINENTES as readonly string[]).includes(c)) return null
            const total = PAISES.filter(p => p[2] === c).length
            return <section key={c} className="pp-pagina"><header><b>{c}</b><small>{doC.length} de {total}</small></header>
              <div className="pp-carimbos">{doC.map(p => <Carimbo3 key={p.iso} p={p} novo={novos.has(p.iso)} abrir={() => setAberto(p.iso)} />)}
                {!doC.length && <p className="pp-pag-vazia">Página em branco.</p>}</div></section> })}</div>)}

      {aba === 'mapa' && <Mapa ps={ps} abrir={setAberto} />}
      {aba === 'desafios' && <Desafios ps={ps} abrir={setAberto} />}

      {aberto && <Ficha iso={aberto} carimbos={carimbos.filter(c => c.pais === aberto)} fechar={() => setAberto(null)} carimbarAqui={() => { setManual(aberto); setAberto(null) }} />}
      {manual != null && <Manual pais={manual} livros={livros} jaTem={new Set(carimbos.filter(c => c.origem === 'livro').map(c => c.ref_id ?? ''))} fechar={() => setManual(null)} feito={iso => { setManual(null); setNovos(new Set([iso])) }} />}
    </main>
  )
}

/** Um carimbo: forma, giro e tinta próprios do país; dentro, o que carimbou. */
function Carimbo3({ p, novo, abrir, grande }: { p: PorPais; novo?: boolean; abrir?: () => void; grande?: boolean }) {
  const j = jeitoDoCarimbo(p.iso)
  const icones = (Object.keys(p.origens) as Origem[]).map(o => `${p.origens[o]} ${p.origens[o] === 1 ? ORIGENS[o].nome.toLowerCase() : ORIGENS[o].plural}`)
  return (
    <button className={`pp-carimbo pp-${j.forma}${novo ? ' novo' : ''}${grande ? ' grande' : ''}`} style={estilo({ '--tinta': j.tinta, '--giro': `${j.giro}deg` })} onClick={abrir} aria-label={`${p.nome}: ${icones.join(', ')}`}>
      <span className="pp-c-pais">{p.nome}</span>
      <b className="pp-c-iso titulo">{p.iso}</b>
      <span className="pp-c-data">{dataCarimbo(p.primeiro)}</span>
      <small className="pp-c-o">{icones.slice(0, 2).join(' · ')}{icones.length > 2 ? ' …' : ''}</small>
    </button>
  )
}

/** Mapa-múndi: cada país pintado pela quantidade de carimbos. O desenho vem de public/mapa-paises.json (Natural Earth). */
function Mapa({ ps, abrir }: { ps: PorPais[]; abrir: (iso: string) => void }) {
  const [formas, setFormas] = useState<{ i: string; d: string }[] | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  useEffect(() => { fetch('/mapa-paises.json').then(r => r.json()).then(setFormas).catch(() => setFormas([])) }, [])
  const n = new Map(ps.map(p => [p.iso, p.total]))
  const porCont = CONTINENTES.map(c => ({ c, tem: ps.filter(p => p.continente === c).length, total: PAISES.filter(p => p[2] === c).length }))
  return (
    <section className="pp-mapa">
      <div className="pp-mapa-caixa">
        {!formas ? <p className="pp-vazio">Abrindo o mapa…</p> : (
          <svg viewBox="0 8 1000 432" role="img" aria-label="Mapa-múndi dos carimbos">
            {formas.filter(f => f.i !== 'AQ').map((f, k) => { const q = n.get(f.i) ?? 0
              return <path key={f.i + k} d={f.d} className={`pp-m${intensidade(q)}`} onClick={() => abrir(f.i)} onMouseEnter={() => setSobre(f.i)} onMouseLeave={() => setSobre(null)}><title>{`${nomePais(f.i)}: ${q} ${q === 1 ? 'carimbo' : 'carimbos'}`}</title></path> })}
          </svg>)}
        {sobre && <span className="pp-mapa-nome">{nomePais(sobre)} · {n.get(sobre) ?? 0}</span>}
      </div>
      <div className="pp-legenda"><span>Nenhum</span>{[1, 2, 3, 4].map(k => <i key={k} className={`pp-m${k}`} />)}<span>10+</span></div>
      <ul className="pp-conts">{porCont.map(x => <li key={x.c}><span>{x.c}</span><i><b style={{ width: `${x.tem / Math.max(1, x.total) * 100}%` }} /></i><small>{x.tem}/{x.total}</small></li>)}</ul>
    </section>
  )
}

function Desafios({ ps, abrir }: { ps: PorPais[]; abrir: (iso: string) => void }) {
  const ds = desafios(ps), faltam = paisesQueFaltam(ps, 8)
  return (
    <section className="pp-sec">
      <ul className="pp-desafios">{ds.map(d => { const feito = d.feito >= d.meta; return (
        <li key={d.id} className={feito ? 'feito' : ''}><div><b>{d.nome}</b>{d.falta && !feito && <small>Falta: {d.falta}</small>}</div>
          <span className="pp-d-n titulo">{Math.min(d.feito, d.meta)}/{d.meta}</span><i><b style={{ width: `${Math.min(1, d.feito / d.meta) * 100}%` }} /></i>
          {feito && <span className="pp-selo" aria-label="Cumprido">✓</span>}</li>) })}</ul>
      {faltam.length > 0 && <><h2 className="pp-rot">Próximas viagens</h2><p className="pp-dica">Países que faltam, dos continentes com menos carimbos. Toque para ver sugestões.</p>
        <div className="pp-faltam">{faltam.map(i => <button key={i} className="chip" onClick={() => abrir(i)}>{nomePais(i)}</button>)}</div></>}
    </section>
  )
}

/** Ficha do país: tudo o que carimbou, os ignorados e sugestões do TMDB. */
function Ficha({ iso, carimbos, fechar, carimbarAqui }: { iso: string; carimbos: Carimbo[]; fechar: () => void; carimbarAqui: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [sug, setSug] = useState<Sugestao[] | null>(null)
  const [erroSug, setErroSug] = useState<string | null>(null)
  const validos = carimbos.filter(c => !c.ignorado), ignorados = carimbos.filter(c => c.ignorado)
  const p = porPais(validos)[0]
  useEffect(() => { if (!validos.length) void sugestoesDe(iso).then(r => { setSug(r.filmes ?? []); setErroSug(r.erro ?? null) }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialogo titulo={nomePais(iso)} fechar={fechar}>
      <div className="pp-ficha">
        <small className="pp-f-cont">{continenteDe(iso)}</small>
        {p ? <Carimbo3 p={p} grande /> : <p className="pp-dica">Ainda sem carimbo daqui.</p>}
        {(Object.keys(ORIGENS) as Origem[]).map(o => { const l = validos.filter(c => c.origem === o); return l.length > 0 && (
          <div key={o} className="pp-f-grupo"><b>{ORIGENS[o].nome === 'Outro' ? 'Outros' : `${ORIGENS[o].plural[0].toUpperCase()}${ORIGENS[o].plural.slice(1)}`}</b>
            <ul>{l.map(c => <li key={c.id}><span>{c.titulo}</span>{!c.auto && <small>à mão</small>}
              <button className="btn-ic" aria-label="Tirar este carimbo" onClick={() => rodar(() => descarimbar(c.id, c.auto), c.auto ? 'Não conta mais para este país' : 'Carimbo tirado')}><Trash2 size={14} /></button></li>)}</ul></div>) })}
        {ignorados.length > 0 && <details className="pp-f-ign"><summary>Tirados ({ignorados.length})</summary><ul>{ignorados.map(c => <li key={c.id}><span>{c.titulo}</span><button className="btn-ic" aria-label="Devolver" onClick={() => rodar(() => devolver(c.id), 'Devolvido')}><Undo2 size={14} /></button></li>)}</ul></details>}
        <button className="botao secundario" onClick={carimbarAqui}><Stamp size={15} /> Carimbar à mão</button>
        <div className="pp-sug"><b>Para conhecer {nomePais(iso)}</b>
          {sug == null && !erroSug ? <button className="botao secundario" onClick={() => void sugestoesDe(iso).then(r => { setSug(r.filmes ?? []); setErroSug(r.erro ?? null) })}>Sugestões de filmes e séries</button>
            : erroSug ? <p className="pp-dica">{erroSug}</p>
            : !sug?.length ? <p className="pp-dica">O TMDB não tem títulos bem avaliados daqui.</p>
            : <ul>{sug.map(s => <li key={s.tipo + s.tmdb_id}>
                {s.poster ? <img src={`https://image.tmdb.org/t/p/w92${s.poster}`} alt="" loading="lazy" /> : <span className="pp-sem-poster" />}
                <span><b>{s.titulo}</b><small>{s.tipo === 'serie' ? 'Série' : 'Filme'}{s.ano ? ` · ${s.ano}` : ''} · ★ {String(s.nota).replace('.', ',')}</small></span>
                <button className="botao secundario" disabled={ocupado} onClick={() => rodar(() => adicionarTitulo({ tmdb_id: s.tmdb_id, tipo: s.tipo, titulo: s.titulo, ano: s.ano, poster: s.poster, estado: 'quero' }), 'Na lista de Filmes')}><Plus size={14} /> Quero ver</button></li>)}</ul>}
          <small className="pp-tmdb">Sugestões do TMDB.</small>
        </div>
      </div>
    </Dialogo>
  )
}

function Manual({ pais, livros, jaTem, fechar, feito }: { pais: string; livros: Livro[]; jaTem: Set<string>; fechar: () => void; feito: (iso: string) => void }) {
  const { rodar, ocupado } = useRodar()
  const [p, setP] = useState(pais)
  const [origem, setOrigem] = useState<Origem>(livros.length ? 'livro' : 'outro')
  const [livro, setLivro] = useState('')
  const [titulo, setTitulo] = useState('')
  const ordenados = useMemo(() => [...PAISES].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')), [])
  const livrosLivres = livros.filter(l => !jaTem.has(l.id))
  return (
    <Dialogo titulo="Carimbar à mão" fechar={fechar}>
      <form className="pp-form" onSubmit={e => { e.preventDefault(); const l = livros.find(x => x.id === livro)
        rodar(() => carimbar({ pais: p, origem, ref_id: origem === 'livro' && l ? l.id : null, titulo: origem === 'livro' && l ? `${l.titulo}${l.autor ? ` · ${l.autor}` : ''}` : titulo }), `Carimbado: ${nomePais(p)}`, () => feito(p)) }}>
        <Campo nome="País"><select value={p} onChange={e => setP(e.target.value)} required><option value="">Escolha…</option>{ordenados.map(x => <option key={x[0]} value={x[0]}>{x[1]}</option>)}</select></Campo>
        <Campo nome="O que"><select value={origem} onChange={e => setOrigem(e.target.value as Origem)}>{(Object.keys(ORIGENS) as Origem[]).map(o => <option key={o} value={o}>{ORIGENS[o].nome}</option>)}</select></Campo>
        {origem === 'livro' && livrosLivres.length > 0
          ? <Campo nome="Livro lido"><select value={livro} onChange={e => setLivro(e.target.value)} required><option value="">Escolha…</option>{livrosLivres.map(l => <option key={l.id} value={l.id}>{l.titulo}{l.autor ? ` · ${l.autor}` : ''}</option>)}</select></Campo>
          : <Campo nome="Título"><input value={titulo} onChange={e => setTitulo(e.target.value)} placeholder={origem === 'livro' ? 'Título do livro' : 'Ex.: Show de fado, jantar etíope'} required /></Campo>}
        <p className="pp-dica">{origem === 'livro' ? 'O país do autor (ou onde a história se passa, se preferir).' : 'Filmes, álbuns, receitas e restaurantes visitados entram sozinhos; use aqui para o que o app não sabe.'}</p>
        <button className="botao" disabled={ocupado || !p}><Stamp size={15} /> Carimbar</button>
      </form>
    </Dialogo>
  )
}
