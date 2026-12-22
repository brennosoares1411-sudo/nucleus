'use client'
// Estúdio · Importar conversa do WhatsApp: abrir o .zip, escolher o que é música, o Gemini lê, conferir os grupos e importar.
// O .zip nunca sobe: cada áudio aprovado sai dele e vai para o Drive pela fila de sempre. Tudo o que foi feito fica guardado neste navegador.
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, FileUp, Pause, Play } from 'lucide-react'
import '../../base-musica.css'
import '../estudio.css'
import './importar.css'
import { Painel, tempo } from '../../base-musica'
import { useItens } from '../../itens'
import { MAX_BYTES, mimeDoArquivo, tituloPadrao } from '@/lib/estudio-audio'
import { agrupar, indiceZip, lerConversa, montarItens, type AudioLido, type EntradaZip, type Item, type TextoLido } from '@/lib/whats'
import { importarMusica } from '../acoes-importar'
import { analisar, decodificar } from '../analise'
import { armazem, estadoFila, guardarFita, rodarFila } from '../fila'
import { abrirEntrada, comecoLeve, guardar, lerDe, lerGuardado, type Grupo, type Guardado, type Nota } from './guardado'

const n0 = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`
const dia = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))
const tituloWhats = (em: string) => `WhatsApp · ${tituloPadrao(new Date(em)).replace(/^Ideia /, '')}`
/** Vídeo começa desmarcado; o resto, marcado. */
const estaFora = (i: Item, x?: Nota) => x?.fora ?? i.tipo === 'video'
const LIMITE_ENVIO = 4.2 * 1024 * 1024
class Limite extends Error {}

async function perguntar<T>(corpo: BodyInit, tipo: string): Promise<T> {
  const r = await fetch('/api/estudio/importar', { method: 'POST', headers: { 'Content-Type': tipo }, body: corpo }), j = await r.json().catch(() => ({}))
  if (r.status === 429) throw new Limite(j.erro)
  if (!r.ok) throw new Error(j.erro ?? `Erro ${r.status}`)
  return j as T
}

type Conversa = { zip: File; entradas: Map<string, EntradaZip>; itens: Item[]; audiosFora: number }
type Passo = 'escolher' | 'ler' | 'conferir'
const TIPOS = { tudo: 'Tudo', audio: 'Áudios', texto: 'Textos', video: 'Vídeos' }

export function TelaImportar({ musicas }: { musicas: { id: string; titulo: string }[] }) {
  const { avisar } = useItens()
  const [conv, setConv] = useState<Conversa | null>(null), [passo, setPasso] = useState<Passo>('escolher'), [abrindo, setAbrindo] = useState(false)
  const [g, setG] = useState<Guardado>({ notas: {}, grupos: [] }), atual = useRef(g), sujo = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [rodando, setRodando] = useState(''), parar = useRef(false), [recado, setRecado] = useState('')
  const arquivo = useRef<HTMLInputElement>(null)

  // ---------- guardar o progresso ----------
  const gravarJa = async () => { clearTimeout(sujo.current); await guardar(atual.current) }
  const mudar = (f: (g: Guardado) => Guardado) => {
    atual.current = f(atual.current); setG(atual.current)
    clearTimeout(sujo.current); sujo.current = setTimeout(() => void guardar(atual.current).catch(() => avisar('Não deu para guardar o progresso neste navegador.')), 400)
  }
  const anotar = (m: Record<string, Nota>) => mudar(x => { const notas = { ...x.notas }; for (const k in m) notas[k] = { ...notas[k], ...m[k] }; return { ...x, notas } })
  const mudarGrupo = (id: string, m: Partial<Grupo>) => mudar(x => ({ ...x, grupos: x.grupos.map(y => y.id === id ? { ...y, ...m } : y) }))
  useEffect(() => {
    if (!rodando) return
    const segura = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', segura)
    return () => window.removeEventListener('beforeunload', segura)
  }, [rodando])
  useEffect(() => () => { parar.current = true }, [])

  // ---------- 1. abrir ----------
  const abrir = async (f: File) => {
    setAbrindo(true)
    try {
      const lista = await indiceZip(lerDe(f), f.size)
      const txts = lista.filter(e => /\.txt$/i.test(e.nome)), txt = txts.find(e => /(^|\/)_chat\.txt$/i.test(e.nome)) ?? txts.find(e => /whatsapp/i.test(e.nome)) ?? txts[0]
      if (!txt) throw new Error('Não achei a conversa dentro do .zip. Ele precisa ser o arquivo de Exportar conversa do WhatsApp.')
      const c = lerConversa(await (await abrirEntrada(f, txt, 'text/plain')).text())
      const m = montarItens(c.mensagens, lista.map(e => e.nome), c.audiosFora)
      if (!m.itens.length) throw new Error('A conversa abriu, mas não achei mensagens nela.')
      atual.current = await lerGuardado().catch(() => atual.current); setG(atual.current)
      setConv({ zip: f, entradas: new Map(lista.map(e => [e.nome, e])), ...m })
      setPasso(atual.current.grupos.some(x => !x.feito) ? 'conferir' : 'escolher')
    } catch (e) { avisar((e as Error).message) } finally { setAbrindo(false) }
  }
  const blobDe = (i: Item) => { const e = conv!.entradas.get(i.arquivo!)!; return abrirEntrada(conv!.zip, e, mimeDoArquivo(e.nome, '')) }

  // ---------- ouvir ----------
  const [toca, setToca] = useState<{ k: string; url: string } | null>(null), [on, setOn] = useState(false), som = useRef<HTMLAudioElement>(null)
  useEffect(() => () => { if (toca) URL.revokeObjectURL(toca.url) }, [toca])
  const ouvir = async (i: Item) => {
    if (toca?.k === i.k) { if (som.current?.paused) void som.current.play(); else som.current?.pause(); return }
    try { setToca({ k: i.k, url: URL.createObjectURL(await blobDe(i)) }) } catch (e) { avisar((e as Error).message) }
  }
  const botaoOuvir = (i: Item) => { const s = on && toca?.k === i.k; return <button className="nm-ic" onClick={() => void ouvir(i)} aria-label={s ? 'Pausar' : 'Ouvir'}>{s ? <Pause size={18} /> : <Play size={18} />}</button> }

  // ---------- 2. escolher ----------
  const [tipo, setTipo] = useState<keyof typeof TIPOS>('tudo'), [autor, setAutor] = useState(''), [busca, setBusca] = useState('')
  const itens = useMemo(() => conv?.itens ?? [], [conv]), porK = useMemo(() => new Map(itens.map(i => [i.k, i])), [itens])
  const autores = useMemo(() => [...new Set(itens.map(i => i.autor).filter(Boolean))], [itens])
  const livres = itens.filter(i => !g.notas[i.k]?.feito), b = norm(busca.trim())
  const vistos = livres.filter(i => (tipo === 'tudo' || i.tipo === tipo) && (!autor || i.autor === autor) && (!b || norm(i.texto).includes(b)))
  const dentro = livres.filter(i => !estaFora(i, g.notas[i.k])), porLer = dentro.filter(i => !g.notas[i.k]?.lido)
  const falhas = dentro.filter(i => g.notas[i.k]?.lido && g.notas[i.k]?.falha)

  // ---------- 3. ler com o Gemini ----------
  /** No limite por minuto, espera e tenta de novo; se insistir, é o limite do dia. */
  async function comCalma<T>(f: () => Promise<T>): Promise<T> {
    for (let vez = 0; ; vez++) {
      try { return await f() } catch (e) {
        if (!(e instanceof Limite) || vez >= 3) throw e
        for (let s = 60; s > 0; s--) { if (parar.current) throw e; setRodando(`O Gemini pediu uma pausa. Continuo em ${s} s.`); await espera(1000) }
      }
    }
  }
  const lerTudo = async () => {
    parar.current = false; setRecado('')
    const textos = porLer.filter(i => i.tipo === 'texto'), sons = porLer.filter(i => i.tipo !== 'texto'), total = porLer.length
    let feitas = 0
    const passoDe = () => setRodando(`Lendo ${Math.min(total, feitas + 1).toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}`)
    try {
      while (textos.length && !parar.current) {
        passoDe()
        const lote: Item[] = []
        for (let c = 0; textos.length && lote.length < 30 && (!lote.length || c + Math.min(3000, textos[0].texto.length) <= 10000);) { c += Math.min(3000, textos[0].texto.length); lote.push(textos.shift()!) }
        try {
          const r = await comCalma(() => perguntar<{ itens: TextoLido[] }>(JSON.stringify({ textos: lote.map(i => i.texto.slice(0, 3000)) }), 'application/json'))
          anotar(Object.fromEntries(lote.map((i, n) => [i.k, { lido: true, falha: undefined, ...r.itens[n] }])))
        } catch (e) { if (e instanceof Limite || !navigator.onLine) throw e; anotar(Object.fromEntries(lote.map(i => [i.k, { lido: true, tipo: 'nota' as const, falha: (e as Error).message }]))) }
        feitas += lote.length
        await espera(3000)
      }
      for (const i of sons) {
        if (parar.current) break
        passoDe()
        const nota: Nota = { lido: true, falha: undefined }
        try {
          const blob = await blobDe(i)
          if (blob.size > MAX_BYTES) throw new Error('Maior que 200 MB: não cabe no Estúdio.')
          const buf = blob.size <= 60e6 ? await decodificar(blob) : null
          if (buf) Object.assign(nota, await analisar(buf))
          const vai = i.tipo === 'audio' && blob.size <= LIMITE_ENVIO ? blob : buf ? await comecoLeve(buf) : null
          if (!vai) throw new Error('Grande demais para transcrever.')
          Object.assign(nota, await comCalma(() => perguntar<AudioLido>(vai, vai.type)))
        } catch (e) { if (e instanceof Limite || !navigator.onLine) throw e; nota.falha = (e as Error).message }
        anotar({ [i.k]: nota })
        feitas++
        await espera(3000)
      }
      if (!parar.current) { montar(); setPasso('conferir') }
    } catch (e) {
      setRecado(e instanceof Limite ? 'O Gemini grátis chegou ao limite de hoje. O que já foi lido está guardado: volte amanhã, abra o mesmo .zip e continue.' : 'A internet caiu. O que já foi lido está guardado; continue quando ela voltar.')
    } finally { setRodando(''); await gravarJa().catch(() => null) }
  }

  // ---------- 4. grupos ----------
  /** Só o que ainda não está em grupo entra em grupos novos: o que você já arrumou não muda. */
  const montar = () => mudar(x => {
    const ja = new Set(x.grupos.flatMap(y => y.itens))
    const soltos = itens.filter(i => { const y = x.notas[i.k]; return !ja.has(i.k) && !y?.feito && !estaFora(i, y) && y?.lido && y.tipo !== 'nada' })
    const novos = agrupar(soltos.map(i => ({ k: i.k, em: i.em, letra: i.tipo === 'texto' ? i.texto : x.notas[i.k]?.letra ?? '' })))
    return { ...x, grupos: [...x.grupos, ...novos.map(ks => novoGrupo(ks, x.notas))] }
  })
  const novoGrupo = (ks: string[], notas: Record<string, Nota>): Grupo => {
    const com = (f: (n: Nota) => unknown) => ks.map(k => notas[k]).find(n => n?.titulo && f(n))?.titulo
    return { id: crypto.randomUUID(), itens: ks, destino: null, titulo: com(n => n.tipo === 'letra') || com(n => n.letra) || com(() => true) || tituloWhats(porK.get(ks[0])!.em) }
  }
  const trazer = (k: string) => { anotar({ [k]: { tipo: 'nota', fora: false } }); mudar(x => ({ ...x, grupos: [...x.grupos, novoGrupo([k], x.notas)] })) }
  const semItens = (gs: Grupo[], ks: string[]) => gs.map(y => y.feito ? y : { ...y, itens: y.itens.filter(k => !ks.includes(k)) }).filter(y => y.itens.length)
  const [mover, setMover] = useState<{ ks: string[]; de: string; grupo: boolean } | null>(null), [alvo, setAlvo] = useState('')
  const levar = (para: string | null) => {
    if (!mover) return
    mudar(x => {
      const resto = semItens(x.grupos, mover.ks)
      return { ...x, grupos: para ? resto.map(y => y.id === para ? { ...y, itens: [...y.itens, ...mover.ks] } : y) : [novoGrupo(mover.ks, x.notas), ...resto] }
    })
    setMover(null)
  }
  // itens de outra conversa (outro .zip) continuam guardados, só não aparecem agora
  const itensDe = (y: Grupo) => y.itens.map(k => porK.get(k)).filter((i): i is Item => Boolean(i)).filter(i => !estaFora(i, g.notas[i.k])).sort((p, q) => p.em.localeCompare(q.em))
  const grupos = g.grupos.filter(y => !y.feito && itensDe(y).length), aImportar = grupos.filter(y => !y.fora)
  const naoMusica = livres.filter(i => g.notas[i.k]?.tipo === 'nada' && !estaFora(i, g.notas[i.k]) && !g.grupos.some(y => y.itens.includes(i.k)))

  // ---------- 5. importar ----------
  const importar = async () => {
    parar.current = false; setRecado('')
    let feitos = 0
    try {
      for (const y of aImportar) {
        if (parar.current) break
        setRodando(`Importando ${feitos + 1} de ${aImportar.length}: ${y.titulo}`)
        const is = itensDe(y), musica = y.destino ?? y.id, nota = (i: Item) => atual.current.notas[i.k] ?? {}
        const letra = is.filter(i => i.tipo === 'texto' && nota(i).tipo === 'letra').map(i => i.texto).join('\n\n')
        const notas = is.map(i => {
          const x = nota(i)
          if (i.tipo === 'texto') return x.tipo === 'letra' ? '' : i.texto
          return x.letra || x.falado ? [`Transcrição do áudio de ${dia(i.em)} (confira)`, x.letra, x.falado && `Falado: ${x.falado}`].filter(Boolean).join('\n') : ''
        }).filter(Boolean).join('\n\n')
        const r = await importarMusica({ id: musica, nova: !y.destino, titulo: y.titulo, criada_em: is[0].em, letra, notas })
        if (r.erro) throw new Error(r.erro)
        for (const i of is) if (i.tipo !== 'texto' && !nota(i).feito) {
          const id = nota(i).id ?? crypto.randomUUID()
          if (!nota(i).id) { anotar({ [i.k]: { id } }); await gravarJa() } // o id fica guardado antes do envio: repetir não duplica
          const x = nota(i), blob = await blobDe(i)
          if (blob.size > MAX_BYTES) { anotar({ [i.k]: { feito: true } }); setRecado('Um arquivo maior que 200 MB ficou de fora.'); continue }
          await guardarFita({ id, titulo: x.titulo || tituloWhats(i.em), audio: blob, duracao: x.duracao ?? 0, picos: x.picos ?? [], origem: 'whats', musica_id: musica, nova: !y.destino, criada_em: i.em, analise: x.analise })
          anotar({ [i.k]: { feito: true } })
          // poucos por vez no aparelho: espera o Drive receber antes de tirar o próximo do .zip
          for (;;) {
            void rodarFila()
            if ((await armazem.listar()).length < 4 || parar.current) break
            const erro = estadoFila().itens.find(f => f.erro)?.erro
            setRodando(`Importando ${feitos + 1} de ${aImportar.length}: esperando o Drive${estadoFila().offline ? ' (sem internet)' : erro ? ` (${erro})` : ''}`)
            await espera(1500)
          }
          if (parar.current) break
        }
        if (is.some(i => i.tipo !== 'texto' && !nota(i).feito)) break // parou no meio: este grupo continua na lista
        anotar(Object.fromEntries(is.map(i => [i.k, { feito: true }])))
        mudarGrupo(y.id, { feito: true })
        await gravarJa()
        feitos++
      }
      if (feitos) avisar(`${n0(feitos, 'música importada', 'músicas importadas')}.`)
    } catch (e) { setRecado(`Parou: ${(e as Error).message} O que já entrou está guardado; é só continuar.`) } finally { setRodando(''); await gravarJa().catch(() => null) }
  }

  // ---------- tela ----------
  const passos: [Passo, string][] = [['escolher', 'Escolher'], ['ler', 'Ler'], ['conferir', 'Conferir']]
  const pe = (texto: React.ReactNode, botao: React.ReactNode) => <footer className="ei-pe"><span aria-live="polite">{rodando || texto}</span>{rodando ? <button className="nm-bt" onClick={() => { parar.current = true; setRodando('Parando…') }}>Parar</button> : botao}</footer>
  return (
    <main className="nm" data-faixa="estudio">
      <div className="nm-pg">
        <header className="el-alto"><Link href="/estudio" className="nm-ic ei-volta" aria-label="Voltar ao Estúdio"><ArrowLeft size={20} /></Link><h1 className="titulo ei-tit">Importar do WhatsApp</h1>
          {conv && <nav aria-label="Passos">{passos.map(([k, n]) => <button key={k} className="el-aba" aria-current={passo === k ? 'page' : undefined} disabled={Boolean(rodando)} onClick={() => setPasso(k)}>{n}</button>)}</nav>}
        </header>
        <input ref={arquivo} type="file" hidden accept=".zip,application/zip" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void abrir(f) }} />

        {!conv ? <div className="nm-vazio"><h2 className="titulo">Abra a conversa</h2>
          <p>No WhatsApp, use Exportar conversa e Anexar mídia. Depois escolha aqui o .zip, de preferência no PC, pelo Chrome. Ele pode ser grande: é lido neste aparelho e não sobe para lugar nenhum.</p>
          <p className="nm-sv">Se você já começou, escolha o mesmo .zip para continuar de onde parou.</p>
          <button className="nm-bt cheio" onClick={() => arquivo.current?.click()} disabled={abrindo}><FileUp size={18} />{abrindo ? 'Abrindo…' : 'Escolher o .zip'}</button></div>

        : passo === 'escolher' ? <>
          <div className="el-filt">
            <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar nos textos" aria-label="Buscar nos textos" />
            {(Object.keys(TIPOS) as (keyof typeof TIPOS)[]).map(k => <button key={k} className="nm-bt" aria-pressed={tipo === k} onClick={() => setTipo(k)}>{TIPOS[k]}</button>)}
            {autores.length > 1 && <select value={autor} onChange={e => setAutor(e.target.value)} aria-label="Quem mandou"><option value="">Todas as pessoas</option>{autores.map(a => <option key={a}>{a}</option>)}</select>}
            <button className="nm-bt" onClick={() => anotar(Object.fromEntries(vistos.map(i => [i.k, { fora: false }])))}>Marcar estes</button>
            <button className="nm-bt" onClick={() => anotar(Object.fromEntries(vistos.map(i => [i.k, { fora: true }])))}>Desmarcar estes</button>
          </div>
          <div className="nm-rola el-cresce">
            <p className="nm-sv ei-dica">Desmarque o que for pessoal ou não for música. Só o que ficar marcado vai para o Gemini.{conv.audiosFora > 0 && ` ${n0(conv.audiosFora, 'áudio não veio', 'áudios não vieram')} no arquivo: baixe no WhatsApp e exporte de novo se quiser.`}</p>
            {!vistos.length && <p className="nm-sv ei-dica">{livres.length ? 'Nenhuma mensagem com esse filtro.' : 'Tudo desta conversa já foi importado.'}</p>}
            <ul className="ei-lista">{vistos.map(i => { const fora = estaFora(i, g.notas[i.k]); return <li key={i.k} className={fora ? 'fora' : undefined}>
              <label><input type="checkbox" checked={!fora} onChange={() => anotar({ [i.k]: { fora: !fora } })} /><span><small className="nm-num">{dia(i.em)}{autores.length > 1 && i.autor ? `, ${i.autor}` : ''}</small>{i.tipo === 'texto' ? <span className="ei-txt">{i.texto}</span> : i.tipo === 'audio' ? 'Áudio' : 'Vídeo'}</span></label>
              {i.tipo !== 'texto' && botaoOuvir(i)}</li> })}</ul>
          </div>
          {pe(n0(dentro.length, 'mensagem marcada', 'mensagens marcadas'), <button className="nm-bt cheio" disabled={!dentro.length} onClick={() => setPasso('ler')}>Continuar</button>)}
        </>

        : passo === 'ler' ? <>
          <div className="nm-vazio"><h2 className="titulo">{porLer.length ? `Faltam ${porLer.length.toLocaleString('pt-BR')}` : 'Tudo lido'}</h2>
            <p>O Gemini separa letra de nota nos textos e transcreve os áudios. Tom e BPM são calculados neste aparelho. Deixe esta aba aberta; dá para parar e continuar depois.</p>
            {recado && <p role="alert">{recado}</p>}
            {!rodando && dentro.length > porLer.length && porLer.length > 0 && <button className="nm-bt" onClick={() => { montar(); setPasso('conferir') }}>Conferir o que já foi lido</button>}
            {!rodando && falhas.length > 0 && <button className="nm-bt" onClick={() => anotar(Object.fromEntries(falhas.map(i => [i.k, { lido: false, falha: undefined }])))}>Tentar de novo {n0(falhas.length, 'que falhou', 'que falharam')}</button>}</div>
          {pe(`${(dentro.length - porLer.length).toLocaleString('pt-BR')} de ${n0(dentro.length, 'lida', 'lidas')}`, porLer.length ? <button className="nm-bt cheio" onClick={() => void lerTudo()}>Ler com o Gemini</button> : <button className="nm-bt cheio" onClick={() => { montar(); setPasso('conferir') }}>Conferir</button>)}
        </>

        : <>
          <div className="nm-rola el-cresce"><fieldset disabled={Boolean(rodando)} className="ei-grupos">
            {recado && <p role="alert">{recado}</p>}
            <p className="nm-sv">Juntei o que foi mandado em seguida ou repete a mesma letra. Ouça e corrija: melodia parecida sem letra eu não reconheço. A letra que você digitou vai para Letra; transcrições e ideias vão para Notas.</p>
            {!grupos.length && <p>{porLer.length ? 'Nada para conferir ainda. Volte em Ler.' : 'Tudo importado.'} <Link href="/estudio">Ir para a Biblioteca</Link></p>}
            {grupos.map(y => <section key={y.id} className={'nm-cartao' + (y.fora ? ' ei-fora' : '')}>
              <div className="l"><input type="checkbox" checked={!y.fora} onChange={() => mudarGrupo(y.id, { fora: !y.fora })} aria-label={`Importar ${y.titulo}`} />
                {y.destino ? <b className="x">Vai para: {musicas.find(m => m.id === y.destino)?.titulo ?? 'música que já existe'}</b> : <input className="x" value={y.titulo} maxLength={120} onChange={e => mudarGrupo(y.id, { titulo: e.target.value })} aria-label="Nome da música" />}
                <button className="nm-bt" onClick={() => { setAlvo(''); setMover({ ks: y.itens, de: y.id, grupo: true }) }}>Juntar</button></div>
              <ul className="ei-lista">{itensDe(y).map(i => { const x = g.notas[i.k] ?? {}; return <li key={i.k}>
                {i.tipo !== 'texto' && botaoOuvir(i)}
                <span><small className="nm-num">{[dia(i.em), x.duracao && tempo(x.duracao), x.analise?.tom, x.analise?.bpm && `${Math.round(x.analise.bpm)} BPM`].filter(Boolean).join(', ')}</small>
                  <span className="ei-txt">{i.tipo === 'texto' ? i.texto : [x.letra, x.falado && `Falado: ${x.falado}`].filter(Boolean).join('\n') || x.falha || 'Sem palavras'}</span></span>
                <span className="ei-acts">{i.tipo === 'texto' && <select value={x.tipo === 'letra' ? 'letra' : 'nota'} onChange={e => anotar({ [i.k]: { tipo: e.target.value as 'letra' | 'nota' } })} aria-label="Tipo do texto"><option value="letra">Letra</option><option value="nota">Nota</option></select>}
                  <button className="nm-bt" onClick={() => { setAlvo(''); setMover({ ks: [i.k], de: y.id, grupo: false }) }}>Mover</button>
                  <button className="nm-bt" onClick={() => anotar({ [i.k]: { fora: true } })}>Tirar</button></span></li> })}</ul>
            </section>)}
            {naoMusica.length > 0 && <details><summary>{n0(naoMusica.length, 'mensagem que não parece música', 'mensagens que não parecem música')}</summary>
              <ul className="ei-lista">{naoMusica.map(i => <li key={i.k}><span><small className="nm-num">{dia(i.em)}</small><span className="ei-txt">{i.texto}</span></span><button className="nm-bt" onClick={() => trazer(i.k)}>Trazer</button></li>)}</ul></details>}
          </fieldset></div>
          {pe(n0(aImportar.length, 'música para importar', 'músicas para importar'), <button className="nm-bt cheio" disabled={!aImportar.length} onClick={() => void importar()}>Importar</button>)}
        </>}
      </div>
      {toca && <audio ref={som} src={toca.url} autoPlay onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} onError={() => { setOn(false); avisar('Este navegador não toca esse áudio. Tente pelo Chrome no PC.') }} />}
      {mover && <Painel titulo={mover.grupo ? 'Juntar com' : 'Mover para'} fechar={() => setMover(null)}>
        <input type="search" value={alvo} onChange={e => setAlvo(e.target.value)} placeholder="Nome da música" aria-label="Nome da música" />
        {(!mover.grupo || g.grupos.find(y => y.id === mover.de)?.destino) && <button className="nm-op" onClick={() => mover.grupo ? (mudarGrupo(mover.de, { destino: null }), setMover(null)) : levar(null)}>Música nova</button>}
        <h3>Desta conversa</h3>
        {grupos.filter(y => y.id !== mover.de && norm(y.titulo).includes(norm(alvo.trim()))).slice(0, 60).map(y => <button key={y.id} className="nm-op" onClick={() => levar(y.id)}>{y.titulo}</button>)}
        {mover.grupo && <><h3>Já no Estúdio</h3>{musicas.filter(m => norm(m.titulo).includes(norm(alvo.trim()))).slice(0, 60).map(m => <button key={m.id} className="nm-op" onClick={() => { mudarGrupo(mover.de, { destino: m.id }); setMover(null) }}>{m.titulo}</button>)}</>}
      </Painel>}
    </main>
  )
}
