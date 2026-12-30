'use client'
// Estudos · Início: continuar de onde parou, os outros cursos em andamento e os treinos.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { FileText, Play, Plus } from 'lucide-react'
import { durTxt, IDIOMAS, relogio } from '@/lib/estudos'
import { MINIMO } from '@/lib/detran'
import type { Continuar, CursoResumo, Treinos } from './dados'
import { lerChance } from './detran/guarda'
import { Barra, estiloH, GuardarLink, NovoCurso, tamanhoNome, TopoEstudos } from './comum'

type Props = { pronto: boolean; erro: string | null; cursos: CursoResumo[]; continuar: Continuar | null; treinos: Treinos; novo: boolean; guardar: string | null }

export function TelaInicio(p: Props) {
  const [novo, setNovo] = useState(p.novo)
  const [guardar, setGuardar] = useState(p.guardar)
  const c = p.continuar
  const outros = p.cursos.filter(k => k.id !== c?.curso.id && k.feitas > 0 && k.proxima).slice(0, 4)
  return (
    <main className="es" data-faixa="estudos">
      <TopoEstudos atual="inicio" />
      {!p.pronto ? <div className="es-vazio es-solto"><b>Falta um passo</b>Rode a migração <code>0031_estudos.sql</code> no Supabase para o Estudos funcionar.</div> : <>
        {p.erro && <p className="es-solto">{p.erro}</p>}
        {c ? <Continue c={c} /> : <div className="es-vazio es-solto"><b>{p.cursos.length ? 'Nenhuma aula em andamento' : 'Nenhum curso ainda'}</b>
          {p.cursos.length ? 'Escolha um curso e abra a primeira aula. Ela passa a aparecer aqui.' : 'Cole o link de uma playlist do YouTube e cada vídeo vira uma aula, ou escolha outro caminho.'}
          <span className="es-lin">{p.cursos.length > 0 && <Link className="btn-t" href="/estudos/cursos">Ver os cursos</Link>}<button className={p.cursos.length ? 'btn-t cont' : 'btn-t'} onClick={() => setNovo(true)}><Plus size={18} />Novo curso</button></span></div>}

        {outros.length > 0 && <section><h2 className="titulo es-h2">Outros cursos</h2>
          <div className="es-dois">{outros.map(o => (
            <article key={o.id} className="es-anda" style={estiloH(o.matiz)}>
              <Link href={`/estudos/curso/${o.id}`} className="es-capa"><span className={`titulo${tamanhoNome(o.titulo)}`}>{o.titulo}</span></Link>
              <div className="es-tx"><span className="muted">Próxima aula</span><b>{o.proxima!.titulo}</b><span className="muted">{o.proxima!.dur ? `${durTxt(o.proxima!.dur)}, ` : ''}curso em {o.pct}%</span>
                <Link className="btn-t cont" href={`/estudos/aula/${o.proxima!.id}`}><Play size={17} fill="currentColor" />Continuar</Link></div>
            </article>))}</div></section>}

        <section><h2 className="titulo es-h2">Treinar</h2><Treinar t={p.treinos} /></section>
      </>}
      {novo && <NovoCurso fechar={() => setNovo(false)} />}
      {guardar && <GuardarLink link={guardar} fechar={() => setGuardar(null)} />}
    </main>
  )
}

function Continue({ c }: { c: Continuar }) {
  const ir = `/estudos/aula/${c.aula.id}`, leitura = c.fonte === 'pdf' || c.fonte === 'livro' || c.fonte === 'link'
  return (
    <div className="es-cont" style={estiloH(c.curso.matiz)}>
      <div>
        <p>{c.curso.titulo}{c.modulo ? `, ${c.modulo}` : ''}</p>
        <h1 className={`titulo${tamanhoNome(c.aula.titulo)}${c.aula.titulo.length > 44 ? ' longo' : ''}`}>{c.aula.titulo}</h1>
        {c.dur > 0 && !leitura && <><Barra pct={c.aula.posicao / c.dur * 100} /><p>{c.aula.posicao > 0 ? `Parou em ${relogio(c.aula.posicao)} de ${relogio(c.dur)}` : durTxt(c.dur)}</p></>}
        <Link className="btn-t" href={ir}><Play size={19} fill="currentColor" />{c.fonte === 'pdf' ? 'Abrir o PDF' : c.aula.posicao > 0 ? 'Continuar' : 'Começar a aula'}</Link>
      </div>
      <Link className="es-tela" href={ir} aria-label={`Abrir ${c.aula.titulo}`} tabIndex={-1}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {c.youtube && <img src={`https://i.ytimg.com/vi/${c.youtube}/hqdefault.jpg`} alt="" />}
        <span>{leitura ? <FileText size={32} /> : <Play size={32} fill="currentColor" />}</span>
      </Link>
    </div>
  )
}

function Treinar({ t }: { t: Treinos }) {
  // A chance de passar é calculada na tela do Detran (precisa do banco de questões) e fica guardada no aparelho.
  const [chance, setChance] = useState<number | null>(null)
  useEffect(() => setChance(lerChance()), [])
  const idiomas = [...new Set(t.palavras.map(p => p.idioma))]
  return (
    <div className="es-treinar">
      <article className="es-tr det">
        <div className="pl" aria-hidden>{['A-14', 'R-1', 'R-19'].map(p => <img key={p} src={`/detran/placas/${p}.png`} alt="" />) /* eslint-disable-line @next/next/no-img-element */}</div>
        <h3>Prova do Detran</h3>
        {chance != null ? <><b className="titulo grande">{chance}%</b><p>é a sua chance de passar hoje.</p></>
          : t.prova ? <><b className="titulo grande">{t.prova.certas}/{t.prova.total}</b><p>na última prova. Passa com {MINIMO}.</p></>
            : <><b className="titulo grande medio">30 questões</b><p>60 minutos, passa com {MINIMO}.</p></>}
        <div className="es-lin"><Link className="btn-t" href="/estudos/detran?modo=prova"><Play size={17} fill="currentColor" />Fazer a prova</Link><Link className="btn-t cont" href="/estudos/detran">Treinar por tema</Link></div>
      </article>
      <article className="es-tr">
        <h3>Palavras</h3>
        {t.palavras.length ? <><b className={`titulo grande${tamanhoNome(t.palavras[0].palavra)}`}>{t.palavras[0].palavra}</b><p className="muted">Lembra o que é? Você tem {t.palavras.length} {t.palavras.length === 1 ? 'palavra guardada' : 'palavras guardadas'}.</p>
          <div className="es-lin">{idiomas.map(i => <Link key={i} className="btn-t cont" href={`/estudos/idiomas?i=${i}`}>{idiomas.length > 1 ? IDIOMAS[i as keyof typeof IDIOMAS] ?? i : `Treinar ${Math.min(10, t.palavras.length)}`}</Link>)}</div></>
          : <p className="muted">Guarde palavras numa aula de um curso de idioma e treine aqui.</p>}
      </article>
      <article className="es-tr">
        <h3>Simulados dos cursos</h3>
        {t.simulados.length ? <div className="es-sims">{t.simulados.slice(0, 6).map(s => <Link key={s.id} href={`/estudos/curso/${s.id}/simulados${s.aberto ? `?s=${s.aberto}` : ''}`}><b>{s.titulo}</b><span className="muted">{s.aberto ? 'em andamento' : s.ultimo ? `${s.ultimo.certas} de ${s.ultimo.total}` : `${s.questoes} ${s.questoes === 1 ? 'questão' : 'questões'}`}</span></Link>)}</div>
          : <p className="muted">Na aba Simulados de um curso, escreva questões ou peça ao Gemini.</p>}
      </article>
    </div>
  )
}
