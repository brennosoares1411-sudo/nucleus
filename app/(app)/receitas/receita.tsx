'use client'
// Receita aberta num painel (ou tela cheia): foto grande no alto, placar (tempo, porções, o que tem no estoque, nota),
// um botão principal (cozinhar) e o resto em "Mais"; ingredientes com tenho / vence logo / falta e preparo com timers.
import { Fragment, useEffect, useRef, useState, useTransition } from 'react'
import { Bookmark, CalendarPlus, Check, ChefHat, Copy, Ellipsis, ExternalLink, Heart, Maximize2, Minimize2, Pencil, Share, Shuffle, ShoppingBasket, Star, Timer, Trash2, X } from 'lucide-react'
import { diasEntre } from '@/lib/casa'
import { casar, escalar, fmtPorcoes, fmtQtd, original, type Ing } from '@/lib/receitas'
import { apagarReceita, marcarReceita, substituir } from './acoes'
import { DialogoAdaptar } from './adaptar'
import { corDa, DialogoCozinhei, DialogoFaltantes, EditorReceita, fotoDa, ModoCozinha, type Ctx, type Est, type Receita } from './tela'
import './receita.css'

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const ORIGEM: Record<string, string> = { instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok', site: 'Site', foto: 'Foto', manual: 'Minha' }
// Letra a letra, para achar o ingrediente no texto sem acento e devolver o trecho original.
const plano = (s: string) => [...s].map(c => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().charAt(0) || c).join('')

export function PaginaReceita({ r, cheia, mudarCheia, ...p }: Ctx & { r: Receita; cheia: boolean; mudarCheia: () => void }) {
  // Fator, não porções: "tenho 300 g de frango" dá 2,4 porções.
  const [fator, setFator] = useState(1)
  const porcoes = r.porcoes * fator, orig = original(r.fonte_url)
  const mudarPorcoes = (d: number) => setFator(Math.max(1, Math.round(porcoes) + d) / r.porcoes)
  const [cozinhando, setCozinhando] = useState(false)
  const [mais, setMais] = useState(false)
  const [riscados, setRiscados] = useState<Set<number>>(new Set())
  const [obs, setObs] = useState(r.observacoes ?? '')
  const [trocas, setTrocas] = useState<Record<number, { troca: string; como: string }[] | 'lendo'>>({}) // o que usar no lugar do que falta
  const [, iniciar] = useTransition()
  const trocar = (k: number, nome: string) => {
    if (trocas[k]) return setTrocas(({ [k]: _, ...l }) => l)
    setTrocas(l => ({ ...l, [k]: 'lendo' }))
    void substituir(nome, r.nome).catch(() => ({ erro: 'Sem conexão. Tente de novo.', opcoes: undefined })).then(x => { if (x.erro) p.avisar(x.erro); setTrocas(({ [k]: _, ...l }) => x.opcoes ? { ...l, [k]: x.opcoes } : l) })
  }
  const tem = p.estoque.filter(e => e.quantidade > 0 && e.estado !== 'acabou')
  const feitas = p.preparos.filter(x => x.receita_id === r.id).sort((a, b) => b.data.localeCompare(a.data))
  const marcar = (m: Parameters<typeof marcarReceita>[1]) => iniciar(async () => { const x = await marcarReceita(r.id, m); if (x.erro) p.avisar(x.erro) })
  const estado = (i: Ing): [string, Est | undefined] => { const e = casar(i.nome, tem); return [!e ? 'falta' : e.validade && diasEntre(p.hoje, e.validade) <= 3 ? 'vence' : 'tem', e] }
  const faltam = r.ingredientes.filter(i => estado(i)[0] === 'falta').map(i => i.nome)
  const temN = r.ingredientes.length - faltam.length
  const raiz = r.original_id ? p.receitas.find(x => x.id === r.original_id) : r
  const versoes = raiz ? [raiz, ...p.receitas.filter(x => x.original_id === raiz.id)] : [r]
  const cozinhei = () => { setCozinhando(false); setMais(false); p.abrirDlg(<DialogoCozinhei r={r} porcoes={Math.max(1, Math.round(porcoes))} {...p} />) }
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!mais) return
    const f = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node)) setMais(false) }
    addEventListener('pointerdown', f)
    return () => removeEventListener('pointerdown', f)
  }, [mais])
  const compartilhar = async () => {
    const url = r.fonte_url ?? location.href
    try { if (navigator.share) await navigator.share({ title: r.nome, url }); else { await navigator.clipboard.writeText(url); p.avisar('Link copiado') } } catch { /* cancelou */ }
  }
  const tags = [r.colecao, r.dificuldade, r.testar && 'Quero testar', r.rascunho && 'Rascunho', ORIGEM[r.origem] && r.origem !== 'manual' ? ORIGEM[r.origem] : null].filter(Boolean) as string[]

  return (
    <><div className="ra" style={{ '--rc': corDa(r) } as React.CSSProperties}>
      <div className={`ra-heroi${r.tem_foto ? '' : ' sem-foto'}`}>
        {r.tem_foto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={fotoDa(r)} alt="" />}
        <div className="ra-topo-acoes">
          <button className={r.favorita ? 'on' : ''} aria-pressed={r.favorita} onClick={() => marcar({ favorita: !r.favorita })} aria-label="Favorita" title="Favorita"><Heart size={19} fill={r.favorita ? 'currentColor' : 'none'} /></button>
          <button onClick={compartilhar} aria-label="Compartilhar" title="Compartilhar"><Share size={18} /></button>
          <button onClick={mudarCheia} aria-label={cheia ? 'Voltar ao painel' : 'Tela cheia'} title={cheia ? 'Voltar ao painel' : 'Tela cheia'}>{cheia ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
          <button onClick={() => p.verReceita(null)} aria-label="Fechar a receita" title="Fechar"><X size={20} /></button>
        </div>
        <div className="ra-txt">
          {tags.length > 0 && <div className="ra-tags">{tags.map(t => <span key={t}>{t}</span>)}</div>}
          <h1 className="titulo">{r.nome}</h1>
        </div>
      </div>

      <div className="ra-placar">
        <div><b>{r.tempo ? `${r.tempo} min` : '—'}</b><span>tempo total</span></div>
        <div><div className="ra-porc"><button onClick={() => mudarPorcoes(-1)} aria-label="Menos porções">−</button><b>{fmtPorcoes(porcoes)}</b><button onClick={() => mudarPorcoes(1)} aria-label="Mais porções">+</button></div>
          <span>porções{fator !== 1 && <> · <button className="ra-link" onClick={() => setFator(1)}>voltar a {r.porcoes}</button></>}</span></div>
        <div><b className={faltam.length ? '' : 'ok'}>{temN}/{r.ingredientes.length}</b><span>tenho no estoque</span></div>
        <div><span className="ra-estrelas" aria-label="Nota">{[1, 2, 3, 4, 5].map(n => <button key={n} onClick={() => marcar({ nota: r.nota === n ? null : n })} aria-label={`${n} estrelas`}>
          <Star size={18} fill={(r.nota ?? 0) >= n ? 'currentColor' : 'none'} /></button>)}</span>
          <span>{feitas.length ? `feita ${feitas.length}× · última ${dm(feitas[0].data)}` : 'ainda não feita'}</span></div>
      </div>

      <div className="ra-cta">
        <button className="ra-btn ra-cor" onClick={() => setCozinhando(true)} disabled={!r.passos.length}><ChefHat size={19} />Começar a cozinhar</button>
        <button className="ra-btn" onClick={() => { p.setPega({ rid: r.id, tipo: 'jantar', dias: [], copia: false }); p.irAba('receitas') }}><CalendarPlus size={18} />Pôr no cardápio</button>
        <button className="ra-btn" aria-pressed={r.testar} title={r.testar ? 'Tirar de Quero testar' : undefined} onClick={() => marcar({ testar: !r.testar })}><Bookmark size={18} fill={r.testar ? 'currentColor' : 'none'} />Quero testar</button>
        {orig && <a className="ra-btn" href={orig.url} target="_blank" rel="noreferrer"><ExternalLink size={18} />Original no {orig.site}</a>}
        <div className="ra-mais" ref={menu}>
          <button className="ra-btn" aria-expanded={mais} onClick={() => setMais(!mais)}><Ellipsis size={18} />Mais</button>
          {mais && <div className="ra-menu" role="menu">
            <button role="menuitem" onClick={cozinhei}><Check size={16} />Cozinhei (baixa no estoque)</button>
            <button role="menuitem" onClick={() => { setMais(false); p.abrirDlg(<DialogoAdaptar {...p} r={r} usar={setFator} />) }}><Shuffle size={16} />Adaptar ou trocar ingrediente</button>
            <button role="menuitem" onClick={() => { setMais(false); p.abrirDlg(<EditorReceita {...p} inicial={r} />) }}><Pencil size={16} />Editar</button>
            <button role="menuitem" onClick={() => { setMais(false); p.abrirDlg(<EditorReceita {...p} copia={{ de: r, ingredientes: r.ingredientes.map(i => escalar(i, fator)), passos: r.passos, porcoes: Math.max(1, Math.round(porcoes)) }} />) }}><Copy size={16} />Salvar minha versão</button>
            <button role="menuitem" className="perigo" onClick={() => { setMais(false); if (confirm(`Apagar "${r.nome}"?`)) iniciar(async () => { const x = await apagarReceita(r.id); if (x.erro) p.avisar(x.erro); else p.verReceita(null) }) }}><Trash2 size={16} />Apagar</button>
          </div>}
        </div>
      </div>

      <div className="ra-corpo">
        <aside className="ra-ing">
          <div className="ra-sec"><h2>Ingredientes</h2><span>toque para riscar</span></div>
          <div className="ra-leg"><span><i className="tem" />tenho</span><span><i className="vence" />vence logo</span><span><i className="falta" />falta</span></div>
          <ul>{r.ingredientes.map((i, k) => {
            const [st, e] = estado(i), q = escalar(i, fator)
            return <Fragment key={k}><li className={riscados.has(k) ? 'feito' : ''} title={e ? `No estoque: ${e.nome}${e.validade ? ` · vence ${dm(e.validade)}` : ''}` : 'Não tem no estoque'}>
              <button className="ra-risca" aria-pressed={riscados.has(k)} onClick={() => setRiscados(s => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })}>
                <span className="ck">{riscados.has(k) && <Check size={13} />}</span><span>{i.nome}<i className={`dot ${st}`} /></span><b>{q.q == null ? '' : fmtQtd(q.q, i.un === 'un' ? '' : i.un)}</b></button>
              {st === 'falta' && <button className="ra-link" aria-expanded={Boolean(trocas[k])} onClick={() => trocar(k, i.nome)}>Trocar</button>}</li>
              {trocas[k] && <li className="ra-troca">{trocas[k] === 'lendo' ? 'Pensando no que usar…' : trocas[k].map(o => <p key={o.troca}><b>{o.troca}:</b> {o.como}</p>)}</li>}</Fragment>
          })}</ul>
          {faltam.length > 0 && <button className="ra-btn larga" onClick={() => p.abrirDlg(<DialogoFaltantes nomes={faltam} {...p} />)}><ShoppingBasket size={17} />Faltam {faltam.length} → lista de mercado</button>}
        </aside>
        <div>
          <div className="ra-sec"><h2>Preparo</h2><span>{r.passos.length} {r.passos.length === 1 ? 'passo' : 'passos'}</span></div>
          {r.passos.map((s, k) => <div key={k} className="ra-passo"><span className="n">{k + 1}</span><div><p><Marcado t={s.t} ings={r.ingredientes} /></p>{s.timer ? <TimerPasso min={s.timer} /> : null}</div></div>)}
          {!r.passos.length && <p className="ra-vazio">Sem modo de preparo. Em Mais → Editar dá para escrever.</p>}
          <div className="ra-extra">
            <div className="ra-cartao"><h3>Minhas observações</h3>
              <textarea rows={3} value={obs} onChange={e => setObs(e.target.value)} onBlur={() => obs !== (r.observacoes ?? '') && marcar({ observacoes: obs })} placeholder="Ex.: menos sal; dobrar o alho" /></div>
            <div className="ra-cartao"><h3>Versões</h3>
              <div className="ra-chips">{versoes.map(v => <button key={v.id} aria-pressed={v.id === r.id} onClick={() => v.id !== r.id && p.verReceita(v.id)}>{v.id === raiz?.id ? 'Original' : v.nome}</button>)}
                <button onClick={() => p.abrirDlg(<EditorReceita {...p} copia={{ de: r, ingredientes: r.ingredientes, passos: r.passos, porcoes: r.porcoes }} />)}>+ minha versão</button></div></div>
          </div>
        </div>
      </div>
    </div>
    {cozinhando && <ModoCozinha r={r} fator={fator} sair={() => setCozinhando(false)} fim={cozinhei} />}</>
  )
}

/** Passo com os ingredientes marcados no texto. */
function Marcado({ t, ings }: { t: string; ings: Ing[] }) {
  const base = plano(t)
  const chaves = [...new Set(ings.map(i => plano(i.nome).split(/[\s,(]/)[0]).filter(w => w.length >= 3))]
  const marcas: [number, number][] = []
  for (const c of chaves) {
    let i = base.indexOf(c)
    while (i >= 0) {
      const antes = i === 0 || !/[a-z]/.test(base[i - 1])
      let fim = i + c.length
      while (fim < base.length && /[a-z]/.test(base[fim]) && fim - i < c.length + 3) fim++ // plural: cebola(s)
      if (antes && !marcas.some(([a, b]) => i < b && fim > a)) marcas.push([i, fim])
      i = base.indexOf(c, i + 1)
    }
  }
  marcas.sort((a, b) => a[0] - b[0])
  const out: React.ReactNode[] = []
  let pos = 0
  marcas.forEach(([a, b], k) => { out.push(t.slice(pos, a), <mark key={k}>{t.slice(a, b)}</mark>); pos = b })
  out.push(t.slice(pos))
  return <>{out.map((x, k) => <Fragment key={k}>{x}</Fragment>)}</>
}

function TimerPasso({ min }: { min: number }) {
  const [fim, setFim] = useState<number | null>(null)
  const [, tique] = useState(0)
  const resta = fim ? Math.max(0, Math.round((fim - Date.now()) / 1000)) : min * 60
  useEffect(() => {
    if (!fim) return
    const t = setInterval(() => tique(x => x + 1), 500)
    return () => clearInterval(t)
  }, [fim])
  useEffect(() => {
    if (fim && resta === 0) {
      navigator.vibrate?.([300, 150, 300])
      try { const a = new AudioContext(), o = a.createOscillator(); o.frequency.value = 880; o.connect(a.destination); o.start(); o.stop(a.currentTime + .8) } catch {}
    }
  }, [fim, resta])
  const mmss = `${Math.floor(resta / 60)}:${String(resta % 60).padStart(2, '0')}`
  return <button className={`ra-timer${fim ? ' rodando' : ''}${fim && !resta ? ' pronto' : ''}`} onClick={() => setFim(fim ? null : Date.now() + min * 60000)}>
    <Timer size={15} />{fim ? (resta ? mmss : 'Pronto!') : `${min} min`}{fim ? <small>parar</small> : null}</button>
}
