'use client'
// Simulado do Detran: início (chance de passar, modos, histórico), a prova e o resultado.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CloudOff, Library, Play, RotateCcw, Shuffle, TrafficCone } from 'lucide-react'
import {
  chanceDePassar, filaDeErros, MINIMO, MINUTOS, MODOS, MODULOS, porTema, proximasDoBanco, questaoPlaca, sortearPlacas, sortearProva, sortearTreino, TEMAS, TOTAL_PROVA,
  type Modo, type Modulo, type Pacote, type Questao, type Resposta, type Sessao,
} from '@/lib/detran'
import { COM_IMAGEM } from '@/lib/detran-placas'
import { useItens } from '../../itens'
import { Barra, Capa, TopoEstudos, Volta } from '../comum'
import { gravarSessao } from './acoes'
import { gravarAberta, gravarChance, gravarPendentes, lerAberta, lerPendentes, type Aberta } from './guarda'
import { Prova } from './prova'
import { Resultado } from './resultado'
import './detran.css'

type Props = { sessoes: Sessao[]; respostas: Resposta[]; aviso: string | null; usuarioId: string; direto: boolean }

let carregado: Promise<Questao[]> | null = null
/** O banco inteiro (1.500 questões) vem uma vez só e fica na memória enquanto a aba vive. */
const carregarBanco = () => carregado ??= fetch('/detran/questoes.json').then(r => { if (!r.ok) throw new Error(); return r.json() as Promise<Questao[]> }).catch(e => { carregado = null; throw e })

const POR_VEZ = 30
const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })

export function TelaDetran(p: Props) {
  const { avisar } = useItens()
  const [completo, setBanco] = useState<Questao[] | null>(null)
  // Questão que depende de uma placa sem imagem não dá para responder: fica fora dos sorteios até a imagem entrar.
  const banco = useMemo(() => completo && completo.filter(q => !q.p || q.p.split(',').every(c => COM_IMAGEM.includes(c))), [completo])
  const [falhou, setFalhou] = useState(false)
  const [pendentes, setPendentes] = useState<Pacote[]>([])
  const [aberta, setAberta] = useState<Aberta | null>(null)
  const [fazendo, setFazendo] = useState(false)
  const [vendo, setVendo] = useState<Pacote | null>(null)
  const [mais, setMais] = useState(false)
  const enviando = useRef(false)

  const buscar = useCallback(() => { setFalhou(false); carregarBanco().then(setBanco).catch(() => setFalhou(true)) }, [])

  // Manda os terminados, um a um. O que falhar fica no aparelho e tenta de novo.
  const enviar = useCallback(async () => {
    if (enviando.current) return
    enviando.current = true
    try {
      for (const s of lerPendentes(p.usuarioId)) {
        const r = await gravarSessao(s).catch(() => ({ erro: 'sem rede' }))
        if (r.erro) break
        const resto = lerPendentes(p.usuarioId).filter(x => x.sessao.id !== s.sessao.id)
        gravarPendentes(p.usuarioId, resto)
      }
    } finally { enviando.current = false; setPendentes(lerPendentes(p.usuarioId)) }
  }, [p.usuarioId])

  useEffect(() => {
    buscar(); setAberta(lerAberta(p.usuarioId)); setPendentes(lerPendentes(p.usuarioId)); enviar()
    const t = setInterval(() => { if (lerPendentes(p.usuarioId).length) enviar() }, 60_000)
    addEventListener('online', enviar)
    return () => { clearInterval(t); removeEventListener('online', enviar) }
  }, [buscar, enviar, p.usuarioId])

  const porId = useMemo(() => new Map((completo ?? []).map(q => [q.i, q])), [completo])
  const achar = useCallback((id: string) => porId.get(id) ?? questaoPlaca(id), [porId])
  const moduloDe = useCallback((id: string) => achar(id)?.m, [achar])

  // O histórico = o que está no servidor + o que ainda não subiu.
  const { sessoes, respostas } = useMemo(() => {
    const la = new Set(p.sessoes.map(s => s.id)), novas = pendentes.filter(x => !la.has(x.sessao.id))
    return {
      sessoes: [...novas.map(x => x.sessao), ...p.sessoes].sort((a, b) => a.terminado_em < b.terminado_em ? 1 : -1),
      respostas: [...p.respostas, ...novas.flatMap(x => x.respostas.map(r => ({ ...r, sessao_id: x.sessao.id, em: x.sessao.terminado_em })))],
    }
  }, [p.sessoes, p.respostas, pendentes])
  const vistas = useMemo(() => new Set(respostas.map(r => r.questao)), [respostas])
  const erros = useMemo(() => filaDeErros(respostas).filter(e => achar(e.questao)), [respostas, achar])
  const chance = useMemo(() => banco && chanceDePassar(respostas, banco), [respostas, banco])
  const temas = useMemo(() => new Map(porTema(respostas, moduloDe).map(t => [t.m, t])), [respostas, moduloDe])
  const [gabarito, setGabarito] = useState<'fim' | 'hora'>('fim')
  const [quantas, setQuantas] = useState(20)
  const ordem = useMemo(() => banco && proximasDoBanco(banco, vistas, POR_VEZ), [banco, vistas])

  const mudar = useCallback((a: Aberta | null) => { setAberta(a); gravarAberta(p.usuarioId, a) }, [p.usuarioId])

  const comecar = (modo: Modo, o: { tema?: Modulo | null; n?: number; gabarito?: 'fim' | 'hora'; ids?: string[] } = {}) => {
    if (!banco) return
    if (aberta && !confirm('Há um simulado em andamento. Descartar e começar outro?')) return
    const semente = crypto.getRandomValues(new Uint32Array(1))[0]
    const ids = o.ids ?? (modo === 'prova' ? sortearProva(banco, semente)
      : modo === 'tema' ? sortearTreino(banco, { tema: o.tema ?? null, n: o.n ?? 20, vistas, semente })
        : modo === 'erros' ? erros.slice(0, POR_VEZ).map(e => e.questao)
          : modo === 'placas' ? sortearPlacas(COM_IMAGEM, semente, 20, vistas)
            : ordem?.ids ?? [])
    if (!ids.length) return avisar('Nenhuma questão aqui por enquanto.')
    mudar({ id: crypto.randomUUID(), modo, tema: o.tema ?? null, gabarito: modo === 'prova' ? o.gabarito ?? 'fim' : 'hora', questoes: ids, semente, iniciado_em: new Date().toISOString(), marcadas: {}, duvidas: [], pos: 0, gasto: 0 })
    setVendo(null); setFazendo(true); scrollTo(0, 0)
  }

  const terminar = useCallback((a: Aberta) => {
    // Na prova, o que ficou em branco conta como erro. No treino, só entra o que foi respondido.
    const respostas = a.questoes.map((questao, i) => ({ questao, marcada: a.marcadas[i] ?? null })).filter(r => a.modo === 'prova' || r.marcada != null)
      .map((r, ordem) => ({ ...r, ordem, certa: r.marcada === 0 }))
    mudar(null); setFazendo(false); scrollTo(0, 0)
    if (!respostas.length) return
    const pacote: Pacote = {
      sessao: { id: a.id, modo: a.modo, tema: a.tema, iniciado_em: a.iniciado_em, terminado_em: new Date().toISOString(), segundos: a.gasto, certas: respostas.filter(r => r.certa).length, total: respostas.length }, respostas,
    }
    const fila = [...lerPendentes(p.usuarioId).filter(x => x.sessao.id !== a.id), pacote]
    gravarPendentes(p.usuarioId, fila); setPendentes(fila); setVendo(pacote); enviar()
  }, [enviar, mudar, p.usuarioId])

  useEffect(() => { if (chance) gravarChance(chance.pronta ? chance.pct : null) }, [chance])
  // Vindo do botão "Fazer a prova" do Início: começa (ou continua) a prova assim que o banco chega.
  const direto = useRef(p.direto)
  useEffect(() => {
    if (!direto.current || !banco) return
    direto.current = false
    history.replaceState(null, '', '/estudos/detran')
    const a = lerAberta(p.usuarioId)
    if (!a) comecar('prova'); else if (a.modo === 'prova') setFazendo(true)
  }, [banco]) // eslint-disable-line react-hooks/exhaustive-deps

  const abrirHistorico = (s: Sessao) => { setVendo({ sessao: s, respostas: respostas.filter(r => r.sessao_id === s.id).sort((a, b) => a.ordem - b.ordem) }); scrollTo(0, 0) }

  if (fazendo && aberta && banco) return <main className="es dt" data-faixa="estudos"><Prova a={aberta} mudar={mudar} achar={achar} terminar={terminar} sair={() => setFazendo(false)} /></main>
  if (vendo && banco) return (
    <main className="es dt" data-faixa="estudos"><TopoEstudos atual="treinar" />
      <Resultado pacote={vendo} achar={achar} moduloDe={moduloDe} voltar={() => { setVendo(null); scrollTo(0, 0) }} pendente={pendentes.some(x => x.sessao.id === vendo.sessao.id)}
        refazer={ids => comecar('erros', { ids })} outra={() => vendo.sessao.modo === 'prova' ? comecar('prova') : setVendo(null)} />
    </main>
  )

  return (
    <main className="es dt" data-faixa="estudos">
      <TopoEstudos atual="treinar" />
      <header className="es-faixa">
        <Volta ir="/estudos/treinar">Treinar</Volta>
        <div className="es-fg"><Capa src="/estudos/capas/estrada.svg" />
          <div className="es-ft"><h1>Prova do Detran</h1><p className="es-m">{TOTAL_PROVA} questões, {MINUTOS} minutos, {MINIMO} acertos para passar</p>
            <div className="es-lin"><button className="btn-t claro" disabled={!banco} onClick={() => comecar('prova', { gabarito })}><Play size={18} fill="currentColor" />Fazer a prova</button>
              <div className="es-seg" role="group" aria-label="Gabarito"><button aria-pressed={gabarito === 'fim'} onClick={() => setGabarito('fim')}>Gabarito no fim</button><button aria-pressed={gabarito === 'hora'} onClick={() => setGabarito('hora')}>A cada questão</button></div></div></div></div>
      </header>
      {(p.aviso || pendentes.length > 0 || aberta || !banco || !chance || !ordem) && <section className="dt-avisos">
        {p.aviso === 'migracao' ? <div className="es-vazio"><b>Falta um passo</b>Rode a migração <code>0061_detran.sql</code> no Supabase para guardar o histórico. Até lá, o que você fizer fica neste aparelho e sobe depois.</div>
          : p.aviso && <p className="es-aviso" role="status">{p.aviso}</p>}
        {!p.aviso && pendentes.length > 0 && <p className="es-aviso" role="status"><CloudOff size={16} /> {pendentes.length === 1 ? '1 simulado ainda não subiu' : `${pendentes.length} simulados ainda não subiram`}. Está guardado aqui e sobe quando a rede voltar.</p>}
        {banco && aberta && <div className="dt-continua">
          <div><b>{MODOS[aberta.modo]} em andamento</b><span className="es-m">{Object.keys(aberta.marcadas).length} de {aberta.questoes.length} respondidas{aberta.modo === 'prova' ? '. O relógio continua correndo.' : ''}</span></div>
          <button className="btn-t" onClick={() => setFazendo(true)}><Play size={17} fill="currentColor" />Continuar</button>
          <button className="btn-t cont" onClick={() => confirm('Descartar este simulado? As respostas dele se perdem.') && mudar(null)}>Descartar</button>
        </div>}
        {(!banco || !chance || !ordem) && (falhou
          ? <div className="es-vazio"><b>As questões não carregaram</b><span className="es-lin"><button className="btn-t" onClick={buscar}>Tentar de novo</button></span></div>
          : <p className="es-m" role="status">Carregando as questões…</p>)}
      </section>}

      {banco && chance && ordem && <section className="es-duas">
        <div>
          {chance.pronta ? <div className="dt-chance"><p className="es-gn"><b>{chance.pct}%</b><span>de chance de passar<br />com cerca de {Math.round(chance.media)} acertos</span></p>
            <p>O que mais derruba você: <b>{TEMAS[chance.pior]}</b>. <button className="es-lk" onClick={() => comecar('tema', { tema: chance.pior, n: quantas })}>Treinar esse tema</button></p></div>
            : <div className="dt-chance"><h2>Chance de passar</h2><p className="es-m">Aparece com 10 questões respondidas de cada tema. Faltam {chance.faltam.map(f => `${f.n} de ${TEMAS[f.m]}`).join(', ')}.</p></div>}
          <div className="es-cab dt-tit"><div><h2>Acertos por tema</h2><p className="es-m">Toque num tema para treinar só ele.</p></div>
            <div className="es-seg" role="group" aria-label="Quantas questões no treino">{[10, 20, 30].map(n => <button key={n} aria-pressed={quantas === n} onClick={() => setQuantas(n)}>{n}<span className="so-leitor"> questões</span></button>)}</div></div>
          {MODULOS.map(m => { const t = temas.get(m), pct = t ? Math.round(t.certas / t.total * 100) : 0
            return <button key={m} className="dt-tema" onClick={() => comecar('tema', { tema: m, n: quantas })}><span>{TEMAS[m]}<small>{t ? `${t.certas} de ${t.total}` : 'nenhuma ainda'}</small></span><b>{t ? `${pct}%` : ''}</b><Barra pct={pct} /></button> })}
        </div>
        <aside className="es-lateral">
          <div><h3>Outros modos</h3>
            <ModoLinha icone={<Shuffle size={24} />} nome="Todos os temas" texto={`${quantas} questões misturadas, sem relógio`} fazer={() => comecar('tema', { tema: null, n: quantas })} />
            <ModoLinha icone={<RotateCcw size={24} />} nome="Refazer os erros" texto={erros.length ? `${erros.length} na fila. Saem com 2 acertos seguidos` : 'Nada na fila. O que você errar vem para cá'} parado={!erros.length} fazer={() => comecar('erros')} />
            <ModoLinha icone={<TrafficCone size={24} />} nome="Só placas" texto={COM_IMAGEM.length ? `20 das ${COM_IMAGEM.length} placas do Contran` : 'As imagens ainda não estão no app'} parado={!COM_IMAGEM.length} fazer={() => comecar('placas')} />
            <ModoLinha icone={<Library size={24} />} nome="Banco todo" texto={ordem.faltam ? `Faltam ${ordem.faltam.toLocaleString('pt-BR')} de ${ordem.total.toLocaleString('pt-BR')}` : 'Você já viu todas as questões'} parado={!ordem.faltam} fazer={() => comecar('banco')} /></div>
          <div><h3>Últimos resultados</h3>
            {sessoes.length === 0 ? <p className="es-m">Nenhum simulado feito ainda.</p> : <>{sessoes.slice(0, mais ? 40 : 6).map(s => (
              <button key={s.id} className="dt-feito" onClick={() => abrirHistorico(s)}><span>{s.modo === 'prova' ? 'Prova' : s.tema ? TEMAS[s.tema] : MODOS[s.modo]}<small>{quando(s.terminado_em)}</small></span>
                <span className="n">{s.certas} de {s.total}{s.modo === 'prova' && <small className={s.certas >= MINIMO ? 'pass' : 'repr'}>{s.certas >= MINIMO ? 'Passou' : 'Não passou'}</small>}</span></button>))}
              {!mais && sessoes.length > 6 && <button className="btn-t cont peq" onClick={() => setMais(true)}>Ver mais</button>}</>}</div>
          <p className="es-m dt-fontes">As {ordem.total.toLocaleString('pt-BR')} questões são do Banco Nacional de Questões da Senatran. As placas são do manual do Contran.</p>
        </aside>
      </section>}
    </main>
  )
}

function ModoLinha({ icone, nome, texto, parado, fazer }: { icone: React.ReactNode; nome: string; texto: string; parado?: boolean; fazer: () => void }) {
  return <button className="es-arq" disabled={parado} onClick={fazer}>{icone}<span><b>{nome}</b><small>{texto}</small></span></button>
}
