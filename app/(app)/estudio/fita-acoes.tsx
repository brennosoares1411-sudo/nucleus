'use client'
// Estúdio · o que se faz com uma fita: virar música, juntar a uma música, soltar, renomear, apagar.
// Fita que ainda não chegou ao banco (sem internet): o título e a música ficam guardados na fila.
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Link2, Music2, Trash2, Unlink } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { apagarFita, editarFita, juntarFita, virarMusica } from './acoes-fitas'
import { armazem, mudarNaFila, rodarFila, tirarDaFila } from './fila'

export type MusicaCurta = { id: string; titulo: string }

/** A fita já tem linha no banco? Tenta subir a fila antes de responder. */
export async function noBanco(id: string) {
  const antes = (await armazem.listar().catch(() => [])).find(i => i.id === id)
  if (!antes || antes.etapa !== 'registrar') return true
  await rodarFila()
  const depois = (await armazem.listar().catch(() => [])).find(i => i.id === id)
  return !depois || depois.etapa !== 'registrar'
}

export function TituloFita({ id, titulo, texto, aoMudar }: { id: string; titulo: string; texto?: string | null; aoMudar?: (t: string) => void }) {
  const { rodar, avisar } = useRodar()
  const [t, setT] = useState(titulo)
  const salvar = async () => {
    const novo = t.trim()
    if (!novo || novo === titulo) { setT(titulo); return }
    aoMudar?.(novo)
    if (await mudarNaFila(id, { titulo: novo })) return avisar('Título guardado no aparelho.')
    rodar(() => editarFita(id, { titulo: novo, texto: texto ?? undefined }))
  }
  return <input className="fi-titulo" value={t} maxLength={120} aria-label="Título da fita"
    onChange={e => setT(e.target.value)} onBlur={salvar} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
}

export function AcoesFita({ id, musicaId, musicas, aoApagar }: { id: string; musicaId: string | null; musicas: MusicaCurta[]; aoApagar?: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const router = useRouter()
  const [escolher, setEscolher] = useState(false)
  const ligada = musicas.find(m => m.id === musicaId)

  const virar = async () => {
    if (!await noBanco(id)) return avisar('Sem internet agora: a fita vira música quando subir.')
    rodar(async () => { const r = await virarMusica(id); if (r.musica) router.push(`/estudio/musica/${r.musica}`); return r }, 'Virou música, na etapa Ideia.')
  }
  const juntar = async (m: string | null) => {
    setEscolher(false)
    if (await mudarNaFila(id, { musica_id: m })) return avisar(m ? 'Guardado: a fita entra na música quando subir.' : 'Fita solta.')
    rodar(() => juntarFita(id, m), m ? `Fita juntada a ${musicas.find(x => x.id === m)?.titulo ?? 'música'}.` : 'Fita solta de novo.')
  }
  const apagar = async () => {
    if (!confirm('Apagar esta fita? O áudio vai para a lixeira do Drive (dá para recuperar por 30 dias).')) return
    const soNoAparelho = (await armazem.listar().catch(() => [])).find(i => i.id === id)?.etapa === 'registrar'
    await tirarDaFila(id)
    if (soNoAparelho) { aoApagar?.(); return avisar('Fita apagada do aparelho.') }
    rodar(async () => {
      try { const r = await apagarFita(id); if (!r.erro) aoApagar?.(); return r }
      catch { return { erro: 'Sem internet: tente apagar de novo quando a conexão voltar.' } }
    }, 'Fita apagada.')
  }

  return (
    <div className="fi-acoes">
      {ligada
        ? <p className="fi-ligada">Na música <Link href={`/estudio/musica/${ligada.id}`}>{ligada.titulo}</Link></p>
        : <button className="botao" onClick={virar} disabled={ocupado}><Music2 size={16} /> Virar música</button>}
      {escolher
        ? <select className="mu-in" autoFocus defaultValue="" aria-label="Juntar a qual música" onChange={e => e.target.value && juntar(e.target.value)} onBlur={() => setEscolher(false)}>
            <option value="" disabled>Juntar a…</option>
            {musicas.filter(m => m.id !== musicaId).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')).map(m => <option key={m.id} value={m.id}>{m.titulo}</option>)}
          </select>
        : <button className="botao secundario" onClick={() => musicas.length ? setEscolher(true) : avisar('Ainda não há músicas. Use "Virar música".')} disabled={ocupado}><Link2 size={16} /> {ligada ? 'Mudar de música' : 'Juntar a…'}</button>}
      {ligada && <button className="botao secundario" onClick={() => juntar(null)} disabled={ocupado}><Unlink size={16} /> Soltar</button>}
      <button className="botao secundario est-perigo" onClick={apagar} disabled={ocupado} aria-label="Apagar a fita"><Trash2 size={16} /></button>
    </div>
  )
}
