'use client'
// Estudos · a aula: faixa grafite com o anel de progresso, o vídeo (ou a fonte), as abas e a lista do curso ao lado.
// E2: anotar no minuto (tecla N, que pausa; botão do polegar no iPhone), palavras, "o que é isso?" e o Gemini a pedido.
// E4: PDF dentro da aula, com grifos; o arquivo vai do aparelho direto para o bucket "estudos".
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { BookOpen, Check, ChevronLeft, ExternalLink, FileText, FileX, Headphones, Link2, Pencil, Play, Plus, Search, Send, Sparkles, Trash2, Upload, Volume2, Languages, ListChecks } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { duracaoAula, durTxt, faltaAntes, progresso, relogio, TIPOS_FONTE, type Fonte } from '@/lib/estudos'
import type { Resumo } from '@/lib/wikipedia'
import { idDoYoutube } from '@/lib/youtube'
import type { AulaInteira, CursoCompleto, FonteAberta, GrifosDaAula, Nota, NotasDaAula, Palavra } from '../../dados'
import { emOrdemDeLeitura, type Grifo } from '@/lib/estudos-grifos'
import { FormAula, FormFonte, Logo, estiloH } from '../../comum'
import { abrirCurso, apagarParte, concluirAula } from '../../acoes'
import { virarTarefa } from '../../acoes-hoje'
import { apagarNota, apagarPalavra, iaExplicar, iaResumirNotas, iaResumirVideo, oQueE, salvarNota, salvarPalavra } from '../../acoes-notas'
import { anexarPdf, apagarGrifo, guardarPagina, iaExplicarGrifo, iaQuestoes, prepararEnvio, salvarGrifo, tirarPdf } from '../../acoes-pdf'
import { PlayerYoutube, type Controle } from './player'
import { LeitorPdf, type ControlePdf } from './leitor'
import { PlayerVideo } from './player-video'
import { naPonte, type Ponte } from '@/lib/estudos-ponte'
import { TEXTO_ESTADO, useEstadoPonte } from '../../ponte-estado'

const ICONE = { youtube: Play, telegram: Send, pdf: FileText, audio: Headphones, link: Link2, livro: BookOpen }
const VOZ: Record<string, string> = { en: 'en-US', es: 'es-ES', fr: 'fr-FR' }
const FALTA_0032 = 'Para anotar, falta rodar a migração 0032_estudos_notas.sql no Supabase.'
const FALTA_0034 = 'Para ler PDF aqui, falta rodar a migração 0034_estudos_pdf.sql no Supabase.'
const MAX_PDF = 50 * 1024 * 1024
type Aba = 'visao' | 'notas' | 'palavras' | 'grifos' | 'fontes'
const nomeFonte = (f: Fonte) => f.professor || f.titulo || TIPOS_FONTE[f.tipo]
const arquivoDoPc = (ref: string | null) => ref && !ref.startsWith('repo:') ? ref.split(/[\\/]/).pop() ?? ref : null
type Escrita = { segundo: number | null; retomar: boolean }

export function TelaAula({ curso, fases, modulos, aulas, aula, pronto, notas, palavras, pdfPronto, grifos: grifosIniciais, abrirPdf, pedido, ponte }: CursoCompleto & NotasDaAula & GrifosDaAula & { aula: AulaInteira; ponte: Ponte | null; abrirPdf: { fonte: string; pagina: number | null } | null; pedido: number | null }) {
  const { rodar, avisar } = useRodar()
  const router = useRouter()
  const aulaId = aula.id
  const i = aulas.findIndex(a => a.id === aulaId)
  const ant = aulas[i - 1], prox = aulas[i + 1]
  const [fonteId, setFonteId] = useState<string | null>(abrirPdf?.fonte ?? (aula.fonte_id && aula.fontes.some(f => f.id === aula.fonte_id) ? aula.fonte_id : aula.fontes[0]?.id ?? null))
  const fonte = aula.fontes.find(f => f.id === fonteId) ?? null
  const [aba, setAba] = useState<Aba>(abrirPdf ? 'grifos' : pedido != null && notas.length ? 'notas' : 'visao')
  const [grifos, setGrifos] = useState(grifosIniciais)
  const grifosRef = useRef(grifos)
  grifosRef.current = grifos
  const [enviando, setEnviando] = useState<string | null>(null)
  const leitor = useRef<ControlePdf | null>(null)
  const paginaPedida = useRef<number | null>(abrirPdf?.pagina ?? null)
  const [dlg, setDlg] = useState<null | 'aula' | 'fonte'>(null)
  const [tempo, setTempo] = useState(aula.posicao)
  const [vel, setVel] = useState(1)
  const [feita, setFeita] = useState(Boolean(aula.concluida_em))
  const [escrita, setEscrita] = useState<Escrita | null>(null)
  const [novaPalavra, setNovaPalavra] = useState<Escrita | null>(null)
  const [rascunho, setRascunho] = useState<{ titulo: string; texto: string } | null>(null)
  const [wiki, setWiki] = useState<{ termo: string; r: Resumo | null } | null>(null)
  const [pensando, setPensando] = useState<string | null>(null)
  const controle = useRef<Controle | null>(null)
  const pedidoRef = useRef<number | null>(pedido)
  const prog = progresso(aulas.map(a => a.id === aulaId ? { concluida_em: feita ? 'x' : null } : a))
  const falta = faltaAntes(aula, aulas)
  const modulo = modulos.find(m => m.id === aula.modulo_id)
  const fase = modulo?.fase_id ? fases.find(f => f.id === modulo.fase_id) : null
  const dur = duracaoAula(aula)
  const ehVideo = fonte?.tipo === 'youtube'
  const minhas = notas.filter(n => !n.da_ia)

  useEffect(() => { abrirCurso(curso.id) }, [curso.id])

  const concluir = (v: boolean, seguir = false) => {
    setFeita(v)
    rodar(() => concluirAula(aula.id, v), undefined, () => { if (seguir && prox) router.push(`/estudos/aula/${prox.id}`) })
  }
  const aoFim = () => { if (!feita) { setFeita(true); rodar(() => concluirAula(aula.id, true), 'Aula concluída') } }
  const guardar = (t: number) => {
    fetch('/api/estudos/posicao', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aula: aula.id, segundos: Math.floor(t), fonte_id: fonte?.id ?? null }) }).catch(() => {})
  }
  // A posição vem do banco na hora (a página pode ter vindo do cache do aparelho). Um pedido (nota, ?t=) passa na frente.
  const lerInicio = async () => {
    if (pedidoRef.current != null) { const p = pedidoRef.current; pedidoRef.current = null; return p }
    const r = await fetch(`/api/estudos/posicao?aula=${aula.id}`, { cache: 'no-store' }).then(x => x.ok ? x.json() : null).catch(() => null) as { posicao: number; fonte_id: string | null } | null
    const p = r ?? { posicao: aula.posicao, fonte_id: aula.fonte_id }
    return !p.fonte_id || p.fonte_id === fonte?.id ? p.posicao : 0
  }
  const apagarFonte = (f: Fonte) => {
    if (!confirm(`Tirar a fonte "${f.titulo || f.professor || TIPOS_FONTE[f.tipo]}"?`)) return
    rodar(() => apagarParte('estudos_fontes', f.id), 'Fonte tirada', () => { if (f.id === fonteId) setFonteId(aula.fontes.find(x => x.id !== f.id)?.id ?? null) })
  }

  // ---------- PDF ----------
  /** Envia o PDF do aparelho direto ao Storage (link de uso único) e põe na fonte (ou cria a fonte). */
  const enviarPdf = async (arq: File | undefined, fonte?: FonteAberta) => {
    if (!arq) return
    if (!pdfPronto) return avisar(FALTA_0034)
    if (!/pdf$/i.test(arq.type) && !/\.pdf$/i.test(arq.name)) return avisar('Escolha um arquivo PDF.')
    if (arq.size > MAX_PDF) return avisar('PDF grande demais: o plano grátis aceita até 50 MB por arquivo.')
    setEnviando(fonte?.id ?? 'novo')
    try {
      const p = await prepararEnvio()
      if (p.erro || !('caminho' in p)) throw new Error(p.erro ?? 'Não deu para enviar agora.')
      const banco = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)
      const { error } = await banco.storage.from('estudos').uploadToSignedUrl(p.caminho, p.token, arq, { contentType: 'application/pdf' })
      if (error) throw new Error(`O envio falhou: ${error.message}`)
      const r = await anexarPdf({ caminho: p.caminho, fonte_id: fonte?.id, aula_id: aula.id, titulo: arq.name.replace(/\.pdf$/i, '') })
      if (r.erro) throw new Error(r.erro)
      avisar('PDF enviado')
      if (r.id) setFonteId(r.id)
    } catch (e) { avisar((e as Error).message) } finally { setEnviando(null) }
  }
  const criarGrifo = (fonteDoGrifo: string) => (g: Pick<Grifo, 'pagina' | 'cor' | 'rects' | 'texto' | 'comentario'>) => {
    const novo: Grifo = { ...g, id: crypto.randomUUID(), aula_id: aula.id, fonte_id: fonteDoGrifo, criado_em: new Date().toISOString() }
    setGrifos(x => [...x, novo])
    salvarGrifo({ ...novo, novo: true }).then(r => { if (r.erro) { avisar(r.erro); setGrifos(x => x.filter(y => y.id !== novo.id)) } })
    return novo.id
  }
  const mudarGrifo = (id: string, d: Partial<Pick<Grifo, 'cor' | 'comentario'>>) => {
    const g = grifosRef.current.find(x => x.id === id)
    if (!g) return
    const novo = { ...g, ...d }
    setGrifos(x => x.map(y => y.id === id ? novo : y))
    salvarGrifo({ ...novo, novo: false }).then(r => { if (r.erro) avisar(r.erro) })
  }
  const tirarGrifo = (id: string) => {
    const g = grifosRef.current.find(x => x.id === id)
    setGrifos(x => x.filter(y => y.id !== id))
    apagarGrifo(id).then(r => { if (r.erro) { avisar(r.erro); if (g) setGrifos(x => [...x, g]) } })
  }
  const explicarGrifo = (g: Grifo) => g.texto.trim()
    ? pedirIA('Explicação do grifo', () => iaExplicarGrifo(aula.id, g.id))
    : avisar('Grifo de área não tem texto para a IA ler. Escreva no comentário o que está ali, ou grife o texto.')
  /** Leva ao grifo: troca para o PDF dele e vai à página. */
  const irAoGrifo = (g: Grifo) => {
    if (g.fonte_id !== fonteId) { paginaPedida.current = g.pagina; setFonteId(g.fonte_id) }
    else leitor.current?.irPara(g.pagina)
    document.querySelector('.es-pdf, .es-video')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const paginaInicial = (f: FonteAberta) => {
    const pedida = paginaPedida.current
    paginaPedida.current = null
    if (pedida) return pedida
    const local = typeof localStorage !== 'undefined' ? Number(localStorage.getItem(`es-pdf:${f.id}`)) : 0
    return local || f.ultima_pagina || 1
  }
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const mudouPagina = (f: FonteAberta) => (n: number) => {
    try { localStorage.setItem(`es-pdf:${f.id}`, String(n)) } catch {}
    clearTimeout(espera.current)
    espera.current = setTimeout(() => { if (pdfPronto) guardarPagina(f.id, n) }, 1500)
  }
  const pdf = { pronto: pdfPronto, enviando, enviar: enviarPdf, grifos, controle: leitor, inicial: paginaInicial, aoPagina: mudouPagina, aoCriar: criarGrifo, aoMudar: mudarGrifo, aoApagar: tirarGrifo,
    aoExplicar: (g: Grifo) => g.texto.trim() ? iaExplicarGrifo(aula.id, g.id) : Promise.resolve({ erro: 'Grifo de área não tem texto para a IA ler. Escreva no comentário o que está ali, ou grife o texto.' }),
    aoGuardarNota: async (t: string) => { const r: { erro?: string } = await salvarNota({ aula_id: aula.id, texto: t, da_ia: true }); avisar(r.erro ?? 'Guardado nas notas'); return !r.erro } }

  // Minuto do vídeo agora (nulo se a aula não é vídeo ou o player ainda não abriu).
  const agora = () => ehVideo && controle.current ? Math.floor(controle.current.tempo()) : null
  const pausarParaEscrever = (): Escrita => {
    const retomar = Boolean(controle.current?.tocando())
    controle.current?.pausar()
    return { segundo: agora(), retomar }
  }
  const sairDaTelaCheia = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) } // a caixa de escrever fica fora do vídeo
  const abrirNota = () => { if (!pronto) return avisar(FALTA_0032); sairDaTelaCheia(); setEscrita(e => e ?? pausarParaEscrever()) }
  const abrirPalavra = () => { if (!pronto) return avisar(FALTA_0032); sairDaTelaCheia(); setAba('palavras'); setNovaPalavra(e => e ?? pausarParaEscrever()) }
  const fecharEscrita = (e: Escrita | null) => { if (e?.retomar) controle.current?.tocar() }

  /** Volta ao minuto de uma nota ou palavra (trocando de professor se for de outro vídeo). */
  const irPara = (x: { segundo: number | null; fonte_id: string | null }, antes = 0) => {
    if (x.segundo == null) return
    const s = Math.max(0, x.segundo - antes)
    if (x.fonte_id && x.fonte_id !== fonteId && aula.fontes.some(f => f.id === x.fonte_id)) { pedidoRef.current = s; setFonteId(x.fonte_id) }
    else if (controle.current) controle.current.irPara(s)
    else pedidoRef.current = s
    document.querySelector('.es-video')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Tecla N: anotar neste minuto (o vídeo pausa).
  const abrirNotaRef = useRef(abrirNota)
  abrirNotaRef.current = abrirNota
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'n') return
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable], dialog')) return
      e.preventDefault(); abrirNotaRef.current()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  const pedirIA = async (titulo: string, f: () => Promise<{ erro?: string; texto?: string }>) => {
    setPensando(titulo); setRascunho(null)
    const r = await f().catch(e => ({ erro: (e as Error).message, texto: undefined }))
    setPensando(null)
    if (r.erro || !r.texto) return avisar(r.erro ?? 'O Gemini não respondeu.')
    setRascunho({ titulo, texto: r.texto })
  }
  const selecionado = () => (typeof window !== 'undefined' ? window.getSelection()?.toString() ?? '' : '').trim().slice(0, 200)
  const perguntarWiki = async () => {
    const termo = selecionado() || prompt('O que você quer saber? (dica: selecione uma palavra numa nota antes)')?.trim() || ''
    if (!termo) return
    setPensando('Wikipedia')
    const r = await oQueE(termo)
    setPensando(null)
    if (r.erro) return avisar(r.erro)
    setWiki({ termo, r: r.resumo ?? null })
  }

  const grupos: { titulo: string | null; aulas: typeof aulas }[] = []
  for (const a of aulas) {
    const t = modulos.find(m => m.id === a.modulo_id)?.titulo ?? null
    if (grupos.at(-1)?.titulo === t && grupos.length) grupos.at(-1)!.aulas.push(a)
    else grupos.push({ titulo: t, aulas: [a] })
  }
  const nome = nomeFonte
  const pdfs = aula.fontes.filter(f => f.tipo === 'pdf')
  const noMinuto = [...notas].sort((a, b) => (a.segundo ?? -1) - (b.segundo ?? -1) || a.criado_em.localeCompare(b.criado_em))
  const semSelecao = { onMouseDown: (e: React.MouseEvent) => e.preventDefault() } // o clique não apaga o texto selecionado

  return (
    <main className="es" data-faixa="estudos" style={estiloH(curso.matiz)}>
      <header className="es-aula-topo">
        <Logo /><span className="sep" />
        <Link className="curso" href={`/estudos/curso/${curso.id}`}>{curso.titulo}</Link>
        <span className="dir"><span className="es-anel" style={{ '--p': prog.pct } as React.CSSProperties} aria-hidden />{prog.feitas} de {prog.total}</span>
      </header>
      <div className="es-aula">
        <section>
          <Midia key={fonte?.id} fonte={fonte} ponte={ponte} pdf={pdf} lerInicio={lerInicio} controle={controle} aoTempo={setTempo} aoVel={setVel} aoGuardar={guardar} aoFim={aoFim} />
          {falta.length > 0 && <div className="es-aviso">Antes desta, o curso pede: {falta.map((a, k) => <span key={a.id}>{k ? ', ' : ''}<Link href={`/estudos/aula/${a.id}`}>{a.titulo}</Link></span>)}.</div>}
          <div className="es-ferr">
            <button className="btn-t cont peq" onClick={abrirNota} title="Tecla N"><Pencil size={15} />Anotar aqui</button>
            <button className="btn-t cont peq" onClick={abrirPalavra}><Languages size={15} />Palavra</button>
            <button className="btn-t cont peq" {...semSelecao} onClick={perguntarWiki} title="Selecione um termo numa nota e toque aqui"><Search size={15} />O que é isso?</button>
            {ehVideo && <span className="tempo">{relogio(tempo)}{dur ? ` / ${relogio(dur)}` : ''} · {vel}×</span>}
            {aula.fontes.length > 1 && <span className="muted">Fonte: {aula.fontes.map(f => <button key={f.id} className="btn-t cont peq" style={{ marginLeft: 6 }} aria-pressed={f.id === fonteId} onClick={() => setFonteId(f.id)}>{nome(f)}</button>)}</span>}
            <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
              {!feita && <button className="btn-t cont peq" title="Vira uma tarefa de hoje; concluir a aula conclui a tarefa" onClick={() => rodar(() => virarTarefa(aula.id), 'Virou tarefa de hoje')}><ListChecks size={15} />Virar tarefa</button>}
              {feita
                ? <button className="btn-t cont peq" onClick={() => concluir(false)}><Check size={16} />Concluída · desfazer</button>
                : <button className="btn-t peq" onClick={() => concluir(true, true)}><Check size={16} />{prox ? 'Concluir e seguir' : 'Concluir'}</button>}
            </span>
          </div>
          {escrita && <Escrever escrita={escrita} fechar={() => { fecharEscrita(escrita); setEscrita(null) }}
            salvar={t => rodar(() => salvarNota({ aula_id: aula.id, texto: t, segundo: escrita.segundo, fonte_id: escrita.segundo != null ? fonte?.id : null }), 'Nota guardada', () => { fecharEscrita(escrita); setEscrita(null) })} />}
          {pensando && <div className="es-rascunho"><span className="rot"><Sparkles size={14} />{pensando}…</span>{pensando === 'Resumo do vídeo' ? 'O Gemini está assistindo o vídeo. Pode levar até um minuto.' : 'Um instante.'}</div>}
          {rascunho && <div className="es-rascunho"><span className="rot"><Sparkles size={14} />Gemini · rascunho · {rascunho.titulo}</span><div className="es-texto">{rascunho.texto}</div>
            <div className="lin"><button className="btn-t peq" onClick={() => rodar(() => salvarNota({ aula_id: aula.id, texto: rascunho.texto, da_ia: true }), 'Guardado nas notas', () => setRascunho(null))}>Guardar como nota</button><button className="btn-t cont peq" onClick={() => setRascunho(null)}>Descartar</button></div></div>}
          {wiki && <div className="es-rascunho"><span className="rot"><Search size={14} />Wikipedia · “{wiki.termo}”</span>
            {wiki.r ? <><b>{wiki.r.titulo}</b><p className="es-texto" style={{ margin: '4px 0 0' }}>{wiki.r.texto}</p></> : <p style={{ margin: 0 }}>Não achei na Wikipedia em português.</p>}
            <div className="lin">
              {wiki.r && <a className="btn-t cont peq" href={wiki.r.url} target="_blank" rel="noreferrer"><ExternalLink size={14} />Abrir o artigo</a>}
              {wiki.r && pronto && <button className="btn-t cont peq" onClick={() => rodar(() => salvarNota({ aula_id: aula.id, texto: `${wiki.r!.titulo}: ${wiki.r!.texto}` }), 'Guardado nas notas', () => setWiki(null))}>Guardar como nota</button>}
              <button className="btn-t cont peq" onClick={() => { const t = wiki.termo; setWiki(null); pedirIA('Explicação', () => iaExplicar(aula.id, t)) }}><Sparkles size={14} />Explicar com o Gemini</button>
              <button className="btn-t cont peq" onClick={() => setWiki(null)}>Fechar</button>
            </div></div>}
          <div className="es-tabs">
            <button aria-pressed={aba === 'visao'} onClick={() => setAba('visao')}>Visão geral</button>
            <button aria-pressed={aba === 'notas'} onClick={() => setAba('notas')}>Notas{notas.length ? ` (${notas.length})` : ''}</button>
            <button aria-pressed={aba === 'palavras'} onClick={() => setAba('palavras')}>Palavras{palavras.length ? ` (${palavras.length})` : ''}</button>
            {(pdfs.length > 0 || grifos.length > 0) && <button aria-pressed={aba === 'grifos'} onClick={() => setAba('grifos')}>Grifos{grifos.length ? ` (${grifos.length})` : ''}</button>}
            <button aria-pressed={aba === 'fontes'} onClick={() => setAba('fontes')}>Fontes ({aula.fontes.length})</button>
          </div>
          {aba === 'visao' && (
            <div className="es-tab">
              <h2>{aula.titulo}</h2>
              <div className="es-meta">
                <div><span>Fase</span><b>{fase?.titulo ?? '—'}</b></div>
                <div><span>Módulo</span><b>{modulo?.titulo ?? '—'}</b></div>
                <div><span>Aula</span><b>{i + 1} de {aulas.length}</b></div>
                <div><span>Duração</span><b>{dur ? durTxt(dur) : '—'}</b></div>
              </div>
              {aula.texto ? <div className="es-texto">{aula.texto}</div> : <p className="muted">Sem texto nesta aula.</p>}
              <div className="es-lin-bts">
                <button className="btn-t cont peq" disabled={!minhas.length || Boolean(pensando)} title={minhas.length ? '' : 'Anote algo primeiro'} onClick={() => pedirIA('Resumo das notas', () => iaResumirNotas(aula.id))}><Sparkles size={15} />Resumir minhas notas</button>
                {ehVideo && fonte && <button className="btn-t cont peq" disabled={Boolean(pensando)} onClick={() => pedirIA('Resumo do vídeo', () => iaResumirVideo(aula.id, fonte.id))}><Sparkles size={15} />Resumir o vídeo</button>}
                <button className="btn-t cont peq" onClick={() => setDlg('aula')}><Pencil size={15} />Editar aula</button>
              </div>
              <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>O Gemini só roda quando você pede, e o que ele escreve é rascunho: só vira nota se você guardar.</p>
            </div>
          )}
          {aba === 'notas' && (
            <div className="es-tab">
              <h2>{ehVideo ? 'Notas no minuto do vídeo' : 'Notas da aula'}</h2>
              {!pronto ? <p className="muted">{FALTA_0032}</p> : <>
                {notas.length === 0 && <p className="muted">Nenhuma nota ainda. {ehVideo ? 'Aperte N (ou “Anotar aqui”) e o vídeo pausa enquanto você escreve.' : 'Toque em “Anotar aqui”.'}</p>}
                {noMinuto.map(n => <ItemNota key={n.id} n={n} irPara={() => irPara(n)} semSelecao={semSelecao}
                  explicar={() => pedirIA('Explicação', () => iaExplicar(aula.id, selecionado() || n.texto))} />)}
                <p className="muted" style={{ fontSize: 13, marginTop: 14 }}>Selecione uma palavra de uma nota e toque em “O que é isso?” (Wikipedia) ou “Explicar” (Gemini).</p>
              </>}
            </div>
          )}
          {aba === 'palavras' && (
            <div className="es-tab">
              <h2>Palavras desta aula</h2>
              {!pronto ? <p className="muted">{FALTA_0032}</p> : <>
                {novaPalavra
                  ? <FormPalavra segundo={novaPalavra.segundo} fechar={() => { fecharEscrita(novaPalavra); setNovaPalavra(null) }}
                    salvar={d => rodar(() => salvarPalavra({ aula_id: aula.id, ...d, segundo: novaPalavra.segundo, fonte_id: novaPalavra.segundo != null ? fonte?.id : null }), 'Palavra guardada', () => { fecharEscrita(novaPalavra); setNovaPalavra(null) })} />
                  : <p><button className="btn-t cont peq" onClick={abrirPalavra}><Plus size={15} />Palavra{ehVideo ? ' neste minuto' : ''}</button></p>}
                {palavras.length === 0 && !novaPalavra && <p className="muted">Guarde termos e palavras de outra língua com o significado e uma frase. No vídeo, a palavra leva ao trecho (de 4 s antes).</p>}
                {palavras.map(p => <ItemPalavra key={p.id} p={p} voz={curso.idioma ? VOZ[curso.idioma] : undefined} irPara={() => irPara(p, 4)} />)}
              </>}
            </div>
          )}
          {aba === 'grifos' && (
            <div className="es-tab">
              <h2>Grifos nos PDFs</h2>
              {!pdfPronto ? <p className="muted">{FALTA_0034}</p> : <>
                {grifos.length === 0 && <p className="muted">Nenhum grifo ainda. No PDF, selecione um trecho e escolha a cor (ou use o marca-texto); para figura ou PDF escaneado, use “Área”.</p>}
                {pdfs.filter(f => grifos.some(g => g.fonte_id === f.id)).map(f => {
                  const gs = emOrdemDeLeitura(grifos.filter(g => g.fonte_id === f.id))
                  return (
                    <div key={f.id} className="es-grifos-pdf">
                      {pdfs.length > 1 && <h3><FileText size={15} />{nome(f)}</h3>}
                      {gs.map(g => (
                        <div key={g.id} className={`es-grifo g-${g.cor}`}>
                          <button className="es-chip" onClick={() => irAoGrifo(g)} title="Ir à página">p. {g.pagina}</button>
                          <div className="es-nota-tx">{g.texto ? `“${g.texto}”` : <i className="muted">Área da página</i>}{g.comentario && <small>{g.comentario}</small>}</div>
                          <span className="acoes">
                            <button onClick={() => explicarGrifo(g)} title="Explicar com o Gemini"><Sparkles size={15} /></button>
                            <button onClick={() => confirm('Apagar este grifo?') && tirarGrifo(g.id)} title="Apagar"><Trash2 size={15} /></button>
                          </span>
                        </div>
                      ))}
                      <p><button className="btn-t cont peq" disabled={Boolean(pensando) || !gs.some(g => g.texto)} onClick={() => pedirIA('Questões dos grifos', () => iaQuestoes(aula.id, f.id))}><Sparkles size={15} />Gerar questões com o Gemini</button></p>
                    </div>
                  )
                })}
              </>}
            </div>
          )}
          {aba === 'fontes' && (
            <div className="es-tab">
              <h2>Fontes</h2>
              {aula.fontes.length === 0 && <p className="muted">Nenhuma fonte ainda. Ponha um vídeo, um PDF, um link ou um livro.</p>}
              {aula.fontes.map(f => {
                const I = ICONE[f.tipo] ?? Link2
                return (
                  <div key={f.id} style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid var(--t-linha2)' }}>
                    <button className="es-vid" aria-pressed={f.id === fonteId} onClick={() => setFonteId(f.id)}>
                      <I size={18} /><span>{nome(f)}<br /><small>{TIPOS_FONTE[f.tipo]}{f.titulo && f.professor ? ` · ${f.titulo}` : ''}{f.paginas ? ` · p. ${f.paginas}` : ''}{f.tipo === 'pdf' ? f.arquivo ? ' · enviado' : arquivoDoPc(f.ref) ? ' · no seu PC' : '' : ''}</small></span>
                      {f.duracao ? <em>{durTxt(f.duracao)}</em> : null}
                    </button>
                    {f.tipo === 'pdf' && f.arquivo && <button className="btn-ic" title="Tirar o arquivo enviado (a fonte e os grifos ficam)" aria-label="Tirar o arquivo" onClick={() => confirm('Tirar o arquivo enviado? A fonte e os grifos ficam; dá para enviar de novo.') && rodar(() => tirarPdf(f.id), 'Arquivo tirado')}><FileX size={16} /></button>}
                    <button className="btn-ic" aria-label="Tirar fonte" onClick={() => apagarFonte(f)}><Trash2 size={16} /></button>
                  </div>
                )
              })}
              <p style={{ marginTop: 20, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn-t cont peq" onClick={() => setDlg('fonte')}><Plus size={15} />Outra fonte</button>
                <label className={`btn-t cont peq${enviando === 'novo' ? ' ocupado' : ''}`}><Upload size={15} />{enviando === 'novo' ? 'Enviando…' : 'Enviar PDF'}
                  <input type="file" accept="application/pdf,.pdf" hidden disabled={Boolean(enviando)} onChange={e => { const a = e.target.files?.[0]; e.target.value = ''; enviarPdf(a) }} /></label>
              </p>
              <p className="muted" style={{ fontSize: 13 }}>PDF de até 50 MB. Ele fica guardado no seu Supabase (o plano grátis tem 1 GB no total).</p>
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
                  const ok = a.id === aulaId ? feita : Boolean(a.concluida_em), d = a.dur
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
      {!escrita && <button className="es-fab" onClick={abrirNota} aria-label="Anotar neste minuto"><Pencil size={22} /></button>}
      {dlg === 'aula' && <FormAula cursoId={curso.id} modulos={modulos.map(m => ({ id: m.id, titulo: m.titulo }))} aulas={aulas.filter(a => a.id !== aulaId).map(a => ({ id: a.id, titulo: a.titulo }))}
        aula={{ id: aula.id, titulo: aula.titulo, texto: aula.texto, modulo_id: aula.modulo_id, requisitos: aula.requisitos }} fechar={() => setDlg(null)} />}
      {dlg === 'fonte' && <FormFonte aulaId={aula.id} fechar={() => setDlg(null)} />}
    </main>
  )
}

/** A caixa de escrever a nota, presa ao minuto. Enter guarda; Shift+Enter quebra a linha; Esc fecha. */
function Escrever({ escrita, salvar, fechar }: { escrita: Escrita; salvar: (t: string) => void; fechar: () => void }) {
  const [t, setT] = useState('')
  return (
    <div className="es-escrever">
      {escrita.segundo != null ? <span className="es-chip">{relogio(escrita.segundo)}</span> : <span className="es-chip vazio">aula</span>}
      <textarea autoFocus rows={2} maxLength={5000} value={t} placeholder={escrita.segundo != null ? 'Nota neste minuto (o vídeo está pausado)' : 'Nota da aula'} onChange={e => setT(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Escape') { e.preventDefault(); fechar() }
          if (e.key === 'Enter' && !e.shiftKey && t.trim()) { e.preventDefault(); salvar(t) }
        }} />
      <span className="bts"><button className="btn-t peq" disabled={!t.trim()} onClick={() => salvar(t)}>Guardar</button><button className="btn-t cont peq" onClick={fechar}>Cancelar</button></span>
    </div>
  )
}

function ItemNota({ n, irPara, explicar, semSelecao }: { n: Nota; irPara: () => void; explicar: () => void; semSelecao: { onMouseDown: (e: React.MouseEvent) => void } }) {
  const { rodar } = useRodar()
  const [editar, setEditar] = useState(false)
  const [t, setT] = useState(n.texto)
  return (
    <div className="es-nota">
      {n.segundo != null ? <button className="es-chip" onClick={irPara} title="Voltar a este minuto"><Play size={11} fill="currentColor" />{relogio(n.segundo)}</button> : <span className="es-chip vazio">aula</span>}
      {editar
        ? <div><textarea autoFocus rows={3} maxLength={5000} value={t} onChange={e => setT(e.target.value)} />
          <span className="bts"><button className="btn-t peq" disabled={!t.trim()} onClick={() => rodar(() => salvarNota({ id: n.id, aula_id: n.aula_id, texto: t }), 'Nota alterada', () => setEditar(false))}>Guardar</button><button className="btn-t cont peq" onClick={() => { setT(n.texto); setEditar(false) }}>Cancelar</button></span></div>
        : <div className="es-nota-tx">{n.da_ia && <span className="es-selo-ia"><Sparkles size={11} />Gemini</span>}{n.texto}</div>}
      {!editar && <span className="acoes">
        <button {...semSelecao} onClick={explicar} title="Explicar com o Gemini (a nota toda ou o trecho selecionado)"><Sparkles size={15} /></button>
        <button onClick={() => setEditar(true)} title="Editar"><Pencil size={15} /></button>
        <button onClick={() => confirm('Apagar esta nota?') && rodar(() => apagarNota(n.id), 'Nota apagada')} title="Apagar"><Trash2 size={15} /></button>
      </span>}
    </div>
  )
}

function FormPalavra({ segundo, salvar, fechar }: { segundo: number | null; salvar: (d: { palavra: string; significado: string; frase: string }) => void; fechar: () => void }) {
  const [d, setD] = useState({ palavra: '', significado: '', frase: '' })
  return (
    <form className="es-form-palavra" onSubmit={e => { e.preventDefault(); if (d.palavra.trim()) salvar(d) }}>
      {segundo != null && <span className="es-chip">{relogio(segundo)}</span>}
      <input autoFocus required maxLength={200} placeholder="Palavra ou termo" value={d.palavra} onChange={e => setD({ ...d, palavra: e.target.value })} />
      <input maxLength={1000} placeholder="Significado ou tradução" value={d.significado} onChange={e => setD({ ...d, significado: e.target.value })} />
      <input maxLength={1000} placeholder="Frase de exemplo (opcional)" value={d.frase} onChange={e => setD({ ...d, frase: e.target.value })} />
      <span className="bts"><button className="btn-t peq" disabled={!d.palavra.trim()}>Guardar</button><button type="button" className="btn-t cont peq" onClick={fechar}>Cancelar</button></span>
    </form>
  )
}

function ItemPalavra({ p, voz, irPara }: { p: Palavra; voz?: string; irPara: () => void }) {
  const { rodar } = useRodar()
  const falar = () => { const u = new SpeechSynthesisUtterance(p.palavra); u.lang = voz!; speechSynthesis.cancel(); speechSynthesis.speak(u) }
  return (
    <div className="es-palavra">
      <div><b>{p.palavra}</b>{voz && <button className="es-icone" onClick={falar} aria-label={`Ouvir ${p.palavra}`}><Volume2 size={15} /></button>}
        {p.frase && <small>“{p.frase}”</small>}</div>
      <span className="muted">{p.significado ?? ''}</span>
      <span className="acoes">
        {p.segundo != null && <button className="es-chip" onClick={irPara} title="Ver o trecho (4 s antes)"><Play size={11} fill="currentColor" />{relogio(p.segundo)}</button>}
        <button className="es-icone" onClick={() => confirm(`Apagar "${p.palavra}"?`) && rodar(() => apagarPalavra(p.id), 'Palavra apagada')} aria-label="Apagar"><Trash2 size={15} /></button>
      </span>
    </div>
  )
}

type PdfDaAula = {
  pronto: boolean; enviando: string | null; enviar: (a: File | undefined, f?: FonteAberta) => void; grifos: Grifo[]; controle: { current: ControlePdf | null }
  inicial: (f: FonteAberta) => number; aoPagina: (f: FonteAberta) => (n: number) => void; aoCriar: (fonteId: string) => (g: Pick<Grifo, 'pagina' | 'cor' | 'rects' | 'texto' | 'comentario'>) => string
  aoMudar: (id: string, d: Partial<Pick<Grifo, 'cor' | 'comentario'>>) => void; aoApagar: (id: string) => void
  aoExplicar: (g: Grifo) => Promise<{ erro?: string; texto?: string }>; aoGuardarNota: (t: string) => Promise<boolean>
}

/** O PDF da aula: o enviado (link temporário), ou o do link; se só existe no PC, oferece enviar. */
function MidiaPdf({ fonte, pdf, ponte }: { fonte: FonteAberta; pdf: PdfDaAula; ponte: Ponte | null }) {
  const [inicial] = useState(() => pdf.inicial(fonte))
  const np = !fonte.pdf && ponte ? naPonte(ponte, fonte) : null
  const leitor = (url: string) => <LeitorPdf url={url} titulo={nomeFonte(fonte)} inicial={inicial} grifos={pdf.grifos.filter(g => g.fonte_id === fonte.id)} controle={pdf.controle}
    aoPagina={pdf.aoPagina(fonte)} aoCriar={pdf.aoCriar(fonte.id)} aoMudar={pdf.aoMudar} aoApagar={pdf.aoApagar} aoExplicar={pdf.aoExplicar} aoGuardarNota={pdf.aoGuardarNota} abrirFora={fonte.pdf ? null : fonte.url} />
  const url = fonte.pdf ?? (!np && fonte.url && /^https?:/.test(fonte.url) && !/^https?:\/\/(t|telegram)\.me\//i.test(fonte.url) ? fonte.url : null)
  if (url) return leitor(url)
  const envio = <EnviarPdf fonte={fonte} pdf={pdf} />
  if (np) return <PelaPonte ponte={ponte!} fora={fonte.url} extra={envio}>{() => leitor(np.url)}</PelaPonte>
  const noPc = arquivoDoPc(fonte.ref)
  return (
    <div className="es-video"><div className="es-sem-video"><div>
      <b>{noPc ? 'Este PDF está no seu PC' : 'Este PDF ainda não foi enviado'}</b>
      <p>{noPc ? <>“{noPc}”. Ligue a ponte do PC (menu Ponte) ou envie o arquivo para ler e grifar aqui.</> : 'Envie o arquivo para ler e grifar aqui.'}</p>
      {envio}
    </div></div></div>
  )
}

function EnviarPdf({ fonte, pdf }: { fonte: FonteAberta; pdf: PdfDaAula }) {
  return (
    <>
      {pdf.pronto
        ? <label className={`btn-t claro${pdf.enviando === fonte.id ? ' ocupado' : ''}`}><Upload size={16} />{pdf.enviando === fonte.id ? 'Enviando…' : 'Enviar o PDF'}
          <input type="file" accept="application/pdf,.pdf" hidden disabled={Boolean(pdf.enviando)} onChange={e => { const a = e.target.files?.[0]; e.target.value = ''; pdf.enviar(a, fonte) }} /></label>
        : <p style={{ fontSize: 13 }}>{FALTA_0034}</p>}
    </>
  )
}

/** Mostra a mídia que vem da ponte do PC; com a ponte fora do ar, diz o porquê e oferece abrir no Telegram. */
function PelaPonte({ ponte, fora, extra, children }: { ponte: Ponte; fora: string | null; extra?: React.ReactNode; children: () => React.ReactNode }) {
  const { estado, testar } = useEstadoPonte(ponte)
  if (estado === 'ligada') return <>{children()}</>
  return (
    <div className="es-video"><div className="es-sem-video"><div>
      <b>{TEXTO_ESTADO[estado]}</b>
      <p>{estado === 'testando' ? 'Um instante.' : estado === 'chave' ? 'Copie de novo o código da janela da ponte em Estudos → Ponte.' : 'No PC: a janela da ponte está aberta? O Tailscale está ligado aqui também?'}</p>
      {estado !== 'testando' && <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button className="btn-t claro" onClick={() => testar(true)}>Tentar de novo</button>
        {fora && /^https?:/.test(fora) && <a className="btn-t claro" href={fora} target="_blank" rel="noreferrer"><ExternalLink size={16} />Abrir no Telegram</a>}
      </p>}
      {estado !== 'testando' && extra}
    </div></div></div>
  )
}

/** A área de cima: o player do YouTube, o leitor de PDF ou a fonte que a aula tiver. */
function Midia({ fonte, ponte, pdf, lerInicio, controle, aoTempo, aoVel, aoGuardar, aoFim }: { fonte: FonteAberta | null; ponte: Ponte | null; pdf: PdfDaAula; lerInicio: () => Promise<number>; controle: { current: Controle | null }; aoTempo: (t: number) => void; aoVel: (v: number) => void; aoGuardar: (t: number) => void; aoFim: () => void }) {
  if (!fonte) return <div className="es-video"><div className="es-sem-video"><div><b>Esta aula ainda não tem fonte</b><p>Ponha um vídeo, PDF ou link na aba Fontes.</p></div></div></div>
  const vid = fonte.tipo === 'youtube' ? (fonte.ref || idDoYoutube(fonte.url ?? '')) : null
  if (vid) return <PlayerYoutube key={vid} videoId={vid} lerInicio={lerInicio} controle={controle} duracao={fonte.duracao ?? 0} incorporavel={fonte.titulo !== 'sem incorporar'} aoTempo={aoTempo} aoVel={aoVel} aoGuardar={aoGuardar} aoFim={aoFim} />
  if (fonte.tipo === 'pdf') return <MidiaPdf fonte={fonte} pdf={pdf} ponte={ponte} />
  const np = ponte ? naPonte(ponte, fonte) : null
  if (np?.tipo === 'video') return <PelaPonte ponte={ponte!} fora={fonte.url}>{() => <PlayerVideo src={np.url} lerInicio={lerInicio} controle={controle} duracao={fonte.duracao ?? 0} aoTempo={aoTempo} aoVel={aoVel} aoGuardar={aoGuardar} aoFim={aoFim} abrirFora={fonte.url} />}</PelaPonte>
  if (np?.tipo === 'audio' && !fonte.url?.startsWith('http')) return <PelaPonte ponte={ponte!} fora={fonte.url}>{() => <div className="es-video" style={{ aspectRatio: 'auto', padding: 24, display: 'grid', placeItems: 'center' }}><audio controls src={np.url} style={{ width: '100%', maxWidth: 640, position: 'static', height: 54 }} /></div>}</PelaPonte>
  if (fonte.tipo === 'audio' && fonte.url) return <div className="es-video" style={{ aspectRatio: 'auto', padding: 24, display: 'grid', placeItems: 'center' }}><audio controls src={fonte.url} style={{ width: '100%', maxWidth: 640, position: 'static', height: 54 }} /></div>
  const textos: Record<string, [string, string]> = {
    telegram: ['Esta aula está no Telegram', 'Para tocar aqui, ligue a ponte do PC (menu Ponte). Ou abra no Telegram.'],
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
