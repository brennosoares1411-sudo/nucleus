'use client'
// Música: vitrola e prateleira de capas. No PC, vitrola 3D que toca pelo Spotify dentro do Nucleus (Premium);
// no iPhone, toca-discos 2D e "Abrir no Spotify". Álbuns (com nota) e músicas avulsas; YouTube Music só abre o serviço.
import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { ExternalLink, Library, Link2, Music, Pause, Play, Search, SkipBack, SkipForward, Volume2 } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import { mmss, posAgora, usePlayer } from './player'
import type { AlbumSp, FaixaSp } from '@/lib/spotify'
import { Dialogo, useRodar } from '../mundo-comum'
import { Capa, Estados, Estrelas, Indicacao, nomeDe, type PessoaMin } from '../cultura-comum'
import { PlaylistPorHumor } from '../cultura-ia'
import { TrocasDono, type RecDono } from './trocas-dono'
import type { Amigo } from '@/lib/trocas'
import { adicionarAlbum, adicionarFaixa, alterarAlbum, apagarMusica, importarBiblioteca, lerBiblioteca, procurarMusica } from './acoes'

const Vitrola3D = dynamic(() => import('./vitrola3d'), { ssr: false, loading: () => <div className="mv-3d carregando">Montando a vitrola…</div> })

export type Album = { id: string; spotify_id: string | null; titulo: string; artista: string; ano: number | null; capa: string | null; servico: 'spotify' | 'ytmusic'; link: string | null; estado: 'ouvir' | 'ouvindo' | 'ouvi'; nota: number | null; indicou_id: string | null; indicado_para: string[] }
export type Faixa = { id: string; spotify_id?: string | null; titulo: string; artista: string; capa: string | null; servico: 'spotify' | 'ytmusic'; link: string | null }
type Sp = { chave: boolean; conectado: boolean; dias: number | null; retorno: string | null }
const ESTADOS: [Album['estado'], string, string][] = [['ouvir', 'Para ouvir', '#5b8cff'], ['ouvindo', 'Ouvindo', '#d38bff'], ['ouvi', 'Ouvi', '#34d27f']]
const NOME_SERVICO = { spotify: 'Spotify', ytmusic: 'YouTube Music' }
export const linkMusica = (x: { servico: 'spotify' | 'ytmusic'; link: string | null; titulo: string; artista: string }) =>
  x.link ?? (x.servico === 'ytmusic' ? `https://music.youtube.com/search?q=${encodeURIComponent(`${x.titulo} ${x.artista}`)}` : `https://open.spotify.com/search/${encodeURIComponent(`${x.titulo} ${x.artista}`)}`)

export function TelaMusica({ abrir, novo, albuns, faixas, pessoas, spotify, trocas, abaInicial }: { abrir: string | null; novo: boolean; albuns: Album[]; faixas: Faixa[]; pessoas: PessoaMin[]; spotify: Sp; trocas: { amigos: Amigo[]; recs: RecDono[] }; abaInicial: 'prateleira' | 'trocas' }) {
  const [aba, setAba] = useState<'prateleira' | 'faixas' | 'trocas'>(abaInicial)
  const NOVAS = trocas.recs.filter(r => !r.de_mim && !r.ouvida_em).length
  const [sel, setSel] = useState<string | null>(abrir ?? albuns.find(a => a.estado === 'ouvindo')?.id ?? albuns[0]?.id ?? null)
  const [detalhe, setDetalhe] = useState<string | null>(null)
  const [criando, setCriando] = useState(novo)
  const [biblioteca, setBiblioteca] = useState(false)
  const [busca, setBusca] = useState('')
  const a = albuns.find(x => x.id === sel)
  const filtra = (x: { titulo: string; artista: string }) => !busca || `${x.titulo} ${x.artista}`.toLowerCase().includes(busca.toLowerCase())
  const vencendo = spotify.conectado && (spotify.dias ?? 0) > 150
  const [tresD, setTresD] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setTresD(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const player = usePlayer(tresD && spotify.conectado)
  const { rodar } = useRodar()
  const discos = useMemo(() => [...albuns].sort((x, y) => ['ouvindo', 'ouvir', 'ouvi'].indexOf(x.estado) - ['ouvindo', 'ouvir', 'ouvi'].indexOf(y.estado) || (y.nota ?? 0) - (x.nota ?? 0)), [albuns])
  const ouvi = albuns.filter(x => x.estado === 'ouvi').length, fila = albuns.filter(x => x.estado === 'ouvir').length
  const RESUMO = [`${albuns.length} ${albuns.length === 1 ? 'álbum' : 'álbuns'}`, fila ? `${fila} para ouvir` : '', ouvi ? `${ouvi} ouvidos` : ''].filter(Boolean).join(' · ')
  const ALBUNS = albuns.length, FAIXAS = faixas.length
  const uriDe = (x: Album) => x.servico === 'spotify' && x.spotify_id ? `spotify:album:${x.spotify_id}` : null
  const tocandoEste = Boolean(a && player.tocando && player.tocando.albumUri === uriDe(a))
  const girando = Boolean(player.tocando && !player.tocando.pausado)
  const tocarAlbum = async (x: Album) => {
    const uri = uriDe(x)
    if (!uri || !tresD || !spotify.conectado) { window.open(linkMusica(x), '_blank', 'noopener'); return }
    if (player.tocando && player.tocando.albumUri === uri) { void player.alternar(); return }
    if (await player.tocar(uri) && x.estado === 'ouvir') rodar(() => alterarAlbum(x.id, { estado: 'ouvindo' }))
  }

  return (
    <main style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <Topo icone={Music} titulo="Música" resumo={RESUMO}
        acoes={<>{spotify.conectado && <MenuMais itens={[{ nome: 'Trazer da biblioteca do Spotify', icone: Library, onClick: () => setBiblioteca(true) }]} />}<BotaoNovo nome="Álbum ou música" onClick={() => setCriando(true)} /></>}
        aba={aba} mudar={setAba} abas={[{ id: 'prateleira', nome: 'Prateleira', n: ALBUNS }, { id: 'faixas', nome: 'Músicas avulsas', n: FAIXAS }, { id: 'trocas', nome: 'Trocas', n: NOVAS ? `${NOVAS} nova${NOVAS > 1 ? 's' : ''}` : trocas.recs.length || null }]} />

      {spotify.retorno === 'ok' && <p className="livre">Spotify conectado. No "⋯" lá em cima, "Trazer da biblioteca do Spotify" traz os álbuns salvos.</p>}
      {spotify.retorno === 'erro' && <p className="livre">O Spotify não liberou o acesso. Tente de novo.</p>}
      {spotify.retorno === 'sem-chave' && <p className="livre">O Spotify ainda não está ligado.</p>}
      {vencendo && <p className="livre">A conexão com o Spotify vale 6 meses e está acabando. <a href="/api/spotify/conectar"><b>Conectar de novo</b></a></p>}

      {aba === 'prateleira' && <>
        {a && tresD ? <div className="mv-deck">
          <Vitrola3D discos={discos.map(x => ({ id: x.id, titulo: x.titulo, artista: x.artista, capa: x.capa }))} sel={{ id: a.id, titulo: a.titulo, artista: a.artista, capa: a.capa }} girando={girando && tocandoEste} escolher={setSel} alternar={() => void tocarAlbum(a)} />
          <div className="mv-painel">
            <small>{ESTADOS.find(e => e[0] === a.estado)![1]}{a.ano ? ` · ${a.ano}` : ''}</small>
            <h2 className="titulo">{a.titulo}</h2>
            <p>{a.artista}{nomeDe(pessoas, a.indicou_id) ? ` · de ${nomeDe(pessoas, a.indicou_id)}` : ''}</p>
            <Estrelas nota={a.nota} />
            {tocandoEste && player.tocando ? <AgoraTocando p={player} /> : null}
            <div className="mu-acoes">
              {uriDe(a) && spotify.conectado ? <button className="botao" onClick={() => void tocarAlbum(a)}>{tocandoEste && girando ? <><Pause size={16} /> Pausar</> : <><Play size={16} /> {tocandoEste ? 'Continuar' : 'Tocar aqui'}</>}</button>
                : <a className="botao" href={linkMusica(a)} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Abrir no {NOME_SERVICO[a.servico]}</a>}
              <button className="botao secundario" onClick={() => setDetalhe(a.id)}>Nota e estado</button>
            </div>
            {player.erro && <p className="mv-erro">{player.erro.texto}{player.erro.reconectar && <> <a href="/api/spotify/conectar"><b>Conectar de novo</b></a></>}</p>}
            {player.tocando && !tocandoEste && <button className="mv-outro" onClick={() => { const x = albuns.find(y => uriDe(y) === player.tocando!.albumUri); if (x) setSel(x.id) }}>Tocando agora: <b>{player.tocando.faixa}</b> · {player.tocando.album}</button>}
            <small className="mv-dica">Toque numa capa da parede para pôr o disco; toque na vitrola para tocar ou pausar.</small>
          </div>
        </div> : a ? <div className="cu-deck">
          <div className="cu-prato"><div className={`cu-disco${a.estado === 'ouvindo' ? ' gira' : ''}`}><span className="cu-miolo" style={{ '--h': [...a.titulo].reduce((t, c) => t + c.charCodeAt(0), 0) % 360 } as React.CSSProperties}>{a.capa && <img src={a.capa} alt="" />}</span></div><i className="cu-braco" /></div>
          <div>
            <small>{ESTADOS.find(e => e[0] === a.estado)![1]}</small>
            <h2 className="titulo">{a.titulo}</h2>
            <p>{a.artista}{a.ano ? ` · ${a.ano}` : ''}{nomeDe(pessoas, a.indicou_id) ? ` · de ${nomeDe(pessoas, a.indicou_id)}` : ''}</p>
            <Estrelas nota={a.nota} />
            <div className="mu-acoes">
              <a className="botao" href={linkMusica(a)} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Abrir no {NOME_SERVICO[a.servico]}</a>
              <button className="botao secundario" onClick={() => setDetalhe(a.id)}>Nota e estado</button>
            </div>
          </div>
        </div> : <p className="livre">A prateleira está vazia. "+ Álbum ou música": busque no Spotify, cadastre à mão ou traga a biblioteca.</p>}

        <label className="cu-busca" style={{ marginBottom: 18 }}><Search size={16} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar álbum ou artista" aria-label="Buscar álbum ou artista" /></label>
        {ESTADOS.map(([id, nome, cor]) => { const lista = albuns.filter(x => x.estado === id && filtra(x)); return lista.length > 0 && (
          <section key={id} className="cu-fila" style={{ '--cor': cor } as React.CSSProperties}>
            <div className="cu-rot-f"><h3 className="titulo">{nome}</h3><small>{lista.length}</small></div>
            <div className="cu-capas">{lista.map(x => <button key={x.id} className={`cu-item${x.id === sel ? ' sel' : ''}`} onClick={() => setSel(x.id)} onDoubleClick={() => setDetalhe(x.id)} title={`${x.titulo} · ${x.artista}`}><Capa img={x.capa} titulo={x.titulo} sub={x.artista} forma="q" /><b>{x.titulo}</b><small>{x.artista}</small>{x.nota ? <Estrelas nota={x.nota} /> : null}</button>)}</div>
            <div className="cu-tabua" />
          </section>) })}
      </>}

      {aba === 'prateleira' && <PlaylistPorHumor />}

      {aba === 'trocas' && <TrocasDono amigos={trocas.amigos} recs={trocas.recs} />}

      {aba === 'faixas' && <div className="mu-bloco">
        {!faixas.length && <p className="livre">Nenhuma música avulsa. "+ Álbum ou música" e escolha uma música.</p>}
        {faixas.map(f => <FaixaLinha key={f.id} f={f} tocar={tresD && spotify.conectado && f.servico === 'spotify' && f.spotify_id ? () => void player.tocar(`spotify:track:${f.spotify_id}`) : undefined} />)}
        {player.tocando && <AgoraTocando p={player} />}
      </div>}

      {!spotify.conectado && spotify.chave && <div className="mu-bloco" style={{ marginTop: 18 }}><div className="mu-rot">Conectar o Spotify<small>ler a biblioteca e tocar aqui no PC (Premium)</small></div><a className="botao" href="/api/spotify/conectar"><Link2 size={16} /> Conectar</a></div>}

      {detalhe && albuns.find(x => x.id === detalhe) && <DetalheAlbum a={albuns.find(x => x.id === detalhe)!} pessoas={pessoas} fechar={() => setDetalhe(null)} />}
      {criando && <Adicionar temSp={spotify.chave} fechar={() => setCriando(false)} />}
      {biblioteca && <Biblioteca fechar={() => setBiblioteca(false)} />}
    </main>
  )
}

/** Música que está tocando no Nucleus: faixa, barra de tempo e controles. */
function AgoraTocando({ p }: { p: ReturnType<typeof usePlayer> }) {
  const t = p.tocando!
  const [, tic] = useState(0)
  useEffect(() => { if (t.pausado) return; const i = setInterval(() => tic(n => n + 1), 500); return () => clearInterval(i) }, [t.pausado, t.em])
  const pos = posAgora(t)
  return (
    <div className="mv-agora">
      <div className="mv-faixa">{t.capa && <img src={t.capa} alt="" />}<span><b>{t.faixa}</b><small>{t.artista}</small></span></div>
      <div className="mv-tempo"><small>{mmss(pos)}</small>
        <input type="range" min={0} max={t.dur} value={pos} onChange={e => void p.ir(Number(e.target.value))} aria-label="Posição na música" style={{ '--p': `${t.dur ? pos / t.dur * 100 : 0}%` } as React.CSSProperties} /><small>{mmss(t.dur)}</small></div>
      <div className="mv-ctrl">
        <button aria-label="Anterior" onClick={() => void p.anterior()}><SkipBack size={18} /></button>
        <button className="mv-play" aria-label={t.pausado ? 'Tocar' : 'Pausar'} onClick={() => void p.alternar()}>{t.pausado ? <Play size={20} /> : <Pause size={20} />}</button>
        <button aria-label="Próxima" onClick={() => void p.proxima()}><SkipForward size={18} /></button>
        <label className="mv-vol"><Volume2 size={16} /><input type="range" min={0} max={1} step={.05} defaultValue={.7} onChange={e => void p.volume(Number(e.target.value))} aria-label="Volume" /></label>
      </div>
    </div>
  )
}

function FaixaLinha({ f, tocar }: { f: Faixa; tocar?: () => void }) {
  const { rodar } = useRodar()
  return <div className="cu-res"><Capa img={f.capa} titulo={f.titulo} forma="q" /><span><b>{f.titulo}</b><small>{f.artista}</small></span>
    <span className="mu-chips">{tocar && <button className="mu-chip" onClick={tocar}><Play size={13} /> Tocar</button>}<a className="mu-chip" href={linkMusica(f)} target="_blank" rel="noreferrer">{NOME_SERVICO[f.servico]} <ExternalLink size={13} /></a><button className="mu-chip" onClick={() => rodar(() => apagarMusica('faixas', f.id))}>Tirar</button></span></div>
}

function DetalheAlbum({ a, pessoas, fechar }: { a: Album; pessoas: PessoaMin[]; fechar: () => void }) {
  const { rodar } = useRodar()
  const muda = (m: Parameters<typeof alterarAlbum>[1]) => rodar(() => alterarAlbum(a.id, m))
  return (
    <Dialogo titulo={a.titulo} fechar={fechar}>
      <div className="cu-det"><Capa img={a.capa} titulo={a.titulo} sub={a.artista} forma="q" />
        <div><h3>{a.titulo}</h3><p>{a.artista}{a.ano ? ` · ${a.ano}` : ''}</p><div className="cu-rot">Estado</div><Estados opcoes={ESTADOS} valor={a.estado} aoMudar={estado => muda({ estado })} /><div className="cu-rot">Nota</div><Estrelas nota={a.nota} aoMudar={nota => muda({ nota })} /></div></div>
      <div className="mu-bloco"><Indicacao pessoas={pessoas} indicou={a.indicou_id} para={a.indicado_para} aoMudar={v => muda({ indicou_id: v.indicou, indicado_para: v.para })} /></div>
      <div className="mu-acoes"><a className="botao" href={linkMusica(a)} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Abrir no {NOME_SERVICO[a.servico]}</a>
        <button className="botao secundario" onClick={() => confirm(`Tirar "${a.titulo}" da prateleira?`) && rodar(() => apagarMusica('albuns', a.id), 'Tirado.', fechar)}>Apagar</button></div>
    </Dialogo>
  )
}

function Adicionar({ temSp, fechar }: { temSp: boolean; fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [q, setQ] = useState('')
  const [achou, setAchou] = useState<{ albuns: AlbumSp[]; faixas: FaixaSp[] } | null>(null)
  const [manual, setManual] = useState(!temSp)
  const [m, setM] = useState({ titulo: '', artista: '', servico: 'spotify' as 'spotify' | 'ytmusic', tipo: 'album' as 'album' | 'faixa' })
  const procurar = async () => { const r = await procurarMusica(q); if (r.erro) { avisar(r.erro); setManual(true) } else setAchou({ albuns: r.albuns ?? [], faixas: r.faixas ?? [] }) }
  return (
    <Dialogo titulo="Adicionar música" fechar={fechar}>
      {!manual ? <>
        <form onSubmit={e => { e.preventDefault(); void procurar() }} style={{ display: 'flex', gap: 8 }}><label className="cu-busca" style={{ flex: 1 }}><Search size={16} /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar no Spotify" aria-label="Buscar no Spotify" /></label><button className="botao">Buscar</button></form>
        {achou && <div className="mu-bloco">
          {achou.albuns.map(x => <div key={x.spotify_id} className="cu-res"><Capa img={x.capa} titulo={x.titulo} forma="q" /><span><b>{x.titulo}</b><small>{x.artista} · {x.ano ?? '—'} · álbum</small></span>
            <span className="mu-chips">{([['ouvir', 'Para ouvir'], ['ouvi', 'Ouvi']] as const).map(([e, n]) => <button key={e} className="mu-chip" disabled={ocupado} onClick={() => rodar(() => adicionarAlbum({ ...x, servico: 'spotify', estado: e }), `${x.titulo} entrou na prateleira.`)}>{n}</button>)}</span></div>)}
          {achou.faixas.map(x => <div key={x.spotify_id} className="cu-res"><Capa img={x.capa} titulo={x.titulo} forma="q" /><span><b>{x.titulo}</b><small>{x.artista} · música</small></span>
            <button className="mu-chip" disabled={ocupado} onClick={() => rodar(() => adicionarFaixa({ ...x, servico: 'spotify' }), `${x.titulo} guardada.`)}>Guardar</button></div>)}
          {!achou.albuns.length && !achou.faixas.length && <p className="mu-suave">Nada achado.</p>}
        </div>}
      </> : <div className="mu-bloco">
        <div className="mu-chips">{([['album', 'Álbum'], ['faixa', 'Música avulsa']] as const).map(([id, n]) => <button key={id} className="mu-chip" aria-pressed={m.tipo === id} onClick={() => setM({ ...m, tipo: id })}>{n}</button>)}</div>
        <label className="mu-campo"><span>Título</span><input value={m.titulo} onChange={e => setM({ ...m, titulo: e.target.value })} /></label>
        <label className="mu-campo"><span>Artista</span><input value={m.artista} onChange={e => setM({ ...m, artista: e.target.value })} /></label>
        <div className="mu-chips" style={{ marginTop: 10 }}>{(['spotify', 'ytmusic'] as const).map(s => <button key={s} className="mu-chip" aria-pressed={m.servico === s} onClick={() => setM({ ...m, servico: s })}>{NOME_SERVICO[s]}</button>)}</div>
        <div className="mu-acoes"><button className="botao" disabled={ocupado || !m.titulo.trim()} onClick={() => rodar(() => m.tipo === 'album'
          ? adicionarAlbum({ spotify_id: null, titulo: m.titulo, artista: m.artista, ano: null, capa: null, link: null, servico: m.servico, estado: 'ouvir' })
          : adicionarFaixa({ spotify_id: null, titulo: m.titulo, artista: m.artista, capa: null, link: null, servico: m.servico }), 'Guardado.', fechar)}>Salvar</button></div>
      </div>}
      <div className="mu-acoes"><button className="botao secundario" onClick={() => setManual(!manual)}>{manual && temSp ? 'Buscar no Spotify' : 'Cadastrar à mão'}</button></div>
      {!temSp && <p className="mu-suave">A busca do Spotify ainda não está ligada. Por enquanto, cadastre à mão; "Abrir" procura o título no serviço.</p>}
    </Dialogo>
  )
}

function Biblioteca({ fechar }: { fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [lista, setLista] = useState<AlbumSp[] | null>(null)
  const [marcados, setMarcados] = useState<Set<string>>(new Set())
  const [estado, setEstado] = useState<Album['estado']>('ouvi')
  const carregar = async () => { const r = await lerBiblioteca(); if (r.erro) avisar(r.erro); else { setLista(r.albuns ?? []); setMarcados(new Set((r.albuns ?? []).map(a => a.spotify_id))) } }
  return (
    <Dialogo titulo="Biblioteca do Spotify" fechar={fechar}>
      {!lista ? <button className="botao" onClick={() => void carregar()}>Buscar meus álbuns salvos</button> : <>
        <p className="mu-suave">{lista.length} álbuns ainda fora do Nucleus. Desmarque os que não quiser.</p>
        <div className="cu-rot">Entram como</div><Estados opcoes={ESTADOS} valor={estado} aoMudar={setEstado} />
        <div className="mu-bloco" style={{ maxHeight: 320, overflow: 'auto' }}>{lista.map(a => <label key={a.spotify_id} className="mu-linha"><input type="checkbox" checked={marcados.has(a.spotify_id)} onChange={() => setMarcados(s => { const n = new Set(s); n.has(a.spotify_id) ? n.delete(a.spotify_id) : n.add(a.spotify_id); return n })} /><span className="meio"><b>{a.titulo}</b><small>{a.artista}</small></span></label>)}</div>
        <div className="mu-acoes"><button className="botao" disabled={ocupado || !marcados.size} onClick={() => rodar(() => importarBiblioteca(lista.filter(a => marcados.has(a.spotify_id)), estado), 'Álbuns importados.', fechar)}>Importar {marcados.size}</button></div>
      </>}
    </Dialogo>
  )
}
