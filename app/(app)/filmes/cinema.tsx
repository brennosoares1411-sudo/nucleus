'use client'
// Cinema: a sala (3D no PC, 2D leve no iPhone) com o título escolhido na tela, e a bilheteria com a lista da aba.
// Tocar numa linha da bilheteria fecha a cortina e troca o filme; "Abrir" abre o título.
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { Ticket } from 'lucide-react'
import { dm } from '../mundo-comum'
import { completarFundos } from './acoes'
import type { NaTela } from './cinema3d'
import type { Titulo } from './tela'

const Cinema3D = dynamic(() => import('./cinema3d'), { ssr: false, loading: () => <div className="cn-3d carregando">Abrindo a sala…</div> })
const ESTADO: Record<Titulo['estado'], string> = { quero: 'Quero ver', vendo: 'Vendo', vi: 'Vi', aband: 'Abandonei' }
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

export function Cinema({ lista, todos, letreiro, hoje, abrir }: { lista: Titulo[]; todos: Titulo[]; letreiro: string; hoje: string; abrir: (id: string) => void }) {
  const [sel, setSel] = useState<string | null>(null)
  const [tresD, setTresD] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setTresD(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  // Títulos antigos (e os do Letterboxd) ainda sem imagem de fundo: pede ao TMDB, 20 por vez, uma vez por visita.
  const pediu = useRef(false)
  useEffect(() => {
    if (pediu.current || !todos.some(t => t.tmdb_id && t.fundo == null)) return
    pediu.current = true; void completarFundos()
  }, [todos])
  const t = lista.find(x => x.id === sel) ?? lista[0] ?? null
  const naTela: NaTela | null = t ? { id: t.id, titulo: t.titulo, fundo: t.fundo || null, poster: t.poster } : null
  const quando = (x: Titulo) => x.estado === 'vendo' && x.tipo === 'serie' ? (x.proximo_ep && x.proximo_ep >= hoje ? `ep. ${dm(x.proximo_ep)}` : `T${x.temporada ?? 1}·${x.episodio ?? 0}`) : x.ano ? String(x.ano) : '—'

  if (!lista.length) return null
  return (
    <div className="cn">
      <div className="cn-palco">
        {tresD ? <Cinema3D naTela={naTela} letreiro={letreiro} /> : <Cinema2D naTela={naTela} letreiro={letreiro} />}
        {t && <div className="cn-info" key={t.id}>
          <small>{t.tipo === 'serie' ? 'Série' : 'Filme'}{t.ano ? ` · ${t.ano}` : ''} · {ESTADO[t.estado]}{t.streaming ? ` · ${t.streaming}` : ''}</small>
          <b>{t.titulo}</b>
          {t.estado === 'vendo' && t.proximo_ep_info && <span>Próximo: {t.proximo_ep_info}{t.proximo_ep ? ` · ${dm(t.proximo_ep)}` : ''}</span>}
          <button className="botao" onClick={() => abrir(t.id)}><Ticket size={16} /> Abrir</button>
        </div>}
      </div>
      <div className="cn-bilheteria">
        <div className="cn-bil-topo"><Ticket size={16} /> Bilheteria<small>{lista.length}</small></div>
        <ol>{lista.slice(0, 60).map(x => (
          <li key={x.id}><button aria-pressed={x.id === t?.id} onClick={() => setSel(x.id)}>
            <span className="h">{quando(x)}</span><span className="n">{x.titulo}</span><span className="tp">{x.tipo === 'serie' ? 'SÉR' : 'FIL'}</span>
          </button></li>))}</ol>
      </div>
    </div>
  )
}
