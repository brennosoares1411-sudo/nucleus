'use client'
// Estúdio · uma música, numa tela só: cabeçalho → estrutura → a letra inteira.
// A etapa e os links ficam num toque na etapa do cabeçalho.
import { useState } from 'react'
import Link from 'next/link'
import { CassetteTape, Check, ChevronLeft, ExternalLink, MicVocal, Pencil, Plus, Trash2 } from 'lucide-react'
import { Dialogo, useRodar } from '../../../mundo-comum'
import { ETAPAS, nomeTom, puladasValidas, type ProjetoMesa } from '@/lib/estudio'
import type { Anexo, AudioMusica, Bloco, MinhaRima, Musica, Referencia, Versao } from '../../dados'
import { apagarAnexo, mudarEtapa, novoAnexo, pularEtapa } from '../../acoes'
import { DialogoMusica } from '../../comum'
import { Estrutura } from './estrutura'
import { Folha } from './folha'
import { Palco } from './palco'
import { Audios } from './audios'
import { Referencias } from './referencias'

type Props = { musica: Musica; anexos: Anexo[]; projetos: ProjetoMesa[]; projeto: ProjetoMesa | null; faixa: number
  letraPronta: boolean; blocos: Bloco[]; versoes: Versao[]; rascunho: string; minhasRimas: MinhaRima[]; rimasProntas: boolean; fitas: number | null
  audios: AudioMusica[] | null; referencias: Referencia[] | null }

export function TelaMusica(p: Props) {
  const m = p.musica
  const [dlg, setDlg] = useState<null | 'editar' | 'etapa' | 'palco'>(null)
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
            <button className="lcd-etapa" onClick={() => setDlg('etapa')} aria-label={`Etapa: ${ETAPAS[m.etapa]}. Mudar a etapa e ver os links`}>
              etapa<b>{ETAPAS[m.etapa]}{p.anexos.length > 0 && <small> · {p.anexos.length} link{p.anexos.length > 1 ? 's' : ''}</small>}</b></button>
          </div>
          {p.fitas != null && <Link className="botao secundario" href={`/estudio/fitas?musica=${m.id}`}><CassetteTape size={16} /> {p.fitas === 1 ? '1 fita' : `${p.fitas} fitas`}</Link>}
          {p.letraPronta && p.blocos.length > 0 && <button className="botao" onClick={() => setDlg('palco')}><MicVocal size={16} /> Palco</button>}
          <button className="botao secundario" onClick={() => setDlg('editar')}><Pencil size={16} /> Editar</button>
        </div>
      </div>

      {p.letraPronta
        ? <>
          <section className="painel estr-p"><Estrutura musicaId={m.id} bpm={m.sem_tempo ? null : m.bpm} blocos={p.blocos} /></section>
          <Folha musicaId={m.id} tom={m.tom} bpm={m.sem_tempo ? null : m.bpm} blocos={p.blocos} versoes={p.versoes} rascunho={p.rascunho} minhasRimas={p.minhasRimas} rimasProntas={p.rimasProntas} />
        </>
        : <div className="est-vazio"><b>Falta um passo</b>Rode a migração <code>0039_estudio_letra.sql</code> no Supabase para a estrutura e a letra funcionarem.</div>}

      {p.fitas != null && <Audios musicaId={m.id} bpm={m.sem_tempo ? null : m.bpm} blocos={p.blocos} audios={p.audios} />}
      <Referencias musicaId={m.id} blocos={p.blocos} refs={p.referencias} />

      {dlg === 'editar' && <DialogoMusica musica={m} projetos={p.projetos} fechar={() => setDlg(null)} />}
      {dlg === 'palco' && <Palco titulo={m.titulo} tom={m.tom} bpm={m.sem_tempo ? null : m.bpm} blocos={p.blocos} fechar={() => setDlg(null)} />}
      {dlg === 'etapa' && <DialogoEtapa musica={m} anexos={p.anexos} fechar={() => setDlg(null)} />}
    </main>
  )
}

/** Onde a música está, o que pular e os links (projeto do FL no Drive, stems, pasta…). */
function DialogoEtapa({ musica: m, anexos, fechar }: { musica: Musica; anexos: Anexo[]; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [link, setLink] = useState({ nome: '', url: '' })
  const puladas = puladasValidas(m.puladas)
  return (
    <Dialogo titulo="Etapa e links" fechar={fechar}>
      <ol className="et-lista">
        {ETAPAS.map((nome, k) => {
          const pulada = puladas.includes(k), atual = k === m.etapa
          return (
            <li key={nome} className={`${atual ? 'atual' : k < m.etapa && !pulada ? 'feita' : ''}${pulada ? ' pulada' : ''}`}>
              <button className="et-nome" disabled={ocupado || pulada || atual} onClick={() => rodar(() => mudarEtapa(m.id, k), `Foi para ${nome}.`)} aria-current={atual ? 'step' : undefined}>
                <span className="bola">{k < m.etapa && !pulada && <Check size={12} strokeWidth={3} />}</span>{nome}{atual && <small>agora</small>}
              </button>
              {k < ETAPAS.length - 1 && !atual && <button className="btn-mes texto" disabled={ocupado} onClick={() => rodar(() => pularEtapa(m.id, k))}>{pulada ? 'voltar' : 'pular'}</button>}
            </li>
          )
        })}
      </ol>
      <h3 className="et-sub">Links</h3>
      {anexos.length > 0 && <ul className="est-anexos">{anexos.map(a => (
        <li key={a.id}><a href={a.url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> {a.nome}</a>
          <button className="btn-mes" aria-label={`Apagar o link ${a.nome}`} onClick={() => confirm(`Apagar o link "${a.nome}"?`) && rodar(() => apagarAnexo(a.id), 'Link apagado.')}><Trash2 size={14} /></button></li>
      ))}</ul>}
      <form className="est-linha" onSubmit={e => { e.preventDefault(); rodar(() => novoAnexo(m.id, null, link.nome, link.url), 'Link guardado.', () => setLink({ nome: '', url: '' })) }}>
        <input className="mu-in" value={link.url} onChange={e => setLink({ ...link, url: e.target.value })} placeholder="Link (projeto .flp no Drive, stems, pasta…)" inputMode="url" aria-label="Endereço do link" />
        <input className="mu-in est-curto" value={link.nome} onChange={e => setLink({ ...link, nome: e.target.value })} placeholder="Nome (opcional)" maxLength={120} aria-label="Nome do link" />
        <button className="botao secundario" disabled={ocupado || !link.url.trim()}><Plus size={15} /> Link</button>
      </form>
    </Dialogo>
  )
}
