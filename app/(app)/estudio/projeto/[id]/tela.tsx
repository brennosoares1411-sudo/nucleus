'use client'
// Estúdio · um projeto: a ordem das faixas, o mural e o conceito.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, Ellipsis, Pause, Play, Plus, X } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { cor, tempo } from '../../../base-musica'
import { Lista } from '../../../mural/canvas'
import { salvarConceito, salvarProjeto } from '../../acoes'
import { Abas, Alca, Capa, ficha, moverNa, Selo, useOuvir } from '../../comuns'
import type { Linha, Projeto } from '../../dados'
import { MuralDentro } from '../../mural-dentro'
import { faixasDe, PainelProjeto, resumo } from '../../projetos'

type AbaP = 'faixas' | 'mural' | 'conceito'
export function TelaProjeto({ p, linhas, projetos, abaInicial }: { p: Projeto; linhas: Linha[]; projetos: Projeto[]; abaInicial: AbaP }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [aba, setAba] = useState<AbaP>(abaInicial), [painel, setPainel] = useState<null | 'projeto' | 'por'>(null)
  const doBanco = faixasDe(linhas, p.id), chave = doBanco.map(f => f.id).join()
  const [ids, setIds] = useState(() => doBanco.map(f => f.id)), atual = useRef(ids)
  useEffect(() => { atual.current = chave ? chave.split(',') : []; setIds(atual.current) }, [chave])
  const por = (n: string[]) => { atual.current = n; setIds(n) }
  const salvar = (ok?: string) => rodar(async () => { const r = await salvarProjeto({ id: p.id, nome: p.nome, musicas: atual.current }); if (r.erro) por(chave ? chave.split(',') : []); return r }, ok)
  const faixas = ids.map(i => linhas.find(l => l.id === i)).filter(l => l != null), som = useOuvir(avisar), comAudio = faixas.filter(f => f.audio)
  return (
    <main className="nm" data-faixa="estudio"><div className={'nm-pg' + (aba === 'mural' ? ' el-mural' : '')}>
      <div className="el-topo nm-cor" style={cor(p.cor)}>
        <div className="cab"><Link className="nm-ic" href="/estudio?aba=projetos" aria-label="Voltar aos projetos"><ChevronLeft size={26} /></Link>
          <div className="x"><h1 className="titulo">{p.nome}</h1><p className="nm-pq" style={{ fontWeight: 600 }}>{resumo(p, faixas)}</p></div>
          {comAudio.length > 0 && <button className="nm-bt cheio" onClick={() => som.ouvir(comAudio[0].audio, comAudio.slice(1).map(f => f.audio!))}><Play size={17} fill="currentColor" />Tocar tudo</button>}
          <button className="nm-ic" onClick={() => setPainel('projeto')} aria-label="Ajustar o projeto"><Ellipsis size={24} /></button></div>
        <Abas rotulo="Projeto" atual={aba} ir={setAba} abas={[['faixas', 'Faixas'], ['mural', 'Mural'], ['conceito', 'Conceito']]} />
      </div>
      {aba === 'mural' ? <MuralDentro chave={`j:${p.id}`} /> : aba === 'conceito' ? <Conceito p={p} avisar={avisar} />
        : <div className="el-cont nm-rola"><div style={{ maxWidth: 860 }}>
          {!faixas.length && <p className="nm-sv" style={{ marginBottom: 14 }}>Este projeto ainda não tem faixas.</p>}
          <div>{faixas.map((f, i) => <div key={f.id} data-ordem className="el-faixa" style={cor(f.cor)}>
            <Alca i={i} n={faixas.length} nome={f.titulo} trocar={(a, b) => por(moverNa(atual.current, a, b))} soltar={() => salvar()} />
            <span className="n nm-num">{i + 1}</span><span className="el-mini-capa"><Capa id={f.id} />{f.audio && <button className="el-ouve" onClick={() => som.ouvir(f.audio)} aria-label={`${som.tocando(f.audio) ? 'Pausar' : 'Ouvir'} ${f.titulo}`}>{som.tocando(f.audio) ? <Pause size={18} /> : <Play size={18} />}</button>}</span>
            <Link className="x" href={`/estudio/musica/${f.id}`}><b>{f.titulo}</b><span>{[ficha(f), f.audio && tempo(f.audio.duracao)].filter(Boolean).join(', ') || 'Sem áudio ainda'}</span></Link>
            <span className="el-pc"><Selo s={f.status} /></span>
            <button className="nm-ic" disabled={ocupado} aria-label={`Tirar ${f.titulo} do projeto`} onClick={() => { por(ids.filter(x => x !== f.id)); salvar('Saiu do projeto. A música continua na Biblioteca.') }}><X size={19} /></button></div>)}</div>
          <button className="nm-bt" style={{ marginTop: 12 }} onClick={() => setPainel('por')}><Plus size={17} />Adicionar música</button>
        </div></div>}
      {som.no}
    </div>
      {painel === 'projeto' && <PainelProjeto projeto={p} fechar={() => setPainel(null)} />}
      {painel === 'por' && <Lista titulo="Adicionar música" vazio="Todas as suas músicas já estão aqui." fechar={() => setPainel(null)} itens={linhas.filter(l => !ids.includes(l.id)).map(l => ({ id: l.id, nome: l.titulo, cor: l.cor, detalhe: l.projeto_id ? `sai de ${projetos.find(x => x.id === l.projeto_id)?.nome ?? 'outro projeto'}` : '' }))} escolher={id => { por([...ids, id]); salvar(); setPainel(null) }} />}
    </main>
  )
}

function Conceito({ p, avisar }: { p: Projeto; avisar: (m: string) => void }) {
  const [t, setT] = useState(p.conceito), atual = useRef(p.conceito), salvo = useRef(p.conceito), relogio = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const gravar = useRef(async () => {})
  gravar.current = async () => { clearTimeout(relogio.current); const x = atual.current; if (x === salvo.current) return; const r = await salvarConceito(p.id, x).catch(() => ({ erro: 'Sem conexão: o conceito ainda não foi salvo.' })); if (r.erro) { avisar(r.erro); relogio.current = setTimeout(() => void gravar.current(), 8000) } else salvo.current = x }
  useEffect(() => { const some = () => { if (document.visibilityState === 'hidden') void gravar.current() }; document.addEventListener('visibilitychange', some); return () => { document.removeEventListener('visibilitychange', some); void gravar.current() } }, [])
  return <div className="el-cont nm-rola"><textarea className="el-notas" value={t} maxLength={50000} placeholder="Do que se trata este projeto?" aria-label="Conceito" onChange={e => { atual.current = e.target.value; setT(e.target.value); clearTimeout(relogio.current); relogio.current = setTimeout(() => void gravar.current(), 1200) }} /></div>
}
