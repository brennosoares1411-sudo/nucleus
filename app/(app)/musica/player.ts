'use client'
// Player do Spotify dentro do Nucleus (Web Playback SDK; precisa de Premium e só funciona no computador).
// O Nucleus vira um "aparelho" do Spotify chamado "Nucleus"; tocar um álbum manda o Spotify tocar nele.
import { useCallback, useEffect, useRef, useState } from 'react'
import { tokenDoPlayer } from './acoes'

type Estado = { paused: boolean; position: number; duration: number; track_window: { current_track: { name: string; uri: string; artists: { name: string }[]; album: { name: string; uri: string; images: { url: string }[] } } } }
type SpPlayer = {
  connect(): Promise<boolean>; disconnect(): void; activateElement(): Promise<void>
  addListener(ev: string, cb: (x: never) => void): void
  togglePlay(): Promise<void>; nextTrack(): Promise<void>; previousTrack(): Promise<void>; seek(ms: number): Promise<void>; setVolume(v: number): Promise<void>
}
declare global { interface Window { Spotify?: { Player: new (o: { name: string; getOAuthToken: (cb: (t: string) => void) => void; volume?: number }) => SpPlayer }; onSpotifyWebPlaybackSDKReady?: () => void } }

export type Tocando = { faixa: string; artista: string; album: string; albumUri: string; capa: string | null; pausado: boolean; pos: number; dur: number; em: number }

let sdk: Promise<void> | null = null
const carregarSdk = () => sdk ??= new Promise<void>((res, rej) => {
  if (window.Spotify) return res()
  window.onSpotifyWebPlaybackSDKReady = () => res()
  const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; s.async = true; s.onerror = () => { sdk = null; rej(new Error('Não deu para carregar o player do Spotify.')) }
  document.body.appendChild(s)
})

/** `ativo`: só no PC e com o Spotify conectado. Liga o player na primeira vez que precisar (ao tocar). */
export function usePlayer(ativo: boolean) {
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState<{ texto: string; reconectar?: boolean } | null>(null)
  const [tocando, setTocando] = useState<Tocando | null>(null)
  const player = useRef<SpPlayer | null>(null)
  const aparelho = useRef<string | null>(null)
  const acesso = useRef<{ t: string; ate: number } | null>(null)
  const ligando = useRef<Promise<void> | null>(null)

  const token = useCallback(async () => {
    if (acesso.current && acesso.current.ate > Date.now()) return acesso.current.t
    const r = await tokenDoPlayer()
    if (!r.acesso) { setErro({ texto: r.erro ?? 'O Spotify não respondeu.', reconectar: r.reconectar }); throw new Error(r.erro) }
    acesso.current = { t: r.acesso, ate: r.expira ?? Date.now() + 3e6 }
    return r.acesso
  }, [])

  const ligar = useCallback(() => ligando.current ??= (async () => {
    await token()
    await carregarSdk()
    const p = new window.Spotify!.Player({ name: 'Nucleus', volume: .7, getOAuthToken: cb => { void token().then(cb).catch(() => {}) } })
    p.addListener('ready', (({ device_id }: { device_id: string }) => { aparelho.current = device_id; setPronto(true); setErro(null) }) as never)
    p.addListener('not_ready', (() => setPronto(false)) as never)
    p.addListener('player_state_changed', ((s: Estado | null) => {
      if (!s) { setTocando(null); return }
      const f = s.track_window.current_track
      setTocando({ faixa: f.name, artista: f.artists.map(a => a.name).join(', '), album: f.album.name, albumUri: f.album.uri, capa: f.album.images[0]?.url ?? null, pausado: s.paused, pos: s.position, dur: s.duration, em: Date.now() })
    }) as never)
    p.addListener('initialization_error', (({ message }: { message: string }) => setErro({ texto: `O navegador não toca o Spotify (${message}).` })) as never)
    p.addListener('authentication_error', (() => { acesso.current = null; setErro({ texto: 'O Spotify recusou o acesso. Conecte de novo.', reconectar: true }) }) as never)
    p.addListener('account_error', (() => setErro({ texto: 'Tocar aqui precisa do Spotify Premium.' })) as never)
    player.current = p
    if (!await p.connect()) throw new Error('O player do Spotify não conectou.')
    for (let i = 0; i < 40 && !aparelho.current; i++) await new Promise(r => setTimeout(r, 150))
    if (!aparelho.current) throw new Error('O Spotify não reconheceu o Nucleus como aparelho.')
  })().catch(e => { ligando.current = null; setErro(x => x ?? { texto: (e as Error).message }); throw e }), [token])

  useEffect(() => () => { player.current?.disconnect() }, [])

  /** Toca um álbum (spotify:album:…) ou uma música (spotify:track:…) no Nucleus. */
  const tocar = useCallback(async (uri: string) => {
    if (!ativo) return false
    try {
      await ligar()
      await player.current!.activateElement() // o navegador só deixa tocar depois de um toque
      const r = await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${aparelho.current}`, {
        method: 'PUT', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(uri.includes(':track:') ? { uris: [uri] } : { context_uri: uri }),
      })
      if (r.status === 403) { setErro({ texto: 'Tocar aqui precisa do Spotify Premium.' }); return false }
      if (!r.ok && r.status !== 202) { setErro({ texto: `O Spotify não tocou (${r.status}).` }); return false }
      return true
    } catch { return false }
  }, [ativo, ligar, token])

  return {
    pronto, erro, tocando, tocar,
    alternar: () => player.current?.togglePlay(),
    proxima: () => player.current?.nextTrack(),
    anterior: () => player.current?.previousTrack(),
    ir: (ms: number) => player.current?.seek(ms),
    volume: (v: number) => player.current?.setVolume(v),
  }
}

/** Posição agora (o SDK só avisa nas mudanças; o resto é relógio). */
export const posAgora = (t: Tocando | null) => !t ? 0 : t.pausado ? t.pos : Math.min(t.dur, t.pos + (Date.now() - t.em))
export const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
