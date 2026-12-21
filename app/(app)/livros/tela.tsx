'use client'
// Livros: destaque do que você está lendo (com a página atual ali mesmo) e fileiras (Quero ler, Lidos, Citações); Abandonei recolhido no fim.
// Aba Descobrir com as sugestões. "/" ou o campo do alto abre a busca, que mostra primeiro o que já está na estante.
// Sem capa real, o livro ganha uma capa desenhada (cor e estilo escolhidos no livro).
import { useState } from 'react'
import { BookOpen, Camera, Check, Hash, Trash2 } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { BuscaModal, type Meu } from '../busca-modal'
import { Cartao, Destaque, Fileira, Notas, PaginaCultura, Recolhido, VerTudo, useRecado, type AcaoCapa } from '../cultura-nova'
import { urlDaCapa, useCorDe } from '../cor-capa'
import { CORES_CAPA, ESTILOS, desenhoDe } from '@/lib/estante'
import { progresso } from '@/lib/cultura'
import type { LivroAchado } from '@/lib/livros-api'
import { Dialogo, EscolherFoto, fotoMundo, useRodar } from '../mundo-comum'
import { Capa, type PessoaMin } from '../cultura-comum'
import { Bloco, BotaoEstado, Comentario, Dobra, Fim, Linha, Painel, Parte, Pessoas, recentesDe } from '../painel'
import { CapaLivro } from './capas'
import { ParaMural } from '../mural/para-mural'
import { adicionarLivro, alterarLivro, apagarCitacao, apagarLivro, capaDoLivro, lerTextoDaFoto, procurarLivro, salvarCitacao } from './acoes'

export type Livro = { id: string; isbn: string | null; titulo: string; autor: string; capa: string | null; foto: string | null; paginas: number | null; estado: 'quero' | 'lendo' | 'lido' | 'aband'; pagina_atual: number | null; nota: number | null; formato: 'fisico' | 'digital'; terminado_em: string | null; indicou_id: string | null; indicado_para: string[]; desenho?: unknown; comentario?: string | null }
export type Citacao = { id: string; livro_id: string; texto: string; pagina: number | null; foto: string | null }
type Estado = Livro['estado']
const ESTADOS: [Estado, string, string][] = [['quero', 'Quero ler', '#5b8cff'], ['lendo', 'Lendo', '#d38bff'], ['lido', 'Lido', '#34d27f'], ['aband', 'Abandonei', '#9a9aa2']]

export function TelaLivros({ abrir, novo, livros, citacoes, pessoas }: { abrir: string | null; novo: boolean; livros: Livro[]; citacoes: Citacao[]; pessoas: PessoaMin[] }) {
  const [aba, setAba] = useState<'lista' | 'descobrir'>('lista')
  const [tudo, setTudo] = useState<Estado | null>(null)
  const [aberto, setAberto] = useState(abrir)
  const [buscando, setBuscando] = useState(novo), [manual, setManual] = useState(false)
  const { rodar } = useRodar()
  const { recado, dizer } = useRecado()
  const por = (e: Estado) => livros.filter(l => l.estado === e)
  const ordenado = (e: Estado) => e === 'lido' ? por('lido').sort((a, b) => (b.terminado_em ?? '').localeCompare(a.terminado_em ?? '')) : por(e)
  const lendo = por('lendo'), quero = por('quero'), lidos = ordenado('lido'), aband = por('aband')
  const ano = new Date().getFullYear()
  const doAno = lidos.filter(l => l.terminado_em?.startsWith(String(ano))).length
  const livro = livros.find(l => l.id === aberto)

  const muda = (l: Livro, m: Parameters<typeof alterarLivro>[1]) => rodar(() => alterarLivro(l.id, m))
  const estado = (l: Livro, e: Estado) => rodar(() => alterarLivro(l.id, { estado: e }), undefined, () => dizer({
    texto: `${l.titulo}: ${ESTADOS.find(x => x[0] === e)![1]}`, desfazer: () => muda(l, { estado: l.estado, pagina_atual: l.pagina_atual, nota: l.nota, ...(l.estado === 'lido' ? { terminado_em: l.terminado_em } : {}) }),
    nota: e === 'lido' ? { valor: l.nota, mudar: nota => muda(l, { nota }) } : undefined }))
  const acoesDe = (l: Livro): AcaoCapa[] => l.estado === 'lendo' ? [{ nome: 'Terminei', icone: Check, fn: () => estado(l, 'lido') }] : l.estado === 'lido' ? []
    : [{ nome: 'Começar a ler', icone: BookOpen, fn: () => estado(l, 'lendo') }, { nome: 'Já li', icone: Check, fn: () => estado(l, 'lido') }]
  const cartao = (l: Livro) => <Cartao key={l.id} capa={<CapaLivro l={l} />} titulo={l.titulo} sub={l.autor || '—'} abrir={() => setAberto(l.id)} acoes={acoesDe(l)}
    embaixo={l.estado === 'lido' ? <Notas nota={l.nota} nome={l.titulo} mudar={nota => muda(l, { nota })} /> : undefined} />
  const destaques = (lendo.length ? lendo : quero.slice(0, 1)).map(l => ({
    id: l.id, titulo: l.titulo, rotulo: l.estado === 'lendo' ? 'Lendo agora' : 'Que tal começar este?', arte: { titulo: l.titulo, capa: l.capa, foto: l.foto, desenho: l.desenho }, capa: <CapaLivro l={l} />,
    sub: <>{l.autor}{l.estado === 'lendo' && l.paginas ? ` · página ${l.pagina_atual ?? 0} de ${l.paginas}` : l.paginas ? ` · ${l.paginas} páginas` : ''}</>,
    prog: l.estado === 'lendo' && l.paginas ? progresso(l.pagina_atual, l.paginas) : null,
    acoes: l.estado === 'lendo' ? <><PaginaAtual key={l.pagina_atual ?? 0} l={l} salvar={n => muda(l, { pagina_atual: n })} /><button className="ct-bt v" onClick={() => estado(l, 'lido')}><Check size={17} />Terminei</button></>
      : <><button className="ct-bt" onClick={() => estado(l, 'lendo')}><BookOpen size={17} />Começar a ler</button><button className="ct-bt v" onClick={() => setAberto(l.id)}>Detalhes</button></>,
  }))
  const meus: Meu[] = livros.map(l => ({ id: l.id, titulo: l.titulo, sub: [l.autor, ESTADOS.find(e => e[0] === l.estado)![1]].filter(Boolean).join(' · '), capa: <CapaLivro l={l} /> }))

  return (
    <PaginaCultura titulo="Livros" busca="Buscar ou adicionar" aoBuscar={() => setBuscando(true)} aba={aba} mudar={a => { setAba(a); setTudo(null) }}
      numeros={doAno > 0 && <><b>{doAno}</b> {doAno === 1 ? 'lido' : 'lidos'} em {ano}</>}
      menu={[{ nome: 'Cadastrar à mão', icone: BookOpen, onClick: () => setManual(true) }]}
      abas={[{ id: 'lista', nome: 'Minha lista' }, { id: 'descobrir', nome: 'Descobrir' }]}>
      {aba === 'descobrir' ? <Sugestoes tipo="livro" />
        : tudo ? <VerTudo itens={ordenado(tudo)} estados={ESTADOS.map(([id, n]) => [id, n])} estado={tudo} mudarEstado={e => setTudo(e as Estado)} voltar={() => setTudo(null)} cartao={cartao}
            filtros={{ rotulo: 'Físicos e digitais', opcoes: [['fisico', 'Só físicos'], ['digital', 'Só digitais']], serve: (l, f) => l.formato === f }} />
        : <>
          <Destaque itens={destaques} abrir={setAberto} />
          {!livros.length && <p className="ct-vazio"><b>A estante está vazia.</b> Busque no alto por título, autor ou ISBN, ou veja a aba Descobrir.</p>}
          {quero.length > 0 && <Fileira titulo="Quero ler" n={quero.length} verTudo={() => setTudo('quero')}>{quero.slice(0, 24).map(cartao)}</Fileira>}
          {lidos.length > 0 && <Fileira titulo="Lidos" n={lidos.length} verTudo={() => setTudo('lido')}>{lidos.slice(0, 24).map(cartao)}</Fileira>}
          {citacoes.length > 0 && <Fileira titulo="Citações" n={citacoes.length} classe="cits">{citacoes.map(c => <CartaoCitacao key={c.id} c={c} l={livros.find(x => x.id === c.livro_id)} abrir={() => setAberto(c.livro_id)} />)}</Fileira>}
          <Recolhido titulo="Abandonei" n={aband.length}>{aband.map(cartao)}</Recolhido>
        </>}

      {livro && <DetalheLivro key={livro.id} l={livro} citacoes={citacoes.filter(c => c.livro_id === livro.id)} pessoas={pessoas} recentes={recentesDe(livros)} fechar={() => setAberto(null)} />}
      {buscando && <BuscaLivros livros={livros} meus={meus} abrir={id => { setBuscando(false); setAberto(id) }} fechar={() => setBuscando(false)} manual={() => { setBuscando(false); setManual(true) }} />}
      {manual && <Adicionar fechar={() => setManual(false)} />}
      {recado}
    </PaginaCultura>
  )
}

function PaginaAtual({ l, salvar }: { l: Livro; salvar: (n: number) => void }) {
  const [p, setP] = useState(String(l.pagina_atual ?? ''))
  const n = Number(p)
  return <form onSubmit={e => { e.preventDefault(); if (p.trim() && Number.isFinite(n) && n >= 0) salvar(l.paginas ? Math.min(n, l.paginas) : n) }}>
    <input inputMode="numeric" value={p} onChange={e => setP(e.target.value)} onFocus={e => e.target.select()} aria-label="Página em que estou" placeholder="Página" /><button className="ct-bt">Salvar página</button></form>
}

function CartaoCitacao({ c, l, abrir }: { c: Citacao; l?: Livro; abrir: () => void }) {
  const cor = useCorDe(l ? { titulo: l.titulo, capa: l.capa, foto: l.foto, desenho: l.desenho } : null)
  return <button className="ct-cit" style={cor} onClick={abrir}>{c.texto ? <q>{c.texto}</q> : c.foto && <img src={fotoMundo(c.foto)} alt="Foto da página" loading="lazy" />}<small>{l?.titulo}{c.pagina ? `, p. ${c.pagina}` : ''}</small></button>
}

function BuscaLivros({ livros, meus, abrir, fechar, manual }: { livros: Livro[]; meus: Meu[]; abrir: (id: string) => void; fechar: () => void; manual: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [formato, setFormato] = useState<'fisico' | 'digital'>('fisico')
  const chave = (x: { isbn: string | null; titulo: string; autor: string }) => x.isbn ?? `${x.titulo}|${x.autor}`.toLowerCase()
  const [na, setNa] = useState(() => new Set(livros.map(chave)))
  const guardar = (x: LivroAchado, estado: string) => rodar(async () => {
    const r = await adicionarLivro({ ...x, estado, formato }); if (!r.erro) setNa(v => new Set(v).add(chave(x))); return r
  }, `${x.titulo} entrou na estante.`)
  return <BuscaModal<LivroAchado> titulo="Buscar livro" placeholder="Título, autor ou ISBN" fechar={fechar} meus={meus} abrir={abrir}
    buscar={(q, pagina) => procurarLivro(q, pagina)}
    chave={chave}
    linha={x => <div className="bm-res"><Capa img={x.capa} titulo={x.titulo} forma="l" /><span className="t"><b>{x.titulo}</b><small>{x.autor || '—'}{x.paginas ? ` · ${x.paginas} págs.` : ''}</small></span>
      <span className="acoes">{na.has(chave(x)) ? <span className="bm-bt" aria-disabled>Na estante</span>
        : ([['quero', 'Quero ler'], ['lendo', 'Lendo'], ['lido', 'Lido']] as const).map(([e, n], k) => <button key={e} className={`bm-bt${k === 0 ? ' p' : ''}`} disabled={ocupado} onClick={() => guardar(x, e)}>{n}</button>)}</span></div>}
    rodape={<>
      <span className="bm-fonte">Open Library e Google Books</span>
      <span className="bm-formato">{(['fisico', 'digital'] as const).map(f => <button key={f} className="bm-bt" aria-pressed={formato === f} onClick={() => setFormato(f)}>{f === 'fisico' ? 'Físico' : 'Digital'}</button>)}</span>
      <button className="bm-bt" onClick={manual}>Cadastrar à mão</button></>} />
}

function DetalheLivro({ l, citacoes, pessoas, recentes, fechar }: { l: Livro; citacoes: Citacao[]; pessoas: PessoaMin[]; recentes: string[]; fechar: () => void }) {
  const { rodar } = useRodar()
  const [citando, setCitando] = useState(false), [fim, setFim] = useState(false)
  const muda = (m: Parameters<typeof alterarLivro>[1]) => rodar(() => alterarLivro(l.id, m))
  const estado = (e: Estado) => { muda({ estado: e }); setFim(e === 'lido') }
  const total = () => { const n = Number(prompt('Quantas páginas tem?', String(l.paginas ?? ''))); if (n > 0) muda({ paginas: Math.floor(n) }) }
  return (
    <Painel titulo={l.titulo} arte={{ titulo: l.titulo, capa: l.capa, foto: l.foto, desenho: l.desenho }} capa={<CapaLivro l={l} />} fechar={fechar}
      sub={[l.autor, l.paginas && `${l.paginas} páginas`].filter(Boolean).join(' · ')}
      menu={[{ nome: 'Total de páginas', icone: Hash, onClick: total }, { nome: l.formato === 'fisico' ? 'Marcar como digital' : 'Marcar como físico', icone: BookOpen, onClick: () => muda({ formato: l.formato === 'fisico' ? 'digital' : 'fisico' }) },
        { nome: 'Apagar livro', icone: Trash2, onClick: () => { if (confirm(`Tirar "${l.titulo}" da estante? As citações vão junto.`)) rodar(() => apagarLivro(l.id), 'Tirado.', fechar) } }]}>
      <Linha><BotaoEstado opcoes={ESTADOS} valor={l.estado} mudar={estado} /><Notas nota={l.nota} nome={l.titulo} mudar={nota => muda({ nota })} /></Linha>
      {fim && l.estado === 'lido' ? <Fim titulo="Terminou. Que nota ele leva?" nota={l.nota} nomeNota={l.titulo} darNota={nota => muda({ nota })} fechar={() => setFim(false)} />
        : l.estado === 'lendo' ? <BlocoPagina key={l.pagina_atual ?? 0} l={l} salvar={n => muda({ pagina_atual: n })} terminei={() => estado('lido')} total={total} />
        : l.estado === 'lido' ? null : <Bloco><button className="ct-bt" onClick={() => estado('lendo')}><BookOpen size={17} />Comecei a ler</button></Bloco>}
      <Pessoas pessoas={pessoas} recentes={recentes} indicou={l.indicou_id} para={l.indicado_para} mudar={v => muda({ indicou_id: v.indicou, indicado_para: v.para })} />
      <Comentario valor={l.comentario} salvar={comentario => muda({ comentario })} />
      <Parte titulo="Citações">
        {citacoes.map(c => <div key={c.id} className="cu-cit" style={{ marginBottom: 8, background: 'var(--fundo)' }}>{c.foto && <img src={fotoMundo(c.foto)} alt="" />}{c.texto && <i>“{c.texto}”</i>}<small>{c.pagina ? `p. ${c.pagina} · ` : ''}<button onClick={() => rodar(() => apagarCitacao(c.id))}>apagar</button></small>{c.texto && <ParaMural texto={c.texto} autor={l.titulo} origem="livros" origemId={c.id} />}</div>)}
        {citando ? <NovaCitacao livroId={l.id} fechar={() => setCitando(false)} /> : <button className="pn-mais" style={{ marginLeft: -12 }} onClick={() => setCitando(true)}><Camera size={18} />{citacoes.length ? 'Outra citação' : 'Guardar uma citação'}</button>}
      </Parte>
      <Dobra titulo="Capa"><EscolherFoto rotulo="Trocar a capa" aoEscolher={f => rodar(() => capaDoLivro(l.id, f), 'Capa trocada.')} />{!urlDaCapa(l) && <DesenharCapa l={l} mudar={desenho => muda({ desenho })} />}</Dobra>
    </Painel>
  )
}

/** Página atual: escrever, arrastar ou somar 10. */
function BlocoPagina({ l, salvar, terminei, total }: { l: Livro; salvar: (n: number) => void; terminei: () => void; total: () => void }) {
  const atual = l.pagina_atual ?? 0
  const [p, setP] = useState(String(atual))
  const vai = (v: string | number) => { const n = Math.floor(Number(v)); if (!String(v).trim() || !Number.isFinite(n) || n < 0) return setP(String(atual)); const m = l.paginas ? Math.min(n, l.paginas) : n; setP(String(m)); if (m !== atual) salvar(m) }
  return (
    <Bloco>
      <form className="pn-gd" onSubmit={e => { e.preventDefault(); vai(p) }}><input className="pn-num" inputMode="numeric" value={p} onChange={e => setP(e.target.value)} onFocus={e => e.target.select()} onBlur={() => vai(p)} aria-label="Página atual" />
        {l.paginas ? <b>de {l.paginas} páginas, {progresso(Number(p) || 0, l.paginas)}%</b> : <button type="button" className="pn-lnk" onClick={total}>Quantas páginas tem?</button>}</form>
      {l.paginas ? <input type="range" min={0} max={l.paginas} value={Math.min(Number(p) || 0, l.paginas)} aria-label="Arraste até a página" onChange={e => setP(e.target.value)} onPointerUp={e => vai(e.currentTarget.value)} onKeyUp={e => vai(e.currentTarget.value)} /> : null}
      <div className="pn-bar"><button className="ct-bt" onClick={() => vai(atual + 10)}>+10 páginas</button><button className="ct-bt v" onClick={terminei}><Check size={17} />Terminei</button></div>
    </Bloco>
  )
}

function NovaCitacao({ livroId, fechar }: { livroId: string; fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [foto, setFoto] = useState<string | null>(null)
  const [t, setT] = useState(''), [p, setP] = useState('')
  const [lendo, setLendo] = useState(false)
  return (
    <div className="mu-bloco">
      <div className="mu-chips"><EscolherFoto rotulo={foto ? 'Outra foto' : 'Foto da página'} aoEscolher={setFoto} />
        {foto && <button className="botao secundario" disabled={lendo} onClick={async () => { setLendo(true); const r = await lerTextoDaFoto(foto); setLendo(false); if (r.erro) avisar(r.erro); else { setT(r.texto ?? ''); avisar('Texto lido: confira antes de salvar.') } }}>{lendo ? 'Lendo…' : 'Ler o texto da foto'}</button>}</div>
      {foto && <img src={foto} alt="" style={{ width: '100%', borderRadius: 10, marginTop: 10, maxHeight: 220, objectFit: 'cover' }} />}
      <label className="mu-campo"><span>Citação</span><textarea rows={3} value={t} onChange={e => setT(e.target.value)} /></label>
      <label className="mu-campo"><span>Página</span><input inputMode="numeric" value={p} onChange={e => setP(e.target.value)} /></label>
      <div className="mu-acoes"><button className="botao" disabled={ocupado} onClick={() => rodar(() => salvarCitacao({ livro_id: livroId, texto: t, pagina: Number(p) || null, foto }), 'Citação guardada.', fechar)}>Guardar</button><button className="botao secundario" onClick={fechar}>Cancelar</button></div>
      <p className="cu-credito">"Ler o texto da foto" manda só a foto da página ao Gemini; nada de documentos ou dados pessoais.</p>
    </div>
  )
}

function Adicionar({ fechar }: { fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [m, setM] = useState({ titulo: '', autor: '', paginas: '' })
  const [formato, setFormato] = useState<'fisico' | 'digital'>('fisico')
  return (
    <Dialogo titulo="Cadastrar à mão" fechar={fechar}>
      <div className="mu-chips">{(['fisico', 'digital'] as const).map(f => <button key={f} className="mu-chip" aria-pressed={formato === f} onClick={() => setFormato(f)}>{f === 'fisico' ? 'Físico' : 'Digital'}</button>)}</div>
      <label className="mu-campo"><span>Título</span><input value={m.titulo} onChange={e => setM({ ...m, titulo: e.target.value })} /></label>
      <label className="mu-campo"><span>Autor</span><input value={m.autor} onChange={e => setM({ ...m, autor: e.target.value })} /></label>
      <label className="mu-campo"><span>Páginas</span><input inputMode="numeric" value={m.paginas} onChange={e => setM({ ...m, paginas: e.target.value })} /></label>
      <div className="mu-acoes"><button className="botao" disabled={ocupado || !m.titulo.trim()} onClick={() => rodar(() => adicionarLivro({ isbn: null, titulo: m.titulo, autor: m.autor, capa: null, paginas: Number(m.paginas) || null, estado: 'quero', formato }), 'Entrou na estante.', fechar)}>Salvar em "Quero ler"</button></div>
    </Dialogo>
  )
}

/** Sem capa real: escolher a cor e o estilo da capa desenhada (a lombada usa a mesma cor). */
function DesenharCapa({ l, mudar }: { l: Livro; mudar: (d: { cor: string; estilo: string }) => void }) {
  const d = desenhoDe(l)
  return (
    <div className="mu-bloco">
      <div className="mu-rot">Capa desenhada<small>este livro não tem capa: escolha cor e estilo</small></div>
      <div className="lv-cores">{CORES_CAPA.map(c => <button key={c} aria-label={`Cor ${c}`} aria-pressed={d.cor === c} style={{ background: c }} onClick={() => mudar({ ...d, cor: c })} />)}
        <label className="lv-outra" aria-label="Outra cor"><input type="color" value={d.cor} onChange={e => mudar({ ...d, cor: e.target.value })} /></label></div>
      <div className="lv-estilos">{ESTILOS.map(([e, n]) => <button key={e} aria-pressed={d.estilo === e} onClick={() => mudar({ ...d, estilo: e })}><CapaLivro l={{ ...l, desenho: { cor: d.cor, estilo: e } }} /><small>{n}</small></button>)}</div>
    </div>
  )
}
