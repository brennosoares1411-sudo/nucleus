'use client'
// Estudos · Cursos: em andamento, para começar e os concluídos recolhidos no fim.
import { useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import type { CursoResumo } from '../dados'
import { Barra, estiloH, NovoCurso, Seta, tamanhoNome, TopoEstudos } from '../comum'

export function CartaoCurso({ c, rodape }: { c: { id: string; titulo: string; matiz: number }; rodape: React.ReactNode }) {
  return <Link href={`/estudos/curso/${c.id}`} className="es-cur" style={estiloH(c.matiz)}>
    <span className="es-capa"><span className={`titulo${tamanhoNome(c.titulo)}`}>{c.titulo}</span></span><span className="es-tx">{rodape}</span></Link>
}
const cartao = (c: CursoResumo) => <CartaoCurso key={c.id} c={c} rodape={<>
  <span>{c.total > 0 && c.feitas === c.total ? 'Concluído' : c.feitas ? `${c.pct}%` : c.total ? 'Começar' : 'Vazio'}</span><small>{c.total.toLocaleString('pt-BR')} {c.total === 1 ? 'aula' : 'aulas'}</small>
  {c.feitas > 0 && c.feitas < c.total && <Barra pct={c.pct} />}</>} />

export function TelaCursos({ pronto, erro, cursos }: { pronto: boolean; erro: string | null; cursos: CursoResumo[] }) {
  const [novo, setNovo] = useState(false)
  const andando = cursos.filter(c => c.feitas > 0 && c.feitas < c.total), comecar = cursos.filter(c => c.feitas === 0), prontos = cursos.filter(c => c.total > 0 && c.feitas === c.total)
  const botao = <button className="btn-t" onClick={() => setNovo(true)}><Plus size={18} />Novo curso</button>
  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="cursos" />
      {!pronto || erro ? <p className="es-solto">{pronto ? erro : 'Rode a migração 0031_estudos.sql no Supabase para o Estudos funcionar.'}</p>
        : cursos.length === 0 ? <div className="es-vazio es-solto"><b>Nenhum curso ainda</b>Monte o primeiro com uma playlist do YouTube, um canal do Telegram, o app Trilhas ou à mão.<span className="es-lin">{botao}</span></div> : <>
          <section className="es-1a"><div className="es-cab"><h1 className="titulo es-h2">{andando.length ? 'Em andamento' : 'Para começar'}</h1>{botao}</div>
            <div className="es-grade">{(andando.length ? andando : comecar).map(cartao)}</div></section>
          {andando.length > 0 && comecar.length > 0 && <section><h2 className="titulo es-h2">Para começar</h2><div className="es-grade">{comecar.map(cartao)}</div></section>}
          {prontos.length > 0 && <section><details className="es-det"><summary><h2 className="titulo es-h2">Concluídos</h2><span className="muted">{prontos.length}</span><Seta /></summary><div className="es-grade">{prontos.map(cartao)}</div></details></section>}
        </>}
      {novo && <NovoCurso fechar={() => setNovo(false)} />}
    </main>
  )
}
