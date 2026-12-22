// Teclado · o vídeo da aula: toca no ponto certo e diz em que segundo está (a API do YouTube só atualiza de tempo em tempo).
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type YTPlayer } from '../../estudos/aula/[id]/player'

export function useVideo(id: string | null, inicio: number) {
  const caixa = useRef<HTMLDivElement>(null), p = useRef<YTPlayer | null>(null), ref = useRef({ t: 0, em: 0 }), ini = useRef(inicio)
  const [pronto, setPronto] = useState(false)
  ini.current = inicio
  useEffect(() => {
    if (!id) return
    let vivo = true
    const alvo = document.createElement('div'); caixa.current?.append(alvo)
    void api().then(YT => {
      if (!vivo) return
      p.current = new YT.Player(alvo, { videoId: id, host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', playerVars: { start: Math.floor(ini.current), rel: 0, playsinline: 1 }, events: { onReady: () => { if (vivo) setPronto(true) } } })
    })
    const c = caixa.current
    return () => { vivo = false; setPronto(false); p.current?.destroy(); p.current = null; c?.replaceChildren() }
  }, [id])
  const tocar = useCallback((s: number, vel: number) => { const x = p.current; if (!x?.seekTo) return; ref.current = { t: s, em: 0 }; x.setPlaybackRate(vel); x.seekTo(s, true); x.playVideo() }, [])
  const parar = useCallback(() => { p.current?.pauseVideo?.() }, [])
  const velocidade = useCallback((v: number) => { p.current?.setPlaybackRate?.(v) }, [])
  /** Segundo de agora, ou null enquanto não está tocando (carregando, anúncio, pausado). */
  const agora = useCallback((): number | null => {
    const x = p.current
    if (x?.getPlayerState?.() !== 1) { ref.current.em = 0; return null }
    const t = x.getCurrentTime(), n = performance.now(), r = ref.current
    if (t !== r.t || !r.em) { ref.current = { t, em: n }; return t }
    return t + Math.min(.6, (n - r.em) / 1000 * x.getPlaybackRate())
  }, [])
  const estado = useCallback(() => p.current?.getPlayerState?.() ?? -1, [])
  return { caixa, pronto, tocar, parar, agora, velocidade, estado }
}
