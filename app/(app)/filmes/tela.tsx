'use client'
// Filmes e séries no modo sala: o cinema ocupa a tela inteira (tela com a imagem do TMDB; 3D no PC, 2D no iPhone).
// Rótulos na cena (Em cartaz, Quero ver, Já vi, Sugestões, Abandonei) abrem um painel lateral; "/" ou Buscar abre a busca em modal.
import { useEffect, useState } from 'react'
import { Clapperboard, Search, Ticket, Upload } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { SalaModo } from '../sala-modo'
import { BuscaModal } from '../busca-modal'
import { useAoDigitar, useVez } from '../ao-digitar'
import { BotaoNovo, MenuMais } from '../topo'
import { lerLetterboxd, type DoLetterboxd } from '@/lib/cultura'
import { lerZip } from '@/lib/zip'
import type { Detalhe, Resultado } from '@/lib/tmdb'
import { Dialogo, dm, useRodar } from '../mundo-comum'
import { ParaMural } from '../mural/para-mural'
import { Capa, Estados, Estrelas, Indicacao, imagemDe, imagemTmdb, nomeDe, type PessoaMin } from '../cultura-comum'
import { TelaDoCinema, quandoPassa, useCompletarFundos } from './cinema'
import { SemSpoiler } from '../cultura-ia'
import { alterarTitulo, adicionarTitulo, apagarTitulo, buscarNoTmdb, casarLetterboxd, detalhesDoTmdb, importarLetterboxd } from './acoes'
import '../musica/sala.css'
import './sala-vidro.css'

export type Titulo = {
  id: string; tmdb_id: number | null; tipo: 'filme' | 'serie'; titulo: string; ano: number | null; poster: string | null; foto: string | null
  estado: 'quero' | 'vendo' | 'vi' | 'aband'; nota: number | null; comentario: string | null; streaming: string | null; temporada: number | null; episodio: number | null
  proximo_ep: string | null; proximo_ep_info: string | null; visto_em: string | null; indicou_id: string | null; indicado_para: string[]; fundo?: string | null
}
type Aba = 'cartaz' | 'quero' | 'parede' | 'aband'
const ESTADOS: [Titulo['estado'], string, string][] = [['quero', 'Quero ver', '#5b8cff'], ['vendo', 'Vendo', '#d38bff'], ['vi', 'Vi', '#34d27f'], ['aband', 'Abandonei', '#9a9aa2']]
const capaDe = (t: Titulo) => imagemDe(t.foto, imagemTmdb(t.poster))
const diasAte = (d: string, hoje: string) => Math.round((Date.parse(d) - Date.parse(hoje)) / 864e5)

type Painel = 'cartaz' | 'quero' | 'vi' | 'aband' | 'sug'

export function TelaFilmes({ hoje, abrir, novo, abaInicial, titulos, pessoas, tmdb }: { hoje: string; abrir: string | null; novo: boolean; abaInicial: Aba; titulos: Titulo[]; pessoas: PessoaMin[]; tmdb: boolean }) {
  const [painel, setPainel] = useState<Painel | null>(abaInicial === 'cartaz' ? null : abaInicial === 'parede' ? 'vi' : abaInicial)
  const [aberto, setAberto] = useState(abrir)
  const [buscando, setBuscando] = useState(novo)
  const [manual, setManual] = useState(false)
  const [importando, setImportando] = useState(false)
  const [tipo, setTipo] = useState<'todos' | 'filme' | 'serie'>('todos')
  const [sel, setSel] = useState<string | null>(null)
  const [tresD, setTresD] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setTresD(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  useCompletarFundos(titulos)
  const por = (e: Titulo['estado']) => titulos.filter(t => t.estado === e)
  const vendo = por('vendo').sort((a, b) => (a.proximo_ep ?? '9').localeCompare(b.proximo_ep ?? '9'))
  const ano = hoje.slice(0, 4)
  const vistosAno = por('vi').filter(t => t.visto_em?.startsWith(ano)).sort((a, b) => (b.visto_em ?? '').localeCompare(a.visto_em ?? ''))
  const listaDe = (p: Painel | null) => (p === 'quero' ? por('quero') : p === 'vi' ? por('vi').sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0) || (b.visto_em ?? '').localeCompare(a.visto_em ?? '')) : p === 'aband' ? por('aband') : vendo)
    .filter(t => tipo === 'todos' || t.tipo === tipo)
  const lista = listaDe(painel)
  const novosEps = vendo.filter(t => t.proximo_ep && diasAte(t.proximo_ep, hoje) <= 0 && diasAte(t.proximo_ep, hoje) >= -7)
  const proximos = vendo.filter(t => t.proximo_ep && t.proximo_ep >= hoje).slice(0, 4)
  const titulo = titulos.find(t => t.id === aberto)
  const naTelaT = titulos.find(x => x.id === sel) ?? lista[0] ?? vendo[0] ?? null
  const naTela = naTelaT ? { id: naTelaT.id, titulo: naTelaT.titulo, fundo: naTelaT.fundo || null, poster: naTelaT.poster } : null
  const tocar = (id: string) => naTelaT?.id === id ? setAberto(id) : setSel(id)
  const letreiro = { cartaz: 'Em cartaz', quero: 'Próximas sessões', vi: 'Já vi', aband: 'Abandonei', sug: 'Sugestões' }[painel ?? 'cartaz']

  const capas = (xs: Titulo[]) => <div className="sm-capas">{xs.map(t => {
    const novoEp = t.estado === 'vendo' && t.proximo_ep && diasAte(t.proximo_ep, hoje) <= 0 && diasAte(t.proximo_ep, hoje) >= -7
    return <button key={t.id} className={t.id === naTelaT?.id ? 'sel' : ''} onClick={() => tocar(t.id)} title={t.titulo}>
      <Capa img={capaDe(t)} titulo={t.titulo} />
      {novoEp ? <em>Ep. novo</em> : t.estado === 'vi' && t.nota ? <small>{'★'.repeat(t.nota)}</small> : t.estado === 'vendo' && t.tipo === 'serie' ? <em>T{t.temporada ?? 1}·{t.episodio ?? 0}</em> : null}
    </button>
  })}</div>
  const filtroTipo = <div className="sm-filtro" role="group" aria-label="Tipo">{([['todos', 'Tudo'], ['filme', 'Filmes'], ['serie', 'Séries']] as const).map(([id, nome]) =>
    <button key={id} aria-pressed={tipo === id} onClick={() => setTipo(id)}>{nome}</button>)}</div>
  const destaque = naTelaT && lista.some(x => x.id === naTelaT.id) && <div className="sm-destaque">
    <Capa img={capaDe(naTelaT)} titulo={naTelaT.titulo} />
    <div className="t"><small>Na tela do cinema</small><b>{naTelaT.titulo}</b>
      <small>{[naTelaT.tipo === 'serie' ? 'Série' : 'Filme', naTelaT.ano, naTelaT.streaming].filter(Boolean).join(' · ')}</small>
      {naTelaT.estado === 'vendo' && naTelaT.proximo_ep_info && <small>Próximo: {naTelaT.proximo_ep_info}{naTelaT.proximo_ep ? ` · ${dm(naTelaT.proximo_ep)}` : ''}</small>}
      {naTelaT.estado === 'vi' && naTelaT.nota ? <Estrelas nota={naTelaT.nota} /> : null}
      <div className="acoes"><button className="bm-bt p" onClick={() => setAberto(naTelaT.id)}><Ticket size={15} /> Abrir</button></div></div>
  </div>

  return (
    <SalaModo titulo="Filmes" painel={painel} mudar={x => { setPainel(x as Painel | null); setSel(null) }} aoBuscar={() => setBuscando(true)}
      fundo={<div className="fvs-fundo"><TelaDoCinema naTela={naTela} letreiro={letreiro} tresD={tresD} /></div>}
      pontos={[
        { id: 'cartaz', rotulo: 'Em cartaz', n: vendo.length, x: 50, y: 20, alerta: novosEps.length > 0 },
        { id: 'quero', rotulo: 'Quero ver', n: por('quero').length, x: 17, y: 62 },
        { id: 'vi', rotulo: 'Já vi', n: por('vi').length, x: 83, y: 62 },
        { id: 'sug', rotulo: 'Sugestões', x: 50, y: 86 },
        { id: 'aband', rotulo: 'Abandonei', n: por('aband').length, x: 88, y: 88 },
      ]}
      acoes={<><MenuMais itens={[{ nome: 'Cadastrar à mão', icone: Clapperboard, onClick: () => setManual(true) }, { nome: 'Importar do Letterboxd', icone: Upload, onClick: () => setImportando(true) }]} /><BotaoNovo nome="Filme ou série" onClick={() => setBuscando(true)} /></>}>

      {painel === 'cartaz' && <>
        {destaque}
        {novosEps.length + proximos.length > 0 && <><h3 className="sm-sec">Episódios</h3>
          {[...novosEps, ...proximos.filter(x => !novosEps.includes(x))].map(t => <button key={t.id} className="sm-linha" onClick={() => setAberto(t.id)}>
            <Capa img={capaDe(t)} titulo={t.titulo} /><span className="t"><b>{t.titulo}</b><small>{t.proximo_ep_info ?? 'Episódio novo'}{t.streaming ? ` · ${t.streaming}` : ''}</small></span>
            <em>{(n => n < 0 ? 'saiu' : n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)(diasAte(t.proximo_ep!, hoje))}</em></button>)}</>}
        <h3 className="sm-sec">Vendo</h3>
        {lista.length ? capas(lista) : <p className="sm-vazio">Nada em cartaz. Marque um filme ou série como “Vendo”.</p>}
      </>}
      {(painel === 'quero' || painel === 'vi' || painel === 'aband') && <>
        {destaque}
        {filtroTipo}
        {lista.length ? capas(lista) : <p className="sm-vazio">{titulos.length ? 'Nada aqui.' : 'Use “Buscar” para achar no TMDB, ou importe o Letterboxd pelo menu.'}</p>}
        {painel === 'vi' && vistosAno.length > 0 && <><h3 className="sm-sec">Vistos em {ano} · {vistosAno.length}</h3>
          {vistosAno.slice(0, 60).map(x => <button key={x.id} className="sm-linha" onClick={() => setAberto(x.id)}>
            <Capa img={capaDe(x)} titulo={x.titulo} /><span className="t"><b>{x.titulo}</b><small>{x.visto_em ? dm(x.visto_em) : quandoPassa(x, hoje)}</small></span><em>{x.nota ? `${x.nota}★` : ''}</em></button>)}</>}
      </>}
      {painel === 'sug' && <Sugestoes tipo="filme" />}
      <p className="sm-credito">Dados de filmes e séries: TMDB. Onde assistir: JustWatch. Este produto usa a API do TMDB, mas não é endossado nem certificado por ele.</p>

      {titulo && <DetalheTitulo key={titulo.id} t={titulo} pessoas={pessoas} hoje={hoje} tmdb={tmdb} fechar={() => setAberto(null)} />}
      {buscando && <BuscaFilmes tmdb={tmdb} titulos={titulos} fechar={() => setBuscando(false)} manual={() => { setBuscando(false); setManual(true) }} />}
      {manual && <Adicionar tmdb={false} fechar={() => setManual(false)} aoImportar={() => { setManual(false); setImportando(true) }} />}
      {importando && <ImportarLetterboxd fechar={() => setImportando(false)} />}
    </SalaModo>
  )
}

function BuscaFilmes({ tmdb, titulos, fechar, manual }: { tmdb: boolean; titulos: Titulo[]; fechar: () => void; manual: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [na, setNa] = useState(() => new Set(titulos.map(t => `${t.tipo}${t.tmdb_id}`)))
  const por = (r: Resultado, estado: string) => rodar(async () => {
    const x = await adicionarTitulo({ tmdb_id: r.id, tipo: r.tipo, titulo: r.titulo, ano: r.ano, poster: r.poster, fundo: r.fundo, estado })
    if (!x.erro) setNa(v => new Set(v).add(`${r.tipo}${r.id}`))
    return x
  }, `${r.titulo} entrou na lista.`)
  return <BuscaModal<Resultado> titulo="Buscar filme ou série" placeholder="Nome do filme ou da série" fechar={fechar}
    dica={tmdb ? 'Comece a escrever: os resultados do TMDB aparecem sozinhos.' : 'A busca do TMDB não está ligada no servidor. Cadastre à mão.'}
    filtros={[['todos', 'Tudo'], ['filme', 'Filmes'], ['serie', 'Séries']]}
    buscar={async (q, pagina, f) => { const r = await buscarNoTmdb(q, pagina); return { ...r, achados: (r.achados ?? []).filter(x => f === 'todos' || x.tipo === f) } }}
    chave={r => `${r.tipo}${r.id}`}
    linha={r => <div className="bm-res"><Capa img={imagemTmdb(r.poster, 'w92')} titulo={r.titulo} /><span className="t"><b>{r.titulo}</b><small>{r.ano ?? '—'} · {r.tipo === 'serie' ? 'Série' : 'Filme'}</small></span>
      <span className="acoes">{na.has(`${r.tipo}${r.id}`) ? <span className="bm-bt" aria-disabled>Na lista</span>
        : ([['quero', 'Quero ver'], ['vendo', 'Vendo'], ['vi', 'Vi']] as const).map(([e, n], k) => <button key={e} className={`bm-bt${k === 0 ? ' p' : ''}`} disabled={ocupado} onClick={() => por(r, e)}>{n}</button>)}</span></div>}
    rodape={<button className="bm-bt" onClick={manual}>Cadastrar à mão</button>} />
}

function DetalheTitulo({ t, pessoas, hoje, tmdb, fechar }: { t: Titulo; pessoas: PessoaMin[]; hoje: string; tmdb: boolean; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [d, setD] = useState<Detalhe | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [comentario, setComentario] = useState(t.comentario ?? '')
  useEffect(() => { if (tmdb && t.tmdb_id) detalhesDoTmdb(t.tipo, t.tmdb_id).then(r => r.erro ? setAviso(r.erro) : setD(r.d ?? null)) }, [tmdb, t.tmdb_id, t.tipo])
  const muda = (m: Parameters<typeof alterarTitulo>[1]) => rodar(() => alterarTitulo(t.id, m))
  const temp = d?.temporadas.find(x => x.numero === (t.temporada ?? 1))
  const eps = temp?.episodios ?? 0
  return (
    <Dialogo titulo={t.titulo} fechar={fechar}>
      {t.tipo === 'serie' && t.estado === 'vendo' && (t.temporada || t.episodio) ? <SemSpoiler titulo={t.titulo} ate={`temporada ${t.temporada ?? 1}, episódio ${t.episodio ?? 0}`} /> : null}
      <div className="cu-det">
        <Capa img={capaDe(t)} titulo={t.titulo} sub={String(t.ano ?? '')} />
        <div>
          <h3>{t.titulo}</h3><p>{[t.ano, t.tipo === 'serie' ? 'Série' : 'Filme', nomeDe(pessoas, t.indicou_id) && `indicado por ${nomeDe(pessoas, t.indicou_id)}`].filter(Boolean).join(' · ')}</p>
          <div className="cu-rot">Estado</div>
          <Estados opcoes={ESTADOS} valor={t.estado} aoMudar={estado => muda({ estado })} />
          <div className="cu-rot">Nota</div>
          <Estrelas nota={t.nota} aoMudar={nota => muda({ nota })} />
        </div>
      </div>
      {t.tipo === 'serie' && t.estado !== 'quero' && <div className="mu-bloco">
        <div className="mu-rot">Onde parei<small>temporada {t.temporada ?? 1}, episódio {t.episodio ?? 0}{eps ? ` de ${eps}` : ''}</small></div>
        {eps > 0 && <div className="cu-eps">{Array.from({ length: eps }, (_, i) => <button key={i} className={i + 1 <= (t.episodio ?? 0) ? 'v' : i === (t.episodio ?? 0) ? 'n' : ''} onClick={() => muda({ episodio: i + 1 === t.episodio ? i : i + 1 })}>{i + 1}</button>)}</div>}
        <div className="mu-acoes">
          <button className="botao secundario" onClick={() => muda({ temporada: Math.max(1, (t.temporada ?? 1) - 1), episodio: 0 })}>− temporada</button>
          <button className="botao secundario" onClick={() => muda({ temporada: (t.temporada ?? 1) + 1, episodio: 0 })}>+ temporada</button>
          <button className="botao" disabled={ocupado} onClick={() => muda({ episodio: (t.episodio ?? 0) + 1 })}>Vi o próximo</button>
        </div>
        {t.proximo_ep && t.proximo_ep >= hoje && <p className="mu-suave" style={{ marginTop: 10 }}>Próximo episódio: {dm(t.proximo_ep)}{t.proximo_ep_info ? ` · ${t.proximo_ep_info}` : ''}. Aviso no iPhone às 9h do dia.</p>}
      </div>}
      <label className="mu-campo"><span>Comentário</span><textarea rows={3} value={comentario} onChange={e => setComentario(e.target.value)} onBlur={() => comentario !== (t.comentario ?? '') && muda({ comentario })} /></label>
      <label className="mu-campo"><span>Streaming</span><input defaultValue={t.streaming ?? ''} placeholder="Max, Netflix, Prime Video, Stremio…" onBlur={e => e.target.value !== (t.streaming ?? '') && muda({ streaming: e.target.value })} /></label>
      {(d?.provedores.length ?? 0) > 0 && <><div className="cu-rot">Disponível agora no Brasil</div><div className="mu-chips">{d!.provedores.map(p => <button key={p} className="mu-chip" onClick={() => muda({ streaming: p })}>{p}</button>)}</div></>}
      {d?.sinopse && <><div className="cu-rot">Sinopse</div><p className="mu-suave">{d.sinopse}</p></>}
      <ParaMural autor={t.titulo} origem="filmes" origemId={t.id} rotulo="Frase para o mural" />
      {(d?.elenco.length ?? 0) > 0 && <><div className="cu-rot">Elenco</div><p className="mu-suave">{d!.elenco.join(', ')}</p></>}
      {aviso && <p className="mu-suave">{aviso}</p>}
      <div className="mu-bloco"><Indicacao pessoas={pessoas} indicou={t.indicou_id} para={t.indicado_para} aoMudar={v => muda({ indicou_id: v.indicou, indicado_para: v.para })} /></div>
      {t.tmdb_id && <p className="cu-credito">TMDB · onde assistir: JustWatch</p>}
      <div className="mu-acoes"><button className="botao secundario" onClick={() => confirm(`Tirar "${t.titulo}" da lista?`) && rodar(() => apagarTitulo(t.id), 'Tirado da lista.', fechar)}>Apagar</button></div>
    </Dialogo>
  )
}

function Adicionar({ tmdb, fechar, aoImportar }: { tmdb: boolean; fechar: () => void; aoImportar: () => void }) {
  return <Dialogo titulo="Adicionar filme ou série" fechar={fechar}><PainelAdicionar tmdb={tmdb} fechar={fechar} aoImportar={aoImportar} /></Dialogo>
}

function PainelAdicionar({ tmdb, fechar, aoImportar }: { tmdb: boolean; fechar?: () => void; aoImportar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [q, setQ] = useState('')
  const [achados, setAchados] = useState<Resultado[]>([])
  const [manual, setManual] = useState(!tmdb)
  const [tipoM, setTipoM] = useState<'filme' | 'serie'>('filme')
  const vez = useVez()
  const procurar = async (auto = false) => { const vale = vez(); const r = await buscarNoTmdb(q); if (!vale()) return; if (r.erro) { if (!auto) { avisar(r.erro); setManual(true) } } else setAchados(r.achados ?? []) }
  useAoDigitar(q, () => procurar(true))
  const por = (r: Resultado, estado: string) => rodar(() => adicionarTitulo({ tmdb_id: r.id, tipo: r.tipo, titulo: r.titulo, ano: r.ano, poster: r.poster, fundo: r.fundo, estado }), `${r.titulo} entrou na lista.`)
  return (
    <div>
      {!manual ? <>
        <form onSubmit={e => { e.preventDefault(); void procurar() }} style={{ display: 'flex', gap: 8 }}>
          <label className="cu-busca" style={{ flex: 1 }}><Search size={16} /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar no TMDB" aria-label="Buscar no TMDB" /></label><button className="botao">Buscar</button></form>
        <div className="mu-bloco">{!achados.length ? <p className="mu-suave">Escreva o nome e toque em Buscar.</p> : achados.map(r => (
          <div key={`${r.tipo}${r.id}`} className="cu-res"><Capa img={imagemTmdb(r.poster, 'w92')} titulo={r.titulo} /><span><b>{r.titulo}</b><small>{r.ano ?? '—'} · {r.tipo === 'serie' ? 'Série' : 'Filme'}</small></span>
            <span className="mu-chips">{([['quero', 'Quero ver'], ['vendo', 'Vendo'], ['vi', 'Vi']] as const).map(([e, n]) => <button key={e} className="mu-chip" disabled={ocupado} onClick={() => por(r, e)}>{n}</button>)}</span></div>))}</div>
      </> : <ManualTitulo tipo={tipoM} setTipo={setTipoM} fechar={fechar} />}
      <div className="mu-acoes">
        <button className="botao secundario" onClick={() => setManual(!manual)}>{manual && tmdb ? 'Buscar no TMDB' : 'Cadastrar à mão'}</button>
        <button className="botao secundario" onClick={aoImportar}><Upload size={16} /> Importar do Letterboxd</button>
      </div>
      {!tmdb && <p className="mu-suave">A busca de filmes ainda não está ligada. Por enquanto, cadastre à mão.</p>}
    </div>
  )
}
function ManualTitulo({ tipo, setTipo, fechar }: { tipo: 'filme' | 'serie'; setTipo: (t: 'filme' | 'serie') => void; fechar?: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [nome, setNome] = useState(''), [ano, setAno] = useState(''), [estado, setEstado] = useState('quero')
  return <div className="mu-bloco">
    <div className="mu-chips">{(['filme', 'serie'] as const).map(t => <button key={t} className="mu-chip" aria-pressed={tipo === t} onClick={() => setTipo(t)}>{t === 'serie' ? 'Série' : 'Filme'}</button>)}</div>
    <label className="mu-campo"><span>Título</span><input value={nome} onChange={e => setNome(e.target.value)} /></label>
    <label className="mu-campo"><span>Ano</span><input inputMode="numeric" value={ano} onChange={e => setAno(e.target.value)} /></label>
    <div className="cu-rot">Estado</div><Estados opcoes={ESTADOS} valor={estado as Titulo['estado']} aoMudar={setEstado} />
    <div className="mu-acoes"><button className="botao" disabled={ocupado || !nome.trim()} onClick={() => rodar(() => adicionarTitulo({ tmdb_id: null, tipo, titulo: nome, ano: Number(ano) || null, poster: null, estado }), 'Entrou na lista.', fechar)}>Salvar</button></div>
  </div>
}

type Linha = { f: DoLetterboxd; par: Resultado | null | undefined }
function ImportarLetterboxd({ fechar }: { fechar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [feito, setFeito] = useState(0)
  const [casando, setCasando] = useState(false)
  const ler = async (arquivos: FileList) => {
    try {
      const textos: Record<string, string> = {}
      for (const a of Array.from(arquivos)) {
        if (/\.zip$/i.test(a.name)) { for (const [nome, bytes] of Object.entries(await lerZip(await a.arrayBuffer()))) if (/\.csv$/i.test(nome)) textos[nome] = new TextDecoder().decode(bytes) }
        else textos[a.name] = await a.text()
      }
      const filmes = lerLetterboxd(textos)
      if (!filmes.length) return avisar('Não achei filmes. Escolha o .zip da exportação (ou watched.csv, ratings.csv, watchlist.csv).')
      setLinhas(filmes.map(f => ({ f, par: undefined }))); setFeito(0)
    } catch (e) { avisar((e as Error).message) }
  }
  const casar = async () => {
    setCasando(true)
    const todas = [...linhas]
    for (let i = 0; i < todas.length; i += 15) {
      const r = await casarLetterboxd(todas.slice(i, i + 15).map(l => ({ nome: l.f.nome, ano: l.f.ano })))
      if (r.erro) { avisar(r.erro); break }
      r.pares!.forEach((p, j) => { todas[i + j] = { ...todas[i + j], par: p } })
      setLinhas([...todas]); setFeito(Math.min(todas.length, i + 15))
    }
    setCasando(false)
  }
  const certos = linhas.filter(l => l.par)
  const gravar = async () => {
    for (let i = 0; i < certos.length; i += 100) {
      const r = await importarLetterboxd(certos.slice(i, i + 100).map(l => ({ tmdb_id: l.par!.id, titulo: l.par!.titulo, ano: l.par!.ano, poster: l.par!.poster, estado: l.f.estado, nota: l.f.nota, visto_em: l.f.visto_em, comentario: l.f.comentario })))
      if (r.erro) return avisar(r.erro)
    }
    avisar(`${certos.length} filmes processados (os que já estavam na lista não mudaram).`); fechar()
  }
  return (
    <Dialogo titulo="Importar do Letterboxd" fechar={fechar}>
      <p className="mu-suave">No Letterboxd: Settings › Data › Export your data. Escolha o .zip aqui (ou os CSVs soltos). O arquivo é lido no seu aparelho; só nome e ano de cada filme vão ao TMDB para achar o pôster.</p>
      <label className="botao secundario mu-foto-btn"><Upload size={16} /> Escolher arquivo<input type="file" accept=".zip,.csv" multiple onChange={e => e.target.files?.length && void ler(e.target.files)} /></label>
      {linhas.length > 0 && <div className="mu-bloco">
        <div className="mu-rot">{linhas.length} filmes no arquivo<small>{feito ? `${feito} conferidos · ${certos.length} com par` : 'ainda sem par no TMDB'}</small></div>
        {feito < linhas.length ? <button className="botao" disabled={casando || ocupado} onClick={() => void casar()}>{casando ? `Conferindo… ${feito}/${linhas.length}` : 'Casar com o TMDB'}</button>
          : <button className="botao" disabled={ocupado || !certos.length} onClick={() => rodar(async () => { await gravar(); return {} })}>Importar {certos.length}</button>}
        {feito >= linhas.length && linhas.length > certos.length && <p className="mu-suave" style={{ marginTop: 10 }}>{linhas.length - certos.length} sem par exato (título ou ano diferente) ficam de fora; cadastre à mão se quiser.</p>}
        <div style={{ maxHeight: 260, overflow: 'auto', marginTop: 8 }}>{linhas.slice(0, 80).map((l, i) => <div key={i} className="mu-linha"><span className="meio"><b>{l.f.nome}</b><small>{l.f.ano ?? '—'} · {l.f.estado === 'vi' ? `visto${l.f.nota ? ` · ${l.f.nota}★` : ''}` : 'quero ver'}</small></span><small>{l.par === undefined ? '' : l.par ? '✓' : 'sem par'}</small></div>)}</div>
      </div>}
    </Dialogo>
  )
}

