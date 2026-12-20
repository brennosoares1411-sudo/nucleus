'use client'
// Estúdio · a mesa é a única tela: um canal por música, agrupado por projeto; a altura do fader é a etapa.
// Gravar é o botão redondo flutuante; as fitas soltas ficam numa gaveta na mesma tela; o nome do canal abre a música.
import { useOptimistic, useRef, useState } from 'react'
import Link from 'next/link'
import { CassetteTape, ChevronDown, Mic, Plus } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { alturaDaEtapa, ETAPAS, etapaDaAltura, etapaValida, gruposDaMesa, mexidaHoje, puladasValidas, quando, type ProjetoMesa } from '@/lib/estudio'
import type { FitaSolta, Musica } from './dados'
import { mudarEtapa } from './acoes'
import { DialogoMusica, DialogoProjeto } from './comum'

type Props = { pronto: boolean; erro: string | null; projetos: ProjetoMesa[]; musicas: Musica[]; soltas: FitaSolta[]; hoje: string; novo?: boolean }
const mmss = (s: number | null) => s == null ? '' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
const CAP = 34 // altura do botão do fader, em px

export function TelaMesa(p: Props) {
  const { rodar } = useRodar()
  const [gaveta, setGaveta] = useState(false)
  const [dlg, setDlg] = useState<null | { tipo: 'musica' } | { tipo: 'projeto'; projeto?: ProjetoMesa }>(p.novo ? { tipo: 'musica' } : null)
  const [etapas, mudarLocal] = useOptimistic(new Map(p.musicas.map(m => [m.id, m.etapa])), (atual, [id, k]: [string, number]) => new Map(atual).set(id, k))
  const grupos = gruposDaMesa(p.projetos, p.musicas)
  const prontas = p.musicas.filter(m => m.etapa === ETAPAS.length - 1).length

  const soltar = (m: Musica, k: number) => {
    if (k === m.etapa) return
    rodar(async () => { mudarLocal([m.id, k]); return mudarEtapa(m.id, k) }, `${m.titulo} foi para ${ETAPAS[k]}.`)
  }

  return (
    <main className="est" data-faixa="estudio">
      <div className="est-faixa">
        <h1 className="titulo">Estúdio</h1>
        <div className="est-nums">
          <div><b>{p.musicas.length}</b><span>{p.musicas.length === 1 ? 'música' : 'músicas'}</span></div>
          <div><b>{p.projetos.length}</b><span>{p.projetos.length === 1 ? 'projeto' : 'projetos'}</span></div>
          <div><b>{prontas}</b><span>{prontas === 1 ? 'pronta' : 'prontas'}</span></div>
        </div>
      </div>

      {!p.pronto ? <div className="est-vazio"><b>Falta um passo</b>Rode a migração <code>0038_estudio.sql</code> no Supabase para o Estúdio funcionar.</div> : <>
        <div className="est-barra">
          <button className="est-gaveta-bt" aria-expanded={gaveta} onClick={() => setGaveta(!gaveta)}><CassetteTape size={16} /> Fitas soltas <b>{p.soltas.length}</b><ChevronDown size={15} /></button>
          <div className="est-bts">
            <button className="botao secundario" onClick={() => setDlg({ tipo: 'projeto' })}><Plus size={16} /> Projeto</button>
            <button className="botao" onClick={() => setDlg({ tipo: 'musica' })}><Plus size={16} /> Música</button>
          </div>
        </div>

        {gaveta && <div className="est-gaveta">
          {!p.soltas.length ? <p className="est-dica">Nenhuma fita solta. Grave uma ideia no botão vermelho.</p>
            : p.soltas.map(f => <Link key={f.id} className="est-fita" href={`/estudio/fitas?fita=${f.id}`}><CassetteTape size={15} /><b>{f.titulo || (f.tipo === 'texto' ? 'Ideia escrita' : 'Ideia gravada')}</b><small>{[quando(f.criada_em, p.hoje), mmss(f.duracao)].filter(Boolean).join(' · ')}</small></Link>)}
          <Link className="est-fita todas" href="/estudio/fitas">Todas as fitas →</Link>
        </div>}

        <div className="console">
          <div className="grupos">
            <div className="escala" aria-hidden>{ETAPAS.map((e, k) => <span key={e} style={{ bottom: `calc(${alturaDaEtapa(k)} * (100% - ${CAP}px) + ${CAP / 2}px)` }}>{e}</span>)}</div>
            {grupos.map(g => (
              <div key={g.projeto?.id ?? 'sem'} className="grupo-c" style={{ '--bc': g.projeto?.cor ?? '#a0a0a8' } as React.CSSProperties}>
                {g.projeto
                  ? <button className="bus" onClick={() => setDlg({ tipo: 'projeto', projeto: g.projeto! })} title="Editar projeto">{g.projeto.nome}</button>
                  : <span className="bus">Sem projeto</span>}
                <div className="canais">
                  {g.musicas.map(m => <Canal key={m.id} m={m} etapa={etapas.get(m.id) ?? m.etapa} hoje={p.hoje} soltar={k => soltar(m, k)} />)}
                  {!g.musicas.length && (g.projeto
                    ? <button className="canal vazio" onClick={() => setDlg({ tipo: 'projeto', projeto: g.projeto! })}><Plus size={18} />Escolher músicas</button>
                    : <button className="canal vazio" onClick={() => setDlg({ tipo: 'musica' })}><Plus size={18} />Primeira música</button>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </>}
      {p.pronto && <Link className="est-gravar" href="/estudio/gravar" aria-label="Gravar ideia"><Mic size={30} /><span>Gravar</span></Link>}

      {dlg?.tipo === 'musica' && <DialogoMusica projetos={p.projetos} fechar={() => setDlg(null)} />}
      {dlg?.tipo === 'projeto' && <DialogoProjeto projeto={dlg.projeto} musicas={p.musicas} fechar={() => setDlg(null)} />}
    </main>
  )
}

function Canal({ m, etapa, hoje, soltar }: { m: Musica; etapa: number; hoje: string; soltar: (k: number) => void }) {
  const puladas = puladasValidas(m.puladas)
  const trilho = useRef<HTMLDivElement>(null)
  const [arrasto, setArrasto] = useState<number | null>(null) // fração 0..1 enquanto arrasta
  const vivo = mexidaHoje(m.mexida_em, hoje)

  const fracDe = (y: number) => {
    const r = trilho.current!.getBoundingClientRect()
    return Math.max(0, Math.min(1, (r.bottom - y - CAP / 2) / (r.height - CAP)))
  }
  const passo = (d: number) => {
    let k = etapa + d
    while (k > 0 && k < ETAPAS.length - 1 && puladas.includes(k)) k += d
    soltar(etapaValida(k, puladas))
  }
  const frac = arrasto ?? alturaDaEtapa(etapa)

  return (
    <div className={`canal${vivo ? ' vivo' : ''}`}>
      <div className="lcd">{m.titulo}<small>{quando(m.mexida_em, hoje)}</small></div>
      <div className="trilho-f" ref={trilho}>
        <span className="vale" />
        {ETAPAS.map((e, k) => <span key={e} className={`ent${puladas.includes(k) ? ' pulada' : ''}`} style={{ bottom: `calc(${alturaDaEtapa(k)} * (100% - ${CAP}px) + ${CAP / 2}px)` }} />)}
        <span
          className={`cap${arrasto != null ? ' arr' : ''}`}
          style={{ bottom: `calc(${frac} * (100% - ${CAP}px))` }}
          role="slider" tabIndex={0} aria-label={`Etapa de ${m.titulo}`} aria-valuemin={0} aria-valuemax={ETAPAS.length - 1} aria-valuenow={etapa} aria-valuetext={ETAPAS[etapa]}
          onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setArrasto(fracDe(e.clientY)) }}
          onPointerMove={e => { if (arrasto != null) setArrasto(fracDe(e.clientY)) }}
          onPointerUp={e => { if (arrasto == null) return; const k = etapaDaAltura(fracDe(e.clientY), puladas); setArrasto(null); soltar(k) }}
          onPointerCancel={() => setArrasto(null)}
          onKeyDown={e => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); passo(1) }
            else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); passo(-1) }
          }}
        />
        <span className={`medidor${vivo ? ' vivo' : ''}`} aria-hidden>{Array.from({ length: 14 }, (_, i) => <i key={i} className={i > 10 ? 'r' : i > 7 ? 'y' : ''} />)}</span>
      </div>
      <div className="rodape"><span>{m.tom ?? '—'}</span><span>{m.sem_tempo ? 'livre' : m.bpm ?? '—'}</span></div>
      <Link className="abrir" href={`/estudio/musica/${m.id}`}>{ETAPAS[arrasto != null ? etapaDaAltura(arrasto, puladas) : etapa]}</Link>
    </div>
  )
}
