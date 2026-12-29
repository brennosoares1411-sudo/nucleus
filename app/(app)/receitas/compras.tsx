'use client'
// Compras do cardápio: escolhe o período, confere por seção do mercado (quantidade somada e de que prato vem) e manda para a lista.
// E "Sugerir semana": o Gemini preenche os espaços vazios com as suas receitas; você confere antes.
import { useEffect, useState, useTransition } from 'react'
import { corredorSugerido, maisDias, normalizar } from '@/lib/casa'
import { agrupar, comido, pedidos, somarCompras, type Marmita, type Refeicao } from '@/lib/cardapio'
import { casar } from '@/lib/receitas'
import { adicionarCompras } from '../casa/acoes'
import { lerCardapio, montarSemana } from './acoes'
import { Sazonais } from './ideias'
import { DIAS_L, ds, Foto, linhaNova, nomeTipo, segunda, Topo } from './pecas'
import type { Ctx } from './tela'

const CORREDORES = ['Hortifrúti', 'Açougue', 'Frios e laticínios', 'Padaria', 'Mercearia', 'Congelados', 'Bebidas']
export function DialogoCompras({ de: deIni, ate: ateIni, ...p }: Ctx & { de: string; ate: string }) {
  const [de, setDe] = useState(deIni), [ate, setAte] = useState(ateIni)
  const [lido, setLido] = useState<{ de: string; ate: string; refeicoes: Refeicao[]; marmitas: Marmita[]; erro?: string } | null>(null)
  const [troca, setTroca] = useState<Record<string, boolean>>({}) // o que você marcou ou desmarcou à mão
  const [ocupado, iniciar] = useTransition()
  useEffect(() => {
    let vivo = true
    if (de <= ate) lerCardapio(de, ate).catch(() => ({ erro: 'Sem conexão. Tente de novo.' })).then(r => { if (vivo) setLido({ de, ate, refeicoes: [], marmitas: [], ...r }) })
    return () => { vivo = false }
  }, [de, ate])
  const pronto = lido?.de === de && lido.ate === ate ? lido : null
  const grupos = agrupar(pronto?.refeicoes ?? []), foi = (g: (typeof grupos)[number]) => comido(g, p.hoje, p.agora, p.horarios)
  // Fora do período só entram as já comidas, que dizem se a marmita foi cozida.
  const { pedidos: ped, soltos } = pedidos(grupos.filter(g => g.data >= de && g.data <= ate || foi(g)), p.receitas, pronto?.marmitas ?? [], foi)
  const tem = p.estoque.filter(e => e.quantidade > 0 && e.estado !== 'acabou'), naLista = new Set(p.naLista.map(normalizar))
  const itens = somarCompras(ped).map(c => { const e = casar(c.nome, tem), ja = naLista.has(normalizar(c.nome)); return { ...c, corredor: corredorSugerido(c.nome, p.corredores), aviso: ja ? 'Já está na lista' : e ? 'Você tem em casa' : '', sim: troca[c.chave] ?? !(e || ja) } })
  const vao = itens.filter(i => i.sim), secoes = [...new Set([...CORREDORES, ...itens.map(i => i.corredor)])].filter(c => itens.some(i => i.corredor === c))
  const fimSem = maisDias(segunda(p.hoje), 6), periodos = [['Esta semana', p.hoje, fimSem], ['Próxima', maisDias(fimSem, 1), maisDias(fimSem, 7)], ['15 dias', p.hoje, maisDias(p.hoje, 14)], ['Um mês', p.hoje, maisDias(p.hoje, 30)]]
  const mandar = () => iniciar(async () => {
    const r = await adicionarCompras(vao.map(i => ({ nome: i.nome, quantidade: i.qtd || null, origem: i.de.join(', ') }))).catch(() => ({ erro: 'Sem conexão. Tente de novo.' }))
    if (r.erro) return p.avisar(r.erro)
    p.avisar(`${vao.length} ${vao.length > 1 ? 'itens' : 'item'} na lista do mercado`); p.fechar()
  })
  return (
    <div className="item-form">
      <Topo titulo="Compras" fechar={p.fechar} />
      <div className="k-seg">{periodos.map(([n, a, b]) => <button type="button" key={n} aria-pressed={de === a && ate === b} onClick={() => { setDe(a); setAte(b) }}>{n}</button>)}</div>
      <div className="k-g2"><label className="k-rot">De<input className="k-cx" type="date" value={de} onChange={e => e.target.value && setDe(e.target.value)} /></label><label className="k-rot">Até<input className="k-cx" type="date" value={ate} onChange={e => e.target.value && setAte(e.target.value)} /></label></div>
      {de > ate ? <p className="aviso-b">A data final vem antes da inicial.</p> : !pronto ? <p className="k-sua" role="status">Somando…</p> : pronto.erro ? <p className="aviso-b" role="alert">{pronto.erro}</p> : <>
        <p className="k-sua">{itens.length ? 'O que você já tem vem desmarcado. Cada receita entra inteira; na marmita, uma porção por marmita.' : 'Nenhuma receita com ingredientes neste período.'}</p>
        {secoes.map(c => <section key={c}><h3 className="k-h3">{c}</h3>{itens.filter(i => i.corredor === c).map(i => <label key={i.chave} className="k-ck"><input type="checkbox" checked={i.sim} onChange={e => setTroca({ ...troca, [i.chave]: e.target.checked })} />
          <span className="k-tx">{i.nome}<small>{i.de.join(', ')}{i.aviso && `. ${i.aviso}`}</small></span><b>{i.qtd}</b></label>)}</section>)}
        {soltos.length > 0 && <><h3 className="k-h3">Sem receita<small>veja se precisa de algo</small></h3><p>{soltos.join(', ')}</p></>}
      </>}
      <details className="k-epoca"><summary>Na época</summary><Sazonais estoque={p.estoque} hoje={p.hoje} avisar={p.avisar} /></details>
      <div className="dlg-rodape"><button type="button" className="botao" disabled={ocupado || !vao.length} onClick={mandar}>{ocupado ? 'Mandando…' : `Mandar ${vao.length || ''} para a lista do mercado`}</button></div>
    </div>
  )
}

export function DialogoSugerir(p: Ctx) {
  const [l, setL] = useState<{ data: string; tipo: string; receita_id: string; sim: boolean }[] | null>(null), [erro, setErro] = useState('')
  const { inicio } = p
  useEffect(() => {
    let vivo = true
    montarSemana(inicio).catch(() => ({ erro: 'Sem conexão. Tente de novo.', propostas: undefined })).then(r => { if (!vivo) return; if (r.erro) setErro(r.erro); else setL((r.propostas ?? []).map(x => ({ ...x, sim: true })).sort((a, b) => a.data.localeCompare(b.data) || a.tipo.localeCompare(b.tipo))) })
    return () => { vivo = false }
  }, [inicio])
  const sim = l?.filter(x => x.sim) ?? []
  return (
    <form className="item-form" onSubmit={e => { e.preventDefault(); p.fechar(); p.mexer(`${sim.length} ${sim.length > 1 ? 'pratos' : 'prato'} no cardápio`, { tirar: [], por: sim.map(x => linhaNova({ data: x.data, tipo: x.tipo, receita_id: x.receita_id })) }) }}>
      <Topo titulo="Sugestão para a semana" fechar={p.fechar} />
      <p className="k-sua">Só com receitas suas, nos almoços e jantares vazios, começando pelo que está vencendo. A IA vê só os nomes.</p>
      {erro ? <p className="aviso-b" role="alert">{erro}</p> : !l ? <p role="status">Pensando na semana…</p> : !l.length ? <p>A IA não achou sugestões agora. Tente de novo.</p>
        : l.map((x, k) => { const r = p.receitas.find(y => y.id === x.receita_id); return <label key={k} className="k-ck"><input type="checkbox" checked={x.sim} onChange={e => setL(l.map((y, n) => n === k ? { ...y, sim: e.target.checked } : y))} /><Foto r={r} /><span className="k-tx"><b>{r?.nome}</b><small>{nomeTipo(x.tipo)} de {DIAS_L[ds(x.data)]}</small></span></label> })}
      <div className="dlg-rodape"><button className="botao" disabled={!sim.length}>Pôr no cardápio</button></div>
    </form>
  )
}
