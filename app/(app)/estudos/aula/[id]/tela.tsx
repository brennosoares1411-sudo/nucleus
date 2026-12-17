'use client'
// Estudos · a aula: faixa grafite com o anel de progresso, o vídeo (ou a fonte), as abas e a lista do curso ao lado.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookOpen, Check, ChevronLeft, ExternalLink, FileText, Headphones, Link2, Pencil, Play, Plus, Send, Trash2 } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { duracaoAula, durTxt, faltaAntes, progresso, relogio, TIPOS_FONTE, type Fonte } from '@/lib/estudos'
import { idDoYoutube } from '@/lib/youtube'
import type { CursoCompleto } from '../../dados'
import { FormAula, FormFonte, Logo, estiloH } from '../../comum'
import { abrirCurso, apagarParte, concluirAula } from '../../acoes'
import { PlayerYoutube } from './player'

const ICONE = { youtube: Play, telegram: Send, pdf: FileText, audio: Headphones, link: Link2, livro: BookOpen }

export function TelaAula({ curso, fases, modulos, aulas, aulaId }: CursoCompleto & { aulaId: string }) {
  const { rodar } = useRodar()
  const router = useRouter()
  const i = aulas.findIndex(a => a.id === aulaId)
  const aula = aulas[i], ant = aulas[i - 1], prox = aulas[i + 1]
  const [fonteId, setFonteId] = useState<string | null>(aula.fonte_id && aula.fontes.some(f => f.id === aula.fonte_id) ? aula.fonte_id : aula.fontes[0]?.id ?? null)
  const fonte = aula.fontes.find(f => f.id === fonteId) ?? null
  const [aba, setAba] = useState<'visao' | 'fontes'>('visao')
  const [dlg, setDlg] = useState<null | 'aula' | 'fonte'>(null)
  const [tempo, setTempo] = useState(aula.posicao)
  const [vel, setVel] = useState(1)
  const [feita, setFeita] = useState(Boolean(aula.concluida_em))
  const prog = progresso(aulas.map(a => a.id === aulaId ? { concluida_em: feita ? 'x' : null } : a))
  const falta = faltaAntes(aula, aulas)
  const modulo = modulos.find(m => m.id === aula.modulo_id)
  const fase = modulo?.fase_id ? fases.find(f => f.id === modulo.fase_id) : null
  const dur = duracaoAula(aula)

  useEffect(() => { abrirCurso(curso.id) }, [curso.id])

  const concluir = (v: boolean, seguir = false) => {
    setFeita(v)
    rodar(() => concluirAula(aula.id, v), undefined, () => { if (seguir && prox) router.push(`/estudos/aula/${prox.id}`) })
  }
  const aoFim = () => { if (!feita) { setFeita(true); rodar(() => concluirAula(aula.id, true), 'Aula concluída') } }
  const guardar = (t: number) => {
    fetch('/api/estudos/posicao', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aula: aula.id, segundos: Math.floor(t), fonte_id: fonte?.id ?? null }) }).catch(() => {})
  }
  // A posição vem do banco na hora (a página pode ter vindo do cache do aparelho, com a posição de antes).
  const lerInicio = async () => {
    const r = await fetch(`/api/estudos/posicao?aula=${aula.id}`, { cache: 'no-store' }).then(x => x.ok ? x.json() : null).catch(() => null) as { posicao: number; fonte_id: string | null } | null
    const p = r ?? { posicao: aula.posicao, fonte_id: aula.fonte_id }
    return !p.fonte_id || p.fonte_id === fonte?.id ? p.posicao : 0
  }
  const apagarFonte = (f: Fonte) => {
    if (!confirm(`Tirar a fonte "${f.titulo || f.professor || TIPOS_FONTE[f.tipo]}"?`)) return
    rodar(() => apagarParte('estudos_fontes', f.id), 'Fonte tirada', () => { if (f.id === fonteId) setFonteId(aula.fontes.find(x => x.id !== f.id)?.id ?? null) })
  }

  const grupos: { titulo: string | null; aulas: typeof aulas }[] = []
  for (const a of aulas) {
    const t = modulos.find(m => m.id === a.modulo_id)?.titulo ?? null
    if (grupos.at(-1)?.titulo === t && grupos.length) grupos.at(-1)!.aulas.push(a)
    else grupos.push({ titulo: t, aulas: [a] })
  }
  const nome = (f: Fonte) => f.professor || f.titulo || TIPOS_FONTE[f.tipo]

  return (
    <main className="es" data-faixa="estudos" style={estiloH(curso.matiz)}>
      <header className="es-aula-topo">
        <Logo /><span className="sep" />
        <Link className="curso" href={`/estudos/curso/${curso.id}`}>{curso.titulo}</Link>
        <span className="dir"><span className="es-anel" style={{ '--p': prog.pct } as React.CSSProperties} aria-hidden />{prog.feitas} de {prog.total}</span>
      </header>
      <div className="es-aula">
        <section>
          <Midia fonte={fonte} lerInicio={lerInicio} aoTempo={setTempo} aoVel={setVel} aoGuardar={guardar} aoFim={aoFim} />
          {falta.length > 0 && <div className="es-aviso">Antes desta, o curso pede: {falta.map((a, k) => <span key={a.id}>{k ? ', ' : ''}<Link href={`/estudos/aula/${a.id}`}>{a.titulo}</Link></span>)}.</div>}
          <div className="es-ferr">
            {fonte?.tipo === 'youtube' && <span className="tempo">{relogio(tempo)}{dur ? ` / ${relogio(dur)}` : ''} · {vel}×</span>}
            {aula.fontes.length > 1 && <span className="muted">Fonte: {aula.fontes.map(f => <button key={f.id} className="btn-t cont peq" style={{ marginLeft: 6 }} aria-pressed={f.id === fonteId} onClick={() => setFonteId(f.id)}>{nome(f)}</button>)}</span>}
            <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
              {feita
                ? <button className="btn-t cont peq" onClick={() => concluir(false)}><Check size={16} />Concluída · desfazer</button>
                : <button className="btn-t peq" onClick={() => concluir(true, true)}><Check size={16} />{prox ? 'Concluir e seguir' : 'Concluir'}</button>}
            </span>
          </div>
          <div className="es-tabs">
            <button aria-pressed={aba === 'visao'} onClick={() => setAba('visao')}>Visão geral</button>
            <button aria-pressed={aba === 'fontes'} onClick={() => setAba('fontes')}>Fontes ({aula.fontes.length})</button>
          </div>
          {aba === 'visao' ? (
            <div className="es-tab">
              <h2>{aula.titulo}</h2>
              <div className="es-meta">
                <div><span>Fase</span><b>{fase?.titulo ?? '—'}</b></div>
                <div><span>Módulo</span><b>{modulo?.titulo ?? '—'}</b></div>
                <div><span>Aula</span><b>{i + 1} de {aulas.length}</b></div>
                <div><span>Duração</span><b>{dur ? durTxt(dur) : '—'}</b></div>
              </div>
              {aula.texto ? <div className="es-texto">{aula.texto}</div> : <p className="muted">Sem texto nesta aula.</p>}
              <p style={{ marginTop: 24 }}><button className="btn-t cont peq" onClick={() => setDlg('aula')}><Pencil size={15} />Editar aula</button></p>
            </div>
          ) : (
            <div className="es-tab">
              <h2>Fontes</h2>
              {aula.fontes.length === 0 && <p className="muted">Nenhuma fonte ainda. Ponha um vídeo, um PDF, um link ou um livro.</p>}
              {aula.fontes.map(f => {
                const I = ICONE[f.tipo] ?? Link2
                return (
                  <div key={f.id} style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid var(--t-linha2)' }}>
                    <button className="es-vid" aria-pressed={f.id === fonteId} onClick={() => setFonteId(f.id)}>
                      <I size={18} /><span>{nome(f)}<br /><small>{TIPOS_FONTE[f.tipo]}{f.titulo && f.professor ? ` · ${f.titulo}` : ''}{f.paginas ? ` · p. ${f.paginas}` : ''}</small></span>
                      {f.duracao ? <em>{durTxt(f.duracao)}</em> : null}
                    </button>
                    <button className="btn-ic" aria-label="Tirar fonte" onClick={() => apagarFonte(f)}><Trash2 size={16} /></button>
                  </div>
                )
              })}
              <p style={{ marginTop: 20 }}><button className="btn-t cont peq" onClick={() => setDlg('fonte')}><Plus size={15} />Outra fonte</button></p>
            </div>
          )}
        </section>
        <aside className="es-lista">
          <div className="cab"><b>Conteúdo do curso</b><div className="muted" style={{ fontSize: 14 }}>{prog.feitas} de {prog.total} · {prog.pct}%</div></div>
          <div className="rol">
            {grupos.map((g, k) => (
              <div key={k}>
                {g.titulo && <div className="gr">{g.titulo}</div>}
                {g.aulas.map(a => {
                  const ok = a.id === aulaId ? feita : Boolean(a.concluida_em), d = duracaoAula(a)
                  return (
                    <Link key={a.id} href={`/estudos/aula/${a.id}`} className={`es-li${a.id === aulaId ? ' atual' : ''}${ok ? ' feita' : ''}`} aria-current={a.id === aulaId ? 'page' : undefined}>
                      <span className="cx">{ok && <Check size={13} strokeWidth={3} />}</span>
                      <span>{aulas.indexOf(a) + 1}. {a.titulo}{d ? <small><Play size={12} />{durTxt(d)}</small> : null}</span>
                    </Link>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="rod">
            {ant ? <Link className="btn-t cont peq" href={`/estudos/aula/${ant.id}`}><ChevronLeft size={16} />Anterior</Link> : <span />}
            {prox ? <Link className="btn-t peq" href={`/estudos/aula/${prox.id}`}>Próxima</Link> : <Link className="btn-t peq" href={`/estudos/curso/${curso.id}`}>Voltar ao curso</Link>}
          </div>
        </aside>
      </div>
      {dlg === 'aula' && <FormAula cursoId={curso.id} modulos={modulos.map(m => ({ id: m.id, titulo: m.titulo }))} aulas={aulas.filter(a => a.id !== aulaId).map(a => ({ id: a.id, titulo: a.titulo }))}
        aula={{ id: aula.id, titulo: aula.titulo, texto: aula.texto, modulo_id: aula.modulo_id, requisitos: aula.requisitos }} fechar={() => setDlg(null)} />}
      {dlg === 'fonte' && <FormFonte aulaId={aula.id} fechar={() => setDlg(null)} />}
    </main>
  )
}

/** A área de cima: o player do YouTube ou a fonte que a aula tiver. */
function Midia({ fonte, lerInicio, aoTempo, aoVel, aoGuardar, aoFim }: { fonte: Fonte | null; lerInicio: () => Promise<number>; aoTempo: (t: number) => void; aoVel: (v: number) => void; aoGuardar: (t: number) => void; aoFim: () => void }) {
  if (!fonte) return <div className="es-video"><div className="es-sem-video"><div><b>Esta aula ainda não tem fonte</b><p>Ponha um vídeo, PDF ou link na aba Fontes.</p></div></div></div>
  const vid = fonte.tipo === 'youtube' ? (fonte.ref || idDoYoutube(fonte.url ?? '')) : null
  if (vid) return <PlayerYoutube key={vid} videoId={vid} lerInicio={lerInicio} duracao={fonte.duracao ?? 0} incorporavel={fonte.titulo !== 'sem incorporar'} aoTempo={aoTempo} aoVel={aoVel} aoGuardar={aoGuardar} aoFim={aoFim} />
  if (fonte.tipo === 'audio' && fonte.url) return <div className="es-video" style={{ aspectRatio: 'auto', padding: 24, display: 'grid', placeItems: 'center' }}><audio controls src={fonte.url} style={{ width: '100%', maxWidth: 640, position: 'static', height: 54 }} /></div>
  const textos: Record<string, [string, string]> = {
    telegram: ['Esta aula está no Telegram', 'Abra no Telegram. A ponte com o seu PC, para tocar aqui, vem depois.'],
    pdf: ['Esta aula é um PDF', 'Abre numa aba nova. O leitor dentro do Nucleus vem depois.'],
    link: ['Esta aula é uma página', 'Abre numa aba nova.'],
    livro: [fonte.titulo || 'Livro', fonte.paginas ? `Páginas ${fonte.paginas}.` : 'Leia no livro e volte para concluir.'],
    youtube: ['Link do YouTube sem vídeo', 'Confira o link na aba Fontes.'],
  }
  const [t, p] = textos[fonte.tipo] ?? textos.link
  return (
    <div className="es-video"><div className="es-sem-video"><div>
      <b>{t}</b><p>{p}</p>
      {fonte.url && <a className="btn-t claro" href={fonte.url} target="_blank" rel="noreferrer"><ExternalLink size={16} />{fonte.tipo === 'telegram' ? 'Abrir no Telegram' : 'Abrir'}</a>}
    </div></div></div>
  )
}
