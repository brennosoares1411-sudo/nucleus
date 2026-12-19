'use client'
// Sala de teclado · pedir qualquer música à IA: ela diz quais músicas podem ser, você confirma, e ela cria
// com a cifra do Cifra Club (letra + acordes) e o tom/BPM da IA. Vai ao Gemini só o que você escreveu e o título/artista.
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Check, Sparkles, X } from 'lucide-react'
import type { Candidata } from '@/lib/teclado-ia'
import { criarPelaIA, identificarMusica } from './acoes'

export function PedirIA({ fechar }: { fechar: () => void }) {
  const router = useRouter()
  const [pedido, setPedido] = useState('')
  const [cands, setCands] = useState<Candidata[] | null>(null)
  const [msg, setMsg] = useState('')
  const [ocupado, iniciar] = useTransition()
  const procurar = (e: React.FormEvent) => {
    e.preventDefault()
    setMsg('Procurando…'); setCands(null)
    iniciar(async () => { const r = await identificarMusica(pedido); if (r.erro) setMsg(r.erro); else { setMsg(''); setCands(r.candidatas ?? []) } })
  }
  const escolher = (c: Candidata) => {
    setMsg(`Buscando a cifra de “${c.titulo}” no Cifra Club e o tom e o BPM…`)
    iniciar(async () => {
      const r = await criarPelaIA(c)
      if (r.erro || !r.id) { setMsg(r.erro ?? 'Não deu certo.'); return }
      router.push(`/teclado/${r.id}${r.fonte === 'site' ? '' : '?semletra=1'}`)
    })
  }
  return (
    <div className="tk-nova tk-pedir">
      <h2 className="titulo">Pedir à IA</h2>
      <form className="tk-lin" onSubmit={procurar}>
        <input className="tk-pedir-in" value={pedido} onChange={e => setPedido(e.target.value)} placeholder="Ex.: cecília anavitória" aria-label="Qual música" maxLength={200} autoFocus />
        <button className="botao" disabled={ocupado || !pedido.trim()}><Sparkles size={15} />Procurar</button>
        <button type="button" className="tk-ic" onClick={fechar} aria-label="Fechar"><X size={16} /></button>
      </form>
      {cands && <>
        <p className="tk-rot">É esta?</p>
        <div className="tk-cands">{cands.map(c => (
          <button key={c.titulo + c.artista} className="tk-cand" onClick={() => escolher(c)} disabled={ocupado}>
            <b>{c.titulo}</b><small>{c.artista}{c.ano ? ` · ${c.ano}` : ''}</small><Check size={16} />
          </button>))}</div>
      </>}
      {msg && <p className="tk-dica">{msg}</p>}
      <p className="tk-dica">Letra e acordes vêm do Cifra Club (transcritos por pessoas); a IA só confirma a música e chuta o tom e o BPM. Sem cifra no site, entram só os acordes da IA, marcados “não conferidos”. O tempo de cada acorde começa em um compasso; acerte com “Marcar as trocas no ritmo”.</p>
    </div>
  )
}
