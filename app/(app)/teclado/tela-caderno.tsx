'use client'
// Sala de teclado · o caderno: página "Hoje" (o que tocar agora) e o índice das músicas. Sem sala 3D (decisão de 18/12).
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Play, Plus, Sparkles } from 'lucide-react'
import { PedirIA } from './pedir-ia'
import { ItemDeslizar, useApagarComDesfazer } from './deslizar'
import { COR_ESTADO, ESTADOS } from '@/lib/teclado'
import { BOM, META, classeDia, sequencia, sugestaoDoDia, ultimosDias, type Dia } from '@/lib/teclado-pratica'
import { mesDe, nomeMesLongo } from '@/lib/teclado-gravacao'
import { corrigirHoje, criarExemplo, criarMusica } from './acoes'
import type { ItemLista } from './dados'
import './teclado.css'

const diaLongo = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

export function TelaCaderno({ pronto, erro, musicas, hoje, nova, dias, gravadas }: { pronto: boolean; erro: string | null; musicas: ItemLista[]; hoje: string; nova: boolean; dias: Dia[] | null; gravadas: string[] | null }) {
  const router = useRouter()
  const [criando, setCriando] = useState(nova)
  const [pedindo, setPedindo] = useState(false)
  const apaga = useApagarComDesfazer()
  const [falha, setFalha] = useState('')
  const [ocupado, iniciar] = useTransition()

  if (!pronto) return <div className="tk"><div className="tk-folha"><h1 className="titulo">Teclado</h1><p>Falta rodar a migração <code>0047_teclado.sql</code> no Supabase.</p><p className="tk-dica">{erro}</p></div></div>

  const licao = sugestaoDoDia(musicas, hoje)
  const paraGravar = gravadas && licao[0] && !gravadas.includes(licao[0].id) ? licao[0] : null
  const link = (id: string, trecho?: string) => '/teclado/' + id + (trecho && trecho !== 'Inteira' ? '?trecho=' + encodeURIComponent(trecho) : '')
  const exemplo = () => iniciar(async () => { const r = await criarExemplo(); if (r.erro) setFalha(r.erro); else if (r.id) router.push('/teclado/' + r.id) })

  return (
    <div className="tk">
      <div className="tk-caderno">
        <section className="tk-pag">
          <span className="tk-data">{diaLongo(hoje)}</span>
          <h1 className="titulo">Hoje</h1>
          {licao.length ? <ol className="tk-licao">
            {licao.map((l, i) => <li key={l.id}>{i > 0 && <span className="tk-cx" />}<Link href={link(l.id, l.trecho)}><b>{l.titulo}{l.trecho && l.trecho !== 'Inteira' ? ` · ${l.trecho}` : ''}</b><small>{l.detalhe}</small></Link>
              {i === 0 && <Link className="tk-play" href={link(l.id, l.trecho)} aria-label={'Tocar ' + l.titulo}><Play size={18} fill="currentColor" /></Link>}</li>)}
            {paraGravar && <li><span className="tk-cx" /><Link href={`/teclado/${paraGravar.id}?gravar=1`}><b>Gravar {nomeMesLongo(mesDe(hoje))}</b><small>{paraGravar.titulo} · uma gravação por mês, para comparar</small></Link></li>}
          </ol> : <div className="tk-licao-vazia">
            <p>Nenhuma música ainda. Comece pelo exemplo (tem acordes e melodia) ou cole a cifra de uma música sua.</p>
            <button className="botao" onClick={exemplo} disabled={ocupado}><Play size={16} />Brilha, brilha, estrelinha</button>
          </div>}
          {falha && <p className="tk-erro">{falha}</p>}
          {dias ? <Pratica dias={dias} hoje={hoje} /> : <p className="tk-dica">Para contar os minutos de prática, rode a migração <code>0049_teclado_pratica.sql</code> no Supabase.</p>}
          <Link className="tk-link tk-ex-link" href="/teclado/exercicios">Exercícios: notas, campo, inversões, escalas, afinador e voz →</Link>
        </section>
        <section className="tk-pag">
          {criando ? <NovaMusica fechar={() => setCriando(false)} /> : pedindo ? <PedirIA fechar={() => setPedindo(false)} /> : <>
            <h2 className="titulo">Músicas</h2>
            <div className="tk-indice">
              {musicas.filter(m => m.id !== apaga.pendente?.id).map(m => (
                <ItemDeslizar key={m.id} href={'/teclado/' + m.id} aoApagar={() => apaga.apagar(m.id, m.titulo)}>
                  <b>{m.titulo}{m.artista && <small> · {m.artista}</small>}</b><span className="tk-pontos" />
                  {m.acordes ? <span className="tk-carimbo" style={{ '--ec': COR_ESTADO[m.estado] } as React.CSSProperties}>{ESTADOS[m.estado]}</span> : <span className="tk-falta">falta a cifra</span>}
                </ItemDeslizar>
              ))}
              <button className="tk-item tk-mais" onClick={() => setCriando(true)}><b><Plus size={16} /> música para aprender</b><span className="tk-pontos" /></button>
              <button className="tk-item tk-mais" onClick={() => setPedindo(true)}><b><Sparkles size={16} /> buscar uma música</b><span className="tk-pontos" /></button>
            </div>
          </>}
        </section>
      </div>
      {apaga.pendente && <div className="tk-desfazer" role="status"><span>“{apaga.pendente.titulo}” apagada.</span><button className="botao" onClick={apaga.desfazer}>Desfazer</button></div>}
    </div>
  )
}

function NovaMusica({ fechar }: { fechar: () => void }) {
  const router = useRouter()
  const [d, setD] = useState({ titulo: '', artista: '', tom: '', bpm: '90', compasso: '4', cifra: '' })
  const [falha, setFalha] = useState('')
  const [ocupado, iniciar] = useTransition()
  const mudar = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value })
  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    iniciar(async () => { const r = await criarMusica(d); if (r.erro) setFalha(r.erro); else if (r.id) router.push('/teclado/' + r.id) })
  }
  return (
    <form className="tk-form" onSubmit={enviar}>
      <h2 className="titulo">Nova música</h2>
      <label>Título<input value={d.titulo} onChange={mudar('titulo')} maxLength={120} required autoFocus /></label>
      <label>Artista<input value={d.artista} onChange={mudar('artista')} maxLength={120} /></label>
      <div className="tk-form-lin">
        <label>Tom<input value={d.tom} onChange={mudar('tom')} placeholder="C, Am…" maxLength={4} /></label>
        <label>BPM<input value={d.bpm} onChange={mudar('bpm')} inputMode="decimal" /></label>
        <label>Compasso<select value={d.compasso} onChange={mudar('compasso')}>{[2, 3, 4, 6].map(c => <option key={c} value={c}>{c} tempos</option>)}</select></label>
      </div>
      <label>Cifra<textarea value={d.cifra} onChange={mudar('cifra')} rows={10} placeholder={'Cole do site (acordes na linha de cima da letra) ou em ChordPro:\n[Refrão]\nC          G\nBrilha, brilha…'} /></label>
      <p className="tk-dica">Cada acorde começa durando um compasso. Você acerta o tempo depois, em “Ajustes”.</p>
      {falha && <p className="tk-erro">{falha}</p>}
      <div className="tk-form-lin"><button className="botao" disabled={ocupado}>Criar</button><button type="button" className="botao secundario" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}

const NOME_DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
function Pratica({ dias, hoje }: { dias: Dia[]; hoje: string }) {
  const router = useRouter()
  const semana = ultimosDias(dias, hoje, 7)
  const seg = semana[6].segundos, seq = sequencia(dias, hoje)
  const [corrigindo, setCorrigindo] = useState(false)
  const [min, setMin] = useState(String(Math.round(seg / 60)))
  const [msg, setMsg] = useState('')
  const [ocupado, iniciar] = useTransition()
  const mx = Math.max(BOM * 60 + 300, ...semana.map(d => d.segundos))
  const salvar = (e: React.FormEvent) => { e.preventDefault(); iniciar(async () => { const r = await corrigirHoje(Number(min.replace(',', '.'))); if (r.erro) setMsg(r.erro); else { setCorrigindo(false); setMsg(''); router.refresh() } }) }
  return (
    <div className="tk-pratica">
      <p className="tk-manuscrito">{Math.floor(seg / 60)} de {META} min{seg >= BOM * 60 ? ' · dia bom!' : seg >= META * 60 ? ' · meta feita' : ''} · {seq} {seq === 1 ? 'dia seguido' : 'dias seguidos'}</p>
      <div className="tk-semana" aria-label="Minutos nos últimos 7 dias">{semana.map((d, i) => (
        <div key={d.dia} title={`${Math.round(d.segundos / 60)} min`}><i className={classeDia(d.segundos) + (i === 6 ? ' hoje' : '')} style={{ height: `${Math.max(3, d.segundos / mx * 100)}%` }} />
          <span>{i === 6 ? 'hoje' : NOME_DIA[new Date(d.dia + 'T12:00:00').getDay()]}</span></div>))}
        <b className="tk-linha-meta" style={{ bottom: `calc(${META * 60 / mx * 100}% * .82 + 18px)` }} />
      </div>
      {corrigindo ? <form className="tk-form-lin" onSubmit={salvar}><label>Minutos hoje<input value={min} onChange={e => setMin(e.target.value)} inputMode="numeric" autoFocus /></label><button className="botao" disabled={ocupado}>Salvar</button><button type="button" className="botao secundario" onClick={() => setCorrigindo(false)}>Cancelar</button></form>
        : <p className="tk-dica">O cronômetro conta sozinho enquanto a música toca ou a aula anda, e pausa 2 min depois. Errou? <button className="tk-link" onClick={() => setCorrigindo(true)}>corrigir os minutos</button></p>}
      {msg && <p className="tk-erro">{msg}</p>}
    </div>
  )
}
