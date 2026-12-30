'use client'
// Simulado do Detran: início (chance de passar, modos, histórico), a prova e o resultado.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CloudOff, Play, RotateCcw } from 'lucide-react'
import {
  chanceDePassar, COTAS, filaDeErros, MINIMO, MINUTOS, MODOS, MODULOS, porTema, proximasDoBanco, questaoPlaca, sortearPlacas, sortearProva, sortearTreino, TEMAS, TOTAL_PROVA,
  type Modo, type Modulo, type Pacote, type Questao, type Resposta, type Sessao,
} from '@/lib/detran'
import { COM_IMAGEM } from '@/lib/detran-placas'
import { useItens } from '../../itens'
import { Barra, Barras, TopoEstudos, Volta } from '../comum'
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
    <main className="es dt" data-faixa="estudos"><TopoEstudos atual="inicio" />
      <Resultado pacote={vendo} achar={achar} moduloDe={moduloDe} voltar={() => { setVendo(null); scrollTo(0, 0) }} pendente={pendentes.some(x => x.sessao.id === vendo.sessao.id)}
        refazer={ids => comecar('erros', { ids })} outra={() => vendo.sessao.modo === 'prova' ? comecar('prova') : setVendo(null)} />
    </main>
  )

  return (
    <main className="es dt" data-faixa="estudos">
      <TopoEstudos atual="inicio" />
      <header className="dt-faixa">
        <Volta ir="/estudos">Início</Volta>
        <div><h1 className="titulo">Prova do Detran</h1><p>{TOTAL_PROVA} questões, {MINUTOS} minutos, passa com {MINIMO}.</p></div>
        {chance && (chance.pronta ? <div><b className="titulo es-num">{chance.pct}%</b><p>chance de passar, com cerca de {Math.round(chance.media)} acertos</p></div>
          : <div><b className="titulo es-num cedo">Chance de passar</b><p>Aparece com 10 questões de cada tema. Faltam {chance.faltam.map(f => `${f.n} de ${TEMAS[f.m]}`).join(', ')}.</p></div>)}
      </header>
      <div className="w dt-corpo">
        {p.aviso === 'migracao' ? <div className="es-vazio"><b>Falta um passo</b>Rode a migração <code>0061_detran.sql</code> no Supabase para guardar o histórico. Até lá, o que você fizer fica neste aparelho e sobe depois.</div>
          : p.aviso && <p className="dt-aviso" role="status">{p.aviso}</p>}
        {!p.aviso && pendentes.length > 0 && <p className="dt-aviso" role="status"><CloudOff size={16} /> {pendentes.length === 1 ? '1 simulado ainda não subiu' : `${pendentes.length} simulados ainda não subiram`}. Está guardado aqui e sobe quando a rede voltar.</p>}

        {!banco || !chance || !ordem ? (falhou
          ? <div className="es-vazio"><b>As questões não carregaram</b><span className="es-lin"><button className="btn-t" onClick={buscar}>Tentar de novo</button></span></div>
          : <p className="muted" role="status">Carregando as questões…</p>) : <>
          {aberta && <div className="dt-continua">
            <div><b>{MODOS[aberta.modo]} em andamento</b><span className="muted">{Object.keys(aberta.marcadas).length} de {aberta.questoes.length} respondidas{aberta.modo === 'prova' ? '. O relógio continua correndo.' : ''}</span></div>
            <button className="btn-t" onClick={() => setFazendo(true)}><Play size={17} fill="currentColor" />Continuar</button>
            <button className="btn-t cont" onClick={() => confirm('Descartar este simulado? As respostas dele se perdem.') && mudar(null)}>Descartar</button>
          </div>}

          <div className="dt-modos">
            <CartaoProva comecar={g => comecar('prova', { gabarito: g })} />
            <CartaoTema comecar={o => comecar('tema', o)} />
            <section className="es-modo"><h2 className="titulo">Refazer os erros</h2>
              <p>{erros.length ? `${erros.length} na fila. Cada uma sai com 2 acertos seguidos.` : 'A fila está vazia. O que você errar vem para cá.'}</p>
              <button className="btn-t cont" disabled={!erros.length} onClick={() => comecar('erros')}><RotateCcw size={17} />Refazer{erros.length > POR_VEZ ? ` ${POR_VEZ} agora` : ''}</button></section>
            <section className="es-modo"><h2 className="titulo">Só placas</h2>
              <p>{COM_IMAGEM.length ? `${COM_IMAGEM.length} placas do manual do Contran.` : 'As imagens das placas ainda não estão no app.'}</p>
              <button className="btn-t cont" disabled={!COM_IMAGEM.length} onClick={() => comecar('placas')}><Play size={17} />Treinar 20 placas</button></section>
            <section className="es-modo"><h2 className="titulo">Banco todo</h2>
              <p>{ordem.faltam ? `Faltam ${ordem.faltam.toLocaleString('pt-BR')} de ${ordem.total.toLocaleString('pt-BR')}.` : 'Você já viu todas as questões.'}</p>
              <Barra pct={(1 - ordem.faltam / ordem.total) * 100} />
              <button className="btn-t cont" disabled={!ordem.faltam} onClick={() => comecar('banco')}><Play size={17} />{ordem.faltam === ordem.total ? 'Começar' : 'Seguir'} com {Math.min(POR_VEZ, ordem.faltam)}</button></section>
          </div>

          {respostas.length > 0 && <section><h2 className="titulo es-h2">Acertos por tema</h2>
            <Barras linhas={porTema(respostas, moduloDe).map(t => ({ nome: TEMAS[t.m], pct: Math.round(t.certas / t.total * 100), n: `${t.certas}/${t.total}` }))} />
            {chance.pronta && <p className="dt-pior">O tema que mais derruba é {TEMAS[chance.pior].toLowerCase()}.<button className="btn-t cont peq" onClick={() => comecar('tema', { tema: chance.pior })}>Treinar esse tema</button></p>}</section>}
          <section><h2 className="titulo es-h2">Feitos</h2>
            {sessoes.length === 0 ? <p className="muted">Nenhum simulado feito ainda.</p> : <ul className="es-hist">{sessoes.slice(0, 40).map(s => (
              <li key={s.id}><button onClick={() => abrirHistorico(s)}>
                <b>{MODOS[s.modo]}{s.tema ? `: ${TEMAS[s.tema]}` : ''}</b><span className="muted">{quando(s.terminado_em)}</span>
                {s.modo === 'prova' && <span className={s.certas >= MINIMO ? 'pass' : 'repr'}>{s.certas >= MINIMO ? 'Passou' : 'Não passou'}</span>}
                <span className="es-nota">{s.certas} de {s.total}</span>
              </button></li>))}</ul>}</section>
          <p className="muted dt-fontes">As {ordem.total.toLocaleString('pt-BR')} questões são do Banco Nacional de Questões da Senatran. As placas são do manual do Contran.</p>
        </>}
      </div>
    </main>
  )
}

function Escolha<T extends string | number>({ nome, valor, mudar, opcoes }: { nome: string; valor: T; mudar: (v: T) => void; opcoes: (readonly [T, string])[] }) {
  return <div className="dt-esc" role="group" aria-label={nome}><span>{nome}</span><div className="es-seg">{opcoes.map(([v, t]) => <button key={v} type="button" aria-pressed={valor === v} onClick={() => mudar(v)}>{t}</button>)}</div></div>
}

function CartaoProva({ comecar }: { comecar: (g: 'fim' | 'hora') => void }) {
  const [g, setG] = useState<'fim' | 'hora'>('fim')
  return <section className="es-modo g"><h2 className="titulo">Prova</h2>
    <p>Como no dia, com relógio: {MODULOS.map(m => COTAS[m]).join(' + ')} questões por tema.</p>
    <Escolha nome="Gabarito" valor={g} mudar={setG} opcoes={[['fim', 'Só no fim'], ['hora', 'A cada questão']]} />
    <button className="btn-t" onClick={() => comecar(g)}><Play size={18} fill="currentColor" />Começar a prova</button></section>
}

function CartaoTema({ comecar }: { comecar: (o: { tema: Modulo | null; n: number }) => void }) {
  const [tema, setTema] = useState<Modulo | 0>(0), [n, setN] = useState(20)
  return <section className="es-modo g"><h2 className="titulo">Treino por tema</h2>
    <label>Tema<select value={tema} onChange={e => setTema(Number(e.target.value) as Modulo | 0)}><option value={0}>Todos os temas</option>{MODULOS.map(m => <option key={m} value={m}>{TEMAS[m]}</option>)}</select></label>
    <Escolha nome="Quantas" valor={n} mudar={setN} opcoes={[[10, '10'], [20, '20'], [30, '30']]} />
    <button className="btn-t" onClick={() => comecar({ tema: tema || null, n })}><Play size={18} fill="currentColor" />Começar o treino</button></section>
}
