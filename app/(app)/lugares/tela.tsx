'use client'
// Lugares: lista com hierarquia e mapa à esquerda, ficha completa ao lado. Categorias livres; casas ligadas à ficha da pessoa.
// Endereço de casa fica só aqui: não vai ao Gemini nem a serviço de fora (a busca no mapa só acontece quando você pede).
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { ArrowLeft, Calendar, Dices, Lock, Utensils, MapPin, MapPinPlus, Navigation, Pencil, Plus, Share, Stamp, Tag, Upload } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import './visual.css'
import './lugares.css'
import { candidatos, haQuanto, lerTakeout, normal, sortear, type Filtro, type LugarImportado } from '@/lib/mundo'
import { Campo, Dialogo, EscolherFoto, MESES, dm, dma, fotoMundo, useRodar } from '../mundo-comum'
import { abrirLinkMapa, apagarCategoria, apagarLugar, apagarVisita, fotoVisita, importarLugares, posicionar, salvarCategoria, salvarLugar, salvarVisita, type DadosLugar, type DadosVisita } from './acoes'
import { pessoaSo } from '../pessoas/acoes'
import { CASA, CORES_CAT, ICONES, Icone, ROTINA, visualDe, type Categoria } from './categorias'
import Mapa, { type Pino } from './mapa'
import { CaixaGuia, Guia, Talheres, type Gasto } from './guia'
import { ehComer, type Prato } from '@/lib/comer'

export type Lugar = { id: string; nome: string; tipo: string; endereco: string | null; bairro: string | null; lat: number | null; lng: number | null; preco: number | null; indicou: string | null; indicou_id: string | null; link: string | null; notas: string | null; pessoa_id?: string | null
  /** Guia (migração 0025): ausentes antes dela. */ talheres?: number | null; ocasioes?: string[] | null; cozinha?: string | null; horario?: string | null; preco_pessoa?: number | string | null; indicacao_link?: string | null }
export type Visita = { id: string; lugar_id: string; data: string; pessoas: string[]; comida: string | null; nota: number | null; texto: string | null; foto: string | null }
type Pessoa = { id: string; nome: string; apelido: string | null }
type Aba = 'mapa' | 'comer' | 'sorteio' | 'passaporte' | 'importar'
const preco = (n: number | null) => n == null ? '' : n ? '$'.repeat(n) : 'grátis'
const estilo = (v: Record<string, string>) => v as React.CSSProperties
const curto = (p: Pessoa) => p.apelido || p.nome.split(' ')[0]
const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase()
const CORES_P = ['#ffb4a2', '#9bd1ff', '#c9e88a', '#ffd66b', '#d8b4fe', '#7fe0cf', '#ffc2dd', '#b8c4ff']
export const corPessoa = (id: string) => CORES_P[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES_P.length]
export const ehCasa = (l: Pick<Lugar, 'tipo' | 'pessoa_id'>) => l.tipo === CASA || Boolean(l.pessoa_id)
const mascarar = (e: string) => e.replace(/[^\s,·-]/g, '•').replace(/•{4,}/g, '••••')

/** Busca de endereço no Nominatim (OpenStreetMap): só quando você pede, no máximo 1 por segundo. */
async function procurar(termo: string) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&accept-language=pt-BR&countrycodes=br&q=${encodeURIComponent(termo)}`)
  if (!r.ok) throw new Error('A busca de endereço não respondeu. Tente daqui a pouco ou marque no mapa.')
  const lista = await r.json() as { lat: string; lon: string; display_name: string; address?: Record<string, string> }[]
  return lista.map(x => ({ lat: Number(x.lat), lng: Number(x.lon), endereco: x.display_name, bairro: x.address?.suburb ?? x.address?.neighbourhood ?? x.address?.city_district ?? null }))
}

function useCelular() {
  const [c, setC] = useState(false)
  useEffect(() => { const m = matchMedia('(max-width: 700px)'); const f = () => setC(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return c
}

/** O que a linha rápida entendeu. */
function entender(t: string, pessoas: Pessoa[], filtro: string | null) {
  const v = t.trim()
  if (!v) return null
  const link = v.match(/https?:\/\/\S+/)?.[0]
  if (link) return { tipo: 'link' as const, link }
  const casa = v.match(/^casa d[aoe]s?\s+(.+)$/i)
  if (casa) {
    const quem = casa[1].trim(), n = normal(quem)
    const p = pessoas.find(x => normal(x.apelido ?? '') === n || normal(x.nome) === n) ?? pessoas.find(x => normal(x.nome).startsWith(n))
    return { tipo: 'casa' as const, nome: `Casa ${v.match(/^casa (d[aoe]s?)/i)![1].toLowerCase()} ${p ? curto(p) : quem}`, pessoa: p ?? null, quem }
  }
  return { tipo: 'nome' as const, nome: v, categoria: filtro && filtro !== CASA ? filtro : 'Restaurante' }
}

export function TelaLugares({ hoje, abrir, novo, lugares, visitas, pessoas, categorias: doBanco, cats, pratos, guiaPronto, gastos, abaInicial }: { hoje: string; abrir: string | null; novo: boolean; lugares: Lugar[]; visitas: Visita[]; pessoas: Pessoa[]; categorias: Categoria[]; cats: Categoria[]; pratos: Prato[]; guiaPronto: boolean; gastos: Record<string, Gasto>; abaInicial: Aba }) {
  const { ocupado, rodar, avisar } = useRodar()
  const celular = useCelular()
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [aberto, setAberto] = useState<string | null>(abrir ?? lugares[0]?.id ?? null)
  const [fichaM, setFichaM] = useState(Boolean(abrir))
  const [editando, setEditando] = useState<Lugar | 'novo' | null>(novo ? 'novo' : null)
  const [filtro, setFiltro] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [rapido, setRapido] = useState('')
  const [novaCat, setNovaCat] = useState<Categoria | null>(null)
  const porLugar = new Map<string, Visita[]>()
  for (const v of visitas) porLugar.set(v.lugar_id, [...porLugar.get(v.lugar_id) ?? [], v])
  const dele = (id: string) => porLugar.get(id) ?? []
  const pessoaDe = (l: Lugar) => l.pessoa_id ? pessoas.find(p => p.id === l.pessoa_id) ?? null : null
  const usadas = cats.filter(c => lugares.some(l => l.tipo === c.nome) || doBanco.some(b => b.nome === c.nome))
  const filtrados = lugares.filter(l => (!filtro || (filtro === '__quero' ? !dele(l.id).length : filtro === CASA ? ehCasa(l) : l.tipo === filtro))
    && (!busca || normal(`${l.nome} ${l.bairro ?? ''} ${pessoaDe(l)?.nome ?? ''}`).includes(normal(busca))))
  const pinos: Pino[] = filtrados.filter(l => l.lat != null && l.lng != null).map(l => {
    const p = pessoaDe(l), c = visualDe(l.tipo, cats)
    return { id: l.id, lat: l.lat!, lng: l.lng!, nome: l.nome, letra: p ? iniciais(p.nome) : l.nome[0].toUpperCase(), cor: p ? corPessoa(p.id) : c.cor, quero: !dele(l.id).length && !ehCasa(l) && !ROTINA.has(l.tipo) }
  })
  const lugar = lugares.find(l => l.id === aberto)
  const carimbados = lugares.filter(l => dele(l.id).length).length
  const casas = filtrados.filter(ehCasa), rotina = filtrados.filter(l => !ehCasa(l) && ROTINA.has(l.tipo)), sair = filtrados.filter(l => !ehCasa(l) && !ROTINA.has(l.tipo))
  const ent = entender(rapido, pessoas, filtro === '__quero' ? null : filtro)
  const abrirL = (id: string) => { setAberto(id); setFichaM(true); setAba('mapa') }

  const salvarRapido = () => {
    if (!ent) return
    rodar(async () => {
      const base: DadosLugar = { nome: '', tipo: 'Restaurante', endereco: '', bairro: '', lat: null, lng: null, preco: null, indicou_id: '', indicou: '', link: '', notas: '' }
      let dados: DadosLugar
      if (ent.tipo === 'link') {
        const r = await abrirLinkMapa(ent.link)
        if (r.erro || (!r.nome && r.lat == null)) return { erro: 'Não consegui ler o link. Escreva o nome.' }
        dados = { ...base, nome: r.nome ?? 'Lugar do link', lat: r.lat ?? null, lng: r.lng ?? null, link: ent.link, tipo: filtro && filtro !== '__quero' && filtro !== CASA ? filtro : 'Restaurante' }
      } else if (ent.tipo === 'casa') {
        let pid = ent.pessoa?.id
        if (!pid) { const r = await pessoaSo(ent.quem); if (r.erro) return r; pid = r.id }
        dados = { ...base, nome: ent.nome, tipo: CASA, pessoa_id: pid ?? null }
      } else dados = { ...base, nome: ent.nome, tipo: ent.categoria }
      const r = await salvarLugar(dados)
      if (!r.erro && r.id) { setRapido(''); abrirL(r.id) }
      return r
    }, 'Salvo. Complete depois na ficha.')
  }

  const linha = (l: Lugar) => {
    const p = pessoaDe(l), c = visualDe(l.tipo, cats), I = Icone(c.icone), v = dele(l.id), fixo = ehCasa(l) || ROTINA.has(l.tipo)
    return <button key={l.id} className={`lv-linha${l.id === aberto ? ' lv-on' : ''}`} onClick={() => abrirL(l.id)}>
      {p ? <span className="lv-av" style={estilo({ background: corPessoa(p.id) })}>{iniciais(p.nome)}<i className="lv-casinha"><Icone_ nome="house" /></i></span>
        : <span className="lv-av lv-quad" style={estilo({ background: c.cor })}><I size={18} /></span>}
      <span className="lv-meio"><b>{l.nome}</b><small>{[ehCasa(l) ? (p ? `de ${curto(p)}` : CASA) : l.tipo, l.bairro].filter(Boolean).join(' · ')}{ehCasa(l) && <> · <Lock size={11} /></>}</small></span>
      <span className={`lv-tag${!v.length && !fixo ? ' lv-quero' : ''}`}>{v.length ? `foi ${v.length}×` : fixo ? '—' : 'quero ir'}</span>
    </button>
  }
  const grupo = (titulo: string, l: Lugar[]) => l.length > 0 && <section key={titulo}><div className="lv-grupo"><span>{titulo}</span><span>{l.length}</span></div>{l.map(linha)}</section>

  const icones = new Map(cats.map(c => [c.nome, c.icone]))
  const ficha = lugar && <Ficha key={lugar.id} l={lugar} cats={cats} lugares={lugares} visitas={dele(lugar.id)} pessoas={pessoas} hoje={hoje} editar={() => setEditando(lugar)} voltar={() => setFichaM(false)}
    guia={ehComer(lugar, icones) ? <CaixaGuia key={lugar.id} l={lugar} pratos={pratos.filter(p => p.lugar_id === lugar.id)} gasto={gastos[lugar.id]} pronto={guiaPronto} /> : null} />

  return (
    <main className="lugares-v lv" style={estilo({ '--cor': 'var(--mundo)' })}>
      <Topo icone={MapPin} titulo="Lugares" resumo={[`${lugares.length} ${lugares.length === 1 ? 'lugar' : 'lugares'}`, `${carimbados} carimbados`, casas.length ? `${lugares.filter(ehCasa).length} casas` : ''].filter(Boolean).join(' · ')}
        acoes={<><MenuMais itens={[
          { nome: 'Guia: onde comer', icone: Utensils, onClick: () => setAba('comer') },
          { nome: 'Sorteio: onde vamos?', icone: Dices, onClick: () => setAba('sorteio') },
          { nome: 'Passaporte', icone: Stamp, n: carimbados || null, onClick: () => setAba('passaporte') },
          { nome: 'Nova categoria', icone: Tag, onClick: () => setNovaCat({ nome: '', icone: 'stethoscope', cor: CORES_CAT[7] }) },
          { nome: 'Importar do Google Maps', icone: Upload, onClick: () => setAba('importar') },
        ]} /><BotaoNovo nome="Lugar" onClick={() => setEditando('novo')} /></>} />
      {aba !== 'mapa' && <div className="topo-barra"><button className="mu-chip" onClick={() => setAba('mapa')}>← Lugares</button><b>{{ comer: 'Guia gastronômico', sorteio: 'Sorteio', passaporte: 'Passaporte', importar: 'Importar do Google Maps' }[aba]}</b></div>}

      {aba === 'mapa' && <div className="lv-app">
        <div className="lv-lado">
          <form className="lv-rapido" onSubmit={e => { e.preventDefault(); salvarRapido() }}>
            <MapPinPlus size={18} className="lv-suave" />
            <input value={rapido} onChange={e => setRapido(e.target.value)} placeholder="Link do Maps, nome, ou 'casa da Lia'" aria-label="Lugar rápido" />
            <button className="btn-hoje" disabled={ocupado || !ent}>Salvar</button>
          </form>
          {ent && <div className="lv-parse">
            {ent.tipo === 'link' && <span>ler o link do Maps</span>}
            {ent.tipo === 'nome' && <><span>nome: {ent.nome}</span><span>categoria: {ent.categoria}</span></>}
            {ent.tipo === 'casa' && <><span>categoria: Casa</span><span>{ent.pessoa ? `ligar à ficha: ${ent.pessoa.nome}` : `pessoa nova: ${ent.quem}`}</span><span className="lv-cinza"><Lock size={11} /> endereço privado</span></>}
          </div>}
          <p className="lv-dica"><Share size={13} /> No iPhone: no Maps, Compartilhar › copiar link e cole aqui.</p>

          <div className="lv-cats">
            <button className="lv-chip" aria-pressed={!filtro} onClick={() => setFiltro(null)}>Todos {lugares.length}</button>
            <button className="lv-chip lv-guia" onClick={() => setAba('comer')}><Utensils size={14} />Onde comer</button>
            <button className="lv-chip" aria-pressed={filtro === '__quero'} onClick={() => setFiltro('__quero')}>Quero ir</button>
            {usadas.map(c => <button key={c.nome} className="lv-chip" aria-pressed={filtro === c.nome} onClick={() => setFiltro(filtro === c.nome ? null : c.nome)}
              onDoubleClick={() => setNovaCat(doBanco.find(b => b.nome === c.nome) ?? { ...c })}><i className="lv-pt" style={estilo({ background: c.cor })} />{c.nome}</button>)}
            <button className="lv-chip lv-trac" onClick={() => setNovaCat({ nome: '', icone: 'stethoscope', cor: CORES_CAT[7] })}><Plus size={14} />Categoria</button>
          </div>

          <div className="lv-lista">
            <div className="lv-mapa"><Mapa pinos={pinos} aoAbrir={abrirL} /></div>
            <input className="lv-busca" placeholder="Procurar nos meus lugares" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Procurar lugar" />
            {!lugares.length && <p className="lv-vazio">Nenhum lugar ainda. Cole um link do Maps acima, escreva um nome ou "casa da Lia".</p>}
            {filtro && filtro !== CASA ? grupo(filtro === '__quero' ? 'Quero ir' : filtro, filtrados)
              : <>{grupo('Casas de quem você conhece', casas)}{!filtro && grupo('Rotina', rotina)}{!filtro && grupo('Sair', sair)}</>}
          </div>
        </div>
        {!celular && <div className="lv-ficha">{ficha ?? <p className="lv-vazio">Escolha um lugar.</p>}</div>}
        {celular && fichaM && ficha && createPortal(<div className="lv lv-ficha lv-ficha-m">{ficha}</div>, document.body)}
      </div>}

      {aba === 'comer' && <Guia lugares={lugares} visitas={visitas} pratos={pratos} gastos={gastos} cats={cats} pronto={guiaPronto} abrir={abrirL} />}
      {aba === 'sorteio' && <Sorteio lugares={lugares.filter(l => !ehCasa(l)).map(l => ({ ...l, visitas: dele(l.id).length }))} cats={cats} abrir={abrirL} />}
      {aba === 'passaporte' && <Passaporte lugares={lugares} visitas={visitas} pessoas={pessoas} cats={cats} abrir={abrirL} />}
      {aba === 'importar' && <Importar lugares={lugares} />}

      {editando && <Editar l={editando === 'novo' ? null : editando} pessoas={pessoas} cats={cats} fechar={() => setEditando(null)} salvo={id => { setEditando(null); abrirL(id) }} apagado={() => { setEditando(null); setAberto(null); setFichaM(false) }} />}
      {novaCat && <NovaCategoria c={novaCat} fechar={() => setNovaCat(null)} avisar={avisar} />}
    </main>
  )
}

const Icone_ = ({ nome, size = 11 }: { nome: string; size?: number }) => { const I = Icone(nome); return <I size={size} /> }

function NovaCategoria({ c, fechar }: { c: Categoria; fechar: () => void; avisar: (m: string) => void }) {
  const { ocupado, rodar } = useRodar()
  const [f, setF] = useState(c)
  const I = Icone(f.icone)
  return (
    <Dialogo titulo={c.id ? 'Categoria' : 'Nova categoria'} fechar={fechar}>
      <div className="lv-prev"><span className="lv-ic" style={estilo({ background: f.cor })}><I size={20} /></span><b>{f.nome || 'Sem nome'}</b></div>
      <form onSubmit={e => { e.preventDefault(); rodar(() => salvarCategoria(f), 'Categoria salva', fechar) }}>
        <Campo nome="Nome"><input autoFocus value={f.nome} placeholder="Ex.: Médico" onChange={e => setF({ ...f, nome: e.target.value })} required /></Campo>
        <span className="lv-rot2">Ícone</span>
        <div className="lv-grade-ic">{Object.keys(ICONES).map(k => { const J = ICONES[k]; return <button type="button" key={k} aria-pressed={f.icone === k} aria-label={k} onClick={() => setF({ ...f, icone: k })}><J size={17} /></button> })}</div>
        <span className="lv-rot2">Cor</span>
        <div className="lv-cores">{CORES_CAT.map(k => <button type="button" key={k} aria-pressed={f.cor === k} aria-label={`Cor ${k}`} style={estilo({ background: k })} onClick={() => setF({ ...f, cor: k })} />)}</div>
        <div className="mu-acoes"><button className="botao" disabled={ocupado}>{c.id ? 'Guardar' : 'Criar'}</button>
          {c.id && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => confirm(`Apagar a categoria ${c.nome}? Os lugares continuam.`) && rodar(() => apagarCategoria(c.id!), 'Apagada', fechar)}>Apagar</button>}</div>
      </form>
    </Dialogo>
  )
}

function Ficha({ l, cats, lugares, visitas, pessoas, hoje, editar, voltar, guia }: { l: Lugar; cats: Categoria[]; lugares: Lugar[]; visitas: Visita[]; pessoas: Pessoa[]; hoje: string; editar: () => void; voltar: () => void; guia?: React.ReactNode }) {
  const { ocupado, rodar } = useRodar()
  const vazia: DadosVisita = { lugar_id: l.id, data: hoje, pessoas: [], comida: '', nota: null, texto: '', foto: null }
  const [nova, setNova] = useState<DadosVisita | null>(null)
  const [mostrar, setMostrar] = useState(false)
  useEffect(() => { if (!mostrar) return; const t = setTimeout(() => setMostrar(false), 10000); return () => clearTimeout(t) }, [mostrar])
  const pessoa = (id: string) => pessoas.find(x => x.id === id)
  const nome = (id: string) => { const p = pessoa(id); return p ? curto(p) : '' }
  const c = visualDe(l.tipo, cats), I = Icone(c.icone)
  const casa = ehCasa(l), dono = l.pessoa_id ? pessoa(l.pessoa_id) : undefined
  const cor1 = dono ? corPessoa(dono.id) : c.cor
  const indicou = pessoas.find(p => p.id === l.indicou_id)?.nome ?? l.indicou
  // "Como chegar" só monta a rota quando você toca.
  const rota = () => window.open(l.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}` : l.link ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(casa ? l.endereco ?? l.nome : `${l.nome} ${l.endereco ?? l.bairro ?? ''}`)}`, '_blank', 'noreferrer')
  const notas = visitas.map(v => v.nota).filter((n): n is number => n != null)
  const media = notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null
  const com = new Map<string, number>()
  for (const v of visitas) for (const id of v.pessoas) com.set(id, (com.get(id) ?? 0) + 1)
  const comidas = [...new Set(visitas.flatMap(v => (v.comida ?? '').split(/[,;]/).map(s => s.trim()).filter(Boolean)))].slice(0, 8)
  const fotos = visitas.filter(v => v.foto)
  const outras = dono ? lugares.filter(x => x.pessoa_id === dono.id && x.id !== l.id) : []
  const ultima = visitas[0]?.data, primeira = visitas[visitas.length - 1]?.data

  return <>
    <div className="lv-capa" style={estilo({ '--c1': cor1, '--c2': casa ? '#1d2a2a' : '#222' })}>
      <button className="lv-voltar" onClick={voltar}><ArrowLeft size={16} />Lugares</button>
    </div>
    <div className="lv-cab">
      <span className="lv-av lv-grande" style={estilo({ background: cor1, borderRadius: casa ? '50%' : '22px' })}><I size={36} /></span>
      <div className="lv-cab-t"><h2 className="titulo">{l.nome} <Talheres n={l.talheres} tam={20} /></h2>
        <div className="lv-rel">{[casa ? (dono ? `Casa de ${curto(dono)}` : CASA) : l.tipo, l.bairro, !casa && preco(l.preco), !casa && indicou && `indicado por ${indicou}`].filter(Boolean).join(' · ')}</div></div>
      <div className="lv-acoes">
        <button className="lv-btn" onClick={rota}><Navigation size={15} />Como chegar</button>
        <button className="lv-btn lv-forte" onClick={() => setNova(nova ? null : vazia)}><Calendar size={15} />{casa ? 'Fui lá' : 'Fui aqui'}</button>
        <button className="lv-btn" onClick={editar} aria-label="Editar"><Pencil size={15} /></button>
      </div>
    </div>
    <div className="lv-stats">
      {casa ? <div className="lv-st lv-st-forte"><span>De quem</span><b>{dono ? curto(dono) : '—'}</b></div>
        : <div className="lv-st lv-st-forte"><span>Minha nota</span><b>{media ? `${'★'.repeat(Math.round(media))}` : 'sem nota'}</b></div>}
      <div className="lv-st"><span>Visitas</span><b>{visitas.length || (casa ? '0' : 'quero ir')}</b></div>
      <div className="lv-st"><span>Última</span><b>{ultima ? dm(ultima) : '—'}</b></div>
      <div className="lv-st"><span>{casa ? 'Desde' : 'Primeira vez'}</span><b>{primeira ? (casa ? primeira.slice(0, 4) : dma(primeira)) : '—'}</b></div>
    </div>
    <div className="lv-corpo">
      <div>
        {nova && <form className="lv-box" onSubmit={e => { e.preventDefault(); rodar(() => salvarVisita(nova), 'Visita anotada', () => setNova(null)) }}>
          <h3 className="lv-sec">Nova visita</h3>
          <Campo nome="Quando"><input type="date" max={hoje} value={nova.data} onChange={e => setNova({ ...nova, data: e.target.value })} /></Campo>
          {pessoas.length > 0 && <Campo nome="Com quem"><span className="mu-chips">{pessoas.slice(0, 60).map(p => { const sim = nova.pessoas.includes(p.id)
            return <button type="button" key={p.id} className="mu-chip" aria-pressed={sim} onClick={() => setNova({ ...nova, pessoas: sim ? nova.pessoas.filter(x => x !== p.id) : [...nova.pessoas, p.id] })}>{curto(p)}</button> })}</span></Campo>}
          {!casa && <Campo nome="O que pediu"><input value={nova.comida} placeholder="Escondidinho, caipirinha" onChange={e => setNova({ ...nova, comida: e.target.value })} /></Campo>}
          {!casa && <Campo nome="Nota"><span className="mu-chips">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} className="mu-chip" aria-pressed={nova.nota === n} onClick={() => setNova({ ...nova, nota: nova.nota === n ? null : n })}>{'★'.repeat(n)}</button>)}</span></Campo>}
          <Campo nome="Como foi"><textarea rows={2} value={nova.texto} onChange={e => setNova({ ...nova, texto: e.target.value })} /></Campo>
          <div className="mu-acoes"><EscolherFoto rotulo={nova.foto ? 'Foto escolhida ✓' : 'Foto'} aoEscolher={foto => setNova({ ...nova, foto })} /><button className="botao" disabled={ocupado}>Guardar visita</button></div>
        </form>}
        <h3 className="lv-sec">Visitas</h3>
        {!visitas.length && <p className="lv-vazio">{casa ? 'Nenhuma visita anotada.' : 'Ainda não foi. Toque em "Fui aqui" para ganhar o selo.'}</p>}
        <div className="lv-tl">{visitas.map(v => <div key={v.id} className="lv-tl-it" style={estilo({ '--c': cor1 })}>
          <span className="lv-q">{dma(v.data)}{v.nota ? ` · ${'★'.repeat(v.nota)}` : ''}</span>
          <b>{v.pessoas.length ? `Com ${v.pessoas.map(nome).filter(Boolean).join(', ')}` : casa ? 'Visita' : 'Fui'}</b>
          {(v.comida || v.texto) && <p>{[v.comida, v.texto && `“${v.texto}”`].filter(Boolean).join(' · ')}</p>}
          <span className="lv-tl-acoes">{v.foto && <a href={fotoMundo(v.foto)} target="_blank" rel="noreferrer"><img src={fotoMundo(v.foto)} alt="Foto da visita" /></a>}
            <EscolherFoto rotulo={v.foto ? 'Trocar foto' : 'Foto'} aoEscolher={d => rodar(() => fotoVisita(v.id, d), 'Foto salva')} />
            <button className="mu-chip" disabled={ocupado} aria-label="Apagar visita" onClick={() => confirm('Apagar esta visita?') && rodar(() => apagarVisita(v.id))}>×</button></span>
        </div>)}</div>
      </div>
      <div>
        {casa ? <>
          <div className="lv-box"><h3 className="lv-sec">Mora aqui</h3>
            {dono ? <Link className="lv-dono" href={`/pessoas?p=${dono.id}`}><span className="lv-av" style={estilo({ background: corPessoa(dono.id) })}>{iniciais(dono.nome)}</span><span><b>{dono.nome}</b><small>abrir ficha</small></span></Link>
              : <p className="lv-vazio">Edite para ligar à ficha de alguém.</p>}</div>
          {outras.length > 0 && <div className="lv-box"><h3 className="lv-sec">Outras casas</h3><div className="lv-lugs">{outras.map(o => <div key={o.id} className="lv-lug"><span className="lv-ic" style={estilo({ background: cor1 })}><Icone_ nome="house" size={16} /></span><span><b>{o.nome}</b><small>{o.bairro ?? ''}</small></span></div>)}</div></div>}
          <div className="lv-box"><h3 className="lv-sec">Endereço</h3>
            {l.endereco ? <p className="lv-end">{mostrar ? l.endereco : mascarar(l.endereco)} <button className="lv-chip" onClick={() => setMostrar(!mostrar)}>{mostrar ? 'Esconder' : 'Mostrar'}</button></p> : <p className="lv-vazio">Sem endereço anotado.</p>}
            <div className="lv-priv"><Lock size={16} /><span>Endereço de casa fica só no Nucleus: não vai para o Gemini nem para serviços de fora. A rota só é buscada quando você toca em <b>Como chegar</b>.</span></div></div>
        </> : <>
          {guia}
          {fotos.length > 0 && <div className="lv-box"><h3 className="lv-sec">Fotos</h3><div className="lv-fotos">{fotos.slice(0, 8).map(v => <a key={v.id} href={fotoMundo(v.foto!)} target="_blank" rel="noreferrer"><img src={fotoMundo(v.foto!)} alt={`Visita de ${dm(v.data)}`} loading="lazy" /></a>)}</div></div>}
          {comidas.length > 0 && <div className="lv-box"><h3 className="lv-sec">Pedir de novo</h3><div className="mu-chips">{comidas.map(x => <span key={x} className="lv-chip">{x}</span>)}</div></div>}
          {com.size > 0 && <div className="lv-box"><h3 className="lv-sec">Com quem</h3><div className="lv-arvore">{[...com].sort((a, b) => b[1] - a[1]).map(([id, n]) => { const p = pessoa(id)
            return p && <Link key={id} href={`/pessoas?p=${id}`}><span className="lv-av" style={estilo({ background: corPessoa(id) })}>{iniciais(p.nome)}</span>{curto(p)}{n > 1 ? ` ×${n}` : ''}</Link> })}</div></div>}
          {(l.notas || l.endereco) && <div className="lv-box"><h3 className="lv-sec">Sobre</h3>{l.endereco && <p className="lv-suave">{l.endereco}</p>}{l.notas && <p style={{ whiteSpace: 'pre-wrap' }}>{l.notas}</p>}</div>}
        </>}
        {!casa && l.notas == null && !l.endereco && !com.size && !fotos.length && <p className="lv-vazio">Fotos, pratos e companhia aparecem aqui conforme você anota as visitas.</p>}
        <p className="lv-suave lv-ha">{ultima ? `Última vez ${haQuanto(ultima, hoje)}` : ''}</p>
      </div>
    </div>
  </>
}

function Editar({ l, pessoas, cats, fechar, salvo, apagado }: { l: Lugar | null; pessoas: Pessoa[]; cats: Categoria[]; fechar: () => void; salvo: (id: string) => void; apagado: () => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [f, setF] = useState<DadosLugar>(() => ({ id: l?.id, nome: l?.nome ?? '', tipo: l?.tipo ?? 'Restaurante', endereco: l?.endereco ?? '', bairro: l?.bairro ?? '', lat: l?.lat ?? null, lng: l?.lng ?? null,
    preco: l?.preco ?? null, indicou_id: l?.indicou_id ?? '', indicou: l?.indicou ?? '', link: l?.link ?? '', notas: l?.notas ?? '', pessoa_id: l?.pessoa_id ?? undefined }))
  const casa = f.tipo === CASA || Boolean(f.pessoa_id)
  const [opcoes, setOpcoes] = useState<Awaited<ReturnType<typeof procurar>> | null>(null)
  const [procurando, setProcurando] = useState(false)
  const [noMapa, setNoMapa] = useState(false)
  const colar = async (v: string) => {
    setF(x => ({ ...x, link: v.trim() }))
    const r = await abrirLinkMapa(v.trim())
    if (r.erro || (!r.nome && r.lat == null)) return avisar('Não consegui ler o link. Escreva o nome.')
    setF(x => ({ ...x, nome: x.nome || r.nome || '', lat: r.lat ?? x.lat, lng: r.lng ?? x.lng }))
  }
  const buscar = async () => {
    const termo = [f.nome, f.endereco].filter(Boolean).join(', ')
    if (!termo) return avisar('Escreva o nome ou o endereço.')
    setProcurando(true)
    try { const r = await procurar(termo); setOpcoes(r); if (!r.length) avisar('Não achei. Tente só o endereço ou marque no mapa.') } catch (e) { avisar((e as Error).message) }
    setProcurando(false)
  }
  const ponto: Pino[] = f.lat != null && f.lng != null ? [{ id: 'novo', lat: f.lat, lng: f.lng, nome: f.nome, letra: f.nome[0]?.toUpperCase() ?? '•', cor: visualDe(f.tipo, cats).cor, quero: false }] : []
  return (
    <Dialogo titulo={l ? 'Editar lugar' : 'Lugar'} fechar={fechar}>
      <form onSubmit={e => { e.preventDefault(); let id = ''; rodar(async () => { const r = await salvarLugar(f); id = r.id ?? ''; return r }, 'Salvo', () => salvo(id)) }}>
        <Campo nome="Nome (ou cole um link do Google Maps)"><input autoFocus={!l} required value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })}
          onPaste={e => { const v = e.clipboardData.getData('text').trim(); const link = v.match(/https?:\/\/\S+/)?.[0]; if (link) { e.preventDefault(); colar(link) } }} /></Campo>
        <div className="mu-grade2">
          <Campo nome="Categoria"><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value, ...(e.target.value === CASA ? { pessoa_id: f.pessoa_id ?? '' } : {}) })}>
            {[...cats.map(c => c.nome), ...(cats.some(c => c.nome === f.tipo) ? [] : [f.tipo])].map(t => <option key={t}>{t}</option>)}</select></Campo>
          {casa ? <Campo nome="De quem é a casa"><select value={f.pessoa_id ?? ''} onChange={e => setF({ ...f, pessoa_id: e.target.value })}><option value="">Ninguém ainda</option>{pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
          : <Campo nome="Preço"><select value={f.preco ?? ''} onChange={e => setF({ ...f, preco: e.target.value === '' ? null : Number(e.target.value) })}><option value="">—</option>{[0, 1, 2, 3, 4].map(n => <option key={n} value={n}>{preco(n)}</option>)}</select></Campo>}
          <Campo nome="Endereço"><input value={f.endereco} onChange={e => setF({ ...f, endereco: e.target.value })} /></Campo>
          <Campo nome="Bairro"><input value={f.bairro} onChange={e => setF({ ...f, bairro: e.target.value })} /></Campo>
          {!casa && <Campo nome="Quem indicou"><select value={f.indicou_id} onChange={e => setF({ ...f, indicou_id: e.target.value })}><option value="">Ninguém / outro</option>{pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>}
          {!casa && !f.indicou_id && <Campo nome="Indicado por (texto)"><input value={f.indicou} onChange={e => setF({ ...f, indicou: e.target.value })} /></Campo>}
        </div>
        <Campo nome="Notas"><textarea rows={2} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} /></Campo>
        <div className="mu-acoes">
          <button type="button" className="botao secundario" disabled={procurando} onClick={buscar}>{procurando ? 'Procurando…' : casa ? 'Procurar endereço (vai ao OpenStreetMap)' : 'Procurar endereço'}</button>
          <button type="button" className="botao secundario" onClick={() => setNoMapa(!noMapa)}>{noMapa ? 'Fechar mapa' : 'Marcar no mapa'}</button>
          <span className="mu-suave" style={{ alignSelf: 'center' }}>{f.lat != null ? 'Ponto marcado ✓' : 'Sem ponto no mapa'}</span>
        </div>
        {casa && <p className="lv-priv" style={{ marginTop: 8 }}><Lock size={16} /><span>Endereço de casa fica só no Nucleus. A busca acima só acontece se você tocar; marcar no mapa não manda nada.</span></p>}
        {opcoes?.map((o, i) => <button type="button" key={i} className="mu-linha" onClick={() => { setF({ ...f, lat: o.lat, lng: o.lng, endereco: o.endereco, bairro: o.bairro ?? f.bairro }); setOpcoes(null) }}><span className="meio"><small>{o.endereco}</small></span></button>)}
        {noMapa && <div style={{ marginTop: 10 }}><p className="mu-suave">Toque no mapa para soltar o selo.</p><Mapa pinos={ponto} aoMarcar={(lat, lng) => setF(x => ({ ...x, lat, lng }))} /></div>}
        <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar</button>
          {l && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => confirm(`Apagar ${l.nome} e as visitas?`) && rodar(() => apagarLugar(l.id), 'Apagado', apagado)}>Apagar</button>}</div>
      </form>
    </Dialogo>
  )
}

function Sorteio({ lugares, cats, abrir }: { lugares: (Lugar & { visitas: number })[]; cats: Categoria[]; abrir: (id: string) => void }) {
  const tipos = cats.map(c => c.nome)
  const [f, setF] = useState<Filtro>({})
  const [saiu, setSaiu] = useState<string | null>(null)
  const lista = candidatos(lugares, f)
  const s = lugares.find(l => l.id === saiu)
  const bairros = [...new Set(lugares.map(l => l.bairro).filter(Boolean) as string[])].sort()
  const chip = (nome: string, ativo: boolean, novo: Partial<Filtro>) => <button key={nome} className="mu-filtro" aria-pressed={ativo} onClick={() => { setF({ ...f, ...novo }); setSaiu(null) }}>{nome}</button>
  return (
    <div className="mu-bloco sorteio">
      <div className="mu-filtros">{chip('Qualquer tipo', !f.tipo, { tipo: undefined })}{tipos.filter(t => lugares.some(l => l.tipo === t)).map(t => chip(t, f.tipo === t, { tipo: t }))}</div>
      <div className="mu-filtros">{chip('Qualquer preço', f.precoMax == null, { precoMax: undefined })}{[1, 2, 3].map(n => chip(`até ${preco(n)}`, f.precoMax === n, { precoMax: n }))}
        {chip('Tanto faz', !f.fui, { fui: undefined })}{chip('Nunca fui', f.fui === 'novo', { fui: 'novo' })}{chip('Voltar', f.fui === 'volta', { fui: 'volta' })}</div>
      {bairros.length > 1 && <select className="mu-in" style={{ maxWidth: 240 }} value={f.bairro ?? ''} onChange={e => { setF({ ...f, bairro: e.target.value || undefined }); setSaiu(null) }} aria-label="Bairro"><option value="">Qualquer bairro</option>{bairros.map(b => <option key={b}>{b}</option>)}</select>}
      <div className="sorteio-palco">{s ? <button key={s.id} className="carimbo grande" style={estilo({ '--c': visualDe(s.tipo, cats).cor, '--r': '-6deg' })} onClick={() => abrir(s.id)}><b className="titulo">{s.nome}</b><small>{[s.bairro, preco(s.preco)].filter(Boolean).join(' · ')}</small></button> : <span className="mu-suave">Onde vamos hoje?</span>}</div>
      <button className="botao" disabled={!lista.length} onClick={() => setSaiu(sortear(lista, saiu, Math.random())?.id ?? null)}>{s ? 'Sortear outro' : 'Sortear'}</button>
      <small className="mu-suave">{lista.length} lugares nesse filtro</small>
    </div>
  )
}

function Passaporte({ lugares, visitas, pessoas, cats, abrir }: { lugares: Lugar[]; visitas: Visita[]; pessoas: Pessoa[]; cats: Categoria[]; abrir: (id: string) => void }) {
  const porId = new Map(lugares.map(l => [l.id, l]))
  const meses = [...new Set(visitas.map(v => v.data.slice(0, 7)))]
  const carimbados = [...new Set(visitas.map(v => v.lugar_id))].map(id => porId.get(id)!).filter(Boolean)
  return <>
    <div className="pass-capa" aria-hidden="true"><small>República dos lugares</small><span className="pass-brasao">✦</span><b className="titulo">Passaporte</b><small>Nucleus</small></div>
    <div className="mu-placar"><div><b className="titulo">{carimbados.length}</b><span>lugares carimbados</span></div><div><b className="titulo">{visitas.length}</b><span>visitas</span></div>
      <div><b className="titulo">{new Set(carimbados.map(l => l.bairro).filter(Boolean)).size}</b><span>bairros</span></div></div>
    {!visitas.length && <p className="livre">O passaporte enche a cada "Fui aqui".</p>}
    <div className="passaporte">{meses.map(m => <section key={m}><h2 className="titulo">{MESES[Number(m.slice(5)) - 1]} {m.slice(0, 4)}</h2>
      <div className="selos">{visitas.filter(v => v.data.startsWith(m)).map(v => { const l = porId.get(v.lugar_id)
        if (!l) return null
        const com = v.pessoas.map(id => pessoas.find(p => p.id === id)?.nome.split(' ')[0]).filter(Boolean).join(', ')
        return <button key={v.id} className="carimbo" style={estilo({ '--c': visualDe(l.tipo, cats).cor, '--r': `${Number(v.data.slice(8)) * 13 % 15 - 7}deg` })} onClick={() => abrir(l.id)}><b>{l.nome}</b><small>{dm(v.data)}{com && ` · ${com}`}</small></button> })}</div></section>)}</div>
  </>
}

function Importar({ lugares }: { lugares: Lugar[] }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [achados, setAchados] = useState<LugarImportado[] | null>(null)
  const [fora, setFora] = useState<Set<number>>(new Set())
  const [andamento, setAndamento] = useState('')
  // Casas ficam de fora: o endereço delas não vai a serviço de fora sem você pedir, um por um.
  const semPonto = lugares.filter(l => l.lat == null && !ehCasa(l))
  const ler = async (arquivos: File[]) => {
    try {
      const lista = (await Promise.all(arquivos.map(async a => lerTakeout(await a.text())))).flat()
      if (!lista.length) return avisar('Não achei lugares nesse arquivo.')
      setAchados(lista); setFora(new Set())
    } catch (e) { avisar(e instanceof SyntaxError ? 'Esse arquivo não é o esperado.' : (e as Error).message) }
  }
  // ponytail: até 20 por toque, 1 por segundo (regra do Nominatim); o resto fica para o próximo toque.
  const localizar = async () => {
    const achadas: Parameters<typeof posicionar>[0] = []
    const lote = semPonto.slice(0, 20)
    for (const [i, l] of lote.entries()) {
      setAndamento(`Procurando ${i + 1} de ${lote.length}…`)
      try { const [r] = await procurar([l.nome, l.endereco ?? l.bairro].filter(Boolean).join(', ')); if (r) achadas.push({ id: l.id, ...r }) } catch (e) { avisar((e as Error).message); break }
      await new Promise(ok => setTimeout(ok, 1100))
    }
    setAndamento('')
    rodar(() => posicionar(achadas), `${achadas.length} de ${lote.length} localizados. Confira no mapa.`)
  }
  return <div className="mu-pilha">
    {!achados && <label className="mu-bloco mu-foto-btn"><b>Salvos do Google Maps (Google Takeout)</b><p className="mu-suave">Os CSVs das listas ou o "Saved Places.json". Pode escolher vários.</p>
      <input type="file" accept=".csv,.json" multiple onChange={e => { ler([...e.target.files ?? []]); e.target.value = '' }} /></label>}
    {achados && <div className="mu-bloco"><div className="mu-rot">{achados.length} no arquivo<small>{achados.length - fora.size} marcados</small></div>
      <button className="mu-chip" onClick={() => setFora(fora.size ? new Set() : new Set(achados.map((_, i) => i)))}>{fora.size ? 'Marcar todos' : 'Desmarcar todos'}</button>
      {achados.map((l, i) => <label key={i} className="mu-linha"><input type="checkbox" checked={!fora.has(i)} onChange={() => setFora(s => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n })} />
        <span className="meio"><b>{l.nome}</b><small>{[l.endereco, l.notas, l.lat == null && 'sem posição no arquivo'].filter(Boolean).join(' · ')}</small></span></label>)}
      <div className="mu-acoes"><button className="botao" disabled={ocupado || fora.size === achados.length} onClick={() => rodar(async () => {
        const r = await importarLugares(achados.filter((_, i) => !fora.has(i)))
        if (!r.erro) { avisar(`${r.novos} lugares novos`); setAchados(null) }
        return r
      })}>Trazer os marcados</button><button className="botao secundario" onClick={() => setAchados(null)}>Voltar</button></div></div>}
    {semPonto.length > 0 && <div className="mu-bloco"><div className="mu-rot">{semPonto.length} sem ponto no mapa</div>
      <p className="mu-suave">Procura pelo nome, até 20 por vez. O que não achar, edite o lugar e marque no mapa.</p>
      <div className="mu-acoes"><button className="botao secundario" disabled={Boolean(andamento) || ocupado} onClick={localizar}>{andamento || 'Localizar'}</button></div></div>}
  </div>
}
