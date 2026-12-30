'use client'
// Estudos: peças comuns das telas (o alto com as abas e a busca, menus, capa, barras e os diálogos de curso, aula e fonte).
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, ChevronDown, ChevronLeft, ExternalLink, FileUp, Laptop, ListVideo, MoreVertical, Pencil, PenLine, Play, Plus, Search, Send, Trash2, TrendingUp, type LucideIcon } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../mundo-comum'
import { durTxt, horasTxt, idDaPlaylist, IDIOMAS, progresso, proximaAula, TIPOS_CURSO } from '@/lib/estudos'
import { idDoYoutube } from '@/lib/youtube'
import type { Ponte } from '@/lib/estudos-ponte'
import type { AulaLista, CursoCompleto } from './dados'
import { apagarCurso, cursoDaPlaylist, salvarAula, salvarCurso, salvarFonte } from './acoes'
import { buscarEstudos, cursosParaGuardar, type AchadoEstudo } from './acoes-topo'
import { TEXTO_ESTADO, useEstadoPonte } from './ponte-estado'
import './estudos.css'

export const estiloH = (matiz: number) => ({ '--h': matiz }) as React.CSSProperties
/** Nome com palavra comprida pede letra menor para não quebrar no meio. */
export const tamanhoNome = (t: string) => t.split(/\s+/).some(p => p.length > 9) ? ' lg' : ''

const PonteDoPc = createContext<Ponte | null>(null)
export function Moldura({ ponte, children }: { ponte: Ponte | null; children: React.ReactNode }) {
  return <PonteDoPc value={ponte}>{children}</PonteDoPc>
}

// ---------- menu "…" ----------
export type ItemMenu = { nome: string; icone: LucideIcon; ir?: string; fora?: boolean; fazer?: () => void; parado?: boolean }
export function Menu({ rotulo, itens, icone: Icone, className = '' }: { rotulo: string; itens: ItemMenu[]; icone?: LucideIcon; className?: string }) {
  const [aberto, setAberto] = useState(false)
  const cx = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => { if (!cx.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('pointerdown', fora); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])
  // O clique no menu não apaga o texto selecionado (Explicar e O que é isso? usam a seleção).
  return (
    <div className={`es-mn ${className}`} ref={cx} onMouseDown={e => e.preventDefault()}>
      {Icone
        ? <button type="button" className="btn-t cont" aria-expanded={aberto} onClick={() => setAberto(!aberto)}><Icone size={18} />{rotulo}</button>
        : <button type="button" className="es-ic" aria-label={rotulo} aria-expanded={aberto} onClick={() => setAberto(!aberto)}><MoreVertical size={20} /></button>}
      {aberto && <div className="es-pop" onClick={() => setAberto(false)}>{itens.map(i => i.ir
        ? i.fora ? <a key={i.nome} href={i.ir} target="_blank" rel="noreferrer"><i.icone size={18} />{i.nome}</a> : <Link key={i.nome} href={i.ir}><i.icone size={18} />{i.nome}</Link>
        : <button key={i.nome} type="button" disabled={i.parado} onClick={i.fazer}><i.icone size={18} />{i.nome}</button>)}</div>}
    </div>
  )
}

// ---------- o alto ----------
export function TopoEstudos({ atual }: { atual?: 'inicio' | 'cursos' | 'caderno' }) {
  const [novo, setNovo] = useState(false)
  const { estado } = useEstadoPonte(useContext(PonteDoPc))
  const abas = [['inicio', '/estudos', 'Início'], ['cursos', '/estudos/cursos', 'Cursos'], ['caderno', '/estudos/anotacoes', 'Caderno']] as const
  return (
    <header className="es-alto">
      <nav aria-label="Estudos">{abas.map(([k, h, n]) => <Link key={k} href={h} className="titulo" aria-current={atual === k ? 'page' : undefined}>{n}</Link>)}</nav>
      <Busca />
      <Link href="/estudos/ponte" className={`es-luz ${estado}`} aria-label={TEXTO_ESTADO[estado]} title={TEXTO_ESTADO[estado]}><i /><span>Ponte</span></Link>
      <Menu rotulo="Mais" itens={[
        { nome: 'Novo curso', icone: Plus, fazer: () => setNovo(true) },
        { nome: 'Progresso e certificados', icone: TrendingUp, ir: '/estudos/tempo' },
        { nome: 'Ponte do PC', icone: Laptop, ir: '/estudos/ponte' },
      ]} />
      {novo && <NovoCurso fechar={() => setNovo(false)} />}
    </header>
  )
}

/** Um campo só: procura em tudo do Estudos ou recebe um link colado. */
function Busca() {
  const [q, setQ] = useState('')
  const [aberta, setAberta] = useState(false)
  const [achados, setAchados] = useState<{ termo: string; lista: AchadoEstudo[] } | null>(null)
  const [guardar, setGuardar] = useState<string | null>(null)
  const [playlist, setPlaylist] = useState<string | null>(null)
  const cx = useRef<HTMLDivElement>(null)
  const t = q.trim(), link = /^https?:\/\/\S+$/i.test(t)
  useEffect(() => {
    if (t.length < 2 || link) return
    let vivo = true
    const espera = setTimeout(() => { buscarEstudos(t).then(lista => { if (vivo) setAchados({ termo: t, lista }) }).catch(() => { if (vivo) setAchados({ termo: t, lista: [] }) }) }, 250)
    return () => { vivo = false; clearTimeout(espera) }
  }, [t, link])
  useEffect(() => {
    const fora = (e: PointerEvent) => { if (!cx.current?.contains(e.target as Node)) setAberta(false) }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [])
  const limpar = () => { setQ(''); setAberta(false) }
  const pronto = achados?.termo === t
  return (
    <div className="es-busca" ref={cx} onKeyDown={e => { if (e.key === 'Escape') setAberta(false) }}>
      <Search size={19} aria-hidden />
      <input type="search" autoComplete="off" placeholder="Buscar ou colar um link" aria-label="Buscar ou colar um link" value={q} onFocus={() => setAberta(true)} onChange={e => { setQ(e.target.value); setAberta(true) }} />
      {aberta && t.length > 1 && <div className="es-acha">
        {link ? <>
          {idDaPlaylist(t) && <button onClick={() => { setPlaylist(t); limpar() }}><b>Montar um curso com esta playlist</b><small>{t}</small></button>}
          <button onClick={() => { setGuardar(t); limpar() }}><b>Guardar como aula num curso</b><small>{t}</small></button>
        </> : <>
          {achados?.lista.map(a => <Link key={a.ir + a.id} href={a.ir} onClick={limpar}><b>{a.nome}</b><small>{a.onde}</small></Link>)}
          {pronto && !achados.lista.length && <p>Nada encontrado. Cole um link para criar uma aula ou um curso.</p>}
          {!pronto && !achados?.lista.length && <p>Procurando…</p>}
        </>}
      </div>}
      {guardar && <GuardarLink link={guardar} fechar={() => setGuardar(null)} />}
      {playlist && <NovoCurso link={playlist} fechar={() => setPlaylist(null)} />}
    </div>
  )
}

/** Link colado → aula no fim de um curso. */
export function GuardarLink({ link, fechar }: { link: string; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const [cursos, setCursos] = useState<{ id: string; titulo: string }[] | null>(null)
  const [d, setD] = useState({ curso: '', titulo: '' })
  useEffect(() => { cursosParaGuardar().then(c => { setCursos(c); setD(x => ({ ...x, curso: c[0]?.id ?? '' })) }).catch(() => setCursos([])) }, [])
  const yt = Boolean(idDoYoutube(link))
  return (
    <Dialogo titulo="Guardar como aula" fechar={fechar}>
      {cursos?.length === 0 ? <p>Crie um curso primeiro: no “…”, Novo curso.</p>
        : <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(async () => {
          const r = await salvarAula({ curso_id: d.curso, modulo_id: '', titulo: d.titulo, texto: '', requisitos: [], link, professor: '', duracaoMin: null })
          if (r.id) { router.push(`/estudos/aula/${r.id}`); fechar() }
          return r
        }, 'Aula criada.') }}>
          <p className="es-dica es-link">{link}</p>
          <Campo nome={yt ? 'Nome (em branco, vem do YouTube)' : 'Nome da aula'}><input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} maxLength={300} required={!yt} autoFocus /></Campo>
          <Campo nome="Curso"><select value={d.curso} disabled={!cursos} onChange={e => setD({ ...d, curso: e.target.value })}>{cursos?.map(c => <option key={c.id} value={c.id}>{c.titulo}</option>)}</select></Campo>
          <button className="btn-t" disabled={ocupado || !d.curso}>Criar a aula</button>
        </form>}
    </Dialogo>
  )
}

// ---------- peças ----------
export const Volta = ({ ir, children }: { ir: string; children: React.ReactNode }) => <Link href={ir} className="es-volta"><ChevronLeft size={19} />{children}</Link>
export const Barra = ({ pct }: { pct: number }) => <span className="barra-t"><i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></span>
export const Seta = () => <ChevronDown size={20} className="seta" />
/** Barras com nome e número: acertos por tema. */
export function Barras({ linhas }: { linhas: { nome: string; pct: number; n?: string }[] }) {
  return <div className="es-temas">{linhas.map(l => <div key={l.nome}><span>{l.nome}</span><Barra pct={l.pct} /><b>{l.n ?? `${l.pct}%`}</b></div>)}</div>
}

/** Uma aula na lista: bolinha de concluída, nome e duração. A atual (ou a próxima) leva a cor do curso. */
export function LinhaAula({ a, n, agora, feita = Boolean(a.concluida_em) }: { a: AulaLista; n: number; agora: boolean; feita?: boolean }) {
  return <Link href={`/estudos/aula/${a.id}`} className={`es-au${agora ? ' es-agora' : ''}`} aria-current={agora ? 'true' : undefined}>
    <span className={`es-bola${feita ? ' ok' : ''}`}>{feita ? <Check size={14} strokeWidth={3.4} aria-label="Concluída" /> : agora ? <Play size={10} fill="currentColor" /> : null}</span>
    <span className="n">{n}. {a.titulo}</span><small>{a.dur ? durTxt(a.dur) : a.midia === 'leitura' ? 'leitura' : ''}</small></Link>
}

/** A faixa do curso, igual nas três abas: nome, progresso, continuar e o "…". */
export function CabecaCurso({ c, aba, editar }: { c: CursoCompleto; aba: 'aulas' | 'simulados' | 'caderno'; editar?: { ligado: boolean; trocar: () => void } }) {
  const { curso, aulas } = c
  const { rodar } = useRodar()
  const router = useRouter()
  const [dlg, setDlg] = useState(false)
  const p = progresso(aulas), prox = proximaAula(aulas), total = aulas.reduce((t, a) => t + a.dur, 0), base = `/estudos/curso/${curso.id}`
  const excluir = () => confirm(`Excluir o curso "${curso.titulo}" com todas as aulas, notas e o progresso? Não dá para desfazer.`)
    && rodar(() => apagarCurso(curso.id), 'Curso excluído.', () => router.push('/estudos/cursos'))
  return <>
    <header className="es-faixa">
      <div className="es-topo"><Volta ir="/estudos/cursos">Cursos</Volta><Menu rotulo="Opções do curso" itens={[
        editar ? { nome: editar.ligado ? 'Sair da edição' : 'Editar aulas e ordem', icone: Pencil, fazer: editar.trocar } : { nome: 'Editar aulas e ordem', icone: Pencil, ir: `${base}?editar=1` },
        { nome: 'Nome e descrição', icone: PenLine, fazer: () => setDlg(true) },
        ...(curso.origem && /^https?:/.test(curso.origem) ? [{ nome: 'Abrir a origem', icone: ExternalLink, ir: curso.origem, fora: true }] : []),
        { nome: 'Excluir curso', icone: Trash2, fazer: excluir },
      ]} /></div>
      <h1 className={`titulo${tamanhoNome(curso.titulo)}`}>{curso.titulo}</h1>
      <div className="rod">
        <p>{curso.descricao && <span className="desc">{curso.descricao}</span>}{aulas.length.toLocaleString('pt-BR')} {aulas.length === 1 ? 'aula' : 'aulas'}{total ? `, ${total < 36000 ? durTxt(total) : horasTxt(total)} de vídeo` : ''}</p>
        {aulas.length > 0 && <div className="an"><p><span>{p.feitas} de {p.total}</span><span>{p.pct}%</span></p><Barra pct={p.pct} /></div>}
        {prox && <Link className="btn-t" href={`/estudos/aula/${prox.id}`}><Play size={18} fill="currentColor" />{p.feitas ? 'Continuar' : 'Começar'}</Link>}
      </div>
    </header>
    <nav className="es-seg es-abas-curso" aria-label="Partes do curso">
      <Link href={base} aria-current={aba === 'aulas' ? 'page' : undefined}>Aulas</Link>
      <Link href={`${base}/simulados`} aria-current={aba === 'simulados' ? 'page' : undefined}>Simulados</Link>
      <Link href={`${base}/caderno`} aria-current={aba === 'caderno' ? 'page' : undefined}>Caderno do curso</Link>
    </nav>
    {dlg && <EditarCurso curso={curso} fechar={() => setDlg(false)} />}
  </>
}

// ---------- diálogos ----------
/** Um botão só para curso novo, com os quatro caminhos. */
export function NovoCurso({ link: inicial = '', fechar }: { link?: string; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const [modo, setModo] = useState<null | 'playlist' | 'mao'>(inicial ? 'playlist' : null)
  const [link, setLink] = useState(inicial)
  const [d, setD] = useState({ titulo: '', descricao: '', tipo: 'videoaulas', idioma: 'en' })
  const abrir = async (r: { erro?: string; id?: string }) => { if (r.id) { router.push(`/estudos/curso/${r.id}`); fechar() } return r }
  return (
    <Dialogo titulo="Novo curso" fechar={fechar}>
      {!modo && <div className="es-caminhos">
        <button onClick={() => setModo('playlist')}><ListVideo size={24} /><b>Playlist do YouTube</b><small>Cada vídeo vira uma aula</small></button>
        <Link href="/estudos/ponte#canais" onClick={fechar}><Send size={24} /><b>Canal do Telegram</b><small>Pela ponte do PC</small></Link>
        <Link href="/estudos/importar" onClick={fechar}><FileUp size={24} /><b>Importar do Trilhas</b><small>Com notas e progresso</small></Link>
        <button onClick={() => setModo('mao')}><PenLine size={24} /><b>À mão</b><small>Livro, idioma ou aulas soltas</small></button>
      </div>}
      {modo === 'playlist' && <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(async () => abrir(await cursoDaPlaylist(link)), 'Curso montado com as aulas da playlist.') }}>
        <Campo nome="Link da playlist"><input value={link} onChange={e => setLink(e.target.value)} placeholder="https://www.youtube.com/playlist?list=…" autoFocus required /></Campo>
        <p className="es-dica">A playlist precisa ser pública ou não listada.</p>
        <div className="lin"><button className="btn-t" disabled={ocupado}>{ocupado ? 'Montando…' : 'Montar o curso'}</button><button type="button" className="btn-t cont" onClick={() => setModo(null)}>Voltar</button></div>
      </form>}
      {modo === 'mao' && <form className="es-form" onSubmit={e => { e.preventDefault(); rodar(async () => abrir(await salvarCurso(d)), 'Curso criado.') }}>
        <FormCurso d={d} setD={setD} />
        <div className="lin"><button className="btn-t" disabled={ocupado}>Criar o curso</button><button type="button" className="btn-t cont" onClick={() => setModo(null)}>Voltar</button></div>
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
          <p className="es-dica">Com link do YouTube, o título e a duração vêm sozinhos se ficarem em branco.</p>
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
        <div className="es-seg" role="group" aria-label="Tipo">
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
