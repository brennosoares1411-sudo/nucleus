'use client'
// Etapa Perguntas: uma por vez. A resposta vira frase, você confere e ela entra na base; "Não tenho" pergunta uma vez por algo parecido.
import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import type { Analise, Base, Opcao, Pergunta, Resposta } from '@/lib/curriculo'
import type { fontes } from '@/lib/curriculo'
import { escreverFrase } from './acoes'
import { Cresce } from './base'

const TIPO = { requisito: 'Não achei na sua base', detalhe: 'Falta detalhe', numero: 'Falta um número', acrescentar: 'Vale acrescentar' }

export function Perguntas({ an, base, f, sim, pronto, ocupado, responder, avisar, montar, verFolha }: {
  an: Analise; base: Base; f: ReturnType<typeof fontes>; sim: number; pronto: boolean; ocupado: boolean; responder: (id: string, r: Resposta) => Promise<boolean>; avisar: (s: string) => void; montar: () => void; verFolha: () => void
}) {
  const todas = an.perguntas ?? [], rodada = todas.filter(p => p.id.startsWith('q')), feitas = todas.filter(p => p.estado)
  const [rever, setRever] = useState<string | null>(null), [par, setPar] = useState(false)
  const [nova, setNova] = useState<Opcao | null>(null), [livre, setLivre] = useState(''), [indo, setIndo] = useState(false)
  const p = todas.find(x => x.id === rever) ?? rodada.find(x => !x.estado)
  const titulo = useRef<HTMLHeadingElement>(null), primeira = useRef(true), chave = `${p?.id}${par}`
  useEffect(() => { if (primeira.current) { primeira.current = false; return } titulo.current?.focus({ preventScroll: true }) }, [chave])
  const limpar = () => { setNova(null); setLivre(''); setPar(false); setRever(null) }
  const mandar = async (r: Resposta) => { if (!p) return; setIndo(true); const foi = await responder(p.id, r); setIndo(false); if (foi) limpar() }
  const nao = () => { if (p?.parecida && !par && p.req != null) { setPar(true); setNova(null); setLivre('') } else void mandar({ tipo: 'nao' }) }
  const onde = (x: Pergunta) => x.onde === 'idiomas' ? 'Idiomas' : x.onde === 'habilidades' ? 'Habilidades' : (e => e ? `${e.cargo}, ${e.empresa}` : 'Habilidades')(base.experiencias.find(e => e.id === x.onde))
  const atual = p && (par ? { ...p, ...p.parecida } : p)
  const escrever = async () => {
    if (!p || !atual || !livre.trim()) return
    setIndo(true)
    const r = await escreverFrase({ pergunta: atual.pergunta, resposta: livre, onde: onde(p), requisito: p.req != null ? an.requisitos[p.req]?.texto : undefined, idioma: 'pt' }).catch(() => ({ opcao: undefined })); setIndo(false)
    if (r.opcao === 'nao') return nao()
    const t = livre.trim().replace(/\s+/g, ' ')
    if (!r.opcao) avisar('O Gemini não respondeu: deixei o seu texto como você escreveu.')
    setNova(r.opcao ?? { rotulo: '', fato: t[0].toUpperCase() + t.slice(1), frase: '', nivel: 'parcial' })
  }
  const troca = p && nova && p.onde === 'idiomas' && !p.ponto ? base.idiomas.find(i => i.texto.split(':')[0].trim().toLowerCase() === nova.fato.split(':')[0].trim().toLowerCase())?.texto : undefined
  const guardadas = feitas.filter(x => x.estado === 'guardada').length

  return <>
    {!p || !atual ? <section className="cg-faixa cg-so"><h2 className="titulo" tabIndex={-1} ref={titulo}>{guardadas ? `${guardadas} ${guardadas === 1 ? 'fato novo' : 'fatos novos'} na sua base` : 'Perguntas encerradas'}</h2>
        <p>Você comprova {sim} de {an.requisitos.length} requisitos.{guardadas > 0 && ' O que ficou na base serve também para as próximas vagas.'}</p>
        <div className="cg-ac"><button className="cg-bt" disabled={ocupado} onClick={montar}>{pronto ? 'Refazer o currículo com isso' : 'Montar currículo'}<ArrowRight /></button>{pronto && <button className="cg-lk" onClick={verFolha}>Ver o atual</button>}</div></section>
      : <section className="cg-faixa">
        {rodada.includes(p) && <div className="cg-passo"><span aria-hidden>{rodada.map(x => <i key={x.id} className={x === p ? 'a' : x.estado ? 'f' : ''} />)}</span><b>{rodada.indexOf(p) + 1} de {rodada.length}</b></div>}
        <div className="cg-q" key={chave}><div><span className="cg-tag">{par ? 'Algo parecido?' : TIPO[p.tipo]}</span><h2 className="titulo" tabIndex={-1} ref={titulo}>{atual.pergunta}</h2><p>{par ? 'Se já fez algo próximo, entra com o nome certo. Se não, fica marcado como falta e não vai para o currículo.' : p.porque}</p></div>
          {nova ? <div><div className="cg-frase"><p>Vai para a sua base, em {onde(p)}{troca && <>. Troca o que está lá: {troca}</>}</p><Cresce rotulo="Frase que vai para a base" valor={nova.fato} mudar={fato => setNova({ ...nova, fato })} /></div>
              <div className="cg-ac"><button className="cg-bt" disabled={indo || !nova.fato.trim()} onClick={() => void mandar({ tipo: 'guardada', frase: nova.fato, nivel: nova.nivel })}>{indo ? 'Guardando…' : 'Guardar e seguir'}<ArrowRight /></button><button className="cg-lk" onClick={() => setNova(null)}>Responder de outro jeito</button></div></div>
            : <div><div className="cg-ops">{atual.opcoes.map((o, i) => <button key={i} disabled={indo} onClick={() => setNova(o)}>{o.rotulo}</button>)}<button className="n" disabled={indo} onClick={nao}>{p.req != null ? 'Não tenho' : 'Não se aplica'}</button></div>
              <form onSubmit={e => { e.preventDefault(); void escrever() }}><textarea rows={2} aria-label="Responder com suas palavras" placeholder="Ou conte com suas palavras" value={livre} maxLength={1000} onChange={e => setLivre(e.target.value)} />
                <div className="cg-ac"><button className="cg-bt" disabled={indo || !livre.trim()}>{indo ? 'Um instante…' : 'Usar meu texto'}</button>{rever ? <button type="button" className="cg-lk" onClick={limpar}>Cancelar</button> : <button type="button" className="cg-lk" disabled={indo} onClick={() => void mandar({ tipo: 'pulada' })}>Pular</button>}</div></form></div>}</div></section>}
    {p && <div className="cg-ac cg-parar"><button className="cg-lk" disabled={ocupado || indo} onClick={pronto ? verFolha : montar}>{pronto ? 'Voltar ao currículo' : 'Parar aqui e montar o currículo'}</button></div>}
    {feitas.length > 0 && <section className="cg-feitas"><h3 className="titulo">Suas respostas</h3>{feitas.map(x => <div key={x.id}><span>{x.estado === 'guardada' ? (x.ponto && f.get(x.ponto)?.texto) || x.frase : x.estado === 'nao' ? (x.req != null ? 'Não tenho' : 'Não se aplica') : 'Pulada'}<small>{x.pergunta}</small></span>
      <button className="cg-lk" disabled={indo} onClick={() => { limpar(); setRever(x.id); scrollTo({ top: 0, behavior: 'smooth' }) }}>{x.estado === 'pulada' ? 'Responder' : 'Mudar'}</button></div>)}</section>}
  </>
}
