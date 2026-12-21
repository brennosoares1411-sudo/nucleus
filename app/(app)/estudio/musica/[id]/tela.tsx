'use client'
// Estúdio · uma música: a letra inteira na cor dela, o áudio sempre à mão embaixo e o resto a um toque.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Ellipsis } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { cor } from '../../../base-musica'
import { MAX_BYTES, mimeDoArquivo, picos as calcularPicos, tituloDoArquivo } from '@/lib/estudio-audio'
import { iniciosDosBlocos } from '@/lib/estudio-ab'
import { SESSAO_MS } from '@/lib/estudio'
import type { ItemFila } from '@/lib/fila-audio'
import { comAcordes } from '@/lib/letra-acordes'
import { lerTexto, paraTexto } from '@/lib/letra-texto'
import type { DadosMusica, Fita } from '../../dados'
import { apagarMusica } from '../../acoes'
import { fecharSessao, gravarTransposicao, salvarRascunho, salvarTexto } from '../../acoes-letra'
import { decodificar } from '../../analise'
import { guardarFita, ouvirFila, rodarFila } from '../../fila'
import { Gravar } from '../../gravar'
import { Cifra, PartesDaLetra, type Parte } from './letra'
import { Paineis, type NomePainel } from './paineis'
import { Tocador, usePlayer } from './player'
import '../../estudio.css'

const ESPERA = 1200
let chave = 0
const comoPartes = (texto: string): Parte[] => lerTexto(texto).map(s => ({ k: `p${++chave}`, nome: s.nome, letra: s.letra }))
const comoTexto = (ps: Parte[]) => ps.map(p => p.letra.trim() ? `# ${p.nome}\n${p.letra}` : `# ${p.nome}`).join('\n\n')

export function TelaMusica({ d, gravarJa, audioInicial, primeira }: { d: DadosMusica; gravarJa: boolean; audioInicial: string | null; primeira: boolean }) {
  const m = d.musica, router = useRouter()
  const { rodar, avisar } = useRodar()

  // ---------- letra: salva sozinha pouco depois de parar de escrever ----------
  const derivado = paraTexto(d.blocos)
  const [partes, setPartes] = useState<Parte[]>(() => { const p = comoPartes(derivado); return !p.length && primeira ? [{ k: `p${++chave}`, nome: 'Verso 1', letra: '' }] : p })
  const [ativa, setAtiva] = useState(0)
  const [salvo, setSalvo] = useState<'' | 'indo' | 'erro'>('')
  const focar = useRef(primeira), atual = useRef(partes), ultimo = useRef(derivado), relogio = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const sessao = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), sujo = useRef(false), indo = useRef<Promise<boolean> | null>(null)
  const escrevendo = () => Boolean(document.activeElement?.classList.contains('ativa'))
  // o que mudou fora daqui (versão restaurada, outra aba) entra na letra, se nada estiver por salvar
  useEffect(() => {
    if (relogio.current || indo.current || escrevendo() || derivado === comoTexto(atual.current)) return
    if (ultimo.current === derivado) return
    const p = comoPartes(derivado); atual.current = p; ultimo.current = derivado; setPartes(p); setAtiva(a => Math.min(a, Math.max(0, p.length - 1)))
  }, [derivado])

  const fechar = useCallback(() => { clearTimeout(sessao.current); if (sujo.current) { sujo.current = false; void fecharSessao(m.id) } }, [m.id])
  const gravar = useCallback(async (): Promise<boolean> => {
    clearTimeout(relogio.current); relogio.current = undefined
    if (indo.current) await indo.current
    const t = comoTexto(atual.current)
    if (t === ultimo.current) return true
    setSalvo('indo')
    indo.current = salvarTexto(m.id, t).then(r => r.erro ?? '', () => 'Sem conexão.').then(erro => {
      indo.current = null
      if (erro) { setSalvo('erro'); relogio.current ??= setTimeout(() => void gravar(), 8000); return false }
      ultimo.current = t; sujo.current = true; setSalvo('')
      clearTimeout(sessao.current); sessao.current = setTimeout(fechar, SESSAO_MS)
      return true
    })
    return indo.current
  }, [m.id, fechar])
  const por = (ps: Parte[], ja = false) => {
    atual.current = ps; setPartes(ps)
    clearTimeout(relogio.current); relogio.current = setTimeout(() => void gravar(), ja ? 0 : ESPERA)
  }
  useEffect(() => {
    const some = () => { if (document.visibilityState === 'hidden') { void gravar().then(fechar); void gravarRasc() } }
    const antes = (e: BeforeUnloadEvent) => { if (relogio.current || indo.current) { void gravar(); e.preventDefault() } }
    document.addEventListener('visibilitychange', some); window.addEventListener('beforeunload', antes)
    return () => { document.removeEventListener('visibilitychange', some); window.removeEventListener('beforeunload', antes); if (relogio.current) void gravar().then(fechar); else fechar(); void gravarRasc() }
  }, [gravar, fechar]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Escreveu na caixa: os acordes continuam no lugar. Um "# Refrão" digitado abre uma parte nova. */
  const escrever = (i: number, puro: string) => {
    const p = partes[i], letra = comAcordes(p.letra, puro)
    const secs = /\n/.test(puro) ? lerTexto(`# ${p.nome}\n${letra}`) : []
    if (secs.length > 1 && puro.endsWith('\n')) {
      const novas = secs.map((s, k) => ({ k: k ? `p${++chave}` : p.k, nome: s.nome, letra: s.letra }))
      focar.current = true; setAtiva(i + novas.length - 1)
      return por([...partes.slice(0, i), ...novas, ...partes.slice(i + 1)])
    }
    por(partes.map((x, j) => j === i ? { ...x, letra } : x))
  }
  const novaParte = (tipo: string) => {
    const n = partes.filter(p => p.nome.toLowerCase().startsWith(tipo.toLowerCase())).length
    // refrão e pré voltam iguais; verso e ponte seguem numerados
    const nome = tipo === 'Verso' ? `Verso ${n + 1}` : tipo === 'Ponte' && n ? `Ponte ${n + 1}` : tipo
    focar.current = true; setAtiva(partes.length); por([...partes, { k: `p${++chave}`, nome, letra: '' }], true)
  }

  // ---------- rascunho ----------
  const [rasc, setRasc] = useState(d.rascunho)
  const rascRef = useRef(d.rascunho), rascSalvo = useRef(d.rascunho), rascT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => { if (rascRef.current === rascSalvo.current && d.rascunho !== rascSalvo.current) { rascRef.current = rascSalvo.current = d.rascunho; setRasc(d.rascunho) } }, [d.rascunho])
  const gravarRasc = async () => {
    clearTimeout(rascT.current)
    const t = rascRef.current
    if (t === rascSalvo.current) return
    const r = await salvarRascunho(m.id, t).catch(() => ({ erro: 'Sem conexão: o rascunho ainda não foi salvo.' }))
    if (r.erro) { avisar(r.erro); rascT.current = setTimeout(() => void gravarRasc(), 8000) } else rascSalvo.current = t
  }
  const mudarRasc = (t: string) => { rascRef.current = t; setRasc(t); clearTimeout(rascT.current); rascT.current = setTimeout(() => void gravarRasc(), ESPERA) }

  // ---------- áudios ----------
  const [fila, setFila] = useState<ItemFila[]>([])
  useEffect(() => ouvirFila(e => setFila(e.itens)), [])
  const audios: Fita[] = [...fila.filter(i => i.musica_id === m.id && !d.audios.some(a => a.id === i.id)).map((i): Fita => ({ id: i.id, tipo: 'audio', titulo: i.titulo, texto: null, origem: i.origem, duracao: i.duracao, mime: i.mime, tamanho: i.tamanho,
    picos: i.picos, drive_id: null, musica_id: m.id, criada_em: i.criada_em, papel: i.papel ?? null, grade: 0, tom: i.analise?.tom ?? null, tom_alt: i.analise?.tom_alt ?? null, tom_ok: false, bpm: i.analise?.bpm ?? null, bpm_alt: i.analise?.bpm_alt ?? null,
    bpm_ok: false, sem_tempo: false, aparar_ini: null, aparar_fim: null, marcadores: [], analisada: Boolean(i.analise) })), ...d.audios]
  const p = usePlayer(audios, audioInicial === '1' ? null : audioInicial, avisar)
  const arquivo = useRef<HTMLInputElement>(null)
  const enviar = async (arqs: File[]) => {
    for (const f of arqs) {
      if (f.size > MAX_BYTES) { avisar(`Maior que 200 MB: ${f.name}`); continue }
      const buf = f.size <= 60e6 ? await decodificar(f) : null
      try { await guardarFita({ id: crypto.randomUUID(), titulo: tituloDoArquivo(f.name), audio: f, mime: mimeDoArquivo(f.name, f.type), duracao: buf?.duration ?? 0, picos: buf ? calcularPicos(buf.getChannelData(0)) : [], origem: 'importada', musica_id: m.id }) }
      catch { return avisar('Não deu para guardar no aparelho.') }
    }
    avisar('Enviando para o seu Drive.')
    void rodarFila().then(() => router.refresh())
  }

  // ---------- tela ----------
  const [cifra, setCifra] = useState(false)
  const [tr, setTr] = useState(0)
  const [silabas, setSilabas] = useState(false)
  const [painel, setPainel] = useState<NomePainel | null>(audioInicial ? 'audios' : null)
  const [parteSel, setParteSel] = useState<number | null>(null)
  const [grava, setGrava] = useState<null | { auto: boolean; beat: Fita | null }>(gravarJa ? { auto: false, beat: null } : null)
  const abrirGravar = (beat: Fita | null = null) => { p.parar(); setPainel(null); setGrava({ auto: true, beat }) }
  useEffect(() => { if (gravarJa || audioInicial || primeira) window.history.replaceState(null, '', `/estudio/musica/${m.id}`) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const voltar = async () => {
    p.parar(); void gravarRasc()
    // aberta e deixada em branco: não vira lixo na lista
    if (m.titulo === 'Sem nome' && !audios.length && !rasc.trim() && !d.escritas.length && !d.referencias.length && !d.anexos.length && !d.noMural && partes.every(x => !x.letra.trim())) {
      clearTimeout(relogio.current); relogio.current = undefined; ultimo.current = comoTexto(atual.current)
      await indo.current; await apagarMusica(m.id)
    } else if (!await gravar() && !confirm('A letra ainda não foi salva (sem conexão). Sair mesmo assim?')) return
    router.push('/estudio')
  }
  // no iPhone o teclado cobre a página: a tela acompanha o que sobra
  const pagina = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const v = window.visualViewport, e = pagina.current
    if (!v || !e) return
    const caber = () => { const teclado = window.innerHeight - v.height > 120 && matchMedia('(max-width: 700px), (max-height: 500px)').matches; e.style.top = teclado ? `${v.offsetTop}px` : ''; e.style.height = teclado ? `${v.height}px` : ''; e.classList.toggle('teclando', teclado) }
    v.addEventListener('resize', caber); v.addEventListener('scroll', caber)
    return () => { v.removeEventListener('resize', caber); v.removeEventListener('scroll', caber) }
  }, [])
  // espaço toca e para, x troca na comparação
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, button, [role=dialog]')) return
      if (e.key === ' ') { e.preventDefault(); p.alternar() } else if (e.key.toLowerCase() === 'x' && p.b) p.trocar()
    }
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f)
  })

  const alinhados = d.blocos.length === partes.length ? d.blocos : null
  const temLetra = partes.length > 0
  const marcas = p.atual && p.dur ? [...p.atual.marcadores.map(x => x.t), ...(alinhados ? iniciosDosBlocos(alinhados, m.bpm, p.atual.grade).map(x => x.ini).filter(Boolean) : [])].filter(t => t < p.dur).map(t => t / p.dur) : []
  return (
    <main className="nm" data-faixa="estudio">
      {p.nos}
      <input ref={arquivo} type="file" multiple hidden accept="audio/*,.opus,.m4a,.mp3,.wav,.aac,.flac" onChange={e => { const l = [...e.target.files ?? []]; e.target.value = ''; if (l.length) void enviar(l) }} />
      <div className="nm-cheia nm-cor" style={cor(m.cor ?? '#6aa5ff')} ref={pagina}>
        <header className="nm-cab">
          <button className="nm-ic" onClick={() => void voltar()} aria-label="Voltar"><ChevronLeft size={26} /></button>
          <h1 className="titulo"><button onClick={() => setPainel('nome')} aria-label={`${m.titulo}. Mudar o nome`}>{m.titulo}</button></h1>
          {salvo === 'erro' && <button className="nm-bt" onClick={() => void gravar()}>Não salvou. Tentar</button>}
          {temLetra && <button className="nm-bt" aria-pressed={cifra} onClick={() => { setCifra(!cifra); setTr(0) }}>Cifra</button>}
          {temLetra && <button className="nm-bt el-pc" onClick={() => setPainel('estrutura')}>Estrutura</button>}
          <button className="nm-ic" onClick={() => setPainel('mais')} aria-label="Mais desta música"><Ellipsis size={24} /></button>
        </header>
        <div className="el-corpo">
          {cifra && temLetra ? <div className="el-col"><Cifra partes={partes} tom={m.tom} tr={tr} setTr={setTr} mudar={(i, letra) => por(partes.map((x, j) => j === i ? { ...x, letra } : x))}
            gravarTom={() => rodar(async () => { if (!await gravar()) return { erro: 'A letra ainda não foi salva.' }; return gravarTransposicao(m.id, tr) }, 'Acordes no tom novo.', () => setTr(0))} /></div>
            : temLetra ? <div className="el-letra nm-rola">
              <PartesDaLetra musica={m.id} partes={partes} blocos={alinhados} ativa={ativa} setAtiva={setAtiva} mudar={escrever} silabas={silabas} minhas={d.minhasRimas} focar={focar} abrirParte={i => { setParteSel(i); setPainel('estrutura') }} />
              <div className="nm-chs quebra">{['Verso', 'Pré-refrão', 'Refrão', 'Ponte'].map(n => <button key={n} className="nm-bt" onClick={() => novaParte(n)}>+ {n}</button>)}</div>
            </div>
            : <div className="el-letra nm-rola"><p className="el-vazia">Sem letra ainda.</p><p style={{ margin: '8px 0 18px', maxWidth: '42ch', lineHeight: 1.45 }}>{audios.length ? 'Escreva ouvindo, ou peça à IA um rascunho do que você cantou.' : 'Comece por uma frase.'}</p>
              <div className="nm-chs quebra"><button className="nm-bt cheio" onClick={() => novaParte('Verso')}>Escrever o primeiro verso</button>
                {audios.length > 0 && <button className="nm-bt" onClick={() => setPainel('audio')}>Tirar a letra do áudio</button>}
                <button className="nm-bt" onClick={() => setPainel('colar')}>Colar um texto</button></div></div>}
          <aside className="el-rasc"><h2>Rascunho</h2><textarea value={rasc} onChange={e => mudarRasc(e.target.value)} aria-label="Rascunho" placeholder="Palavras e frases ainda sem lugar" maxLength={50000} /></aside>
        </div>
        <Tocador p={p} marcas={marcas} abrirAudios={() => setPainel('audios')} enviar={() => arquivo.current?.click()} gravar={() => abrirGravar()} />
      </div>
      {painel && <Paineis nome={painel} ir={x => { setPainel(x); if (x !== 'estrutura') setParteSel(null) }} d={d} audios={audios} p={p} partes={partes} alinhados={alinhados} parteSel={parteSel} setParteSel={setParteSel}
        porPartes={ps => { por(ps, true); setAtiva(a => Math.min(a, Math.max(0, ps.length - 1))) }} gravarLetra={gravar} rasc={rasc} mudarRasc={mudarRasc} gravarRasc={gravarRasc} enviar={() => arquivo.current?.click()} gravar={abrirGravar} silabas={silabas} setSilabas={setSilabas} />}
      {grava && <Gravar auto={grava.auto} musica={{ id: m.id, titulo: m.titulo }} beat={grava.beat} fechar={() => setGrava(null)} />}
    </main>
  )
}
