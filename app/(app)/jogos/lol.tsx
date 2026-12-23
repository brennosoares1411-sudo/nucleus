'use client'
// Aba LoL: elo, números das últimas partidas, campeões e a lista de partidas. Atualiza sozinha ao abrir se passou de 10 minutos.
import { useEffect, useRef, useState } from 'react'
import { RefreshCw, Unlink } from 'lucide-react'
import { NOME_ROTA, ehRanqueada, mudanca7, nomeElo, nomeFila, resumir, type DadosLol } from '@/lib/lol'
import { atualizarLol, desligarLol, lerLol, type EstadoLol } from './acoes-lol'
import './lol.css'

const DD = 'https://ddragon.leagueoflegends.com/cdn'
const n1 = (x: number) => x.toFixed(1).replace('.', ',')
const pct = (a: number, b: number) => b ? `${Math.round(a / b * 100)}%` : '—'
const ha = (t: number) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : m < 2880 ? 'ontem' : `há ${Math.floor(m / 1440)} dias` }
const FILTROS = [['todas', 'Todas'], ['rank', 'Ranqueadas'], ['aram', 'ARAM']] as const

export function AbaLol() {
  const [e, setE] = useState<EstadoLol | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [trocar, setTrocar] = useState(false)
  const vivo = useRef(true)
  const buscar = async (id?: string) => {
    setOcupado(true); setErro(null)
    const r = await atualizarLol(id).catch(() => ({ erro: 'Sem conexão.' }) as EstadoLol)
    if (!vivo.current) return
    setOcupado(false)
    if (r.erro) setErro(r.erro); else { setE(r); setTrocar(false) }
  }
  useEffect(() => {
    vivo.current = true
    void lerLol().catch(() => ({ erro: 'Sem conexão.' }) as EstadoLol).then(r => {
      if (!vivo.current) return
      setE(r); if (r.erro) setErro(r.erro)
      if (r.chave && r.conta && Date.now() - Date.parse(r.conta.em) > 10 * 60_000) void buscar()
    })
    return () => { vivo.current = false }
  }, [])
  const desligar = async () => { if (!confirm('Desligar a conta do LoL? As partidas guardadas aqui somem.')) return; const r = await desligarLol().catch(() => ({ erro: 'Sem conexão.' })); if (r.erro) setErro(r.erro); else setE({ ...e, conta: null }) }

  if (!e) return <p className="ct-vazio" role="status">Abrindo o LoL…</p>
  const c = e.conta
  if (!c || trocar) return <Ligar chave={e.chave ?? true} ocupado={ocupado} erro={erro} ligar={buscar} voltar={c ? () => { setTrocar(false); setErro(null) } : undefined} />
  return <>
    <Perfil d={c.dados} em={c.em} ocupado={ocupado} atualizar={() => buscar()} />
    {erro && <p className="lol-aviso" role="alert">{erro} Estes são os últimos números guardados.</p>}
    {!erro && c.dados.parcial && <p className="lol-aviso">Faltaram algumas partidas, porque a Riot limita os pedidos. Atualize em dois minutos para trazer o resto.</p>}
    <Numeros d={c.dados} historico={c.historico} hoje={e.hoje!} />
    <footer className="lol-fim"><button className="ct-vt" onClick={() => setTrocar(true)}>Trocar conta</button><button className="ct-vt" onClick={desligar}><Unlink size={14} />Desligar</button>
      <small>O Nucleus não é endossado pela Riot Games e não reflete as opiniões dela. League of Legends é marca da Riot Games, Inc.</small></footer>
  </>
}

function Ligar({ chave, ocupado, erro, ligar, voltar }: { chave: boolean; ocupado: boolean; erro: string | null; ligar: (id: string) => void; voltar?: () => void }) {
  const [id, setId] = useState('')
  return <form className="lol-ligar" onSubmit={ev => { ev.preventDefault(); ligar(id) }}>
    <h2 className="titulo">Ligar o LoL</h2>
    <p>Escreva o seu Riot ID com a tag, como aparece no cliente do jogo. Não precisa de senha.</p>
    {!chave && <p className="lol-aviso">Falta a chave da Riot no servidor: crie uma em developer.riotgames.com e cadastre como RIOT_API_KEY na Vercel.</p>}
    <div><input value={id} onChange={x => setId(x.target.value)} placeholder="Nome#BR1" aria-label="Riot ID" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
      <button className="ct-bt" disabled={ocupado || !chave || !id.trim()}>{ocupado ? 'Buscando…' : 'Ligar'}</button>{voltar && <button type="button" className="ct-bt v" onClick={voltar}>Voltar</button>}</div>
    {erro && <p className="lol-aviso" role="alert">{erro}</p>}
  </form>
}

function Rosto({ d, c }: { d: DadosLol; c: number }) {
  const x = d.campeoes[c]
  return x && d.versao ? <img className="lol-rosto" src={`${DD}/${d.versao}/img/champion/${x.id}.png`} alt="" loading="lazy" /> : <i className="lol-rosto" />
}
const nomeDe = (d: DadosLol, c: number) => d.campeoes[c]?.nome ?? 'Campeão'

function Perfil({ d, em, ocupado, atualizar }: { d: DadosLol; em: string; ocupado: boolean; atualizar: () => void }) {
  const arte = d.campeoes[d.maestrias[0]?.campeao]
  return <section className="lol-perfil">
    {arte && <img className="lol-arte" src={`${DD}/img/champion/splash/${arte.id}_0.jpg`} alt="" />}
    <div>{d.versao && <img className="lol-icone" src={`${DD}/${d.versao}/img/profileicon/${d.icone}.png`} alt="" />}
      <p>Nível {d.nivel}</p><h2 className="titulo">{d.nome}<small>#{d.tag}</small></h2>
      <button className="ct-bt" onClick={atualizar} disabled={ocupado}><RefreshCw size={16} className={ocupado ? 'lol-gira' : ''} />{ocupado ? 'Atualizando…' : 'Atualizar'}</button>
      <span suppressHydrationWarning>Atualizado {ha(Date.parse(em))}</span></div>
  </section>
}

function Numeros({ d, historico, hoje }: { d: DadosLol; historico: Parameters<typeof mudanca7>[0]; hoje: string }) {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number][0]>('todas')
  const [quantas, setQuantas] = useState(10)
  const ps = d.partidas.filter(p => filtro === 'todas' || (filtro === 'rank' ? ehRanqueada(p.fila) : p.fila === 450 || p.fila === 2400))
  const r = resumir(ps)
  return <>
    <div className="lol-elos">{(['solo', 'flex'] as const).map(f => { const x = d.elos.find(y => y.fila === f), m = x ? mudanca7(historico, x, hoje) : null
      return <section key={f} data-tier={x?.tier}><span>{f === 'solo' ? 'Solo/Duo' : 'Flex'}</span><b className="titulo">{x ? nomeElo(x) : 'Sem elo'}</b>
        {x ? <p>{x.pdl} PDL{m ? <em className={m > 0 ? 'v' : 'd'}>{m > 0 ? '+' : '−'}{Math.abs(m)} em 7 dias</em> : null}<small>{x.vitorias} V · {x.derrotas} D · {pct(x.vitorias, x.vitorias + x.derrotas)} de vitórias</small></p> : <p><small>Ainda sem ranqueadas nesta temporada.</small></p>}</section> })}</div>

    <section className="ct-fil"><header><h3>Últimas partidas<small>{r.jogos}</small></h3>
      <div className="lol-filtro">{FILTROS.map(([k, n]) => <button key={k} aria-pressed={filtro === k} onClick={() => { setFiltro(k); setQuantas(10) }}>{n}</button>)}</div></header>
      {r.jogos > 0 ? <>
        <dl className="lol-nums">
          <div><dt>Vitórias</dt><dd className="titulo">{pct(r.vitorias, r.jogos)}</dd><small>{r.vitorias} de {r.jogos}</small></div>
          <div><dt>KDA</dt><dd className="titulo">{n1(r.kda)}</dd><small>{n1(r.k)} / {n1(r.d)} / {n1(r.a)}</small></div>
          <div><dt>Farm por minuto</dt><dd className="titulo">{n1(r.csMin)}</dd><small>visão {Math.round(r.visao)} por jogo</small></div>
          <div><dt>Nos abates do time</dt><dd className="titulo">{Math.round(r.participacao * 100)}%</dd><small>{r.rota ? `rota mais jogada: ${NOME_ROTA[r.rota]}` : 'participação'}</small></div>
          <div><dt>Tempo de jogo</dt><dd className="titulo">{n1(r.horas)} h</dd><small>{r.sequencia > 1 ? `${r.sequencia} ${r.vencendo ? 'vitórias' : 'derrotas'} seguidas` : 'nestas partidas'}</small></div>
        </dl>
        <h4 className="lol-sub">Campeões nestas partidas</h4>
        <ul className="lol-camps">{r.campeoes.slice(0, 6).map(c => <li key={c.campeao}><Rosto d={d} c={c.campeao} /><b>{nomeDe(d, c.campeao)}</b><span>{c.jogos} {c.jogos === 1 ? 'jogo' : 'jogos'}</span><span>{pct(c.vitorias, c.jogos)} de vitórias</span><span>KDA {n1(c.kda)}</span></li>)}</ul>
      </> : <p className="ct-vazio">Nenhuma partida deste tipo entre as guardadas.</p>}
      <ol className="lol-parts">{ps.slice(0, quantas).map(p => <li key={p.id} className={p.refeita ? 'r' : p.venceu ? 'v' : 'd'}>
        <Rosto d={d} c={p.campeao} /><span className="nm"><b>{nomeDe(d, p.campeao)}</b><small>{[nomeFila(p.fila), NOME_ROTA[p.rota]].filter(Boolean).join(' · ')}</small></span>
        <span className="res"><b>{p.refeita ? 'Refeita' : p.venceu ? 'Vitória' : 'Derrota'}</b><small>{Math.round(p.segundos / 60)} min</small></span>
        <span className="kda"><b>{p.k} / {p.d} / {p.a}</b><small>{p.cs} de farm</small></span><time dateTime={new Date(p.quando).toISOString()}>{ha(p.quando)}</time></li>)}</ol>
      {ps.length > quantas && <button className="ct-bt v lol-mais" onClick={() => setQuantas(q => q + 10)}>Mostrar mais</button>}
    </section>

    {d.maestrias.length > 0 && <section className="ct-fil"><header><h3>Maestrias</h3></header>
      <ul className="lol-maes">{d.maestrias.map(m => <li key={m.campeao}><Rosto d={d} c={m.campeao} /><b>{nomeDe(d, m.campeao)}</b><small>Nível {m.nivel} · {m.pontos >= 1000 ? `${Math.round(m.pontos / 1000)} mil` : m.pontos}</small></li>)}</ul></section>}
  </>
}
