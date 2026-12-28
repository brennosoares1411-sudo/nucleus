'use client'
// Simulado do Detran: início (chance de passar, modos, histórico), a prova e o resultado.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CloudOff, ListChecks, Play, RotateCcw, Signpost, Timer, Target } from 'lucide-react'
import {
  chanceDePassar, COTAS, filaDeErros, MINIMO, MINUTOS, MODOS, MODULOS, origem, porTema, proximasDoBanco, questaoPlaca, sortearPlacas, sortearProva, sortearTreino, TEMAS, TOTAL_PROVA,
  type Fonte, type Modo, type Modulo, type Pacote, type Questao, type Resposta, type Sessao,
} from '@/lib/detran'
import { COM_IMAGEM } from '@/lib/detran-placas'
import { useItens } from '../../itens'
import { TopoEstudos } from '../comum'
import { gravarSessao } from './acoes'
import { gravarAberta, gravarPendentes, lerAberta, lerPendentes, type Aberta } from './guarda'
import { Prova } from './prova'
import { BarrasTema, Resultado } from './resultado'
import './detran.css'

type Props = { sessoes: Sessao[]; respostas: Resposta[]; aviso: string | null; usuarioId: string; sequencia: number }

let carregado: Promise<Questao[]> | null = null
/** O banco inteiro (2.381 questões) vem uma vez só e fica na memória enquanto a aba vive. */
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

  const comecar = (modo: Modo, o: { tema?: Modulo | null; fonte?: Fonte; n?: number; gabarito?: 'fim' | 'hora'; ids?: string[] } = {}) => {
    if (!banco) return
    if (aberta && !confirm('Há um simulado em andamento. Descartar e começar outro?')) return
    const semente = crypto.getRandomValues(new Uint32Array(1))[0]
    const ids = o.ids ?? (modo === 'prova' ? sortearProva(banco, semente)
      : modo === 'tema' ? sortearTreino(banco, { tema: o.tema ?? null, fonte: o.fonte ?? 'tudo', n: o.n ?? 20, vistas, semente })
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

  const abrirHistorico = (s: Sessao) => { setVendo({ sessao: s, respostas: respostas.filter(r => r.sessao_id === s.id).sort((a, b) => a.ordem - b.ordem) }); scrollTo(0, 0) }

  if (fazendo && aberta && banco) return <main className="es dt" data-faixa="estudos"><Prova a={aberta} mudar={mudar} achar={achar} terminar={terminar} sair={() => setFazendo(false)} /></main>
  if (vendo && banco) return (
    <main className="es dt" data-faixa="estudos"><TopoEstudos atual="detran" sequencia={p.sequencia} />
      <Resultado pacote={vendo} achar={achar} moduloDe={moduloDe} voltar={() => { setVendo(null); scrollTo(0, 0) }} pendente={pendentes.some(x => x.sessao.id === vendo.sessao.id)}
        refazer={ids => comecar('erros', { ids })} outra={() => vendo.sessao.modo === 'prova' ? comecar('prova') : setVendo(null)} />
    </main>
  )

  return (
    <main className="es dt" data-faixa="estudos">
      <TopoEstudos atual="detran" sequencia={p.sequencia} />
      <div className="es-heroi"><div className="w" style={{ paddingTop: 34, paddingBottom: 28 }}>
        <h1>Simulado do Detran</h1>
        <p className="dt-sub">Prova teórica: {TOTAL_PROVA} questões, {MINUTOS} minutos, passa com {MINIMO}.</p>
      </div></div>
      <div className="w dt-corpo">
        {p.aviso === 'migracao' ? <div className="es-vazio"><b>Falta um passo</b>Rode a migração <code>0061_detran.sql</code> no Supabase para guardar o histórico. Até lá, o que você fizer fica neste aparelho e sobe depois.</div>
          : p.aviso && <p className="dt-aviso" role="status">{p.aviso}</p>}
        {!p.aviso && pendentes.length > 0 && <p className="dt-aviso" role="status"><CloudOff size={16} /> {pendentes.length === 1 ? '1 simulado ainda não subiu' : `${pendentes.length} simulados ainda não subiram`}. Está guardado aqui e sobe quando a rede voltar.</p>}

        {!banco || !chance || !ordem ? (falhou
          ? <div className="es-vazio"><b>As questões não carregaram</b><button className="btn-t peq" onClick={buscar}>Tentar de novo</button></div>
          : <p className="muted" role="status">Carregando as questões…</p>) : <>
          {aberta && <div className="dt-continua">
            <div><b>{MODOS[aberta.modo]} em andamento</b><span className="muted">{Object.keys(aberta.marcadas).length} de {aberta.questoes.length} respondidas{aberta.modo === 'prova' ? '. O relógio continua correndo.' : ''}</span></div>
            <button className="btn-t peq" onClick={() => setFazendo(true)}><Play size={16} /> Continuar</button>
            <button className="btn-t cont peq" onClick={() => confirm('Descartar este simulado? As respostas dele se perdem.') && mudar(null)}>Descartar</button>
          </div>}

          <section className="dt-chance" aria-label="Chance de passar">
            {chance.pronta ? <>
              <div className="dt-pct"><span className="sup">Chance de passar</span><b>{chance.pct}%</b><span className="muted">Você faria cerca de {Math.round(chance.media)} de {TOTAL_PROVA}. É uma estimativa pelos seus acertos no Banco Nacional.</span></div>
              <div className="dt-pior"><BarrasTema linhas={MODULOS.map(m => ({ m, pct: Math.round(chance.acerto[m] * 100) }))} />
                <p>O tema que mais tira pontos: <b>{TEMAS[chance.pior]}</b>. <button className="dt-lk" onClick={() => comecar('tema', { tema: chance.pior, fonte: 'nacional' })}>Treinar agora <ArrowRight size={15} /></button></p></div>
            </> : <div className="dt-pct"><span className="sup">Chance de passar</span><b className="cedo">Ainda é cedo</b>
              <span className="muted">Aparece com 10 questões do Banco Nacional em cada tema. Faltam {chance.faltam.map(f => `${f.n} de ${TEMAS[f.m].toLowerCase()}`).join(', ')}.</span></div>}
          </section>

          <div className="dt-modos">
            <CartaoProva comecar={g => comecar('prova', { gabarito: g })} />
            <CartaoTema comecar={o => comecar('tema', o)} />
            <section className="dt-modo"><h2><RotateCcw size={18} /> Refazer os erros</h2>
              <p>{erros.length ? `${erros.length} ${erros.length === 1 ? 'questão' : 'questões'} na fila. Cada uma sai depois de 2 acertos seguidos.` : 'A fila está vazia. O que você errar vem para cá.'}</p>
              <button className="btn-t cont" disabled={!erros.length} onClick={() => comecar('erros')}>Refazer{erros.length > POR_VEZ ? ` ${POR_VEZ} agora` : ''}</button></section>
            <section className="dt-modo"><h2><Signpost size={18} /> Só placas</h2>
              <p>{COM_IMAGEM.length ? `${COM_IMAGEM.length} placas: veja a imagem e diga o significado, ou o contrário.` : 'As imagens das placas ainda não estão no app.'}</p>
              <button className="btn-t cont" disabled={!COM_IMAGEM.length} onClick={() => comecar('placas')}>Treinar 20 placas</button></section>
            <section className="dt-modo"><h2><ListChecks size={18} /> Percorrer o banco</h2>
              <p>{ordem.faltam ? `Todas as questões oficiais, na ordem. Faltam ${ordem.faltam.toLocaleString('pt-BR')} de ${ordem.total.toLocaleString('pt-BR')}.` : 'Você já viu todas as questões do Banco Nacional.'}</p>
              <span className="barra-t"><i style={{ width: `${(1 - ordem.faltam / ordem.total) * 100}%` }} /></span>
              <button className="btn-t cont" disabled={!ordem.faltam} onClick={() => comecar('banco')}>{ordem.faltam === ordem.total ? 'Começar' : 'Seguir'} com {Math.min(POR_VEZ, ordem.faltam)}</button></section>
          </div>

          <h2 className="es-h2">Histórico</h2>
          {sessoes.length === 0 ? <p className="muted">Nenhum simulado feito ainda.</p> : <ul className="dt-hist">{sessoes.slice(0, 40).map(s => (
            <li key={s.id}><button onClick={() => abrirHistorico(s)}>
              <span><b>{MODOS[s.modo]}{s.tema ? ` · ${TEMAS[s.tema]}` : ''}</b><small>{quando(s.terminado_em)}</small></span>
              {s.modo === 'prova' && <span className={s.certas >= MINIMO ? 'dt-selo ok' : 'dt-selo nao'}>{s.certas >= MINIMO ? 'Passou' : 'Não passou'}</span>}
              <span className="nota">{s.certas}/{s.total}</span>
            </button></li>))}</ul>}
          {respostas.length > 0 && <Acertos respostas={respostas} moduloDe={moduloDe} />}
          <p className="muted dt-fontes">Fontes: Banco Nacional de Questões da Senatran ({ordem.total.toLocaleString('pt-BR')}, oficiais), simulado antigo do Detran-SP ({banco.filter(q => origem(q.i) === 's').length}, gabarito não oficial) e {banco.filter(q => origem(q.i) === 'c').length} criadas para treino. A Prova usa só o Banco Nacional.</p>
        </>}
      </div>
    </main>
  )
}

function Acertos({ respostas, moduloDe }: { respostas: Resposta[]; moduloDe: (id: string) => Modulo | undefined }) {
  const l = porTema(respostas, moduloDe)
  return <><h2 className="es-h2" style={{ marginTop: 34 }}>Acertos por tema</h2><BarrasTema linhas={l.map(t => ({ m: t.m, pct: Math.round(t.certas / t.total * 100), n: `${t.certas}/${t.total}` }))} /></>
}

function Escolha<T extends string | number>({ nome, valor, mudar, opcoes }: { nome: string; valor: T; mudar: (v: T) => void; opcoes: (readonly [T, string])[] }) {
  return <div className="dt-esc" role="group" aria-label={nome}><span>{nome}</span><div>{opcoes.map(([v, t]) => <button key={v} type="button" aria-pressed={valor === v} onClick={() => mudar(v)}>{t}</button>)}</div></div>
}

function CartaoProva({ comecar }: { comecar: (g: 'fim' | 'hora') => void }) {
  const [g, setG] = useState<'fim' | 'hora'>('fim')
  return <section className="dt-modo dt-forte"><h2><Timer size={18} /> Prova</h2>
    <p>Como no dia: {TOTAL_PROVA} questões oficiais sorteadas, {MODULOS.map(m => COTAS[m]).join(' + ')} por tema, com relógio.</p>
    <Escolha nome="Gabarito" valor={g} mudar={setG} opcoes={[['fim', 'Só no fim'], ['hora', 'A cada questão']]} />
    <button className="btn-t" onClick={() => comecar(g)}><Play size={18} /> Começar a prova</button></section>
}

function CartaoTema({ comecar }: { comecar: (o: { tema: Modulo | null; fonte: Fonte; n: number }) => void }) {
  const [tema, setTema] = useState<Modulo | 0>(0), [fonte, setFonte] = useState<Fonte>('nacional'), [n, setN] = useState(20)
  return <section className="dt-modo dt-forte"><h2><Target size={18} /> Treino por tema</h2>
    <p>Sem relógio, com a explicação depois de cada questão.</p>
    <label className="dt-sel"><span>Tema</span><select value={tema} onChange={e => setTema(Number(e.target.value) as Modulo | 0)}><option value={0}>Todos os temas</option>{MODULOS.map(m => <option key={m} value={m}>{TEMAS[m]}</option>)}</select></label>
    <Escolha nome="Questões" valor={fonte} mudar={setFonte} opcoes={[['nacional', 'Oficiais'], ['extra', 'Treino extra'], ['tudo', 'Todas']]} />
    <Escolha nome="Quantas" valor={n} mudar={setN} opcoes={[[10, '10'], [20, '20'], [30, '30']]} />
    <button className="btn-t" onClick={() => comecar({ tema: tema || null, fonte, n })}><Play size={18} /> Começar o treino</button></section>
}
