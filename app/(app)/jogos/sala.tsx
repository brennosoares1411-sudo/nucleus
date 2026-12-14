'use client'
// A sala dos jogos: TV de tubo (3D no PC, 2D leve no iPhone) com um jogo por canal, o controle e o guia de canais.
// Setas (do controle ou do teclado) trocam o canal, A ou Enter abre o jogo, B sorteia um canal.
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { Gamepad2, Tv } from 'lucide-react'
import { canal, ESTADOS_JOGO, imgIgdb } from '@/lib/jogos'
import type { Botao, NoCanal } from './tv3d'
import type { Jogo } from './tela'

const TV3D = dynamic(() => import('./tv3d'), { ssr: false, loading: () => <div className="jg-3d carregando">Ligando a TV…</div> })
const NOME = Object.fromEntries(ESTADOS_JOGO.map(([id, nome]) => [id, nome]))
const horas = (h: number | null) => h ? `${String(Math.round(h * 10) / 10).replace('.', ',')} h` : null
const num = (n: number) => String(n).padStart(2, '0')

/** TV em CSS: gabinete de madeira, tela arredondada com linhas, chiado num canvas pequeno e o controle de botões de verdade. */
function TV2D({ noCanal, aoBotao }: { noCanal: NoCanal | null; aoBotao: (b: Botao) => void }) {
  const [chiando, setChiando] = useState(false)
  const [giro, setGiro] = useState(0)
  const ruido = useRef<HTMLCanvasElement>(null)
  const chave = noCanal ? `${noCanal.id}:${noCanal.num}` : ''
  const primeira = useRef(true)
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return }
    setChiando(true); setGiro(g => g + 30)
    const cv = ruido.current, c = cv?.getContext('2d')
    let laco = 0
    const pinta = () => {
      if (!cv || !c) return
      const img = c.createImageData(cv.width, cv.height)
      for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255 }
      c.putImageData(img, 0, 0); laco = requestAnimationFrame(pinta)
    }
    pinta()
    const t = setTimeout(() => { cancelAnimationFrame(laco); setChiando(false) }, 450)
    return () => { clearTimeout(t); cancelAnimationFrame(laco) }
  }, [chave])
  const fundo = imgIgdb(noCanal?.fundo, 'screenshot_big'), capa = imgIgdb(noCanal?.capa, 'cover_big')
  return (
    <div className="jg-2d">
      <div className="jg-tv">
        <div className="jg-antena" aria-hidden><i /><i /></div>
        <div className="jg-gab">
          <div className="jg-tela">
            {fundo ? <img src={fundo} alt="" /> : capa ? <><img className="borrado" src={capa} alt="" /><img className="capa" src={capa} alt="" /></> : <div className="jg-barras" />}
            {noCanal && <span className="jg-ch">CH {num(noCanal.num)}</span>}
            {noCanal && <span className="jg-leg"><b>{noCanal.titulo}</b><small>{noCanal.sub}</small></span>}
            <canvas ref={ruido} width={120} height={90} className={chiando ? 'on' : ''} aria-hidden />
          </div>
          <div className="jg-lado" aria-hidden><i className="jg-knob" style={{ rotate: `${giro}deg` }} /><i className="jg-knob p" /><span className="jg-grade" /><em className={chiando ? 'on' : ''} /></div>
        </div>
      </div>
      <Controle aoBotao={aoBotao} />
    </div>
  )
}

function Controle({ aoBotao }: { aoBotao: (b: Botao) => void }) {
  return (
    <div className="jg-ctrl" role="group" aria-label="Controle">
      <div className="jg-cruz">
        <button aria-label="Canal anterior" className="c" onClick={() => aoBotao('esq')} />
        <button aria-label="Canal anterior" className="e" onClick={() => aoBotao('esq')} />
        <i />
        <button aria-label="Próximo canal" className="d" onClick={() => aoBotao('dir')} />
        <button aria-label="Próximo canal" className="b" onClick={() => aoBotao('dir')} />
      </div>
      <div className="jg-meio" aria-hidden><i /><i /><small>SELECT START</small></div>
      <div className="jg-ab">
        <span><button aria-label="Canal aleatório" onClick={() => aoBotao('b')} /><small>B</small></span>
        <span><button aria-label="Abrir o jogo" onClick={() => aoBotao('a')} /><small>A</small></span>
      </div>
    </div>
  )
}

export function Sala({ lista, abrir }: { lista: Jogo[]; abrir: (id: string) => void }) {
  const [i, setI] = useState(0)
  const [tresD, setTresD] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setTresD(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const n = lista.length, idx = Math.min(i, Math.max(0, n - 1)), j = lista[idx]
  const noCanal: NoCanal | null = j ? { id: j.id, num: idx + 1, titulo: j.titulo, fundo: j.fundo, capa: j.capa, sub: [NOME[j.estado], j.onde, horas(j.horas)].filter(Boolean).join(' · ') } : null

  const botao = useRef<(b: Botao) => void>(() => {})
  botao.current = b => {
    if (!n) return
    if (b === 'esq' || b === 'dir') setI(canal(idx, b === 'esq' ? -1 : 1, n))
    else if (b === 'a') abrir(lista[idx].id)
    else if (n > 1) setI(canal(idx, 1 + Math.floor(Math.random() * (n - 1)), n))
  }
  // teclado: só quando ninguém está digitando e nenhuma janela está aberta
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) || (alvo.tagName === 'BUTTON' && e.key === 'Enter') || alvo.isContentEditable || document.querySelector('dialog[open]')) return
      const b: Botao | null = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? 'esq' : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 'dir' : e.key === 'Enter' || e.key === 'a' ? 'a' : e.key === 'b' ? 'b' : null
      if (!b) return
      e.preventDefault(); botao.current(b)
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])

  if (!n) return null
  const aoBotao = (b: Botao) => botao.current(b)
  return (
    <div className="jg">
      <div className="jg-palco">
        {tresD ? <TV3D noCanal={noCanal} aoBotao={aoBotao} /> : <TV2D noCanal={noCanal} aoBotao={aoBotao} />}
        {tresD && <p className="jg-dica"><Gamepad2 size={14} /> Clique no controle ou use ← → · Enter abre · B sorteia</p>}
      </div>
      <div className="jg-guia">
        <div className="jg-guia-topo"><Tv size={16} /> Guia de canais<small>{n}</small></div>
        <ol>{lista.slice(0, 99).map((x, k) => (
          <li key={x.id}><button aria-pressed={k === idx} onClick={() => k === idx ? abrir(x.id) : setI(k)}>
            <span className="h">{num(k + 1)}</span><span className="n">{x.titulo}</span><span className="tp">{x.onde ? x.onde.split(' ')[0].slice(0, 5).toUpperCase() : x.ano ?? '—'}</span>
          </button></li>))}</ol>
      </div>
    </div>
  )
}
