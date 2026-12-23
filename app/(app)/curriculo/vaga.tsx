'use client'
// Uma vaga: o que ela pede e o que a base comprova, a folha do currículo (cada trecho mostra de onde veio) e a carta.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, CircleAlert, CircleDashed, CircleX, ExternalLink, FileDown, FileText, Sparkles, X } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { Dobrado, Volta } from '../mundo-novo'
import { aConferir, conferir, ESTADOS, fontes, type Base, type Certificado, type EstadoVaga, type Idioma, type Requisito, type Trecho, type Versao } from '@/lib/curriculo'
import { docx, folhaCarta, folhaCurriculo, nomeDoArquivo, pdf, secoes } from '@/lib/curriculo-doc'
import { analisarVaga, apagarVaga, escreverCarta, montarCurriculo, mudarVaga, salvarVersao } from './acoes'
import { DOCX, entregar } from './arquivo'
import { Cresce } from './base'
import type { Vaga } from './tela'

type Fontes = ReturnType<typeof fontes>
const SIT = { comprova: ['Comprova', Check], parcial: ['Em parte', CircleDashed], falta: ['Falta', CircleX] } as const

export function TelaVaga({ vaga, base, certs, hoje, comecar, comecou, voltar }: { vaga: Vaga; base: Base; certs: Certificado[]; hoje: string; comecar: boolean; comecou: () => void; voltar: () => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [an, setAn] = useState(vaga.analise), [v, setV] = useState(vaga.versao)
  const [fazendo, setFazendo] = useState<'analise' | 'cv' | 'carta' | 'arquivo' | null>(null)
  const [idioma, setIdioma] = useState<Idioma>(vaga.versao?.idioma ?? vaga.analise?.idioma ?? 'pt')
  const [pedido, setPedido] = useState(''), [folha, setFolha] = useState<'cv' | 'carta'>('cv')
  const [cargo, setCargo] = useState(vaga.cargo), [empresa, setEmpresa] = useState(vaga.empresa)
  const f = useMemo(() => fontes(base, certs), [base, certs])
  const faltam = v ? aConferir(v, f) : 0

  // As mudanças na folha salvam sozinhas, em ordem.
  const sujo = useRef<Versao | null>(null), fila = useRef(Promise.resolve())
  const gravar = () => { const x = sujo.current; if (!x) return fila.current; sujo.current = null; return fila.current = fila.current.then(async () => { const r = await salvarVersao(vaga.id, x).catch(() => ({ erro: 'Sem conexão: a última mudança não foi salva.' })); if (r.erro) { sujo.current ??= x; avisar(r.erro) } }) }
  const g = useRef(gravar); g.current = gravar
  useEffect(() => { if (!sujo.current) return; const t = setTimeout(() => void g.current(), 1200); return () => clearTimeout(t) }, [v])
  useEffect(() => () => { void g.current() }, [])
  const mudar = (x: Partial<Versao>) => setV(a => { if (!a) return a; const n = { ...a, ...x }; sujo.current = n; return n })

  const analisar = async () => {
    setFazendo('analise')
    const r = await analisarVaga(vaga.id).catch(() => ({ erro: 'A análise não terminou. Tente de novo.', analise: undefined })); setFazendo(null)
    if (!r.analise) return avisar(r.erro ?? 'A análise não terminou.')
    setAn(r.analise); if (!v) setIdioma(r.analise.idioma); if (!cargo) setCargo(r.analise.cargo); if (!empresa) setEmpresa(r.analise.empresa)
  }
  const foi = useRef(false)
  useEffect(() => { if (comecar && !foi.current) { foi.current = true; comecou(); void analisar() } }) // eslint-disable-line react-hooks/exhaustive-deps
  const montar = async () => {
    if (v && !confirm('Montar de novo troca o currículo atual, inclusive o que você editou. Continuar?')) return
    await gravar(); setFazendo('cv')
    const r = await montarCurriculo(vaga.id, idioma, pedido).catch(() => ({ erro: 'O currículo não ficou pronto. Tente de novo.', versao: undefined })); setFazendo(null)
    if (!r.versao) return avisar(r.erro ?? 'O currículo não ficou pronto.')
    sujo.current = null; setV(r.versao); setFolha('cv'); setPedido('')
  }
  const carta = async () => {
    if (!v || (v.carta.length && !confirm('Escrever de novo troca a carta atual. Continuar?'))) return
    setFazendo('carta')
    const r = await escreverCarta(vaga.id, v.idioma, pedido).catch(() => ({ erro: 'A carta não ficou pronta. Tente de novo.', carta: undefined })); setFazendo(null)
    if (!r.carta) return avisar(r.erro ?? 'A carta não ficou pronta.')
    mudar({ carta: r.carta }); setPedido('')
  }
  const baixar = async (tipo: 'pdf' | 'docx') => {
    if (!v) return
    setFazendo('arquivo')
    try {
      const l = folha === 'cv' ? folhaCurriculo(base, v, certs) : folhaCarta(base, v, hoje), nome = nomeDoArquivo([folha === 'cv' ? 'CV' : v.idioma === 'en' ? 'Cover letter' : 'Carta', base.perfil.nome, cargo, empresa], tipo)
      if (tipo === 'docx') await entregar(docx(l), nome, DOCX)
      else { const p = await pdf(l, nome.replace(/\.pdf$/, '')); await entregar(p.dados, nome, 'application/pdf'); if (p.paginas > 2) avisar(`Ficou com ${p.paginas} páginas. O ideal são duas: tire o que não serve a esta vaga.`) }
    } catch { avisar('Não deu para gerar o arquivo.') }
    setFazendo(null)
  }
  const T = (t: Trecho, por: (t: Trecho | null) => void, rotulo: string, dona?: string) => <Linha t={t} por={por} rotulo={rotulo} dona={dona} f={f} />
  const lista = (l: Trecho[], i: number, t: Trecho | null) => t ? l.map((x, k) => k === i ? t : x) : l.filter((_, k) => k !== i)
  const s = v && secoes(v), grupos = ['falta', 'parcial', 'comprova'] as const

  return <>
    <Volta para="Vagas" titulo="" voltar={() => { void gravar(); voltar() }}><div className="cv-nome">
      <input aria-label="Cargo" placeholder="Cargo" value={cargo} maxLength={200} onChange={e => setCargo(e.target.value)} onBlur={() => { if (cargo !== vaga.cargo) rodar(() => mudarVaga(vaga.id, { cargo })) }} />
      <input aria-label="Empresa" placeholder="Empresa" value={empresa} maxLength={200} onChange={e => setEmpresa(e.target.value)} onBlur={() => { if (empresa !== vaga.empresa) rodar(() => mudarVaga(vaga.id, { empresa })) }} /></div>
      <select className="mn-sel" aria-label="Andamento" value={vaga.estado} disabled={ocupado} onChange={e => rodar(() => mudarVaga(vaga.id, { estado: e.target.value as EstadoVaga }))}>{Object.entries(ESTADOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Volta>

    <div className="cv-vaga">
      <aside>
        {fazendo === 'analise' ? <p className="mn-nada" role="status">Comparando a vaga com a sua base. Leva até um minuto.</p>
          : !an ? <div className="mn-nada"><p>A vaga ainda não foi comparada com a sua base.</p><button className="mn-bt" onClick={() => void analisar()}><Sparkles />Comparar</button></div>
          : <><h3>{an.requisitos.filter(r => r.situacao === 'comprova').length} de {an.requisitos.length} requisitos comprovados</h3>
            {grupos.map(k => an.requisitos.filter(r => r.situacao === k).map((r, i) => <Pede key={k + i} r={r} f={f} />))}
            {an.sugestoes.length > 0 && <div className="cv-sug"><b>Vale acrescentar à base</b><ul>{an.sugestoes.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
            {an.palavras.length > 0 && <p className="mn-sv">Palavras da vaga: {an.palavras.join(', ')}.</p>}
            <button className="mn-lnk" disabled={Boolean(fazendo)} onClick={() => void analisar()}>Comparar de novo</button></>}
        <Dobrado titulo="Texto da vaga"><p className="cv-texto">{vaga.texto}</p>{vaga.link && <a className="mn-lnk" href={vaga.link} target="_blank" rel="noreferrer">Abrir a vaga <ExternalLink size={14} /></a>}</Dobrado>
        <button className="mn-lnk" disabled={ocupado} onClick={() => { if (confirm('Apagar esta vaga, com o currículo e a carta dela?')) { sujo.current = null; rodar(() => apagarVaga(vaga.id), 'Vaga apagada.', voltar) } }}>Apagar vaga</button>
      </aside>

      <section>
        <div className="cv-pedir">
          <div className="mn-chs" role="group" aria-label="Folha"><button className="mn-ch" aria-pressed={folha === 'cv'} onClick={() => setFolha('cv')}>Currículo</button><button className="mn-ch" aria-pressed={folha === 'carta'} disabled={!v} onClick={() => setFolha('carta')}>Carta</button>
            {folha === 'cv' && <select className="mn-sel" aria-label="Língua" value={idioma} onChange={e => setIdioma(e.target.value as Idioma)}><option value="pt">Português</option><option value="en">Inglês</option></select>}</div>
          <input aria-label="Pedido para o Gemini (opcional)" value={pedido} maxLength={600} onChange={e => setPedido(e.target.value)} placeholder="Algum pedido? Ex.: destaque gestão de projetos" />
          <button className="mn-bt" disabled={Boolean(fazendo)} onClick={() => void (folha === 'cv' ? montar() : carta())}><Sparkles />{fazendo === 'cv' ? 'Montando…' : fazendo === 'carta' ? 'Escrevendo…' : folha === 'cv' ? (v ? 'Montar de novo' : 'Montar currículo') : v?.carta.length ? 'Escrever de novo' : 'Escrever carta'}</button>
        </div>
        {fazendo === 'cv' && <p className="mn-sv" role="status">O Gemini está montando a folha. Leva até um minuto.</p>}
        {v && s && <>
          <div className="cv-baixar"><p className={faltam ? 'cv-erro' : 'mn-sv'}>{faltam ? `${faltam} ${faltam === 1 ? 'trecho precisa' : 'trechos precisam'} da sua conferência.` : 'Tudo ligado à sua base ou conferido por você.'}</p>
            <div className="mn-chs"><button className="mn-bt" disabled={Boolean(fazendo) || (folha === 'carta' && !v.carta.length)} onClick={() => void baixar('pdf')}><FileDown />PDF</button><button className="mn-bt s" disabled={Boolean(fazendo) || (folha === 'carta' && !v.carta.length)} onClick={() => void baixar('docx')}><FileText />Word</button></div></div>

          {folha === 'cv' ? <article className="cv-folha" aria-label="Currículo">
            <p className="n">{base.perfil.nome || 'Seu nome'}</p>
            <Cresce rotulo="Título" classe="tt" valor={v.titulo} mudar={titulo => mudar({ titulo })} />
            <p className="c">{[base.perfil.telefone, base.perfil.email, base.perfil.cidade, base.perfil.linkedin].filter(Boolean).join(' | ')}</p>
            <h4>{s.resumo}</h4>{T(v.resumo, t => mudar({ resumo: t ?? { texto: '', provas: [] } }), 'Resumo')}
            <h4>{s.exp}</h4>{v.experiencias.map((e, i) => { const por = (d: Partial<typeof e>) => mudar({ experiencias: v.experiencias.map((x, k) => k === i ? { ...x, ...d } : x) })
              return <div key={e.id} className="x"><div className="cv-it"><Duo a={e.cargo} b={e.empresa} en={v.idioma === 'en'} mudar={(cargo, empresa) => por({ cargo, empresa })} /><button className="mn-x" aria-label={`Tirar ${e.cargo} deste currículo`} onClick={() => mudar({ experiencias: v.experiencias.filter((_, k) => k !== i) })}><X size={17} /></button></div>
                {e.pontos.map((p, k) => <div key={k} className="pt">{T(p, t => por({ pontos: lista(e.pontos, k, t) }), 'Ponto', e.id)}</div>)}</div> })}
            <h4>{s.form}</h4>{v.formacao.map((x, i) => <div key={x.id} className="cv-it"><Duo a={x.curso} b={x.instituicao} en={v.idioma === 'en'} mudar={(curso, instituicao) => mudar({ formacao: v.formacao.map((y, k) => k === i ? { ...y, curso, instituicao } : y) })} /><button className="mn-x" aria-label={`Tirar ${x.curso}`} onClick={() => mudar({ formacao: v.formacao.filter((_, k) => k !== i) })}><X size={17} /></button></div>)}
            {v.habilidades.length > 0 && <><h4>{s.hab}</h4><div className="hs">{v.habilidades.map((h, i) => { const ruim = conferir(h, f)
              return <span key={i} className={ruim ? 'ruim' : ''} title={ruim ?? undefined}>{h.texto}{ruim && <button aria-label={`${h.texto}: está certo`} onClick={() => mudar({ habilidades: lista(v.habilidades, i, { ...h, ok: true }) })}><Check size={15} /></button>}<button aria-label={`Tirar ${h.texto}`} onClick={() => mudar({ habilidades: lista(v.habilidades, i, null) })}><X size={15} /></button></span> })}</div></>}
            {v.certificados.length > 0 && <><h4>{s.cert}</h4>{v.certificados.map((c, i) => <div key={c.id} className="cv-it"><p>{[c.titulo, c.instituicao].filter(Boolean).join(', ')}</p><button className="mn-x" aria-label={`Tirar ${c.titulo}`} onClick={() => mudar({ certificados: v.certificados.filter((_, k) => k !== i) })}><X size={17} /></button></div>)}</>}
            <Mais certs={certs} v={v} mudar={mudar} />
            {v.publicacoes.length > 0 && <><h4>{s.pub}</h4>{v.publicacoes.map((p, i) => <div key={p.id} className="cv-it"><p>{p.texto}</p><button className="mn-x" aria-label="Tirar publicação" onClick={() => mudar({ publicacoes: v.publicacoes.filter((_, k) => k !== i) })}><X size={17} /></button></div>)}</>}
            {v.idiomas.length > 0 && <><h4>{s.idi}</h4><p>{v.idiomas.map(i => i.texto).join(' | ')}</p></>}
          </article> : v.carta.length ? <article className="cv-folha" aria-label="Carta"><p className="n">{base.perfil.nome}</p><p>{s.caro}</p>{v.carta.map((p, i) => <div key={i} className="pg">{T(p, t => mudar({ carta: lista(v.carta, i, t) }), 'Parágrafo')}</div>)}<p>{s.fim}</p><p>{base.perfil.nome}</p></article>
            : <p className="mn-nada">A carta usa a mesma vaga e a mesma base. Escreva um pedido, se quiser, e toque em Escrever carta.</p>}
        </>}
        {!v && fazendo !== 'cv' && <p className="mn-nada">O currículo desta vaga aparece aqui. Dá para montar agora ou completar a base antes, com o que falta ao lado.</p>}
      </section>
    </div>
  </>
}

function Pede({ r, f }: { r: Requisito; f: Fontes }) {
  const [nome, Icone] = SIT[r.situacao]
  return <details className={`cv-pede ${r.situacao}`}><summary><Icone size={19} aria-hidden /><span>{r.texto}<small>{nome}{!r.obrigatorio && ', desejável'}</small></span></summary>
    <div>{r.comentario && <p>{r.comentario}</p>}{r.provas.length > 0 && <ul>{r.provas.map(p => f.get(p) && <li key={p}>{f.get(p)!.texto}</li>)}</ul>}</div></details>
}

/** Um trecho da folha: edita no lugar; embaixo, o aviso e de onde ele saiu. Editar à mão conta como conferido. */
function Linha({ t, por, rotulo, dona, f }: { t: Trecho; por: (t: Trecho | null) => void; rotulo: string; dona?: string; f: Fontes }) {
  const [ver, setVer] = useState(false)
  const ruim = conferir(t, f, dona), origem = t.provas.map(p => f.get(p)?.texto).filter(Boolean)
  return <div className={`cv-tr${ruim ? ' ruim' : ''}`}>
    <Cresce rotulo={rotulo} valor={t.texto} mudar={texto => por({ ...t, texto, ok: true })} />
    <div className="b">{ruim && <span><CircleAlert size={15} aria-hidden />{ruim}</span>}{ruim && <button onClick={() => por({ ...t, ok: true })}>Está certo</button>}
      {origem.length > 0 && <button aria-expanded={ver} onClick={() => setVer(!ver)}>{ver ? 'Esconder origem' : 'De onde veio'}</button>}<button onClick={() => por(null)}>Tirar</button></div>
    {ver && <ul>{origem.map((o, i) => <li key={i}>{o}</li>)}</ul>}</div>
}

/** Cargo e empresa, curso e instituição: em português vêm da base; em inglês são tradução, então dá para corrigir. */
const Duo = ({ a, b, en, mudar }: { a: string; b: string; en: boolean; mudar: (a: string, b: string) => void }) => en
  ? <div className="cv-duo"><Cresce rotulo="Tradução do nome" valor={a} mudar={x => mudar(x, b)} /><Cresce rotulo="Tradução da instituição" valor={b} mudar={x => mudar(a, x)} /></div> : <p><b>{a}</b>, {b}</p>

function Mais({ certs, v, mudar }: { certs: Certificado[]; v: Versao; mudar: (x: Partial<Versao>) => void }) {
  const livres = certs.filter(c => !v.certificados.some(x => x.id === c.id))
  if (!livres.length) return null
  return <select className="cv-mais" aria-label="Acrescentar certificado" value="" onChange={e => { const c = livres.find(x => x.id === e.target.value); if (c) mudar({ certificados: [...v.certificados, { id: c.id, titulo: c.titulo, instituicao: c.instituicao }] }) }}>
    <option value="">+ certificado</option>{livres.map(c => <option key={c.id} value={c.id}>{c.titulo}</option>)}</select>
}
