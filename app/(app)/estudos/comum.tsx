'use client'
// Estudos: peças comuns das telas (topo, capa do curso, diálogos de curso, aula e fonte).
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookOpen, ChevronUp, Flame, GraduationCap, Languages, PlaySquare } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../mundo-comum'
import { IDIOMAS, TIPOS_CURSO, type TipoCurso } from '@/lib/estudos'
import { cursoDaPlaylist, salvarAula, salvarCurso, salvarFonte } from './acoes'
import './estudos.css'

export const estiloH = (matiz: number) => ({ '--h': matiz }) as React.CSSProperties

export function Logo() {
  return <Link href="/estudos" className="es-logo"><i><ChevronUp size={16} strokeWidth={3} /></i>Estudos</Link>
}

/** O topo do site Trilhas, sem Revisão e sem XP. */
export function TopoEstudos({ atual, sequencia, cursos = [] }: { atual?: string; sequencia: number; cursos?: { id: string; titulo: string }[] }) {
  return (
    <header className="es-topo"><div className="w">
      <Logo />
      <nav aria-label="Estudos">
        <Link href="/estudos" aria-current={atual === 'inicio' ? 'page' : undefined}>Meu aprendizado</Link>
        <Link href="/estudos/anotacoes" aria-current={atual === 'anotacoes' ? 'page' : undefined}>Anotações</Link>
        <Link href="/estudos/idiomas" aria-current={atual === 'idiomas' ? 'page' : undefined}>Idiomas</Link>
        <Link href="/estudos/tempo" aria-current={atual === 'tempo' ? 'page' : undefined}>Linha do tempo</Link>
        <Link href="/estudos/detran" aria-current={atual === 'detran' ? 'page' : undefined}>Detran</Link>
        <Link href="/estudos/ponte" aria-current={atual === 'ponte' ? 'page' : undefined}>Ponte</Link>
        {cursos.slice(0, 3).map(c => <Link key={c.id} href={`/estudos/curso/${c.id}`} aria-current={atual === c.id ? 'page' : undefined}>{c.titulo}</Link>)}
      </nav>
      <span className="es-dir"><span className="es-fogo"><Flame size={16} /><b>{sequencia}</b> {sequencia === 1 ? 'dia seguido' : 'dias seguidos'}</span></span>
    </div></header>
  )
}

const ICONE: Record<TipoCurso, typeof BookOpen> = { videoaulas: PlaySquare, livro: BookOpen, idioma: Languages }
export function IconeCurso({ tipo, size = 120, className }: { tipo: TipoCurso; size?: number; className?: string }) {
  const I = ICONE[tipo] ?? GraduationCap
  return <I size={size} strokeWidth={1.4} className={className} />
}

// ---------- diálogos ----------
export function NovoCurso({ fechar }: { fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const [modo, setModo] = useState<'playlist' | 'mao'>('playlist')
  const [link, setLink] = useState('')
  const [d, setD] = useState({ titulo: '', descricao: '', tipo: 'videoaulas', idioma: 'en' })
  return (
    <Dialogo titulo="Novo curso" fechar={fechar}>
      <div className="es-abas-dlg" role="group" aria-label="Como montar">
        <button type="button" aria-pressed={modo === 'playlist'} onClick={() => setModo('playlist')}>Playlist do YouTube</button>
        <button type="button" aria-pressed={modo === 'mao'} onClick={() => setModo('mao')}>À mão</button>
      </div>
      {modo === 'playlist'
        ? <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(async () => { const r = await cursoDaPlaylist(link); if (r.id) { router.push(`/estudos/curso/${r.id}`); fechar() } return r }, 'Curso montado com as aulas da playlist.') }}>
          <Campo nome="Link da playlist"><input value={link} onChange={e => setLink(e.target.value)} placeholder="https://www.youtube.com/playlist?list=…" autoFocus required /></Campo>
          <p className="dica">Cada vídeo vira uma aula, com título e duração. A playlist precisa ser pública ou não listada.</p>
          <button className="btn-t" disabled={ocupado}>{ocupado ? 'Montando…' : 'Montar o curso'}</button>
        </form>
        : <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(async () => { const r = await salvarCurso(d); if (r.id) { router.push(`/estudos/curso/${r.id}`); fechar() } return r }, 'Curso criado.') }}>
          <FormCurso d={d} setD={setD} />
          <button className="btn-t" disabled={ocupado}>Criar o curso</button>
        </form>}
    </Dialogo>
  )
}

export function FormCurso({ d, setD }: { d: { titulo: string; descricao: string; tipo: string; idioma: string }; setD: (d: { titulo: string; descricao: string; tipo: string; idioma: string }) => void }) {
  return <>
    <Campo nome="Nome"><input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} required maxLength={200} /></Campo>
    <div className="lin">
      <Campo nome="Tipo"><select value={d.tipo} onChange={e => setD({ ...d, tipo: e.target.value })}>{Object.entries(TIPOS_CURSO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
      {d.tipo === 'idioma' && <Campo nome="Idioma"><select value={d.idioma} onChange={e => setD({ ...d, idioma: e.target.value })}>{Object.entries(IDIOMAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>}
    </div>
    <Campo nome="Sobre o curso"><textarea value={d.descricao} onChange={e => setD({ ...d, descricao: e.target.value })} maxLength={2000} /></Campo>
  </>
}

export function EditarCurso({ curso, fechar }: { curso: { id: string; titulo: string; descricao: string | null; tipo: string; idioma: string | null }; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [d, setD] = useState({ titulo: curso.titulo, descricao: curso.descricao ?? '', tipo: curso.tipo, idioma: curso.idioma ?? 'en' })
  return (
    <Dialogo titulo="Editar curso" fechar={fechar}>
      <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(() => salvarCurso({ ...d, id: curso.id }), 'Curso salvo.', fechar) }}>
        <FormCurso d={d} setD={setD} />
        <button className="btn-t" disabled={ocupado}>Salvar</button>
      </form>
    </Dialogo>
  )
}

type Opcao = { id: string; titulo: string }
export type AulaEditavel = { id: string; titulo: string; texto: string | null; modulo_id: string | null; requisitos: string[] }
/** Aula nova (com o primeiro link) ou edição. */
export function FormAula({ cursoId, modulos, aulas, aula, moduloInicial, fechar }: { cursoId: string; modulos: Opcao[]; aulas: Opcao[]; aula?: AulaEditavel; moduloInicial?: string; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [d, setD] = useState({ titulo: aula?.titulo ?? '', texto: aula?.texto ?? '', modulo_id: aula?.modulo_id ?? moduloInicial ?? '', requisitos: aula?.requisitos ?? [], link: '', professor: '', duracaoMin: null as number | null })
  const outras = aulas.filter(a => a.id !== aula?.id)
  return (
    <Dialogo titulo={aula ? 'Editar aula' : 'Nova aula'} fechar={fechar}>
      <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(() => salvarAula({ ...d, id: aula?.id, curso_id: cursoId }), aula ? 'Aula salva.' : 'Aula criada.', fechar) }}>
        {!aula && <>
          <Campo nome="Link (YouTube, Telegram, PDF ou página)"><input value={d.link} onChange={e => setD({ ...d, link: e.target.value })} placeholder="https://…" autoFocus /></Campo>
          <div className="lin">
            <Campo nome="Professor ou fonte"><input value={d.professor} onChange={e => setD({ ...d, professor: e.target.value })} maxLength={120} /></Campo>
            <Campo nome="Duração (min)"><input type="number" min={1} max={1440} value={d.duracaoMin ?? ''} onChange={e => setD({ ...d, duracaoMin: e.target.value ? Number(e.target.value) : null })} /></Campo>
          </div>
          <p className="dica">Com link do YouTube, o título e a duração vêm sozinhos se ficarem em branco.</p>
        </>}
        <Campo nome="Título"><input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} maxLength={300} required={!d.link} /></Campo>
        {modulos.length > 0 && <Campo nome="Módulo"><select value={d.modulo_id} onChange={e => setD({ ...d, modulo_id: e.target.value })}><option value="">Sem módulo</option>{modulos.map(m => <option key={m.id} value={m.id}>{m.titulo}</option>)}</select></Campo>}
        <Campo nome="Texto da aula (opcional)"><textarea value={d.texto} onChange={e => setD({ ...d, texto: e.target.value })} /></Campo>
        {outras.length > 0 && <Campo nome="Antes desta, ver (só avisa)">
          <select multiple value={d.requisitos} onChange={e => setD({ ...d, requisitos: [...e.target.selectedOptions].map(o => o.value) })} style={{ minHeight: 110 }}>
            {outras.map(a => <option key={a.id} value={a.id}>{a.titulo}</option>)}
          </select></Campo>}
        <button className="btn-t" disabled={ocupado}>{aula ? 'Salvar' : 'Criar a aula'}</button>
      </form>
    </Dialogo>
  )
}

/** Outra fonte para a aula: outro professor, apostila, áudio ou capítulo de livro. */
export function FormFonte({ aulaId, fechar }: { aulaId: string; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [d, setD] = useState({ tipo: 'link', link: '', professor: '', titulo: '', duracaoMin: null as number | null, paginas: '' })
  const livro = d.tipo === 'livro'
  return (
    <Dialogo titulo="Outra fonte para esta aula" fechar={fechar}>
      <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(() => salvarFonte({ ...d, aula_id: aulaId }), 'Fonte adicionada.', fechar) }}>
        <div className="es-abas-dlg" role="group" aria-label="Tipo">
          <button type="button" aria-pressed={!livro} onClick={() => setD({ ...d, tipo: 'link' })}>Link (vídeo, PDF, áudio)</button>
          <button type="button" aria-pressed={livro} onClick={() => setD({ ...d, tipo: 'livro' })}>Capítulo de livro</button>
        </div>
        {!livro && <Campo nome="Link"><input value={d.link} onChange={e => setD({ ...d, link: e.target.value })} placeholder="https://…" required autoFocus /></Campo>}
        <div className="lin">
          <Campo nome={livro ? 'Livro e capítulo' : 'Título (opcional)'}><input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} maxLength={300} required={livro} /></Campo>
          {livro ? <Campo nome="Páginas"><input value={d.paginas} onChange={e => setD({ ...d, paginas: e.target.value })} placeholder="87-112" maxLength={60} /></Campo>
            : <Campo nome="Professor"><input value={d.professor} onChange={e => setD({ ...d, professor: e.target.value })} maxLength={120} /></Campo>}
        </div>
        <Campo nome="Duração (min)"><input type="number" min={1} max={1440} value={d.duracaoMin ?? ''} onChange={e => setD({ ...d, duracaoMin: e.target.value ? Number(e.target.value) : null })} /></Campo>
        <button className="btn-t" disabled={ocupado}>Adicionar</button>
      </form>
    </Dialogo>
  )
}
