'use client'
// Filmes e séries: sala de cinema no alto (tela com o fundo do TMDB, cortina, letreiro e bilheteria com a lista da aba)
// e, embaixo, a parede de pôsteres. Abas: Em cartaz, Quero ver, Vi, Abandonei.
import { useEffect, useState } from 'react'
import { Clapperboard, Search, Sparkles, Upload } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import { lerLetterboxd, type DoLetterboxd } from '@/lib/cultura'
import { lerZip } from '@/lib/zip'
import type { Detalhe, Resultado } from '@/lib/tmdb'
import { Dialogo, dm, useRodar } from '../mundo-comum'
import { Capa, Estados, Estrelas, Indicacao, imagemDe, imagemTmdb, nomeDe, type PessoaMin } from '../cultura-comum'
import { Cinema } from './cinema'
import { Ingresso, SemSpoiler } from '../cultura-ia'
import { alterarTitulo, adicionarTitulo, apagarTitulo, buscarNoTmdb, casarLetterboxd, detalhesDoTmdb, importarLetterboxd } from './acoes'

export type Titulo = {
  id: string; tmdb_id: number | null; tipo: 'filme' | 'serie'; titulo: string; ano: number | null; poster: string | null; foto: string | null
  estado: 'quero' | 'vendo' | 'vi' | 'aband'; nota: number | null; comentario: string | null; streaming: string | null; temporada: number | null; episodio: number | null
  proximo_ep: string | null; proximo_ep_info: string | null; visto_em: string | null; indicou_id: string | null; indicado_para: string[]; fundo?: string | null
}
type Aba = 'cartaz' | 'quero' | 'parede' | 'aband'
const ESTADOS: [Titulo['estado'], string, string][] = [['quero', 'Quero ver', '#5b8cff'], ['vendo', 'Vendo', '#d38bff'], ['vi', 'Vi', '#34d27f'], ['aband', 'Abandonei', '#9a9aa2']]
const COR = Object.fromEntries(ESTADOS.map(([id, , c]) => [id, c]))
const capaDe = (t: Titulo) => imagemDe(t.foto, imagemTmdb(t.poster))
const diasAte = (d: string, hoje: string) => Math.round((Date.parse(d) - Date.parse(hoje)) / 864e5)

export function TelaFilmes({ hoje, abrir, novo, abaInicial, titulos, pessoas, tmdb }: { hoje: string; abrir: string | null; novo: boolean; abaInicial: Aba; titulos: Titulo[]; pessoas: PessoaMin[]; tmdb: boolean }) {
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [aberto, setAberto] = useState(abrir)
  const [criando, setCriando] = useState(novo)
  const [importando, setImportando] = useState(false)
  const [sug, setSug] = useState(false)
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState<'todos' | 'filme' | 'serie'>('todos')
  const por = (e: Titulo['estado']) => titulos.filter(t => t.estado === e)
  const vendo = por('vendo').sort((a, b) => (a.proximo_ep ?? '9').localeCompare(b.proximo_ep ?? '9'))
  const lista = (aba === 'cartaz' ? vendo : aba === 'quero' ? por('quero') : aba === 'parede' ? por('vi').sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0) || (b.visto_em ?? '').localeCompare(a.visto_em ?? '')) : por('aband'))
    .filter(t => (tipo === 'todos' || t.tipo === tipo) && (!busca || t.titulo.toLowerCase().includes(busca.toLowerCase())))
  const proximo = vendo.find(t => t.proximo_ep && t.proximo_ep >= hoje)
  const titulo = titulos.find(t => t.id === aberto)
  const nomes = { cartaz: 'Em cartaz', quero: 'Próximas sessões', parede: 'Já vi', aband: 'Abandonei' }
  const sub = { cartaz: `${vendo.length} em andamento`, quero: `${por('quero').length} na fila`, parede: `${por('vi').length} vistos · melhores primeiro`, aband: 'sem culpa' }

  return (
    <main style={{ '--cor': 'var(--cultura)' } as React.CSSProperties}>
      <Topo icone={Clapperboard} titulo="Filmes e séries" resumo={sub[aba]}
        acoes={<><MenuMais itens={[{ nome: 'Importar do Letterboxd', icone: Upload, onClick: () => setImportando(true) }]} /><button className="btn-hoje topo-novo" onClick={() => setSug(true)} aria-label="Sugestões"><Sparkles size={16} /><span>Sugestões</span></button><BotaoNovo nome="Filme ou série" onClick={() => setCriando(true)} /></>}
        aba={aba} mudar={setAba} abas={[{ id: 'cartaz', nome: 'Em cartaz', n: vendo.length }, { id: 'quero', nome: 'Quero ver', n: por('quero').length }, { id: 'parede', nome: 'Vi', n: por('vi').length }, { id: 'aband', nome: 'Abandonei', n: por('aband').length || null }]} />

      {aba === 'cartaz' && proximo && <div className="cu-aviso-ep">
        <div className="dia">{Number(proximo.proximo_ep!.slice(8))}<small>{dm(proximo.proximo_ep!).split(' ')[1]}</small></div>
        <div><b>{proximo.titulo}</b><span>{proximo.proximo_ep_info ?? 'Episódio novo'}{proximo.streaming ? ` · ${proximo.streaming}` : ''}</span></div>
        <span className="chip">{(n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)(diasAte(proximo.proximo_ep!, hoje))}</span>
      </div>}

      <div className="cu-barra-l">
        <div className="mu-filtros" style={{ margin: 0 }}>{([['todos', 'Tudo'], ['filme', 'Filmes'], ['serie', 'Séries']] as const).map(([id, nome]) => <button key={id} className="mu-filtro" aria-pressed={tipo === id} onClick={() => setTipo(id)}>{nome}</button>)}</div>
        <label className="cu-busca"><Search size={16} /><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar na lista" aria-label="Buscar na lista" /></label>
      </div>

      {aba === 'parede' && lista.length > 0 && <div className="fila-peca" aria-label="Ingressos">{lista.slice(0, 30).map(t => <Ingresso key={t.id} titulo={t.titulo} data={t.visto_em} nota={t.nota} onde={t.streaming} aoAbrir={() => setAberto(t.id)} />)}</div>}
      <Cinema key={aba} lista={lista} todos={titulos} letreiro={nomes[aba]} hoje={hoje} abrir={setAberto} />

      <div className="cu-lobby">
        <div className="cu-lampadas">{Array.from({ length: 30 }, (_, i) => <i key={i} />)}</div>
        {!lista.length && <p className="livre">{titulos.length ? 'Nada aqui.' : '"+ Filme ou série": procure no TMDB ou importe o histórico do Letterboxd.'}</p>}
        <div className="cu-grade">{lista.map(t => (
          <button key={t.id} className="cu-item" style={{ '--e': COR[t.estado] } as React.CSSProperties} onClick={() => setAberto(t.id)}>
            <Capa img={capaDe(t)} titulo={t.titulo} sub={`${t.ano ?? ''} · ${t.tipo === 'serie' ? 'Série' : 'Filme'}`} selo={t.estado === 'vendo' && t.proximo_ep && diasAte(t.proximo_ep, hoje) <= 0 && diasAte(t.proximo_ep, hoje) >= -7 ? <em className="cu-selo" style={{ '--e': '#d38bff' } as React.CSSProperties}>Episódio novo</em> : t.estado !== 'vendo' && aba === 'parede' && t.nota ? <em className="cu-selo">{t.nota}★</em> : undefined} />
            <b style={{ color: '#fff' }}>{t.titulo}</b>
            {t.estado === 'vendo' && t.tipo === 'serie' ? <small>T{t.temporada ?? 1} · ep. {t.episodio ?? 0}{t.proximo_ep ? ` · próximo ${dm(t.proximo_ep)}` : ''}</small> : <small>{[t.ano, t.streaming].filter(Boolean).join(' · ')}</small>}
            {t.estado === 'vi' && <Estrelas nota={t.nota} />}
          </button>))}</div>
      </div>
      <p className="cu-credito">Dados de filmes e séries: TMDB. Onde assistir: JustWatch. Este produto usa a API do TMDB, mas não é endossado nem certificado por ele.</p>

      {titulo && <DetalheTitulo key={titulo.id} t={titulo} pessoas={pessoas} hoje={hoje} tmdb={tmdb} fechar={() => setAberto(null)} />}
      {criando && <Adicionar tmdb={tmdb} fechar={() => setCriando(false)} aoImportar={() => { setCriando(false); setImportando(true) }} />}
      {importando && <ImportarLetterboxd fechar={() => setImportando(false)} />}
      {sug && <Sugestoes tipo="filme" fechar={() => setSug(false)} />}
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
      {(d?.elenco.length ?? 0) > 0 && <><div className="cu-rot">Elenco</div><p className="mu-suave">{d!.elenco.join(', ')}</p></>}
      {aviso && <p className="mu-suave">{aviso}</p>}
      <div className="mu-bloco"><Indicacao pessoas={pessoas} indicou={t.indicou_id} para={t.indicado_para} aoMudar={v => muda({ indicou_id: v.indicou, indicado_para: v.para })} /></div>
      {t.tmdb_id && <p className="cu-credito">TMDB · onde assistir: JustWatch</p>}
      <div className="mu-acoes"><button className="botao secundario" onClick={() => confirm(`Tirar "${t.titulo}" da lista?`) && rodar(() => apagarTitulo(t.id), 'Tirado da lista.', fechar)}>Apagar</button></div>
    </Dialogo>
  )
}

function Adicionar({ tmdb, fechar, aoImportar }: { tmdb: boolean; fechar: () => void; aoImportar: () => void }) {
  const { rodar, ocupado, avisar } = useRodar()
  const [q, setQ] = useState('')
  const [achados, setAchados] = useState<Resultado[]>([])
  const [manual, setManual] = useState(!tmdb)
  const [tipoM, setTipoM] = useState<'filme' | 'serie'>('filme')
  const procurar = async () => { const r = await buscarNoTmdb(q); if (r.erro) { avisar(r.erro); setManual(true) } else setAchados(r.achados ?? []) }
  const por = (r: Resultado, estado: string) => rodar(() => adicionarTitulo({ tmdb_id: r.id, tipo: r.tipo, titulo: r.titulo, ano: r.ano, poster: r.poster, fundo: r.fundo, estado }), `${r.titulo} entrou na lista.`)
  return (
    <Dialogo titulo="Adicionar filme ou série" fechar={fechar}>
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
    </Dialogo>
  )
}
function ManualTitulo({ tipo, setTipo, fechar }: { tipo: 'filme' | 'serie'; setTipo: (t: 'filme' | 'serie') => void; fechar: () => void }) {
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

