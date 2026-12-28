'use client'
// Lista de pratos: escreve só os nomes, a IA classifica e preenche, confere numa lista e salva todos de uma vez.
import { useState, useTransition } from 'react'
import { X } from 'lucide-react'
import { pratosDaLista } from '@/lib/receitas'
import type { PratoPronto } from '@/lib/receitas-ia'
import { lerPratos, salvarPratos } from './acoes'
import type { Ctx } from './tela'

export function DialogoLista({ receitas, avisar, fechar }: Ctx) {
  const [texto, setTexto] = useState('')
  const [pratos, setPratos] = useState<(PratoPronto & { sim: boolean })[]>([])
  const [faltou, setFaltou] = useState<string[]>([])
  const [ocupado, iniciar] = useTransition()
  const { novos, jaTem } = pratosDaLista(texto, receitas.map(r => r.nome))
  const escolhidos = pratos.filter(x => x.sim), colecoes = [...new Set([...receitas.map(r => r.colecao), ...pratos.map(x => x.colecao)].filter(Boolean))] as string[]
  const mudar = (k: number, m: Partial<PratoPronto & { sim: boolean }>) => setPratos(l => l.map((x, n) => n === k ? { ...x, ...m } : x))
  const preencher = () => iniciar(async () => {
    const r = await lerPratos(novos.join('\n')).catch(() => ({ erro: 'Sem conexão. Tente de novo.', pratos: undefined, faltou: undefined }))
    if (r.erro || !r.pratos) return avisar(r.erro ?? 'Tente de novo.')
    setPratos(r.pratos.map(x => ({ ...x, sim: true }))); setFaltou(r.faltou ?? [])
  })
  const salvar = () => iniciar(async () => {
    const r = await salvarPratos(escolhidos.map(({ sim: _, ...x }) => x)).catch(() => ({ erro: 'Sem conexão. Tente de novo.' }))
    if (r.erro) return avisar(r.erro)
    avisar(escolhidos.length > 1 ? `${escolhidos.length} pratos no caderno` : `${escolhidos[0].nome} no caderno`)
    if (!faltou.length) return fechar()
    setTexto(faltou.join('\n')); setPratos([]); setFaltou([]) // o que a IA não preencheu volta para tentar de novo
  })
  const conferindo = pratos.length > 0
  return (
    <form className="item-form" style={{ '--cor': 'var(--casa)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); if (conferindo) salvar(); else preencher() }}>
      <div className="dlg-topo"><span className="tipo-rotulo">{conferindo ? 'Conferir pratos' : 'Lista de pratos'}</span><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      {!conferindo ? <>
        <textarea className="area-texto" rows={10} autoFocus value={texto} onChange={e => setTexto(e.target.value)} disabled={ocupado} aria-label="Pratos, um por linha" placeholder={'Um prato por linha:\nPão com ovo\nArroz, feijão e bife\nMacarrão alho e óleo'} />
        {jaTem.length > 0 && <p className="dica">Já no caderno, vou pular: {jaTem.join(', ')}.</p>}
        {novos.length > 40 ? <p className="aviso-b">São {novos.length} pratos. Mande até 40 por vez.</p>
          : <p className="dica">A IA preenche coleção, tempo, porções, dificuldade, ingredientes e um preparo curto. Você confere antes de salvar.</p>}
      </> : <>
        {faltou.length > 0 && <p className="aviso-b">Não consegui preencher: {faltou.join(', ')}. Salve estes e tente os que faltam em seguida.</p>}
        <p className="dica">Desmarque o que não quiser. Depois de salvo, dá para editar cada um no caderno.</p>
        <datalist id="lista-colecoes">{colecoes.map(c => <option key={c} value={c} />)}</datalist>
        <div className="baixa">{pratos.map((x, k) => (
          <div key={k} className={`b-linha lp-prato${x.sim ? '' : ' fora'}`}>
            <label className="b-marca"><input type="checkbox" checked={x.sim} onChange={e => mudar(k, { sim: e.target.checked })} />
              <span><b>{x.nome}</b><small>{[x.tempo && `${x.tempo} min`, `${x.porcoes} ${x.porcoes > 1 ? 'porções' : 'porção'}`, x.dificuldade].filter(Boolean).join(' · ')}</small></span></label>
            <input className="lp-colecao" list="lista-colecoes" value={x.colecao} onChange={e => mudar(k, { colecao: e.target.value })} placeholder="Coleção" aria-label={`Coleção de ${x.nome}`} />
            <small className="lp-ing">{x.ingredientes.join(', ')}</small>
          </div>))}</div>
      </>}
      <div className="dlg-rodape">
        {conferindo && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => setPratos([])}>Voltar</button>}
        {conferindo ? <button className="botao" disabled={ocupado || !escolhidos.length}>{ocupado ? 'Salvando…' : `Salvar ${escolhidos.length} ${escolhidos.length === 1 ? 'prato' : 'pratos'}`}</button>
          : <button className="botao" disabled={ocupado || !novos.length || novos.length > 40}>{ocupado ? 'Preenchendo…' : novos.length > 1 ? `Preencher ${novos.length} pratos` : 'Preencher'}</button>}
      </div>
    </form>
  )
}
