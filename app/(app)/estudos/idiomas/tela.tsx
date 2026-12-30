'use client'
// Estudos · Idiomas (E8): o vocabulário dos cursos de idioma, com a voz do aparelho (Libras: o trecho do vídeo)
// e "Treinar": uma rodada aleatória, as que você mais errou primeiro (os erros ficam só neste aparelho).
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Check, Play, RotateCcw, Volume2, X } from 'lucide-react'
import { IDIOMAS } from '@/lib/estudos'
import { rodada } from '@/lib/estudos-tempo'
import type { Palavra } from '../dados'
import { tamanhoNome, TopoEstudos, Volta } from '../comum'

type P = Palavra & { curso_id: string }
type Props = { cursos: { id: string; titulo: string; idioma: string }[]; palavras: P[]; pedido: string | null }
const VOZ: Record<string, string> = { en: 'en-US', es: 'es-ES', fr: 'fr-FR' }
const CHAVE_ERROS = 'es-idiomas-erros'

const falar = (texto: string, idioma: string) => {
  const lang = VOZ[idioma]
  if (!lang || typeof speechSynthesis === 'undefined') return
  const u = new SpeechSynthesisUtterance(texto); u.lang = lang
  speechSynthesis.cancel(); speechSynthesis.speak(u)
}
/** Libras: abre a aula no trecho, 4 s antes do sinal. */
const trecho = (p: P) => p.aula_id ? `/estudos/aula/${p.aula_id}${p.segundo != null ? `?t=${Math.max(0, p.segundo - 4)}` : ''}` : null

export function TelaIdiomas({ cursos, palavras, pedido }: Props) {
  const idiomas = [...new Set(cursos.map(c => c.idioma))].filter(i => palavras.some(p => cursos.find(c => c.id === p.curso_id)?.idioma === i))
  const [idioma, setIdioma] = useState(pedido && idiomas.includes(pedido) ? pedido : idiomas[0] ?? '')
  const [busca, setBusca] = useState('')
  const [treino, setTreino] = useState<P[] | null>(null)
  const [rodadas, setRodadas] = useState(0)
  const idiomaDe = (p: P) => cursos.find(c => c.id === p.curso_id)?.idioma ?? ''
  const doIdioma = palavras.filter(p => idiomaDe(p) === idioma)
  const vistas = doIdioma.filter(p => !busca.trim() || `${p.palavra} ${p.significado ?? ''}`.toLowerCase().includes(busca.trim().toLowerCase()))

  const treinar = () => {
    let erros: Record<string, number> = {}
    try { erros = JSON.parse(localStorage.getItem(CHAVE_ERROS) ?? '{}') } catch { /* nada guardado */ }
    setRodadas(n => n + 1)
    setTreino(rodada(doIdioma, 10, erros, Date.now() % 2147483647))
  }

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="inicio" />
      {treino ? <Treino key={rodadas} lista={treino} idioma={idioma} fim={() => setTreino(null)} outra={treinar} /> : <section className="es-1a">
        <div style={{ marginLeft: -8 }}><Volta ir="/estudos">Início</Volta></div>
        <div className="es-cab"><h1 className="titulo es-h2">Palavras</h1>
          {idiomas.length > 1 && <div className="es-seg" role="group" aria-label="Idioma">{idiomas.map(i => <button key={i} aria-pressed={idioma === i} onClick={() => setIdioma(i)}>{IDIOMAS[i as keyof typeof IDIOMAS] ?? i}</button>)}</div>}
          {doIdioma.length > 0 && <button className="btn-t" onClick={treinar}><Play size={17} fill="currentColor" />Treinar {Math.min(10, doIdioma.length)}</button>}</div>
        {idiomas.length === 0 ? <div className="es-vazio"><b>Nenhuma palavra ainda</b>Crie um curso do tipo Idioma (Inglês, Espanhol, Francês ou Libras) e guarde palavras na aula: no “…”, Guardar palavra.</div> : <>
          <div className="es-filtros" style={{ maxWidth: 900 }}><input type="search" placeholder="Buscar palavra" aria-label="Buscar palavra" value={busca} onChange={e => setBusca(e.target.value)} /></div>
          {vistas.map(p => (
            <div key={p.id} className="es-palavra">
              <div><b>{p.palavra}</b>{VOZ[idioma] && <button className="es-icone" onClick={() => falar(p.palavra, idioma)} aria-label={`Ouvir ${p.palavra}`}><Volume2 size={17} /></button>}{p.frase && <small>{p.frase}</small>}</div>
              <span className="muted">{p.significado ?? ''}</span>
              {trecho(p) && <Link className="es-chip" href={trecho(p)!}>{idioma === 'libras' ? 'Ver o sinal' : 'Ver o trecho'}</Link>}
            </div>))}
        </>}
      </section>}
    </main>
  )
}

function Treino({ lista, idioma, fim, outra }: { lista: P[]; idioma: string; fim: () => void; outra: () => void }) {
  const [i, setI] = useState(0)
  const [virada, setVirada] = useState(false)
  const [placar, setPlacar] = useState({ sabia: 0, nao: 0 })
  const p = lista[i]
  const libras = idioma === 'libras'
  // Libras: mostra o significado e você lembra o sinal; os outros: mostra a palavra (e fala) e você lembra o significado.
  useEffect(() => { if (p && !libras) falar(p.palavra, idioma) }, [p, libras, idioma])
  const marcar = (sabia: boolean) => {
    try {
      const erros = JSON.parse(localStorage.getItem(CHAVE_ERROS) ?? '{}') as Record<string, number>
      erros[p.id] = Math.max(0, (erros[p.id] ?? 0) + (sabia ? -1 : 1))
      localStorage.setItem(CHAVE_ERROS, JSON.stringify(erros))
    } catch { /* sem espaço: segue */ }
    setPlacar(x => sabia ? { ...x, sabia: x.sabia + 1 } : { ...x, nao: x.nao + 1 })
    setVirada(false); setI(i + 1)
  }
  const pergunta = useMemo(() => p ? (libras ? p.significado || p.palavra : p.palavra) : '', [p, libras])
  if (!p) return (
    <div className="es-carta">
      <h1 className="titulo">{placar.sabia} de {lista.length}</h1>
      <p className="resp">{placar.nao ? `${placar.nao === 1 ? 'Uma volta' : `${placar.nao} voltam`} primeiro na próxima rodada.` : 'Sabia todas.'}</p>
      <div className="es-lin"><button className="btn-t" onClick={outra}><RotateCcw size={17} />Outra rodada</button><button className="btn-t cont" onClick={fim}>Voltar</button></div>
    </div>
  )
  return (
    <div className="es-carta">
      <span className="muted">{i + 1} de {lista.length}</span>
      <h1 className={`titulo${tamanhoNome(pergunta)}`}>{pergunta}</h1>
      {!libras && VOZ[idioma] && <button className="es-ic" onClick={() => falar(p.palavra, idioma)} aria-label="Ouvir de novo"><Volume2 size={22} /></button>}
      {!virada ? <button className="btn-t" onClick={() => setVirada(true)}>{libras ? 'Lembrei: ver o sinal' : 'Ver o significado'}</button> : <>
        <div className="resp">{libras ? <b>{p.palavra}</b> : <><b>{p.significado || 'sem significado guardado'}</b>{p.frase && <small>{p.frase}</small>}</>}
          {trecho(p) && <Link className="es-chip" href={trecho(p)!} target="_blank">{libras ? 'Ver o sinal no vídeo' : 'Ver o trecho'}</Link>}</div>
        <div className="es-lin"><button className="btn-t" onClick={() => marcar(true)}><Check size={17} />Sabia</button><button className="btn-t cont" onClick={() => marcar(false)}><X size={17} />Não sabia</button></div>
      </>}
      <button className="btn-t cont peq" onClick={fim}>Parar</button>
    </div>
  )
}
