'use client'
// Escolher outro exercício: substitutos sem IA (mesmo músculo, aparelho disponível, os já feitos primeiro) e "Sugira outros" (Gemini).
import { useMemo, useState, useTransition } from 'react'
import { Search, Sparkles } from 'lucide-react'
import { NOME_ZONA, zonaDe } from '@/lib/treino'
import { substitutos, type Feito, type ModeloEx } from '@/lib/treino-plano'
import { Dialogo } from '../mundo-comum'
import { useItens } from '../itens'
import { sugerirOutros } from './acoes'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

export function DialogoTrocar({ alvo, catalogo, feitos, inventario, escolher, fechar, titulo = 'Trocar exercício', livre = false }: {
  alvo: ModeloEx | null; catalogo: ModeloEx[]; feitos: Map<string, Feito>; inventario: Set<string>
  escolher: (m: ModeloEx) => void; fechar: () => void; titulo?: string; livre?: boolean
}) {
  const { avisar } = useItens()
  const [busca, setBusca] = useState('')
  const [ia, setIa] = useState<ModeloEx[] | null>(null)
  const [ocupado, iniciar] = useTransition()
  const subs = useMemo(() => alvo ? substitutos(alvo, catalogo, feitos, inventario) : [], [alvo, catalogo, feitos, inventario])
  const achados = useMemo(() => {
    const q = norm(busca.trim()); if (q.length < 2) return []
    return catalogo.filter(m => norm(m.nome).includes(q)).sort((a, b) => (feitos.get(b.nome)?.vezes ?? 0) - (feitos.get(a.nome)?.vezes ?? 0)).slice(0, 30)
  }, [busca, catalogo, feitos])
  const pedirIA = () => alvo && iniciar(async () => {
    const r = await sugerirOutros(alvo.template_id)
    if (r.erro) return avisar(r.erro)
    setIa((r.ids ?? []).map(id => catalogo.find(m => m.template_id === id)).filter((m): m is ModeloEx => !!m))
  })
  const linha = (m: ModeloEx) => {
    const f = feitos.get(m.nome), z = zonaDe(m.musculo)
    return <button key={m.template_id} className="mu-linha tr-opcao" onClick={() => { escolher(m); fechar() }}>
      <span className="meio"><b>{m.nome}</b><small>{[z && NOME_ZONA[z], f?.vezes ? `feito ${f.vezes}x` : 'nunca feito', f?.ultima && `última: ${f.ultima.peso_kg} kg × ${f.ultima.reps}`].filter(Boolean).join(' · ')}</small></span>
    </button>
  }
  return (
    <Dialogo titulo={titulo} fechar={fechar}>
      {alvo && <p className="mu-suave">No lugar de <b>{alvo.nome}</b>. Mesmo músculo, só o que dá para fazer com os aparelhos marcados; os que você já fez vêm primeiro.</p>}
      {alvo && <div className="mu-bloco tr-subs">{subs.length ? subs.map(linha) : <p className="mu-suave">Nenhum substituto no catálogo para esse músculo.</p>}</div>}
      {alvo && (ia ? <div className="mu-bloco tr-subs"><div className="mu-rot">Sugestões da IA</div>{ia.length ? ia.map(linha) : <p className="mu-suave">A IA não achou outros.</p>}</div>
        : <button className="botao secundario" disabled={ocupado} onClick={pedirIA}><Sparkles size={16} />{ocupado ? 'Pensando…' : 'Sugira outros (IA)'}</button>)}
      {(livre || alvo) && <label className="tr-busca"><Search size={16} /><input placeholder="Buscar no catálogo do Hevy" value={busca} onChange={e => setBusca(e.target.value)} /></label>}
      {achados.length > 0 && <div className="mu-bloco tr-subs">{achados.map(linha)}</div>}
    </Dialogo>
  )
}
