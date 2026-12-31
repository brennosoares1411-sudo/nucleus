'use client'
// O resultado: nota, acertos por tema e cada erro explicado.
import { useState } from 'react'
import { Check, ChevronLeft, RotateCcw, X } from 'lucide-react'
import { MINIMO, MODOS, origem, porTema, SELO, TEMAS, textoOpcao, type Modulo, type Pacote, type Questao } from '@/lib/detran'
import { cronometro } from '@/lib/estudos-simulado'
import { Barras } from '../comum'
import { Placa } from './prova'

export function Resultado({ pacote, achar, moduloDe, voltar, refazer, outra, pendente }: {
  pacote: Pacote; achar: (id: string) => Questao | null; moduloDe: (id: string) => Modulo | undefined; voltar: () => void; refazer: (ids: string[]) => void; outra: () => void; pendente: boolean
}) {
  const { sessao: s, respostas } = pacote
  const erradas = respostas.filter(r => !r.certa)
  const [todas, setTodas] = useState(false)
  const passou = s.certas >= MINIMO
  return (
    <section className="dt-res">
      <div>
        <button className="es-volta" onClick={voltar}><ChevronLeft size={19} />Prova do Detran</button>
        <p className="dt-nota">{s.certas}<small> de {s.total}</small></p>
        <h1 className={s.modo !== 'prova' ? '' : passou ? 'pass' : 'repr'}>{s.modo !== 'prova' ? 'Treino terminado' : passou ? 'Você passaria' : `${MINIMO - s.certas === 1 ? 'Faltou 1 acerto' : `Faltaram ${MINIMO - s.certas} acertos`} para passar`}</h1>
        <p className="es-m">{s.modo === 'prova' ? `Precisa de ${MINIMO}` : s.tema ? TEMAS[s.tema] : MODOS[s.modo]}, em {cronometro(s.segundos)}{pendente ? '. Guardado neste aparelho, ainda não subiu' : ''}</p>
        <div className="es-lin">
          {erradas.length > 0 && <button className="btn-t" onClick={() => refazer(erradas.map(r => r.questao))}><RotateCcw size={17} />Refazer {erradas.length === 1 ? 'o erro' : `os ${erradas.length} erros`}</button>}
          <button className="btn-t cont" onClick={outra}>{s.modo === 'prova' ? 'Outra prova' : 'Voltar ao Detran'}</button>
        </div>
        <h2 className="es-gc">Por tema</h2>
        <Barras linhas={porTema(respostas, moduloDe).map(t => ({ nome: TEMAS[t.m], pct: Math.round(t.certas / t.total * 100), n: `${t.certas} de ${t.total}` }))} />
      </div>
      <div><div className="es-cab"><h2>{todas ? 'Todas as questões' : erradas.length ? 'O que você errou' : 'Nenhum erro'}</h2><button className="btn-t cont peq" aria-pressed={todas} onClick={() => setTodas(!todas)}>{todas ? 'Só os erros' : 'Ver todas'}</button></div>
      <ol className="dt-rev">{(todas ? respostas : erradas).map(r => {
        const q = achar(r.questao)
        if (!q) return <li key={r.ordem} className="muted">Esta questão saiu do banco.</li>
        const ehPlaca = q.i.startsWith('p:') && q.i.endsWith(':d')
        const op = (k: number) => ehPlaca ? <Placa cod={textoOpcao(q, k)} /> : textoOpcao(q, k)
        return <li key={r.ordem} className={r.certa ? 'ok' : 'nao'}>
          {q.p && <div className="dt-placas">{q.p.split(',').map(c => <Placa key={c} cod={c} />)}</div>}
          <div><p className="dt-meta">Questão {r.ordem + 1}<span>{TEMAS[q.m]}</span>{origem(q.i) !== 'n' && <span className="es-selo">{SELO[origem(q.i)]}</span>}</p>
            <h3>{q.q}</h3>
            {!r.certa && <p className="sua"><X size={16} aria-hidden /><span><small>Sua resposta</small>{r.marcada == null ? 'Em branco' : op(r.marcada)}</span></p>}
            <p className="cer"><Check size={16} aria-hidden /><span><small>Certa</small>{op(0)}</span></p>
            <p className="x">{q.x}</p></div>
        </li>
      })}</ol></div>
    </section>
  )
}
