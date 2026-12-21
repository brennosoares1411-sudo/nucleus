'use client'
// Filmes e séries: destaque do que você está vendo, próximos episódios e fileiras (Quero ver, Já vi); Abandonei recolhido no fim.
// Aba Descobrir com as sugestões. "/" ou o campo do alto abre a busca, que mostra primeiro o que já está na lista.
import { useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Clapperboard, LayoutGrid, Play, Trash2, Tv, Upload } from 'lucide-react'
import { Sugestoes } from '../sugestoes'
import { BuscaModal, type Meu } from '../busca-modal'
import { Cartao, Destaque, Fileira, Notas, PaginaCultura, Recolhido, VerTudo, useRecado, type AcaoCapa } from '../cultura-nova'
import { lerLetterboxd, type DoLetterboxd } from '@/lib/cultura'
import { lerZip } from '@/lib/zip'
import type { Detalhe, Resultado } from '@/lib/tmdb'
import { Dialogo, MESES, dm, useRodar } from '../mundo-comum'
import { Bloco, BotaoEstado, Comentario, Dobra, Fim, Linha, Painel, Parte, Pessoas, recentesDe } from '../painel'
import { novoItemMural } from '../mural/acoes'
import { Capa, Estados, imagemDe, imagemTmdb, type PessoaMin } from '../cultura-comum'
import { SemSpoiler } from '../cultura-ia'
import { alterarTitulo, adicionarTitulo, apagarTitulo, buscarNoTmdb, casarLetterboxd, completarFundos, detalhesDoTmdb, importarLetterboxd } from './acoes'

export type Titulo = {
  id: string; tmdb_id: number | null; tipo: 'filme' | 'serie'; titulo: string; ano: number | null; poster: string | null; foto: string | null
  estado: 'quero' | 'vendo' | 'vi' | 'aband'; nota: number | null; comentario: string | null; streaming: string | null; temporada: number | null; episodio: number | null
  proximo_ep: string | null; proximo_ep_info: string | null; visto_em: string | null; indicou_id: string | null; indicado_para: string[]; fundo?: string | null; com_quem?: string[]
}
type Estado = Titulo['estado']
const ESTADOS: [Estado, string, string][] = [['quero', 'Quero ver', '#5b8cff'], ['vendo', 'Vendo', '#d38bff'], ['vi', 'Vi', '#34d27f'], ['aband', 'Abandonei', '#9a9aa2']]
const capaDe = (t: Titulo) => imagemDe(t.foto, imagemTmdb(t.poster))
const arteDe = (t: Titulo) => ({ titulo: t.titulo, capa: imagemTmdb(t.poster), foto: t.foto })
const larga = (t: Titulo) => t.fundo ? imagemTmdb(t.fundo, 'w1280') : null
const diasAte = (d: string, hoje: string) => Math.round((Date.parse(d) - Date.parse(hoje)) / 864e5)
const quando = (n: number) => n < 0 ? 'já saiu' : n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`

export function TelaFilmes({ hoje, abrir, novo, tudoInicial, titulos, pessoas, tmdb }: { hoje: string; abrir: string | null; novo: boolean; tudoInicial: Estado | null; titulos: Titulo[]; pessoas: PessoaMin[]; tmdb: boolean }) {
  const [aba, setAba] = useState<'lista' | 'descobrir'>('lista')
  const [tudo, setTudo] = useState<Estado | null>(tudoInicial)
  const [aberto, setAberto] = useState(abrir)
  const [buscando, setBuscando] = useState(novo), [manual, setManual] = useState(false), [importando, setImportando] = useState(false)
  const { rodar } = useRodar()
  const { recado, dizer } = useRecado()
  useCompletarFundos(titulos)
  const por = (e: Estado) => titulos.filter(t => t.estado === e)
  const ordenado = (e: Estado) => e === 'vi' ? por('vi').sort((a, b) => (b.visto_em ?? '').localeCompare(a.visto_em ?? '')) : e === 'vendo' ? por('vendo').sort((a, b) => (a.proximo_ep ?? '9').localeCompare(b.proximo_ep ?? '9')) : por(e)
  const vendo = ordenado('vendo'), quero = por('quero'), vi = ordenado('vi'), aband = por('aband')
  const ano = hoje.slice(0, 4), vistosAno = vi.filter(t => t.visto_em?.startsWith(ano)).length
  const eps = vendo.filter(t => t.proximo_ep && diasAte(t.proximo_ep, hoje) >= -7)
  const titulo = titulos.find(t => t.id === aberto)

  const muda = (t: Titulo, m: Parameters<typeof alterarTitulo>[1]) => rodar(() => alterarTitulo(t.id, m))
  const estado = (t: Titulo, e: Estado) => rodar(() => alterarTitulo(t.id, { estado: e }), undefined, () => dizer({
    texto: `${t.titulo}: ${ESTADOS.find(x => x[0] === e)![1]}`, desfazer: () => muda(t, { estado: t.estado, visto_em: t.visto_em, nota: t.nota }),
    nota: e === 'vi' ? { valor: t.nota, mudar: nota => muda(t, { nota }) } : undefined }))
  const acoesDe = (t: Titulo): AcaoCapa[] => t.estado === 'vendo' ? [{ nome: 'Já vi', icone: Check, fn: () => estado(t, 'vi') }] : t.estado === 'vi' ? []
    : [{ nome: 'Começar a ver', icone: Play, fn: () => estado(t, 'vendo') }, { nome: 'Já vi', icone: Check, fn: () => estado(t, 'vi') }]
  const cartao = (t: Titulo) => <Cartao key={t.id} capa={<Capa img={capaDe(t)} titulo={t.titulo} sub={String(t.ano ?? '')} />} titulo={t.titulo} abrir={() => setAberto(t.id)} acoes={acoesDe(t)}
    sub={[t.ano, t.estado === 'vendo' && t.tipo === 'serie' ? `T${t.temporada ?? 1} ep. ${t.episodio ?? 0}` : t.tipo === 'serie' ? 'Série' : 'Filme'].filter(Boolean).join(' · ')}
    embaixo={t.estado === 'vi' ? <Notas nota={t.nota} nome={t.titulo} mudar={nota => muda(t, { nota })} /> : undefined} />

  const destaques = (vendo.length ? vendo : quero.slice(0, 1)).map(t => ({
    id: t.id, titulo: t.titulo, rotulo: t.estado === 'vendo' ? 'Vendo agora' : 'Que tal começar este?', arte: arteDe(t), larga: larga(t), capa: <Capa img={capaDe(t)} titulo={t.titulo} />,
    sub: t.tipo === 'serie' && t.estado === 'vendo' ? <>Temporada {t.temporada ?? 1}, episódio {t.episodio ?? 0}{t.streaming ? ` · ${t.streaming}` : ''}{t.proximo_ep && t.proximo_ep >= hoje ? <><br />Próximo {quando(diasAte(t.proximo_ep, hoje))}</> : null}</>
      : [t.tipo === 'serie' ? 'Série' : 'Filme', t.ano, t.streaming].filter(Boolean).join(' · '),
    acoes: t.estado !== 'vendo' ? <><button className="ct-bt" onClick={() => estado(t, 'vendo')}><Play size={17} />Começar a ver</button><button className="ct-bt v" onClick={() => setAberto(t.id)}>Detalhes</button></>
      : t.tipo === 'serie' ? <><button className="ct-bt" onClick={() => muda(t, { episodio: (t.episodio ?? 0) + 1 })}><Check size={17} />Vi o episódio {(t.episodio ?? 0) + 1}</button><button className="ct-bt v" onClick={() => estado(t, 'vi')}>Terminei</button></>
      : <><button className="ct-bt" onClick={() => estado(t, 'vi')}><Check size={17} />Já vi</button><button className="ct-bt v" onClick={() => setAberto(t.id)}>Detalhes</button></>,
  }))
  const meus: Meu[] = titulos.map(t => ({ id: t.id, titulo: t.titulo, sub: [ESTADOS.find(e => e[0] === t.estado)![1], t.ano].filter(Boolean).join(' · '), capa: <Capa img={imagemDe(t.foto, imagemTmdb(t.poster, 'w92'))} titulo={t.titulo} /> }))

  return (
    <PaginaCultura titulo="Filmes" busca="Buscar ou adicionar" aoBuscar={() => setBuscando(true)} aba={aba} mudar={a => { setAba(a); setTudo(null) }}
      numeros={vistosAno > 0 && <><b>{vistosAno}</b> {vistosAno === 1 ? 'visto' : 'vistos'} em {ano}</>}
      menu={[{ nome: 'Cadastrar à mão', icone: Clapperboard, onClick: () => setManual(true) }, { nome: 'Importar do Letterboxd', icone: Upload, onClick: () => setImportando(true) }]}
      abas={[{ id: 'lista', nome: 'Minha lista' }, { id: 'descobrir', nome: 'Descobrir' }]}>
      {aba === 'descobrir' ? <Sugestoes tipo="filme" />
        : tudo ? <VerTudo itens={ordenado(tudo)} estados={ESTADOS.map(([id, n]) => [id, n])} estado={tudo} mudarEstado={e => setTudo(e as Estado)} voltar={() => setTudo(null)} cartao={cartao}
            filtros={{ rotulo: 'Filmes e séries', opcoes: [['filme', 'Só filmes'], ['serie', 'Só séries']], serve: (t, f) => t.tipo === f }} />
        : <>
          <Destaque itens={destaques} abrir={setAberto} />
          {!titulos.length && <p className="ct-vazio"><b>Sua lista está vazia.</b> Busque um filme ou série no alto, importe o Letterboxd pelo menu “…” ou veja a aba Descobrir.</p>}
          {eps.length > 0 && <Fileira titulo="Próximos episódios" classe="eps">{eps.map(t => { const n = diasAte(t.proximo_ep!, hoje)
            return <button key={t.id} className={`ct-ep${n <= 0 ? ' novo' : ''}`} onClick={() => setAberto(t.id)}><span className="d"><b>{Number(t.proximo_ep!.slice(8, 10))}</b>{MESES[Number(t.proximo_ep!.slice(5, 7)) - 1]}</span>
              <span className="t"><b>{t.titulo}</b><small>{t.proximo_ep_info ?? 'Episódio novo'}</small><small>{[quando(n), t.streaming].filter(Boolean).join(' · ')}</small></span></button> })}</Fileira>}
          {quero.length > 0 && <Fileira titulo="Quero ver" n={quero.length} verTudo={() => setTudo('quero')}>{quero.slice(0, 24).map(cartao)}</Fileira>}
          {vi.length > 0 && <Fileira titulo="Já vi" n={vi.length} verTudo={() => setTudo('vi')}>{vi.slice(0, 24).map(cartao)}</Fileira>}
          <Recolhido titulo="Abandonei" n={aband.length}>{aband.map(cartao)}</Recolhido>
        </>}
      <p className="ct-credito">Dados de filmes e séries: TMDB. Onde assistir: JustWatch. Este produto usa a API do TMDB, mas não é endossado nem certificado por ele.</p>

      {titulo && <DetalheTitulo key={titulo.id} t={titulo} pessoas={pessoas} recentes={recentesDe(titulos)} hoje={hoje} tmdb={tmdb} fechar={() => setAberto(null)} />}
      {buscando && <BuscaFilmes tmdb={tmdb} titulos={titulos} meus={meus} abrir={id => { setBuscando(false); setAberto(id) }} fechar={() => setBuscando(false)} manual={() => { setBuscando(false); setManual(true) }} />}
      {manual && <Dialogo titulo="Cadastrar à mão" fechar={() => setManual(false)}><ManualTitulo fechar={() => setManual(false)} /></Dialogo>}
      {importando && <ImportarLetterboxd fechar={() => setImportando(false)} />}
      {recado}
    </PaginaCultura>
  )
}

/** Títulos antigos (e os do Letterboxd) ainda sem imagem de fundo: pede ao TMDB, 20 por vez, uma vez por visita. */
function useCompletarFundos(todos: Titulo[]) {
  const pediu = useRef(false)
  useEffect(() => {
    if (pediu.current || !todos.some(t => t.tmdb_id && t.fundo == null)) return
    pediu.current = true; void completarFundos()
  }, [todos])
}

function BuscaFilmes({ tmdb, titulos, meus, abrir, fechar, manual }: { tmdb: boolean; titulos: Titulo[]; meus: Meu[]; abrir: (id: string) => void; fechar: () => void; manual: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [na, setNa] = useState(() => new Set(titulos.map(t => `${t.tipo}${t.tmdb_id}`)))
  const por = (r: Resultado, estado: string) => rodar(async () => {
    const x = await adicionarTitulo({ tmdb_id: r.id, tipo: r.tipo, titulo: r.titulo, ano: r.ano, poster: r.poster, fundo: r.fundo, estado })
    if (!x.erro) setNa(v => new Set(v).add(`${r.tipo}${r.id}`))
    return x
  }, `${r.titulo} entrou na lista.`)
  return <BuscaModal<Resultado> titulo="Buscar filme ou série" placeholder="Nome do filme ou da série" fechar={fechar} meus={meus} abrir={abrir}
    dica={tmdb ? 'Comece a escrever: os resultados do TMDB aparecem sozinhos.' : 'A busca do TMDB não está ligada no servidor. Cadastre à mão.'}
    filtros={[['todos', 'Tudo'], ['filme', 'Filmes'], ['serie', 'Séries']]}
    buscar={async (q, pagina, f) => { const r = await buscarNoTmdb(q, pagina); return { ...r, achados: (r.achados ?? []).filter(x => f === 'todos' || x.tipo === f) } }}
    chave={r => `${r.tipo}${r.id}`}
    linha={r => <div className="bm-res"><Capa img={imagemTmdb(r.poster, 'w92')} titulo={r.titulo} /><span className="t"><b>{r.titulo}</b><small>{r.ano ?? '—'} · {r.tipo === 'serie' ? 'Série' : 'Filme'}</small></span>
      <span className="acoes">{na.has(`${r.tipo}${r.id}`) ? <span className="bm-bt" aria-disabled>Na lista</span>
        : ([['quero', 'Quero ver'], ['vendo', 'Vendo'], ['vi', 'Vi']] as const).map(([e, n], k) => <button key={e} className={`bm-bt${k === 0 ? ' p' : ''}`} disabled={ocupado} onClick={() => por(r, e)}>{n}</button>)}</span></div>}
    rodape={<button className="bm-bt" onClick={manual}>Cadastrar à mão</button>} />
}

function DetalheTitulo({ t, pessoas, recentes, hoje, tmdb, fechar }: { t: Titulo; pessoas: PessoaMin[]; recentes: string[]; hoje: string; tmdb: boolean; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [d, setD] = useState<Detalhe | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [fim, setFim] = useState(false)
  useEffect(() => { if (tmdb && t.tmdb_id) detalhesDoTmdb(t.tipo, t.tmdb_id).then(r => r.erro ? setAviso(r.erro) : setD(r.d ?? null), () => setAviso('Sem conexão com o TMDB.')) }, [tmdb, t.tmdb_id, t.tipo])
  const muda = (m: Parameters<typeof alterarTitulo>[1]) => rodar(() => alterarTitulo(t.id, m))
  const estado = (e: Estado) => { muda({ estado: e }); setFim(e === 'vi') }
  const ep = t.episodio ?? 0, tp = t.temporada ?? 1, eps = d?.temporadas.find(x => x.numero === tp)?.episodios ?? 0
  const marcas = { pessoas, recentes, com: t.com_quem ?? [], indicou: t.indicou_id, para: t.indicado_para, mudar: (v: { com?: string[]; indicou: string | null; para: string[] }) => muda({ com_quem: v.com ?? [], indicou_id: v.indicou, indicado_para: v.para }) }
  const onde = (d?.provedores.length ?? 0) > 0 && <><p>Dá para ver agora em</p><div className="pn-bar">{d!.provedores.map(p => <button key={p} className={`ct-bt${t.streaming === p ? '' : ' v'}`} aria-pressed={t.streaming === p} onClick={() => muda({ streaming: t.streaming === p ? '' : p })}>{p}</button>)}</div></>
  const frase = () => { const x = prompt('Frase para o mural:')?.trim(); if (x) rodar(() => novoItemMural({ tipo: 'frase', texto: x, autor: t.titulo, origem: 'filmes', origem_id: t.id }), 'No mural, em "Sem parede".') }
  return (
    <Painel titulo={t.titulo} arte={arteDe(t)} larga={larga(t)} capa={<Capa img={capaDe(t)} titulo={t.titulo} />} fechar={fechar}
      sub={[t.tipo === 'serie' ? 'Série' : 'Filme', t.ano, t.streaming].filter(Boolean).join(' · ')}
      menu={[{ nome: 'Frase para o mural', icone: LayoutGrid, onClick: frase },
        { nome: 'Digitar o streaming', icone: Tv, onClick: () => { const x = prompt('Onde você vê (Max, Netflix, Stremio…):', t.streaming ?? ''); if (x != null && x !== (t.streaming ?? '')) muda({ streaming: x }) } },
        { nome: 'Apagar', icone: Trash2, onClick: () => { if (confirm(`Tirar "${t.titulo}" da lista?`)) rodar(() => apagarTitulo(t.id), 'Tirado da lista.', fechar) } }]}>
      <Linha><BotaoEstado opcoes={ESTADOS} valor={t.estado} mudar={estado} /><Notas nota={t.nota} nome={t.titulo} mudar={nota => muda({ nota })} /></Linha>
      {fim && t.estado === 'vi' ? <Fim titulo={t.tipo === 'serie' ? 'Terminou a série. Que nota ela leva?' : 'Que nota ele leva?'} nota={t.nota} nomeNota={t.titulo} darNota={nota => muda({ nota })} fechar={() => setFim(false)}><Pessoas soCom {...marcas} /></Fim>
        : t.tipo === 'serie' && t.estado !== 'quero' ? <Bloco>
          <div className="pn-gd"><span className="pn-num">{ep}{eps > 0 && <small>de {eps}</small>}</span>
            <span className="pn-bar"><button className="pn-ic" disabled={tp <= 1} aria-label="Temporada anterior" onClick={() => muda({ temporada: tp - 1, episodio: 0 })}><ChevronLeft size={20} /></button><b>Temporada {tp}</b><button className="pn-ic" aria-label="Próxima temporada" onClick={() => muda({ temporada: tp + 1, episodio: 0 })}><ChevronRight size={20} /></button></span></div>
          {eps > 0 && <div className="pn-eps">{Array.from({ length: eps }, (_, i) => <button key={i} className={i < ep ? 'v' : ''} aria-label={`Episódio ${i + 1}`} aria-pressed={i < ep} onClick={() => muda({ episodio: i + 1 === ep ? i : i + 1 })}>{i + 1}</button>)}</div>}
          <div className="pn-bar">
            {(!eps || ep < eps) && <button className="ct-bt" disabled={ocupado} onClick={() => muda({ episodio: ep + 1 })}><Check size={17} />Vi o episódio {ep + 1}</button>}
            {t.estado !== 'vi' && (!eps || ep >= eps) && <button className={`ct-bt${eps ? '' : ' v'}`} onClick={() => estado('vi')}>Terminei a série</button>}</div>
          {t.proximo_ep && t.proximo_ep >= hoje && <p>Próximo episódio em {dm(t.proximo_ep)}{t.proximo_ep_info ? `, ${t.proximo_ep_info}` : ''}. Aviso no iPhone às 9h do dia.</p>}
          {t.estado === 'vendo' && (t.temporada || t.episodio) ? <SemSpoiler titulo={t.titulo} ate={`temporada ${tp}, episódio ${ep}`} /> : null}
        </Bloco>
        : t.estado === 'vi' ? null : <Bloco>{onde}<div className="pn-bar">{t.tipo === 'serie' ? <button className="ct-bt" onClick={() => estado('vendo')}><Play size={17} />Comecei a ver</button> : <button className="ct-bt" onClick={() => estado('vi')}><Check size={17} />Já vi</button>}</div></Bloco>}
      <Pessoas {...marcas} />
      <Comentario valor={t.comentario} salvar={comentario => muda({ comentario })} />
      {d?.sinopse && <Parte titulo="Sobre"><p>{d.sinopse}</p></Parte>}
      {(d?.elenco.length ?? 0) > 0 && <Dobra titulo="Elenco"><p>{d!.elenco.join(', ')}</p></Dobra>}
      {aviso && <p className="mu-suave">{aviso}</p>}
      {t.tmdb_id && <p className="cu-credito">TMDB. Onde assistir: JustWatch.</p>}
    </Painel>
  )
}

function ManualTitulo({ fechar }: { fechar: () => void }) {
  const [tipo, setTipo] = useState<'filme' | 'serie'>('filme')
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

