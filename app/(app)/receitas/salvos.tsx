'use client'
// Receitas · importar uma coleção de salvos do Instagram. A fila fica neste aparelho e anda enquanto o Nucleus estiver
// aberto, em qualquer página; se fechar, continua de onde parou.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { FileUp, LoaderCircle, X } from 'lucide-react'
import { lerSalvos, type Colecao } from '@/lib/salvos'
import type { Ctx } from './tela'

type Estado = 'ok' | 'ja' | 'sem' | 'erro'
type Linha = { url: string; legenda: string; estado?: Estado; vezes?: number }
type Fila = { colecao: string; linhas: Linha[]; receitas: number }
type Tudo = { fila: Fila | null; andando: boolean; aviso: string | null }

const CHAVE = 'receitas-instagram', JUNTOS = 2
let t: Tudo = { fila: null, andando: false, aviso: null }, lido = false, vez = 0
const nada: Tudo = t, ouvem = new Set<() => void>()
const por = (m: Partial<Tudo>) => {
  t = { ...t, ...m }
  if ('fila' in m) try { if (t.fila) localStorage.setItem(CHAVE, JSON.stringify(t.fila)); else localStorage.removeItem(CHAVE) } catch {}
  ouvem.forEach(f => f())
}
const assinar = (f: () => void) => { ouvem.add(f); return () => { ouvem.delete(f) } }
const ler = () => { if (!lido) { lido = true; try { const s = localStorage.getItem(CHAVE); if (s) t = { ...t, fila: JSON.parse(s) as Fila } } catch {} } return t }
const mudar = (url: string, m: Partial<Linha>, mais = 0) => { if (t.fila) por({ fila: { ...t.fila, receitas: t.fila.receitas + mais, linhas: t.fila.linhas.map(l => l.url === url ? { ...l, ...m } : l) } }) }
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))

const parar = (aviso: string | null = null) => { vez++; por({ andando: false, aviso }) }
async function andar() {
  const minha = ++vez, vale = () => minha === vez, pegas = new Set<string>()
  let limites = 0, livre = 0 // `livre`: até quando esperar depois de um limite por minuto
  por({ andando: true, aviso: null })
  const braco = async () => {
    for (;;) {
      if (!vale()) return
      if (Date.now() < livre) { await espera(1000); continue }
      const l = t.fila?.linhas.find(x => !x.estado && !pegas.has(x.url))
      if (!l) return
      pegas.add(l.url)
      let r: { estado?: Estado; n?: number; erro?: string; limite?: boolean; parar?: boolean }
      try {
        const x = await fetch('/api/receitas/instagram', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: l.url, legenda: l.legenda }) })
        if (x.redirected) r = { erro: 'Entre de novo no Nucleus e toque em Continuar.', parar: true }
        else r = await x.json().catch(() => ({ erro: 'O servidor demorou demais.' }))
      } catch { r = { erro: 'Sem internet. Toque em Continuar quando voltar.', parar: true } }
      if (r.estado) { limites = 0; mudar(l.url, { estado: r.estado, legenda: r.estado === 'sem' ? l.legenda : '' }, r.n ?? 0); continue }
      pegas.delete(l.url)
      if (!vale()) return
      if (r.parar) return parar(r.erro ?? null)
      if (r.limite) {
        if (++limites > JUNTOS * 2) return parar('O Gemini grátis chegou ao limite. Continue mais tarde ou amanhã; o que já foi lido está guardado.')
        livre = Date.now() + 65000; por({ aviso: 'O Gemini pediu uma pausa de um minuto.' }); continue
      }
      const vezes = (l.vezes ?? 0) + 1 // uma falha solta ganha mais uma chance
      mudar(l.url, vezes > 1 ? { vezes, estado: 'erro' } : { vezes })
    }
  }
  await Promise.all(Array.from({ length: JUNTOS }, braco))
  if (vale()) por({ andando: false, aviso: null })
}
const comecar = (c: Colecao) => { por({ fila: { colecao: c.nome, receitas: 0, linhas: c.posts.map(p => ({ url: p.url, legenda: p.legenda })) } }); void andar() }

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Andamento da importação, no alto do caderno. */
export function BarraSalvos({ rever }: { rever: () => void }) {
  const { fila, andando, aviso } = useSyncExternalStore(assinar, ler, () => nada), router = useRouter(), antes = useRef<number | null>(null)
  const n = fila?.receitas ?? 0
  useEffect(() => { if (antes.current != null && n > antes.current) router.refresh(); antes.current = n }, [n, router])
  if (!fila) return null
  const feitas = fila.linhas.filter(l => l.estado).length, total = fila.linhas.length, fim = feitas === total
  const de = (e: Estado) => fila.linhas.filter(l => l.estado === e), sobra = [...de('sem'), ...de('erro')], ja = de('ja').length
  return (
    <section className="rc-salvos" aria-label="Importação do Instagram">
      <div className="rs-cab"><b>{fim ? 'Importação terminada' : `Importando ${fila.colecao} do Instagram`}</b><span role="status">{feitas} de {total}</span></div>
      <progress max={total} value={feitas} />
      <p>{plural(n, 'receita para revisar', 'receitas para revisar')}{ja > 0 && `, ${plural(ja, 'post que você já tinha', 'posts que você já tinha')}`}{sobra.length > 0 && `, ${plural(sobra.length, 'post sem receita lida', 'posts sem receita lida')}`}.</p>
      {aviso ? <p role="alert"><b>{aviso}</b></p> : andando && <p className="dica">Pode usar o resto do Nucleus, mas deixe ele aberto. Se fechar, é só continuar depois.</p>}
      {sobra.length > 0 && <details><summary>Ver os posts sem receita lida</summary><ul>{sobra.map(l => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.legenda.split('\n')[0].slice(0, 70) || l.url.split('/')[4]}</a></li>)}</ul></details>}
      <div className="acts">
        {!fim && (andando ? <button className="botao secundario" onClick={() => parar()}><LoaderCircle size={17} className="gira" />Pausar</button> : <button className="botao" onClick={() => void andar()}>Continuar</button>)}
        {n > 0 && <button className={fim ? 'botao' : 'botao secundario'} onClick={rever}>Revisar</button>}
        {!andando && de('erro').length > 0 && <button className="botao secundario" onClick={() => { por({ fila: { ...fila, linhas: fila.linhas.map(l => l.estado === 'erro' ? { ...l, estado: undefined, vezes: 0 } : l) } }); void andar() }}>Tentar de novo os que falharam</button>}
        {!andando && <button className="botao secundario" onClick={() => { if (fim || confirm('Parar a importação? O que já entrou continua no caderno.')) { parar(); por({ fila: null }) } }}>{fim ? 'Fechar' : 'Desistir do resto'}</button>}
      </div>
    </section>
  )
}

async function abrirArquivo(f: File): Promise<Colecao[]> {
  let json: string
  if (/\.json$/i.test(f.name)) json = await f.text()
  else {
    const { unzipSync, strFromU8 } = await import('fflate')
    let z: Record<string, Uint8Array>
    try { z = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: x => /saved_collections\.json$/.test(x.name) }) } catch { throw new Error('Não consegui abrir. Envie o .zip que o Instagram mandou.') }
    const nome = Object.keys(z)[0]
    if (!nome) throw new Error('Não achei os salvos neste arquivo. Na exportação, marque Salvos e o formato JSON.')
    json = strFromU8(z[nome])
  }
  let dados: unknown
  try { dados = JSON.parse(json) } catch { throw new Error('Este arquivo não é o dos salvos.') }
  const c = lerSalvos(dados)
  if (!c.length) throw new Error('Não achei coleções com posts neste arquivo.')
  return c
}

export function DialogoSalvos(p: Ctx) {
  const [cols, setCols] = useState<Colecao[] | null>(null), [qual, setQual] = useState(0), [erro, setErro] = useState('')
  const c = cols?.[qual], tem = new Set(p.receitas.map(r => r.fonte_url?.match(/instagram\.com.*?\/(?:p|reels?|tv)\/([\w-]+)/)?.[1]).filter(Boolean)), novos = c?.posts.filter(x => !tem.has(x.codigo)).length ?? 0
  const pendente = ler().fila?.linhas.some(l => !l.estado)
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); if (!c || pendente && !confirm('Já existe uma importação pela metade. Trocar por esta?')) return; comecar(c); p.fechar() }}>
      <div className="dlg-topo"><span className="tipo-rotulo">Salvos do Instagram</span><button type="button" className="btn-icone" onClick={p.fechar} aria-label="Fechar"><X size={20} /></button></div>
      <label className="add-foto rc-arquivo"><FileUp size={22} /><span>{cols ? 'Trocar o arquivo' : 'Escolher o .zip do Instagram'}</span>
        <input type="file" accept=".zip,.json,application/zip,application/json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setErro(''); try { setCols(await abrirArquivo(f)); setQual(0) } catch (x) { setCols(null); setErro((x as Error).message) } }} /></label>
      {erro && <p className="aviso-b" role="alert">{erro}</p>}
      {cols ? <label className="ed-campo">Coleção<select value={qual} onChange={e => setQual(Number(e.target.value))}>{cols.map((x, i) => <option key={i} value={i}>{x.nome} ({x.posts.length})</option>)}</select></label>
        : <p className="dica">No Instagram: Central de Contas, Suas informações e permissões, Exportar suas informações. Marque só Salvos, formato JSON, desde o início.</p>}
      {c && <p className="dica">{novos === c.posts.length ? '' : `${c.posts.length - novos} você já tem. `}O Gemini recebe o vídeo e a legenda de cada post, nada mais do arquivo. As receitas entram em &quot;Para revisar&quot;.</p>}
      <div className="dlg-rodape"><button className="botao" disabled={!novos}>{c ? novos ? `Importar ${plural(novos, 'post', 'posts')}` : 'Você já tem todos' : 'Importar'}</button></div>
    </form>
  )
}
