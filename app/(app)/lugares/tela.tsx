'use client'
// Lugares: mapa de selos, lugar e visitas, sorteio, passaporte e importação.
import { useState } from 'react'
import { MapPin, Upload } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import './visual.css'
import { candidatos, haQuanto, lerTakeout, normal, sortear, type Filtro, type LugarImportado } from '@/lib/mundo'
import { Campo, Dialogo, EscolherFoto, MESES, dm, dma, fotoMundo, useRodar } from '../mundo-comum'
import { abrirLinkMapa, apagarLugar, apagarVisita, fotoVisita, importarLugares, posicionar, salvarLugar, salvarVisita, type DadosLugar, type DadosVisita } from './acoes'
import Mapa, { type Pino } from './mapa'

export type Lugar = { id: string; nome: string; tipo: string; endereco: string | null; bairro: string | null; lat: number | null; lng: number | null; preco: number | null; indicou: string | null; indicou_id: string | null; link: string | null; notas: string | null }
export type Visita = { id: string; lugar_id: string; data: string; pessoas: string[]; comida: string | null; nota: number | null; texto: string | null; foto: string | null }
type Pessoa = { id: string; nome: string; apelido: string | null }
type Aba = 'mapa' | 'sorteio' | 'passaporte' | 'importar'
const TIPOS: Record<string, string> = { Restaurante: '#ff6d4d', Bar: '#d38bff', 'Café': '#ffb51f', Passeio: '#5b8cff', Parque: '#34d27f', Outro: '#2dd2bf' }
const cor = (t: string) => TIPOS[t] ?? TIPOS.Outro
const preco = (n: number | null) => n == null ? '' : n ? '$'.repeat(n) : 'grátis'
const estilo = (v: Record<string, string>) => v as React.CSSProperties

/** Busca de endereço no Nominatim (OpenStreetMap): só quando você pede, no máximo 1 por segundo. */
async function procurar(termo: string) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&accept-language=pt-BR&countrycodes=br&q=${encodeURIComponent(termo)}`)
  if (!r.ok) throw new Error('A busca de endereço não respondeu. Tente daqui a pouco ou marque no mapa.')
  const lista = await r.json() as { lat: string; lon: string; display_name: string; address?: Record<string, string> }[]
  return lista.map(x => ({ lat: Number(x.lat), lng: Number(x.lon), endereco: x.display_name, bairro: x.address?.suburb ?? x.address?.neighbourhood ?? x.address?.city_district ?? null }))
}

export function TelaLugares({ hoje, abrir, novo, lugares, visitas, pessoas }: { hoje: string; abrir: string | null; novo: boolean; lugares: Lugar[]; visitas: Visita[]; pessoas: Pessoa[] }) {
  const [aba, setAba] = useState<Aba>('mapa')
  const [aberto, setAberto] = useState(abrir)
  const [editando, setEditando] = useState<Lugar | 'novo' | null>(novo ? 'novo' : null)
  const [estado, setEstado] = useState<'' | 'fui' | 'quero'>('')
  const [tipo, setTipo] = useState('')
  const [busca, setBusca] = useState('')
  const porLugar = new Map<string, Visita[]>()
  for (const v of visitas) porLugar.set(v.lugar_id, [...porLugar.get(v.lugar_id) ?? [], v])
  const dele = (id: string) => porLugar.get(id) ?? []
  const tipos = [...new Set([...Object.keys(TIPOS), ...lugares.map(l => l.tipo)])]
  const filtrados = lugares.filter(l => (!estado || (estado === 'fui') === dele(l.id).length > 0) && (!tipo || l.tipo === tipo) && (!busca || normal(`${l.nome} ${l.bairro ?? ''}`).includes(normal(busca))))
  const pinos: Pino[] = filtrados.filter(l => l.lat != null && l.lng != null).map(l => ({ id: l.id, lat: l.lat!, lng: l.lng!, nome: l.nome, letra: l.nome[0].toUpperCase(), cor: cor(l.tipo), quero: !dele(l.id).length }))
  const lugar = lugares.find(l => l.id === aberto)
  const carimbados = lugares.filter(l => dele(l.id).length).length
  const chip = (ativo: boolean, nome: string, f: () => void) => <button key={nome} className="mu-filtro" aria-pressed={ativo} onClick={f}>{nome}</button>

  return (
    <main className="lugares-v" style={estilo({ '--cor': 'var(--mundo)' })}>
      <Topo icone={MapPin} titulo="Lugares" resumo={[`${lugares.length} ${lugares.length === 1 ? 'lugar' : 'lugares'}`, `${carimbados} carimbados`, lugares.length - carimbados ? `${lugares.length - carimbados} para conhecer` : ''].filter(Boolean).join(' · ')}
        acoes={<><MenuMais itens={[{ nome: 'Importar do Google Maps', icone: Upload, onClick: () => setAba('importar') }]} /><BotaoNovo nome="Lugar" onClick={() => setEditando('novo')} /></>}
        aba={aba} mudar={setAba} abas={[{ id: 'mapa', nome: 'Mapa', n: lugares.length }, { id: 'sorteio', nome: 'Sorteio' }, { id: 'passaporte', nome: 'Passaporte', n: carimbados || null }]} />
      {aba === 'importar' && <div className="topo-barra"><button className="mu-chip" onClick={() => setAba('mapa')}>← Voltar ao mapa</button><b>Importar do Google Maps</b></div>}

      {aba === 'mapa' && <>
        <div className="mu-filtros">{chip(!estado, 'Todos', () => setEstado(''))}{chip(estado === 'fui', 'Já fui', () => setEstado('fui'))}{chip(estado === 'quero', 'Quero ir', () => setEstado('quero'))}
          <select className="mu-filtro mu-tipo" value={tipo} onChange={e => setTipo(e.target.value)} aria-label="Tipo de lugar"><option value="">Todos os tipos</option>{tipos.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
        <div className="mu-duas">
          <div className="mapa-dobrado"><Mapa pinos={pinos} aoAbrir={setAberto} /><p className="mu-suave">Selo cheio: já fui. Tracejado: quero ir.</p></div>
          <div className="mu-bloco caderneta">
            <input className="mu-in" placeholder="Procurar nos meus lugares" value={busca} onChange={e => setBusca(e.target.value)} />
            <div className="mu-rot" style={{ marginTop: 10 }}>{filtrados.length} lugares<small>{lugares.filter(l => dele(l.id).length).length} carimbados</small></div>
            {!lugares.length && <p className="livre">Nenhum lugar ainda. Use "+ Lugar" ou "⋯ › Importar do Google Maps".</p>}
            {filtrados.map(l => { const v = dele(l.id)
              return <button key={l.id} className="mu-linha" onClick={() => setAberto(l.id)}><span className={`selo-m${v.length ? '' : ' quero'}`} style={estilo({ '--c': cor(l.tipo) })}>{l.nome[0].toUpperCase()}</span>
                <span className="meio"><b>{l.nome}</b><small>{[l.bairro, l.tipo, preco(l.preco), l.lat == null && 'sem ponto no mapa'].filter(Boolean).join(' · ')}</small></span><small>{v.length ? haQuanto(v[0].data, hoje) : 'quero ir'}</small></button> })}
          </div>
        </div>
      </>}

      {aba === 'sorteio' && <Sorteio lugares={lugares.map(l => ({ ...l, visitas: dele(l.id).length }))} tipos={tipos} abrir={setAberto} />}
      {aba === 'passaporte' && <Passaporte lugares={lugares} visitas={visitas} pessoas={pessoas} abrir={setAberto} />}
      {aba === 'importar' && <Importar lugares={lugares} />}

      {lugar && !editando && <Ficha key={lugar.id} l={lugar} visitas={dele(lugar.id)} pessoas={pessoas} hoje={hoje} fechar={() => setAberto(null)} editar={() => setEditando(lugar)} />}
      {editando && <Editar l={editando === 'novo' ? null : editando} pessoas={pessoas} tipos={tipos} fechar={() => setEditando(null)} salvo={id => { setEditando(null); setAberto(id) }} apagado={() => { setEditando(null); setAberto(null) }} />}
    </main>
  )
}

function Ficha({ l, visitas, pessoas, hoje, fechar, editar }: { l: Lugar; visitas: Visita[]; pessoas: Pessoa[]; hoje: string; fechar: () => void; editar: () => void }) {
  const { ocupado, rodar } = useRodar()
  const vazia: DadosVisita = { lugar_id: l.id, data: hoje, pessoas: [], comida: '', nota: null, texto: '', foto: null }
  const [nova, setNova] = useState<DadosVisita | null>(null)
  const nome = (id: string) => { const p = pessoas.find(x => x.id === id); return p ? p.apelido || p.nome.split(' ')[0] : '' }
  const indicou = pessoas.find(p => p.id === l.indicou_id)?.nome ?? l.indicou
  const mapa = l.link ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.lat != null ? `${l.lat},${l.lng}` : `${l.nome} ${l.endereco ?? ''}`)}`
  return (
    <Dialogo titulo={l.nome} fechar={fechar}>
      <div className="mu-chips">{[l.tipo, l.bairro, preco(l.preco), indicou && `indicado por ${indicou}`].filter(Boolean).map((x, i) => <span key={i} className="mu-chip">{x}</span>)}</div>
      {l.endereco && <p className="mu-suave" style={{ marginTop: 8 }}>{l.endereco}</p>}
      {l.notas && <p style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{l.notas}</p>}
      <div className="mu-acoes">
        <button className="botao" onClick={() => setNova(nova ? null : vazia)}>Fui aqui</button>
        <a className="botao secundario" href={mapa} target="_blank" rel="noreferrer">Google Maps</a>
        <button className="botao secundario" onClick={editar}>Editar</button>
      </div>
      {nova && <form className="mu-bloco" onSubmit={e => { e.preventDefault(); rodar(() => salvarVisita(nova), 'Selo carimbado', () => setNova(null)) }}>
        <Campo nome="Quando"><input type="date" max={hoje} value={nova.data} onChange={e => setNova({ ...nova, data: e.target.value })} /></Campo>
        {pessoas.length > 0 && <Campo nome="Com quem"><span className="mu-chips">{pessoas.map(p => { const sim = nova.pessoas.includes(p.id)
          return <button type="button" key={p.id} className="mu-chip" aria-pressed={sim} onClick={() => setNova({ ...nova, pessoas: sim ? nova.pessoas.filter(x => x !== p.id) : [...nova.pessoas, p.id] })}>{nome(p.id)}</button> })}</span></Campo>}
        <Campo nome="O que comeu"><input value={nova.comida} onChange={e => setNova({ ...nova, comida: e.target.value })} /></Campo>
        <Campo nome="Nota"><span className="mu-chips">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} className="mu-chip" aria-pressed={nova.nota === n} onClick={() => setNova({ ...nova, nota: nova.nota === n ? null : n })}>{'★'.repeat(n)}</button>)}</span></Campo>
        <Campo nome="Anotação"><textarea rows={2} value={nova.texto} onChange={e => setNova({ ...nova, texto: e.target.value })} /></Campo>
        <div className="mu-acoes"><EscolherFoto rotulo={nova.foto ? 'Foto escolhida ✓' : 'Foto'} aoEscolher={foto => setNova({ ...nova, foto })} /><button className="botao" disabled={ocupado}>Guardar visita</button></div>
      </form>}
      <div className="mu-bloco"><div className="mu-rot">Visitas<small>{visitas.length || ''}</small></div>
        {!visitas.length && <p className="mu-suave">Ainda não foi. Toque em "Fui aqui" para ganhar o selo.</p>}
        {visitas.map(v => <div key={v.id} className="mu-linha">
          {v.foto && <a href={fotoMundo(v.foto)} target="_blank" rel="noreferrer"><img className="retrato mini" src={fotoMundo(v.foto)} alt="Foto da visita" /></a>}
          <span className="meio"><b>{dma(v.data)}{v.pessoas.length ? ` · com ${v.pessoas.map(nome).filter(Boolean).join(', ')}` : ''}</b><small>{[v.nota && '★'.repeat(v.nota), v.comida, v.texto].filter(Boolean).join(' · ')}</small></span>
          <EscolherFoto rotulo="Foto" aoEscolher={d => rodar(() => fotoVisita(v.id, d), 'Foto salva')} />
          <button className="mu-chip" disabled={ocupado} aria-label="Apagar visita" onClick={() => confirm('Apagar esta visita?') && rodar(() => apagarVisita(v.id))}>×</button>
        </div>)}
      </div>
    </Dialogo>
  )
}

function Editar({ l, pessoas, tipos, fechar, salvo, apagado }: { l: Lugar | null; pessoas: Pessoa[]; tipos: string[]; fechar: () => void; salvo: (id: string) => void; apagado: () => void }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [f, setF] = useState<DadosLugar>(() => ({ id: l?.id, nome: l?.nome ?? '', tipo: l?.tipo ?? 'Restaurante', endereco: l?.endereco ?? '', bairro: l?.bairro ?? '', lat: l?.lat ?? null, lng: l?.lng ?? null,
    preco: l?.preco ?? null, indicou_id: l?.indicou_id ?? '', indicou: l?.indicou ?? '', link: l?.link ?? '', notas: l?.notas ?? '' }))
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
  const ponto: Pino[] = f.lat != null && f.lng != null ? [{ id: 'novo', lat: f.lat, lng: f.lng, nome: f.nome, letra: f.nome[0]?.toUpperCase() ?? '•', cor: cor(f.tipo), quero: false }] : []
  return (
    <Dialogo titulo={l ? 'Editar lugar' : 'Lugar'} fechar={fechar}>
      <form onSubmit={e => { e.preventDefault(); let id = ''; rodar(async () => { const r = await salvarLugar(f); id = r.id ?? ''; return r }, 'Salvo', () => salvo(id)) }}>
        <Campo nome="Nome (ou cole um link do Google Maps)"><input autoFocus={!l} required value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })}
          onPaste={e => { const v = e.clipboardData.getData('text').trim(); const link = v.match(/https?:\/\/\S+/)?.[0]; if (link) { e.preventDefault(); colar(link) } }} /></Campo>
        <div className="mu-grade2">
          <Campo nome="Tipo"><input list="tipos-l" value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })} /></Campo>
          <Campo nome="Preço"><select value={f.preco ?? ''} onChange={e => setF({ ...f, preco: e.target.value === '' ? null : Number(e.target.value) })}><option value="">—</option>{[0, 1, 2, 3, 4].map(n => <option key={n} value={n}>{preco(n)}</option>)}</select></Campo>
          <Campo nome="Endereço"><input value={f.endereco} onChange={e => setF({ ...f, endereco: e.target.value })} /></Campo>
          <Campo nome="Bairro"><input value={f.bairro} onChange={e => setF({ ...f, bairro: e.target.value })} /></Campo>
          <Campo nome="Quem indicou"><select value={f.indicou_id} onChange={e => setF({ ...f, indicou_id: e.target.value })}><option value="">Ninguém / outro</option>{pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
          {!f.indicou_id && <Campo nome="Indicado por (texto)"><input value={f.indicou} onChange={e => setF({ ...f, indicou: e.target.value })} /></Campo>}
        </div>
        <datalist id="tipos-l">{tipos.map(t => <option key={t} value={t} />)}</datalist>
        <Campo nome="Notas"><textarea rows={2} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} /></Campo>
        <div className="mu-acoes">
          <button type="button" className="botao secundario" disabled={procurando} onClick={buscar}>{procurando ? 'Procurando…' : 'Procurar endereço'}</button>
          <button type="button" className="botao secundario" onClick={() => setNoMapa(!noMapa)}>{noMapa ? 'Fechar mapa' : 'Marcar no mapa'}</button>
          <span className="mu-suave" style={{ alignSelf: 'center' }}>{f.lat != null ? 'Ponto marcado ✓' : 'Sem ponto no mapa'}</span>
        </div>
        {opcoes?.map((o, i) => <button type="button" key={i} className="mu-linha" onClick={() => { setF({ ...f, lat: o.lat, lng: o.lng, endereco: o.endereco, bairro: o.bairro ?? f.bairro }); setOpcoes(null) }}><span className="meio"><small>{o.endereco}</small></span></button>)}
        {noMapa && <div style={{ marginTop: 10 }}><p className="mu-suave">Toque no mapa para soltar o selo.</p><Mapa pinos={ponto} aoMarcar={(lat, lng) => setF(x => ({ ...x, lat, lng }))} /></div>}
        <div className="mu-acoes"><button className="botao" disabled={ocupado}>Guardar</button>
          {l && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => confirm(`Apagar ${l.nome} e as visitas?`) && rodar(() => apagarLugar(l.id), 'Apagado', apagado)}>Apagar</button>}</div>
      </form>
    </Dialogo>
  )
}

function Sorteio({ lugares, tipos, abrir }: { lugares: (Lugar & { visitas: number })[]; tipos: string[]; abrir: (id: string) => void }) {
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
      <div className="sorteio-palco">{s ? <button key={s.id} className="carimbo grande" style={estilo({ '--c': cor(s.tipo), '--r': '-6deg' })} onClick={() => abrir(s.id)}><b className="titulo">{s.nome}</b><small>{[s.bairro, preco(s.preco)].filter(Boolean).join(' · ')}</small></button> : <span className="mu-suave">Onde vamos hoje?</span>}</div>
      <button className="botao" disabled={!lista.length} onClick={() => setSaiu(sortear(lista, saiu, Math.random())?.id ?? null)}>{s ? 'Sortear outro' : 'Sortear'}</button>
      <small className="mu-suave">{lista.length} lugares nesse filtro</small>
    </div>
  )
}

function Passaporte({ lugares, visitas, pessoas, abrir }: { lugares: Lugar[]; visitas: Visita[]; pessoas: Pessoa[]; abrir: (id: string) => void }) {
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
        return <button key={v.id} className="carimbo" style={estilo({ '--c': cor(l.tipo), '--r': `${Number(v.data.slice(8)) * 13 % 15 - 7}deg` })} onClick={() => abrir(l.id)}><b>{l.nome}</b><small>{dm(v.data)}{com && ` · ${com}`}</small></button> })}</div></section>)}</div>
  </>
}

function Importar({ lugares }: { lugares: Lugar[] }) {
  const { ocupado, rodar, avisar } = useRodar()
  const [achados, setAchados] = useState<LugarImportado[] | null>(null)
  const [fora, setFora] = useState<Set<number>>(new Set())
  const [andamento, setAndamento] = useState('')
  const semPonto = lugares.filter(l => l.lat == null)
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
