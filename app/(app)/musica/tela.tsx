'use client'
// Música: prateleira de capas com toca-discos. Álbuns (com nota) e músicas avulsas; abrir no Spotify ou no YouTube Music.
import { useState } from 'react'
import { ExternalLink, Link2, Search } from 'lucide-react'
import type { AlbumSp, FaixaSp } from '@/lib/spotify'
import { Dialogo, useRodar } from '../mundo-comum'
import { Capa, Estados, Estrelas, Indicacao, nomeDe, type PessoaMin } from '../cultura-comum'
import { adicionarAlbum, adicionarFaixa, alterarAlbum, apagarMusica, importarBiblioteca, lerBiblioteca, procurarMusica } from './acoes'

export type Album = { id: string; spotify_id: string | null; titulo: string; artista: string; ano: number | null; capa: string | null; servico: 'spotify' | 'ytmusic'; link: string | null; estado: 'ouvir' | 'ouvindo' | 'ouvi'; nota: number | null; indicou_id: string | null; indicado_para: string[] }
export type Faixa = { id: string; titulo: string; artista: string; capa: string | null; servico: 'spotify' | 'ytmusic'; link: string | null }
type Sp = { chave: boolean; conectado: boolean; dias: number | null; retorno: string | null }
const ESTADOS: [Album['estado'], string, string][] = [['ouvir', 'Para ouvir', '#5b8cff'], ['ouvindo', 'Ouvindo', '#d38bff'], ['ouvi', 'Ouvi', '#34d27f']]
const NOME_SERVICO = { spotify: 'Spotify', ytmusic: 'YouTube Music' }
export const linkMusica = (x: { servico: 'spotify' | 'ytmusic'; link: string | null; titulo: string; artista: string }) =>
  x.link ?? (x.servico === 'ytmusic' ? `https://music.youtube.com/search?q=${encodeURIComponent(`${x.titulo} ${x.artista}`)}` : `https://open.spotify.com/search/${encodeURIComponent(`${x.titulo} ${x.artista}`)}`)

export function TelaMusica({ abrir, novo, albuns, faixas, pessoas, spotify }: { abrir: string | null; novo: boolean; albuns: Album[]; faixas: Faixa[]; pessoas: PessoaMin[]; spotify: Sp }) {
  const [aba, setAba] = useState<'prateleira' | 'faixas'>('prateleira')
  const [sel, setSel] = useState<string | null>(abrir ?? albuns.find(a => a.estado === 'ouvindo')?.id ?? albuns[0]?.id ?? null)
  const [detalhe, setDetalhe] = useState<string | null>(null)
  const [criando, setCriando] = useState(novo)
  const [biblioteca, setBiblioteca] = useState(false)
  const [busca, setBusca] = useState('')
  const a = albuns.find(x => x.id === sel)
  const filtra = (x: { titulo: string; artista: string }) => !busca || `${x.titulo} ${x.artista}`.toLowerCase().includes(busca.toLowerCase())
  const vencendo = spotify.conectado && (spotify.dias ?? 0) > 150

  return (
    <main style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <div className="mu-cab">
        <h1 className="pagina titulo">Música<span>.</span></h1>
        <div className="segmentos"><button aria-pressed={aba === 'prateleira'} onClick={() => setAba('prateleira')}>Prateleira</button><button aria-pressed={aba === 'faixas'} onClick={() => setAba('faixas')}>Músicas avulsas</button></div>
        <button className="btn-hoje" onClick={() => setCriando(true)}>+ Álbum ou música</button>
      </div>

      {spotify.retorno === 'ok' && <p className="livre">Spotify conectado. Toque em "Da minha biblioteca" para trazer os álbuns salvos.</p>}
      {spotify.retorno === 'erro' && <p className="livre">O Spotify não liberou o acesso. Tente de novo.</p>}
      {spotify.retorno === 'sem-chave' && <p className="livre">O Spotify ainda não está ligado no servidor (veja TESTES.md, "Antes de testar").</p>}
      {vencendo && <p className="livre">A conexão com o Spotify vale 6 meses e está acabando. <a href="/api/spotify/conectar"><b>Conectar de novo</b></a></p>}

      {aba === 'prateleira' && <>
        {a ? <div className="cu-deck">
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
        {spotify.conectado && <div className="mu-acoes"><button className="botao secundario" onClick={() => setBiblioteca(true)}>Da minha biblioteca do Spotify</button></div>}
      </>}

      {aba === 'faixas' && <div className="mu-bloco">
        {!faixas.length && <p className="livre">Nenhuma música avulsa. "+ Álbum ou música" e escolha uma música.</p>}
        {faixas.map(f => <FaixaLinha key={f.id} f={f} />)}
      </div>}

      {!spotify.conectado && spotify.chave && <div className="mu-bloco" style={{ marginTop: 18 }}><div className="mu-rot">Conectar o Spotify<small>só para ler a biblioteca</small></div><a className="botao" href="/api/spotify/conectar"><Link2 size={16} /> Conectar</a></div>}

      {detalhe && albuns.find(x => x.id === detalhe) && <DetalheAlbum a={albuns.find(x => x.id === detalhe)!} pessoas={pessoas} fechar={() => setDetalhe(null)} />}
      {criando && <Adicionar temSp={spotify.chave} fechar={() => setCriando(false)} />}
      {biblioteca && <Biblioteca fechar={() => setBiblioteca(false)} />}
    </main>
  )
}

function FaixaLinha({ f }: { f: Faixa }) {
  const { rodar } = useRodar()
  return <div className="cu-res"><Capa img={f.capa} titulo={f.titulo} forma="q" /><span><b>{f.titulo}</b><small>{f.artista}</small></span>
    <span className="mu-chips"><a className="mu-chip" href={linkMusica(f)} target="_blank" rel="noreferrer">{NOME_SERVICO[f.servico]} <ExternalLink size={13} /></a><button className="mu-chip" onClick={() => rodar(() => apagarMusica('faixas', f.id))}>Tirar</button></span></div>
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
      {!temSp && <p className="mu-suave">A busca liga quando o Spotify estiver configurado no servidor (TESTES.md). Até lá, cadastre à mão; "Abrir" procura o título no serviço.</p>}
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
