'use client'
// Adaptar receita: pela quantidade de um ingrediente (sem IA), trocando ingredientes (Gemini) ou copiando para editar.
// Nada muda na original: "usar agora" só ajusta a tela; "minha versão" cria uma receita nova ligada a ela.
import { useState, useTransition } from 'react'
import { Copy, Scale, Shuffle, X } from 'lucide-react'
import { escalar, fatorPorIngrediente, fmtPorcoes, fmtQtd, type Ing } from '@/lib/receitas'
import { normalizar } from '@/lib/casa'
import type { Adaptacao } from '@/lib/receitas-ia'
import { adaptarReceita } from './acoes'
import { EditorReceita, linhaIng, type Ctx, type Receita } from './tela'
import './adaptar.css'

/** Imagem copiada (print do post, foto do prato) → data URL pequena para a receita. */
export async function colarImagem(): Promise<string | null> {
  try {
    for (const item of await navigator.clipboard.read()) {
      const tipo = item.types.find(t => t.startsWith('image/'))
      if (!tipo) continue
      const bmp = await createImageBitmap(await item.getType(tipo))
      const k = Math.min(1, 900 / Math.max(bmp.width, bmp.height))
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
      c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
      return c.toDataURL('image/jpeg', .72)
    }
  } catch { /* sem permissão ou nada copiado */ }
  return null
}

type Modo = 'quantidade' | 'trocar' | 'copiar'
export function DialogoAdaptar({ r, usar, ...p }: Ctx & { r: Receita; usar: (fator: number) => void }) {
  const [modo, setModo] = useState<Modo>('quantidade')
  const comQtd = r.ingredientes.map((i, k) => ({ i, k })).filter(x => x.i.q)
  const [ing, setIng] = useState(comQtd[0]?.k ?? -1)
  const base = r.ingredientes[ing]
  const [tenho, setTenho] = useState('')
  const [un, setUn] = useState(base?.un ?? '')
  const [trocar, setTrocar] = useState<Set<number>>(new Set())
  const [pedido, setPedido] = useState('')
  const [resultado, setResultado] = useState<Adaptacao | null>(null)
  const [lendo, iniciar] = useTransition()

  const fator = base ? fatorPorIngrediente(base, Number(tenho.replace(',', '.')), un) : null
  const versao = (ingredientes: Ing[], passos = r.passos, porcoes = r.porcoes, nota?: string) =>
    p.abrirDlg(<EditorReceita {...p} copia={{ de: r, ingredientes, passos, porcoes: Math.max(1, Math.round(porcoes)), nota }} />)
  const adaptar = () => iniciar(async () => {
    const x = await adaptarReceita(r.id, [...trocar].map(k => r.ingredientes[k].nome), pedido)
    if (x.erro) return p.avisar(x.erro)
    setResultado(x.adaptacao!)
  })
  const originais = new Set(r.ingredientes.map(i => normalizar(linhaIng(i))))

  return (
    <div className="item-form adaptar" style={{ '--cor': 'var(--casa)' } as React.CSSProperties}>
      <div className="dlg-topo"><span className="tipo-rotulo">Adaptar {r.nome}</span><button type="button" className="btn-icone" onClick={p.fechar} aria-label="Fechar"><X size={20} /></button></div>
      <div className="segmentos casa-seg">
        <button type="button" aria-pressed={modo === 'quantidade'} onClick={() => setModo('quantidade')}><Scale size={15} />Pela quantidade</button>
        <button type="button" aria-pressed={modo === 'trocar'} onClick={() => setModo('trocar')}><Shuffle size={15} />Trocar ingrediente</button>
        <button type="button" aria-pressed={modo === 'copiar'} onClick={() => setModo('copiar')}><Copy size={15} />Minha versão</button>
      </div>

      {modo === 'quantidade' && (comQtd.length ? <>
        <p className="dica">Diga quanto você tem de um ingrediente: o resto acompanha na mesma proporção.</p>
        <div className="ad-tenho">
          <label>Tenho<span className="g-qtd"><input inputMode="decimal" autoFocus placeholder={fmtQtd(base?.q ?? null)} value={tenho} onChange={e => setTenho(e.target.value)} aria-label="Quanto tenho" />
            <input value={un} onChange={e => setUn(e.target.value)} aria-label="Unidade" placeholder="un" /></span></label>
          <label>de<select value={ing} onChange={e => { const k = Number(e.target.value); setIng(k); setUn(r.ingredientes[k].un) }}>
            {comQtd.map(({ i, k }) => <option key={k} value={k}>{i.nome} (pede {fmtQtd(i.q, i.un === 'un' ? '' : i.un)})</option>)}</select></label>
        </div>
        {tenho && fator == null && <p className="aviso-b">Não dá para converter {un || 'essa unidade'} em {base?.un}. Use a mesma unidade da receita.</p>}
        {fator != null && <>
          <p className="ad-res"><b>{fmtPorcoes(r.porcoes * fator)} porções</b> <span className="dica">(×{fmtPorcoes(fator)} da receita)</span></p>
          <div className="ad-lista">{r.ingredientes.map((i, k) => <div key={k} className={k === ing ? 'base' : ''}><span>{i.nome}</span><b>{fmtQtd(escalar(i, fator).q, i.un === 'un' ? '' : i.un)}</b></div>)}</div>
          <div className="dlg-rodape">
            <button type="button" className="botao secundario" onClick={() => versao(r.ingredientes.map(i => escalar(i, fator)), r.passos, r.porcoes * fator)}>Salvar como minha versão</button>
            <button type="button" className="botao" onClick={() => { usar(fator); p.fechar() }}>Usar agora</button>
          </div>
        </>}
      </> : <p className="livre">Esta receita não tem quantidades para calcular.</p>)}

      {modo === 'trocar' && (resultado ? <>
        {resultado.mudancas.length > 0 && <div className="aviso-b"><b>O que mudou:</b><ul>{resultado.mudancas.map((m, k) => <li key={k}>{m}</li>)}</ul></div>}
        <div className="ad-lista">{resultado.ingredientes.map((i, k) => <div key={k} className={originais.has(normalizar(linhaIng(i))) ? '' : 'novo'}><span>{i.nome}</span><b>{fmtQtd(i.q, i.un === 'un' ? '' : i.un)}</b></div>)}</div>
        <ol className="ad-passos">{resultado.passos.map((s, k) => <li key={k}>{s.t}</li>)}</ol>
        <div className="dlg-rodape">
          <button type="button" className="botao secundario" onClick={() => setResultado(null)}>Mudar o pedido</button>
          <button type="button" className="botao" onClick={() => versao(resultado.ingredientes, resultado.passos, r.porcoes, resultado.mudancas.length ? `Adaptada: ${resultado.mudancas.join('; ')}` : undefined)}>Salvar como minha versão</button>
        </div>
      </> : <>
        <p className="dica">Toque no que você não tem ou não quer. O Gemini troca e ajusta quantidades e passos; você revisa antes de salvar.</p>
        <div className="ad-chips">{r.ingredientes.map((i, k) => <button type="button" key={k} className="pote" aria-pressed={trocar.has(k)}
          onClick={() => setTrocar(s => { const n = new Set(s); if (!n.delete(k)) n.add(k); return n })}>{i.nome}</button>)}</div>
        <input className="nl-grande ad-pedido" placeholder='Outro pedido (opcional): "sem lactose", "mais proteína"' value={pedido} onChange={e => setPedido(e.target.value)} aria-label="Pedido" />
        <div className="dlg-rodape"><button type="button" className="botao" disabled={lendo || (!trocar.size && !pedido.trim())} onClick={adaptar}>{lendo ? 'Adaptando…' : 'Adaptar'}</button></div>
      </>)}

      {modo === 'copiar' && <>
        <p className="dica">Copia a receita como está para você mudar do seu jeito. A original fica no caderno, intacta, e as duas ficam ligadas.</p>
        <div className="dlg-rodape"><button type="button" className="botao" onClick={() => versao(r.ingredientes)}>Copiar e editar</button></div>
      </>}
    </div>
  )
}
