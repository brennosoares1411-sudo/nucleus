'use client'
// Estúdio: peças comuns (diálogos de música e de projeto).
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react'
import { Campo, Dialogo, useRodar } from '../mundo-comum'
import { CORES_PROJETO, ETAPAS, nomeTom, TONS, type ProjetoMesa } from '@/lib/estudio'
import { apagarMusica, apagarProjeto, salvarMusica, salvarProjeto } from './acoes'
import './estudio.css'

type MusicaEd = { id: string; titulo: string; projeto_id: string | null; tom: string | null; bpm: number | null; sem_tempo: boolean }

export function DialogoMusica({ musica, projetos, fechar, abrirAoCriar = true }: { musica?: MusicaEd; projetos: ProjetoMesa[]; fechar: () => void; abrirAoCriar?: boolean }) {
  const { rodar, ocupado } = useRodar()
  const router = useRouter()
  const [d, setD] = useState({ titulo: musica?.titulo ?? '', projeto_id: musica?.projeto_id ?? '', tom: musica?.tom ?? '', bpm: musica?.bpm != null ? String(musica.bpm).replace('.', ',') : '', sem_tempo: musica?.sem_tempo ?? false })
  const salvar = () => rodar(async () => {
    const r = await salvarMusica({ ...d, id: musica?.id, projeto_id: d.projeto_id || null })
    if (r.id) { if (!musica && abrirAoCriar) router.push(`/estudio/musica/${r.id}`); fechar() }
    return r
  }, musica ? 'Música salva.' : 'Música criada.')
  const excluir = () => musica && confirm(`Excluir "${musica.titulo}" com o checklist e os anexos? Não dá para desfazer.`) &&
    rodar(async () => { const r = await apagarMusica(musica.id); if (!r.erro) router.push('/estudio'); return r }, 'Música excluída.')
  return (
    <Dialogo titulo={musica ? 'Editar música' : 'Nova música'} fechar={fechar}>
      <form className="est-form" onSubmit={e => { e.preventDefault(); salvar() }}>
        <Campo nome="Título"><input value={d.titulo} onChange={e => setD({ ...d, titulo: e.target.value })} maxLength={120} autoFocus required /></Campo>
        <Campo nome="Projeto">
          <select value={d.projeto_id} onChange={e => setD({ ...d, projeto_id: e.target.value })}>
            <option value="">Sem projeto</option>
            {projetos.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </Campo>
        <div className="mu-grade2">
          <Campo nome="Tom">
            <select value={d.tom} onChange={e => setD({ ...d, tom: e.target.value })}>
              <option value="">Ainda não sei</option>
              {TONS.map(t => <option key={t} value={t}>{t} · {nomeTom(t)}</option>)}
            </select>
          </Campo>
          <Campo nome="BPM"><input value={d.sem_tempo ? '' : d.bpm} onChange={e => setD({ ...d, bpm: e.target.value })} inputMode="decimal" placeholder={d.sem_tempo ? 'sem tempo fixo' : '92'} disabled={d.sem_tempo} /></Campo>
        </div>
        <label className="est-chk"><input type="checkbox" checked={d.sem_tempo} onChange={e => setD({ ...d, sem_tempo: e.target.checked })} /> Sem tempo fixo (rubato, livre)</label>
        <div className="est-bts">
          <button className="botao" disabled={ocupado}>{musica ? 'Salvar' : 'Criar música'}</button>
          {musica && <button type="button" className="botao secundario est-perigo" onClick={excluir} disabled={ocupado}><Trash2 size={16} /> Excluir</button>}
        </div>
      </form>
    </Dialogo>
  )
}

export function DialogoProjeto({ projeto, musicas, fechar }: { projeto?: ProjetoMesa; musicas: { id: string; titulo: string; projeto_id: string | null; ordem: number; etapa: number }[]; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [nome, setNome] = useState(projeto?.nome ?? '')
  const [cor, setCor] = useState(projeto?.cor ?? CORES_PROJETO[0])
  const [escolhidas, setEscolhidas] = useState(() => projeto ? musicas.filter(m => m.projeto_id === projeto.id).sort((a, b) => a.ordem - b.ordem).map(m => m.id) : [])
  const nomeDe = (id: string) => musicas.find(m => m.id === id)?.titulo ?? ''
  const mover = (i: number, d: number) => setEscolhidas(l => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n })
  const fora = musicas.filter(m => !escolhidas.includes(m.id)).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'))
  const excluir = () => projeto && confirm(`Excluir o projeto "${projeto.nome}"? As músicas continuam, só ficam sem projeto.`) && rodar(() => apagarProjeto(projeto.id), 'Projeto excluído.', fechar)
  return (
    <Dialogo titulo={projeto ? 'Editar projeto' : 'Novo projeto'} fechar={fechar}>
      <form className="est-form" onSubmit={e => { e.preventDefault(); rodar(() => salvarProjeto({ id: projeto?.id, nome, cor, musicas: escolhidas }), projeto ? 'Projeto salvo.' : 'Projeto criado.', fechar) }}>
        <Campo nome="Nome (EP, álbum, single…)"><input value={nome} onChange={e => setNome(e.target.value)} maxLength={80} autoFocus required /></Campo>
        <div className="mu-campo"><span>Cor</span>
          <div className="est-cores" role="radiogroup" aria-label="Cor do projeto">
            {CORES_PROJETO.map(c => <button key={c} type="button" role="radio" aria-checked={cor === c} aria-label={c} style={{ background: c }} onClick={() => setCor(c)} />)}
          </div>
        </div>
        <div className="mu-campo"><span>Faixas, na ordem</span>
          {escolhidas.length ? <ol className="est-faixas">{escolhidas.map((id, i) => (
            <li key={id}><span>{nomeDe(id)}</span>
              <button type="button" className="btn-mes" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir"><ArrowUp size={15} /></button>
              <button type="button" className="btn-mes" onClick={() => mover(i, 1)} disabled={i === escolhidas.length - 1} aria-label="Descer"><ArrowDown size={15} /></button>
              <button type="button" className="btn-mes" onClick={() => setEscolhidas(l => l.filter(x => x !== id))} aria-label="Tirar do projeto"><X size={15} /></button></li>
          ))}</ol> : <p className="est-dica">Nenhuma ainda. Escolha abaixo.</p>}
        </div>
        {fora.length > 0 && <div className="mu-campo"><span>Adicionar</span>
          <div className="est-outras">{fora.map(m => (
            <button key={m.id} type="button" className="mu-chip" onClick={() => setEscolhidas(l => [...l, m.id])}><Plus size={14} />{m.titulo}
              <small>{m.projeto_id ? 'em outro projeto' : ETAPAS[m.etapa]}</small></button>
          ))}</div>
        </div>}
        <div className="est-bts">
          <button className="botao" disabled={ocupado}>{projeto ? 'Salvar' : 'Criar projeto'}</button>
          {projeto && <button type="button" className="botao secundario est-perigo" onClick={excluir} disabled={ocupado}><Trash2 size={16} /> Excluir</button>}
        </div>
      </form>
    </Dialogo>
  )
}
