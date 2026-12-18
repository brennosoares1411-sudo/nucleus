'use client'
// Estúdio · a letra inteira num texto só. "# Refrão" começa um bloco; salva sozinho.
// Sílabas e rimas (letra do esquema) aparecem na margem de cada linha; "Ler" mostra a cifra sobre a sílaba. Rascunho e Versões abrem numa gaveta.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, ClipboardPaste, History, Minus, NotebookPen, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { acordesDe, linhasDe, porAcorde } from '@/lib/chordpro'
import { pedacos } from '@/lib/cifra-linha'
import { tomBemol, transporTom } from '@/lib/teoria'
import { diffPalavras, resumoDiff } from '@/lib/diff-palavras'
import { fotoDaLetra, letraDoBloco, SESSAO_MS, textoDaFoto } from '@/lib/estudio'
import { lerTexto, paraTexto, TEXTO_PADRAO, tipoPeloNome, tituloDe } from '@/lib/letra-texto'
import { mediana, metrica, type Metrica } from '@/lib/silabas'
import { esquema, type LinhaRima } from '@/lib/rimas'
import type { Bloco, MinhaRima, Versao } from '../../dados'
import { alternarElisao, apagarVersao, fecharSessao, gravarTransposicao, marcarVersao, restaurarVersao, salvarRascunho, salvarTexto } from '../../acoes-letra'
import { corDoTipo } from './estrutura'
import { corDaRima, palavraNoCursor, Rimas } from './rimas'
import { ColarCifra, Harmonia, mostrarAcorde, Paleta } from './harmonia'

const QUANDO = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const ESPERA = 1200

export function Folha({ musicaId, tom, bpm, blocos, versoes, rascunho, minhasRimas, rimasProntas }: { musicaId: string; tom: string | null; bpm: number | null; blocos: Bloco[]; versoes: Versao[]; rascunho: string; minhasRimas: MinhaRima[]; rimasProntas: boolean }) {
  const { rodar } = useRodar()
  const [modo, setModo] = useState<'escrever' | 'ler' | 'harmonia'>('escrever')
  const [tr, setTr] = useState(0)
  const [graus, setGraus] = useState(false)
  const [colar, setColar] = useState(false)
  const [sil, setSil] = useState(false)
  const [rim, setRim] = useState(false)
  const [palavra, setPalavra] = useState('')
  const [gaveta, setGaveta] = useState<null | 'ras' | 'ver' | 'rim'>(null)
  const rimarCom = (p: string) => { setPalavra(p); setGaveta('rim') }
  const derivado = paraTexto(blocos)
  const [texto, setTexto] = useState(derivado)
  const [estado, setEstado] = useState<'' | 'esperando' | 'salvando' | 'salvo'>('')
  const focado = useRef(false), pendente = useRef<ReturnType<typeof setTimeout> | null>(null), ultimo = useRef(derivado)

  // o que mudou fora daqui (faixa da estrutura, versão restaurada) entra no texto, se não estiver escrevendo
  useEffect(() => {
    if (!focado.current && !pendente.current) { setTexto(derivado); ultimo.current = derivado }
  }, [derivado])

  // sessão de escrita: 10 min sem mexer, ou sair da página, guarda uma versão automática (o servidor ignora se nada mudou)
  const sujo = useRef(false), relogio = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fechar = () => { if (sujo.current) { sujo.current = false; void fecharSessao(musicaId) } }
  const textoAtual = useRef(texto)
  useEffect(() => { textoAtual.current = texto }, [texto])

  function gravar() {
    if (pendente.current) { clearTimeout(pendente.current); pendente.current = null }
    const t = textoAtual.current
    if (t === ultimo.current) { setEstado(e => e === 'esperando' ? 'salvo' : e); return }
    ultimo.current = t; setEstado('salvando')
    rodar(async () => { const r = await salvarTexto(musicaId, t); setEstado(r.erro ? '' : 'salvo'); return r }, undefined, () => {
      sujo.current = true
      if (relogio.current) clearTimeout(relogio.current)
      relogio.current = setTimeout(fechar, SESSAO_MS)
    })
  }
  useEffect(() => {
    const sair = () => { if (document.visibilityState === 'hidden') { gravar(); fechar() } }
    document.addEventListener('visibilitychange', sair)
    return () => { document.removeEventListener('visibilitychange', sair); if (relogio.current) clearTimeout(relogio.current); fechar() }
  }, [musicaId]) // eslint-disable-line react-hooks/exhaustive-deps

  const mudar = (t: string) => {
    setTexto(t); textoAtual.current = t; setEstado('esperando')
    if (pendente.current) clearTimeout(pendente.current)
    pendente.current = setTimeout(gravar, ESPERA)
  }

  // o que se lê vem do texto local (mostra na hora o acorde posto), com as cores e elisões dos blocos salvos
  const ordem = [...blocos].sort((a, b) => a.ordem - b.ordem)
  const secs = lerTexto(texto)
  const alinhado = secs.length === ordem.length
  // texto ainda não salvo com blocos a mais ou a menos: mostra as seções como blocos provisórios (sem editar acorde)
  const vis: Bloco[] = secs.map((x, i) => {
    const base = alinhado ? ordem[i] : undefined
    const rep = !x.letra.trim() ? secs.findIndex((o, j) => j < i && o.letra.trim() && o.nome.trim().toLowerCase() === x.nome.trim().toLowerCase()) : -1
    const id = base?.id ?? `novo-${i}`
    return { ...(base ?? { ordem: i, compassos: 8, batidas: 4, energia: 3, bpm: null, tom: null, elisoes: {} }), id, tipo: base?.tipo ?? tipoPeloNome(x.nome), nome: x.nome, letra: x.letra,
      repete_de: rep >= 0 ? (alinhado ? ordem[rep].id : `novo-${rep}`) : null } as Bloco
  })
  const tomVis = tom && tr ? transporTom(tom, tr) : tom
  const bemol = tomVis ? tomBemol(tomVis) : undefined
  const usados = [...new Set(vis.flatMap(b => linhasDe(b.letra).flatMap(acordesDe)))]
  const editarAcorde = (bloco: string, linha: number, pos: number, acorde: string) => {
    if (!alinhado) return
    let k = vis.findIndex(b => b.id === bloco)
    const alvo = vis[k]
    if (alvo?.repete_de) k = vis.findIndex(b => b.id === alvo.repete_de)
    if (k < 0) return
    const novas = secs.map(x => ({ ...x }))
    const ls = linhasDe(novas[k].letra)
    ls[linha] = porAcorde(ls[linha] ?? '', pos, acorde)
    novas[k].letra = ls.join('\n')
    mudar(novas.map(x => x.letra.trim() ? `# ${x.nome}\n${x.letra}` : `# ${x.nome}`).join('\n\n'))
  }
  const transpor = (d: number) => setTr(t => { const n = (t + d) % 12; return n > 6 ? n - 12 : n < -6 ? n + 12 : n })

  return (
    <div className="folha">
      <div className="ferr">
        <div className="lin-ferr">
          <div className="camadas" role="group" aria-label="Modo">
            <button aria-pressed={modo === 'escrever'} onClick={() => setModo('escrever')}>Escrever</button>
            <button aria-pressed={modo === 'ler'} onClick={() => { gravar(); setModo('ler') }}>Ler com cifra</button>
            <button aria-pressed={modo === 'harmonia'} onClick={() => { gravar(); setModo('harmonia') }}>Harmonia</button>
          </div>
          {modo !== 'harmonia' && <>
            <button className="camada-sil" aria-pressed={sil} onClick={() => setSil(!sil)}>Sílabas</button>
            <button className="camada-sil" aria-pressed={rim} onClick={() => setRim(!rim)}>Rimas</button>
          </>}
          {rim && palavra && gaveta !== 'rim' && <button className="btn-mes texto" onClick={() => setGaveta('rim')}>Rimas para “{palavra}”</button>}
          <span className="est-cont salvo">{estado === 'salvando' ? 'Salvando…' : estado === 'salvo' ? <><Check size={13} /> Salvo</> : estado === 'esperando' ? '…' : ''}</span>
        </div>
        <div className="acoes">
          {modo !== 'harmonia' && <button onClick={() => setColar(true)}><ClipboardPaste size={15} /> Colar cifra</button>}
          <button className={gaveta === 'ras' ? 'on' : ''} onClick={() => setGaveta(gaveta === 'ras' ? null : 'ras')}><NotebookPen size={15} /> Rascunho</button>
          <button className={gaveta === 'ver' ? 'on' : ''} onClick={() => setGaveta(gaveta === 'ver' ? null : 'ver')}><History size={15} /> Versões</button>
        </div>
      </div>

      {modo !== 'escrever' && <div className="ferr2">
        <span className="est-rot">Tom</span>
        <div className="transpor" role="group" aria-label="Transpor">
          <button onClick={() => transpor(-1)} aria-label="Meio tom abaixo"><Minus size={14} /></button>
          <b>{tomVis ?? '—'}{tr ? <small> ({tr > 0 ? '+' : ''}{tr})</small> : null}</b>
          <button onClick={() => transpor(1)} aria-label="Meio tom acima"><Plus size={14} /></button>
        </div>
        {tr !== 0 && <>
          <button className="btn-mes texto" onClick={() => setTr(0)}>Voltar ao original</button>
          <button className="btn-mes texto" onClick={() => confirm(`Gravar a música em ${tomVis ?? `${tr > 0 ? '+' : ''}${tr}`}? Todos os acordes mudam; a versão de agora fica nas Versões.`) && rodar(() => gravarTransposicao(musicaId, tr), 'Transposta.', () => setTr(0))}>Gravar neste tom</button>
        </>}
        <button className="camada-sil" aria-pressed={graus} onClick={() => setGraus(!graus)} disabled={!tom} title={tom ? 'Mostrar os acordes como graus (I, IV, V…)' : 'Defina o tom para ver os graus'}>Graus</button>
      </div>}

      {modo === 'harmonia' ? <Harmonia blocos={vis} tom={tomVis} tr={tr} graus={graus} bpm={bpm} batidasPadrao={4} bemol={bemol} />
        : modo === 'escrever'
        ? <Editor texto={texto} mudar={mudar} sil={sil} rim={rim} rimar={rimarCom} cursor={p => { if (p) setPalavra(p) }} blocos={blocos} aoFocar={f => { focado.current = f; if (!f) gravar() }}
          elisao={(b, linha, i) => rodar(() => alternarElisao(b, linha, i))} />
        : <div className="letra">
          {!vis.length && <p className="est-dica">Nada escrito ainda.</p>}
          {vis.map(b => <BlocoLido key={b.id} b={b} todos={vis} sil={sil} rim={rim} rimar={rimarCom} elisao={(linha, i) => rodar(() => alternarElisao(b.id, linha, i))}
            cifra={{ tr, graus, tom: tomVis, bemol, usados, editar: alinhado && !tr && !graus ? (linha, pos, a) => editarAcorde(b.id, linha, pos, a) : null }} />)}
          {vis.length > 0 && <p className="est-dica">Toque numa sílaba para pôr ou trocar o acorde{tr || graus ? ' (volte ao tom original e tire os graus para editar)' : ''}.</p>}
        </div>}
      {colar && <ColarCifra fechar={() => setColar(false)} temLetra={Boolean(texto.trim())} aplicar={(t, m) => { mudar(m === 'trocar' || !texto.trim() ? t : `${texto.replace(/\s+$/, '')}\n\n${t}`); setModo('ler') }} />}

      <aside className={`gaveta${gaveta ? ' on' : ''}`} aria-hidden={!gaveta}>
        <div className="gaveta-cab"><b className="est-rot">{gaveta === 'ver' ? 'Versões da letra' : gaveta === 'rim' ? 'Rimas' : 'Rascunho desta música'}</b>
          <button className="btn-mes" onClick={() => setGaveta(null)} aria-label="Fechar a gaveta"><X size={16} /></button></div>
        {gaveta === 'ras' && <Rascunho musicaId={musicaId} inicial={rascunho} />}
        {gaveta === 'rim' && <Rimas musicaId={musicaId} palavra={palavra} trocar={setPalavra} minhas={minhasRimas} pronta={rimasProntas} />}
        {gaveta === 'ver' && <Versoes musicaId={musicaId} versoes={versoes} agora={textoDaFoto(fotoDaLetra(blocos))} />}
      </aside>
    </div>
  )
}

// ---------- o editor: um textarea e, por trás, um espelho que mede onde cada linha cai ----------
type InfoLinha = { titulo: string | null; secao: number; m: Metrica | null; texto: string }

function Editor({ texto, mudar, sil, rim, rimar, cursor, blocos, aoFocar, elisao }: { texto: string; mudar: (t: string) => void; sil: boolean; rim: boolean; rimar: (p: string) => void; cursor: (p: string) => void; blocos: Bloco[]; aoFocar: (f: boolean) => void; elisao: (bloco: string, linha: string, i: number) => void }) {
  const area = useRef<HTMLTextAreaElement>(null), espelho = useRef<HTMLDivElement>(null)
  const [tops, setTops] = useState<number[]>([])
  const [altura, setAltura] = useState(0)
  const [aberta, setAberta] = useState<number | null>(null)
  const linhas = texto.split('\n')
  const ordem = [...blocos].sort((a, b) => a.ordem - b.ordem)

  // cada linha: é título? de qual seção? quantas sílabas?
  let secao = -1
  const info: InfoLinha[] = linhas.map(l => {
    const t = tituloDe(l)
    if (t) { secao++; return { titulo: t, secao, m: null, texto: l } }
    if (secao < 0 && l.trim()) secao = 0
    const b = ordem[Math.max(0, secao)]
    return { titulo: null, secao, texto: l, m: l.trim() ? metrica(l, b?.elisoes?.[l.slice(0, 500)] ?? []) : null }
  })
  const porSecao = new Map<number, number[]>()
  info.forEach(x => { if (x.m) porSecao.set(x.secao, [...(porSecao.get(x.secao) ?? []), x.m.poeticas]) })
  const meio = new Map([...porSecao].map(([k, v]) => [k, mediana(v)]))
  const secoes = lerTexto(texto)
  // esquema de rimas por seção (ABAB): a letra de cada linha, na margem
  const rimas: (LinhaRima | null)[] = linhas.map(() => null)
  if (rim) {
    const porSec = new Map<number, number[]>()
    info.forEach((x, i) => { if (!x.titulo) porSec.set(x.secao, [...(porSec.get(x.secao) ?? []), i]) })
    for (const idx of porSec.values()) esquema(idx.map(i => linhas[i])).forEach((r, k) => { rimas[idx[k]] = r })
  }

  const medir = () => {
    const a = area.current
    if (a) { a.style.height = 'auto'; a.style.height = a.scrollHeight + 'px'; setAltura(a.scrollHeight) }
    if (espelho.current) setTops([...espelho.current.children].map(c => (c as HTMLElement).offsetTop))
  }
  useLayoutEffect(medir, [texto, sil, rim])
  useEffect(() => {
    const ro = new ResizeObserver(medir)
    if (area.current) ro.observe(area.current)
    return () => ro.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // faixas de cor na margem: de um título até o próximo
  const faixas: { top: number; fim: number; cor: string }[] = []
  info.forEach((x, i) => {
    if (!x.titulo || tops[i] == null) return
    const prox = info.findIndex((y, j) => j > i && y.titulo)
    faixas.push({ top: tops[i], fim: prox >= 0 ? tops[prox] - 6 : altura - 14, cor: corDoTipo(tipoPeloNome(x.titulo)) })
  })
  const noCursor = (e: React.SyntheticEvent<HTMLTextAreaElement>) => { if (rim) { const a = e.currentTarget; cursor(palavraNoCursor(a.value, a.selectionStart)) } }
  const aberto = aberta != null ? info[aberta] : null
  const blocoAberto = aberto ? ordem[aberto.secao] : undefined

  return (
    <div className={`editor${sil ? ' com-sil' : ''}${rim ? ' com-rim' : ''}`}>
      {faixas.map((f, i) => <span key={i} className="faixa-bloco" style={{ top: f.top, height: Math.max(20, f.fim - f.top), background: f.cor }} />)}
      <div ref={espelho} className="espelho" aria-hidden>{linhas.map((l, i) => <div key={i} className={info[i].titulo ? 'tit' : ''}>{l || '\u200b'}</div>)}</div>
      <textarea ref={area} className="editor-texto" value={texto} spellCheck onChange={e => mudar(e.target.value)} onFocus={() => aoFocar(true)} onBlur={() => aoFocar(false)}
        onSelect={noCursor} onClick={noCursor} onKeyUp={noCursor}
        placeholder={'# Verso 1\n[Am]A cidade apaga a [F]luz devagar\n…\n\n# Refrão\n…\n\nUma linha “# Nome” começa um bloco. Um “# Refrão” repetido e sem letra repete o refrão.'}
        aria-label="Letra da música" />
      {!texto.trim() && <button className="btn-mes texto comecar" onClick={() => mudar(TEXTO_PADRAO)}>Começar com verso, refrão e ponte</button>}
      {info.map((x, i) => {
        if (tops[i] == null) return null
        if (x.titulo) {
          const s = secoes[x.secao], rep = s && !s.letra.trim() && secoes.slice(0, x.secao).some(o => o.nome.trim().toLowerCase() === s.nome.trim().toLowerCase() && o.letra.trim())
          return rep ? <span key={i} className="nota-rep" style={{ top: tops[i] }}>repete</span> : null
        }
        const r = rimas[i]
        const marca = r && <button key={'r' + i} className={`rima-l${r.tipo ? ' ' + r.tipo : ''}`} style={{ top: tops[i], '--rc': corDaRima(r.grupo) } as React.CSSProperties}
          onMouseDown={e => e.preventDefault()} onClick={() => rimar(r.palavra)} title={`${r.tipo === 'perfeita' ? 'Rima perfeita' : r.tipo === 'toante' ? 'Rima toante' : 'Sem par'} · tocar mostra rimas para “${r.palavra}”`}>{r.letra}</button>
        if (!sil || !x.m) return marca
        const fora = Math.abs(x.m.poeticas - (meio.get(x.secao) ?? x.m.poeticas)) >= 3
        return [marca, <button key={i} className={`contagem${fora ? ' fora' : ''}${aberta === i ? ' on' : ''}`} style={{ top: tops[i] }} onMouseDown={e => e.preventDefault()}
          onClick={() => setAberta(aberta === i ? null : i)} title="Sílabas poéticas (gramaticais). Tocar mostra a divisão."><b>{x.m.poeticas}</b> ({x.m.gramaticais})</button>]
      })}
      {sil && aberto?.m && tops[aberta!] != null && <div className="divisao solta" style={{ top: tops[aberta!] + 30 }} onMouseDown={e => e.preventDefault()}>
        <Divisao m={aberto.m} podeMudar={Boolean(blocoAberto)} mudar={i => blocoAberto && elisao(blocoAberto.id, aberto.texto.slice(0, 500), i)} />
        <button className="btn-mes" onClick={() => setAberta(null)} aria-label="Fechar a divisão"><X size={14} /></button>
      </div>}
    </div>
  )
}

const podeJuntar = (a: string, b: string) => /[aeiouáéíóúâêôãõàü]$/i.test(a) && /^h?[aeiouáéíóúâêôàü]/i.test(b)
function Divisao({ m, podeMudar, mudar }: { m: Metrica; podeMudar: boolean; mudar: (i: number) => void }) {
  return (
    <span>
      {m.partes.map(p => (
        <span key={p.i}>{p.silabas.map((s, k) => k === p.silabas.length - 1 && (p.junta || (m.partes[p.i + 1] && podeJuntar(p.palavra, m.partes[p.i + 1].palavra)))
          ? <button key={k} className={`el${p.junta ? '' : ' desfeita'}`} disabled={!podeMudar} onClick={() => mudar(p.i)} title={p.junta ? 'Tocar desfaz a junção' : 'Tocar junta de novo'}>{s}{p.junta ? '‿' : '·'}</button>
          : <span key={k}>{s}{k < p.silabas.length - 1 ? '-' : ''}</span>)}{' '}</span>
      ))}
      <span className="suave">→ <b>{m.poeticas} poéticas</b> (para na última tônica{m.atonasFinais ? `, sem ${m.atonasFinais === 1 ? 'a átona' : `as ${m.atonasFinais} átonas`} do fim` : ''}) · {m.gramaticais} gramaticais</span>
    </span>
  )
}

// ---------- ler: a cifra sobre a sílaba ----------
type Cifra = { tr: number; graus: boolean; tom: string | null; bemol?: boolean; usados: string[]; editar: ((linha: number, pos: number, acorde: string) => void) | null }
function BlocoLido({ b, todos, sil, rim, rimar, elisao, cifra }: { b: Bloco; todos: Bloco[]; sil: boolean; rim: boolean; rimar: (p: string) => void; elisao: (linha: string, i: number) => void; cifra: Cifra }) {
  const [aberta, setAberta] = useState<number | null>(null)
  const [paleta, setPaleta] = useState<{ linha: number; pos: number; silaba: string; atual: string } | null>(null)
  const origem = b.repete_de ? todos.find(x => x.id === b.repete_de && !x.repete_de) : undefined
  const letra = letraDoBloco(b, todos)
  const linhas = letra ? linhasDe(letra) : []
  const elis = (origem ?? b).elisoes ?? {}
  const ms = linhas.map(l => l.trim() ? metrica(l, elis[l.slice(0, 500)] ?? []) : null)
  const meio = mediana(ms.filter(Boolean).map(m => m!.poeticas))
  const rs = rim ? esquema(linhas) : []
  const semCifra = !linhas.some(l => l.includes('['))
  return (
    <section className={`bloco-l${origem ? ' repete' : ''}`} style={{ '--bc': corDoTipo(b.tipo) } as React.CSSProperties}>
      <header><span className="bl-nome">{b.nome}</span>{origem && <span className="est-cont">repete: {origem.nome}</span>}</header>
      {!linhas.length ? <p className="letra-vazia">{['intro', 'instr', 'drop', 'outro'].includes(b.tipo) ? 'instrumental' : 'sem letra'}</p>
        : <div className={`linhas${semCifra && !cifra.editar ? ' sem-cifra' : ''}`}>{linhas.map((l, i) => {
          const m = ms[i]
          if (!m && !l.includes('[')) return <div key={i} className="linha-l vazia" />
          return (
            <div key={i}>
              <div className="linha-l">
                <div className="texto-l">{pedacos(l).map(p => {
                  const ac = p.acorde ? mostrarAcorde(p.acorde, cifra.tr, cifra.graus, cifra.tom, cifra.bemol) : ''
                  const conteudo = <>{ac && <span className="ac">{ac}</span>}{p.texto || (p.acorde ? '\u2003' : '')}</>
                  return cifra.editar && (p.silaba || p.acorde)
                    ? <span key={p.pos} role="button" tabIndex={0} className={`seg toca${paleta?.linha === i && paleta.pos === p.pos ? ' on' : ''}`}
                      onClick={() => setPaleta(paleta?.linha === i && paleta.pos === p.pos ? null : { linha: i, pos: p.pos, silaba: p.texto, atual: p.acorde })}
                      onKeyDown={e => { if (e.key === 'Enter') setPaleta({ linha: i, pos: p.pos, silaba: p.texto, atual: p.acorde }) }}>{conteudo}</span>
                    : <span key={p.pos} className="seg">{conteudo}</span>
                })}</div>
                {rs[i] && <button className={`rima-l fixa${rs[i]!.tipo ? ' ' + rs[i]!.tipo : ''}`} style={{ '--rc': corDaRima(rs[i]!.grupo) } as React.CSSProperties} onClick={() => rimar(rs[i]!.palavra)} title={`Rimas para “${rs[i]!.palavra}”`}>{rs[i]!.letra}</button>}
                {sil && m && <button className={`contagem fixa${Math.abs(m.poeticas - meio) >= 3 ? ' fora' : ''}`} onClick={() => setAberta(aberta === i ? null : i)}><b>{m.poeticas}</b> ({m.gramaticais})</button>}
              </div>
              {sil && m && aberta === i && <div className="divisao"><Divisao m={m} podeMudar={!origem} mudar={k => elisao(l.slice(0, 500), k)} /></div>}
              {paleta?.linha === i && cifra.editar && <Paleta tom={cifra.tom} usados={cifra.usados} atual={paleta.atual} silaba={paleta.silaba}
                escolher={a => { cifra.editar!(i, paleta.pos, a); setPaleta(null) }} fechar={() => setPaleta(null)} />}
            </div>
          )
        })}</div>}
    </section>
  )
}

// ---------- gaveta ----------
function Rascunho({ musicaId, inicial }: { musicaId: string; inicial: string }) {
  const [t, setT] = useState(inicial)
  const [estado, setEstado] = useState('')
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ultimo = useRef(inicial)
  const gravar = async (v: string) => {
    if (v === ultimo.current) return
    setEstado('salvando'); const r = await salvarRascunho(musicaId, v)
    if (r.erro) setEstado(r.erro); else { ultimo.current = v; setEstado('salvo') }
  }
  useEffect(() => () => { if (espera.current) clearTimeout(espera.current) }, [])
  return (
    <div className="rascunho">
      <textarea value={t} onChange={e => { setT(e.target.value); if (espera.current) clearTimeout(espera.current); const v = e.target.value; espera.current = setTimeout(() => gravar(v), 1200) }}
        onBlur={() => gravar(t)} placeholder="Ideias soltas, frases, rimas que talvez entrem, o conceito da música…" aria-label="Rascunho" />
      <span className="est-dica">{estado === 'salvando' ? 'Salvando…' : estado === 'salvo' ? 'Salvo.' : estado || 'Salva sozinho. Fica só nesta música.'}</span>
    </div>
  )
}

function Versoes({ musicaId, versoes, agora }: { musicaId: string; versoes: Versao[]; agora: string }) {
  const { rodar, ocupado } = useRodar()
  const [sel, setSel] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const v = versoes.find(x => x.id === sel)
  const d = v ? diffPalavras(textoDaFoto(v.foto), agora) : null
  const r = d ? resumoDiff(d) : null
  return (
    <div className="versoes">
      <form className="est-linha" onSubmit={e => { e.preventDefault(); rodar(() => marcarVersao(musicaId, nome), 'Versão marcada.', () => setNome('')) }}>
        <input className="mu-in" value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome desta versão (ex.: antes do refrão novo)" maxLength={80} />
        <button className="botao secundario" disabled={ocupado || !nome.trim()}>Marcar</button>
      </form>
      {!versoes.length ? <p className="est-dica">Ainda não há versões. Elas são guardadas sozinhas a cada sessão de escrita (10 min parado ou ao sair) e quando você marca uma.</p>
        : <ul className="versoes-lista">{versoes.map(x => (
          <li key={x.id}><button className={sel === x.id ? 'on' : ''} onClick={() => setSel(sel === x.id ? null : x.id)}>
            <span className={x.nome ? 'nome' : 'auto'}>{x.nome ?? 'automática'}</span><span className="suave">{QUANDO.format(new Date(x.criada_em))}</span></button></li>
        ))}</ul>}
      {v && d && <div className="diff">
        <div className="est-bts" style={{ justifyContent: 'space-between' }}>
          <span className="est-dica" style={{ margin: 0 }}>{r!.saiu || r!.entrou ? `De lá para agora: −${r!.saiu} +${r!.entrou} palavras` : 'Igual à letra de agora.'}</span>
          <span className="est-bts">
            <button className="btn-mes texto" disabled={ocupado} onClick={() => confirm('Voltar a letra para esta versão? A letra de agora vira uma versão automática antes.') && rodar(() => restaurarVersao(v.id), 'Letra restaurada.')}><RotateCcw size={14} /> Restaurar</button>
            <button className="btn-mes" disabled={ocupado} aria-label="Apagar esta versão" onClick={() => confirm('Apagar esta versão?') && rodar(() => apagarVersao(v.id), 'Versão apagada.', () => setSel(null))}><Trash2 size={14} /></button>
          </span>
        </div>
        <div className="diff-texto">{d.map((p, i) => p.tipo === 'igual' ? <span key={i}>{p.texto}</span> : p.tipo === 'saiu' ? <del key={i}>{p.texto}</del> : <ins key={i}>{p.texto}</ins>)}</div>
      </div>}
    </div>
  )
}
