'use client'
// Estúdio · os painéis da música: cada assunto no seu, aberto de onde ele importa.
import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Ellipsis, ExternalLink, Mic, Pause, Play, Trash2 } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { cor, Cores, Escolha, Onda, Painel, tempo } from '../../../base-musica'
import { useSom } from '../../../musica/som'
import { tapTempo } from '@/lib/bpm'
import { converterCifra } from '@/lib/cifra-site'
import { diffPalavras, resumoDiff } from '@/lib/diff-palavras'
import { duracaoBloco, nomeTom, relogio, textoDaFoto, TONS } from '@/lib/estudio'
import { nomePapel, PAPEIS } from '@/lib/estudio-ab'
import { ETIQUETAS, formatarTempo, lerTempo, linkNoPonto } from '@/lib/estudio-refs'
import { lerTexto } from '@/lib/letra-texto'
import type { Bloco, DadosMusica, Fita, Referencia } from '../../dados'
import { apagarAnexo, apagarMusica, juntarMusicas, mudarMusica, novoAnexo } from '../../acoes'
import { ajustarAudio, ajustarFita, apagarFita, editarFita, juntarFita, salvarAnalise, type AjusteFita } from '../../acoes-fitas'
import { apagarVersao, marcarVersao, restaurarVersao, salvarBloco } from '../../acoes-letra'
import { apagarReferencia, novaReferencia } from '../../acoes-refs'
import { analisar, audioDaFita, baixarWav, decodificar } from '../../analise'
import { mudarNaFila, tirarDaFila } from '../../fila'
import { noBanco } from '../../fonte'
import { repeteDe, type Parte } from './letra'
import type { PlayerMusica } from './player'

export type NomePainel = 'mais' | 'nome' | 'rascunho' | 'estrutura' | 'versoes' | 'colar' | 'refs' | 'links' | 'juntar' | 'escritas' | 'audios' | 'audio' | 'mandar' | 'comparar'
type Props = {
  nome: NomePainel; ir: (n: NomePainel | null) => void; d: DadosMusica; audios: Fita[]; p: PlayerMusica
  partes: Parte[]; alinhados: Bloco[] | null; parteSel: number | null; setParteSel: (i: number | null) => void; porPartes: (ps: Parte[]) => void; gravarLetra: () => Promise<boolean>
  rasc: string; mudarRasc: (t: string) => void; gravarRasc: () => Promise<void>; enviar: () => void; gravar: (beat: Fita | null) => void; silabas: boolean; setSilabas: (v: boolean) => void
}
const QUANDO = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const DIA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short' })
const bpmTexto = (b: number) => String(Math.round(b * 10) / 10).replace('.', ',')
const TITULO: Record<NomePainel, string> = { mais: 'Música', nome: 'Nome, tom e BPM', rascunho: 'Rascunho', estrutura: 'Estrutura', versoes: 'Versões', colar: 'Colar', refs: 'Referências', links: 'Links', juntar: 'Juntar', escritas: 'Ideias escritas', audios: 'Áudios', audio: 'Áudio', mandar: 'Mandar para', comparar: 'Comparar com' }

export function Paineis(x: Props) {
  const C = { mais: Mais, nome: Nome, rascunho: Rasc, estrutura: Estrutura, versoes: Versoes, colar: Colar, refs: Refs, links: Links, juntar: Juntar, escritas: Escritas, audios: Audios, audio: UmAudio, mandar: Mandar, comparar: Comparar }[x.nome]
  const sair = () => { if (x.nome === 'rascunho') void x.gravarRasc(); x.ir(null) }
  return <Painel key={x.nome} titulo={x.nome === 'mais' ? x.d.musica.titulo : TITULO[x.nome]} fechar={sair}><C {...x} /></Painel>
}
const Op = ({ nome, detalhe, perigo, ...r }: { nome: string; detalhe?: string | number; perigo?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button className={'nm-op' + (perigo ? ' nm-perigo' : '')} {...r}>{nome}{detalhe !== undefined && detalhe !== '' && <small>{detalhe}</small>}</button>

// ---------- a música ----------
function Mais({ d, ir, rasc, silabas, setSilabas, p }: Props) {
  const { rodar, ocupado } = useRodar(), router = useRouter(), m = d.musica
  return <>
    <h3>Cor da música</h3><Cores atual={m.cor ?? ''} escolher={c => rodar(() => mudarMusica(m.id, { cor: c }))} />
    {d.projetos.length > 0 && <><h3>Projeto</h3><Escolha rotulo="Projeto" valor={m.projeto_id} mudar={v => rodar(() => mudarMusica(m.id, { projeto_id: v }))} opcoes={[[null, 'Nenhum'], ...d.projetos.map(x => [x.id, x.nome] as const)]} /></>}
    <h3>Letra</h3>
    <Op nome="Rascunho" detalhe={rasc.trim() ? 'tem anotações' : ''} onClick={() => ir('rascunho')} />
    <Op nome="Estrutura" onClick={() => ir('estrutura')} />
    <Op nome="Versões" detalhe={d.versoes.length || ''} onClick={() => ir('versoes')} />
    <Op nome="Contar sílabas" detalhe={silabas ? 'ligado' : 'desligado'} aria-pressed={silabas} onClick={() => { setSilabas(!silabas); ir(null) }} />
    <Op nome="Colar texto ou cifra" onClick={() => ir('colar')} />
    {d.escritas.length > 0 && <Op nome="Ideias escritas" detalhe={d.escritas.length} onClick={() => ir('escritas')} />}
    <h3>Em volta</h3>
    <Op nome="Referências" detalhe={d.referencias.length || ''} onClick={() => ir('refs')} />
    <Link className="nm-op" href={`/mural?musica=${m.id}`} onClick={p.parar}>No Mural<small>{d.noMural || ''}</small></Link>
    <Op nome="Links" detalhe={d.anexos.length || 'projeto do FL, stems'} onClick={() => ir('links')} />
    <Op nome="Nome, tom e BPM" detalhe={[m.tom, m.sem_tempo ? 'tempo livre' : m.bpm && `${bpmTexto(m.bpm)} BPM`].filter(Boolean).join(', ')} onClick={() => ir('nome')} />
    {d.outras.length > 0 && <Op nome="Juntar com outra música" onClick={() => ir('juntar')} />}
    <Op nome="Apagar música" perigo disabled={ocupado} onClick={() => confirm(`Apagar “${m.titulo}”? A letra e as versões somem. Os áudios continuam no Estúdio, sem música.`) && rodar(() => apagarMusica(m.id), 'Música apagada.', () => router.push('/estudio'))} />
  </>
}

function Nome({ d, ir }: Props) {
  const { rodar, ocupado } = useRodar(), m = d.musica
  const [v, setV] = useState({ titulo: m.titulo === 'Sem nome' ? '' : m.titulo, tom: m.tom ?? '', bpm: m.bpm ? bpmTexto(m.bpm) : '', sem_tempo: m.sem_tempo })
  const tap = useTap(b => setV(x => ({ ...x, bpm: bpmTexto(b), sem_tempo: false })))
  return (
    <form className="el-form" onSubmit={e => { e.preventDefault(); rodar(() => mudarMusica(m.id, { ...v, titulo: v.titulo.trim() || m.titulo, bpm: v.bpm.replace(',', '.') }), undefined, () => ir(null)) }}>
      <label>Nome<input value={v.titulo} onChange={e => setV({ ...v, titulo: e.target.value })} maxLength={120} autoFocus placeholder="Sem nome" /></label>
      <label>Tom<select value={v.tom} onChange={e => setV({ ...v, tom: e.target.value })}><option value="">Ainda não sei</option>{v.tom && !TONS.includes(v.tom) && <option>{v.tom}</option>}{TONS.map(t => <option key={t} value={t}>{t}, {nomeTom(t)}</option>)}</select></label>
      <label>BPM<input value={v.sem_tempo ? '' : v.bpm} disabled={v.sem_tempo} onChange={e => setV({ ...v, bpm: e.target.value })} inputMode="decimal" placeholder={v.sem_tempo ? 'tempo livre' : '92'} /></label>
      <div className="nm-ops"><button type="button" className="nm-bt" onClick={tap.bater}>{tap.n ? `Bata no ritmo (${tap.n})` : 'Bater o tempo'}</button><button type="button" className="nm-bt" aria-pressed={v.sem_tempo} onClick={() => setV({ ...v, sem_tempo: !v.sem_tempo })}>Tempo livre</button></div>
      <button className="nm-bt cheio" disabled={ocupado}>Salvar</button>
    </form>
  )
}
function useTap(achou: (bpm: number) => void) {
  const l = useRef<number[]>([]), [n, setN] = useState(0)
  return { n, bater: () => {
    const t = performance.now()
    if (l.current.length && t - l.current[l.current.length - 1] > 2000) l.current = []
    l.current = [...l.current, t].slice(-16); setN(l.current.length)
    const b = tapTempo(l.current); if (b) achou(Math.round(b * 10) / 10)
  } }
}

function Juntar({ d }: Props) {
  const { rodar, ocupado } = useRodar(), router = useRouter()
  return <><p>Os áudios, a letra e as anotações desta música vão para o fim da escolhida.</p>
    {d.outras.map(o => <Op key={o.id} nome={o.titulo} disabled={ocupado} onClick={() => confirm(`Juntar “${d.musica.titulo}” em “${o.titulo}”? Depois não dá para separar.`) && rodar(() => juntarMusicas(d.musica.id, o.id), `Juntas em ${o.titulo}.`, () => router.push(`/estudio/musica/${o.id}`))} />)}</>
}

// ---------- letra ----------
function Rasc({ rasc, mudarRasc }: Props) { return <textarea rows={12} value={rasc} onChange={e => mudarRasc(e.target.value)} aria-label="Rascunho" placeholder="Palavras e frases ainda sem lugar" maxLength={50000} /> }

function Escritas({ d, mudarRasc, rasc }: Props) {
  const { rodar, ocupado } = useRodar()
  return <><p className="nm-sv nm-pq">O que você escreveu antes, como ideia solta desta música.</p>{d.escritas.map(f => <div key={f.id} className="nm-cartao"><b>{f.titulo}</b><p style={{ whiteSpace: 'pre-wrap' }}>{f.texto}</p>
    <div className="nm-ops"><button className="nm-bt" onClick={() => mudarRasc([rasc.trim(), f.texto].filter(Boolean).join('\n\n'))} disabled={rasc.includes(f.texto ?? '')}>{rasc.includes(f.texto ?? '') ? 'Está no rascunho' : 'Copiar para o rascunho'}</button>
      <button className="nm-bt" disabled={ocupado} onClick={() => confirm('Apagar esta ideia?') && rodar(() => apagarFita(f.id), 'Ideia apagada.')}>Apagar</button></div></div>)}</>
}

function Colar({ partes, porPartes, ir, d, gravarLetra }: Props) {
  const { rodar, ocupado } = useRodar()
  const [txt, setTxt] = useState('')
  const conv = txt.trim() ? converterCifra(txt) : '', secs = lerTexto(conv).map((s, i) => ({ k: `c${Date.now()}${i}`, nome: s.nome === 'Letra' && i === 0 ? 'Verso 1' : s.nome, letra: s.letra }))
  const temLetra = partes.some(p => p.letra.trim())
  return <><p>Pode ser só a letra ou uma cifra de site. Eu separo os acordes e as partes.</p>
    <textarea rows={10} value={txt} onChange={e => setTxt(e.target.value)} aria-label="Texto" autoFocus />
    {secs.length > 0 && <p className="nm-sv nm-pq">{secs.length === 1 ? '1 parte' : `${secs.length} partes`}: {secs.map(s => s.nome).join(', ')}</p>}
    <button className="nm-bt cheio" disabled={!secs.length || ocupado} onClick={() => { porPartes([...partes.filter(p => temLetra || p.letra.trim()), ...secs]); ir(null) }}>{temLetra ? 'Pôr no fim da letra' : 'Usar este texto'}</button>
    {temLetra && <button className="nm-bt" disabled={!secs.length || ocupado} onClick={() => rodar(async () => { if (!await gravarLetra()) return { erro: 'A letra de agora ainda não foi salva.' }; return marcarVersao(d.musica.id, 'Antes de colar') }, 'A letra antiga está em Versões.', () => { porPartes(secs); ir(null) })}>Trocar a letra toda</button>}</>
}

function Versoes({ d, gravarLetra, ir }: Props) {
  const { rodar, ocupado } = useRodar()
  const [sel, setSel] = useState<string | null>(null), [nome, setNome] = useState('')
  const v = d.versoes.find(x => x.id === sel)
  const agora = textoDaFoto([...d.blocos].sort((a, b) => a.ordem - b.ordem).filter(b => !b.repete_de).map(b => ({ id: b.id, nome: b.nome, letra: b.letra })))
  const dif = v ? diffPalavras(textoDaFoto(v.foto), agora) : null, r = dif ? resumoDiff(dif) : null
  return <>
    <form className="el-form" onSubmit={e => { e.preventDefault(); rodar(async () => { if (!await gravarLetra()) return { erro: 'A letra ainda não foi salva.' }; return marcarVersao(d.musica.id, nome) }, 'Versão guardada.', () => setNome('')) }}>
      <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Dar um nome à versão de agora" aria-label="Nome da versão" maxLength={80} />{nome.trim() && <button className="nm-bt cheio" disabled={ocupado}>Guardar esta versão</button>}</form>
    {!d.versoes.length && <p className="nm-sv">Ainda não há versões. Elas são guardadas sozinhas quando você para de escrever.</p>}
    {d.versoes.map(x => <div key={x.id}><Op nome={x.nome ?? QUANDO.format(new Date(x.criada_em))} detalhe={x.nome ? QUANDO.format(new Date(x.criada_em)) : ''} aria-expanded={sel === x.id} onClick={() => setSel(sel === x.id ? null : x.id)} />
      {sel === x.id && dif && <div className="nm-cartao" style={{ marginTop: 8 }}>
        <span className="nm-pq nm-sv">{r!.saiu || r!.entrou ? `De lá para agora saíram ${r!.saiu} e entraram ${r!.entrou} palavras.` : 'Igual à letra de agora.'}</span>
        <div className="el-dif">{dif.map((q, i) => q.tipo === 'igual' ? <span key={i}>{q.texto}</span> : q.tipo === 'saiu' ? <del key={i}>{q.texto}</del> : <ins key={i}>{q.texto}</ins>)}</div>
        <div className="nm-ops"><button className="nm-bt cheio" disabled={ocupado} onClick={() => rodar(async () => { if (!await gravarLetra()) return { erro: 'A letra de agora ainda não foi salva.' }; return restaurarVersao(x.id) }, 'Voltou. A letra de antes também ficou guardada.', () => ir(null))}>Voltar para esta</button>
          <button className="nm-bt" disabled={ocupado} onClick={() => confirm('Apagar esta versão?') && rodar(() => apagarVersao(x.id), undefined, () => setSel(null))}>Apagar</button></div></div>}</div>)}
  </>
}

function Estrutura({ d, partes, alinhados, parteSel, setParteSel, porPartes, gravarLetra }: Props) {
  const { rodar, ocupado } = useRodar()
  if (!partes.length) return <p>A estrutura aparece quando a letra tiver partes.</p>
  const b = alinhados, m = d.musica
  const seg = b?.reduce<number | null>((s, x) => { const t = duracaoBloco(x, m.bpm); return s == null || t == null ? null : s + t }, 0)
  const mover = (i: number, q: number) => { const n = [...partes]; [n[i], n[i + q]] = [n[i + q], n[i]]; porPartes(n); setParteSel(i + q) }
  // o nome e a ordem vêm da letra; o tamanho e a energia são do bloco no banco
  const ajustar = (x: Bloco, q: { compassos?: number; energia?: number }) => rodar(async () => { if (!await gravarLetra()) return { erro: 'A letra ainda não foi salva.' }; return salvarBloco({ id: x.id, musica_id: m.id, tipo: x.tipo, nome: x.nome, compassos: x.compassos, batidas: x.batidas, energia: x.energia, repete_de: x.repete_de, tom: x.tom ?? '', bpm: x.bpm ? String(x.bpm) : '', ...q }) })
  const max = Math.max(...(b?.map(x => x.compassos) ?? [1]), 1)
  return <>
    {b && <p className="nm-sv nm-pq">{b.reduce((s, x) => s + x.compassos, 0)} compassos{seg ? `, ${relogio(seg)} em ${bpmTexto(m.bpm!)} BPM` : ''}. A largura é o tamanho e a força da cor é a energia. Toque numa parte para mexer.</p>}
    <div className="el-est" style={cor(m.cor ?? '')}>{partes.map((s, i) => { const x = b?.[i], on = parteSel === i, rep = repeteDe(partes, i)
      return <div key={s.k}>
        <button className="lin" aria-expanded={on} onClick={() => setParteSel(on ? null : i)}><span>{s.nome}</span><i style={{ width: `${x ? 22 + 78 * x.compassos / max : 40}%`, opacity: x ? .4 + x.energia * .12 : .6 }}>{x?.compassos ?? ''}</i></button>
        {on && <div className="nm-cartao">
          <label>Nome<input defaultValue={s.nome} maxLength={60} onBlur={e => { const n = e.target.value.trim().replace(/^#+\s*/, ''); if (n && n !== s.nome) porPartes(partes.map((q, j) => j === i ? { ...q, nome: n } : q)) }} /></label>
          {rep >= 0 && <span className="nm-pq nm-sv">Repete a letra de {partes[rep].nome}.</span>}
          {x && <><div className="l"><span className="x">Compassos</span><button className="nm-bt" disabled={ocupado || x.compassos < 2} onClick={() => ajustar(x, { compassos: x.compassos - 1 })} aria-label="Menos um compasso">−</button><b className="nm-num">{x.compassos}</b><button className="nm-bt" disabled={ocupado} onClick={() => ajustar(x, { compassos: x.compassos + 1 })} aria-label="Mais um compasso">+</button></div>
            <div><span>Energia</span><div style={{ marginTop: 6 }}><Escolha rotulo="Energia" valor={x.energia} mudar={v => ajustar(x, { energia: v })} opcoes={[1, 2, 3, 4, 5].map(n => [n, String(n)] as const)} /></div></div></>}
          <div className="nm-ops"><button className="nm-bt" disabled={!i} onClick={() => mover(i, -1)}><ArrowUp size={17} />Subir</button><button className="nm-bt" disabled={i === partes.length - 1} onClick={() => mover(i, 1)}><ArrowDown size={17} />Descer</button>
            <button className="nm-bt" onClick={() => porPartes([...partes.slice(0, i + 1), { k: `r${Date.now()}`, nome: s.nome, letra: '' }, ...partes.slice(i + 1)])}>Repetir</button>
            <button className="nm-bt" onClick={() => { if (!s.letra.trim() || confirm(`Apagar ${s.nome}? A letra desta parte sai; as Versões guardam o que já estava salvo.`)) { porPartes(partes.filter((_, j) => j !== i)); setParteSel(null) } }}><Trash2 size={16} />Apagar</button></div>
        </div>}
      </div> })}</div>
  </>
}

// ---------- em volta ----------
function Refs({ d, partes, alinhados }: Props) {
  const { rodar, ocupado, avisar } = useRodar(), som = useSom()
  const vazio = { link: '', tempo: '', etiqueta: '', bloco_id: '', nota: '' }
  const [n, setN] = useState(vazio), [video, setVideo] = useState<Referencia | null>(null)
  const tocar = (r: Referencia) => {
    const pc = matchMedia('(pointer: fine) and (min-width: 900px)').matches
    if (r.fonte === 'youtube' && pc) return setVideo(r)
    if (r.fonte === 'spotify' && som.conectado && som.pc) { void som.tocar(`spotify:track:${r.externo}`).then(() => { if (r.tempo) setTimeout(() => void som.ir(r.tempo * 1000), 900) }); return }
    if (r.fonte === 'spotify' && r.tempo) avisar(`Abrindo no Spotify: pule para ${formatarTempo(r.tempo)}.`)
    window.open(linkNoPonto(r), '_blank', 'noopener')
  }
  const guardar = (e: React.FormEvent) => {
    e.preventDefault()
    const t = n.tempo.trim() ? lerTempo(n.tempo) : null
    if (n.tempo.trim() && t == null) return avisar('Escreva o ponto como 1:23.')
    rodar(() => novaReferencia(d.musica.id, { link: n.link, tempo: t, etiqueta: n.etiqueta || null, bloco_id: n.bloco_id || null, nota: n.nota || null }), 'Referência guardada.', () => setN(vazio))
  }
  return <>
    {video && <div className="el-video"><iframe src={`https://www.youtube-nocookie.com/embed/${video.externo}?autoplay=1&start=${Math.floor(video.tempo)}`} title={video.titulo ?? 'Referência'} allow="autoplay; encrypted-media" allowFullScreen /></div>}
    {d.referencias.map(r => <div key={r.id} className="nm-cartao"><div className="l"><button className="nm-play peq" onClick={() => tocar(r)} aria-label={`Ouvir ${r.titulo ?? 'a referência'}`}><Play size={18} /></button>
      <span className="x"><b>{r.titulo ?? (r.fonte === 'spotify' ? 'Faixa do Spotify' : 'Vídeo do YouTube')}</b><br /><span className="nm-sv nm-pq">{[r.artista, r.tempo ? formatarTempo(r.tempo) : null, r.etiqueta, d.blocos.find(b => b.id === r.bloco_id)?.nome].filter(Boolean).join(', ')}</span></span>
      <a className="nm-ic" href={linkNoPonto(r)} target="_blank" rel="noreferrer" aria-label="Abrir no app"><ExternalLink size={18} /></a>
      <button className="nm-ic" disabled={ocupado} aria-label="Apagar a referência" onClick={() => confirm('Apagar esta referência?') && rodar(() => apagarReferencia(r.id))}><Trash2 size={18} /></button></div>{r.nota && <p>{r.nota}</p>}</div>)}
    <h3>{d.referencias.length ? 'Outra referência' : 'Uma música que serve de guia'}</h3>
    <form className="el-form" onSubmit={guardar}>
      <input value={n.link} onChange={e => setN({ ...n, link: e.target.value })} placeholder="Link do Spotify ou YouTube" inputMode="url" aria-label="Link" required />
      {n.link.trim() && <><input value={n.tempo} onChange={e => setN({ ...n, tempo: e.target.value })} placeholder="A partir de 1:23" aria-label="A partir de" />
        <select value={n.etiqueta} onChange={e => setN({ ...n, etiqueta: e.target.value })} aria-label="O que ouvir"><option value="">O que ouvir nela</option>{ETIQUETAS.map(q => <option key={q}>{q}</option>)}</select>
        {alinhados && partes.length > 0 && <select value={n.bloco_id} onChange={e => setN({ ...n, bloco_id: e.target.value })} aria-label="Parte"><option value="">Para a música toda</option>{alinhados.map(b => <option key={b.id} value={b.id}>Para {b.nome}</option>)}</select>}
        <input value={n.nota} onChange={e => setN({ ...n, nota: e.target.value })} placeholder="Uma nota, se quiser" maxLength={1000} aria-label="Nota" /></>}
      <button className="nm-bt cheio" disabled={ocupado || !n.link.trim()}>Guardar referência</button>
    </form>
  </>
}

function Links({ d }: Props) {
  const { rodar, ocupado } = useRodar()
  const [n, setN] = useState({ nome: '', url: '' })
  return <>{d.anexos.map(a => <div key={a.id} className="nm-cartao"><div className="l"><a className="x" href={a.url} target="_blank" rel="noreferrer"><b>{a.nome}</b></a><button className="nm-ic" disabled={ocupado} aria-label={`Apagar ${a.nome}`} onClick={() => confirm('Apagar este link?') && rodar(() => apagarAnexo(a.id))}><Trash2 size={18} /></button></div></div>)}
    <form className="el-form" onSubmit={e => { e.preventDefault(); rodar(() => novoAnexo(d.musica.id, n.nome, n.url), 'Link guardado.', () => setN({ nome: '', url: '' })) }}>
      <input value={n.url} onChange={e => setN({ ...n, url: e.target.value })} placeholder="Link da pasta, stems ou projeto" inputMode="url" aria-label="Link" required /><input value={n.nome} onChange={e => setN({ ...n, nome: e.target.value })} placeholder="Nome, se quiser" maxLength={120} aria-label="Nome do link" />
      <button className="nm-bt cheio" disabled={ocupado || !n.url.trim()}>Guardar link</button></form></>
}

// ---------- áudios ----------
const detalhe = (a: Fita) => [tempo(a.duracao), DIA.format(new Date(a.criada_em)), a.papel && nomePapel(a.papel), a.tom && a.tom, a.bpm && !a.sem_tempo && `${bpmTexto(a.bpm)} BPM`, !a.drive_id && 'só neste aparelho'].filter(Boolean).join(', ')

function Audios({ audios, p, ir, enviar, gravar }: Props) {
  return <>{!audios.length && <p>Grave a melodia, ou mande o beat, a voz guia ou o mix. Tudo fica no seu Drive.</p>}
    {audios.map(a => { const on = p.tocando && p.atual?.id === a.id; return <div key={a.id} className="nm-cartao"><div className="l">
      <button className="nm-play peq" onClick={() => p.escolher(a.id, true)} aria-label={`${on ? 'Pausar' : 'Tocar'} ${a.titulo}`}>{on ? <Pause size={18} /> : <Play size={18} />}</button>
      <span className="x"><b>{a.titulo}</b><br /><span className="nm-sv nm-pq nm-num">{detalhe(a)}</span></span>
      <button className="nm-ic" onClick={() => { p.escolher(a.id, false); ir('audio') }} aria-label={`Mais de ${a.titulo}`}><Ellipsis size={20} /></button></div></div> })}
    <div className="nm-ops"><button className="nm-bt" onClick={enviar}>Enviar áudio</button>{p.atual && <button className="nm-bt" onClick={() => gravar(p.atual)}><Mic size={17} />Voz por cima deste</button>}</div>
    {p.atual && <p className="nm-sv nm-pq">“Voz por cima” toca {p.atual.titulo} e grava você num áudio separado. Use fones.</p>}</>
}

function UmAudio(x: Props) {
  const { p, d, ir, rasc, mudarRasc, porPartes, partes, gravar, audios } = x
  const { rodar, avisar, ocupado } = useRodar()
  const a = p.atual
  const [fazendo, setFazendo] = useState<null | 'detectar' | 'wav' | 'letra'>(null)
  const [letra, setLetra] = useState<string | null>(null), [nome, setNome] = useState(a?.titulo ?? '')
  const tap = useTap(b => setBatido(b)), [batido, setBatido] = useState<number | null>(null)
  if (!a) return <p>Esta música ainda não tem áudio.</p>
  const mudar = async (q: AjusteFita, ok?: string) => { if (!await noBanco(a.id)) return avisar('Ajuste quando o áudio terminar de subir.'); rodar(() => ajustarFita(a.id, q), ok) }
  const buffer = async () => { const b = await decodificar(await audioDaFita(a.id, Boolean(a.drive_id))); if (!b) throw new Error('Este aparelho não entende o formato desse áudio. Tente no computador.'); return b }
  const fazer = async (q: 'detectar' | 'wav' | 'letra', f: () => Promise<void>) => { setFazendo(q); try { await f() } catch (e) { avisar((e as Error).message) } finally { setFazendo(null) } }
  const detectar = () => fazer('detectar', async () => { const r = await analisar(await buffer()); if (!await noBanco(a.id)) throw new Error('Tente quando o áudio terminar de subir.'); rodar(() => salvarAnalise(a.id, r), r.analise.tom || r.analise.bpm ? 'Achei. Confira se está certo.' : 'Não deu para achar o tom nem o BPM deste áudio.') })
  const transcrever = () => fazer('letra', async () => {
    if (!a.drive_id) throw new Error('A IA ouve o arquivo do Drive. Espere o áudio subir.')
    const r = await fetch('/api/estudio/transcrever', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id }) })
    const j = await r.json().catch(() => ({})) as { letra?: string; erro?: string }
    if (!r.ok) throw new Error(j.erro || 'A IA não respondeu. Tente de novo.')
    if (!j.letra) throw new Error('A IA não achou letra cantada neste áudio.')
    setLetra(j.letra)
  })
  const cortado = Boolean(a.aparar_ini || a.aparar_fim), daIA = a.papel !== 'mix' && a.papel !== 'master'
  return <>
    <input value={nome} onChange={e => setNome(e.target.value)} maxLength={120} aria-label="Nome do áudio" onBlur={() => { const t = nome.trim(); if (t && t !== a.titulo) void mudarNaFila(a.id, { titulo: t }).then(soNaFila => { if (!soNaFila) rodar(() => editarFita(a.id, { titulo: t })) }) }} />
    <div className="nm-cartao">
      <div className="l"><button className="nm-play peq" onClick={p.alternar} aria-label={p.tocando ? 'Pausar' : 'Tocar'}>{p.tocando ? <Pause size={18} /> : <Play size={18} />}</button><Onda altura={54} picos={a.picos} pos={p.dur ? p.t / p.dur : 0} pular={p.dur ? f => p.ir(f * p.dur) : undefined} de={p.dur && a.aparar_ini ? a.aparar_ini / p.dur : 0} ate={p.dur && a.aparar_fim ? a.aparar_fim / p.dur : 1} marcas={p.dur ? a.marcadores.map(m => m.t / p.dur) : []} /></div>
      <span className="nm-pq nm-sv nm-num">{tempo(p.t)} de {tempo(p.dur)}{cortado ? `, cortado de ${tempo(p.ini)} a ${tempo(Math.min(p.fim, p.dur))}` : ''}</span>
      <div className="nm-ops">
        <button className="nm-bt" onClick={() => mudar({ aparar_ini: p.t < p.fim ? p.t : null }, 'Começo cortado. O original continua guardado.')}>Cortar o começo aqui</button>
        <button className="nm-bt" onClick={() => mudar({ aparar_fim: p.t > p.ini ? p.t : null }, 'Fim cortado. O original continua guardado.')}>Cortar o fim aqui</button>
        {cortado && <button className="nm-bt" onClick={() => mudar({ aparar_ini: null, aparar_fim: null })}>Tirar o corte</button>}
        <button className="nm-bt" onClick={() => mudar({ marcadores: [...a.marcadores, { t: p.t }] }, 'Ponto marcado.')}>Marcar este ponto</button>
      </div>
      {a.marcadores.length > 0 && <div className="nm-ops">{a.marcadores.map((m, i) => <span key={i} className="el-rima"><button onClick={() => p.ir(m.t)}>{tempo(m.t)}</button><button onClick={() => mudar({ marcadores: a.marcadores.filter((_, j) => j !== i) })} aria-label={`Tirar a marca de ${tempo(m.t)}`}><Trash2 size={15} /></button></span>)}</div>}
    </div>
    <h3>Tom</h3><div className="nm-ops">
      {a.tom && <button className="nm-bt" aria-pressed={a.tom_ok} onClick={() => mudar({ tom_ok: true }, 'Tom confirmado.')}>{a.tom}{a.tom_ok ? '' : ', está certo?'}</button>}
      {a.tom_alt && !a.tom_ok && <button className="nm-bt" onClick={() => mudar({ tom: a.tom_alt, tom_ok: true })}>Talvez {a.tom_alt}</button>}
      <select className="el-sel" value="" onChange={e => mudar({ tom: e.target.value, tom_ok: true })} aria-label="Escolher o tom"><option value="">{a.tom ? 'Outro' : 'Escolher'}</option>{TONS.map(t => <option key={t} value={t}>{t}, {nomeTom(t)}</option>)}</select>
      {!a.tom && <button className="nm-bt" disabled={!!fazendo} onClick={detectar}>{fazendo === 'detectar' ? 'Ouvindo' : 'Descobrir'}</button>}</div>
    <h3>BPM</h3><div className="nm-ops">
      {!a.sem_tempo && a.bpm && <button className="nm-bt" aria-pressed={a.bpm_ok} onClick={() => mudar({ bpm_ok: true }, 'BPM confirmado.')}>{bpmTexto(a.bpm)}{a.bpm_ok ? '' : ', está certo?'}</button>}
      {!a.sem_tempo && a.bpm_alt && !a.bpm_ok && <button className="nm-bt" onClick={() => mudar({ bpm: a.bpm_alt, bpm_ok: true })}>Talvez {bpmTexto(a.bpm_alt)}</button>}
      <button className="nm-bt" onClick={tap.bater}>{tap.n ? `Bata no ritmo (${tap.n})` : 'Bater o tempo'}</button>{batido && <button className="nm-bt cheio" onClick={() => { void mudar({ bpm: batido, bpm_ok: true, sem_tempo: false }); setBatido(null) }}>Usar {bpmTexto(batido)}</button>}
      {!a.bpm && !a.sem_tempo && a.tom && <button className="nm-bt" disabled={!!fazendo} onClick={detectar}>{fazendo === 'detectar' ? 'Ouvindo' : 'Descobrir'}</button>}
      <button className="nm-bt" aria-pressed={a.sem_tempo} onClick={() => mudar({ sem_tempo: !a.sem_tempo })}>Tempo livre</button></div>
    {((a.tom && a.tom_ok && a.tom !== d.musica.tom) || (a.bpm && a.bpm_ok && a.bpm !== d.musica.bpm)) && <button className="nm-bt" disabled={ocupado} onClick={() => rodar(() => mudarMusica(d.musica.id, { ...(a.tom && a.tom_ok && { tom: a.tom }), ...(a.bpm && a.bpm_ok && { bpm: String(a.bpm), sem_tempo: false }) }), 'A música ficou com este tom e BPM.')}>Usar na música</button>}
    {letra !== null && <div className="nm-cartao"><b>Rascunho da IA. Confira ouvindo.</b><textarea value={letra} onChange={e => setLetra(e.target.value)} rows={Math.min(12, letra.split('\n').length + 1)} maxLength={4000} aria-label="Letra tirada do áudio" />
      <div className="nm-ops">{!partes.some(q => q.letra.trim()) ? <button className="nm-bt cheio" onClick={() => { porPartes(lerTexto(letra).map((s, i) => ({ k: `t${Date.now()}${i}`, nome: s.nome === 'Letra' ? 'Verso 1' : s.nome, letra: s.letra }))); ir(null) }}>Usar como letra</button>
        : <button className="nm-bt cheio" onClick={() => { mudarRasc([rasc.trim(), letra].filter(Boolean).join('\n\n')); setLetra(null); avisar('Foi para o rascunho.') }}>Pôr no rascunho</button>}<button className="nm-bt" onClick={() => setLetra(null)}>Descartar</button></div></div>}
    <h3>O que é</h3><Escolha rotulo="O que é este áudio" valor={a.papel} mudar={v => void noBanco(a.id).then(ok => ok ? rodar(() => ajustarAudio(a.id, { papel: v })) : avisar('Tente quando o áudio terminar de subir.'))} opcoes={[[null, 'Ideia'], ...PAPEIS]} />
    <div>
      {audios.length > 1 && <Op nome="Comparar com outro" detalhe="troca no mesmo ponto" onClick={() => ir('comparar')} />}
      <Op nome="Gravar voz por cima" detalhe="use fones" onClick={() => gravar(a)} />
      {d.musica.bpm && <Op nome="O compasso 1 começa aqui" detalhe={a.grade ? tempo(a.grade) : tempo(p.t)} onClick={() => rodar(() => ajustarAudio(a.id, { grade: Math.round(p.t * 100) / 100 }), 'As partes da letra viraram marcas na onda.')} />}
      {daIA && letra === null && <Op nome={fazendo === 'letra' ? 'A IA está ouvindo' : 'Tirar a letra do áudio'} detalhe="IA, só se você pedir" disabled={!!fazendo} onClick={transcrever} />}
      <Op nome={fazendo === 'wav' ? 'Montando o WAV' : 'Baixar em WAV'} detalhe={cortado ? 'só o trecho' : 'para o FL'} disabled={!!fazendo} onClick={() => fazer('wav', async () => baixarWav(await buffer(), a.titulo, a.aparar_ini ?? 0, a.aparar_fim ?? Infinity))} />
      {d.outras.length > 0 && <Op nome="Mandar para outra música" onClick={() => ir('mandar')} />}
      <Op nome="Apagar áudio" perigo disabled={ocupado} onClick={() => { if (!confirm(`Apagar “${a.titulo}”? O arquivo vai para a lixeira do seu Drive.`)) return; p.parar()
        rodar(async () => { const r = await apagarFita(a.id); if (!r.erro) await tirarDaFila(a.id); return r }, 'Áudio apagado.', () => ir('audios')) }} />
    </div>
  </>
}
function Comparar({ audios, p, ir }: Props) { return <><p>Embaixo, toque num ou no outro: o som troca sem voltar ao começo. No computador, a tecla X também troca.</p>{audios.filter(a => a.id !== p.a?.id).map(a => <Op key={a.id} nome={a.titulo} detalhe={tempo(a.duracao)} onClick={() => { p.comparar(a.id); ir(null) }} />)}</> }
function Mandar({ d, p, ir }: Props) {
  const { rodar, ocupado, avisar } = useRodar(), a = p.atual
  if (!a) return null
  return <><p>Só este áudio muda de música.</p>{d.outras.map(o => <Op key={o.id} nome={o.titulo} disabled={ocupado} onClick={() => void noBanco(a.id).then(ok => { if (!ok) return avisar('Tente quando o áudio terminar de subir.'); p.parar(); rodar(() => juntarFita(a.id, o.id), `Foi para ${o.titulo}.`, () => ir('audios')) })} />)}</>
}
