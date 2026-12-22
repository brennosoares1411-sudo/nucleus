'use client'
// Estúdio · rimas da palavra em que você está: a sua lista, o dicionário (um arquivo por rima toante, baixado só quando precisa)
// e, a pedido, rimas com sentido pelo Gemini (rascunho).
import { useEffect, useState } from 'react'
import { Sparkles, Star } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { Painel } from '../../../base-musica'
import { arquivoDaToante, terminacao } from '@/lib/rimas'
import type { RimaIA } from '@/lib/estudio-ia'
import type { MinhaRima } from '../../dados'
import { guardarRima, rimasComSentido, tirarRima } from '../../acoes-rimas'

/** A palavra do cursor; em espaço ou pontuação, a última antes dele. */
export function palavraNoCursor(texto: string, pos: number): string {
  const antes = texto.slice(0, pos), depois = texto.slice(pos)
  const ini = /[A-Za-zÀ-ÖØ-öø-ÿ]*$/.exec(antes)![0], fim = /^[A-Za-zÀ-ÖØ-öø-ÿ]*/.exec(depois)![0]
  return ini + fim || (/([A-Za-zÀ-ÖØ-öø-ÿ]+)[^A-Za-zÀ-ÖØ-öø-ÿ]*$/.exec(antes)?.[1] ?? '')
}

type Dic = Record<string, string[]>
const cache = new Map<string, Promise<Dic>>()
const dicionario = (toante: string) => {
  const nome = arquivoDaToante(toante)
  if (!cache.has(nome)) cache.set(nome, fetch(`/estudio/rimas/${nome}.json`).then(r => r.ok ? r.json() as Promise<Dic> : {}).catch(() => { cache.delete(nome); return {} }))
  return cache.get(nome)!
}

function useRimas(palavra: string, minhas: MinhaRima[]) {
  const p = palavra.toLowerCase(), r = p ? terminacao(p) : null
  const [dic, setDic] = useState<{ chave: string; perfeitas: string[]; toantes: string[] } | null>(null)
  useEffect(() => {
    if (!r) return
    let vivo = true
    const t = setTimeout(() => void dicionario(r.toante).then(d => {
      if (!vivo) return
      const perfeitas = (d[r.perfeita] ?? []).filter(x => x !== p).slice(0, 60)
      const outras = Object.entries(d).filter(([k]) => k !== r.perfeita).map(([, v]) => v), toantes: string[] = []
      for (let i = 0; i < 6 && toantes.length < 48; i++) for (const v of outras) if (v[i] && toantes.length < 48) toantes.push(v[i])
      setDic({ chave: r.perfeita + p, perfeitas, toantes })
    }), 250)
    return () => { vivo = false; clearTimeout(t) }
  }, [r?.perfeita, r?.toante, p]) // eslint-disable-line react-hooks/exhaustive-deps
  const suas = r ? minhas.filter(m => m.palavra !== p && (m.perfeita === r.perfeita || m.toante === r.toante)).sort((a, b) => Number(b.perfeita === r.perfeita) - Number(a.perfeita === r.perfeita)).map(m => m.palavra) : []
  const pronto = Boolean(r && dic?.chave === r.perfeita + p)
  return { suas, perfeitas: pronto ? dic!.perfeitas : [], toantes: pronto ? dic!.toantes : [], pronto }
}

/** A faixa de rimas embaixo da parte que você está escrevendo. */
export function FaixaRimas({ musica, palavra, minhas, usar }: { musica: string; palavra: string; minhas: MinhaRima[]; usar: (p: string) => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const r = useRimas(palavra, minhas)
  const [ia, setIa] = useState<{ palavra: string; rimas: RimaIA[] } | null>(null)
  const [todas, setTodas] = useState(false)
  const daIA = ia?.palavra === palavra ? ia.rimas : []
  const lista = [...new Set([...daIA.map(x => x.palavra), ...r.suas, ...r.perfeitas, ...(r.perfeitas.length < 4 ? r.toantes : [])])].slice(0, 12)
  if (!palavra) return <div className="el-rimas"><span className="nm-sv nm-pq">Toque numa palavra da letra para ver as rimas</span></div>
  const estrela = (x: string) => { const ja = minhas.find(m => m.palavra === x); rodar(() => ja ? tirarRima(ja.id) : guardarRima(x), ja ? 'Saiu da sua lista.' : 'Guardada na sua lista.') }
  const pedir = () => rodar(async () => { const res = await rimasComSentido(musica, palavra); if (res.rimas) { setIa({ palavra, rimas: res.rimas }); if (!res.rimas.length) avisar('A IA não sugeriu nada útil. Tente de novo.') } return res })
  const chip = (x: string) => <span key={x} className="el-rima"><button onClick={() => { usar(x); setTodas(false) }}>{x}</button><button onClick={() => estrela(x)} disabled={ocupado} aria-label={minhas.some(m => m.palavra === x) ? `Tirar ${x} da sua lista` : `Guardar ${x} na sua lista`}><Star size={16} fill={minhas.some(m => m.palavra === x) ? 'currentColor' : 'none'} /></button></span>
  return (
    <div className="el-rimas" aria-live="polite">
      <span className="nm-sv nm-pq">{!r.pronto ? 'Procurando rimas para' : lista.length ? 'Rima com' : 'Sem rima no dicionário para'} “{palavra}”</span>
      {/* não tira o foco (nem o teclado do iPhone) de onde você escreve */}
      <div onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()}>
        {lista.map(x => <button key={x} className="nm-bt" onClick={() => usar(x)}>{x}</button>)}
        {r.pronto && <button className="nm-bt" onClick={() => setTodas(true)}>Mais</button>}
        <button className="nm-bt" onClick={pedir} disabled={ocupado}><Sparkles size={15} />{ocupado ? 'Pedindo' : 'Pedir à IA'}</button>
      </div>
      {todas && <Painel titulo={`Rima com ${palavra}`} fechar={() => setTodas(false)}>
        <p className="nm-sv nm-pq">Toque para usar. A estrela guarda na sua lista, que aparece primeiro.</p>
        {daIA.length > 0 && <><h3>Sugestões da IA</h3>{daIA.map(x => <div key={x.palavra} className="nm-cartao">{chip(x.palavra)}<span className="nm-pq">{x.porque}</span></div>)}</>}
        {r.suas.length > 0 && <><h3>Da sua lista</h3><div className="nm-ops">{r.suas.map(chip)}</div></>}
        {r.perfeitas.length > 0 && <><h3>Rimam por inteiro</h3><div className="nm-ops">{r.perfeitas.map(chip)}</div></>}
        {r.toantes.length > 0 && <><h3>Só as vogais rimam</h3><div className="nm-ops">{r.toantes.map(chip)}</div></>}
      </Painel>}
    </div>
  )
}
