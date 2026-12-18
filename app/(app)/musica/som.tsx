'use client'
// Som do Nucleus (fase 12): o Spotify fica ligado no app inteiro, não só na página da Música.
// No PC, o Nucleus vira um aparelho do Spotify (Web Playback SDK, Premium). No iPhone, controla o app do Spotify pela Web API.
// Fora da Música aparece o mini-player no canto; tocar nele abre a janela flutuante.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronDown, Disc3, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { tokenDoPlayer } from './acoes'
import { itemSp, nomes, type ItemSp } from '@/lib/spotify-itens'
import { musicasParaReferencia, novaReferencia } from '../estudio/acoes-refs'
export type { ItemSp }

type EstadoSdk = { paused: boolean; position: number; duration: number; track_window: { current_track: { name: string; uri: string; artists: { name: string }[]; album: { name: string; uri: string; images: { url: string }[] } } } }
type SpPlayer = {
  connect(): Promise<boolean>; disconnect(): void; activateElement(): Promise<void>
  addListener(ev: string, cb: (x: never) => void): void
  togglePlay(): Promise<void>; nextTrack(): Promise<void>; previousTrack(): Promise<void>; seek(ms: number): Promise<void>; setVolume(v: number): Promise<void>
}
declare global { interface Window { Spotify?: { Player: new (o: { name: string; getOAuthToken: (cb: (t: string) => void) => void; volume?: number }) => SpPlayer }; onSpotifyWebPlaybackSDKReady?: () => void } }

export type Tocando = { faixa: string; uri: string; artista: string; album: string; albumUri: string; capa: string | null; pausado: boolean; pos: number; dur: number; em: number; aparelho: string; aqui: boolean; contexto: string | null }
export type Aparelho = { id: string; name: string; type: string; is_active: boolean; volume_percent: number | null }
type Erro = { texto: string; reconectar?: boolean }

let sdk: Promise<void> | null = null
const carregarSdk = () => sdk ??= new Promise<void>((res, rej) => {
  if (window.Spotify) return res()
  window.onSpotifyWebPlaybackSDKReady = () => res()
  const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; s.async = true; s.onerror = () => { sdk = null; rej(new Error('Não deu para carregar o player do Spotify.')) }
  document.body.appendChild(s)
})

function useSomInterno(conectado: boolean) {
  const [pc, setPc] = useState(false)
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState<Erro | null>(null)
  const [tocando, setTocando] = useState<Tocando | null>(null)
  const [playlists, setPlaylists] = useState(true)
  const player = useRef<SpPlayer | null>(null)
  const aqui = useRef<string | null>(null)
  const acesso = useRef<{ t: string; ate: number } | null>(null)
  const ligando = useRef<Promise<void> | null>(null)

  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setPc(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])

  const token = useCallback(async () => {
    if (acesso.current && acesso.current.ate > Date.now()) return acesso.current.t
    const r = await tokenDoPlayer()
    if (!r.acesso) { setErro({ texto: r.erro ?? 'O Spotify não respondeu.', reconectar: r.reconectar }); throw new Error(r.erro) }
    acesso.current = { t: r.acesso, ate: r.expira ?? Date.now() + 3e6 }
    setPlaylists(r.playlists !== false)
    return r.acesso
  }, [])

  /** Chamada à Web API com o acesso do usuário. Devolve null quando não há corpo (204). */
  const api = useCallback(async <T,>(caminho: string, init: RequestInit = {}): Promise<T | null> => {
    const r = await fetch(`https://api.spotify.com/v1${caminho}`, { ...init, headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...init.headers } })
    if (r.status === 401) { acesso.current = null; throw new Error('O acesso ao Spotify expirou. Tente de novo.') }
    if (r.status === 403) throw Object.assign(new Error('O Spotify não deixou (precisa do Premium ou de conectar de novo).'), { status: 403 })
    if (r.status === 404) throw Object.assign(new Error('Nenhum aparelho com o Spotify aberto. Abra o Spotify no celular ou toque aqui no PC.'), { status: 404 })
    if (r.status === 429) throw new Error('O Spotify pediu para esperar um pouco.')
    if (!r.ok) throw new Error(`O Spotify respondeu ${r.status}.`)
    if (r.status === 204) return null
    const txt = await r.text()
    // Os comandos do player (tocar, pausar, fila…) às vezes respondem 200 com um texto que não é JSON: aí não há o que ler.
    try { return txt ? JSON.parse(txt) as T : null } catch { return null }
  }, [token])

  const ligar = useCallback(() => ligando.current ??= (async () => {
    await token()
    await carregarSdk()
    const p = new window.Spotify!.Player({ name: 'Nucleus', volume: .7, getOAuthToken: cb => { void token().then(cb).catch(() => {}) } })
    p.addListener('ready', (({ device_id }: { device_id: string }) => { aqui.current = device_id; setPronto(true); setErro(null) }) as never)
    p.addListener('not_ready', (() => setPronto(false)) as never)
    p.addListener('player_state_changed', ((s: EstadoSdk | null) => {
      if (!s) return
      const f = s.track_window.current_track
      setTocando({ faixa: f.name, uri: f.uri, artista: nomes(f.artists), album: f.album.name, albumUri: f.album.uri, capa: f.album.images[0]?.url ?? null, pausado: s.paused, pos: s.position, dur: s.duration, em: Date.now(), aparelho: 'Este PC', aqui: true, contexto: null })
    }) as never)
    p.addListener('initialization_error', (({ message }: { message: string }) => setErro({ texto: `O navegador não toca o Spotify (${message}).` })) as never)
    p.addListener('authentication_error', (() => { acesso.current = null; setErro({ texto: 'O Spotify recusou o acesso. Conecte de novo.', reconectar: true }) }) as never)
    p.addListener('account_error', (() => setErro({ texto: 'Tocar aqui precisa do Spotify Premium.' })) as never)
    player.current = p
    if (!await p.connect()) throw new Error('O player do Spotify não conectou.')
    for (let i = 0; i < 40 && !aqui.current; i++) await new Promise(r => setTimeout(r, 150))
    if (!aqui.current) throw new Error('O Spotify não reconheceu o Nucleus como aparelho.')
  })().catch(e => { ligando.current = null; setErro(x => x ?? { texto: (e as Error).message }); throw e }), [token])

  useEffect(() => () => { player.current?.disconnect() }, [])

  // O que está tocando em qualquer aparelho (o app do Spotify no iPhone, a caixa da sala…). Só com a aba visível.
  const ler = useCallback(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const j = await api<any>('/me/player?additional_types=track').catch(() => null)
    if (!j?.item) { setTocando(t => t?.aqui ? t : null); return }
    const f = j.item
    setTocando({ faixa: f.name, uri: f.uri, artista: nomes(f.artists), album: f.album?.name ?? '', albumUri: f.album?.uri ?? '', capa: f.album?.images?.[0]?.url ?? null, pausado: !j.is_playing, pos: j.progress_ms ?? 0, dur: f.duration_ms ?? 0, em: Date.now(),
      aparelho: j.device?.id === aqui.current ? 'Este PC' : j.device?.name ?? 'Spotify', aqui: j.device?.id === aqui.current, contexto: j.context?.uri ?? null })
  }, [api])
  useEffect(() => {
    if (!conectado) return
    let parado = false
    const passo = () => { if (!parado && document.visibilityState === 'visible') void ler() }
    passo()
    const i = setInterval(passo, 8000)
    document.addEventListener('visibilitychange', passo)
    return () => { parado = true; clearInterval(i); document.removeEventListener('visibilitychange', passo) }
  }, [conectado, ler])

  const falhou = (e: unknown) => { setErro({ texto: (e as Error).message, reconectar: (e as { status?: number }).status === 403 }); return false }

  /** Toca um álbum, playlist ou artista (contexto) ou uma música. No PC toca aqui; no celular, no aparelho que estiver ativo. `dentro`: começar nesta música do contexto. */
  const tocar = useCallback(async (uri: string, dentro?: string) => {
    if (!conectado) return false
    try {
      let aparelho = ''
      if (pc) { await ligar(); await player.current!.activateElement(); aparelho = `?device_id=${aqui.current}` }
      const corpo = uri.includes(':track:') ? { uris: [uri] } : { context_uri: uri, ...(dentro ? { offset: { uri: dentro } } : {}) }
      await api(`/me/player/play${aparelho}`, { method: 'PUT', body: JSON.stringify(corpo) })
      setErro(null); setTimeout(() => void ler(), 700)
      return true
    } catch (e) { return falhou(e) }
  }, [conectado, pc, ligar, api, ler])

  const local = () => Boolean(tocando?.aqui && player.current)
  const depois = () => setTimeout(() => void ler(), 500)
  const acao = (f: () => Promise<unknown>) => f().then(depois).catch(falhou)
  return {
    conectado, pc, pronto, erro, tocando, tocar, api, playlists,
    limparErro: () => setErro(null),
    alternar: () => local() ? player.current!.togglePlay() : acao(() => api(`/me/player/${tocando?.pausado ? 'play' : 'pause'}`, { method: 'PUT' })),
    proxima: () => local() ? player.current!.nextTrack() : acao(() => api('/me/player/next', { method: 'POST' })),
    anterior: () => local() ? player.current!.previousTrack() : acao(() => api('/me/player/previous', { method: 'POST' })),
    ir: (ms: number) => local() ? player.current!.seek(ms) : acao(() => api(`/me/player/seek?position_ms=${Math.round(ms)}`, { method: 'PUT' })),
    volume: (v: number) => local() ? player.current!.setVolume(v) : acao(() => api(`/me/player/volume?volume_percent=${Math.round(v * 100)}`, { method: 'PUT' })),
    aparelhos: async () => (await api<{ devices: Aparelho[] }>('/me/player/devices'))?.devices ?? [],
    /** Passa a música para outro aparelho. "aqui" liga o Nucleus como aparelho (só no PC). */
    transferir: async (id: string | 'aqui') => {
      try {
        if (id === 'aqui') { await ligar(); await player.current!.activateElement(); id = aqui.current! }
        await api('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [id], play: true }) }); depois(); return true
      } catch (e) { return falhou(e) }
    },
    fila: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const j = await api<{ currently_playing: any; queue: any[] }>('/me/player/queue')
      return (j?.queue ?? []).map(itemSp).filter((x): x is ItemSp => Boolean(x))
    },
    porNaFila: (uri: string) => acao(() => api(`/me/player/queue?uri=${encodeURIComponent(uri)}`, { method: 'POST' })),
  }
}

export type Som = ReturnType<typeof useSomInterno>
export const ContextoSom = createContext<Som | null>(null)
const Contexto = ContextoSom
export const useSom = () => useContext(Contexto)!

export function ProvedorSom({ conectado, children }: { conectado: boolean; children: React.ReactNode }) {
  const som = useSomInterno(conectado)
  return <Contexto.Provider value={som}>{children}<MiniPlayer /></Contexto.Provider>
}

/** Posição agora (o Spotify só avisa nas mudanças; o resto é relógio). */
export const posAgora = (t: Tocando | null) => !t ? 0 : t.pausado ? t.pos : Math.min(t.dur, t.pos + (Date.now() - t.em))
export const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

/** Faz o componente redesenhar a cada meio segundo enquanto toca (para a barra de tempo andar). */
export function useRelogio(t: Tocando | null) {
  const [, tic] = useState(0)
  useEffect(() => { if (!t || t.pausado) return; const i = setInterval(() => tic(n => n + 1), 500); return () => clearInterval(i) }, [t?.pausado, t?.em]) // eslint-disable-line react-hooks/exhaustive-deps
  return posAgora(t)
}

export function MiniPlayer() {
  const som = useSom()
  const caminho = usePathname()
  const [aberta, setAberta] = useState(false)
  const t = som.tocando
  const pos = useRelogio(t)
  useEffect(() => setAberta(false), [caminho])
  if (!t || caminho.startsWith('/musica')) return null
  if (!aberta) return (
    <button className="som-mini" onClick={() => setAberta(true)} aria-label={`Tocando ${t.faixa}. Abrir o player`}>
      <span className={`som-cp${t.pausado ? '' : ' gira'}`}>{t.capa && <img src={t.capa} alt="" />}</span>
      <span className="som-txt"><b>{t.faixa}</b><small>{t.artista}</small></span>
      {t.pausado ? <Play size={16} /> : <span className="som-eq" aria-hidden><i /><i /><i /></span>}
      <i className="som-prog" style={{ width: `${t.dur ? pos / t.dur * 100 : 0}%` }} />
    </button>
  )
  return (
    <div className="som-flutua" role="dialog" aria-label="Tocando agora">
      <div className="som-cab"><span>Tocando · {t.aparelho}</span><button onClick={() => setAberta(false)} aria-label="Fechar"><ChevronDown size={18} /></button></div>
      <div className="som-capa">{t.capa ? <img src={t.capa} alt="" /> : <Disc3 size={60} />}</div>
      <b className="som-faixa">{t.faixa}</b>
      <small className="som-art">{t.artista}{t.album ? ` · ${t.album}` : ''}</small>
      <div className="som-tempo"><small>{mmss(pos)}</small>
        <input type="range" min={0} max={t.dur} value={pos} onChange={e => void som.ir(Number(e.target.value))} aria-label="Posição na música" style={{ '--p': `${t.dur ? pos / t.dur * 100 : 0}%` } as React.CSSProperties} />
        <small>{mmss(t.dur)}</small></div>
      <div className="som-ctl">
        <button onClick={() => void som.anterior()} aria-label="Anterior"><SkipBack size={20} /></button>
        <button className="g" onClick={() => void som.alternar()} aria-label={t.pausado ? 'Tocar' : 'Pausar'}>{t.pausado ? <Play size={22} /> : <Pause size={22} />}</button>
        <button onClick={() => void som.proxima()} aria-label="Próxima"><SkipForward size={20} /></button>
      </div>
      {som.erro && <p className="som-erro">{som.erro.texto}</p>}
      {t.uri.startsWith('spotify:track:') && <VirarReferencia uri={t.uri} faixa={t.faixa} artista={t.artista} pos={pos} />}
      <Link href="/musica" className="som-ir">Abrir a Música</Link>
    </div>
  )
}

/** Estúdio · S9: guarda a faixa tocando, no ponto em que está, como referência de uma música do Estúdio. */
function VirarReferencia({ uri, faixa, artista, pos }: { uri: string; faixa: string; artista: string; pos: number }) {
  const [musicas, setMusicas] = useState<{ id: string; titulo: string }[] | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [ponto, setPonto] = useState(0)
  if (msg) return <p className="som-ref-msg">{msg}</p>
  if (!musicas) return <button className="som-ir" onClick={() => { setPonto(pos); void musicasParaReferencia().then(setMusicas, () => setMsg('Não deu para ler as músicas.')) }}>Virar referência</button>
  if (!musicas.length) return <p className="som-ref-msg">Nenhuma música no Estúdio ainda.</p>
  return (
    <select className="som-ref" defaultValue="" aria-label="Referência de qual música?" onChange={e => {
      const id = e.target.value
      if (!id) return
      void novaReferencia(id, { link: uri, tempo: ponto / 1000, titulo: faixa, artista }).then(r => setMsg(r.erro ?? `Referência em ${mmss(ponto)} guardada.`))
    }}>
      <option value="">Referência de qual música?</option>
      {musicas.map(m => <option key={m.id} value={m.id}>{m.titulo}</option>)}
    </select>
  )
}
