'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Check, Clock, CalendarArrowUp, Undo2 } from 'lucide-react'
import { concluirTarefa, moverTarefa } from '../../../acoes'
import { hojeSP, somarDias } from '@/lib/linguagem'

/** +1h a partir de agora (não da hora marcada: quem adia quer ser lembrado daqui a uma hora), arredondado para 5 min. */
function daquiAUmaHora() {
  const agora = hojeSP()
  const m = Math.ceil((agora.minuto + 60) / 5) * 5
  const data = m >= 1440 ? somarDias(agora.data, 1) : agora.data
  const min = m % 1440
  return { data, hora: `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`, texto: `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` }
}

type Pronto = { texto: string; concluida: boolean }

export function Botoes({ id, data, hora, feita }: { id: string; data: string | null; hora: string | null; feita: boolean }) {
  const [ocupado, iniciar] = useTransition()
  const [pronto, setPronto] = useState<Pronto | null>(feita ? { texto: 'Tarefa concluída.', concluida: true } : null)
  const [erro, setErro] = useState('')
  const rodar = (f: () => Promise<{ erro?: string }>, depois: Pronto | null) => iniciar(async () => { setErro(''); const r = await f(); if (r.erro) setErro(r.erro); else setPronto(depois) })

  const umaHora = daquiAUmaHora()
  const amanha = somarDias(hojeSP().data, 1)
  const mostrarAmanha = !data || data < amanha // já marcada para amanhã ou depois: o botão não faz sentido

  if (pronto) return (
    <div className="aviso-pronto">
      <p>{pronto.texto}</p>
      <div className="aviso-botoes">
        {pronto.concluida && <button className="botao secundario" disabled={ocupado} onClick={() => rodar(() => concluirTarefa(id, false), null)}><Undo2 size={18} />Desfazer</button>}
        <Link className="botao" href="/">Ir para a agenda</Link>
      </div>
      {erro && <p className="dica">{erro}</p>}
    </div>
  )
  return (
    <>
      <div className="aviso-botoes grandes">
        <button className="botao" disabled={ocupado} onClick={() => rodar(() => concluirTarefa(id, true), { texto: 'Feito! Tarefa concluída.', concluida: true })}><Check size={22} />Feito</button>
        <button className="botao secundario" disabled={ocupado} onClick={() => rodar(() => moverTarefa(id, umaHora.data, umaHora.hora), { texto: `Adiada para ${umaHora.texto}. Você recebe o aviso de novo.`, concluida: false })}><Clock size={22} />+1h <small>({umaHora.texto})</small></button>
        {mostrarAmanha && <button className="botao secundario" disabled={ocupado} onClick={() => rodar(() => moverTarefa(id, amanha, hora), { texto: `Passou para amanhã${hora ? `, ${hora.slice(0, 5)}` : ''}.`, concluida: false })}><CalendarArrowUp size={22} />Amanhã</button>}
      </div>
      {erro && <p className="dica">{erro}</p>}
      <Link className="aviso-link" href="/">Abrir na agenda</Link>
    </>
  )
}
