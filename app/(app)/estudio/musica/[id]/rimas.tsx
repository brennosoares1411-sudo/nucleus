'use client'
// Estúdio · gaveta de rimas: do dicionário (arquivo por rima toante, baixado só quando a gaveta abre),
// da sua lista e "Rimas com sentido" pelo Gemini (a pedido; nada é escrito na letra).
import { useEffect, useState } from 'react'
import { Copy, Sparkles, Star, X } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { arquivoDaToante, terminacao } from '@/lib/rimas'
import type { RimaIA } from '@/lib/estudio-ia'
import type { MinhaRima } from '../../dados'
import { guardarRima, rimasComSentido, tirarRima } from '../../acoes-rimas'

/** Cor de cada grupo de rima (A, B, C…), a mesma na margem e na gaveta. */
export const CORES_RIMA = ['#ff4fb0', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#84cc16']
export const corDaRima = (g: number) => CORES_RIMA[g % CORES_RIMA.length]

/** A palavra em que o cursor está (fora dos [acordes]). */
export function palavraNoCursor(texto: string, pos: number): string {
  const ehL = (c: string | undefined) => c != null && /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(c)
  let a = pos, b = pos
  while (ehL(texto[a - 1])) a--
  while (ehL(texto[b])) b++
  const antes = texto.slice(texto.lastIndexOf('\n', a - 1) + 1, a)
  if (antes.lastIndexOf('[') > antes.lastIndexOf(']')) return ''
  return texto.slice(a, b)
}

type Dic = Record<string, string[]>
const cache = new Map<string, Promise<Dic>>()
const dicionario = (toante: string) => {
  const nome = arquivoDaToante(toante)
  if (!cache.has(nome)) cache.set(nome, fetch(`/estudio/rimas/${nome}.json`).then(r => r.ok ? r.json() as Promise<Dic> : {}).catch(() => { cache.delete(nome); return {} }))
  return cache.get(nome)!
}

export function Rimas({ musicaId, palavra, trocar, minhas, pronta }: { musicaId: string; palavra: string; trocar: (p: string) => void; minhas: MinhaRima[]; pronta: boolean }) {
  const { rodar, ocupado, avisar } = useRodar()
  const r = palavra ? terminacao(palavra) : null
  const [dic, setDic] = useState<{ chave: string; perfeitas: string[]; toantes: string[] } | null>(null)
  const [ia, setIa] = useState<{ palavra: string; rimas: RimaIA[] } | null>(null)
  const [nova, setNova] = useState('')
  const p = palavra.toLowerCase()

  useEffect(() => {
    if (!r) return
    let vivo = true
    dicionario(r.toante).then(d => {
      if (!vivo) return
      const perfeitas = (d[r.perfeita] ?? []).filter(x => x !== p).slice(0, 60)
      // toantes: as primeiras de cada terminação vizinha, intercaladas
      const outras = Object.entries(d).filter(([k]) => k !== r.perfeita).map(([, v]) => v)
      const toantes: string[] = []
      for (let i = 0; i < 6 && toantes.length < 48; i++) for (const v of outras) if (v[i] && toantes.length < 48) toantes.push(v[i])
      setDic({ chave: r.perfeita, perfeitas, toantes })
    })
    return () => { vivo = false }
  }, [r?.perfeita, r?.toante, p]) // eslint-disable-line react-hooks/exhaustive-deps

  const guardadas = new Set(minhas.map(m => m.palavra))
  const daLista = r ? minhas.filter(m => m.palavra !== p && (m.perfeita === r.perfeita || m.toante === r.toante)).sort((a, b) => Number(b.perfeita === r.perfeita) - Number(a.perfeita === r.perfeita)) : []
  const copiar = (x: string) => { void navigator.clipboard?.writeText(x).then(() => avisar(`“${x}” copiada.`), () => {}) }
  const estrela = (x: string) => {
    const ja = minhas.find(m => m.palavra === x)
    rodar(() => ja ? tirarRima(ja.id) : guardarRima(x), ja ? 'Saiu da sua lista.' : 'Guardada na sua lista.')
  }
  const chip = (x: string, tipo?: string) => (
    <span key={x} className={`rima-chip${tipo ? ' ' + tipo : ''}`}>
      <button onClick={() => copiar(x)} title="Copiar">{x}</button>
      {pronta && <button className={guardadas.has(x) ? 'on' : ''} onClick={() => estrela(x)} aria-label={guardadas.has(x) ? `Tirar ${x} da sua lista` : `Guardar ${x} na sua lista`} disabled={ocupado}><Star size={12} /></button>}
    </span>
  )

  return (
    <div className="rimas">
      <input className="mu-in rimas-palavra" value={palavra} onChange={e => trocar(e.target.value.trim())} placeholder="Palavra para rimar" aria-label="Palavra para rimar" />
      {!palavra ? <p className="est-dica">Com a camada Rimas ligada, toque numa palavra da letra (ou na letra da margem) para ver o que rima com ela.</p>
        : !r ? <p className="est-dica">Escreva uma palavra.</p>
        : <>
          <p className="est-dica" style={{ margin: 0 }}>Terminação <b>-{r.perfeita.replace(/~/g, '̃')}</b> · vogais <b>{r.toante.replace(/~/g, '̃')}</b>. Tocar copia; a estrela guarda na sua lista.</p>
          <h3 className="et-sub">Rimam perfeito</h3>
          {dic?.chave !== r.perfeita ? <p className="est-dica">Abrindo o dicionário…</p>
            : dic.perfeitas.length ? <div className="rimas-lista">{dic.perfeitas.map(x => chip(x))}</div> : <p className="est-dica">Nenhuma no dicionário.</p>}
          {dic?.chave === r.perfeita && dic.toantes.length > 0 && <>
            <h3 className="et-sub">Toantes (só as vogais)</h3>
            <div className="rimas-lista">{dic.toantes.map(x => chip(x, 'toante'))}</div>
          </>}

          <h3 className="et-sub">Da sua lista</h3>
          {!pronta ? <p className="est-dica">Rode a migração <code>0040_estudio_rimas.sql</code> no Supabase para ter a sua lista.</p>
            : <>
              {daLista.length > 0 ? <div className="rimas-lista">{daLista.map(m => (
                <span key={m.id} className={`rima-chip${m.perfeita === r.perfeita ? '' : ' toante'}`}>
                  <button onClick={() => copiar(m.palavra)}>{m.palavra}</button>
                  <button onClick={() => rodar(() => tirarRima(m.id), 'Saiu da sua lista.')} aria-label={`Tirar ${m.palavra} da sua lista`} disabled={ocupado}><X size={12} /></button>
                </span>))}</div>
                : <p className="est-dica">Nada da sua lista rima com “{palavra}”.</p>}
              <form className="est-linha" onSubmit={e => { e.preventDefault(); rodar(() => guardarRima(nova), 'Guardada na sua lista.', () => setNova('')) }}>
                <input className="mu-in" value={nova} onChange={e => setNova(e.target.value)} placeholder="Guardar uma palavra ou expressão" maxLength={60} />
                <button className="botao secundario" disabled={ocupado || !nova.trim()}>Guardar</button>
              </form>
            </>}

          <h3 className="et-sub">Rimas com sentido</h3>
          {ia?.palavra === palavra && <ul className="rimas-ia">{ia.rimas.map(x => (
            <li key={x.palavra}>{chip(x.palavra, x.tipo ?? 'solta')}<span>{x.porque}</span></li>
          ))}{!ia.rimas.length && <li className="est-dica">O Gemini não sugeriu nada útil. Tente de novo.</li>}</ul>}
          <button className="botao secundario" disabled={ocupado} onClick={() => rodar(async () => { const res = await rimasComSentido(musicaId, palavra); if (res.rimas) setIa({ palavra, rimas: res.rimas }); return res })}>
            <Sparkles size={15} /> {ia?.palavra === palavra ? 'Pedir outras' : 'Pedir ao Gemini'}</button>
          <p className="est-dica" style={{ margin: 0 }}>Vão só a palavra, o título e a letra desta música. É rascunho: nada entra na letra sozinho.</p>
        </>}
      {palavra && <button className="btn-mes texto" onClick={() => copiar(palavra)}><Copy size={14} /> Copiar “{palavra}”</button>}
    </div>
  )
}
