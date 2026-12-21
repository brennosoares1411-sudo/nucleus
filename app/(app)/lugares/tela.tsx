'use client'
// Lugares: "Aonde vamos?" no alto (quero ir, guia e sorteio juntos) e os lugares em fileiras de letreiros; o mapa tem aba própria.
// A ficha abre no painel do lado (folha no iPhone). O campo do alto procura e também cadastra (nome, link do Maps, "casa da Lia").
// Endereço de casa fica só aqui: não vai ao Gemini, à Agenda nem a serviço de fora (a busca no mapa só acontece quando você pede).
import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { CalendarPlus, Check, ChartNoAxesColumn, Clock, Dices, LocateFixed, Lock, MapPinPlus, Navigation, Pencil, Plus, SlidersHorizontal, Star, Tag, Upload } from 'lucide-react'
import './lugares.css'
import { haQuanto, lerTakeout, normal, sortear, type LugarImportado } from '@/lib/mundo'
import { chamar, placaDe } from '@/lib/letreiro'
import { Campo, Dialogo, EscolherFoto, dm, dma, fotoMundo, useRodar } from '../mundo-comum'
import { useItens } from '../itens'
import { Fileira } from '../cultura-nova'
import { Painel } from '../painel'
import { Dobrado, NomeArte, PaginaMundo, Placa, Volta, focarCampo } from '../mundo-novo'
import { abrirLinkMapa, apagarCategoria, apagarLugar, apagarVisita, fotoVisita, importarLugares, mudarVisita, posicionar, salvarCategoria, salvarLugar, salvarVisita, type DadosLugar } from './acoes'
import { pessoaSo } from '../pessoas/acoes'
import { CASA, CORES_CAT, ICONES, Icone, ROTINA, visualDe, type Categoria } from './categorias'
import type { Pino } from './mapa'
import { CaixaGuia, Ranking, Talheres, agoraSP, type Gasto } from './guia'
import { OCASIOES, abertoAgora, ehComer, fmtDist, hhmm, lerHorario, ondeComerAgora, type Prato } from '@/lib/comer'

const Mapa = dynamic(() => import('./mapa'), { ssr: false, loading: () => <div className="mapa" /> })

export type Lugar = { id: string; nome: string; tipo: string; endereco: string | null; bairro: string | null; lat: number | null; lng: number | null; preco: number | null; indicou: string | null; indicou_id: string | null; link: string | null; notas: string | null; pessoa_id?: string | null
  /** Guia (migração 0025): ausentes antes dela. */ talheres?: number | null; ocasioes?: string[] | null; cozinha?: string | null; horario?: string | null; preco_pessoa?: number | string | null; indicacao_link?: string | null }
export type Visita = { id: string; lugar_id: string; data: string; pessoas: string[]; comida: string | null; nota: number | null; texto: string | null; foto: string | null }
type Pessoa = { id: string; nome: string; apelido: string | null }
type Aba = 'lugares' | 'mapa' | 'comer' | 'importar'
/** O lugar com o que a tela usa o tempo todo já calculado. */
type LugarV = Lugar & { icone: string; vs: Visita[]; media: number | null; endereco_: boolean }
const preco = (n: number | null) => n == null ? '' : n ? '$'.repeat(n) : 'grátis'
const estilo = (v: Record<string, string>) => v as React.CSSProperties
const curto: (p: Pessoa) => string = chamar
export const ehCasa = (l: Pick<Lugar, 'tipo' | 'pessoa_id'>) => l.tipo === CASA || Boolean(l.pessoa_id)
const mascarar = (e: string) => e.replace(/[^\s,·-]/g, '•').replace(/•{4,}/g, '••••')
const NOME_OCASIAO: Record<string, string> = { Encontro: 'A dois', Grupo: 'Amigos' }
const semente = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Busca de endereço no Nominatim (OpenStreetMap): só quando você pede, no máximo 1 por segundo. */
async function procurar(termo: string) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&accept-language=pt-BR&countrycodes=br&q=${encodeURIComponent(termo)}`)
  if (!r.ok) throw new Error('A busca de endereço não respondeu. Tente daqui a pouco ou marque no mapa.')
  const lista = await r.json() as { lat: string; lon: string; display_name: string; address?: Record<string, string> }[]
  return lista.map(x => ({ lat: Number(x.lat), lng: Number(x.lon), endereco: x.display_name, bairro: x.address?.suburb ?? x.address?.neighbourhood ?? x.address?.city_district ?? null }))
}

/** O que o campo do alto entendeu. */
function entender(t: string, pessoas: Pessoa[]) {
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
  return { tipo: 'nome' as const, nome: v }
}

type Filtros = { ocasiao: string | null; precoMax: number | null; aberto: boolean; perto: { lat: number; lng: number } | null; tipo: string; bairro: string; fui: '' | 'novo' | 'volta' }
const SEM_FILTRO: Filtros = { ocasiao: null, precoMax: null, aberto: false, perto: null, tipo: '', bairro: '', fui: '' }

export function TelaLugares({ hoje, abrir, novo, lugares: crus, visitas, pessoas, categorias: doBanco, cats, pratos, guiaPronto, gastos, abaInicial }: { hoje: string; abrir: string | null; novo: boolean; lugares: Lugar[]; visitas: Visita[]; pessoas: Pessoa[]; categorias: Categoria[]; cats: Categoria[]; pratos: Prato[]; guiaPronto: boolean; gastos: Record<string, Gasto>; abaInicial: Aba }) {
  const { ocupado, rodar } = useRodar()
  const itens = useItens()
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [aberto, setAberto] = useState<string | null>(abrir)
  const [editando, setEditando] = useState<Lugar | 'novo' | null>(novo ? 'novo' : null)
  const [busca, setBusca] = useState('')
  const [todos, setTodos] = useState<'quero' | 'voltar' | 'fui' | null>(null)
  const [tipo, setTipo] = useState('') // filtro do "Ver todos"
  const [verCats, setVerCats] = useState(false)
  const [cat, setCat] = useState<Categoria | null>(null)
  const [completar, setCompletar] = useState<string | null>(null) // visita recém-guardada pelo "Fui"

  const lugares: LugarV[] = useMemo(() => {
    const por = new Map<string, Visita[]>()
    for (const v of visitas) por.set(v.lugar_id, [...por.get(v.lugar_id) ?? [], v])
    return crus.map(l => { const vs = por.get(l.id) ?? [], notas = vs.map(v => v.nota).filter((n): n is number => n != null), icone = l.pessoa_id ? 'house' : visualDe(l.tipo, cats).icone
      return { ...l, icone, vs, media: notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null, endereco_: ehCasa(l) || ROTINA.has(l.tipo) || placaDe(icone) === 'rua' } })
  }, [crus, visitas, cats])
  const lugar = lugares.find(l => l.id === aberto)
  const pessoaDe = (id: string | null | undefined) => id ? pessoas.find(p => p.id === id) ?? null : null
  const sair = lugares.filter(l => !l.endereco_), enderecos = lugares.filter(l => l.endereco_)
  const quero = sair.filter(l => !l.vs.length)
  const fui = sair.filter(l => l.vs.length).sort((a, b) => b.vs[0].data.localeCompare(a.vs[0].data))
  const voltar = sair.filter(l => l.vs.length && (l.media ?? 0) >= 4).sort((a, b) => b.media! - a.media! || b.vs.length - a.vs.length)
  const lembrancas = visitas.filter(v => v.foto && sair.some(l => l.id === v.lugar_id)).slice(0, 20)
  const abrirL = (id: string) => { setCompletar(null); setAberto(id) }
  const ir = (a: Aba) => { setAba(a); setTodos(null); scrollTo({ top: 0 }) }
  const verTodos = (t: typeof todos) => { setTodos(t); setTipo(''); scrollTo({ top: 0 }) }

  // "Fui": guarda a visita de hoje na hora e abre a ficha para completar. Tocar de novo no mesmo dia só reabre a visita.
  const fuiHoje = (l: LugarV) => {
    const ja = l.vs.find(v => v.data === hoje)
    if (ja) { setAberto(l.id); return setCompletar(ja.id) }
    let id = ''
    rodar(async () => { const r = await salvarVisita({ lugar_id: l.id, data: hoje, pessoas: [], comida: '', nota: null, texto: '', foto: null }); id = r.id ?? ''; return r }, 'Visita de hoje guardada', () => { setAberto(l.id); setCompletar(id) })
  }
  // Só o nome público do lugar vai para a Agenda; casa de alguém nunca tem este botão.
  const marcar = (l: Lugar) => itens.abrir({ tipo: 'evento', titulo: l.nome, data: hoje, hora: 1200, local: [l.nome, l.endereco ?? l.bairro].filter(Boolean).join(', ') })

  const q = normal(busca)
  const achados = !q ? [] : lugares.filter(l => normal([l.nome, l.bairro, l.tipo, l.cozinha, pessoaDe(l.pessoa_id)?.nome, ...pratos.filter(p => p.lugar_id === l.id).flatMap(p => [p.nome, p.categoria])].filter(Boolean).join(' ')).includes(q))
    .sort((a, b) => Number(normal(b.nome).includes(q)) - Number(normal(a.nome).includes(q)))
  const ent = entender(busca, pessoas)
  const adicionar = () => {
    if (!ent) return
    let id = ''
    rodar(async () => {
      const base: DadosLugar = { nome: '', tipo: 'Restaurante', endereco: '', bairro: '', lat: null, lng: null, preco: null, indicou_id: '', indicou: '', link: '', notas: '' }
      let dados: DadosLugar
      if (ent.tipo === 'link') {
        const r = await abrirLinkMapa(ent.link)
        if (r.erro || (!r.nome && r.lat == null)) return { erro: 'Não consegui ler o link. Escreva o nome.' }
        dados = { ...base, nome: r.nome ?? 'Lugar do link', lat: r.lat ?? null, lng: r.lng ?? null, link: ent.link }
      } else if (ent.tipo === 'casa') {
        let pid = ent.pessoa?.id
        if (!pid) { const r = await pessoaSo(ent.quem); if (r.erro) return r; pid = r.id }
        dados = { ...base, nome: ent.nome, tipo: CASA, pessoa_id: pid ?? null }
      } else dados = { ...base, nome: ent.nome }
      const r = await salvarLugar(dados); id = r.id ?? ''
      return r
    }, 'Guardado. Complete quando quiser.', () => { setBusca(''); if (id) abrirL(id) })
  }

  const legenda = (l: LugarV) => l.endereco_ ? [ehCasa(l) ? CASA : l.tipo, ehCasa(l) ? '' : l.bairro].filter(Boolean).join(' · ')
    : l.vs.length ? [l.media && `${l.media.toFixed(1).replace('.0', '').replace('.', ',')} ★`, dm(l.vs[0].data), l.bairro].filter(Boolean).join(' · ') : [l.bairro ?? l.tipo, preco(l.preco)].filter(Boolean).join(' · ')
  const placa = (l: LugarV, altura?: number) => <Placa id={l.id} nome={l.nome} icone={l.icone} bairro={l.bairro} altura={altura} />
  const cartao = (l: LugarV, comFui = false) => comFui
    ? <div key={l.id} className="lu-cf"><button className="mn-lc" aria-label={l.nome} onClick={() => abrirL(l.id)}>{placa(l)}</button><small>{legenda(l)}</small><button className="lu-fui" disabled={ocupado} aria-label={`Fui a ${l.nome} hoje`} onClick={() => fuiHoje(l)}><Check size={18} />Fui</button></div>
    : <button key={l.id} className="mn-lc" onClick={() => abrirL(l.id)}>{placa(l)}<small>{legenda(l)}</small></button>
  const lista = todos && { quero, voltar, fui }[todos], nomeLista = { quero: 'Quero ir', voltar: 'Voltar sempre', fui: 'Já fui' }
  const icones = new Map(cats.map(c => [c.nome, c.icone]))

  return (
    <PaginaMundo titulo="Lugares" dica="Procurar, adicionar ou colar link do Maps" busca={busca} setBusca={setBusca} ocupado={ocupado}
      achados={achados.map(l => ({ id: l.id, arte: placa(l), nome: l.nome, sub: [ehCasa(l) ? CASA : l.tipo, l.cozinha, l.bairro].filter(Boolean).join(' · '), abrir: () => abrirL(l.id) }))}
      adicionar={!ent ? null : ent.tipo === 'link' ? { nome: 'Adicionar o lugar deste link', sub: 'lê o nome e o ponto no mapa', fn: adicionar }
        : ent.tipo === 'casa' ? { nome: `Adicionar ${ent.nome}`, sub: `${ent.pessoa ? `ligada à ficha de ${ent.pessoa.nome}` : `cadastra ${ent.quem} em Pessoas`}, endereço privado`, fn: adicionar }
          : { nome: `Adicionar ${ent.nome}`, sub: 'entra em Quero ir', fn: adicionar }}
      menu={[
        { nome: 'Preencher ficha completa', icone: MapPinPlus, onClick: () => setEditando('novo') },
        { nome: 'Ranking e gastos', icone: ChartNoAxesColumn, onClick: () => ir('comer') },
        { nome: 'Categorias', icone: Tag, onClick: () => setVerCats(true) },
        { nome: 'Importar do Google Maps', icone: Upload, onClick: () => ir('importar') },
      ]}
      abas={[{ id: 'lugares', nome: 'Lugares' }, { id: 'mapa', nome: 'Mapa' }]} aba={aba === 'comer' || aba === 'importar' ? null : aba} mudar={ir}
      painel={<>
        {lugar && <Ficha key={lugar.id} l={lugar} placa={placa(lugar, placaDe(lugar.icone) === 'toldo' ? 26 : 30)} lugares={lugares} visitas={visitas} pessoas={pessoas} hoje={hoje} completar={completar} setCompletar={setCompletar}
          fui={() => fuiHoje(lugar)} marcar={lugar.endereco_ ? undefined : () => marcar(lugar)} abrir={abrirL} editar={() => setEditando(lugar)} fechar={() => { setAberto(null); setCompletar(null) }}
          guia={ehComer(lugar, icones) ? <CaixaGuia key={lugar.id} l={lugar} pratos={pratos.filter(p => p.lugar_id === lugar.id)} gasto={gastos[lugar.id]} pronto={guiaPronto} /> : null} />}
        {editando && <Editar l={editando === 'novo' ? null : editando} pessoas={pessoas} cats={cats} fechar={() => setEditando(null)} salvo={id => { setEditando(null); abrirL(id) }} apagado={() => { setEditando(null); setAberto(null) }} />}
        {verCats && <Dialogo titulo="Categorias" fechar={() => setVerCats(false)}>
          <div className="lu-cats">{cats.map(c => { const I = Icone(c.icone), n = crus.filter(l => l.tipo === c.nome).length
            return <button key={c.nome} onClick={() => setCat(doBanco.find(b => b.nome === c.nome) ?? { ...c })}><span className="lv-ic" style={estilo({ background: c.cor })}><I size={18} /></span><b>{c.nome}</b><small>{n || ''}</small></button> })}</div>
          <div className="mu-acoes"><button className="botao" onClick={() => setCat({ nome: '', icone: 'stethoscope', cor: CORES_CAT[7] })}><Plus size={17} />Nova categoria</button></div></Dialogo>}
        {cat && <NovaCategoria c={cat} fechar={() => setCat(null)} />}
      </>}>

      {aba === 'lugares' && !lugares.length && <section className="mn-vz"><div><h2 className="titulo">Aonde você quer ir?</h2>
        <p>Cole um link do Google Maps ou escreva o nome de um lugar no campo do alto. Ele ganha um letreiro e entra no sorteio.</p>
        <div className="mn-chs"><button className="mn-bt" onClick={focarCampo}><Plus />Adicionar lugar</button><button className="mn-bt s" onClick={() => ir('importar')}>Importar do Google Maps</button></div></div>
        <div className="mn-ex" aria-hidden>{[['Cantina', 'utensils'], ['Bar do Zé', 'wine'], ['Café', 'coffee'], ['Museu', 'landmark']].map(([n, i]) => <Placa key={n} id={n} nome={n} icone={i} />)}</div></section>}

      {aba === 'lugares' && lugares.length > 0 && !todos && <>
        {sair.length > 0 && <Aonde sair={sair} hoje={hoje} placa={placa} abrir={abrirL} marcar={marcar} dica={l => pessoaDe(l.indicou_id) ? curto(pessoaDe(l.indicou_id)!) : l.indicou} />}
        {quero.length > 0 ? <Fileira titulo="Quero ir" n={quero.length} classe="lu" verTudo={quero.length > 4 ? () => verTodos('quero') : undefined}>{quero.slice(0, 24).map(l => cartao(l, true))}</Fileira>
          : <p className="mn-nada">Nada em Quero ir. Escreva um lugar no campo do alto para guardar.</p>}
        {lembrancas.length > 0 && <Fileira titulo="Lembranças" classe="fo">{lembrancas.map(v => { const l = lugares.find(x => x.id === v.lugar_id)!, com = v.pessoas.map(id => pessoaDe(id)).filter((p): p is Pessoa => Boolean(p)).map(curto)
          return <button key={v.id} className="lu-lem" onClick={() => abrirL(l.id)}><img src={fotoMundo(v.foto!)} alt="" loading="lazy" /><span><b className="titulo">{l.nome}</b><small>{dm(v.data)}{com.length ? `, com ${com.join(', ')}` : ''}</small></span></button> })}</Fileira>}
        {voltar.length > 0 && <Fileira titulo="Voltar sempre" n={voltar.length} classe="lu" verTudo={voltar.length > 4 ? () => verTodos('voltar') : undefined}>{voltar.slice(0, 24).map(l => cartao(l))}</Fileira>}
        {fui.length > 0 && <Fileira titulo="Fui há pouco" n={fui.length} classe="lu" verTudo={fui.length > 4 ? () => verTodos('fui') : undefined}>{fui.slice(0, 24).map(l => cartao(l))}</Fileira>}
        {enderecos.length > 0 && <Dobrado titulo="Endereços" sub={[...new Set(enderecos.map(l => ehCasa(l) ? 'casas' : l.tipo.toLowerCase()))].slice(0, 4).join(', ')}><div className="mn-grade lu">{enderecos.map(l => cartao(l))}</div></Dobrado>}
      </>}
      {aba === 'lugares' && lista && <><Volta para="Lugares" titulo={nomeLista[todos]} n={lista.length} voltar={() => setTodos(null)} />
        {new Set(lista.map(l => l.tipo)).size > 1 && <div className="mn-chs" style={{ marginBottom: 16 }}>{[...new Set(lista.map(l => l.tipo))].map(t => <button key={t} className="mn-ch" aria-pressed={tipo === t} onClick={() => setTipo(tipo === t ? '' : t)}>{t}</button>)}</div>}
        <div className="mn-grade lu">{lista.filter(l => !tipo || l.tipo === tipo).map(l => cartao(l, todos === 'quero'))}</div></>}

      {aba === 'mapa' && <NoMapa lugares={lugares} cats={cats} abrir={abrirL} importar={() => ir('importar')} />}
      {aba === 'comer' && <><Volta para="Lugares" titulo="Ranking e gastos" voltar={() => ir('lugares')} /><Ranking lugares={lugares} pratos={pratos} gastos={gastos} cats={cats} pronto={guiaPronto} abrir={abrirL} /></>}
      {aba === 'importar' && <><Volta para="Lugares" titulo="Importar do Google Maps" voltar={() => ir('lugares')} /><Importar lugares={crus} /></>}
    </PaginaMundo>
  )
}

/** Aonde vamos: uma sugestão grande por dia, com os filtros do guia e o sorteio. */
function Aonde({ sair, hoje, placa, abrir, marcar, dica }: { sair: LugarV[]; hoje: string; placa: (l: LugarV) => React.ReactNode; abrir: (id: string) => void; marcar: (l: Lugar) => void; dica: (l: Lugar) => string | null }) {
  const { avisar } = useRodar()
  const [f, setF] = useState(SEM_FILTRO)
  const [mais, setMais] = useState(false), [achando, setAchando] = useState(false)
  const [saiu, setSaiu] = useState<string | null>(null)
  const muda = (x: Partial<Filtros>) => { setF({ ...f, ...x }); setSaiu(null) }
  // Entra o que você quer conhecer e o que valeu a pena; o que levou nota baixa só aparece se você pedir "Já fui".
  const pool = sair.filter(l => (f.fui === 'novo' ? !l.vs.length : f.fui === 'volta' ? l.vs.length : !l.vs.length || l.media == null || l.media >= 4) && (!f.tipo || l.tipo === f.tipo) && (!f.bairro || l.bairro === f.bairro))
  const { dia, min } = agoraSP()
  const res = ondeComerAgora(pool, { perto: f.perto, aberto: f.aberto, precoMax: f.precoMax, ocasiao: f.ocasiao }, dia, min)
  const lista = res.map(x => x.l).sort((a, b) => a.id.localeCompare(b.id)) // ordem fixa: a sugestão do dia não pula sozinha
  const l = lista.find(x => x.id === saiu) ?? (lista.length ? lista[semente(hoje) % lista.length] : null)
  const dist = l && res.find(x => x.l.id === l.id)?.dist
  const ab = l && abertoAgora(lerHorario(l.horario), dia, min)
  const localizar = () => {
    if (f.perto) return muda({ perto: null })
    if (!navigator.geolocation) return avisar('Este aparelho não dá a localização.')
    setAchando(true)
    navigator.geolocation.getCurrentPosition(p => { setAchando(false); muda({ perto: { lat: p.coords.latitude, lng: p.coords.longitude } }) },
      () => { setAchando(false); avisar('Sem permissão de localização. No iPhone: Ajustes › Privacidade › Serviços de Localização.') }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 })
  }
  const ocasioes = OCASIOES.filter(o => sair.some(x => x.ocasioes?.includes(o)))
  const bairros = [...new Set(sair.map(x => x.bairro).filter((b): b is string => Boolean(b)))].sort((a, b) => a.localeCompare(b)), tipos = [...new Set(sair.map(x => x.tipo))]
  const passeio = tipos.find(t => t === 'Passeio')
  const chip = (nome: React.ReactNode, on: boolean, fn: () => void, chave: string) => <button key={chave} className="mn-ch" aria-pressed={on} onClick={fn}>{nome}</button>
  return <section className="lu-ond">
    <h2 className="titulo">Aonde vamos?</h2>
    {l ? <button key={l.id} className="lu-gira" aria-label={`Abrir ${l.nome}`} onClick={() => abrir(l.id)}>{placa(l)}</button> : <div className="mn-nada lu-gira">Nenhum lugar com esses filtros. Tire um deles ou aumente o preço.</div>}
    <div className="lu-filtros"><div className="mn-chs">
      {ocasioes.map(o => chip(NOME_OCASIAO[o] ?? o, f.ocasiao === o, () => muda({ ocasiao: f.ocasiao === o ? null : o }), o))}
      {passeio && chip('Passeio', f.tipo === passeio, () => muda({ tipo: f.tipo === passeio ? '' : passeio }), 'passeio')}
      {chip('Até $$', f.precoMax === 2, () => muda({ precoMax: f.precoMax === 2 ? null : 2 }), 'preco')}
      {sair.some(x => x.horario) && chip(<><Clock />Aberto agora</>, f.aberto, () => muda({ aberto: !f.aberto }), 'aberto')}
      {chip(<><LocateFixed />{achando ? 'Achando…' : 'Perto'}</>, Boolean(f.perto), localizar, 'perto')}
      {chip(<><SlidersHorizontal />Mais filtros</>, mais, () => setMais(!mais), 'mais')}</div>
      {mais && <div className="mn-chs">
        <select className="mn-sel" aria-label="Tipo" value={f.tipo} onChange={e => muda({ tipo: e.target.value })}><option value="">Qualquer tipo</option>{tipos.map(t => <option key={t}>{t}</option>)}</select>
        <select className="mn-sel" aria-label="Bairro" value={f.bairro} onChange={e => muda({ bairro: e.target.value })}><option value="">Qualquer bairro</option>{bairros.map(b => <option key={b}>{b}</option>)}</select>
        <select className="mn-sel" aria-label="Preço" value={f.precoMax ?? ''} onChange={e => muda({ precoMax: e.target.value ? Number(e.target.value) : null })}><option value="">Qualquer preço</option>{[1, 2, 3].map(n => <option key={n} value={n}>Até {preco(n)}</option>)}</select>
        <select className="mn-sel" aria-label="Já fui" value={f.fui} onChange={e => muda({ fui: e.target.value as Filtros['fui'] })}><option value="">Novos e bons</option><option value="novo">Nunca fui</option><option value="volta">Já fui</option></select></div>}
    </div>
    <div className="lu-info">{l && <p><b>{[l.tipo, l.cozinha].filter(Boolean).join(', ')}</b>{[l.bairro, preco(l.preco), dist != null && `a ${fmtDist(dist)}`, ab && (ab.aberto ? `aberto${ab.ate != null ? ` até ${hhmm(ab.ate)}` : ''}` : ab.abre != null ? `abre ${hhmm(ab.abre)}` : 'fechado hoje')].filter(Boolean).map(x => ` · ${x}`)}<br />
      {l.vs.length ? `Você foi ${l.vs.length === 1 ? 'uma vez' : `${l.vs.length} vezes`}${l.media ? ` e deu ${l.media.toFixed(1).replace('.0', '').replace('.', ',')} de 5` : ''}.` : `Você ainda não foi${dica(l) ? `. Dica: ${dica(l)}` : ''}.`}</p>}
      <div className="mn-chs"><button className="mn-bt" disabled={lista.length < 2} onClick={() => setSaiu(sortear(lista, l?.id ?? null, Math.random())?.id ?? null)}><Dices />Sortear outro</button>
        {l && <button className="mn-bt s" onClick={() => marcar(l)}><CalendarPlus />Marcar</button>}</div></div>
  </section>
}

function NoMapa({ lugares, cats, abrir, importar }: { lugares: LugarV[]; cats: Categoria[]; abrir: (id: string) => void; importar: () => void }) {
  const [f, setF] = useState('')
  const comPonto = lugares.filter(l => l.lat != null && l.lng != null)
  const passa = (l: LugarV) => !f || (f === '__quero' ? !l.vs.length && !l.endereco_ : f === '__fui' ? l.vs.length > 0 : f === CASA ? ehCasa(l) : l.tipo === f)
  const pinos = useMemo(() => comPonto.filter(passa).map((l): Pino => ({ id: l.id, lat: l.lat!, lng: l.lng!, nome: l.nome, letra: l.nome[0]?.toUpperCase() ?? '•', cor: visualDe(l.tipo, cats).cor, quero: !l.vs.length && !l.endereco_, placa: true })), [lugares, cats, f]) // eslint-disable-line react-hooks/exhaustive-deps
  const chips: [string, string][] = [['__quero', 'Quero ir'], ['__fui', 'Já fui'], ...[...new Set(comPonto.map(l => ehCasa(l) ? CASA : l.tipo))].map((t): [string, string] => [t, t])]
  const sem = lugares.length - comPonto.length
  return <>
    <div className={`lu-mapa${f ? ' lu-filtrado' : ''}`}><Mapa pinos={pinos} aoAbrir={abrir} /><div className="mn-chs">{chips.map(([id, n]) => <button key={id} className="mn-ch" aria-pressed={f === id} onClick={() => setF(f === id ? '' : id)}>{n}</button>)}</div></div>
    {sem > 0 && <p className="mn-aviso">{sem} {sem === 1 ? 'lugar está' : 'lugares estão'} sem ponto no mapa. <button onClick={importar}>Localizar</button></p>}
  </>
}

function NovaCategoria({ c, fechar }: { c: Categoria; fechar: () => void }) {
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
        <div className="lu-cores">{CORES_CAT.map(k => <button type="button" key={k} aria-pressed={f.cor === k} aria-label={`Cor ${k}`} style={estilo({ background: k })} onClick={() => setF({ ...f, cor: k })} />)}</div>
        <div className="mu-acoes"><button className="botao" disabled={ocupado}>{c.id ? 'Guardar' : 'Criar'}</button>
          {c.id && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => confirm(`Apagar a categoria ${c.nome}? Os lugares continuam.`) && rodar(() => apagarCategoria(c.id!), 'Apagada', fechar)}>Apagar</button>}</div>
      </form>
    </Dialogo>
  )
}

/** Completa a visita guardada: nota, com quem, o que pediu, foto. Serve ao "Fui" e a corrigir uma visita antiga. */
function CompletarVisita({ v, casa, pessoas, recentes, hoje, nova, fechar }: { v: Visita; casa: boolean; pessoas: Pessoa[]; recentes: string[]; hoje: string; nova: boolean; fechar: () => void }) {
  const { ocupado, rodar } = useRodar()
  const [f, setF] = useState({ data: v.data, pessoas: v.pessoas, comida: v.comida ?? '', nota: v.nota, texto: v.texto ?? '' })
  const [quem, setQuem] = useState('')
  const alterna = (id: string) => { setF({ ...f, pessoas: f.pessoas.includes(id) ? f.pessoas.filter(x => x !== id) : [...f.pessoas, id] }); setQuem('') }
  const perto = [...new Set([...f.pessoas, ...recentes])].map(id => pessoas.find(p => p.id === id)).filter((p): p is Pessoa => Boolean(p))
  const chips = quem.trim() ? pessoas.filter(p => normal(`${p.nome} ${p.apelido ?? ''}`).includes(normal(quem))).slice(0, 8) : (perto.length ? perto : pessoas).slice(0, Math.max(7, f.pessoas.length))
  return <form className="lu-ok" onSubmit={e => { e.preventDefault(); rodar(() => mudarVisita(v.id, f), 'Visita completa', fechar) }}>
    <b>{nova ? 'Visita de hoje guardada. Quer completar?' : `Visita de ${dma(v.data)}`}</b>
    {!casa && <div className="mn-estr" role="group" aria-label="Nota">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-pressed={(f.nota ?? 0) >= n} aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`} onClick={() => setF({ ...f, nota: f.nota === n ? null : n })}><Star /></button>)}</div>}
    {pessoas.length > 0 && <div className="mn-chs">{chips.map(p => <button type="button" key={p.id} className="mn-ch" aria-pressed={f.pessoas.includes(p.id)} onClick={() => alterna(p.id)}>{curto(p)}</button>)}
      <input value={quem} onChange={e => setQuem(e.target.value)} placeholder="Outra pessoa" aria-label="Procurar outra pessoa" /></div>}
    {!casa && <input value={f.comida} onChange={e => setF({ ...f, comida: e.target.value })} placeholder="O que pediu" aria-label="O que pediu" />}
    <textarea rows={2} value={f.texto} onChange={e => setF({ ...f, texto: e.target.value })} placeholder="Como foi" aria-label="Como foi" />
    <label className="lu-quando">Quando<input type="date" max={hoje} value={f.data} onChange={e => setF({ ...f, data: e.target.value || v.data })} /></label>
    <div className="mn-chs"><button className="mn-bt" disabled={ocupado}>Guardar</button><EscolherFoto rotulo={v.foto ? 'Trocar foto' : 'Foto'} aoEscolher={d => rodar(() => fotoVisita(v.id, d), 'Foto salva')} />
      <button type="button" className="mn-x lu-larga" onClick={fechar}>{nova ? 'Agora não' : 'Cancelar'}</button></div>
  </form>
}

function Ficha({ l, placa, lugares, visitas, pessoas, hoje, completar, setCompletar, fui, marcar, abrir, editar, fechar, guia }: { l: LugarV; placa: React.ReactNode; lugares: LugarV[]; visitas: Visita[]; pessoas: Pessoa[]; hoje: string
  completar: string | null; setCompletar: (id: string | null) => void; fui: () => void; marcar?: () => void; abrir: (id: string) => void; editar: () => void; fechar: () => void; guia?: React.ReactNode }) {
  const { ocupado, rodar } = useRodar()
  const [mostrar, setMostrar] = useState(false)
  const [tudo, setTudo] = useState(false)
  useEffect(() => { if (!mostrar) return; const t = setTimeout(() => setMostrar(false), 10000); return () => clearTimeout(t) }, [mostrar])
  const pessoa = (id: string) => pessoas.find(x => x.id === id)
  const casa = ehCasa(l), dono = l.pessoa_id ? pessoa(l.pessoa_id) : undefined
  const indicou = pessoas.find(p => p.id === l.indicou_id)?.nome ?? l.indicou
  // "Como chegar" só monta a rota quando você toca.
  const rota = () => window.open(l.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}` : l.link ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(casa ? l.endereco ?? l.nome : `${l.nome} ${l.endereco ?? l.bairro ?? ''}`)}`, '_blank', 'noreferrer')
  const com = new Map<string, number>()
  for (const v of l.vs) for (const id of v.pessoas) com.set(id, (com.get(id) ?? 0) + 1)
  const comidas = [...new Set(l.vs.flatMap(v => (v.comida ?? '').split(/[,;]/).map(s => s.trim()).filter(Boolean)))].slice(0, 8)
  const fotos = l.vs.filter(v => v.foto)
  const outras = dono ? lugares.filter(x => x.pessoa_id === dono.id && x.id !== l.id) : []
  const recentes = [...new Set(visitas.slice(0, 40).flatMap(v => v.pessoas))]
  const completando = l.vs.find(v => v.id === completar)
  const sobre = ([['Preço', preco(l.preco)], ['Bairro', l.bairro], ['Endereço', !casa && l.endereco], ['Dica de', !casa && indicou], ['Notas', l.notas], ['Última vez', l.vs[0] && haQuanto(l.vs[0].data, hoje)]] as [string, string | false | null | undefined][]).filter(x => x[1])

  return <Painel titulo={l.nome} classe="mn-pn" fechar={fechar} alto={placa}>
    <div className="mn-chs"><button className="mn-bt" disabled={ocupado} onClick={fui}><Check />Fui hoje</button><button className="mn-bt s" onClick={rota}><Navigation />Como chegar</button>
      {marcar && <button className="mn-bt s" onClick={marcar}><CalendarPlus />Marcar</button>}<button className="mn-bt s" onClick={editar}><Pencil />Editar</button></div>
    {completando && <CompletarVisita key={completando.id} v={completando} nova={completando.data === hoje && !completando.nota && !completando.pessoas.length && !completando.texto} casa={casa} pessoas={pessoas} recentes={recentes} hoje={hoje} fechar={() => setCompletar(null)} />}

    {casa && <><section><h3>Endereço</h3>
      {l.endereco ? <p className="lu-end">{mostrar ? l.endereco : mascarar(l.endereco)} <button className="mn-ch" onClick={() => setMostrar(!mostrar)}>{mostrar ? 'Esconder' : 'Mostrar'}</button></p> : <p className="mn-sv">Sem endereço anotado. Toque em Editar para pôr.</p>}
      <p className="mn-sv lu-priv"><Lock size={16} />Fica só no Nucleus. Não vai para a IA nem para serviços de fora; a rota só é buscada quando você toca em Como chegar.</p></section>
      <section><h3>Mora aqui</h3>{dono ? <div className="mn-mini"><Link className="mn-pc" href={`/pessoas?p=${dono.id}`}><NomeArte id={dono.id} nome={curto(dono)} /></Link></div> : <p className="mn-sv">Edite para ligar à ficha de alguém.</p>}</section>
      {outras.length > 0 && <section><h3>Outras casas</h3><div className="mn-chs">{outras.map(o => <button key={o.id} className="mn-ch" onClick={() => abrir(o.id)}>{o.nome}</button>)}</div></section>}</>}

    <section><h3>{casa ? 'Sobre' : <>{[l.tipo, l.cozinha].filter(Boolean).join(', ')} <Talheres n={l.talheres} tam={17} /></>}</h3>
      {sobre.length ? <div className="mn-kv">{sobre.flatMap(([k, v]) => [<span key={k}>{k}</span>, <span key={`${k}v`} style={{ whiteSpace: 'pre-wrap' }}>{v}</span>])}</div> : <p className="mn-sv">Nada anotado ainda.</p>}</section>
    {guia}
    {fotos.length > 0 && <section><h3>Fotos</h3><div className="mn-mini">{fotos.slice(0, 9).map(v => <a key={v.id} href={fotoMundo(v.foto!)} target="_blank" rel="noreferrer"><img className="lu-foto" src={fotoMundo(v.foto!)} alt={`Visita de ${dm(v.data)}`} loading="lazy" /></a>)}</div></section>}
    {comidas.length > 0 && <section><h3>Já pedi</h3><div className="mn-chs">{comidas.map(x => <span key={x} className="mn-ch">{x}</span>)}</div></section>}
    <section><h3>Visitas{l.vs.length > 1 && ` (${l.vs.length})`}</h3>
      {!l.vs.length && <p className="mn-sv">{casa ? 'Nenhuma visita anotada.' : 'Você ainda não foi.'}</p>}
      <div className="mn-tl">{l.vs.slice(0, tudo ? undefined : 6).map(v => { const gente = v.pessoas.map(pessoa).filter((p): p is Pessoa => Boolean(p)).map(curto).join(', ')
        return <div key={v.id}><span>{v.data.startsWith(hoje.slice(0, 4)) ? dm(v.data) : dma(v.data)}</span>
          <span><b>{v.nota ? '★'.repeat(v.nota) : casa ? 'Visita' : 'Sem nota'}</b>{gente && ` com ${gente}`}{(v.comida || v.texto) && <p>{[v.comida, v.texto].filter(Boolean).join('. ')}</p>}</span>
          <span className="lu-v-ac"><button className="mn-x" aria-label="Editar visita" onClick={e => { setCompletar(v.id); e.currentTarget.closest('.pn')?.scrollTo({ top: 0, behavior: 'smooth' }) }}><Pencil size={16} /></button>
            <button className="mn-x" disabled={ocupado} aria-label="Apagar visita" onClick={() => confirm('Apagar esta visita?') && rodar(() => apagarVisita(v.id))}>×</button></span></div> })}</div>
      {l.vs.length > 6 && <button className="mn-lnk" onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar menos' : `Ver todas (${l.vs.length})`}</button>}</section>
    {com.size > 0 && !casa && <section><h3>Com quem</h3><div className="mn-mini">{[...com].sort((a, b) => b[1] - a[1]).map(([id, n]) => { const p = pessoa(id)
      return p && <Link key={id} className="mn-pc" href={`/pessoas?p=${id}`}><NomeArte id={id} nome={curto(p)} />{n > 1 && <small>{n} vezes</small>}</Link> })}</div></section>}
  </Painel>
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
