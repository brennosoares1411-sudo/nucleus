'use client'
// Estudos · Idiomas (E8): o vocabulário dos cursos de idioma, com a voz do aparelho (Libras: o trecho do vídeo)
// e "Treinar": uma rodada aleatória, as que você mais errou primeiro (os erros ficam só neste aparelho).
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Check, Dumbbell, Play, Volume2, X } from 'lucide-react'
import { IDIOMAS } from '@/lib/estudos'
import { rodada } from '@/lib/estudos-tempo'
import type { Palavra } from '../dados'
import { TopoEstudos } from '../comum'

type P = Palavra & { curso_id: string }
type Props = { cursos: { id: string; titulo: string; idioma: string }[]; palavras: P[]; sequencia: number }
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

export function TelaIdiomas({ cursos, palavras, sequencia }: Props) {
  const idiomas = [...new Set(cursos.map(c => c.idioma))].filter(i => palavras.some(p => cursos.find(c => c.id === p.curso_id)?.idioma === i))
  const [idioma, setIdioma] = useState(idiomas[0] ?? '')
  const [busca, setBusca] = useState('')
  const [treino, setTreino] = useState<P[] | null>(null)
  const idiomaDe = (p: P) => cursos.find(c => c.id === p.curso_id)?.idioma ?? ''
  const doIdioma = palavras.filter(p => idiomaDe(p) === idioma)
  const vistas = doIdioma.filter(p => !busca.trim() || `${p.palavra} ${p.significado ?? ''}`.toLowerCase().includes(busca.trim().toLowerCase()))

  const treinar = () => {
    let erros: Record<string, number> = {}
    try { erros = JSON.parse(localStorage.getItem(CHAVE_ERROS) ?? '{}') } catch { /* nada guardado */ }
    setTreino(rodada(doIdioma, 10, erros, Date.now() % 2147483647))
  }

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="idiomas" sequencia={sequencia} />
      <div className="es-heroi"><div className="w" style={{ paddingTop: 44 }}>
        <h1>Idiomas</h1>
        {idiomas.length > 0 && <div className="es-abas" role="group" aria-label="Idioma">
          {idiomas.map(i => <button key={i} aria-pressed={idioma === i} onClick={() => { setIdioma(i); setTreino(null) }}>{IDIOMAS[i as keyof typeof IDIOMAS] ?? i}</button>)}
        </div>}
      </div></div>
      <div className="w es-idiomas">
        {idiomas.length === 0 ? <div className="es-vazio"><b>Nenhuma palavra ainda</b>Crie um curso do tipo Idioma (Inglês, Espanhol, Francês ou Libras) e guarde palavras na aula com o botão Palavra.</div>
          : treino ? <Treino lista={treino} idioma={idioma} fim={() => setTreino(null)} />
          : <>
            <div className="es-filtros" style={{ marginTop: 24 }}>
              <input type="search" placeholder="Buscar palavra" value={busca} onChange={e => setBusca(e.target.value)} />
              <button className="btn-t" onClick={treinar} disabled={!doIdioma.length}><Dumbbell size={16} />Treinar ({Math.min(10, doIdioma.length)})</button>
            </div>
            <p className="muted">{doIdioma.length} {doIdioma.length === 1 ? 'palavra' : 'palavras'}{idioma === 'libras' ? ' · toque em Ver o sinal para abrir o trecho do vídeo' : VOZ[idioma] ? ' · toque no alto-falante para ouvir' : ''}</p>
            <div className="es-vocab">{vistas.map(p => (
              <div key={p.id} className="es-palavra">
                <div><b>{p.palavra}</b>
                  {VOZ[idioma] && <button className="es-icone" onClick={() => falar(p.palavra, idioma)} aria-label={`Ouvir ${p.palavra}`}><Volume2 size={15} /></button>}
                  {p.frase && <small>“{p.frase}”</small>}</div>
                <span className="muted">{p.significado ?? ''}</span>
                {trecho(p) && <span className="acoes"><Link className="es-chip" href={trecho(p)!}><Play size={11} fill="currentColor" />{idioma === 'libras' ? 'Ver o sinal' : 'Trecho'}</Link></span>}
              </div>))}</div>
          </>}
      </div>
    </main>
  )
}

function Treino({ lista, idioma, fim }: { lista: P[]; idioma: string; fim: () => void }) {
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
    <div className="es-treino">
      <b className="grande">{placar.sabia} de {lista.length}</b>
      <p>{placar.nao ? `Ficaram ${placar.nao} para a próxima rodada (elas voltam primeiro).` : 'Sabia todas!'}</p>
      <button className="btn-t" onClick={fim}>Voltar ao vocabulário</button>
    </div>
  )
  return (
    <div className="es-treino">
      <small>{i + 1} de {lista.length}</small>
      <b className="grande">{pergunta}</b>
      {!libras && VOZ[idioma] && <button className="es-icone" onClick={() => falar(p.palavra, idioma)} aria-label="Ouvir de novo"><Volume2 size={18} /></button>}
      {!virada ? <button className="btn-t" onClick={() => setVirada(true)}>{libras ? 'Lembrei: ver o sinal' : 'Ver o significado'}</button> : <>
        <div className="resp">{libras ? <><b>{p.palavra}</b>{trecho(p) && <Link className="es-chip" href={trecho(p)!} target="_blank"><Play size={11} fill="currentColor" />Ver o sinal no vídeo</Link>}</>
          : <><b>{p.significado || 'sem significado guardado'}</b>{p.frase && <small>“{p.frase}”</small>}</>}</div>
        <div className="bts">
          <button className="btn-t" onClick={() => marcar(true)}><Check size={16} />Sabia</button>
          <button className="btn-t cont" onClick={() => marcar(false)}><X size={16} />Não sabia</button>
        </div>
      </>}
      <button className="btn-t cont peq" onClick={fim}>Parar</button>
    </div>
  )
}
