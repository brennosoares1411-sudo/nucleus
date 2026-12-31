'use client'
// Estudos · Idiomas (E8): o vocabulário dos cursos de idioma, com a voz do aparelho (Libras: o trecho do vídeo)
// e o cartão que vira: uma rodada aleatória, as que você mais errou primeiro (os erros ficam só neste aparelho).
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, Play, RotateCcw, Search, Volume2 } from 'lucide-react'
import { IDIOMAS } from '@/lib/estudos'
import { rodada } from '@/lib/estudos-tempo'
import type { Palavra } from '../dados'
import { Cabeca, TopoEstudos } from '../comum'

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

const lerErros = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(CHAVE_ERROS) ?? '{}') } catch { return {} } }

export function TelaIdiomas({ cursos, palavras, pedido }: Props) {
  const idiomas = [...new Set(cursos.map(c => c.idioma))].filter(i => palavras.some(p => cursos.find(c => c.id === p.curso_id)?.idioma === i))
  const [idioma, setIdioma] = useState(pedido && idiomas.includes(pedido) ? pedido : idiomas[0] ?? '')
  const [busca, setBusca] = useState('')
  const [treino, setTreino] = useState<{ n: number; lista: P[] } | null>(null)
  const doIdioma = palavras.filter(p => cursos.find(c => c.id === p.curso_id)?.idioma === idioma)
  const vistas = doIdioma.filter(p => !busca.trim() || `${p.palavra} ${p.significado ?? ''}`.toLowerCase().includes(busca.trim().toLowerCase()))
  const nome = IDIOMAS[idioma as keyof typeof IDIOMAS] ?? idioma

  // A rodada é sorteada no aparelho (os erros ficam só aqui); trocar de idioma começa outra.
  const sortear = () => setTreino(t => ({ n: (t?.n ?? 0) + 1, lista: rodada(doIdioma, 10, lerErros(), Date.now() % 2147483647) }))
  useEffect(sortear, [idioma]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="treinar" />
      <Cabeca titulo={nome ? `Palavras de ${nome}` : 'Palavras'} volta={['/estudos/treinar', 'Treinar']}>
        {idiomas.length > 1 && <div className="es-seg" role="group" aria-label="Idioma">{idiomas.map(i => <button key={i} aria-pressed={idioma === i} onClick={() => setIdioma(i)}>{IDIOMAS[i as keyof typeof IDIOMAS] ?? i}</button>)}</div>}</Cabeca>
      {idiomas.length === 0 ? <div className="es-vazio es-solto"><b>Nenhuma palavra ainda</b>Crie um curso do tipo Idioma (Inglês, Espanhol, Francês ou Libras) e guarde palavras na aula, no botão Guardar palavra.</div>
        : <section className="es-pal">
          <div>{treino && <Treino key={treino.n} lista={treino.lista} idioma={idioma} outra={sortear} calado={treino.n === 1} />}</div>
          <aside><h2 className="es-gc">Guardadas ({doIdioma.length})</h2>
            {doIdioma.length > 6 && <label className="es-lup"><Search size={19} aria-hidden /><input type="search" placeholder="Buscar palavra" aria-label="Buscar palavra" value={busca} onChange={e => setBusca(e.target.value)} /></label>}
            <div className="es-gds">{vistas.map(p => (
              <div key={p.id} className="es-palavra">
                <div><b>{p.palavra}</b>{p.significado && <small>{p.significado}</small>}{p.frase && <small className="f">{p.frase}</small>}</div>
                {VOZ[idioma] && <button className="es-icone" onClick={() => falar(p.palavra, idioma)} aria-label={`Ouvir ${p.palavra}`}><Volume2 size={18} /></button>}
                {trecho(p) && <Link className="es-icone" href={trecho(p)!} aria-label={idioma === 'libras' ? `Ver o sinal de ${p.palavra}` : `Ver o trecho de ${p.palavra}`} title={idioma === 'libras' ? 'Ver o sinal' : 'Ver o trecho'}><Play size={17} /></Link>}
              </div>))}{!vistas.length && <p className="es-m">Nada encontrado.</p>}</div></aside>
        </section>}
    </main>
  )
}

/** O cartão que vira. Libras: mostra o significado e você lembra o sinal; os outros: mostra a palavra (e fala) e você lembra o significado. */
function Treino({ lista, idioma, outra, calado }: { lista: P[]; idioma: string; outra: () => void; calado: boolean }) {
  const [i, setI] = useState(0)
  const [virada, setVirada] = useState(false)
  const [placar, setPlacar] = useState({ sabia: 0, nao: 0 })
  const p = lista[i]
  const libras = idioma === 'libras'
  useEffect(() => { if (p && !libras && !(calado && i === 0)) falar(p.palavra, idioma) }, [p, libras, idioma, calado, i])
  const marcar = (sabia: boolean) => {
    try {
      const erros = lerErros()
      erros[p.id] = Math.max(0, (erros[p.id] ?? 0) + (sabia ? -1 : 1))
      localStorage.setItem(CHAVE_ERROS, JSON.stringify(erros))
    } catch { /* sem espaço: segue */ }
    setPlacar(x => sabia ? { ...x, sabia: x.sabia + 1 } : { ...x, nao: x.nao + 1 })
    setVirada(false); setI(i + 1)
  }
  if (!p) return <>
    <div className="es-carta"><span className="f"><big>{placar.sabia} de {lista.length}</big><span>{placar.nao ? `${placar.nao === 1 ? 'Uma volta' : `${placar.nao} voltam`} primeiro na próxima rodada.` : 'Você sabia todas.'}</span></span></div>
    <div className="es-bpal"><button className="btn-t" onClick={outra}><RotateCcw size={17} />Outra rodada</button></div>
  </>
  return <>
    {/* key: a carta nova já nasce de frente, sem mostrar o verso enquanto desvira */}
    <button key={p.id} className={`es-carta${virada ? ' v' : ''}`} aria-pressed={virada} onClick={() => setVirada(!virada)}><span>
      <span className="f" aria-hidden={virada}><big>{libras ? p.significado || p.palavra : p.palavra}</big><span>{libras ? 'Lembre o sinal e toque para conferir' : 'Toque para ver o significado'}</span></span>
      <span className="f t" aria-hidden={!virada}><big>{libras ? p.palavra : p.significado || 'Sem significado guardado'}</big>{p.frase && <span>{p.frase}</span>}</span></span></button>
    <div className="es-bpal"><span className="es-m">{i + 1} de {lista.length}</span>
      {VOZ[idioma] && <button className="btn-t cont" onClick={() => falar(p.palavra, idioma)}><Volume2 size={18} />Ouvir</button>}
      {virada && trecho(p) && <Link className="btn-t cont" href={trecho(p)!} target="_blank"><Play size={17} />{libras ? 'Ver o sinal' : 'Ver o trecho'}</Link>}
      <button className="btn-t cont" onClick={() => marcar(false)}><RotateCcw size={17} />Rever depois</button><button className="btn-t" onClick={() => marcar(true)}><Check size={18} />Já sei</button></div>
  </>
}
