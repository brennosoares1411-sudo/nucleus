'use client'
// Cinema: a sala (3D no PC, 2D leve no iPhone) com o título escolhido na tela. Trocar o título fecha a cortina.
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { dm } from '../mundo-comum'
import { completarFundos } from './acoes'
import type { NaTela } from './cinema3d'
import type { Titulo } from './tela'

const Cinema3D = dynamic(() => import('./cinema3d'), { ssr: false, loading: () => <div className="cn-3d carregando">Abrindo a sala…</div> })
const img = (p: string | null, tam: string) => p ? `https://image.tmdb.org/t/p/${tam}${p}` : null

/** Tela 2D: a mesma sala em CSS (cortinas, letreiro com lâmpadas, silhueta das poltronas). */
function Cinema2D({ naTela, letreiro }: { naTela: NaTela | null; letreiro: string }) {
  const [mostrando, setMostrando] = useState(naTela)
  const [fechada, setFechada] = useState(true)
  const chave = naTela ? `${naTela.id}:${naTela.fundo ?? ''}` : ''
  useEffect(() => {
    setFechada(true)
    const a = setTimeout(() => setMostrando(naTela), 520), b = setTimeout(() => setFechada(false), 700)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps
  const fundo = img(mostrando?.fundo ?? null, 'w780'), poster = img(mostrando?.poster ?? null, 'w342')
  return (
    <div className="cn-2d">
      <div className="cn-letreiro"><span>{letreiro}</span></div>
      <div className="cn-boca">
        <div className="cn-tela">
          {fundo ? <img src={fundo} alt="" /> : poster ? <><img className="borrado" src={poster} alt="" /><img className="poster" src={poster} alt="" /></> : <b>{mostrando?.titulo}</b>}
        </div>
        <i className={`cn-cortina e${fechada ? ' fechada' : ''}`} /><i className={`cn-cortina d${fechada ? ' fechada' : ''}`} />
        <i className="cn-bambinela" />
      </div>
      <div className="cn-poltronas" />
    </div>
  )
}

/** A tela da sala (3D no PC, 2D no iPhone), que vira o fundo da página. */
export function TelaDoCinema({ naTela, letreiro, tresD }: { naTela: NaTela | null; letreiro: string; tresD: boolean }) {
  return tresD ? <Cinema3D naTela={naTela} letreiro={letreiro} /> : <Cinema2D naTela={naTela} letreiro={letreiro} />
}

/** Títulos antigos (e os do Letterboxd) ainda sem imagem de fundo: pede ao TMDB, 20 por vez, uma vez por visita. */
export function useCompletarFundos(todos: Titulo[]) {
  const pediu = useRef(false)
  useEffect(() => {
    if (pediu.current || !todos.some(t => t.tmdb_id && t.fundo == null)) return
    pediu.current = true; void completarFundos()
  }, [todos])
}

export const quandoPassa = (x: Titulo, hoje: string) => x.estado === 'vendo' && x.tipo === 'serie' ? (x.proximo_ep && x.proximo_ep >= hoje ? `ep. ${dm(x.proximo_ep)}` : `T${x.temporada ?? 1}·${x.episodio ?? 0}`) : x.ano ? String(x.ano) : '—'
