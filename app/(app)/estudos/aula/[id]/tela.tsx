'use client'
// Estudos · a aula: o vídeo (ou a fonte) à esquerda, com a apostila no lugar dele ou lado a lado, e o painel com Aulas, Notas e Grifos.
// Os botões são só ícones, com o nome ao passar o mouse ou focar: Anotar (tecla N, que pausa), Palavra, Gemini… No iPhone ficam no polegar.
// E4: PDF dentro da aula, com grifos; o arquivo vai do aparelho direto para o bucket "estudos".
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import { BookOpen, Check, ChevronLeft, ChevronRight, ExternalLink, FileText, FileX, Headphones, Languages, Link2, Pencil, Play, Plus, Search, Send, Settings2, Sparkles, Trash2, Upload, Volume2 } from 'lucide-react'
import { Dialogo, useRodar } from '../../../mundo-comum'
import { duracaoAula, durTxt, faltaAntes, relogio, TIPOS_FONTE, type Fonte } from '@/lib/estudos'
import type { Resumo } from '@/lib/wikipedia'
import { idDoYoutube } from '@/lib/youtube'
import type { AulaInteira, CursoCompleto, FonteAberta, GrifosDaAula, Nota, NotasDaAula, Palavra } from '../../dados'
import { emOrdemDeLeitura, type Grifo } from '@/lib/estudos-grifos'
import { Botao, FormAula, FormFonte, LinhaAula, Menu, TopoEstudos, type ItemMenu } from '../../comum'
import { abrirCurso, apagarParte, concluirAula } from '../../acoes'
import { apagarNota, apagarPalavra, iaExplicar, iaResumirNotas, iaResumirVideo, oQueE, salvarNota, salvarPalavra } from '../../acoes-notas'
import { anexarPdf, apagarGrifo, guardarPagina, iaExplicarGrifo, iaQuestoes, prepararEnvio, salvarGrifo, tirarPdf } from '../../acoes-pdf'
import { gerarQuestoes } from '../../acoes-simulados'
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
type Filtro = 'tudo' | 'nota' | 'palavra'
const nomeFonte = (f: Fonte) => f.professor || f.titulo || TIPOS_FONTE[f.tipo]
const arquivoDoPc = (ref: string | null) => ref && !ref.startsWith('repo:') ? ref.split(/[\\/]/).pop() ?? ref : null
type Escrita = { segundo: number | null; retomar: boolean }

export function TelaAula({ curso, fases, modulos, aulas, aula, pronto, notas, palavras, pdfPronto, grifos: grifosIniciais, abrirPdf, pedido, ponte }: CursoCompleto & NotasDaAula & GrifosDaAula & { aula: AulaInteira; ponte: Ponte | null; abrirPdf: { fonte: string; pagina: number | null } | null; pedido: number | null }) {
  const { rodar, avisar } = useRodar()
  const router = useRouter()
  const aulaId = aula.id
  const i = aulas.findIndex(a => a.id === aulaId)
  const ant = aulas[i - 1], prox = aulas[i + 1]
  // Vídeo (ou áudio, link, livro) e apostila são escolhidos à parte, para dar para ver os dois lado a lado.
  const primeira = aula.fontes.find(f => f.id === (abrirPdf?.fonte ?? aula.fonte_id)) ?? aula.fontes[0] ?? null
  const pdfs = aula.fontes.filter(f => f.tipo === 'pdf'), videos = aula.fontes.filter(f => f.tipo !== 'pdf')
  const [videoId, setVideoId] = useState<string | null>(primeira && primeira.tipo !== 'pdf' ? primeira.id : videos[0]?.id ?? null)
  const [pdfId, setPdfId] = useState<string | null>(primeira?.tipo === 'pdf' ? primeira.id : pdfs[0]?.id ?? null)
  const [pedidoVer, setVer] = useState<'video' | 'pdf' | 'lado'>(primeira?.tipo === 'pdf' ? 'pdf' : 'video')
  const video = videos.find(f => f.id === videoId) ?? videos[0] ?? null
  const apostila = pdfs.find(f => f.id === pdfId) ?? pdfs[0] ?? null
  const ver = !apostila ? 'video' : !video ? 'pdf' : pedidoVer
  const [lado, setLado] = useState<'aulas' | 'notas' | 'grifos'>(ver === 'pdf' ? 'grifos' : 'aulas')
  const mostrar = (v: 'video' | 'pdf' | 'lado') => { setVer(v); setLado(l => l === 'notas' ? l : v === 'video' ? 'aulas' : 'grifos') }
  /** Abre uma fonte: no lado a lado, só troca a metade dela. */
  const escolher = (id: string, ehPdf = pdfs.some(f => f.id === id)) => {
    if (ehPdf) setPdfId(id); else setVideoId(id)
    if (ver !== 'lado') mostrar(ehPdf ? 'pdf' : 'video')
  }
  const abertas = [ver !== 'pdf' ? video?.id : null, ver !== 'video' ? apostila?.id : null]
  const [filtro, setFiltro] = useState<Filtro>('tudo')
  const rola = useRef<HTMLDivElement>(null)
  const [grifos, setGrifos] = useState(grifosIniciais)
  const grifosRef = useRef(grifos)
  grifosRef.current = grifos
  const [enviando, setEnviando] = useState<string | null>(null)
  const leitor = useRef<ControlePdf | null>(null)
  const paginaPedida = useRef<number | null>(abrirPdf?.pagina ?? null)
  const [dlg, setDlg] = useState<null | 'aula' | 'fonte' | 'fontes'>(null)
  const [feita, setFeita] = useState(Boolean(aula.concluida_em))
  const [escrita, setEscrita] = useState<Escrita | null>(null)
  const [novaPalavra, setNovaPalavra] = useState<Escrita | null>(null)
  const [rascunho, setRascunho] = useState<{ titulo: string; texto: string } | null>(null)
  const [wiki, setWiki] = useState<{ termo: string; r: Resumo | null } | null>(null)
  const [pensando, setPensando] = useState<string | null>(null)
  const controle = useRef<Controle | null>(null)
  const pedidoRef = useRef<number | null>(pedido)
  const falta = faltaAntes(aula, aulas)
  const modulo = modulos.find(m => m.id === aula.modulo_id)
  const fase = modulo?.fase_id ? fases.find(f => f.id === modulo.fase_id) : null
  const dur = duracaoAula(aula)
  const ehVideo = ver !== 'pdf' && video?.tipo === 'youtube'
  const minhas = notas.filter(n => !n.da_ia)

  useEffect(() => { abrirCurso(curso.id) }, [curso.id])
  // Ao trocar para Aulas, a lista já abre na aula de agora.
  useEffect(() => {
    const cx = rola.current, atual = cx?.querySelector<HTMLElement>('[aria-current]')
    if (lado === 'aulas' && cx && atual) cx.scrollTop = atual.offsetTop - 120
  }, [lado])

  const concluir = (v: boolean, seguir = false) => {
    setFeita(v)
    rodar(() => concluirAula(aula.id, v), undefined, () => { if (seguir && prox) router.push(`/estudos/aula/${prox.id}`) })
  }
  const aoFim = () => { if (!feita) { setFeita(true); rodar(() => concluirAula(aula.id, true), 'Aula concluída') } }
  const guardar = (t: number) => {
    fetch('/api/estudos/posicao', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aula: aula.id, segundos: Math.floor(t), fonte_id: video?.id ?? null }) }).catch(() => {})
  }
  // A posição vem do banco na hora (a página pode ter vindo do cache do aparelho). Um pedido (nota, ?t=) passa na frente.
  const lerInicio = async () => {
    if (pedidoRef.current != null) { const p = pedidoRef.current; pedidoRef.current = null; return p }
    const r = await fetch(`/api/estudos/posicao?aula=${aula.id}`, { cache: 'no-store' }).then(x => x.ok ? x.json() : null).catch(() => null) as { posicao: number; fonte_id: string | null } | null
    const p = r ?? { posicao: aula.posicao, fonte_id: aula.fonte_id }
    return !p.fonte_id || p.fonte_id === video?.id ? p.posicao : 0
  }
  const apagarFonte = (f: Fonte) => {
    if (!confirm(`Tirar a fonte "${f.titulo || f.professor || TIPOS_FONTE[f.tipo]}"?`)) return
    rodar(() => apagarParte('estudos_fontes', f.id), 'Fonte tirada')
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
      if (r.id) escolher(r.id, true)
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
    if (g.fonte_id !== apostila?.id || ver === 'video') { paginaPedida.current = g.pagina; setPdfId(g.fonte_id); if (ver === 'video') setVer('pdf') }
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

  // Minuto do vídeo agora (nulo se não há vídeo na tela ou o player ainda não abriu).
  const agora = () => ver !== 'pdf' && controle.current ? Math.floor(controle.current.tempo()) : null
  const pausarParaEscrever = (): Escrita => {
    const retomar = Boolean(controle.current?.tocando())
    controle.current?.pausar()
    return { segundo: agora(), retomar }
  }
  const sairDaTelaCheia = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) } // a caixa de escrever fica fora do vídeo
  const abrirNota = () => { if (!pronto) return avisar(FALTA_0032); sairDaTelaCheia(); setLado('notas'); setNovaPalavra(null); setEscrita(e => e ?? pausarParaEscrever()) }
  const abrirPalavra = () => { if (!pronto) return avisar(FALTA_0032); sairDaTelaCheia(); setLado('notas'); setEscrita(null); setNovaPalavra(e => e ?? pausarParaEscrever()) }
  const fecharEscrita = (e: Escrita | null) => { if (e?.retomar) controle.current?.tocar() }

  /** Volta ao minuto de uma nota ou palavra (trocando de professor se for de outro vídeo). */
  const irPara = (x: { segundo: number | null; fonte_id: string | null }, antes = 0) => {
    if (x.segundo == null) return
    const s = Math.max(0, x.segundo - antes)
    const outro = x.fonte_id && x.fonte_id !== video?.id && videos.some(f => f.id === x.fonte_id)
    if (outro || ver === 'pdf') { pedidoRef.current = s; if (outro) setVideoId(x.fonte_id); if (ver === 'pdf') setVer('video') }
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
  const selecionado = () => (window.getSelection()?.toString() ?? '').trim().slice(0, 200)
  const perguntarWiki = async (sugestao = '') => {
    const termo = selecionado() || sugestao || prompt('O que você quer saber? (dica: selecione uma palavra numa nota antes)')?.trim() || ''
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
  const voz = curso.idioma ? VOZ[curso.idioma] : undefined

  // Notas e palavras na ordem do vídeo; os grifos, na ordem de leitura.
  const itens = [
    ...notas.map(n => ({ tipo: 'nota' as const, s: n.segundo ?? -1, em: n.criado_em, el: <ItemNota key={n.id} n={n} irPara={() => irPara(n)}
      explicar={() => pedirIA('Explicação', () => iaExplicar(aula.id, selecionado() || n.texto))} wiki={() => void perguntarWiki()} /> })),
    ...palavras.map(p => ({ tipo: 'palavra' as const, s: p.segundo ?? -1, em: p.criado_em, el: <ItemPalavra key={p.id} p={p} voz={voz} irPara={() => irPara(p, 4)} wiki={() => void perguntarWiki(p.palavra)} explicar={() => pedirIA('Explicação', () => iaExplicar(aula.id, p.palavra))} /> })),
  ].sort((x, y) => x.s - y.s || x.em.localeCompare(y.em))
  const osGrifos = pdfs.flatMap(f => emOrdemDeLeitura(grifos.filter(g => g.fonte_id === f.id)).map(g => (
    <div key={g.id} className="es-nt"><button className="m" onClick={() => irAoGrifo(g)} title="Ir à página">p. {g.pagina}</button>
      <div className="es-tx"><mark className={`g-${g.cor}`}>{g.texto || 'Área da página'}</mark>{g.comentario && <small>{g.comentario}</small>}{pdfs.length > 1 && <small>{nome(f)}</small>}</div>
      <Menu rotulo="Opções do grifo" itens={[{ nome: 'Explicar com o Gemini', icone: Sparkles, fazer: () => explicarGrifo(g) }, { nome: 'Apagar', icone: Trash2, fazer: () => { if (confirm('Apagar este grifo?')) tirarGrifo(g.id) } }]} /></div>)))
  const filtros = ([['tudo', 'Tudo'], ['nota', 'Notas'], ['palavra', 'Palavras']] as const).filter(([k]) => k === 'tudo' || itens.some(x => x.tipo === k))
  const usado = filtros.some(([k]) => k === filtro) ? filtro : 'tudo'

  const parado = Boolean(pensando)
  const comTexto = pdfs.filter(f => grifos.some(g => g.fonte_id === f.id && g.texto))
  const gemini: ItemMenu[] = [
    ...(ehVideo && video ? [{ nome: 'Resumir o vídeo', icone: Sparkles, parado, fazer: () => void pedirIA('Resumo do vídeo', () => iaResumirVideo(aula.id, video.id)) }] : []),
    { nome: minhas.length ? 'Resumir as notas' : 'Resumir as notas (anote antes)', icone: Sparkles, parado: parado || !minhas.length, fazer: () => void pedirIA('Resumo das notas', () => iaResumirNotas(aula.id)) },
    ...comTexto.map(f => ({ nome: comTexto.length > 1 ? `Questões dos grifos: ${nome(f)}` : 'Questões dos grifos', icone: Sparkles, parado, fazer: () => void pedirIA('Questões dos grifos', () => iaQuestoes(aula.id, f.id)) })),
    { nome: 'Gerar questões para simulado', icone: Sparkles, parado, fazer: () => {
      setPensando('Questões para simulado')
      rodar(async () => { try { const x = await gerarQuestoes(curso.id); if (!x.erro) avisar(`${x.novas} questões em rascunho na aba Simulados do curso.`); return x } finally { setPensando(null) } })
    } },
  ]
  const guardados = itens.length ? `Notas (${itens.length})` : 'Notas'
  const paineis = [['aulas', 'Aulas'], ['notas', guardados], ...(pdfs.length ? [['grifos', osGrifos.length ? `Grifos (${osGrifos.length})` : 'Grifos'] as const] : [])] as [typeof lado, string][]
  // Os mesmos botões ao lado do título (PC) e no polegar (iPhone).
  const botoes = <>
    <Botao icone={Pencil} nome="Anotar" title="Tecla N" onClick={abrirNota} />
    <Botao icone={Languages} nome="Guardar palavra" onClick={abrirPalavra} />
    <Botao icone={Search} nome="O que é isso?" onClick={() => void perguntarWiki()} />
    <Menu dica rotulo="Gemini" icone={Sparkles} itens={gemini} className="cima" />
  </>
  const botaoConcluir = <Botao icone={Check} nome={feita ? 'Concluída, tocar para desfazer' : prox ? 'Concluir e seguir' : 'Concluir'} className={feita ? 'feita' : 's'} aria-pressed={feita} onClick={() => feita ? concluir(false) : concluir(true, true)} />
  const sobre = [fase?.titulo, modulo?.titulo, dur ? durTxt(dur) : null].filter(Boolean).join(', ')
  const aberta = ver === 'pdf' ? apostila : video

  return (
    <main className="es es-aula-pg" data-faixa="estudos">
      <TopoEstudos atual="cursos" semBarra />
      <div className="es-aula">
        <div className="esq">
          <div className={`es-midia${ver === 'lado' ? ' es-par' : ''}`}>
            {ver !== 'pdf' && <div key={`v${video?.id}`}><Midia fonte={video} ponte={ponte} lerInicio={lerInicio} controle={controle} aoGuardar={guardar} aoFim={aoFim} /></div>}
            {ver !== 'video' && apostila && <div key={`p${apostila.id}`}><MidiaPdf fonte={apostila} pdf={pdf} ponte={ponte} /></div>}
          </div>
          {falta.length > 0 && <div className="es-aviso">Antes desta, o curso pede: {falta.map((a, k) => <span key={a.id}>{k ? ', ' : ''}<Link href={`/estudos/aula/${a.id}`}>{a.titulo}</Link></span>)}.</div>}
          <div className="es-info">
            <div className="t"><p><Link href={`/estudos/curso/${curso.id}`}>{curso.titulo}</Link>, aula {(i + 1).toLocaleString('pt-BR')} de {aulas.length.toLocaleString('pt-BR')}</p><h1>{aula.titulo}</h1>{sobre && <p>{sobre}</p>}</div>
            <div className="es-acs"><span className="so-pc">{botoes}</span><Botao icone={FileText} nome="Fontes e PDFs" onClick={() => setDlg('fontes')} /><Botao icone={Settings2} nome="Editar aula" onClick={() => setDlg('aula')} /><span className="so-pc">{botaoConcluir}</span></div>
          </div>
          <div className="es-ver">
            {video && apostila && <div className="es-seg" role="group" aria-label="O que ver">{([['video', video.tipo === 'youtube' || video.tipo === 'telegram' ? 'Vídeo' : TIPOS_FONTE[video.tipo]], ['pdf', 'Apostila'], ['lado', 'Lado a lado']] as const).map(([k, n]) => <button key={k} aria-pressed={ver === k} onClick={() => mostrar(k)}>{n}</button>)}</div>}
            {ver !== 'pdf' && videos.length > 1 && <select aria-label="Professor ou fonte" value={video?.id ?? ''} onChange={e => escolher(e.target.value)}>{videos.map(f => <option key={f.id} value={f.id}>{nome(f)}</option>)}</select>}
            {ver !== 'video' && pdfs.length > 1 && <select aria-label="Apostila" value={apostila?.id ?? ''} onChange={e => escolher(e.target.value)}>{pdfs.map(f => <option key={f.id} value={f.id}>{f.titulo || nome(f)}</option>)}</select>}
            <span className="es-vz">{ant && <Link href={`/estudos/aula/${ant.id}`} title={ant.titulo}><ChevronLeft size={18} />Anterior</Link>}
              {prox && <Link href={`/estudos/aula/${prox.id}`} title={prox.titulo}><span>Próxima<span className="so-pc">: {prox.titulo}</span></span><ChevronRight size={18} /></Link>}</span>
          </div>
          {aula.texto && <div className="es-texto">{aula.texto}</div>}
        </div>

        <aside className="es-lado">
          <div className="es-abas" role="group" aria-label="Painel">{paineis.map(([k, n]) => <button key={k} aria-pressed={lado === k} onClick={() => setLado(k)}>{n}</button>)}</div>
          <div className="rola" ref={rola}>
            {pensando && <div className="es-gem" role="status"><b><Sparkles size={16} />{pensando}</b><p>{pensando === 'Resumo do vídeo' ? 'O Gemini está assistindo ao vídeo. Pode levar até um minuto.' : 'Um instante.'}</p></div>}
            {rascunho && <div className="es-gem"><b><Sparkles size={16} />{rascunho.titulo}</b><div className="es-texto">{rascunho.texto}</div>
              <div className="es-lin"><button className="btn-t peq" onClick={() => rodar(() => salvarNota({ aula_id: aula.id, texto: rascunho.texto, da_ia: true }), 'Guardado nas notas', () => setRascunho(null))}>Guardar nota</button><button className="btn-t cont peq" onClick={() => setRascunho(null)}>Descartar</button></div></div>}
            {wiki && <div className="es-gem"><b><Search size={16} />{wiki.r?.titulo ?? wiki.termo}</b><p>{wiki.r ? wiki.r.texto : 'Não achei na Wikipedia em português.'}</p>
              <div className="es-lin">
                {wiki.r && pronto && <button className="btn-t peq" onClick={() => rodar(() => salvarNota({ aula_id: aula.id, texto: `${wiki.r!.titulo}: ${wiki.r!.texto}` }), 'Guardado nas notas', () => setWiki(null))}>Guardar nota</button>}
                {wiki.r && <a className="btn-t cont peq" href={wiki.r.url} target="_blank" rel="noreferrer"><ExternalLink size={15} />Abrir o artigo</a>}
                <button className="btn-t cont peq" onClick={() => { const t = wiki.termo; setWiki(null); void pedirIA('Explicação', () => iaExplicar(aula.id, t)) }}><Sparkles size={15} />Explicar</button>
                <button className="btn-t cont peq" onClick={() => setWiki(null)}>Fechar</button>
              </div></div>}
            {lado === 'notas' ? <>
              {escrita && <Escrever escrita={escrita} fechar={() => { fecharEscrita(escrita); setEscrita(null) }}
                salvar={t => rodar(() => salvarNota({ aula_id: aula.id, texto: t, segundo: escrita.segundo, fonte_id: escrita.segundo != null ? video?.id : null }), 'Nota guardada', () => { fecharEscrita(escrita); setEscrita(null); setFiltro('tudo') })} />}
              {novaPalavra && <FormPalavra segundo={novaPalavra.segundo} fechar={() => { fecharEscrita(novaPalavra); setNovaPalavra(null) }}
                salvar={d => rodar(() => salvarPalavra({ aula_id: aula.id, ...d, segundo: novaPalavra.segundo, fonte_id: novaPalavra.segundo != null ? video?.id : null }), 'Palavra guardada', () => { fecharEscrita(novaPalavra); setNovaPalavra(null); setFiltro('tudo') })} />}
              {filtros.length > 2 && <div className="es-chips" role="group" aria-label="Mostrar">{filtros.map(([k, t]) => <button key={k} aria-pressed={usado === k} onClick={() => setFiltro(k)}>{t}</button>)}</div>}
              {itens.filter(x => usado === 'tudo' || x.tipo === usado).map(x => x.el)}
              {!itens.length && !escrita && !novaPalavra && <p className="es-nada">{!pronto ? FALTA_0032 : aberta && ver !== 'pdf' && ['youtube', 'telegram'].includes(aberta.tipo) ? 'Nenhuma nota nesta aula. No lápis (ou na tecla N) o vídeo pausa e a nota fica presa ao minuto.' : 'Nenhuma nota nesta aula. Use o lápis ou a tecla N.'}</p>}
            </> : lado === 'grifos' ? (osGrifos.length ? osGrifos : <p className="es-nada">Escolha o marca-texto na barra da apostila e passe no trecho. O grifo aparece aqui.</p>)
              : grupos.map((g, k) => { const ok = g.aulas.filter(a => a.id === aulaId ? feita : a.concluida_em).length
                return <div key={k}>{g.titulo && <h3>{g.titulo}<small>{ok} de {g.aulas.length}</small></h3>}{g.aulas.map(a => <LinhaAula key={a.id} a={a} agora={a.id === aulaId} feita={a.id === aulaId ? feita : Boolean(a.concluida_em)} />)}</div> })}
          </div>
        </aside>
      </div>
      <div className="es-polegar">{botoes}{botaoConcluir}</div>

      {dlg === 'fontes' && <Dialogo titulo="Fontes e PDFs" fechar={() => setDlg(null)}>
        {aula.fontes.length === 0 && <p className="muted">Nenhuma fonte ainda. Ponha um vídeo, um PDF, um link ou um livro.</p>}
        <div className="es-fontes">{aula.fontes.map(f => {
          const I = ICONE[f.tipo] ?? Link2
          return <div key={f.id}>
            <button className="f" aria-pressed={abertas.includes(f.id)} onClick={() => { escolher(f.id); setDlg(null) }}><I size={19} /><span>{nome(f)}<small>{[TIPOS_FONTE[f.tipo], f.professor ? f.titulo : null, f.paginas ? `p. ${f.paginas}` : null, f.tipo === 'pdf' ? f.arquivo ? 'enviado' : arquivoDoPc(f.ref) ? 'no seu PC' : null : null, f.duracao ? durTxt(f.duracao) : null, abertas.includes(f.id) ? 'aberta agora' : null].filter(Boolean).join(', ')}</small></span></button>
            {f.tipo === 'pdf' && f.arquivo && <button className="es-icone" title="Tirar o arquivo enviado (a fonte e os grifos ficam)" aria-label="Tirar o arquivo" onClick={() => confirm('Tirar o arquivo enviado? A fonte e os grifos ficam; dá para enviar de novo.') && rodar(() => tirarPdf(f.id), 'Arquivo tirado')}><FileX size={17} /></button>}
            <button className="es-icone" aria-label="Tirar fonte" onClick={() => apagarFonte(f)}><Trash2 size={17} /></button></div>
        })}</div>
        <div className="es-lin" style={{ margin: '16px 0 10px' }}><button className="btn-t cont" onClick={() => setDlg('fonte')}><Plus size={17} />Outra fonte</button>
          <label className={`btn-t cont${enviando === 'novo' ? ' ocupado' : ''}`}><Upload size={17} />{enviando === 'novo' ? 'Enviando…' : 'Enviar PDF'}
            <input type="file" accept="application/pdf,.pdf" hidden disabled={Boolean(enviando)} onChange={e => { const a = e.target.files?.[0]; e.target.value = ''; void enviarPdf(a) }} /></label></div>
        <p className="muted">{pdfPronto ? 'PDF de até 50 MB, guardado no seu Supabase (1 GB no plano grátis).' : FALTA_0034}</p>
      </Dialogo>}
      {dlg === 'aula' && <FormAula cursoId={curso.id} modulos={modulos.map(m => ({ id: m.id, titulo: m.titulo }))} aulas={aulas.filter(a => a.id !== aulaId).map(a => ({ id: a.id, titulo: a.titulo }))}
        aula={{ id: aula.id, titulo: aula.titulo, texto: aula.texto, modulo_id: aula.modulo_id, requisitos: aula.requisitos }} fechar={() => setDlg(null)} />}
      {dlg === 'fonte' && <FormFonte aulaId={aula.id} fechar={() => setDlg(null)} />}
    </main>
  )
}

/** No iPhone a caixa abre abaixo da dobra: traz para a vista, acima da barra do polegar. */
function useAVista() {
  const ref = useRef<HTMLFormElement>(null)
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }) }, [])
  return ref
}

/** A caixa de escrever a nota, presa ao minuto. Enter guarda; Shift+Enter quebra a linha; Esc fecha. */
function Escrever({ escrita, salvar, fechar }: { escrita: Escrita; salvar: (t: string) => void; fechar: () => void }) {
  const [t, setT] = useState('')
  const ref = useAVista()
  return (
    <form ref={ref} className="es-escr" onSubmit={e => { e.preventDefault(); if (t.trim()) salvar(t) }}>
      <b>{escrita.segundo != null ? `Nota em ${relogio(escrita.segundo)}` : 'Nota da aula'}</b>
      <textarea autoFocus rows={3} maxLength={5000} value={t} aria-label="Nota" placeholder="Escreva e aperte Enter" onChange={e => setT(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Escape') { e.preventDefault(); fechar() }
          if (e.key === 'Enter' && !e.shiftKey && t.trim()) { e.preventDefault(); salvar(t) }
        }} />
      <div className="es-lin"><button className="btn-t peq" disabled={!t.trim()}>Guardar</button><button type="button" className="btn-t cont peq" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}

function ItemNota({ n, irPara, explicar, wiki }: { n: Nota; irPara: () => void; explicar: () => void; wiki: () => void }) {
  const { rodar } = useRodar()
  const [editar, setEditar] = useState(false)
  const [t, setT] = useState(n.texto)
  if (editar) return (
    <form className="es-escr" onSubmit={e => { e.preventDefault(); rodar(() => salvarNota({ id: n.id, aula_id: n.aula_id, texto: t }), 'Nota alterada', () => setEditar(false)) }}>
      <textarea autoFocus rows={4} maxLength={5000} value={t} aria-label="Nota" onChange={e => setT(e.target.value)} />
      <div className="es-lin"><button className="btn-t peq" disabled={!t.trim()}>Guardar</button><button type="button" className="btn-t cont peq" onClick={() => { setT(n.texto); setEditar(false) }}>Cancelar</button></div></form>
  )
  return (
    <div className="es-nt">
      {n.segundo != null ? <button className="m" onClick={irPara} title="Voltar a este minuto">{relogio(n.segundo)}</button> : <span className="m">aula</span>}
      <div className="es-tx">{n.texto}{n.da_ia && <small>Feita com o Gemini</small>}</div>
      <Menu rotulo="Opções da nota" itens={[
        { nome: 'Explicar com o Gemini', icone: Sparkles, fazer: explicar }, { nome: 'O que é isso? (selecione antes)', icone: Search, fazer: wiki },
        { nome: 'Editar', icone: Pencil, fazer: () => { setT(n.texto); setEditar(true) } }, { nome: 'Apagar', icone: Trash2, fazer: () => { if (confirm('Apagar esta nota?')) rodar(() => apagarNota(n.id), 'Nota apagada') } }]} />
    </div>
  )
}

function FormPalavra({ segundo, salvar, fechar }: { segundo: number | null; salvar: (d: { palavra: string; significado: string; frase: string }) => void; fechar: () => void }) {
  const [d, setD] = useState({ palavra: '', significado: '', frase: '' })
  const ref = useAVista()
  return (
    <form ref={ref} className="es-escr" onSubmit={e => { e.preventDefault(); if (d.palavra.trim()) salvar(d) }} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); fechar() } }}>
      <b>Palavra{segundo != null ? ` em ${relogio(segundo)}` : ''}</b>
      <input autoFocus required maxLength={200} placeholder="Palavra ou termo" value={d.palavra} onChange={e => setD({ ...d, palavra: e.target.value })} />
      <input maxLength={1000} placeholder="Significado ou tradução" value={d.significado} onChange={e => setD({ ...d, significado: e.target.value })} />
      <input maxLength={1000} placeholder="Frase de exemplo (opcional)" value={d.frase} onChange={e => setD({ ...d, frase: e.target.value })} />
      <div className="es-lin"><button className="btn-t peq" disabled={!d.palavra.trim()}>Guardar</button><button type="button" className="btn-t cont peq" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}

function ItemPalavra({ p, voz, irPara, explicar, wiki }: { p: Palavra; voz?: string; irPara: () => void; explicar: () => void; wiki: () => void }) {
  const { rodar } = useRodar()
  const falar = () => { const u = new SpeechSynthesisUtterance(p.palavra); u.lang = voz!; speechSynthesis.cancel(); speechSynthesis.speak(u) }
  return (
    <div className="es-nt">
      {p.segundo != null ? <button className="m" onClick={irPara} title="Ver o trecho (4 s antes)">{relogio(p.segundo)}</button> : <span className="m">palavra</span>}
      <div className="es-tx"><b>{p.palavra}</b>{p.significado && `, ${p.significado}`}{p.frase && <small>{p.frase}</small>}</div>
      <span className="fim">{voz && <button className="es-ic" onClick={falar} aria-label={`Ouvir ${p.palavra}`}><Volume2 size={17} /></button>}
        <Menu rotulo="Opções da palavra" itens={[{ nome: 'Explicar com o Gemini', icone: Sparkles, fazer: explicar }, { nome: 'O que é isso?', icone: Search, fazer: wiki },
          { nome: 'Apagar', icone: Trash2, fazer: () => { if (confirm(`Apagar "${p.palavra}"?`)) rodar(() => apagarPalavra(p.id), 'Palavra apagada') } }]} /></span>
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
      <p>{noPc ? <>“{noPc}”. Ligue a ponte do PC ou envie o arquivo para ler e grifar aqui.</> : 'Envie o arquivo para ler e grifar aqui.'}</p>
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
        : <p>{FALTA_0034}</p>}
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
      <p>{estado === 'testando' ? 'Um instante.' : estado === 'chave' ? 'Copie de novo o código da janela da ponte na página da Ponte.' : 'No PC: a janela da ponte está aberta? O Tailscale está ligado aqui também?'}</p>
      {estado !== 'testando' && <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button className="btn-t claro" onClick={() => testar(true)}>Tentar de novo</button>
        {fora && /^https?:/.test(fora) && <a className="btn-t claro" href={fora} target="_blank" rel="noreferrer"><ExternalLink size={16} />Abrir no Telegram</a>}
      </p>}
      {estado !== 'testando' && extra}
    </div></div></div>
  )
}

/** A área de cima: o player do YouTube ou a fonte que a aula tiver (a apostila é a MidiaPdf). */
function Midia({ fonte, ponte, lerInicio, controle, aoGuardar, aoFim }: { fonte: FonteAberta | null; ponte: Ponte | null; lerInicio: () => Promise<number>; controle: { current: Controle | null }; aoGuardar: (t: number) => void; aoFim: () => void }) {
  if (!fonte) return <div className="es-video"><div className="es-sem-video"><div><b>Esta aula ainda não tem fonte</b><p>No botão Fontes e PDFs, ponha um vídeo, PDF ou link.</p></div></div></div>
  const vid = fonte.tipo === 'youtube' ? (fonte.ref || idDoYoutube(fonte.url ?? '')) : null
  if (vid) return <PlayerYoutube key={vid} videoId={vid} lerInicio={lerInicio} controle={controle} duracao={fonte.duracao ?? 0} incorporavel={fonte.titulo !== 'sem incorporar'} aoGuardar={aoGuardar} aoFim={aoFim} />
  const np = ponte ? naPonte(ponte, fonte) : null
  if (np?.tipo === 'video') return <PelaPonte ponte={ponte!} fora={fonte.url}>{() => <PlayerVideo src={np.url} lerInicio={lerInicio} controle={controle} duracao={fonte.duracao ?? 0} aoGuardar={aoGuardar} aoFim={aoFim} abrirFora={fonte.url} />}</PelaPonte>
  if (np?.tipo === 'audio' && !fonte.url?.startsWith('http')) return <PelaPonte ponte={ponte!} fora={fonte.url}>{() => <div className="es-video" style={{ aspectRatio: 'auto', padding: 24, display: 'grid', placeItems: 'center' }}><audio controls src={np.url} style={{ width: '100%', maxWidth: 640, position: 'static', height: 54 }} /></div>}</PelaPonte>
  if (fonte.tipo === 'audio' && fonte.url) return <div className="es-video" style={{ aspectRatio: 'auto', padding: 24, display: 'grid', placeItems: 'center' }}><audio controls src={fonte.url} style={{ width: '100%', maxWidth: 640, position: 'static', height: 54 }} /></div>
  const textos: Record<string, [string, string]> = {
    telegram: ['Esta aula está no Telegram', 'Para tocar aqui, ligue a ponte do PC. Ou abra no Telegram.'],
    link: ['Esta aula é uma página', 'Abre numa aba nova.'],
    livro: [fonte.titulo || 'Livro', fonte.paginas ? `Páginas ${fonte.paginas}.` : 'Leia no livro e volte para concluir.'],
    youtube: ['Link do YouTube sem vídeo', 'Confira o link no botão Fontes e PDFs.'],
  }
  const [t, p] = textos[fonte.tipo] ?? textos.link
  return (
    <div className="es-video"><div className="es-sem-video"><div>
      <b>{t}</b><p>{p}</p>
      {fonte.url && <a className="btn-t claro" href={fonte.url} target="_blank" rel="noreferrer"><ExternalLink size={16} />{fonte.tipo === 'telegram' ? 'Abrir no Telegram' : 'Abrir'}</a>}
    </div></div></div>
  )
}
