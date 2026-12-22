'use client'
// Estúdio · Projetos: um cartão para cada EP, álbum ou pasta.
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { cor, Escolha, Painel, tempo } from '../base-musica'
import { CORES_PROJETO, TIPOS_PROJETO } from '@/lib/estudio'
import { apagarProjeto, salvarProjeto } from './acoes'
import type { Linha, Projeto } from './dados'

export const faixasDe = (linhas: Linha[], id: string) => linhas.filter(l => l.projeto_id === id).sort((a, b) => a.ordem - b.ordem)
export const resumo = (p: Projeto, fs: Linha[]) => { const s = fs.reduce((n, f) => n + (f.audio?.duracao ?? 0), 0); return [p.tipo, `${fs.length} ${fs.length === 1 ? 'faixa' : 'faixas'}`, s > 0 && tempo(s)].filter(Boolean).join(', ') }

export function Projetos({ projetos, linhas }: { projetos: Projeto[]; linhas: Linha[] }) {
  const [novo, setNovo] = useState(false)
  const painel = novo && <PainelProjeto fechar={() => setNovo(false)} />
  if (!projetos.length) return <div className="nm-vazio"><h2 className="titulo">Junte suas músicas</h2><p>Um projeto é um EP, um álbum ou só uma pasta. Tem a ordem das faixas, um mural e o conceito.</p><button className="nm-bt cheio" onClick={() => setNovo(true)}><Plus size={18} />Criar projeto</button>{painel}</div>
  return <div className="nm-rola el-cresce"><div className="el-projs">
    {projetos.map(p => { const fs = faixasDe(linhas, p.id); return <Link key={p.id} href={`/estudio/projeto/${p.id}`} className="el-pj nm-cor" style={cor(p.cor)}><span><span className="titulo">{p.nome}</span><p>{resumo(p, fs)}</p></span><span className="fx">{fs.length ? fs.map(f => <i key={f.id} style={{ background: f.cor }} />) : <span className="nm-pq">Sem faixas ainda</span>}</span></Link> })}
    <button className="el-pj novo" onClick={() => setNovo(true)}><span className="titulo">Novo projeto</span><Plus size={28} /></button>
  </div>{painel}</div>
}

export function PainelProjeto({ projeto, fechar }: { projeto?: Projeto; fechar: () => void }) {
  const { rodar, ocupado } = useRodar(), router = useRouter()
  const [nome, setNome] = useState(projeto?.nome ?? ''), [c, setC] = useState(projeto?.cor ?? CORES_PROJETO[0]), [tipo, setTipo] = useState<string | null>(projeto?.tipo ?? null)
  return (
    <Painel titulo={projeto ? 'Projeto' : 'Novo projeto'} fechar={fechar}>
      <form className="el-form" onSubmit={e => { e.preventDefault(); rodar(async () => { const r = await salvarProjeto({ id: projeto?.id, nome, cor: c, ...(tipo && { tipo }) }); if (r.id && !projeto) router.push(`/estudio/projeto/${r.id}`); return r }, undefined, fechar) }}>
        <label>Nome<input value={nome} onChange={e => setNome(e.target.value)} maxLength={80} autoFocus={!projeto} required /></label>
        <Escolha rotulo="Tipo" valor={tipo} mudar={setTipo} opcoes={TIPOS_PROJETO.map(t => [t as string | null, t] as const)} />
        <div className="nm-pal" role="group" aria-label="Cor do projeto">{CORES_PROJETO.map((x, i) => <button key={x} type="button" aria-pressed={c === x} aria-label={`Cor ${i + 1}`} style={{ background: x }} onClick={() => setC(x)} />)}</div>
        <button className="nm-bt cheio" disabled={ocupado || !nome.trim()}>{projeto ? 'Salvar' : 'Criar'}</button>
      </form>
      {projeto && <button className="nm-op nm-perigo" disabled={ocupado} onClick={() => confirm(`Apagar o projeto “${projeto.nome}”? As músicas continuam na Biblioteca. O mural dele vira um grupo no Mural.`) && rodar(() => apagarProjeto(projeto.id), 'Projeto apagado.', () => router.push('/estudio?aba=projetos'))}>Apagar projeto</button>}
    </Painel>
  )
}
