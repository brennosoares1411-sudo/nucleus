'use client'
// Uma vaga em quatro etapas, cada uma com sua cor: a vaga (o que comprova), as perguntas da IA, a folha do currículo e a carta.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, CircleAlert, Copy, ExternalLink, FileDown, FileText, Undo2, X } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { css } from '../mundo-novo'
import { aConferir, conferir, ESTADOS, fontes, type Base, type Certificado, type EstadoVaga, type Idioma, type Melhora, type Opcao, type Resposta, type Trecho, type Versao } from '@/lib/curriculo'
import { docx, folhaCarta, folhaCurriculo, nomeDoArquivo, pdf, secoes } from '@/lib/curriculo-doc'
import { analisarVaga, apagarVaga, escreverCarta, escreverFrase, guardarFato, montarCurriculo, mudarVaga, responderPergunta, salvarVersao } from './acoes'
import { DOCX, entregar } from './arquivo'
import { Cresce } from './base'
import { Perguntas } from './perguntas'
import type { Vaga } from './tela'

type Fontes = ReturnType<typeof fontes>
type Etapa = 'vaga' | 'perguntas' | 'cv' | 'carta'
const ETAPAS: [Etapa, string, string][] = [['vaga', 'A vaga', 'var(--eu)'], ['perguntas', 'Perguntas', 'var(--casa)'], ['cv', 'Currículo', 'var(--hoje)'], ['carta', 'Carta', 'var(--cultura)']]
const SIT = [['falta', 'Falta', 'var(--eu)'], ['parcial', 'Em parte', 'var(--casa)'], ['comprova', 'Comprovado', 'var(--dinheiro)']] as const
const frases = (v: Versao | null) => new Set(v ? [v.resumo, ...v.experiencias.flatMap(e => e.pontos), ...v.habilidades].map(t => t.texto) : [])
const plural = (n: number, um: string, mais: string) => `${n} ${n === 1 ? um : mais}`

export function TelaVaga({ vaga, base, setBase, certs, hoje, comecar, comecou, voltar }: { vaga: Vaga; base: Base; setBase: (b: Base) => void; certs: Certificado[]; hoje: string; comecar: boolean; comecou: () => void; voltar: () => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [an, setAn] = useState(vaga.analise), [v, setV] = useState(vaga.versao)
  const [etapa, setEtapa] = useState<Etapa>(vaga.versao ? 'cv' : 'vaga')
  const [fazendo, setFazendo] = useState<'analise' | 'cv' | 'carta' | 'arquivo' | null>(null)
  const [idioma, setIdioma] = useState<Idioma>(vaga.versao?.idioma ?? vaga.analise?.idioma ?? 'pt')
  const [anterior, setAnterior] = useState<Versao | null>(null) // a folha antes de refazer, enquanto a tela está aberta
  const [pedido, setPedido] = useState(''), [melhora, setMelhora] = useState<string | null>(null)
  const [cargo, setCargo] = useState(vaga.cargo), [empresa, setEmpresa] = useState(vaga.empresa)
  const f = useMemo(() => fontes(base, certs), [base, certs])
  const antes = useMemo(() => anterior && frases(anterior), [anterior])
  const novos = useMemo(() => new Set((an?.perguntas ?? []).flatMap(p => p.ponto ?? [])), [an])
  const reqs = an?.requisitos ?? [], sim = reqs.filter(r => r.situacao === 'comprova').length
  const abertas = (an?.perguntas ?? []).filter(p => !p.estado).length
  const semPerguntas = Boolean(an && !an.perguntas) // vaga comparada antes de existirem as perguntas
  const ruins = v ? aConferir({ ...v, carta: [] }, f) : 0, fracas = v?.experiencias.flatMap(e => e.pontos.flatMap((p, k) => p.melhorar ? [{ id: `${e.id}-${k}`, m: p.melhorar, texto: p.texto }] : [])) ?? []
  const cartaRuins = v ? v.carta.filter(c => conferir(c, f)).length : 0

  // As mudanças na folha salvam sozinhas, em ordem.
  const sujo = useRef<Versao | null>(null), fila = useRef(Promise.resolve())
  const gravar = () => { const x = sujo.current; if (!x) return fila.current; sujo.current = null; return fila.current = fila.current.then(async () => { const r = await salvarVersao(vaga.id, x).catch(() => ({ erro: 'Sem conexão: a última mudança não foi salva.' })); if (r.erro) { sujo.current ??= x; avisar(r.erro) } }) }
  const g = useRef(gravar); g.current = gravar
  useEffect(() => { if (!sujo.current) return; const t = setTimeout(() => void g.current(), 1200); return () => clearTimeout(t) }, [v])
  useEffect(() => () => { void g.current() }, [])
  const mudar = (x: Partial<Versao> | ((v: Versao) => Partial<Versao>)) => setV(a => { if (!a) return a; const n = { ...a, ...(typeof x === 'function' ? x(a) : x) }; sujo.current = n; return n })
  const ir = (e: Etapa) => { setEtapa(e); setPedido(''); setMelhora(null); scrollTo({ top: 0 }) }

  const analisar = async () => {
    setEtapa('vaga'); setFazendo('analise')
    const r = await analisarVaga(vaga.id).catch(() => ({ erro: 'A comparação não terminou. Tente de novo.', analise: undefined })); setFazendo(null)
    if (!r.analise) return avisar(r.erro ?? 'A comparação não terminou.')
    setAn(r.analise); if (!v) setIdioma(r.analise.idioma); if (!cargo) setCargo(r.analise.cargo); if (!empresa) setEmpresa(r.analise.empresa)
  }
  const foi = useRef(false)
  useEffect(() => { if (comecar && !foi.current) { foi.current = true; comecou(); void analisar() } }) // eslint-disable-line react-hooks/exhaustive-deps
  const montar = async (lingua = idioma) => {
    ir('cv'); setFazendo('cv'); await gravar()
    const r = await montarCurriculo(vaga.id, lingua, pedido).catch(() => ({ erro: 'O currículo não ficou pronto. Tente de novo.', versao: undefined })); setFazendo(null)
    if (!r.versao) return avisar(r.erro ?? 'O currículo não ficou pronto.')
    sujo.current = null; setAnterior(v); setV(r.versao); setIdioma(lingua)
  }
  const carta = async () => {
    if (!v || (v.carta.length && !confirm('Escrever de novo troca a carta atual. Continuar?'))) return
    setFazendo('carta')
    const r = await escreverCarta(vaga.id, v.idioma, pedido).catch(() => ({ erro: 'A carta não ficou pronta. Tente de novo.', carta: undefined })); setFazendo(null)
    if (!r.carta) return avisar(r.erro ?? 'A carta não ficou pronta.')
    mudar({ carta: r.carta }); setPedido('')
  }
  const responder = async (id: string, r: Resposta) => {
    const x = await responderPergunta(vaga.id, id, r).catch(() => ({ erro: 'Sem conexão: a resposta não foi guardada.', base: undefined, analise: undefined }))
    if (!x.analise || !x.base) { avisar(x.erro ?? 'A resposta não foi guardada.'); return false }
    const n = x.analise.requisitos.filter(q => q.situacao === 'comprova').length
    setAn(x.analise); setBase(x.base)
    if (r.tipo === 'guardada') avisar(n > sim ? `Guardado na base. Agora são ${n} de ${reqs.length}.` : 'Guardado na base.')
    return true
  }
  const baixar = async (tipo: 'pdf' | 'docx') => {
    if (!v) return
    setFazendo('arquivo')
    try {
      const l = etapa === 'cv' ? folhaCurriculo(base, v, certs) : folhaCarta(base, v, hoje), nome = nomeDoArquivo([etapa === 'cv' ? 'CV' : v.idioma === 'en' ? 'Cover letter' : 'Carta', base.perfil.nome, cargo, empresa], tipo)
      if (tipo === 'docx') await entregar(docx(l), nome, DOCX)
      else { const p = await pdf(l, nome.replace(/\.pdf$/, '')); await entregar(p.dados, nome, 'application/pdf'); if (p.paginas > 2) avisar(`Ficou com ${p.paginas} páginas. O ideal são duas: tire o que não serve a esta vaga.`) }
    } catch { avisar('Não deu para gerar o arquivo.') }
    setFazendo(null)
  }
  const s = v && secoes(v)
  const copiar = () => { if (v && s) navigator.clipboard.writeText([s.caro, ...v.carta.map(c => c.texto), s.fim, base.perfil.nome].join('\n\n')).then(() => avisar('Carta copiada.'), () => avisar('Não deu para copiar.')) }
  const lista = (l: Trecho[], i: number, t: Trecho | null) => t ? l.map((x, k) => k === i ? t : x) : l.filter((_, k) => k !== i)
  const T = (t: Trecho, por: (t: Trecho | null) => void, rotulo: string, dona?: string) => <Linha t={t} por={por} rotulo={rotulo} dona={dona} f={f} selo={t.provas.some(p => novos.has(p)) ? 'novo' : antes && t.texto && !antes.has(t.texto) ? 'mudou' : null} />
  const marca: Record<Etapa, string> = {
    vaga: fazendo === 'analise' ? 'Comparando' : an ? `${sim} de ${reqs.length}` : 'A comparar', perguntas: !an?.perguntas ? 'Depois da vaga' : abertas ? plural(abertas, 'aberta', 'abertas') : 'Feitas',
    cv: fazendo === 'cv' ? 'Montando' : !v ? 'A montar' : ruins + fracas.length ? `${ruins + fracas.length} a rever` : 'Pronto', carta: fazendo === 'carta' ? 'Escrevendo' : v?.carta.length ? 'Pronta' : 'A escrever',
  }
  const arquivos = <><button className="cg-bt" disabled={Boolean(fazendo)} onClick={() => void baixar('pdf')}><FileDown />Baixar PDF</button><button className="cg-bt v" disabled={Boolean(fazendo)} onClick={() => void baixar('docx')}><FileText />Word</button></>
  const linguas = (trocar: (i: Idioma) => void) => <span className="cg-seg" role="group" aria-label="Língua do currículo">{(['pt', 'en'] as const).map(i => <button key={i} aria-pressed={idioma === i} onClick={() => i !== idioma && trocar(i)}>{i === 'pt' ? 'Português' : 'Inglês'}</button>)}</span>

  return <div className="cg" style={css({ '--c': ETAPAS.find(e => e[0] === etapa)![2] })}>
    <header className="cg-topo"><button className="mn-bt s" onClick={() => void gravar().then(voltar)}>← Vagas</button>
      <div><input aria-label="Cargo" placeholder="Cargo" value={cargo} maxLength={200} onChange={e => setCargo(e.target.value)} onBlur={() => { if (cargo !== vaga.cargo) rodar(() => mudarVaga(vaga.id, { cargo })) }} />
        <input aria-label="Empresa" placeholder="Empresa" value={empresa} maxLength={200} onChange={e => setEmpresa(e.target.value)} onBlur={() => { if (empresa !== vaga.empresa) rodar(() => mudarVaga(vaga.id, { empresa })) }} /></div>
      <select className="mn-sel" aria-label="Andamento" value={vaga.estado} disabled={ocupado} onChange={e => rodar(() => mudarVaga(vaga.id, { estado: e.target.value as EstadoVaga }))}>{Object.entries(ESTADOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></header>
    <nav className="cg-nav" aria-label="Etapas">{ETAPAS.map(([id, n, c]) => <button key={id} style={css({ '--c': c })} aria-current={etapa === id ? 'step' : undefined} onClick={() => ir(id)}><b>{n}</b><small>{marca[id]}</small></button>)}</nav>

    {etapa === 'vaga' && <>
      {fazendo === 'analise' ? <Espera titulo="Comparando">Lendo a vaga, procurando provas na sua base e preparando as perguntas. Leva até um minuto.</Espera>
        : !an ? <section className="cg-faixa cg-so"><h2 className="titulo">Falta comparar</h2><p>Vejo o que a vaga pede, o que a sua base comprova e o que vale perguntar a você.</p><button className="cg-bt" onClick={() => void analisar()}>Comparar com a minha base<ArrowRight /></button></section>
        : <><section className="cg-faixa cg-v1"><div><h2 className="titulo">{sim >= reqs.length * .75 ? 'Combina muito com você' : sim >= reqs.length * .4 ? 'Boa chance, faltam detalhes' : 'Vai pedir mais de você'}</h2>
            <p>{semPerguntas ? 'Esta vaga foi comparada antes de eu saber perguntar. Compare de novo para receber as perguntas.' : abertas ? `Tenho ${plural(abertas, 'pergunta', 'perguntas')}. O que você responder pode comprovar mais requisitos.` : 'Você já respondeu tudo o que eu tinha para perguntar.'}</p></div>
          <div><div className="cg-placar"><span className="titulo">{sim}</span><p>de {reqs.length} requisitos comprovados</p></div>
            <div className="cg-barra" aria-hidden>{[...SIT].reverse().flatMap(([k]) => reqs.filter(r => r.situacao === k).map((_, i) => <i key={k + i} className={k} />))}</div>
            <div className="cg-ac">{semPerguntas ? <button className="cg-bt" onClick={() => void analisar()}>Comparar de novo<ArrowRight /></button> : <button className="cg-bt" onClick={() => ir(abertas ? 'perguntas' : 'cv')}>{abertas ? 'Responder perguntas' : 'Ir para o currículo'}<ArrowRight /></button>}
              {!v && (abertas > 0 || semPerguntas) && <button className="cg-lk" disabled={Boolean(fazendo)} onClick={() => void montar()}>Montar sem responder</button>}</div></div></section>
          <div className="cg-cols">{SIT.map(([k, nome, c]) => { const l = reqs.filter(r => r.situacao === k)
            return <section key={k} style={css({ '--k': c })}><h3 className="titulo">{nome} {l.length}</h3>{l.map((r, i) => <div key={i}><b>{r.texto}</b>{!r.obrigatorio && <em>Desejável</em>}<small>{r.comentario}</small>
              {k !== 'falta' && r.provas.some(p => f.get(p)) && <details><summary>Ver provas</summary><ul>{r.provas.map(p => f.get(p) && <li key={p}>{f.get(p)!.texto}</li>)}</ul></details>}</div>)}{!l.length && <p>Nenhum.</p>}</section> })}</div></>}
      <div className="cg-rodape"><details><summary>Ler o texto da vaga</summary><p>{vaga.texto}</p></details>
        <div className="cg-ac">{vaga.link && <a className="cg-lk" href={vaga.link} target="_blank" rel="noreferrer">Abrir a vaga <ExternalLink size={15} /></a>}{an && !semPerguntas && <button className="cg-lk" disabled={Boolean(fazendo)} onClick={() => void analisar()}>Comparar de novo</button>}
          <button className="cg-lk" disabled={ocupado} onClick={() => { if (confirm('Apagar esta vaga, com o currículo e a carta dela? O que você respondeu continua na base.')) { sujo.current = null; rodar(() => apagarVaga(vaga.id), 'Vaga apagada.', voltar) } }}>Apagar vaga</button></div></div></>}

    {etapa === 'perguntas' && (!an?.perguntas ? <section className="cg-faixa cg-so"><h2 className="titulo">Ainda não comparei</h2><p>As perguntas saem da comparação entre a vaga e a sua base.</p><button className="cg-bt" disabled={Boolean(fazendo)} onClick={() => void analisar()}>{fazendo === 'analise' ? 'Comparando…' : 'Comparar agora'}<ArrowRight /></button></section>
      : <Perguntas an={an} base={base} f={f} sim={sim} pronto={Boolean(v)} ocupado={Boolean(fazendo)} responder={responder} avisar={avisar} montar={() => void montar()} verFolha={() => ir('cv')} />)}

    {etapa === 'cv' && (fazendo === 'cv' ? <Espera titulo="Montando">Juntando a vaga, a sua base e o que você respondeu. Leva até um minuto.</Espera>
      : !v || !s ? <section className="cg-faixa cg-so"><h2 className="titulo">Hora de montar</h2><p>{abertas ? `Ainda há ${plural(abertas, 'pergunta aberta', 'perguntas abertas')}. Responder antes deixa o currículo mais forte, mas dá para montar já.` : 'A folha sai da sua base, com o que mais serve a esta vaga.'}</p>
          <div className="cg-ac">{linguas(setIdioma)}<button className="cg-bt" disabled={Boolean(fazendo)} onClick={() => void montar()}>Montar currículo</button>{abertas > 0 && <button className="cg-bt v" onClick={() => ir('perguntas')}>Responder antes</button>}</div></section>
      : <><section className="cg-faixa cg-cab"><div><h2 className="titulo">{ruins + fracas.length ? 'Quase pronto' : 'Pronto para enviar'}</h2><p>{ruins + fracas.length ? [ruins && plural(ruins, 'trecho para conferir', 'trechos para conferir'), fracas.length && plural(fracas.length, 'frase que pode ficar mais forte', 'frases que podem ficar mais fortes')].filter(Boolean).join(' e ') + '.' : 'Tudo ligado à sua base ou conferido por você.'}</p></div>
          <div className="cg-ac">{linguas(i => { if (confirm(`Refazer o currículo em ${i === 'en' ? 'inglês' : 'português'}? Dá para voltar ao atual enquanto esta tela estiver aberta.${v.carta.length ? ' A carta desta vaga sai junto.' : ''}`)) void montar(i) })}{arquivos}</div></section>
        <div className="cg-mesa"><article className="cv-folha" aria-label="Currículo">
            <p className="n">{base.perfil.nome || 'Seu nome'}</p>
            <Cresce rotulo="Título" classe="tt" valor={v.titulo} mudar={titulo => mudar({ titulo })} />
            <p className="c">{[base.perfil.telefone, base.perfil.email, base.perfil.cidade, base.perfil.linkedin].filter(Boolean).join(' | ')}</p>
            <h4>{s.resumo}</h4>{T(v.resumo, t => mudar({ resumo: t ?? { texto: '', provas: [] } }), 'Resumo')}
            <h4>{s.exp}</h4>{v.experiencias.map((e, i) => { const por = (d: (x: typeof e) => Partial<typeof e>) => mudar(a => ({ experiencias: a.experiencias.map((x, k) => k === i ? { ...x, ...d(x) } : x) }))
              return <div key={e.id} className="x"><div className="cv-it"><Duo a={e.cargo} b={e.empresa} en={v.idioma === 'en'} mudar={(cargo, empresa) => por(() => ({ cargo, empresa }))} /><button className="mn-x" aria-label={`Tirar ${e.cargo} deste currículo`} onClick={() => mudar({ experiencias: v.experiencias.filter((_, k) => k !== i) })}><X size={17} /></button></div>
                {e.pontos.map((p, k) => { const id = `${e.id}-${k}`; return <div key={k} className="pt" id={`cg-${id}`}>{T(p, t => { if (!t) setMelhora(null); por(x => ({ pontos: lista(x.pontos, k, t) })) }, 'Ponto', e.id)}
                  {p.melhorar && (melhora !== id ? <button className="cg-mk" onClick={() => setMelhora(id)}>Melhorar esta frase</button>
                    : <Melhorar m={p.melhorar} t={p} onde={f.get(e.id)?.texto ?? e.cargo} dona={e.id} idioma={v.idioma} avisar={avisar} setBase={setBase} fechar={() => setMelhora(null)} por={t => { por(x => ({ pontos: lista(x.pontos, k, t) })); setMelhora(null) }} />)}</div> })}</div> })}
            <h4>{s.form}</h4>{v.formacao.map((x, i) => <div key={x.id} className="cv-it"><Duo a={x.curso} b={x.instituicao} en={v.idioma === 'en'} mudar={(curso, instituicao) => mudar({ formacao: v.formacao.map((y, k) => k === i ? { ...y, curso, instituicao } : y) })} /><button className="mn-x" aria-label={`Tirar ${x.curso}`} onClick={() => mudar({ formacao: v.formacao.filter((_, k) => k !== i) })}><X size={17} /></button></div>)}
            {v.habilidades.length > 0 && <><h4>{s.hab}</h4><div className="hs">{v.habilidades.map((h, i) => { const ruim = conferir(h, f)
              return <span key={i} className={ruim ? 'ruim' : ''} title={ruim ?? undefined}>{h.texto}{ruim && <button aria-label={`${h.texto}: está certo`} onClick={() => mudar({ habilidades: lista(v.habilidades, i, { ...h, ok: true }) })}><Check size={15} /></button>}<button aria-label={`Tirar ${h.texto}`} onClick={() => mudar({ habilidades: lista(v.habilidades, i, null) })}><X size={15} /></button></span> })}</div></>}
            {v.certificados.length > 0 && <><h4>{s.cert}</h4>{v.certificados.map((c, i) => <div key={c.id} className="cv-it"><p>{[c.titulo, c.instituicao].filter(Boolean).join(', ')}</p><button className="mn-x" aria-label={`Tirar ${c.titulo}`} onClick={() => mudar({ certificados: v.certificados.filter((_, k) => k !== i) })}><X size={17} /></button></div>)}</>}
            <Mais certs={certs} v={v} mudar={mudar} />
            {v.publicacoes.length > 0 && <><h4>{s.pub}</h4>{v.publicacoes.map((p, i) => <div key={p.id} className="cv-it"><p>{p.texto}</p><button className="mn-x" aria-label="Tirar publicação" onClick={() => mudar({ publicacoes: v.publicacoes.filter((_, k) => k !== i) })}><X size={17} /></button></div>)}</>}
            {v.idiomas.length > 0 && <><h4>{s.idi}</h4><p>{v.idiomas.map(i => i.texto).join(' | ')}</p></>}
          </article>
          <aside className="cg-lado">
            {anterior && <section><h3 className="titulo">Folha refeita</h3><p>O que mudou está marcado.</p><button className="mn-bt s" onClick={() => { mudar(() => anterior); setIdioma(anterior.idioma); setAnterior(null); setMelhora(null) }}><Undo2 />Voltar à anterior</button></section>}
            {fracas.length > 0 && <section><h3 className="titulo">Para melhorar</h3>{fracas.map(x => <button key={x.id} className="cg-ir" onClick={() => { setMelhora(x.id); document.getElementById(`cg-${x.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }}>{x.m.pergunta}<small>{x.texto}</small></button>)}</section>}
            <Pedir titulo="Pedir mudança" dica="Ex.: resumo mais curto" botao="Refazer com este pedido" pedido={pedido} setPedido={setPedido} ocupado={Boolean(fazendo)} mandar={() => void montar()} />
            <button className="cg-lk" onClick={() => ir('carta')}>Seguir para a carta<ArrowRight size={17} /></button>
          </aside></div></>)}

    {etapa === 'carta' && (fazendo === 'carta' ? <Espera titulo="Escrevendo">Escolhendo o que mais pesa para esta vaga. Leva até um minuto.</Espera>
      : !v || !s || !v.carta.length ? <section className="cg-faixa cg-so"><h2 className="titulo">Carta de apresentação</h2><p>{v ? `Três ou quatro parágrafos curtos, em ${v.idioma === 'en' ? 'inglês' : 'português'}, com o que mais combina com esta vaga.` : 'A carta acompanha o currículo. Monte ele primeiro.'}</p>
          {v ? <form className="cg-pede" onSubmit={e => { e.preventDefault(); void carta() }}><input aria-label="Pedido para a carta (opcional)" value={pedido} maxLength={600} onChange={e => setPedido(e.target.value)} placeholder="Algum pedido? Ex.: tom mais próximo" /><button className="cg-bt" disabled={Boolean(fazendo)}>Escrever carta</button></form> : <button className="cg-bt" onClick={() => ir('cv')}>Ir para o currículo<ArrowRight /></button>}</section>
      : <><section className="cg-faixa cg-cab"><div><h2 className="titulo">Sua carta</h2><p>{cartaRuins ? `${plural(cartaRuins, 'parágrafo para conferir', 'parágrafos para conferir')}.` : 'Toque em qualquer parágrafo para editar.'}</p></div><div className="cg-ac">{arquivos}<button className="cg-bt v" onClick={copiar}><Copy />Copiar texto</button></div></section>
        <div className="cg-mesa"><article className="cv-folha" aria-label="Carta"><p className="n">{base.perfil.nome}</p><p>{s.caro}</p>{v.carta.map((p, i) => <div key={i} className="pg">{T(p, t => mudar(a => ({ carta: lista(a.carta, i, t) })), 'Parágrafo')}</div>)}<p>{s.fim}</p><p>{base.perfil.nome}</p></article>
          <aside className="cg-lado"><Pedir titulo="Pedir mudança" dica="Ex.: mais curta" botao="Escrever de novo" pedido={pedido} setPedido={setPedido} ocupado={Boolean(fazendo)} mandar={() => void carta()} /></aside></div></>)}
  </div>
}

const Espera = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => <section className="cg-faixa cg-so"><h2 className="titulo">{titulo}</h2><p role="status">{children}</p><div className="cg-corre"><i /></div></section>
const Pedir = ({ titulo, dica, botao, pedido, setPedido, ocupado, mandar }: { titulo: string; dica: string; botao: string; pedido: string; setPedido: (s: string) => void; ocupado: boolean; mandar: () => void }) =>
  <form onSubmit={e => { e.preventDefault(); mandar() }}><h3 className="titulo">{titulo}</h3><input aria-label="Pedido" value={pedido} maxLength={600} onChange={e => setPedido(e.target.value)} placeholder={dica} /><button className="mn-bt" disabled={ocupado}>{pedido.trim() ? botao : botao.replace(' com este pedido', '')}</button></form>

/** Frase fraca: pergunta ali mesmo, reescreve e mostra antes e depois. O fato novo também vai para a base. */
function Melhorar({ m, t, onde, dona, idioma, avisar, setBase, por, fechar }: { m: Melhora; t: Trecho; onde: string; dona: string; idioma: Idioma; avisar: (s: string) => void; setBase: (b: Base) => void; por: (t: Trecho) => void; fechar: () => void }) {
  const [livre, setLivre] = useState(''), [nova, setNova] = useState<Opcao | null>(null), [indo, setIndo] = useState(false)
  const limpo = { texto: t.texto, provas: t.provas, ...(t.ok && { ok: true }) }
  const usar = async () => {
    setIndo(true)
    const r = await escreverFrase({ pergunta: m.pergunta, resposta: livre, onde, original: t.texto, idioma }).catch(() => ({ erro: 'sem conexão', opcao: undefined })); setIndo(false)
    if (r.opcao === 'nao') { avisar('Tudo bem, a frase fica como está.'); return por(limpo) }
    if (!r.opcao) return avisar('Não consegui reescrever agora. Tente de novo ou edite a frase direto na folha.')
    setNova(r.opcao)
  }
  const aceitar = async () => {
    if (!nova) return
    setIndo(true)
    const r = await guardarFato(dona, nova.fato).catch(() => ({ erro: 'Sem conexão: a frase não foi trocada.', base: undefined, ponto: undefined })); setIndo(false)
    if (!r.base || !r.ponto) return avisar(r.erro ?? 'A frase não foi trocada.')
    setBase(r.base); por({ texto: nova.frase, provas: [...t.provas, r.ponto], ok: true }); avisar('Frase trocada e guardada na base.')
  }
  return <div className="cg-ali">{nova ? <><dl><dt>Antes</dt><dd className="a">{t.texto}</dd><dt>Depois</dt><dd>{nova.frase}</dd></dl><div className="cg-ac"><button className="cg-bt" disabled={indo} onClick={() => void aceitar()}>{indo ? 'Guardando…' : 'Trocar a frase'}</button><button className="cg-lk" onClick={() => setNova(null)}>Responder de outro jeito</button></div></>
    : <><h5 className="titulo">{m.pergunta}</h5><div className="cg-ops">{m.opcoes.map((o, i) => <button key={i} onClick={() => setNova(o)}>{o.rotulo}</button>)}</div>
      <form onSubmit={e => { e.preventDefault(); if (livre.trim()) void usar() }}><textarea rows={2} aria-label="Responder com suas palavras" placeholder="Ou conte com suas palavras" value={livre} maxLength={1000} onChange={e => setLivre(e.target.value)} /><button className="cg-bt" disabled={indo || !livre.trim()}>{indo ? 'Escrevendo…' : 'Usar'}</button></form>
      <div className="cg-ac"><button className="cg-lk" onClick={() => por(limpo)}>Deixar como está</button><button className="cg-lk" onClick={fechar}>Fechar</button></div></>}</div>
}

/** Um trecho da folha: edita no lugar; ao tocar, aparece de onde ele saiu. Editar à mão conta como conferido. */
function Linha({ t, por, rotulo, dona, f, selo }: { t: Trecho; por: (t: Trecho | null) => void; rotulo: string; dona?: string; f: Fontes; selo: string | null }) {
  const [ver, setVer] = useState(false)
  const ruim = conferir(t, f, dona), origem = t.provas.map(p => f.get(p)?.texto).filter(Boolean)
  return <div className={`cv-tr${ruim ? ' ruim' : ''}${t.melhorar ? ' fraca' : ''}${ver ? ' ver' : ''}`}>
    {selo && <em className={selo}>{selo}</em>}
    <Cresce rotulo={rotulo} valor={t.texto} mudar={texto => por({ texto, provas: t.provas, ok: true })} />
    {ruim && <p className="r"><CircleAlert size={15} aria-hidden />{ruim}</p>}
    <div className="b">{ruim && <button onClick={() => por({ ...t, ok: true })}>Está certo</button>}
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
