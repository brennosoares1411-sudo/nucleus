'use client'
// Filmes e séries (fase 12): a sala de cinema é o fundo da página inteira (tela com a imagem do TMDB, cortina ao trocar;
// 3D no PC, 2D no iPhone) e as funções ficam por cima, em vidro, como na Música.
// Modos: Sala (abas, pôsteres, em cartaz na tela, episódio novo e bilheteria), Sugestões e Buscar.
import { useEffect, useState } from 'react'
import { CalendarClock, Clapperboard, Search, Sparkles, Ticket, Upload } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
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
import '../jogos/sala-vidro.css'
import '../livros/sala-vidro.css'
import './sala-vidro.css'

export type Titulo = {
  id: string; tmdb_id: number | null; tipo: 'filme' | 'serie'; titulo: string; ano: number | null; poster: string | null; foto: string | null
  estado: 'quero' | 'vendo' | 'vi' | 'aband'; nota: number | null; comentario: string | null; streaming: string | null; temporada: number | null; episodio: number | null
  proximo_ep: string | null; proximo_ep_info: string | null; visto_em: string | null; indicou_id: string | null; indicado_para: string[]; fundo?: string | null
}
type Aba = 'cartaz' | 'quero' | 'parede' | 'aband'
type Modo = 'sala' | 'sug' | 'busca'
const ESTADOS: [Titulo['estado'], string, string][] = [['quero', 'Quero ver', '#5b8cff'], ['vendo', 'Vendo', '#d38bff'], ['vi', 'Vi', '#34d27f'], ['aband', 'Abandonei', '#9a9aa2']]
const NOME_ESTADO = Object.fromEntries(ESTADOS.map(([id, n]) => [id, n]))
const capaDe = (t: Titulo) => imagemDe(t.foto, imagemTmdb(t.poster))
const diasAte = (d: string, hoje: string) => Math.round((Date.parse(d) - Date.parse(hoje)) / 864e5)

export function TelaFilmes({ hoje, abrir, novo, abaInicial, titulos, pessoas, tmdb }: { hoje: string; abrir: string | null; novo: boolean; abaInicial: Aba; titulos: Titulo[]; pessoas: PessoaMin[]; tmdb: boolean }) {
  const [modo, setModo] = useState<Modo>('sala')
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [aberto, setAberto] = useState(abrir)
  const [criando, setCriando] = useState(novo)
  const [importando, setImportando] = useState(false)
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState<'todos' | 'filme' | 'serie'>('todos')
  const [sel, setSel] = useState<string | null>(null)
  const [tresD, setTresD] = useState(false)
  useEffect(() => { const m = matchMedia('(pointer: fine) and (min-width: 900px)'); const f = () => setTresD(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  useCompletarFundos(titulos)
  const por = (e: Titulo['estado']) => titulos.filter(t => t.estado === e)
  const vendo = por('vendo').sort((a, b) => (a.proximo_ep ?? '9').localeCompare(b.proximo_ep ?? '9'))
  const lista = (aba === 'cartaz' ? vendo : aba === 'quero' ? por('quero') : aba === 'parede' ? por('vi').sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0) || (b.visto_em ?? '').localeCompare(a.visto_em ?? '')) : por('aband'))
    .filter(t => (tipo === 'todos' || t.tipo === tipo) && (!busca || t.titulo.toLowerCase().includes(busca.toLowerCase())))
  const proximos = vendo.filter(t => t.proximo_ep && t.proximo_ep >= hoje).slice(0, 3)
  const titulo = titulos.find(t => t.id === aberto)
  const ano = hoje.slice(0, 4)
  const vistosAno = por('vi').filter(t => t.visto_em?.startsWith(ano)).sort((a, b) => (b.visto_em ?? '').localeCompare(a.visto_em ?? ''))
  const nomes = { cartaz: 'Em cartaz', quero: 'Próximas sessões', parede: 'Já vi', aband: 'Abandonei' }
  const naTelaT = lista.find(x => x.id === sel) ?? lista[0] ?? null
  const naTela = naTelaT ? { id: naTelaT.id, titulo: naTelaT.titulo, fundo: naTelaT.fundo || null, poster: naTelaT.poster } : null
  const tocar = (id: string) => naTelaT?.id === id ? setAberto(id) : setSel(id)

  return (
    <main className={`ms ms-${modo} fvs`} style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <div className="ms-fundo fvs-fundo">
        <TelaDoCinema naTela={naTela} letreiro={nomes[aba]} tresD={tresD} />
        <div className={`ms-sombra${modo === 'sala' ? '' : ' forte'}`} />
      </div>

      <div className="ms-cima">
        <header className="ms-cab">
          <div>
            <h1 className="titulo ms-tit">Filmes</h1>
            <nav className="ms-modos" aria-label="Modos">
              {([['sala', 'Sala', Clapperboard], ['sug', 'Sugestões', Sparkles], ['busca', 'Buscar', Search]] as const).map(([id, nome, I]) =>
                <button key={id} aria-pressed={modo === id} onClick={() => setModo(id)}><I size={17} />{nome}</button>)}
            </nav>
          </div>
          <div className="ms-placar">
            <span><b>{por('quero').length}</b>quero ver</span>
            <span><b>{vendo.length}</b>vendo</span>
            <span><b>{vistosAno.length}</b>vistos em {ano}</span>
          </div>
          <div className="ms-acoes"><MenuMais itens={[{ nome: 'Importar do Letterboxd', icone: Upload, onClick: () => setImportando(true) }]} /><BotaoNovo nome="Filme ou série" onClick={() => setCriando(true)} /></div>
        </header>

        {modo === 'sala' && <div className="ms-grade">
          <section className="ms-vidro ms-esq">
            <div className="ms-abas">{([['cartaz', 'Em cartaz', vendo.length], ['quero', 'Quero ver', por('quero').length], ['parede', 'Vi', por('vi').length], ['aband', 'Abandonei', por('aband').length]] as const).map(([id, nome, n]) =>
              <button key={id} aria-pressed={aba === id} onClick={() => { setAba(id); setSel(null) }}>{nome} <b className="jv-n">{n}</b></button>)}</div>
            <div className="ms-abas jv-plat">{([['todos', 'Tudo'], ['filme', 'Filmes'], ['serie', 'Séries']] as const).map(([id, nome]) => <button key={id} aria-pressed={tipo === id} onClick={() => setTipo(id)}>{nome}</button>)}</div>
            <label className="ms-q jv-q"><Search size={14} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar na lista" aria-label="Buscar na lista" /></label>
            <div className="ms-rolar">
              {!lista.length && <p className="ms-suave">{titulos.length ? 'Nada aqui.' : '“+ Filme ou série” ou “Buscar”: procure no TMDB, ou importe o histórico do Letterboxd pelo menu.'}</p>}
              <div className="ms-capas">{lista.map(t => {
                const novoEp = t.estado === 'vendo' && t.proximo_ep && diasAte(t.proximo_ep, hoje) <= 0 && diasAte(t.proximo_ep, hoje) >= -7
                return <button key={t.id} className={t.id === naTelaT?.id ? 'sel' : ''} onClick={() => tocar(t.id)} title={t.titulo}>
                  <Capa img={capaDe(t)} titulo={t.titulo} />
                  {novoEp ? <em>Ep. novo</em> : t.estado === 'vi' && t.nota ? <small>{'★'.repeat(t.nota)}</small> : t.estado === 'vendo' && t.tipo === 'serie' ? <em>T{t.temporada ?? 1}·{t.episodio ?? 0}</em> : null}
                </button>
              })}</div>
            </div>
          </section>

          <div className="ms-meio">
            {naTelaT && <div className="ms-vidro lvs-sel fvs-sel" key={naTelaT.id}>
              <span className="lvs-capa"><Capa img={capaDe(naTelaT)} titulo={naTelaT.titulo} /></span>
              <span className="ms-pt"><small>Em cartaz na sua tela</small><b>{naTelaT.titulo}</b>
                <small>{[naTelaT.tipo === 'serie' ? 'Série' : 'Filme', naTelaT.ano, NOME_ESTADO[naTelaT.estado], naTelaT.streaming].filter(Boolean).join(' · ')}</small>
                {naTelaT.estado === 'vendo' && naTelaT.proximo_ep_info && <small>Próximo: {naTelaT.proximo_ep_info}{naTelaT.proximo_ep ? ` · ${dm(naTelaT.proximo_ep)}` : ''}</small>}
                {naTelaT.estado === 'vi' && naTelaT.nota ? <Estrelas nota={naTelaT.nota} /> : null}</span>
              <button className="botao" onClick={() => setAberto(naTelaT.id)}><Ticket size={16} /> Abrir</button>
            </div>}
          </div>

          <div className="ms-dir">
            {proximos.length > 0 && <section className="ms-vidro">
              <div className="ms-col-cab"><CalendarClock size={18} /><h2 className="titulo">Episódio novo</h2></div>
              {proximos.map(t => <button key={t.id} className="fvs-ep" onClick={() => setAberto(t.id)}>
                <span className="d"><b>{Number(t.proximo_ep!.slice(8))}</b><small>{dm(t.proximo_ep!).split(' ')[1]}</small></span>
                <span className="ms-tx"><b>{t.titulo}</b><small>{t.proximo_ep_info ?? 'Episódio novo'}{t.streaming ? ` · ${t.streaming}` : ''}</small></span>
                <em>{(n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)(diasAte(t.proximo_ep!, hoje))}</em>
              </button>)}
            </section>}
            <section className="ms-vidro ms-col fvs-bil">
              <div className="ms-col-cab"><Ticket size={18} /><h2 className="titulo">Bilheteria</h2><small className="lvs-tot">{vistosAno.length} em {ano}</small></div>
              <div className="ms-rolar">
                {!vistosAno.length && <p className="ms-suave">Nenhum visto este ano ainda.</p>}
                <ol>{vistosAno.slice(0, 80).map(x => <li key={x.id}><button onClick={() => setAberto(x.id)}>
                  <span className="h">{x.visto_em ? dm(x.visto_em) : quandoPassa(x, hoje)}</span><span className="n">{x.titulo}</span><span className="tp">{x.nota ? `${x.nota}★` : x.tipo === 'serie' ? 'SÉR' : 'FIL'}</span>
                </button></li>)}</ol>
              </div>
            </section>
          </div>
        </div>}

        {modo === 'sug' && <section className="ms-vidro ms-central"><Sugestoes tipo="filme" /></section>}
        {modo === 'busca' && <section className="ms-vidro ms-central"><PainelAdicionar tmdb={tmdb} aoImportar={() => setImportando(true)} /></section>}
        <p className="cu-credito jv-cred">Dados de filmes e séries: TMDB. Onde assistir: JustWatch. Este produto usa a API do TMDB, mas não é endossado nem certificado por ele.</p>
      </div>

      {titulo && <DetalheTitulo key={titulo.id} t={titulo} pessoas={pessoas} hoje={hoje} tmdb={tmdb} fechar={() => setAberto(null)} />}
      {criando && <Adicionar tmdb={tmdb} fechar={() => setCriando(false)} aoImportar={() => { setCriando(false); setImportando(true) }} />}
      {importando && <ImportarLetterboxd fechar={() => setImportando(false)} />}
    </main>
  )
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

