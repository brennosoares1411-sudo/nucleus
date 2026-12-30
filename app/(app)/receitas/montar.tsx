'use client'
// Montar a semana: as receitas ao lado (gaveta no iPhone) e a grade: dias em linhas, refeições em colunas. Dois jeitos, sem abrir janela:
// tocar num prato e depois nos dias, ou abrir um espaço e tocar nos pratos dele. Arrastar sempre copia. A IA só sugere quando pedida.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeftRight, Check, ChefHat, ChevronUp, Copy, Package, Plus, RefreshCw, Search, Shuffle, Sparkles, Trash2, X } from 'lucide-react'
import { maisDias, normalizar, REFEICOES } from '@/lib/casa'
import type { Grupo } from '@/lib/cardapio'
import { deLink, type Novidade } from '@/lib/descobrir'
import { deGrupo, deMarmita, deReceita, deTexto, diaInteiro, jaEstao, juntar, semDia, type Coisa, type Destino } from '@/lib/montar'
import { guardarNova } from './acoes'
import { marcar, naoComi, parecido, tocarEspaco } from './cardapio'
import { contaCurta, FotoNova, pedir } from './descobrir'
import { DIAS, DIAS_L, dm, doDia, ds, ESPACOS, Foto, linhaNova, nomeGrupo, nomeLinha, nomeTipo, num, plural, resumo, restoGrupo, TIPOS_FIXOS } from './pecas'
import type { Ctx } from './tela'

type Mao = { coisas: Coisa[]; dia?: string }
type Alvo = { data: string; tipo: string; troca?: string }
type Ia = { jeito: string; meus: { id: string; motivo: string }[] | null; novas: Novidade[] | null; erroMeus?: string; erroNovas?: string }
const FILTROS = [['', 'Todas'], ['testar', 'Quero testar'], ['favoritas', 'Favoritas'], ['casa', 'Tenho em casa'], ['fora', 'Delivery e fora']] as const
const JEITOS = [['', 'Surpreenda'], ['casa', 'Com o que tenho'], ['rapida', 'Até 20 min'], ['fit', 'Fit'], ['junto', 'Para acompanhar']] as const
const CURTO: Record<string, string> = { cafe: 'Café', lanche_manha: 'Manhã', almoco: 'Almoço', lanche: 'Tarde', jantar: 'Jantar', extra: 'Extra' }
const maior = (t: string) => t === 'almoco' || t === 'jantar'

/** Arrastar com mouse (na hora) ou dedo (segurando um instante, para não brigar com a rolagem). */
function useArrasto(raiz: React.RefObject<HTMLDivElement | null>, nome: (m: Mao) => string, soltar: (m: Mao, data: string, tipo: string) => void) {
  const [arrastando, setArrastando] = useState(false), engolir = useRef(false), ativo = useRef(false), fim = useRef<(() => void) | null>(null), agora = useRef({ nome, soltar })
  useEffect(() => { agora.current = { nome, soltar } })
  useEffect(() => {
    const el = raiz.current, f = (e: TouchEvent) => { if (ativo.current && e.cancelable) e.preventDefault() }
    el?.addEventListener('touchmove', f, { passive: false })
    return () => { el?.removeEventListener('touchmove', f); fim.current?.() }
  }, [raiz])
  const pegar = useCallback((e: React.PointerEvent, m: () => Mao) => {
    if (e.button || fim.current) return
    e.stopPropagation()
    const id = e.pointerId, dedo = e.pointerType !== 'mouse', x0 = e.clientX, y0 = e.clientY
    let x = x0, y = y0, f: HTMLElement | null = null, sobre: Element | null = null, mao: Mao | null = null, rola: ReturnType<typeof setInterval> | undefined
    const mover = () => {
      f!.style.left = `${x}px`; f!.style.top = `${y}px`
      const s = document.elementFromPoint(x, y)?.closest('[data-sl]') ?? null
      if (s !== sobre) { sobre?.classList.remove('m-sobre'); s?.classList.add('m-sobre'); sobre = s }
    }
    const comecar = () => {
      ativo.current = true; mao = m(); setArrastando(true); navigator.vibrate?.(12)
      f = document.createElement('div'); f.className = 'm-fant'; f.textContent = agora.current.nome(mao); document.querySelector('main.receitas')?.append(f); mover()
      rola = setInterval(() => { const d = y > innerHeight - 60 ? 9 : y < 90 ? -9 : 0; if (d) { scrollBy(0, d); mover() } }, 16)
    }
    const espera = dedo ? setTimeout(comecar, 260) : undefined
    const acabar = () => {
      clearTimeout(espera); clearInterval(rola); f?.remove(); sobre?.classList.remove('m-sobre'); ativo.current = false; fim.current = null; setArrastando(false)
      removeEventListener('pointermove', andar); removeEventListener('pointerup', largar); removeEventListener('pointercancel', cancelar); removeEventListener('keydown', tecla)
    }
    const andar = (v: PointerEvent) => {
      if (v.pointerId !== id) return
      x = v.clientX; y = v.clientY
      if (mao) return mover()
      if (Math.hypot(x - x0, y - y0) > 7) { if (dedo) acabar(); else comecar() }
    }
    const largar = (v: PointerEvent) => {
      if (v.pointerId !== id) return
      const s = sobre as HTMLElement | null, q = mao
      acabar()
      if (!q) return
      engolir.current = true; setTimeout(() => { engolir.current = false }, 80)
      if (s?.dataset.sl) { const [d, t] = s.dataset.sl.split('|'); agora.current.soltar(q, d, t) }
    }
    const cancelar = (v: PointerEvent) => { if (v.pointerId === id) acabar() }
    const tecla = (v: KeyboardEvent) => { if (v.key === 'Escape') acabar() }
    fim.current = acabar
    addEventListener('pointermove', andar); addEventListener('pointerup', largar); addEventListener('pointercancel', cancelar); addEventListener('keydown', tecla)
  }, [])
  return { arrastando, engolir, pegar }
}

export function Montar({ painel, abrirPainel, abrirPrato, ...p }: Ctx & { painel: boolean; abrirPainel: () => void; abrirPrato: (g: Grupo) => void }) {
  const { hoje, inicio, grupos, receitas, marmitas } = p, dias = useMemo(() => Array.from({ length: 7 }, (_, k) => maisDias(inicio, k)), [inicio])
  const [mao, setMao] = useState<Mao | null>(null), [alvo0, setAlvo] = useState<Alvo | null>(null), alvo = alvo0 && dias.includes(alvo0.data) ? alvo0 : null, [pop, setPop] = useState<string | null>(null), [ref, setRef] = useState('almoco'), [gaveta, setGaveta] = useState(false)
  const [busca, setBusca] = useState(''), [filtro, setFiltro] = useState<string>(''), [ia, setIa] = useState<Ia | null>(null), [guardando, setGuardando] = useState<string | null>(null)
  const raiz = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), lista = useRef<HTMLDivElement>(null), vez = useRef(0), vistas = useRef<{ onde: string; ids: string[] }>({ onde: '', ids: [] })

  // Ctrl+Z também desfaz (menos dentro de um campo, onde desfaz o texto).
  const { volta, desfazer } = p
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z' || !volta.length || (e.target as HTMLElement).closest('input, textarea')) return; e.preventDefault(); desfazer(volta.at(-1)!) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })

  // ---------- O que entra e o que sai ----------
  const nomeCoisa = (c: Coisa) => c.marmita ? 'Marmita' : nomeLinha(linhaNova({ data: '', tipo: '', ...c.partes[0] }), receitas)
  const nomeMao = (m: Mao) => m.dia ? `${DIAS_L[ds(m.dia)]} inteira`.replace(/^(sábado|domingo) inteira/, '$1 inteiro') : m.coisas.length > 1 ? plural(m.coisas.length, 'prato', 'pratos') : nomeCoisa(m.coisas[0])
  const onde = (d: string, t: string) => `${nomeTipo(t).toLowerCase()} de ${DIAS_L[ds(d)]}`
  const por = (destinos: Destino[], msg: string, vazio: string, tirar: Grupo[] = []) => {
    const r = juntar(destinos, tirar.length ? grupos.filter(g => !tirar.includes(g)) : grupos, marmitas, linhaNova)
    if (!r.por.length) return p.avisar(vazio)
    p.mexer(r.semConta ? `${msg}. As marmitas acabaram: entrou como prato comum` : msg, { tirar: tirar.flatMap(g => g.linhas.map(l => l.id)), por: r.por })
  }
  const tirar = (l: Grupo[], msg: string) => p.mexer(msg, { tirar: l.flatMap(g => g.linhas.map(x => x.id)), por: [] })
  const soltar = (m: Mao, d: string, t: string, arrastou = false) => {
    if (m.dia) return m.dia === d ? undefined : por(diaInteiro(m.dia, d, TIPOS_FIXOS, grupos), `${nomeMao(m)} em ${DIAS_L[ds(d)]}`, 'Esse dia já tem tudo isso')
    const ja = jaEstao(d, t, m.coisas, grupos)
    if (ja) return arrastou ? p.avisar('Já está aqui') : tirar(ja, `${nomeMao(m)}: saiu do ${onde(d, t)}`)
    por([{ data: d, tipo: t, coisas: m.coisas }], `${nomeMao(m)}: ${onde(d, t)}`, 'Já está aqui')
  }
  const { arrastando, engolir, pegar } = useArrasto(raiz, nomeMao, (m, d, t) => soltar(m, d, t, true))
  const naMao = Boolean(mao || p.pega?.gs)
  const tocarSl = (d: string, t: string) => { if (p.pega?.gs) tocarEspaco(p, d, t); else if (mao) soltar(mao, d, t) }
  const encher = (t: string) => mao && por(dias.filter(d => d >= hoje && !doDia(grupos, d, t).length).map(data => ({ data, tipo: t, coisas: mao.coisas })), `${nomeMao(mao)}: ${nomeTipo(t).toLowerCase()} dos dias vazios`, 'Não há dia vazio')

  // ---------- Espaço aberto ----------
  const abrir = (a: Alvo | null) => { vez.current++; setIa(null); setPop(null); setMao(null); setAlvo(a); if (!a) return; abrirPainel(); setBusca(''); if (matchMedia('(pointer: fine)').matches) requestAnimationFrame(() => campo.current?.focus({ preventScroll: true })) }
  const fechar = useCallback(() => { vez.current++; setIa(null); setAlvo(null); setMao(null) }, [])
  const aberto = alvo && alvo.data + alvo.tipo
  useEffect(() => { if (aberto) document.querySelector('.m-sl.m-alvo')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [aberto])
  useEffect(() => {
    if (!mao && !alvo) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) fechar() }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [mao, alvo, fechar])
  const noEspaco = alvo ? doDia(grupos, alvo.data, alvo.tipo) : [], trocado = alvo?.troca ? grupos.find(g => g.chave === alvo.troca) : undefined
  const proximo = alvo && !alvo.troca ? dias.find(d => d > alvo.data && d >= hoje && !doDia(grupos, d, alvo.tipo).length) : undefined
  const escolher = (c: Coisa, nome = nomeCoisa(c)) => {
    if (!alvo) return setMao(m => m?.coisas.length === 1 && m.coisas[0].k === c.k ? null : { coisas: [c] })
    if (trocado) { por([{ ...alvo, coisas: [c] }], `Trocado por ${nome}`, 'Já está aqui', [trocado]); return fechar() }
    const ja = jaEstao(alvo.data, alvo.tipo, [c], grupos)
    if (ja) tirar(ja, `${nome}: saiu do ${onde(alvo.data, alvo.tipo)}`); else por([{ ...alvo, coisas: [c] }], `${nome}: ${onde(alvo.data, alvo.tipo)}`, 'Já está aqui')
  }
  const aceso = (c: Coisa) => alvo ? !alvo.troca && Boolean(jaEstao(alvo.data, alvo.tipo, [c], grupos)) : Boolean(mao?.coisas.some(x => x.k === c.k))

  // ---------- Sugestões da IA: só quando pedidas ----------
  const sugerir = async (jeito: string, a = alvo) => {
    if (!a) return
    const minha = ++vez.current, chave = `${a.data}|${a.tipo}|${jeito}`
    if (vistas.current.onde !== chave) vistas.current = { onde: chave, ids: [] }
    setIa({ jeito, meus: null, novas: null }); lista.current?.scrollTo(0, 0)
    const corpo = { tipo: a.tipo, jeito, ja: doDia(grupos, a.data, a.tipo).filter(g => g.chave !== a.troca).map(g => nomeGrupo(g, receitas)), vistas: vistas.current.ids }
    const chegou = (m: Partial<Ia>, ids: string[]) => { if (minha !== vez.current) return; vistas.current.ids.push(...ids); setIa(x => x && { ...x, ...m }) }
    await Promise.all([
      pedir<{ itens?: { id: string; motivo: string }[] }>({ o: 'caderno', ...corpo }).then(r => chegou({ meus: r.itens ?? [], erroMeus: r.erro }, (r.itens ?? []).map(x => x.id))),
      pedir<{ itens?: Novidade[] }>({ o: 'novas', ...corpo }).then(r => chegou({ novas: r.itens ?? [], erroNovas: r.erro }, (r.itens ?? []).map(x => x.u))),
    ])
  }
  const doSite = useMemo(() => new Map(receitas.flatMap(r => { const n = deLink(r.fonte_url); return n ? [[n, r.id]] : [] })), [receitas])
  const escolherNova = async (x: Novidade) => {
    const tem = doSite.get(x.u.split('-')[0])
    if (tem) return escolher(deReceita(tem), x.n)
    setGuardando(x.u)
    const r = await guardarNova(x.u, x.est ?? null).catch(() => ({ erro: 'Sem conexão. Tente de novo.', id: undefined }))
    setGuardando(null)
    if (r.erro || !r.id) return p.avisar(r.erro ?? 'Não consegui guardar.')
    escolher(deReceita(r.id), x.n)
  }

  // ---------- A lista ----------
  const vezes = useMemo(() => { const m = new Map<string, number>(); for (const r of p.refeicoes) if (r.receita_id) m.set(r.receita_id, (m.get(r.receita_id) ?? 0) + 1); return m }, [p.refeicoes])
  const escritos = useMemo(() => [...new Map(p.refeicoes.filter(r => !r.receita_id && !r.marmita_id && r.texto && r.espaco === 'receita').map(r => [normalizar(r.texto!), r.texto!])).values()], [p.refeicoes])
  const digitado = busca.trim(), palavras = normalizar(digitado).split(/\s+/).filter(Boolean), bate = (t: string) => { const n = normalizar(t); return palavras.every(w => n.includes(w)) }
  const achadas = receitas.filter(r => !r.rascunho && bate(`${r.nome} ${r.colecao ?? ''}`) && (filtro === 'testar' ? r.testar : filtro === 'favoritas' ? r.favorita : filtro === 'casa' ? (p.emCasa.get(r.id)?.falta.length ?? 9) <= 1 : filtro !== 'fora'))
    .sort((a, b) => (vezes.get(b.id) ?? 0) - (vezes.get(a.id) ?? 0) || Number(b.favorita) - Number(a.favorita) || a.nome.localeCompare(b.nome)).slice(0, 80)
  const prontas = filtro || digitado ? [] : marmitas.flatMap(m => { const n = semDia(m, grupos); return n > 0 && m.vence >= hoje && m.itens.length ? [{ m, n }] : [] })
  const nomes = filtro ? [] : escritos.filter(bate).slice(0, digitado ? 20 : 12), novo = digitado && filtro !== 'fora' && ![...achadas.map(r => r.nome), ...nomes].some(n => normalizar(n) === normalizar(digitado))
  const op = (c: Coisa, foto: React.ReactNode, nome: string, sub?: string) => <button key={c.k} className={`m-op${aceso(c) ? ' m-on' : ''}`} aria-pressed={aceso(c)} onPointerDown={e => pegar(e, () => ({ coisas: [c] }))} onClick={() => escolher(c, nome)}>{foto}<span>{nome}{sub && <small>{sub}</small>}</span></button>
  const receitaOp = (id: string, sub?: string) => { const r = receitas.find(x => x.id === id); return r ? op(deReceita(id), <Foto r={r} mudo />, r.nome, sub ?? resumo(r, p)) : null }
  const primeira = (): Coisa | null => achadas[0] ? deReceita(achadas[0].id) : nomes[0] ? deTexto(nomes[0]) : digitado ? deTexto(digitado, filtro === 'fora' ? 'fora' : 'receita') : null
  const jeitos = JEITOS.filter(([j]) => j !== 'junto' || (alvo && maior(alvo.tipo)))

  // ---------- A grade ----------
  const cartao = (g: Grupo, foto: boolean) => {
    const c = deGrupo(g), nome = nomeGrupo(g, receitas), resto = restoGrupo(g, receitas), l = g.linhas[0]
    return <div key={g.chave} id={`m-${g.chave}`} className={`m-ch${foto ? ' m-g' : ''}${pop === g.chave || mao?.coisas.some(x => x.k === c.k) ? ' m-on' : ''}`} onPointerDown={e => { if (!naMao) pegar(e, () => ({ coisas: [c] })) }}>
      <button title={nome} onClick={e => { if (naMao) return; e.stopPropagation(); setPop(g.chave) }}>{foto && <Foto r={receitas.find(r => r.id === l.receita_id)} espaco={l.espaco} mudo />}<span><b>{nome}</b>{(resto || g.marmita || l.espaco !== 'receita') && <small>{[g.marmita && 'marmita', l.espaco !== 'receita' && ESPACOS[l.espaco as 'sobra'] !== nome && ESPACOS[l.espaco as 'sobra'].toLowerCase(), !g.marmita && resto && `com ${resto.toLowerCase()}`].filter(Boolean).join(', ')}</small>}</span></button>
      <button className="m-x" onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); tirar([g], `${nome}: saiu do ${onde(g.data, g.tipo)}`) }} aria-label={`Tirar ${nome} de ${DIAS_L[ds(g.data)]}`} title="Tirar"><X /></button></div>
  }
  const pos = (k: number, r: number) => ({ '--k': k + 2, '--r': r + 2 }) as React.CSSProperties
  const espaco = (d: string, k: number, t: string, n: string, r: number) => {
    const l = doDia(grupos, d, t), eu = alvo?.data === d && alvo.tipo === t
    return <div key={d + t} data-sl={`${d}|${t}`} style={pos(k, r)} className={`m-sl${maior(t) ? ' m-m' : ''}${d < hoje ? ' m-foi' : d === hoje ? ' m-hj' : ''}${eu ? ' m-alvo' : ''}${t === ref ? ' m-ref' : ''}`} onClick={() => tocarSl(d, t)}>
      {l.map((g, i) => cartao(g, maior(t) && !i))}
      {l.length ? <div className="m-pe"><button onClick={e => { if (naMao) return; e.stopPropagation(); abrir(eu ? null : { data: d, tipo: t }) }} aria-label={`Juntar outro prato no ${onde(d, t)}`} title="Juntar outro prato"><Plus /><span>Juntar</span></button>
        {l.length > 1 && <button onPointerDown={e => { if (!naMao) pegar(e, () => ({ coisas: l.map(deGrupo) })) }} onClick={e => { if (naMao) return; e.stopPropagation(); fechar(); setMao({ coisas: l.map(deGrupo) }) }} aria-label={`Copiar os ${l.length} pratos do ${onde(d, t)}`} title={`Copiar os ${l.length} pratos`}><Copy /><span>Os {l.length}</span></button>}</div>
        : <button className="m-vz" onClick={e => { if (naMao) return; e.stopPropagation(); abrir(eu ? null : { data: d, tipo: t }) }} aria-label={`${n} de ${DIAS_L[ds(d)]}: escolher`}><Plus /><span>{eu ? 'Escolha abaixo' : 'Escolher'}</span></button>}</div>
  }
  const extra = (d: string, k: number) => <div key={`${d}extra`} style={pos(k, REFEICOES.length)} className={`m-sl m-nao${d < hoje ? ' m-foi' : d === hoje ? ' m-hj' : ''}${ref === 'extra' ? ' m-ref' : ''}`}>
    {doDia(grupos, d).filter(g => !TIPOS_FIXOS.includes(g.tipo)).map(g => <div key={g.chave} className="m-ch"><button onClick={() => abrirPrato(g)}><span><b>{nomeGrupo(g, receitas)}</b><small>{[g.linhas[0].nome_extra ?? nomeTipo(g.tipo), g.linhas[0].hora_extra].filter(Boolean).join(' ')}</small></span></button></div>)}
    <button className="m-vz" onClick={() => { p.setPega(null); fechar(); tocarEspaco({ ...p, pega: null }, d, 'extra') }} aria-label={`Refeição extra em ${DIAS_L[ds(d)]}`}><Plus /><span>Refeição extra</span></button></div>
  const podeEncher = mao && !mao.dia && dias[6] >= hoje, vezesNaSemana = mao && !mao.dia ? dias.filter(d => REFEICOES.some(([t]) => jaEstao(d, t, mao.coisas, grupos))).length : 0
  const quadro = pop ? grupos.find(g => g.chave === pop) : undefined

  return <div ref={raiz} className={`m-mesa${painel ? '' : ' m-sem'}${naMao ? ' m-maos' : ''}${arrastando ? ' m-arr' : ''}`} onClickCapture={e => { if (engolir.current) { e.stopPropagation(); e.preventDefault() } }}>
    <aside className={`m-lista${alvo ? ' m-alta' : gaveta ? '' : ' m-baixa'}`} aria-label="Receitas para montar a semana">
      <button className="m-puxa" onClick={() => alvo ? fechar() : setGaveta(!gaveta)} aria-expanded={Boolean(alvo) || gaveta}><ChevronUp />{alvo ? 'Fechar' : gaveta ? 'Esconder receitas' : 'Escolher pratos'}</button>
      {alvo ? <div className="m-guia"><div className="m-cab"><span><b>{alvo.troca ? 'Trocar: ' : ''}{nomeTipo(alvo.tipo)} de {DIAS_L[ds(alvo.data)]}</b><small>{alvo.troca ? 'Escolha o novo prato' : 'Toque em um ou mais pratos'}</small></span><button className="k-bt k-pri" onClick={fechar}>Pronto</button></div>
        {!alvo.troca && noEspaco.length > 0 && <div className="m-ja">{noEspaco.map(g => <button key={g.chave} onClick={() => tirar([g], `${nomeGrupo(g, receitas)}: saiu do ${onde(g.data, g.tipo)}`)} aria-label={`Tirar ${nomeGrupo(g, receitas)}`}>{nomeGrupo(g, receitas)}<X /></button>)}</div>}
        {(proximo || !ia) && <div className="m-passo">{!ia && <button className="k-bt m-ia" onClick={() => sugerir('')}><Sparkles />Sugestões da IA</button>}{proximo && <button className="k-bt" onClick={() => { const a = { data: proximo, tipo: alvo.tipo }, j = ia?.jeito; abrir(a); if (j != null) void sugerir(j, a) }}>Próximo dia vazio</button>}</div>}</div>
        : <p className="m-guia">Toque num prato e depois nos dias. Ou <span className="m-pc">arraste</span><span className="m-cel">segure e arraste</span>.</p>}
      {!ia && <label className="m-busca"><Search /><input ref={campo} value={busca} maxLength={200} onChange={e => setBusca(e.target.value)} placeholder={filtro === 'fora' ? 'O quê ou onde (opcional)' : 'Buscar ou escrever'} aria-label="Buscar ou escrever um prato" autoComplete="off" enterKeyHint="done"
        onKeyDown={e => { if (e.key !== 'Enter' || !digitado) return; e.preventDefault(); const c = primeira(); if (c) { escolher(c); setBusca('') } }} />{busca && <button onClick={() => { setBusca(''); campo.current?.focus() }} aria-label="Limpar busca"><X /></button>}</label>}
      <div className="m-fil">{ia ? jeitos.map(([j, n]) => <button key={j} className="k-chip" aria-pressed={ia.jeito === j} onClick={() => sugerir(j)}>{n}</button>) : FILTROS.map(([f, n]) => <button key={f} className="k-chip" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{n}</button>)}</div>
      <div className="m-ops" ref={lista}>{ia ? <>
        <h3>Do seu caderno</h3>{ia.meus == null ? <Pensando /> : ia.meus.length ? ia.meus.map(x => receitaOp(x.id, x.motivo)) : <p className="k-sua">{ia.erroMeus ?? 'Nada do caderno combina com isso.'}</p>}
        <h3>Novas, do TudoGostoso</h3>{ia.novas == null ? <Pensando /> : ia.novas.length ? ia.novas.map(x => { const id = doSite.get(x.u.split('-')[0]), on = Boolean(id && aceso(deReceita(id))); return <button key={x.u} className={`m-op${on ? ' m-on' : ''}`} aria-pressed={on} disabled={guardando != null} onClick={() => escolherNova(x)}><FotoNova f={x.f} /><span>{x.n}<small>{guardando === x.u ? 'Guardando em Quero testar…' : [x.motivo, x.est && contaCurta(x.est)].filter(Boolean).join(' ')}</small></span></button> }) : <p className="k-sua">{ia.erroNovas ?? 'Não achei nada novo para isso.'}</p>}
        <div className="m-passo"><button className="k-bt" disabled={ia.meus == null || ia.novas == null} onClick={() => sugerir(ia.jeito)}><RefreshCw />Outras</button><button className="k-bt" onClick={() => { vez.current++; setIa(null) }}>Voltar à lista</button></div></>
        : filtro === 'fora' ? (['delivery', 'fora', 'sobra'] as const).map(e => op(deTexto(digitado || null, e), <Foto espaco={e} />, digitado || ESPACOS[e], digitado ? ESPACOS[e] : undefined))
          : <>{prontas.map(({ m, n }) => op(deMarmita(m), <span className="k-ft k-let"><Package /></span>, 'Marmita pronta', `${n > 1 ? `Faltam ${n} dias` : 'Falta 1 dia'} para encaixar. ${nomeLinha(linhaNova({ data: '', tipo: '', ...deMarmita(m).partes[0] }), receitas)}`))}
            {achadas.map(r => receitaOp(r.id))}{nomes.map(t => op(deTexto(t), <Foto />, t, 'Só o nome'))}{novo && op(deTexto(digitado), <Foto />, digitado, 'Usar só o nome, sem receita')}
            {!achadas.length && !nomes.length && !novo && <p className="k-sua">Nada aqui. Escreva um prato acima.</p>}</>}</div>
    </aside>

    <div className="m-quem">
      <div className="m-refs">{[...REFEICOES.map(([t]) => t as string), 'extra'].map(t => <button key={t} aria-pressed={ref === t} onClick={() => { setRef(t); if (alvo) fechar() }}>{CURTO[t]}</button>)}</div>
      <div className={`m-gr${dias.some(d => doDia(grupos, d).some(g => !TIPOS_FIXOS.includes(g.tipo))) ? ' m-ext' : ''}`}>
        {dias.map((d, k) => <button key={d} style={{ '--k': k + 2 } as React.CSSProperties} className={`m-dh${d === hoje ? ' m-hj' : d < hoje ? ' m-ido' : ''}${mao?.dia === d ? ' m-on' : ''}`} data-sl={`${d}|${ref === 'extra' ? 'almoco' : ref}`} title="Copiar o dia inteiro" aria-label={mao?.dia ? `Copiar para ${DIAS_L[ds(d)]}` : `Copiar ${DIAS_L[ds(d)]}, ${dm(d)}, com tudo`}
          onPointerDown={e => { if (!naMao && doDia(grupos, d).length) pegar(e, () => ({ coisas: [], dia: d })) }}
          onClick={() => { if (mao?.dia) return mao.dia === d ? setMao(null) : soltar(mao, d, ''); if (naMao) return; if (!doDia(grupos, d).some(g => TIPOS_FIXOS.includes(g.tipo))) return p.avisar('Esse dia está vazio'); fechar(); setMao({ coisas: [], dia: d }) }}><b className="titulo">{DIAS[ds(d)]}</b><span>{num(d)}</span><Copy /></button>)}
        {REFEICOES.map(([t, n], r) => [<div key={t} style={{ '--r': r + 2 } as React.CSSProperties} className={`m-rt${podeEncher ? ' m-toda' : ''}${t === ref ? ' m-ref' : ''}`}>{podeEncher ? <button onClick={() => encher(t)} aria-label={`${n}: pôr em todos os dias vazios`} title="Pôr em todos os dias vazios">{n}<small>+ vazios</small></button> : n}</div>, ...dias.map((d, k) => espaco(d, k, t, n, r))])}
        <div style={{ '--r': REFEICOES.length + 2 } as React.CSSProperties} className="m-rt">Extra</div>{dias.map(extra)}
      </div>
      {mao && <div className="m-mao" role="status"><span><b>{nomeMao(mao)}</b><small>{mao.dia ? 'Toque no dia que recebe a cópia' : vezesNaSemana ? `Em ${plural(vezesNaSemana, 'dia', 'dias')}. Toque para pôr ou tirar` : 'Toque nos dias'}</small></span><button className="k-bt" onClick={() => setMao(null)}>Pronto</button></div>}
    </div>
    {quadro && createPortal(<Quadro key={quadro.chave} {...p} g={quadro} dias={dias} fecharQuadro={() => setPop(null)}
      repetir={(d, t) => { const c = deGrupo(quadro), ja = jaEstao(d, t, [c], grupos); if (ja?.[0] === quadro) return p.avisar('Este é o próprio prato. Para tirar, use Tirar.'); soltar({ coisas: [c] }, d, t) }}
      esta={(d, t) => Boolean(jaEstao(d, t, [deGrupo(quadro)], grupos))}
      trocar={() => abrir({ data: quadro.data, tipo: quadro.tipo, troca: quadro.chave })} juntarOutro={() => abrir({ data: quadro.data, tipo: quadro.tipo })}
      combinar={() => { const a = { data: quadro.data, tipo: quadro.tipo }; abrir(a); void sugerir(maior(quadro.tipo) ? 'junto' : '', a) }}
      tirar={() => { setPop(null); tirar([quadro], `${nomeGrupo(quadro, receitas)}: saiu do ${onde(quadro.data, quadro.tipo)}`) }} />, document.querySelector('main.receitas')!)}
  </div>
}
const Pensando = () => <div role="status" aria-label="Pensando">{[0, 1, 2].map(k => <div key={k} className="m-op d-fant" />)}</div>

/** Um prato da semana: repetir em outros dias, trocar, juntar, tirar. Ao lado do prato no PC; folha no iPhone. */
function Quadro({ g, dias, fecharQuadro, repetir, esta, trocar, juntarOutro, combinar, tirar, ...p }: Ctx & { g: Grupo; dias: string[]; fecharQuadro: () => void; repetir: (d: string, t: string) => void; esta: (d: string, t: string) => boolean; trocar: () => void; juntarOutro: () => void; combinar: () => void; tirar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [tipo, setTipo] = useState(g.tipo), r = p.receitas.find(x => x.id === g.linhas[0].receita_id), resto = restoGrupo(g, p.receitas), foi = p.foi(g)
  useLayoutEffect(() => {
    const d = ref.current, c = document.getElementById(`m-${g.chave}`)?.getBoundingClientRect()
    if (!d) return
    if (!d.open) d.showModal()
    if (!c || !matchMedia('(min-width: 761px)').matches) return
    const w = d.offsetWidth, x = c.right + 8 + w < innerWidth ? c.right + 8 : c.left - w - 8
    d.style.left = `${Math.max(8, x)}px`; d.style.top = `${Math.max(8, Math.min(c.top, innerHeight - d.offsetHeight - 16))}px`
  }, [g.chave])
  const faz = (f: () => void) => () => { ref.current?.close(); f() }
  return <dialog ref={ref} className="m-quadro" aria-label={nomeGrupo(g, p.receitas)} onClose={fecharQuadro} onClick={e => { if (e.target === ref.current) ref.current?.close() }}><div>
    <header><Foto r={r} espaco={g.linhas[0].espaco} mudo /><span><b>{nomeGrupo(g, p.receitas)}</b><small>{nomeTipo(g.tipo)}, {DIAS_L[ds(g.data)]}{resto && `. Com ${resto.toLowerCase()}`}</small></span><button className="k-red" onClick={() => ref.current?.close()} aria-label="Fechar"><X /></button></header>
    <p>Repetir em</p>
    <div className="m-dias">{dias.map(d => <button key={d} aria-pressed={esta(d, tipo)} onClick={() => repetir(d, tipo)}>{DIAS[ds(d)]}<small>{num(d)}</small></button>)}</div>
    <div className="m-refs2">{REFEICOES.map(([t]) => <button key={t} aria-pressed={tipo === t} onClick={() => setTipo(t)}>{CURTO[t]}</button>)}</div>
    <div className="k-g2">
      <button className="k-bt" onClick={faz(trocar)}><ArrowLeftRight />Trocar</button><button className="k-bt" onClick={tirar}><Trash2 />Tirar</button>
      <button className="k-bt" onClick={faz(juntarOutro)}><Plus />Juntar outro</button><button className="k-bt" onClick={faz(() => parecido(p, g))}><Shuffle />Um parecido</button>
      {r && <button className="k-bt" onClick={faz(() => p.verReceita(r.id))}><ChefHat />Abrir a receita</button>}
      {foi ? <button className="k-bt" onClick={faz(() => naoComi(p, g))}><X />Não comi</button> : <button className="k-bt" onClick={faz(() => p.mexer('Marcado como comido', { tirar: [], por: marcar(g, true) }))}><Check />Já comi</button>}
      <button className="k-bt m-ia" onClick={faz(combinar)}><Sparkles />IA: o que combina com isto</button>
    </div></div></dialog>
}
