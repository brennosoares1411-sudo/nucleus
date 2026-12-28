'use client'
// O resultado: nota, acertos por tema e cada erro explicado.
import { useState } from 'react'
import { ArrowLeft, Check, X } from 'lucide-react'
import { MINIMO, MODOS, origem, porTema, SELO, TEMAS, textoOpcao, type Modulo, type Pacote, type Questao } from '@/lib/detran'
import { cronometro } from '@/lib/estudos-simulado'
import { Placa } from './prova'

export function BarrasTema({ linhas }: { linhas: { m: Modulo; pct: number; n?: string }[] }) {
  return <div className="dt-barras">{linhas.map(l => <div key={l.m}><span>{TEMAS[l.m]}</span><span className="barra-t"><i style={{ width: `${l.pct}%` }} /></span><b>{l.n ?? `${l.pct}%`}</b></div>)}</div>
}

export function Resultado({ pacote, achar, moduloDe, voltar, refazer, outra, pendente }: {
  pacote: Pacote; achar: (id: string) => Questao | null; moduloDe: (id: string) => Modulo | undefined; voltar: () => void; refazer: (ids: string[]) => void; outra: () => void; pendente: boolean
}) {
  const { sessao: s, respostas } = pacote
  const erradas = respostas.filter(r => !r.certa)
  const [todas, setTodas] = useState(false)
  const passou = s.certas >= MINIMO
  return (
    <div className="w dt-corpo">
      <button className="dt-lk" onClick={voltar}><ArrowLeft size={16} /> Simulado do Detran</button>
      <div className="dt-placar">
        <b className={s.modo !== 'prova' ? '' : passou ? 'ok' : 'nao'}>{s.certas}<small> de {s.total}</small></b>
        <div><h1>{s.modo !== 'prova' ? MODOS[s.modo] : passou ? 'Você passaria' : `Faltaram ${MINIMO - s.certas} para passar`}</h1>
          <span className="muted">{s.tema ? `${TEMAS[s.tema]} · ` : ''}{cronometro(s.segundos)} no total{pendente ? ' · guardado neste aparelho, ainda não subiu' : ''}</span></div>
      </div>
      <BarrasTema linhas={porTema(respostas, moduloDe).map(t => ({ m: t.m, pct: Math.round(t.certas / t.total * 100), n: `${t.certas}/${t.total}` }))} />
      <div className="dt-acoes">
        {erradas.length > 0 && <button className="btn-t" onClick={() => refazer(erradas.map(r => r.questao))}>Refazer {erradas.length === 1 ? 'o erro' : `os ${erradas.length} erros`}</button>}
        <button className="btn-t cont" onClick={outra}>{s.modo === 'prova' ? 'Outra prova' : 'Voltar ao início'}</button>
      </div>
      <h2 className="es-h2">{todas ? 'Todas as questões' : erradas.length ? 'O que você errou' : 'Nenhum erro'}<button className="btn-t cont peq" aria-pressed={todas} onClick={() => setTodas(!todas)}>{todas ? 'Só os erros' : 'Ver todas'}</button></h2>
      <ol className="dt-rev">{(todas ? respostas : erradas).map(r => {
        const q = achar(r.questao)
        if (!q) return <li key={r.ordem} className="muted">Esta questão saiu do banco.</li>
        const ehPlaca = q.i.startsWith('p:') && q.i.endsWith(':d')
        const op = (k: number) => ehPlaca ? <Placa cod={textoOpcao(q, k)} /> : textoOpcao(q, k)
        return <li key={r.ordem} className={r.certa ? 'ok' : 'nao'}>
          {q.p && <div className="dt-placas">{q.p.split(',').map(c => <Placa key={c} cod={c} />)}</div>}
          <div><p className="dt-meta">Questão {r.ordem + 1}<span>{TEMAS[q.m]}</span>{origem(q.i) !== 'n' && <span className="dt-selo">{SELO[origem(q.i)]}</span>}</p>
            <h3>{q.q}</h3>
            {!r.certa && <p className="sua"><X size={16} aria-hidden /><span><small>Sua resposta</small>{r.marcada == null ? 'Em branco' : op(r.marcada)}</span></p>}
            <p className="cer"><Check size={16} aria-hidden /><span><small>Certa</small>{op(0)}</span></p>
            <p className="x">{q.x}</p></div>
        </li>
      })}</ol>
    </div>
  )
}
