'use client'
// Estúdio · a parede de fitas: um rack de cassetes (e cartões das ideias escritas) com filtros, e o detalhe ao lado.
// Junta as fitas do banco com as que ainda estão só neste aparelho (fila de envio).
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Mic, PenLine, X } from 'lucide-react'
import { useRodar } from '../../mundo-comum'
import { duracaoTexto } from '@/lib/estudio-audio'
import type { ItemFila } from '@/lib/fila-audio'
import type { Fita } from '../dados'
import { editarFita } from '../acoes-fitas'
import { estadoFila, ouvirFila } from '../fila'
import { Cassete, corDaFita, Player } from '../fita-visual'
import { AcoesFita, TituloFita } from '../fita-acoes'
import '../estudio.css'

type Props = { pronto: boolean; erro: string | null; fitas: Fita[]; musicas: { id: string; titulo: string; projeto_id: string | null; etapa: number }[]
  projetos: { id: string; nome: string; cor: string }[]; musicaFiltro: string | null; selecionada: string | null }
type Filtro = 'todas' | 'soltas' | 'audio' | 'texto'
type Vista = Fita & { local?: ItemFila }

const FILTROS: [Filtro, string][] = [['todas', 'Todas'], ['soltas', 'Soltas'], ['audio', 'Áudio'], ['texto', 'Escritas']]
const quando = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(new Date(iso))
const dataLonga = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

function daFila(i: ItemFila): Vista {
  return { id: i.id, tipo: 'audio', titulo: i.titulo, texto: null, origem: i.origem, duracao: i.duracao, mime: i.mime, tamanho: i.tamanho, picos: i.picos, drive_id: null, musica_id: i.musica_id, criada_em: i.criada_em, local: i }
}

export function TelaFitas(p: Props) {
  const [fila, setFila] = useState<ItemFila[]>(() => estadoFila().itens)
  useEffect(() => ouvirFila(e => setFila(e.itens)), [])
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [sel, setSel] = useState<string | null>(p.selecionada)
  const [apagadas, setApagadas] = useState<string[]>([])
  const gaveta = useRef<HTMLElement>(null)

  const todas = useMemo<Vista[]>(() => {
    const doBanco = new Map(p.fitas.map(f => [f.id, f as Vista]))
    for (const i of fila) doBanco.set(i.id, doBanco.has(i.id) ? { ...doBanco.get(i.id)!, local: i } : daFila(i))
    return [...doBanco.values()].filter(f => !apagadas.includes(f.id)).sort((a, b) => b.criada_em.localeCompare(a.criada_em))
  }, [p.fitas, fila, apagadas])
  const musica = p.musicas.find(m => m.id === p.musicaFiltro)
  const vistas = todas.filter(f => (!musica || f.musica_id === musica.id) && (filtro === 'todas' || (filtro === 'soltas' ? !f.musica_id : f.tipo === filtro)))
  const atual = todas.find(f => f.id === sel) ?? vistas[0] ?? null
  const corDe = (f: Vista) => corDaFita(f.id, p.projetos.find(x => x.id === p.musicas.find(m => m.id === f.musica_id)?.projeto_id)?.cor)
  const estadoDe = (f: Vista) => f.tipo !== 'audio' ? undefined : f.local ? (f.local.erro ? 'ESPERANDO' : 'SUBINDO') : f.drive_id ? undefined : 'FALTA SUBIR'

  const escolher = (id: string) => {
    setSel(id)
    if (window.matchMedia('(max-width: 900px)').matches) requestAnimationFrame(() => gaveta.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <main className="est" data-faixa="estudio">
      <div className="fi-cab">
        <h1 className="titulo">Fitas</h1>
        <div className="est-bts">
          <div className="fi-seg" role="group" aria-label="Filtrar">
            {FILTROS.map(([f, nome]) => <button key={f} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{nome}</button>)}
          </div>
          <Link className="botao secundario" href={`/estudio/gravar?escrever=1${musica ? `&musica=${musica.id}` : ''}`}><PenLine size={16} /> Escrever</Link>
          <Link className="botao" href={`/estudio/gravar${musica ? `?musica=${musica.id}` : ''}`}><Mic size={16} /> Gravar</Link>
        </div>
      </div>
      {musica && <p className="fi-filtro">Fitas de <Link href={`/estudio/musica/${musica.id}`}>{musica.titulo}</Link><Link href="/estudio/fitas" aria-label="Ver todas as fitas"><X size={15} /></Link></p>}

      {!p.pronto
        ? <div className="est-vazio"><b>Falta um passo</b>Rode a migração <code>0041_estudio_fitas.sql</code> no Supabase para as fitas funcionarem.</div>
        : !todas.length
          ? <div className="est-vazio"><b>Nenhuma fita ainda</b>Grave uma ideia (um toque) ou escreva uma. Depois ela vira música ou entra numa que já existe.</div>
          : <div className="fitas-grade">
            <div className="rack">
              {vistas.length ? prateleiras(vistas, 4).map((linha, k) => (
                <div className="prateleira" key={k}>
                  {linha.map(f => (
                    <button key={f.id} className={`slot${atual?.id === f.id ? ' sel' : ''}`} onClick={() => escolher(f.id)} aria-pressed={atual?.id === f.id}>
                      {f.tipo === 'texto'
                        ? <div className="cartao-txt">{f.titulo}<small>ideia escrita · {quando(f.criada_em)}</small></div>
                        : <Cassete titulo={f.titulo} quando={quando(f.criada_em)} duracao={f.duracao} origem={f.origem} cor={corDe(f)} estado={estadoDe(f)} />}
                    </button>
                  ))}
                </div>
              )) : <p className="est-dica">Nada neste filtro.</p>}
            </div>
            <aside className="fi-gaveta" ref={gaveta}>
              {atual ? <Detalhe key={atual.id} f={atual} musicas={p.musicas} aoApagar={() => { setApagadas(a => [...a, atual.id]); setSel(null) }} /> : <p className="est-dica">Escolha uma fita.</p>}
            </aside>
          </div>}
    </main>
  )
}

function prateleiras<T>(l: T[], n: number) {
  const out: T[][] = []
  for (let i = 0; i < l.length; i += n) out.push(l.slice(i, i + n))
  return out
}

function Detalhe({ f, musicas, aoApagar }: { f: Vista; musicas: { id: string; titulo: string }[]; aoApagar: () => void }) {
  const [titulo, setTitulo] = useState(f.titulo)
  const origem = f.origem === 'whats' ? 'do WhatsApp' : f.origem === 'importada' ? 'importada' : 'gravada aqui'
  return (
    <div className="fi-detalhe">
      <span className="est-rot">{f.tipo === 'texto' ? 'Ideia escrita' : `Fita · ${origem}`}</span>
      <TituloFita id={f.id} titulo={f.titulo} texto={f.texto} aoMudar={setTitulo} />
      <p className="fi-meta">{dataLonga(f.criada_em)}{f.duracao ? ` · ${duracaoTexto(f.duracao)}` : ''}
        {f.local && <> · <b>{f.local.erro ? 'esperando para subir' : 'subindo para o Drive'}</b></>}</p>
      {f.tipo === 'audio'
        ? <Player id={f.id} noDrive={Boolean(f.drive_id)} picos={f.picos} duracao={f.duracao} />
        : <TextoDaIdeia id={f.id} titulo={titulo} texto={f.texto ?? ''} />}
      {f.local?.erro && <p className="fi-aviso">{f.local.erro}</p>}
      <AcoesFita id={f.id} musicaId={f.musica_id} musicas={musicas} aoApagar={aoApagar} />
    </div>
  )
}

function TextoDaIdeia({ id, titulo, texto }: { id: string; titulo: string; texto: string }) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const [t, setT] = useState(texto)
  const mudou = t.trim() !== texto.trim()
  return (
    <div className="fi-texto">
      <textarea value={t} onChange={e => setT(e.target.value)} rows={Math.min(14, Math.max(4, t.split('\n').length + 1))} maxLength={20000} aria-label="A ideia" />
      {mudou && <button className="botao secundario" disabled={ocupado || !t.trim()} onClick={() => rodar(() => editarFita(id, { titulo, texto: t }), 'Ideia salva.', () => router.refresh())}>Salvar</button>}
    </div>
  )
}
