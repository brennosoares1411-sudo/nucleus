'use client'
// Estúdio · o início: continuar a última música, todas as outras e gravar a um toque.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Ellipsis, Mic, Pause, PenLine, Play, Plus } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { cor, Painel, tempo } from '../base-musica'
import { corDe } from '@/lib/cor-musica'
import { quando } from '@/lib/estudio'
import type { ItemFila } from '@/lib/fila-audio'
import { apagarProjeto, novaMusica, salvarProjeto } from './acoes'
import { virarMusica } from './acoes-fitas'
import type { Linha } from './dados'
import { ouvirFila } from './fila'
import { useFonte } from './fonte'
import { Gravar } from './gravar'

type Props = { pronto: boolean; projetos: { id: string; nome: string }[]; linhas: Linha[]; hoje: string; gravar: boolean; escrever: boolean; fita: string | null }
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export function TelaInicio(p: Props) {
  const router = useRouter()
  const { rodar, ocupado, avisar } = useRodar()
  const [fila, setFila] = useState<ItemFila[]>([])
  useEffect(() => ouvirFila(e => setFila(e.itens)), [])
  const [busca, setBusca] = useState('')
  const [proj, setProj] = useState<string | null>(null)
  const [painel, setPainel] = useState<null | 'novo' | 'projeto'>(null)
  const [gravando, setGravando] = useState<null | 'toque' | 'link'>(p.gravar ? 'link' : null)

  // o que foi gravado e ainda não chegou ao banco já aparece na lista
  const linhas = useMemo(() => {
    const tem = new Set(p.linhas.flatMap(l => [l.id, l.audio?.id]))
    const locais = fila.filter(i => (i.nova || !i.musica_id) && !i.papel && !tem.has(i.id) && !tem.has(i.musica_id ?? undefined)).map((i): Linha => ({ id: i.musica_id ?? i.id, solta: !i.nova, titulo: i.titulo,
      cor: corDe({ id: i.musica_id ?? i.id }), projeto_id: null, versos: [], letra: '', em: i.criada_em, audio: { id: i.id, titulo: i.titulo, duracao: i.duracao, drive_id: null } }))
    return [...locais, ...p.linhas].sort((a, b) => b.em.localeCompare(a.em))
  }, [p.linhas, fila])
  const b = norm(busca.trim())
  const vistas = linhas.filter(l => (!proj || l.projeto_id === proj) && (!b || norm(l.titulo).includes(b) || norm(l.letra).includes(b)))

  // um player só para o início
  const [ouvindo, setOuvindo] = useState<Linha['audio']>(null)
  const [tocando, setTocando] = useState(false)
  const src = useFonte(ouvindo), el = useRef<HTMLAudioElement>(null)
  useEffect(() => { if (src) el.current?.play().catch(() => setTocando(false)); else if (src === null && ouvindo) { avisar('Este áudio ainda está no aparelho onde foi gravado.'); setOuvindo(null) } }, [src]) // eslint-disable-line react-hooks/exhaustive-deps
  const ouvir = (a: Linha['audio']) => {
    if (ouvindo?.id !== a?.id) return setOuvindo(a)
    if (el.current?.paused) void el.current.play(); else el.current?.pause()
  }
  const toca = (a: Linha['audio']) => Boolean(a && tocando && ouvindo?.id === a.id)

  const local = (l: Linha) => fila.some(i => i.etapa === 'registrar' && (i.musica_id ?? i.id) === l.id)
  const abrir = (l: Linha) => {
    if (local(l)) return avisar('Esta gravação abre quando chegar ao Nucleus. Ela está guardada no aparelho.')
    if (!l.solta) return router.push(`/estudio/musica/${l.id}`)
    rodar(async () => { const r = await virarMusica(l.id); if (r.musica) router.push(`/estudio/musica/${r.musica}`); return r })
  }
  const escrever = () => rodar(async () => { const r = await novaMusica({ projeto_id: proj }); if (r.id) router.push(`/estudio/musica/${r.id}?parte=1`); return r })
  // endereços de fora: "+" e atalhos (nova, escrever) e uma gravação solta achada na busca
  const feito = useRef(false)
  useEffect(() => {
    if (feito.current || !(p.escrever || p.fita)) return
    feito.current = true
    window.history.replaceState(null, '', '/estudio')
    if (p.escrever) return escrever()
    const l = p.linhas.find(x => x.solta && x.id === p.fita)
    if (l) abrir(l)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!p.pronto) return <main className="nm" data-faixa="estudio"><div className="nm-pg"><div className="nm-vazio"><h1 className="titulo">Estúdio</h1><p>Falta rodar as migrações do Estúdio (0038 em diante) no Supabase.</p></div></div></main>
  const u = linhas[0]
  const grava = gravando && <Gravar auto={gravando === 'toque'} outras={p.linhas.filter(l => !l.solta).map(l => ({ id: l.id, titulo: l.titulo }))} fechar={() => { setGravando(null); if (p.gravar) window.history.replaceState(null, '', '/estudio') }} />
  const botao = <button className="nm-flu" onClick={() => { el.current?.pause(); setGravando('toque') }}><Mic size={24} />Gravar</button>
  if (!u) return (
    <main className="nm" data-faixa="estudio"><div className="nm-pg gravavel"><div className="nm-vazio"><h1 className="titulo">Estúdio</h1>
      <p>Cante, assobie ou bata na mesa. Cada gravação já vira uma música, e a letra você escreve depois.</p>
      <div className="nm-acts">{botao}<button className="nm-bt" onClick={escrever} disabled={ocupado}>Começar pela letra</button></div></div></div>{grava}</main>
  )
  const projeto = p.projetos.find(x => x.id === proj)
  return (
    <main className="nm" data-faixa="estudio">
      {src && <audio ref={el} src={src} onPlay={() => setTocando(true)} onPause={() => setTocando(false)} onEnded={() => setTocando(false)} onError={() => { setTocando(false); avisar('Não deu para tocar este áudio aqui.') }} />}
      <div className="nm-pg gravavel">
        <div className="nm-ini">
          <section className="nm-hero"><div className="nm-agora nm-cor" style={cor(u.cor)}>
            <div><p className="nm-sv" style={{ fontWeight: 650 }}>Você parou aqui, {quando(u.em, p.hoje)}</p><h2 className="titulo">{u.titulo}</h2></div>
            <div className="vs">{u.versos.length ? u.versos.map((v, i) => <p key={i}>{v}</p>) : <p>Ainda sem letra</p>}</div>
            <div className="nm-acts">
              <button className="nm-bt cheio" onClick={() => abrir(u)} disabled={ocupado}>Continuar</button>
              {u.audio && <><button className="nm-play" onClick={() => ouvir(u.audio)} aria-label={toca(u.audio) ? 'Pausar' : 'Ouvir'}>{toca(u.audio) ? <Pause size={22} /> : <Play size={22} />}</button>
                <span className="nm-pq nm-num">{u.audio.titulo}<br />{tempo(u.audio.duracao)}</span></>}
            </div>
          </div></section>
          <section className="nm-todas">
            <div className="top"><h1 className="titulo">Músicas</h1><button className="nm-bt" onClick={escrever} disabled={ocupado}><PenLine size={18} />Escrever</button></div>
            {linhas.length > 5 && <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Título ou um pedaço da letra" aria-label="Buscar música" />}
            <div className="nm-chs">
              {p.projetos.length > 0 && <button className="nm-bt" aria-pressed={!proj} onClick={() => setProj(null)}>Todas</button>}
              {p.projetos.map(x => <button key={x.id} className="nm-bt" aria-pressed={proj === x.id} onClick={() => setProj(x.id)}>{x.nome}</button>)}
              {projeto && <button className="nm-ic" aria-label={`Editar ${projeto.nome}`} onClick={() => setPainel('projeto')}><Ellipsis size={20} /></button>}
              {p.projetos.length ? <button className="nm-ic" aria-label="Novo projeto" onClick={() => setPainel('novo')}><Plus size={20} /></button> : <button className="nm-bt" onClick={() => setPainel('novo')}><Plus size={17} />Projeto</button>}
            </div>
            <ul className="nm-lista nm-rola">{vistas.map(l => (
              <li key={l.id} className="nm-lin" style={cor(l.cor)}>
                {l.audio ? <button className="nm-bola p" onClick={() => ouvir(l.audio)} aria-label={`${toca(l.audio) ? 'Pausar' : 'Ouvir'} ${l.titulo}`}>{toca(l.audio) ? <Pause size={18} /> : <Play size={18} />}</button>
                  : <button className="nm-bola" onClick={() => abrir(l)} aria-label={`Escrever ${l.titulo}`}><PenLine size={18} /></button>}
                <button className="x" onClick={() => abrir(l)} disabled={ocupado}><b>{l.titulo}</b><span>{l.versos[0] ?? (l.audio ? `Áudio de ${tempo(l.audio.duracao)}` : 'Vazia')}</span></button>
                <time dateTime={l.em}>{local(l) ? 'no aparelho' : quando(l.em, p.hoje)}</time>
              </li>))}
              {!vistas.length && <li className="nm-sv" style={{ padding: '20px 0' }}>{b ? 'Nenhuma música com isso.' : 'Nenhuma música neste projeto ainda.'}</li>}
            </ul>
          </section>
        </div>
        {botao}
      </div>
      {painel && <PainelProjeto projeto={painel === 'projeto' ? projeto : undefined} fechar={() => setPainel(null)} aoCriar={setProj} />}
      {grava}
    </main>
  )
}

function PainelProjeto({ projeto, fechar, aoCriar }: { projeto?: { id: string; nome: string }; fechar: () => void; aoCriar: (id: string | null) => void }) {
  const { rodar, ocupado } = useRodar()
  const [nome, setNome] = useState(projeto?.nome ?? '')
  return (
    <Painel titulo={projeto ? 'Projeto' : 'Novo projeto'} fechar={fechar}>
      <form style={{ display: 'grid', gap: 12 }} onSubmit={e => { e.preventDefault(); rodar(async () => { const r = await salvarProjeto({ id: projeto?.id, nome }); if (r.id) aoCriar(r.id); return r }, undefined, fechar) }}>
        <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome do EP, álbum ou pasta" aria-label="Nome do projeto" maxLength={80} autoFocus required />
        <button className="nm-bt cheio" disabled={ocupado || !nome.trim()}>{projeto ? 'Salvar' : 'Criar'}</button>
      </form>
      {projeto && <button className="nm-op nm-perigo" disabled={ocupado} onClick={() => confirm(`Apagar o projeto “${projeto.nome}”? As músicas continuam, só ficam sem projeto.`) && rodar(() => apagarProjeto(projeto.id), 'Projeto apagado.', () => { aoCriar(null); fechar() })}>Apagar projeto</button>}
    </Painel>
  )
}
