'use client'
// Estudos · Treinar: a prova do Detran, as palavras de cada idioma e os simulados dos cursos.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Languages, ListChecks, Play } from 'lucide-react'
import { IDIOMAS } from '@/lib/estudos'
import { MINIMO, MINUTOS, TOTAL_PROVA } from '@/lib/detran'
import type { Treinos } from '../dados'
import { Cabeca, Capa, TopoEstudos } from '../comum'
import { lerChance } from '../detran/guarda'

const qtd = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`
/** A chance de passar é calculada na tela do Detran (precisa do banco de questões) e fica guardada no aparelho. */
function useChance() {
  const [chance, setChance] = useState<number | null>(null)
  useEffect(() => setChance(lerChance()), [])
  return chance
}
function Cartao({ ir, icone, nome, texto }: { ir: string; icone: React.ReactNode; nome: string; texto: string }) {
  return <Link href={ir} className="es-tr"><span className="es-quad">{icone}</span><span><b>{nome}</b><small>{texto}</small></span><ChevronRight size={20} /></Link>
}
const idiomasDe = (t: Treinos) => [...new Set(t.palavras.map(p => p.idioma))].map(i => ({ i, nome: IDIOMAS[i as keyof typeof IDIOMAS] ?? i, n: t.palavras.filter(p => p.idioma === i).length }))
const Simulado = ({ s }: { s: Treinos['simulados'][number] }) => <Cartao ir={`/estudos/curso/${s.id}/simulados${s.aberto ? `?s=${s.aberto}` : ''}`} icone={<ListChecks size={24} />} nome={s.titulo}
  texto={s.aberto ? 'Simulado em andamento' : s.ultimo ? `${qtd(s.questoes, 'questão', 'questões')}, último ${s.ultimo.certas} de ${s.ultimo.total}` : qtd(s.questoes, 'questão', 'questões')} />

/** Os treinos em cartões pequenos, no Início. */
export function CartoesDeTreino({ t }: { t: Treinos }) {
  const chance = useChance(), idiomas = idiomasDe(t)
  return <div className="es-tri">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <Cartao ir="/estudos/detran" icone={<img src="/detran/placas/A-14.png" alt="" />} nome="Prova do Detran" texto={chance != null ? `${chance}% de chance de passar` : t.prova ? `Última prova: ${t.prova.certas} de ${t.prova.total}` : `${TOTAL_PROVA} questões, passa com ${MINIMO}`} />
    {idiomas.map(x => <Cartao key={x.i} ir={`/estudos/idiomas?i=${x.i}`} icone={<Languages size={24} />} nome={`Palavras de ${x.nome}`} texto={qtd(x.n, 'palavra guardada', 'palavras guardadas')} />)}
    {t.simulados.slice(0, 4).map(s => <Simulado key={s.id} s={s} />)}
  </div>
}

export function TelaTreinar({ t }: { t: Treinos }) {
  const chance = useChance(), idiomas = idiomasDe(t)
  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="treinar" />
      <Cabeca titulo="Treinar" />
      <section><div className="es-dest">
        <Link href="/estudos/detran" aria-hidden tabIndex={-1}><Capa src="/estudos/capas/estrada.svg" /></Link>
        <div><h2>Prova do Detran</h2><p className="es-m">Questões oficiais da Senatran</p>
          {chance != null ? <p className="es-gn"><b>{chance}%</b><span>de chance de passar<br />pelos seus acertos</span></p>
            : t.prova ? <p className="es-gn"><b>{t.prova.certas}/{t.prova.total}</b><span>na última prova<br />passa com {MINIMO}</span></p>
              : <p>{TOTAL_PROVA} questões, {MINUTOS} minutos, {MINIMO} acertos para passar.</p>}
          <div className="es-lin"><Link className="btn-t" href="/estudos/detran?modo=prova"><Play size={17} fill="currentColor" />Fazer a prova</Link><Link className="btn-t cont" href="/estudos/detran">Ver temas e modos</Link></div></div>
      </div></section>
      <section><h2 className="es-h2">Idiomas</h2>
        {idiomas.length ? <div className="es-tri">{idiomas.map(x => <Cartao key={x.i} ir={`/estudos/idiomas?i=${x.i}`} icone={<Languages size={24} />} nome={x.nome} texto={qtd(x.n, 'palavra guardada', 'palavras guardadas')} />)}</div>
          : <p className="es-m">Guarde palavras nas aulas de um curso de idioma e treine aqui.</p>}</section>
      <section><h2 className="es-h2">Simulados dos cursos</h2>
        {t.simulados.length ? <div className="es-tri">{t.simulados.map(s => <Simulado key={s.id} s={s} />)}</div>
          : <p className="es-m">Na aba Simulados de um curso, escreva questões ou peça ao Gemini.</p>}</section>
    </main>
  )
}
