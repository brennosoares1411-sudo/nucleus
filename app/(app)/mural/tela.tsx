'use client'
// Mural: imagens, frases, cores e links num mosaico que se arruma sozinho, ligados a uma música, a um projeto ou a nada.
// Ctrl V cola. A paleta da imagem é tirada no aparelho. Sem IA. (As posições da versão antiga continuam guardadas, sem uso.)
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Ellipsis, Plus } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { Painel } from '../base-musica'
import { corClara, lerColado, paleta, tamanhoAlvo } from '@/lib/mural'
import { levarFraseAoRascunho } from '../estudio/acoes-letra'
import { apagarItemMural, apagarParede, editarItemMural, editarParede, ligarItemMural, novoItemMural, type NovoItemMural } from './acoes'
import './mural.css'

export type Parede = { id: string; nome: string; musica_id: string | null; projeto_id: string | null }
export type ItemMural = { id: string; parede_id: string | null; tipo: 'imagem' | 'frase' | 'cor' | 'link'; texto: string | null; autor: string | null; cor: string | null; url: string | null; titulo: string | null; imagem: string | null; paleta: string[]; origem: string | null }
type Nome = { id: string; nome: string }
type Props = { pronto: boolean; paredes: Parede[]; itens: ItemMural[]; musicas: Nome[]; projetos: Nome[]; inicial: string | null }
/** "m:<música>", "j:<projeto>" ou "p:<grupo com nome>"; vazio é sem ligação. */
const chaveDe = (x: Parede | undefined) => !x ? '' : x.musica_id ? `m:${x.musica_id}` : x.projeto_id ? `j:${x.projeto_id}` : `p:${x.id}`

/** Imagem → WebP (JPEG se o aparelho não gera WebP) de até 1600 px, e a paleta. */
async function prepararImagem(f: Blob) {
  const bmp = await createImageBitmap(f), t = tamanhoAlvo(bmp.width, bmp.height)
  const c = document.createElement('canvas'); c.width = t.w; c.height = t.h
  c.getContext('2d')!.drawImage(bmp, 0, 0, t.w, t.h)
  let url = c.toDataURL('image/webp', .85)
  if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', .85)
  const p = document.createElement('canvas'); p.width = 64; p.height = Math.max(1, Math.round(64 * t.h / t.w))
  const pc = p.getContext('2d')!; pc.drawImage(bmp, 0, 0, p.width, p.height)
  return { imagem: url, paleta: paleta(pc.getImageData(0, 0, p.width, p.height).data) }
}

export function TelaMural(p: Props) {
  const { rodar, avisar, ocupado } = useRodar()
  const parede = useMemo(() => new Map(p.paredes.map(x => [x.id, x])), [p.paredes])
  const nomeDe = (k: string) => { const id = k.slice(2); return k[0] === 'm' ? p.musicas.find(x => x.id === id)?.nome : k[0] === 'j' ? p.projetos.find(x => x.id === id)?.nome : parede.get(id)?.nome }
  const chave = (i: ItemMural) => chaveDe(i.parede_id ? parede.get(i.parede_id) : undefined)
  const [filtro, setFiltro] = useState(() => p.inicial?.startsWith('m:') ? p.inicial : chaveDe(p.inicial ? parede.get(p.inicial) : undefined))
  const grupos = [...new Set([...(filtro ? [filtro] : []), ...p.itens.map(chave), ...p.paredes.filter(x => !x.musica_id && !x.projeto_id).map(chaveDe)])].filter(k => k && nomeDe(k)).sort((a, b) => nomeDe(a)!.localeCompare(nomeDe(b)!))
  const vistos = p.itens.filter(i => !filtro || chave(i) === filtro)
  const [novo, setNovo] = useState(false), [sel, setSel] = useState<string | null>(null), [ajustar, setAjustar] = useState(false)
  const item = p.itens.find(i => i.id === sel)

  const guardar = (d: NovoItemMural, lig = filtro, depois?: () => void) => rodar(() => novoItemMural({ ...d, ligar: lig }), 'Guardado no Mural.', depois)
  const imagens = async (fs: File[], lig = filtro) => {
    for (const f of fs.filter(x => x.type.startsWith('image/'))) try { guardar({ tipo: 'imagem', ...await prepararImagem(f) }, lig) } catch { avisar('Não deu para abrir essa imagem aqui.') }
  }
  const dePasted = (t: string): NovoItemMural | null => { const c = lerColado(t); return !c ? null : c.tipo === 'link' ? { tipo: 'link', url: c.url } : c.tipo === 'cor' ? { tipo: 'cor', cor: c.cor } : { tipo: 'frase', texto: c.texto } }
  useEffect(() => {
    const f = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, [contenteditable]') || !p.pronto) return
      const fs = [...(e.clipboardData?.files ?? [])], d = fs.length ? null : dePasted(e.clipboardData?.getData('text') ?? '')
      if (fs.length || d) e.preventDefault()
      if (fs.length) void imagens(fs); else if (d) guardar(d)
    }
    window.addEventListener('paste', f); return () => window.removeEventListener('paste', f)
  })

  if (!p.pronto || !p.itens.length) return (
    <main className="nm" data-faixa="mural"><div className="nm-pg"><div className="nm-vazio"><h1 className="titulo">Mural</h1>
      {p.pronto ? <><p>Imagens, frases e cores que te dão vontade de fazer música. Ligue a uma música, ou só guarde.</p><button className="nm-bt cheio" onClick={() => setNovo(true)}>Guardar a primeira</button></> : <p>Falta rodar a migração 0045_mural.sql no Supabase.</p>}</div></div>
      {novo && <Guardar p={p} lig={filtro} guardar={guardar} imagens={imagens} ler={dePasted} ocupado={ocupado} fechar={() => setNovo(false)} />}</main>)
  return (
    <main className="nm" data-faixa="mural">
      <div className="nm-pg">
        <header className="nm-cab mr-cab"><h1 className="titulo">Mural</h1>{filtro[0] === 'p' && <button className="nm-ic" onClick={() => setAjustar(true)} aria-label={`Ajustar ${nomeDe(filtro)}`}><Ellipsis size={22} /></button>}<button className="nm-bt cheio" onClick={() => setNovo(true)}><Plus size={18} />Guardar</button></header>
        {grupos.length > 0 && <div className="nm-chs mr-chs"><button className="nm-bt" aria-pressed={!filtro} onClick={() => setFiltro('')}>Tudo</button>{grupos.map(k => <button key={k} className="nm-bt" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{nomeDe(k)}</button>)}</div>}
        {vistos.length ? <div className="mr-mosaico nm-rola"><div>{vistos.map(i => <button key={i.id} onClick={() => setSel(i.id)} aria-label={i.tipo === 'imagem' ? i.texto ?? 'Imagem' : undefined}><Peca i={i} /></button>)}</div></div>
          : <div className="nm-vazio"><p>Nada guardado em {nomeDe(filtro)} ainda.</p><button className="nm-bt cheio" onClick={() => setNovo(true)}>Guardar aqui</button></div>}
      </div>
      {novo && <Guardar p={p} lig={filtro} guardar={guardar} imagens={imagens} ler={dePasted} ocupado={ocupado} fechar={() => setNovo(false)} />}
      {item && <Detalhe key={item.id} i={item} p={p} lig={chave(item)} nome={nomeDe(chave(item))} guardar={guardar} fechar={() => setSel(null)} />}
      {ajustar && filtro[0] === 'p' && <Grupo nome={nomeDe(filtro)!} id={filtro.slice(2)} fechar={() => setAjustar(false)} saiu={() => { setAjustar(false); setFiltro('') }} />}
    </main>
  )
}

const site = (u: string | null) => { try { return new URL(u ?? '').hostname.replace(/^www\./, '') } catch { return '' } }
function Peca({ i }: { i: ItemMural }) {
  if (i.tipo === 'imagem') return <>{i.imagem && <img src={`/api/foto-mundo?c=${encodeURIComponent(i.imagem)}`} alt="" loading="lazy" />}{i.texto && <span className="mr-leg">{i.texto}</span>}</>
  if (i.tipo === 'cor') return <span className="mr-cor" style={{ background: i.cor ?? '#000', color: corClara(i.cor ?? '#000000') ? '#111' : '#fff' }}>{i.cor}</span>
  if (i.tipo === 'link') return <span className="mr-link"><b>{i.titulo ?? site(i.url)}</b><small>{site(i.url)}</small>{i.texto && <span>{i.texto}</span>}</span>
  return <span className="mr-frase">{i.texto}{i.autor && <small>{i.autor}</small>}</span>
}

function Ligar({ p, valor, mudar }: { p: Props; valor: string; mudar: (k: string) => void }) {
  const [todas, setTodas] = useState(false)
  const grupos = p.paredes.filter(x => !x.musica_id && !x.projeto_id).map(x => [`p:${x.id}`, x.nome]), projetos = p.projetos.map(x => [`j:${x.id}`, x.nome]), musicas = p.musicas.map(x => [`m:${x.id}`, x.nome])
  const curtas = todas ? musicas : musicas.filter(([k], n) => n < 6 || k === valor)
  return <><h3>Ligar a</h3><div className="nm-ops" role="group" aria-label="Ligar a">{[['', 'Nada'], ...grupos, ...projetos, ...curtas].map(([k, n]) => <button key={k} type="button" className="nm-bt mr-lig" aria-pressed={valor === k} onClick={() => mudar(k)}>{n}</button>)}
    {!todas && musicas.length > curtas.length && <button type="button" className="nm-bt" onClick={() => setTodas(true)}>Mais músicas</button>}</div></>
}

function Guardar({ p, lig: ini, guardar, imagens, ler, ocupado, fechar }: { p: Props; lig: string; guardar: (d: NovoItemMural, lig: string, depois?: () => void) => void; imagens: (f: File[], lig: string) => Promise<void>; ler: (t: string) => NovoItemMural | null; ocupado: boolean; fechar: () => void }) {
  const [t, setT] = useState(''), [autor, setAutor] = useState(''), [lig, setLig] = useState(ini), [corNova, setCorNova] = useState<string | null>(null)
  const arquivo = useRef<HTMLInputElement>(null), d = ler(t)
  return <Painel titulo="Guardar" fechar={fechar}>
    <input ref={arquivo} type="file" accept="image/*" multiple hidden onChange={e => { const l = [...e.target.files ?? []]; e.target.value = ''; if (l.length) void imagens(l, lig).then(fechar) }} />
    <textarea rows={3} value={t} onChange={e => setT(e.target.value)} placeholder="Uma frase, ou cole um link" aria-label="Frase ou link" maxLength={2000} autoFocus />
    {d?.tipo === 'frase' && <input value={autor} onChange={e => setAutor(e.target.value)} placeholder="De quem é, se quiser" aria-label="Autor" maxLength={120} />}
    <div className="nm-ops"><button className="nm-bt" onClick={() => arquivo.current?.click()} disabled={ocupado}>Escolher imagem</button><label className="nm-bt mr-esc">{corNova ? <i style={{ background: corNova }} /> : null}Escolher cor<input type="color" value={corNova ?? '#ff7a59'} onChange={e => setCorNova(e.target.value)} /></label></div>
    <Ligar p={p} valor={lig} mudar={setLig} />
    <button className="nm-bt cheio" disabled={ocupado || !(d || corNova)} onClick={() => guardar(d ? d.tipo === 'frase' ? { ...d, autor } : d : { tipo: 'cor', cor: corNova }, lig, fechar)}>Guardar</button>
  </Painel>
}

function Detalhe({ i, p, lig, nome, guardar, fechar }: { i: ItemMural; p: Props; lig: string; nome?: string; guardar: (d: NovoItemMural, lig: string) => void; fechar: () => void }) {
  const { rodar, avisar, ocupado } = useRodar()
  const [mudar, setMudar] = useState(false), [corSel, setCorSel] = useState<string | null>(null), [t, setT] = useState(i.texto ?? '')
  const copiar = (c: string) => { setCorSel(c); navigator.clipboard.writeText(c).then(() => avisar(`${c} copiada.`), () => avisar(c)) }
  const cores = i.tipo === 'cor' && i.cor ? [i.cor] : i.paleta
  return <Painel titulo="Guardado" fechar={fechar}>
    {i.tipo === 'imagem' ? <div className="mr-grande"><Peca i={{ ...i, texto: null }} /></div> : i.tipo !== 'frase' && <div className="mr-grande"><Peca i={i} /></div>}
    {i.tipo !== 'cor' && <><textarea rows={i.tipo === 'frase' ? 4 : 2} value={t} onChange={e => setT(e.target.value)} placeholder="Uma nota, se quiser" aria-label={i.tipo === 'frase' ? 'Frase' : 'Nota'} maxLength={2000} />
      {t.trim() !== (i.texto ?? '') && <button className="nm-bt cheio" disabled={ocupado || (i.tipo === 'frase' && !t.trim())} onClick={() => rodar(() => editarItemMural(i.id, { texto: t }), 'Salvo.')}>Salvar</button>}</>}
    {cores.length > 0 && <><h3>{i.tipo === 'cor' ? 'Cor' : 'Cores da imagem'}</h3><div className="nm-pal">{cores.map(c => <button key={c} style={{ background: c }} aria-label={`Copiar ${c}`} onClick={() => copiar(c)} />)}</div>
      {corSel && i.tipo !== 'cor' && <button className="nm-bt" disabled={ocupado} onClick={() => guardar({ tipo: 'cor', cor: corSel }, lig)}>Guardar {corSel} no Mural</button>}</>}
    <div>
      {i.tipo === 'link' && i.url && <a className="nm-op" href={i.url} target="_blank" rel="noreferrer">Abrir o link<small>{site(i.url)}</small></a>}
      {i.tipo === 'frase' && lig[0] === 'm' && <button className="nm-op" disabled={ocupado} onClick={() => rodar(() => levarFraseAoRascunho(lig.slice(2), i.texto ?? ''), 'A frase foi para o rascunho da música.')}>Usar na letra<small>vai para o rascunho</small></button>}
      {lig[0] === 'm' && <Link className="nm-op" href={`/estudio/musica/${lig.slice(2)}`}>Abrir a música</Link>}
      <button className="nm-op" aria-expanded={mudar} onClick={() => setMudar(!mudar)}>Ligação<small>{nome ?? 'nenhuma'}</small></button>
    </div>
    {mudar && <Ligar p={p} valor={lig} mudar={k => rodar(() => ligarItemMural(i.id, k), undefined, () => setMudar(false))} />}
    <button className="nm-op nm-perigo" disabled={ocupado} onClick={() => confirm('Apagar do Mural?') && rodar(() => apagarItemMural(i.id), 'Apagado.', fechar)}>Apagar</button>
  </Painel>
}

function Grupo({ id, nome, fechar, saiu }: { id: string; nome: string; fechar: () => void; saiu: () => void }) {
  const { rodar, ocupado } = useRodar(), [n, setN] = useState(nome)
  return <Painel titulo="Grupo" fechar={fechar}><input value={n} onChange={e => setN(e.target.value)} maxLength={60} aria-label="Nome do grupo" />
    <button className="nm-bt cheio" disabled={ocupado || !n.trim()} onClick={() => rodar(() => editarParede(id, { nome: n }), undefined, fechar)}>Salvar</button>
    <button className="nm-op nm-perigo" disabled={ocupado} onClick={() => confirm(`Apagar o grupo “${nome}”? O que está nele continua no Mural.`) && rodar(() => apagarParede(id), 'Grupo apagado.', saiu)}>Apagar grupo</button></Painel>
}
