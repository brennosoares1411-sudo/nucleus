'use client'
// Uma questão por tela: letras grandes, placa em destaque, régua de números, teclas A–D.
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Flag, Timer, X } from 'lucide-react'
import { MINUTOS, MODOS, ordemOpcoes, origem, SELO, TEMAS, textoOpcao, type Questao } from '@/lib/detran'
import { COM_IMAGEM } from '@/lib/detran-placas'
import { cronometro } from '@/lib/estudos-simulado'
import type { Aberta } from './guarda'

const LETRAS = 'ABCD'
/** A imagem da placa. O texto alternativo não entrega a resposta. */
export function Placa({ cod, grande }: { cod: string; grande?: boolean }) {
  return COM_IMAGEM.includes(cod)
    // eslint-disable-next-line @next/next/no-img-element
    ? <img className={grande ? 'dt-placa g' : 'dt-placa'} src={`/detran/placas/${cod}.png`} alt={`Placa ${cod}`} />
    : <span className="dt-placa sem">Placa {cod}<small>sem imagem</small></span>
}

export function Prova({ a, mudar, achar, terminar, sair }: { a: Aberta; mudar: (a: Aberta) => void; achar: (id: string) => Questao | null; terminar: (a: Aberta) => void; sair: () => void }) {
  const [agora, setAgora] = useState(() => Date.now())
  const atual = useRef(a); atual.current = a
  const extra = useRef(0) // segundos desde a última gravação, no treino
  const fim = useRef(terminar); fim.current = terminar
  const prova = a.modo === 'prova'
  const resta = MINUTOS * 60 - (agora - Date.parse(a.iniciado_em)) / 1000

  const comTempo = (b: Aberta): Aberta => {
    const gasto = b.modo === 'prova' ? Math.min(MINUTOS * 60, Math.round((Date.now() - Date.parse(b.iniciado_em)) / 1000)) : b.gasto + extra.current
    extra.current = 0
    return { ...b, gasto }
  }
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') extra.current++; setAgora(Date.now()) }, 1000)
    return () => clearInterval(t)
  }, [])
  // O tempo da prova acabou: corrige do jeito que está.
  const acabou = prova && resta <= 0
  useEffect(() => { if (acabou) fim.current(comTempo(atual.current)) }, [acabou])

  const q = achar(a.questoes[a.pos])
  const ordem = ordemOpcoes(a.semente, a.pos)
  const marcada = a.marcadas[a.pos]
  const mostrar = a.gabarito === 'hora' && marcada != null
  const feitas = Object.keys(a.marcadas).length, ultima = a.pos === a.questoes.length - 1

  const ir = (pos: number) => { if (pos >= 0 && pos < a.questoes.length) { mudar(comTempo({ ...a, pos })); scrollTo(0, 0) } }
  const marcar = (k: number) => { if (!mostrar) mudar(comTempo({ ...a, marcadas: { ...a.marcadas, [a.pos]: k } })) }
  const duvida = () => mudar({ ...a, duvidas: a.duvidas.includes(a.pos) ? a.duvidas.filter(x => x !== a.pos) : [...a.duvidas, a.pos] })
  const entregar = () => {
    const faltam = a.questoes.length - feitas
    if (faltam && !confirm(prova ? `${faltam === 1 ? 'Falta 1 questão' : `Faltam ${faltam} questões`} sem resposta, que contam como erro. Entregar assim mesmo?` : 'Encerrar o treino? Só entra no histórico o que você respondeu.')) return
    terminar(comTempo(a))
  }

  const teclas = useRef<(e: KeyboardEvent) => void>(() => {})
  teclas.current = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]')) return
    const k = LETRAS.indexOf(e.key.toUpperCase())
    if (k >= 0 && e.key.length === 1) { e.preventDefault(); marcar(ordem[k]) }
    else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !(e.target as HTMLElement).closest('button, a'))) { e.preventDefault(); ir(a.pos + 1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(a.pos - 1) }
  }
  useEffect(() => { const f = (e: KeyboardEvent) => teclas.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])

  if (!q) return <div className="dt-prova"><p>Esta questão saiu do banco.</p><button className="btn-t" onClick={() => ultima ? entregar() : ir(a.pos + 1)}>{ultima ? 'Encerrar' : 'Próxima'}</button></div>
  const placas = q.p?.split(',') ?? []
  const opcoesDePlaca = q.i.startsWith('p:') && q.i.endsWith(':d')

  return (
    <div className="dt-prova">
      <div className="dt-topo">
        <button className="es-ic" aria-label="Sair (o que você respondeu fica guardado)" title="Sair" onClick={() => { mudar(comTempo(a)); sair() }}><X size={21} /></button>
        <b>{MODOS[a.modo]}</b>
        {prova && <span className={resta < 300 ? 'dt-relogio fim' : 'dt-relogio'} aria-label="Tempo que resta"><Timer size={17} />{cronometro(resta)}</span>}
        <button className="btn-t cont peq" onClick={entregar}>{prova ? 'Entregar' : 'Encerrar'}</button>
      </div>
      <article className="dt-q" key={a.pos}>
        <p className="dt-meta">Questão {a.pos + 1} de {a.questoes.length}<span>{TEMAS[q.m]}</span>{origem(q.i) !== 'n' && <span className="es-selo">{SELO[origem(q.i)]}</span>}</p>
        {placas.length > 0 && <div className="dt-placas">{placas.map(c => <Placa key={c} cod={c} grande />)}</div>}
        <h1 className={`dt-enun${q.q.length > 240 ? ' longo' : ''}`}>{q.q}</h1>
        <div className={opcoesDePlaca ? 'dt-ops placas' : 'dt-ops'} role="group" aria-label="Alternativas">{ordem.map((k, i) => {
          const estado = mostrar ? (k === 0 ? 'certa' : k === marcada ? 'errada' : 'fora') : k === marcada ? 'sel' : ''
          return <button key={k} className={estado} aria-pressed={k === marcada} disabled={mostrar} onClick={() => marcar(k)}>
            <span className="l">{LETRAS[i]}</span><span className="t">{opcoesDePlaca ? <Placa cod={textoOpcao(q, k)} /> : textoOpcao(q, k)}</span>
            {estado === 'certa' && <Check size={20} aria-label="Certa" />}{estado === 'errada' && <X size={20} aria-label="Sua resposta, errada" />}</button>
        })}</div>
        {mostrar && <div className={marcada === 0 ? 'dt-exp ok' : 'dt-exp nao'} role="status"><b>{marcada === 0 ? 'Certa.' : 'Errada.'}</b> {q.x}</div>}
      </article>

      <footer className="dt-pe">
      <nav className="dt-regua" aria-label="Questões" style={{ '--n': a.questoes.length } as React.CSSProperties}>{a.questoes.map((id, i) => {
        const m = a.marcadas[i], c = a.gabarito === 'hora' && m != null ? (m === 0 ? ' certa' : ' errada') : m != null ? ' feita' : ''
        const d = a.duvidas.includes(i)
        return <button key={i} className={c.trim()} aria-current={i === a.pos ? 'true' : undefined} onClick={() => ir(i)}
          aria-label={`Questão ${i + 1}${c === ' certa' ? ', certa' : c === ' errada' ? ', errada' : m != null ? ', respondida' : ''}${d ? ', em dúvida' : ''}`}>{i + 1}{d && <i />}</button>
      })}</nav>
      <div className="dt-nav">
        <button className="btn-t cont" disabled={a.pos === 0} onClick={() => ir(a.pos - 1)} aria-label="Anterior"><ArrowLeft size={18} /></button>
        {a.gabarito === 'fim' && <button className="btn-t cont" aria-label="Marcar dúvida" aria-pressed={a.duvidas.includes(a.pos)} onClick={duvida}><Flag size={17} fill={a.duvidas.includes(a.pos) ? 'currentColor' : 'none'} /> Dúvida</button>}
        {ultima || feitas === a.questoes.length ? <button className="btn-t ir" onClick={entregar}>{prova ? 'Entregar a prova' : 'Ver o resultado'}</button>
          : <button className="btn-t ir" onClick={() => ir(a.pos + 1)}>Próxima <ArrowRight size={18} /></button>}
      </div>
      <p className="dt-teclas muted">Teclas: A a D respondem, setas mudam de questão.</p>
      </footer>
    </div>
  )
}
