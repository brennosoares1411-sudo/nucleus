'use client'
// Estúdio · uma música: cabeçalho, estrutura e as partes (Letra, Etapas), uma de cada vez.
import { useOptimistic, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronLeft, ExternalLink, ListChecks, Pencil, Plus, Trash2 } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../../../mundo-comum'
import { checklistDaEtapa, ETAPAS, nomeTom, progresso, puladasValidas, type LinhaChecklist, type ProjetoMesa } from '@/lib/estudio'
import type { Anexo, Bloco, Musica, Versao } from '../../dados'
import { apagarAnexo, apagarItem, marcarItem, mudarEtapa, novoAnexo, novoItem, pularEtapa, salvarModelo } from '../../acoes'
import { DialogoMusica } from '../../comum'
import { Estrutura } from './estrutura'
import { Folha } from './folha'

type Props = { musica: Musica; linhas: LinhaChecklist[]; anexos: Anexo[]; projetos: ProjetoMesa[]; projeto: ProjetoMesa | null; faixa: number; modelo: string[][]
  letraPronta: boolean; blocos: Bloco[]; versoes: Versao[]; rascunho: string }
type Parte = 'letra' | 'etapas'

export function TelaMusica(p: Props) {
  const m = p.musica
  const [dlg, setDlg] = useState<null | 'editar' | 'modelo'>(null)
  const [parte, setParte] = useState<Parte>('letra')
  const [bloco, setBloco] = useState<string | null>(null)
  return (
    <main className="est" data-faixa="estudio">
      <Link href="/estudio" className="est-volta"><ChevronLeft size={16} /> Mesa</Link>
      <div className="daw-topo">
        <div>
          <span className="est-rot" style={p.projeto ? { color: 'var(--tinta)' } : undefined}>{p.projeto ? `${p.projeto.nome} · faixa ${p.faixa}` : 'Sem projeto'}</span>
          <h1 className="titulo">{m.titulo}</h1>
        </div>
        <div className="est-bts">
          <div className="lcd-grande" title={m.tom ? nomeTom(m.tom) : undefined}>
            <div>tom<b>{m.tom ?? '—'}</b></div>
            <div>bpm<b>{m.sem_tempo ? 'livre' : m.bpm ?? '—'}</b></div>
            <div>etapa<b>{ETAPAS[m.etapa]}</b></div>
          </div>
          <button className="botao secundario" onClick={() => setDlg('editar')}><Pencil size={16} /> Editar</button>
        </div>
      </div>

      {p.letraPronta
        ? <section className="painel estr-p"><Estrutura musicaId={m.id} bpm={m.sem_tempo ? null : m.bpm} blocos={p.blocos} sel={bloco} escolher={setBloco} /></section>
        : <div className="est-vazio"><b>Falta um passo</b>Rode a migração <code>0039_estudio_letra.sql</code> no Supabase para a estrutura e a letra funcionarem.</div>}

      <nav className="modulos" aria-label="Partes da música">
        {([['letra', 'Letra'], ['etapas', 'Etapas']] as const).map(([id, nome]) => (
          <button key={id} className={parte === id ? 'on' : ''} aria-pressed={parte === id} onClick={() => setParte(id)}><i />{nome}</button>
        ))}
      </nav>

      {parte === 'letra' && (p.letraPronta
        ? (p.blocos.length ? <Folha musicaId={m.id} blocos={p.blocos} versoes={p.versoes} rascunho={p.rascunho} sel={bloco} escolher={setBloco} />
          : <p className="est-dica">A letra fica dividida nos blocos da estrutura. Comece a estrutura acima.</p>)
        : <p className="est-dica">A letra precisa da migração 0039.</p>)}

      {parte === 'etapas' && <section className="painel">
        <h2 className="painel-tit">Etapas <button className="btn-mes texto" onClick={() => setDlg('modelo')}><ListChecks size={15} /> Lista-modelo</button></h2>
        <Etapas {...p} />
        <p className="est-dica">A lista-modelo de cada etapa vale para todas as músicas. Fechar tudo da etapa atual sobe o fader.</p>
      </section>}

      {dlg === 'editar' && <DialogoMusica musica={m} projetos={p.projetos} fechar={() => setDlg(null)} />}
      {dlg === 'modelo' && <DialogoModelo modelo={p.modelo} fechar={() => setDlg(null)} />}
    </main>
  )
}

function Etapas({ musica: m, linhas, anexos, modelo }: Props) {
  const { rodar, ocupado } = useRodar()
  const [aberta, setAberta] = useState(m.etapa)
  const [marcadas, marcar] = useOptimistic(linhas, (atual, l: LinhaChecklist) => [...atual.filter(x => !(x.etapa === l.etapa && x.texto === l.texto)), l])
  const [novo, setNovo] = useState('')
  const [anexo, setAnexo] = useState({ nome: '', url: '' })
  const puladas = puladasValidas(m.puladas)

  const alternar = (k: number, texto: string, feito: boolean, doModelo: boolean, id: string | null) => rodar(async () => {
    marcar({ id: id ?? texto, etapa: k, texto, feito, do_modelo: doModelo })
    const r = await marcarItem(m.id, k, texto, feito, doModelo)
    if (r.subiu != null) setAberta(r.subiu)
    return r
  })

  return (
    <div className="etapas">
      {ETAPAS.map((nome, k) => {
        const itens = checklistDaEtapa(modelo[k], marcadas, k), pr = progresso(itens)
        const pulada = puladas.includes(k)
        const estado = pulada ? 'pulada' : k < m.etapa ? 'feita' : k === m.etapa ? 'atual' : ''
        const dela = anexos.filter(a => a.etapa === k)
        return (
          <div key={nome} className={`etapa ${estado}${aberta === k ? ' aberta' : ''}`}>
            <button className="etapa-cab" onClick={() => { setAberta(aberta === k ? -1 : k); setNovo(''); setAnexo({ nome: '', url: '' }) }} aria-expanded={aberta === k}>
              <span className="bola">{estado === 'feita' && <Check size={13} strokeWidth={3} />}</span>
              <b>{nome}</b>
              <span className="est-cont">{pulada ? 'pulada' : `${estado === 'atual' ? 'agora · ' : ''}${pr.total ? `${pr.feitos}/${pr.total}` : ''}${dela.length ? ` · ${dela.length} ${dela.length === 1 ? 'anexo' : 'anexos'}` : ''}`}</span>
            </button>
            {aberta === k && <div className="corpo">
              {itens.length > 0 && <ul className="est-lista">{itens.map(i => (
                <li key={`${i.doModelo}-${i.texto}`} className={i.doModelo ? '' : 'extra'}>
                  <label className="est-chk"><input type="checkbox" checked={i.feito} onChange={e => alternar(k, i.texto, e.target.checked, i.doModelo, i.id)} /><span>{i.texto}</span></label>
                  {!i.doModelo && i.id && <button className="btn-mes" aria-label={`Apagar "${i.texto}"`} onClick={() => rodar(() => apagarItem(i.id!))}><Trash2 size={14} /></button>}
                </li>
              ))}</ul>}
              {dela.length > 0 && <ul className="est-anexos">{dela.map(a => (
                <li key={a.id}><a href={a.url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> {a.nome}</a>
                  <button className="btn-mes" aria-label={`Apagar o anexo ${a.nome}`} onClick={() => confirm(`Apagar o anexo "${a.nome}"?`) && rodar(() => apagarAnexo(a.id), 'Anexo apagado.')}><Trash2 size={14} /></button></li>
              ))}</ul>}
              <form className="est-linha" onSubmit={e => { e.preventDefault(); rodar(() => novoItem(m.id, k, novo), undefined, () => setNovo('')) }}>
                <input className="mu-in" value={novo} onChange={e => setNovo(e.target.value)} placeholder="Item só nesta música" maxLength={200} />
                <button className="botao secundario" disabled={ocupado || !novo.trim()}><Plus size={15} /> Item</button>
              </form>
              <form className="est-linha" onSubmit={e => { e.preventDefault(); rodar(() => novoAnexo(m.id, k, anexo.nome, anexo.url), 'Anexo guardado.', () => setAnexo({ nome: '', url: '' })) }}>
                <input className="mu-in" value={anexo.url} onChange={e => setAnexo({ ...anexo, url: e.target.value })} placeholder="Link (projeto .flp no Drive, stems, pasta…)" inputMode="url" />
                <input className="mu-in est-curto" value={anexo.nome} onChange={e => setAnexo({ ...anexo, nome: e.target.value })} placeholder="Nome (opcional)" maxLength={120} />
                <button className="botao secundario" disabled={ocupado || !anexo.url.trim()}><Plus size={15} /> Anexo</button>
              </form>
              <div className="est-bts">
                {!pulada && k !== m.etapa && <button className="btn-mes texto" disabled={ocupado} onClick={() => rodar(() => mudarEtapa(m.id, k), `Foi para ${nome}.`)}>Levar a música para cá</button>}
                {k < ETAPAS.length - 1 && <button className="btn-mes texto" disabled={ocupado} onClick={() => rodar(() => pularEtapa(m.id, k), pulada ? `${nome} voltou.` : `${nome} pulada.`)}>{pulada ? 'Voltar a etapa' : 'Pular etapa'}</button>}
              </div>
            </div>}
          </div>
        )
      })}
    </div>
  )
}

function DialogoModelo({ modelo, fechar }: { modelo: string[][]; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [listas, setListas] = useState(modelo.map(l => l.join('\n')))
  return (
    <Dialogo titulo="Lista-modelo" fechar={fechar}>
      <form className="est-form" onSubmit={e => { e.preventDefault(); rodar(() => salvarModelo(listas.map(t => t.split('\n'))), 'Lista-modelo salva.', fechar) }}>
        <p className="est-dica">Um item por linha. Vale para todas as músicas; o que já foi marcado continua marcado enquanto o item tiver o mesmo nome.</p>
        {ETAPAS.map((nome, k) => (
          <Campo key={nome} nome={nome}><textarea rows={Math.max(2, listas[k].split('\n').length)} value={listas[k]} onChange={e => setListas(l => l.map((x, i) => i === k ? e.target.value : x))} /></Campo>
        ))}
        <div className="est-bts"><button className="botao" disabled={ocupado}>Salvar</button></div>
      </form>
    </Dialogo>
  )
}
