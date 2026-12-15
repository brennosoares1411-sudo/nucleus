'use client'
// Captura rápida do Diário (também no "+"): texto, foto e humor, com ou sem internet.
import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { agoraDoDiario } from '@/lib/diario'
import { guardarFoto, linha, novoId, salvar, useLoja } from '@/lib/loja'
import { BotaoFoto, Foto, Humor } from './comum'
import { Audios, GravarAudio } from './audio'
import '../caderno.css'

export function useNovoRegistro(avisar: (t: string) => void, chave: string, textoInicial = '') {
  const [texto, setarTexto] = useState(textoInicial)
  useEffect(() => { if (!textoInicial) setarTexto(localStorage.getItem(chave) ?? '') }, [chave, textoInicial])
  const setTexto = (t: string) => { setarTexto(t); if (t) localStorage.setItem(chave, t); else localStorage.removeItem(chave) }
  const [fotos, setFotos] = useState<string[]>([])
  const [audios, setAudios] = useState<string[]>([])
  const [ocupado, setOcupado] = useState(false)
  const anexar = async (arquivos: File[]) => {
    setOcupado(true)
    for (const a of arquivos) {
      try { const c = await guardarFoto(a); setFotos(f => [...f, c]) } catch { avisar('Uma foto não abriu.') }
    }
    setOcupado(false)
  }
  /** data: o dia da página; sem ela, o dia de agora (até as 4h conta no anterior). */
  const guardar = (data?: string) => {
    if (!texto.trim() && !fotos.length && !audios.length) { avisar('Escreva algo ou ponha uma foto'); return false }
    const agora = agoraDoDiario()
    salvar('registros', novoId(), { data: data ?? agora.data, hora: agora.hora, texto: texto.trim(), fotos, audios })
    setTexto(''); setFotos([]); setAudios([])
    avisar(navigator.onLine ? 'Guardado' : 'Guardado no aparelho; sobe quando voltar a internet')
    return true
  }
  return { texto, setTexto, fotos, setFotos, audios, setAudios, ocupado, anexar, guardar }
}

export function DialogoDiario({ avisar, fechar, segmentos, textoInicial }: { avisar: (t: string) => void; fechar: () => void; segmentos?: React.ReactNode; textoInicial?: string }) {
  const { pronto } = useLoja()
  const r = useNovoRegistro(avisar, 'rascunho-diario', textoInicial)
  const { data } = agoraDoDiario()
  const humor = pronto ? linha<{ humor: number | null }>('dias', data)?.humor ?? null : null
  return (
    <form className="rapido" style={{ '--cor': 'var(--eu)' } as React.CSSProperties} onSubmit={e => { e.preventDefault(); if (r.guardar()) fechar() }}>
      <div className="dlg-topo">{segmentos}<button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <textarea autoFocus rows={5} value={r.texto} onChange={e => r.setTexto(e.target.value)} placeholder="O que aconteceu? Dá para ditar pelo microfone do teclado." aria-label="Registro" />
      {r.fotos.length > 0 && <div className="fotos">{r.fotos.map(f => <Foto key={f} caminho={f} tirar={() => r.setFotos(x => x.filter(y => y !== f))} />)}</div>}
      <Audios caminhos={r.audios} tirar={c => r.setAudios(x => x.filter(y => y !== c))} />
      <Humor valor={humor} mudar={v => salvar('dias', data, { humor: v })} />
      <div className="dlg-rodape"><BotaoFoto aoEscolher={r.anexar} /><GravarAudio aoGravar={c => r.setAudios(x => [...x, c])} avisar={avisar} /><button className="botao" disabled={!pronto || r.ocupado}><Check size={17} />{r.ocupado ? 'Preparando foto…' : 'Guardar'}</button></div>
    </form>
  )
}
