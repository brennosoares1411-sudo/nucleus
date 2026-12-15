'use client'
// Finanças, leva (a): transações com revisão ao lado, cartão com fatura e parcelas, contas e importação. Direção D do protótipo.
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight, FileUp, Pencil, Plus, Search, Sparkles, Trash2, Wallet, X } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import { somarMeses, type Bloco, type resumoDoMes } from '@/lib/financas'
import { decodificar, lerArquivo } from '@/lib/importar'
import type { Categoria, Conta, ResultadoImportacao, Transacao } from '@/lib/financas-banco'
import type { ContaSaldo, Recorrencia, Vencimento } from '@/lib/financas-dados'
import { Painel } from './painel'
import { Fixas, Metas, Orcamento, Pessoas } from './planos'
import { Relatorios } from './relatorios'
import { ExtratoTermico } from './extrato'
import { Simulador } from './simulador'
import { BancosPluggy } from './pluggy'
import type { ItemPluggy } from '@/lib/pluggy'
import { useItens } from '../itens'
import './visual.css'
import { apagarConta, apagarTransacao, aplicarSugestoes, categorizar, confirmarSalario, dividirCompra, editarTransacao, importarArquivo, marcarRecorrencia, salvarConta, sugerirLote, type DadosConta } from './acoes'
import { BANCOS, CartaoBanco, IconeCat, Logo, brl, brl0, corCat, dm, nomeMes, sinal, type Aba } from './comum'

type Fatura = { cartao: Conta; aberta: string; anterior: string; sel: string; itens: Transacao[]; futuras: Transacao[] }
export type CategoriaO = Categoria & { orcamento: number | null }
export type Resumo = ReturnType<typeof resumoDoMes>
export type Saldos = Record<string, { valor: number; atualizado: string | null; rotulo: string }>
export type Meta = { id: string; nome: string; alvo: number; conta_id: string | null }
export type Divida = { id: string; nome: string; saldo: number; parcela: number; juros: number; fim: string | null; notas: string | null }
export type Acerto = { id: string; pessoa: string; descricao: string; valor: number; data: string; transacao_id: string | null; quitado_em: string | null }
export type Cenario = { id: string; nome: string; blocos: Bloco[]; ajustes: Record<string, number>; ordem: number }
export type BaseSimulador = { meses: string[]; parcelasExistentes: number[]; media: Record<string, number>; semCategoria: number; cenarios: Cenario[]; compra?: { nome: string; valor: number }; colchao: number
  renda: number; fixas: number; fixasLista: Recorrencia[]; limite: number | null }
export type Dados = {
  aba: Aba; hoje: string; mes: string; mesHoje: string; inicio: string; fim: string
  contas: ContaSaldo[]; categorias: CategoriaO[]; revisar: Transacao[]; resumo: Resumo; recorrencias: Recorrencia[]; filtroCat: string | null
  transacoes?: Transacao[]; saldos?: Saldos; vencimentos?: Vencimento[]; cartoes?: Conta[]; fatura?: Fatura
  metas?: Meta[]; dividas?: Divida[]; acertos?: Acerto[]; historico?: (Transacao & { mes: string })[]; simulador?: BaseSimulador
  salario?: { mes: string; previsto: string; detectado: string | null }
  pluggy?: { ativo: boolean; itens: ItemPluggy[] }
}

// 3 áreas: Hoje, Gastos (lista + faturas) e Planejar (inclui Bancos).
type Grupo = 'painel' | 'transacoes' | 'planejar'
const GRUPO: Record<Aba, Grupo | undefined> = { painel: 'painel', transacoes: 'transacoes', cartao: 'transacoes', orcamento: 'planejar', fixas: 'planejar', metas: 'planejar',
  pessoas: 'planejar', simulador: 'planejar', relatorios: 'planejar', contas: 'planejar' }

function SubAbas({ atual, itens, url }: { atual: Aba; itens: [Aba, string][]; url: (m: Record<string, string | null>) => string }) {
  return <nav className="segmentos fin-sub" aria-label="Seções">{itens.map(([id, nome]) =>
    <Link key={id} prefetch scroll={false} className="seg-link" aria-current={atual === id ? 'page' : undefined} href={url({ aba: id, cat: null, f: null })}>{nome}</Link>)}</nav>
}
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const diaLongo = (d: string, hoje: string) => d === hoje ? 'Hoje' : `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${dm(d)}`
const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export type Ir = (mudar: Record<string, string | null>) => void

export function TelaFinancas(p: Dados) {
  const { avisar, abrir } = useItens()
  const router = useRouter()
  const busca = useSearchParams()
  const imp = useRef<HTMLDialogElement>(null)
  const url = (mudar: Record<string, string | null>) => {
    const q = new URLSearchParams(busca.toString())
    for (const [k, v] of Object.entries(mudar)) if (v == null) q.delete(k); else q.set(k, v)
    return `/financas?${q}`
  }
  const ir: Ir = mudar => router.push(url(mudar), { scroll: false })
  useEffect(() => {
    if (busca.get('importar')) { imp.current?.showModal(); ir({ importar: null }) }
    if (busca.get('lancar')) { abrir({ tipo: 'gasto' }); ir({ lancar: null }) }
  }, [busca]) // eslint-disable-line react-hooks/exhaustive-deps
  const comMes = !['cartao', 'fixas', 'metas', 'pessoas', 'relatorios', 'simulador', 'contas'].includes(p.aba)

  return (
    <main className="financas" style={{ '--cor': 'var(--dinheiro)' } as React.CSSProperties}>
      <Topo icone={Wallet} titulo="Finanças"
        resumo={comMes ? <span className="fin-mes">
          <Link className="btn-mes" prefetch scroll={false} href={url({ m: somarMeses(p.mes, -1) })} aria-label="Mês anterior"><ChevronLeft size={16} /></Link>
          <span>{maiuscula(nomeMes(p.mes))} · {dm(p.inicio)} a {dm(p.fim)}</span>
          <Link className="btn-mes" prefetch scroll={false} href={url({ m: somarMeses(p.mes, 1) })} aria-label="Próximo mês"><ChevronRight size={16} /></Link>
          {p.mes !== p.mesHoje && <button className="btn-mes texto" onClick={() => ir({ m: null })}>Este mês</button>}
        </span> : `${maiuscula(nomeMes(p.mesHoje))} · ${dm(p.inicio)} a ${dm(p.fim)}`}
        acoes={<>
          <MenuMais itens={[
            { nome: 'Importar extrato ou fatura', icone: FileUp, onClick: () => imp.current?.showModal() },
          ]} />
          <BotaoNovo nome="Lançar" onClick={() => abrir({ tipo: 'gasto' })} />
        </>}
        aba={GRUPO[p.aba]} abas={([
          ['painel', 'Hoje', null, 'painel'], ['transacoes', 'Gastos', p.revisar.length || null, 'transacoes'], ['planejar', 'Planejar', null, 'fixas'],
        ] as const).map(([id, nome, n, destino]) => ({ id, nome, n, href: url({ aba: destino === 'painel' ? null : destino, cat: null, f: null }) }))} />

      {GRUPO[p.aba] === 'transacoes' && <SubAbas atual={p.aba} url={url} itens={[['transacoes', 'Lista'], ['cartao', 'Faturas']]} />}
      {GRUPO[p.aba] === 'planejar' && <SubAbas atual={p.aba} url={url} itens={[['fixas', 'Salário e fixas'], ['orcamento', 'Limites'], ['metas', 'Metas'], ['pessoas', 'A receber'], ['simulador', 'E se…'], ['relatorios', 'Relatórios'], ['contas', 'Bancos']]} />}

      {p.salario && <Salario {...p.salario} />}
      {p.contas.length === 0 && p.aba !== 'contas' && p.aba !== 'painel' && (
        <div className="faixa-aviso"><span>Comece cadastrando suas contas e cartões.</span><button className="botao" onClick={() => ir({ aba: 'contas' })}>Cadastrar</button></div>
      )}

      {p.aba === 'painel' && <Painel {...p} ir={ir} />}
      {p.aba === 'transacoes' && <Transacoes {...p} transacoes={p.transacoes ?? []} />}
      {p.aba === 'cartao' && (p.fatura ? <Cartao f={p.fatura} cartoes={p.cartoes ?? []} categorias={p.categorias} hoje={p.hoje} ir={ir} />
        : <p className="dica">Cadastre um cartão (com dia de fechamento e vencimento) em "⋯ › Contas e cartões".</p>)}
      {p.aba === 'orcamento' && <Orcamento {...p} ir={ir} />}
      {p.aba === 'fixas' && <Fixas {...p} />}
      {p.aba === 'metas' && <Metas {...p} />}
      {p.aba === 'pessoas' && <Pessoas acertos={p.acertos ?? []} />}
      {p.aba === 'relatorios' && <Relatorios {...p} ir={ir} />}
      {p.aba === 'simulador' && p.simulador && <Simulador base={p.simulador} categorias={p.categorias} saldos={p.saldos ?? {}} contas={p.contas} />}
      {p.aba === 'contas' && <>{p.pluggy && <BancosPluggy {...p.pluggy} />}<Contas contas={p.contas} saldos={p.saldos ?? {}} /></>}

      <dialog className="criar item-dlg" ref={imp} onClick={e => e.target === imp.current && imp.current?.close()}>
        <Importar contas={p.contas} fechar={() => imp.current?.close()} avisar={avisar} />
      </dialog>
    </main>
  )
}

// ---------- Salário ----------

function Salario({ mes, previsto, detectado }: { mes: string; previsto: string; detectado: string | null }) {
  const { avisar } = useItens()
  const [dia, setDia] = useState(detectado ?? previsto)
  const [ocupado, iniciar] = useTransition()
  const ok = () => iniciar(async () => { const r = await confirmarSalario(mes, dia); avisar(r.erro ?? `Mês de ${nomeMes(mes)} começa em ${dm(dia)}`) })
  return (
    <div className="faixa-aviso salario">
      <span>O salário de <b>{nomeMes(mes)}</b> {detectado ? 'caiu' : 'cai'} em</span>
      <input type="date" value={dia} onChange={e => e.target.value && setDia(e.target.value)} />
      <span className="suave">{detectado ? 'achei a entrada' : '5º dia útil'}</span>
      <button className="botao" disabled={ocupado} onClick={ok}>Confirmar</button>
    </div>
  )
}

// ---------- Transações ----------

function Transacoes({ contas, categorias, transacoes, revisar, hoje, filtroCat, mes }: Dados & { transacoes: Transacao[] }) {
  const [conta, setConta] = useState('todas')
  const [cat, setCat] = useState(filtroCat)
  const [q, setQ] = useState('')
  const [aberta, setAberta] = useState<Transacao | null>(null)
  const [extrato, setExtrato] = useState(false)
  const dlg = useRef<HTMLDialogElement>(null)
  const termo = semAcento(q.trim())
  const lista = transacoes
    .filter(t => (conta === 'todas' || t.conta_id === conta) && (!cat || raizId(t.categoria_id, categorias) === cat) && (!termo || semAcento(`${t.descricao} ${categorias.find(c => c.id === t.categoria_id)?.nome ?? ''}`).includes(termo)))
    .sort((a, b) => ref(b).localeCompare(ref(a)) || b.criado_em.localeCompare(a.criado_em))
  const dias = new Map<string, Transacao[]>()
  for (const t of lista) dias.set(ref(t), [...(dias.get(ref(t)) ?? []), t])
  const bancos = contas.filter(c => transacoes.some(t => t.conta_id === c.id))
  const abrirTx = (t: Transacao) => { setAberta(t); requestAnimationFrame(() => dlg.current?.showModal()) }

  return (
    <div className="tx-d">
      <div>
        {lista.length === 0 && <p className="dica">{transacoes.length ? 'Nada com esse filtro.' : 'Nenhuma transação neste mês. Lance pelo "+" ou importe um extrato.'}</p>}
        {lista.length > 0 && <div className="tx-lista cupom">
          <header className="cupom-cab"><b>NUCLEUS · EXTRATO</b><span>{nomeMes(mes)} · {lista.length} {lista.length === 1 ? 'lançamento' : 'lançamentos'}</span></header>
          {[...dias].map(([d, xs]) => (
            <section className="tx-dia" key={d}>
              <h3><span>{diaLongo(d, hoje)}</span><span className="num">{brl(xs.reduce((s, x) => s + Number(x.valor), 0))}</span></h3>
              {xs.map(t => <LinhaTx key={t.id} t={t} contas={contas} categorias={categorias} onClick={() => abrirTx(t)} />)}
            </section>
          ))}
          <footer className="cupom-pe">
            <span>Entrou<b className="num pos">{brl(lista.filter(t => t.valor > 0).reduce((s, t) => s + Number(t.valor), 0))}</b></span>
            <span>Saiu<b className="num">{brl(-lista.filter(t => t.valor < 0).reduce((s, t) => s + Number(t.valor), 0))}</b></span>
            <span className="cupom-fim">obrigado, volte sempre</span>
          </footer>
        </div>}
      </div>
      <aside className="rev-d">
        <Revisao itens={revisar} contas={contas} categorias={categorias} />
        {bancos.length > 1 && <div className="bancos-f">
          <button aria-pressed={conta === 'todas'} onClick={() => setConta('todas')} style={{ paddingLeft: 12 }}>Todas</button>
          {bancos.map(c => <button key={c.id} aria-pressed={conta === c.id} onClick={() => setConta(c.id)}><Logo conta={c} t={26} />{c.nome}</button>)}
        </div>}
        <label className="campo-busca-tx"><Search size={16} /><input placeholder="Buscar" value={q} onChange={e => setQ(e.target.value)} /></label>
        {lista.length > 0 && <button className="btn-extrato" onClick={() => setExtrato(true)}>Ver como extrato</button>}
        {cat && <button className="filtro-cat" onClick={() => setCat(null)}><X size={14} />Só {categorias.find(c => c.id === cat)?.nome}</button>}
      </aside>
      {extrato && <div className="termico-fundo" onClick={e => e.target === e.currentTarget && setExtrato(false)}><ExtratoTermico mes={mes} itens={lista} contas={contas} categorias={categorias} fechar={() => setExtrato(false)} /></div>}
      <dialog className="criar item-dlg" ref={dlg} onClose={() => setAberta(null)} onClick={e => e.target === dlg.current && dlg.current?.close()}>
        {aberta && <EditarTx key={aberta.id} t={aberta} contas={contas} categorias={categorias} fechar={() => dlg.current?.close()} />}
      </dialog>
    </div>
  )
}

/** Dia em que a linha aparece: a compra no dia dela; parcela 2+ no vencimento da sua fatura. */
export const raizId = (id: string | null, cats: Categoria[]) => { const c = cats.find(x => x.id === id); return c?.pai_id ?? c?.id ?? null }
const ref = (t: Transacao) => (t.parcela ?? 1) > 1 && t.fatura ? t.fatura : t.data

export function LinhaTx({ t, contas, categorias, onClick }: { t: Transacao; contas: Conta[]; categorias: Categoria[]; onClick: () => void }) {
  const c = categorias.find(x => x.id === t.categoria_id), cn = contas.find(x => x.id === t.conta_id)
  const mae = c?.pai_id ? categorias.find(x => x.id === c.pai_id) : null
  return (
    <button className="tx" style={{ '--cor': corCat(c, categorias) } as React.CSSProperties} onClick={onClick}>
      <IconeCat c={c} todas={categorias} />
      <span><b>{t.descricao}</b><small>
        <span className="cat"><i />{c ? (mae ? `${mae.nome} · ${c.nome}` : c.nome) : 'Sem categoria'}</span>
        <Logo conta={cn} t={16} />{cn?.nome}
        {t.parcela && <span className="etq">{t.parcela}/{t.parcelas}</span>}
        {cn?.tipo === 'cartao' && t.fatura && <span>fatura {dm(t.fatura)}</span>}
        {t.origem === 'atalho' && <span>Atalho</span>}
      </small></span>
      <span className={`valor num ${t.valor > 0 ? 'pos' : 'neg'}`}>{sinal(Number(t.valor))}</span>
    </button>
  )
}

function Revisao({ itens, contas, categorias }: { itens: Transacao[]; contas: Conta[]; categorias: Categoria[] }) {
  const { avisar } = useItens()
  const [lembrar, setLembrar] = useState(true)
  const [feitos, setFeitos] = useState<string[]>([])
  const [mais, setMais] = useState(false)
  const [, iniciar] = useTransition()
  const fila = itens.filter(x => !feitos.includes(x.id))
  const x = fila[0]
  if (!x) return <div className="rev-card"><div className="rot-fin" style={{ margin: 0 }}><span>Revisão</span></div><b style={{ fontSize: 18 }}>Tudo categorizado.</b></div>
  const grupo = x.valor > 0 ? 'entrada' : 'despesa'
  const sugestao = categorias.find(c => c.id === x.sugestao_id)
  const comuns = ['Mercado', 'Comer fora', 'Transporte', 'Compras', 'Lazer', 'Outros']
  const opcoes = categorias.filter(c => !c.pai_id && c.id !== sugestao?.id && (mais ? c.grupo === grupo || c.grupo === 'movimento' : grupo === 'entrada' ? c.grupo === 'entrada' : comuns.includes(c.nome)))
  const cn = contas.find(c => c.id === x.conta_id)
  const escolher = (cat: string) => {
    setFeitos(f => [...f, x.id]); setMais(false)
    iniciar(async () => {
      const r = await categorizar(x.id, cat, lembrar)
      if (r.erro) { setFeitos(f => f.filter(i => i !== x.id)); return avisar(r.erro) }
      if (r.dados) avisar(`Regra criada: mais ${r.dados} ${r.dados === 1 ? 'categorizada' : 'categorizadas'}`)
    })
  }
  return (
    <div className="rev-card">
      <div className="rot-fin" style={{ margin: 0 }}><span>Sem categoria</span><span>{fila.length} para ver</span></div>
      <div className="quem"><Logo conta={cn} t={32} /><b>{x.descricao}</b></div>
      <small className="suave">{dm(x.data)} · {cn?.nome}{x.parcela ? ` · parcela ${x.parcela}/${x.parcelas}` : ''}</small>
      <div className="valor-r num">{brl(Number(x.valor))}</div>
      <div className="opcoes">
        {sugestao && <button className="opc sugerida" onClick={() => escolher(sugestao.id)} title="Sugestão do Gemini"><Sparkles />{sugestao.nome}</button>}
        {opcoes.map(c => <button key={c.id} className="opc" style={{ '--cor': corCat(c, categorias) } as React.CSSProperties} onClick={() => escolher(c.id)}><span className="pt-cat" />{c.nome}</button>)}
        {!mais && <button className="opc" onClick={() => setMais(true)}>Outra…</button>}
      </div>
      <label className="regra"><input type="checkbox" checked={lembrar} onChange={e => setLembrar(e.target.checked)} />Lembrar para as próximas</label>
      <LoteIA fila={fila} categorias={categorias} />
    </div>
  )
}

/** IA1: pede o palpite do Gemini para tudo que está na fila (só a descrição, só quando você clica) e deixa aplicar em lote depois de revisar. */
function LoteIA({ fila, categorias }: { fila: Transacao[]; categorias: Categoria[] }) {
  const { avisar } = useItens()
  const [aberto, setAberto] = useState(false)
  const [fora, setFora] = useState<string[]>([])
  const [ocupado, iniciar] = useTransition()
  const sem = fila.filter(x => !x.sugestao_id && x.valor < 0).length
  const com = fila.filter(x => x.sugestao_id)
  if (!sem && !com.length) return null
  const marcadas = com.filter(x => !fora.includes(x.id))
  const pedir = () => iniciar(async () => { const r = await sugerirLote(); avisar(r.erro ?? (r.dados ? `${r.dados} ${r.dados === 1 ? 'sugestão pronta' : 'sugestões prontas'}` : 'Nada a sugerir (Pix e transferências não vão para a IA)')); if (r.dados) setAberto(true) })
  const aplicar = () => iniciar(async () => { const r = await aplicarSugestoes(marcadas.map(x => x.id)); avisar(r.erro ?? `${r.dados} categorizadas`) })
  return (
    <div className="lote-ia">
      {sem > 0 && <button className="opc sugerida" disabled={ocupado} onClick={pedir}><Sparkles />{ocupado ? 'Pensando…' : `Sugerir para ${sem} ${sem === 1 ? 'gasto' : 'gastos'}`}</button>}
      {com.length > 0 && <>
        <button className="opc" onClick={() => setAberto(a => !a)}>{aberto ? 'Esconder' : 'Revisar'} {com.length} {com.length === 1 ? 'sugestão' : 'sugestões'}</button>
        {aberto && <div className="lote-lista">
          {com.map(x => <label key={x.id}><input type="checkbox" checked={!fora.includes(x.id)} onChange={() => setFora(f => f.includes(x.id) ? f.filter(i => i !== x.id) : [...f, x.id])} />
            <span>{x.descricao}<small>{brl(Number(x.valor))}</small></span><b>{categorias.find(c => c.id === x.sugestao_id)?.nome}</b></label>)}
          <button className="botao" disabled={ocupado || !marcadas.length} onClick={aplicar}>Aplicar {marcadas.length}</button>
          <small className="suave">Só a descrição da compra vai ao Gemini, nunca valor. Aplicar não cria regra.</small>
        </div>}
      </>}
    </div>
  )
}

export function EditarTx({ t, contas, categorias, fechar }: { t: Transacao; contas: Conta[]; categorias: Categoria[]; fechar: () => void }) {
  const { avisar } = useItens()
  const [d, setD] = useState({ descricao: t.descricao, categoria_id: t.categoria_id ?? '', notas: t.notas ?? '', data: t.data, valor: String(Math.abs(t.valor)) })
  const [pessoas, setPessoas] = useState('')
  const [ocupado, iniciar] = useTransition()
  const cn = contas.find(c => c.id === t.conta_id)
  const rodar = (f: () => Promise<{ erro?: string }>, ok: string) => iniciar(async () => { const r = await f(); if (r.erro) return avisar(r.erro); avisar(ok); fechar() })
  const linha = (rotulo: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rotulo}</span><span className="val">{filho}</span></label>
  const grupos = ['despesa', 'entrada', 'movimento'] as const
  return (
    <form className="item-form" style={{ '--cor': 'var(--dinheiro)' } as React.CSSProperties} onSubmit={e => { e.preventDefault()
      rodar(() => editarTransacao(t.id, { descricao: d.descricao, categoria_id: d.categoria_id || null, notas: d.notas, data: d.data, valor: Math.sign(t.valor) * Number(d.valor) }), 'Salvo') }}>
      <div className="dlg-topo"><span className="tipo-rotulo"><Logo conta={cn} t={20} /> {cn?.nome}{t.parcela ? ` · parcela ${t.parcela}/${t.parcelas}` : ''}</span>
        <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <input className="nl-grande" value={d.descricao} onChange={e => setD({ ...d, descricao: e.target.value })} aria-label="Descrição" />
      <div className="campos">
        {linha('Valor', <span className="quando">{t.valor > 0 ? '+' : '−'}<input type="number" step="0.01" min="0.01" value={d.valor} onChange={e => setD({ ...d, valor: e.target.value })} /></span>)}
        {linha('Data', <input type="date" value={d.data} onChange={e => e.target.value && setD({ ...d, data: e.target.value })} />)}
        {linha('Categoria', <select value={d.categoria_id} onChange={e => setD({ ...d, categoria_id: e.target.value })}>
          <option value="">Sem categoria</option>
          {grupos.map(g => <optgroup key={g} label={g === 'despesa' ? 'Gastos' : g === 'entrada' ? 'Entradas' : 'Não contam'}>
            {categorias.filter(c => c.grupo === g && !c.pai_id).flatMap(pai => [<option key={pai.id} value={pai.id}>{pai.nome}</option>,
              ...categorias.filter(s => s.pai_id === pai.id).map(s => <option key={s.id} value={s.id}>{pai.nome} · {s.nome}</option>)])}
          </optgroup>)}
        </select>)}
        {cn?.tipo === 'cartao' && t.fatura && linha('Fatura', <span>vence {dm(t.fatura)}</span>)}
        {linha('Origem', <span>{{ manual: 'Lançada à mão', atalho: 'Atalho do iPhone', ofx: 'Importada (OFX)', csv: 'Importada (CSV)' }[t.origem] ?? t.origem}</span>)}
        {linha('Notas', <textarea rows={2} value={d.notas} onChange={e => setD({ ...d, notas: e.target.value })} placeholder="Adicionar" />)}
        {linha('Todo mês', <span className="opcoes">{(t.valor > 0 ? [['renda', 'É meu salário/renda']] : [['fixa', 'É conta fixa'], ['assinatura', 'É assinatura']]).map(([v, n]) =>
          <button type="button" key={v} className="opc" disabled={ocupado} onClick={() => iniciar(async () => {
            const r = await marcarRecorrencia(t.id, v as 'fixa'); avisar(r.erro ?? 'Pronto: as próximas são reconhecidas sozinhas (veja em Fixas)') })}>{n}</button>)}</span>)}
        {t.valor < 0 && linha('Dividir com', <span className="quando">
          <input value={pessoas} onChange={e => setPessoas(e.target.value)} placeholder="Nomes, separados por vírgula" />
          <button type="button" className="opc" disabled={ocupado || !pessoas.trim()} onClick={() => iniciar(async () => {
            const r = await dividirCompra(t.id, pessoas.split(',')); if (r.erro) return avisar(r.erro)
            avisar(`Cada um te deve ${brl(r.dados!)} (veja em Pessoas)`); setPessoas('') })}>Dividir</button></span>)}
      </div>
      <div className="dlg-rodape">
        <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarTransacao(t.id, false), 'Apagada')}><Trash2 size={17} />{t.compra_id ? 'Apagar esta' : 'Apagar'}</button>
        {t.compra_id && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarTransacao(t.id, true), 'Compra apagada')}>Apagar a compra</button>}
        <button className="botao" disabled={ocupado}>Salvar</button>
      </div>
    </form>
  )
}

// ---------- Cartão ----------

function Cartao({ f, cartoes, categorias, hoje, ir }: { f: Fatura; cartoes: Conta[]; categorias: Categoria[]; hoje: string; ir: (m: Record<string, string | null>) => void }) {
  const mov = new Set(categorias.filter(c => c.grupo === 'movimento').map(c => c.id))
  const conta = (t: Transacao) => !t.categoria_id || !mov.has(t.categoria_id) // pagamento da fatura não soma
  const total = (xs: Transacao[]) => -xs.filter(conta).reduce((s, t) => s + Number(t.valor), 0)
  const faturas = useMemo(() => [...new Set([f.anterior, f.aberta, ...f.futuras.map(t => t.fatura!)])].sort().slice(0, 6), [f])
  const porFatura = (v: string) => (v === f.sel && f.sel < f.anterior ? f.itens : f.futuras).filter(t => t.fatura === v)
  const itens = porFatura(f.sel).sort((a, b) => a.data.localeCompare(b.data))
  const max = Math.max(1, ...faturas.map(v => total(porFatura(v))))
  const usado = faturas.filter(v => v >= hoje).reduce((s, v) => s + total(porFatura(v)), 0)
  const estado = f.sel < hoje ? `Venceu em ${dm(f.sel)}` : f.sel === f.aberta ? `Aberta · vence ${dm(f.sel)}` : f.sel === f.anterior ? `Fechada · vence ${dm(f.sel)}` : `Ainda não abriu · vence ${dm(f.sel)}`
  // Parcelas que faltam: por compra, o que vem depois da fatura aberta.
  const compras = new Map<string, Transacao[]>()
  for (const t of f.futuras) if (t.compra_id && t.fatura! > f.aberta) compras.set(t.compra_id, [...(compras.get(t.compra_id) ?? []), t])
  const nome = (t: Transacao) => t.descricao.replace(/\s*[-–]?\s*parcela\s*\d+\/\d+$/i, '')

  return (
    <>
      {cartoes.length > 1 && <div className="bancos-f" style={{ marginBottom: 16 }}>{cartoes.map(c => <button key={c.id} aria-pressed={c.id === f.cartao.id} onClick={() => ir({ cartao: c.id, f: null })}><Logo conta={c} t={26} />{c.nome}</button>)}</div>}
      <section className="fatura-d">
        <div className="boleto" style={{ '--bc': (BANCOS[f.cartao.banco] ?? BANCOS.outro).cor } as React.CSSProperties}>
          <header className="boleto-cab"><Logo conta={f.cartao} t={40} /><b>{f.cartao.nome}</b><span className="boleto-cod num">{f.sel.replaceAll('-', '')}.{String(Math.round(total(itens) * 100)).padStart(8, '0')}</span></header>
          <div className="boleto-campos">
            <span><small>Fatura de</small><b>{nomeMes(f.sel)}</b></span>
            <span><small>Vencimento</small><b className="num">{dm(f.sel)}</b></span>
            <span className="valor-doc"><small>Valor do documento</small><b className="num">{brl(total(itens))}</b></span>
          </div>
          <p className="boleto-estado">{estado}</p>
          <div className="rot-fin"><span>O que tem nela</span><span>{itens.length} {itens.length === 1 ? 'item' : 'itens'}</span></div>
          {itens.length === 0 && <p className="dica">Nada nesta fatura ainda.</p>}
          {itens.map(t => { const c = categorias.find(x => x.id === t.categoria_id)
            return <div key={t.id} className={`it${conta(t) ? '' : ' suave'}`} style={{ '--cor': corCat(c, categorias) } as React.CSSProperties}><span className="pt-cat" />{dm(t.data)} · {nome(t)}
              {t.parcela && <span className="etq">{t.parcela} de {t.parcelas}</span>}<span className="pont" /><b>{sinal(Number(t.valor))}</b></div> })}
          <div className="total-l"><span style={{ fontWeight: 800 }}>Total</span><b className="num">{brl(total(itens))}</b></div>
          <div className="boleto-barras" aria-hidden />
        </div>
        <div className="painel-fin"><div className="rot-fin"><span>Faturas</span></div>
          <div className="prox">{faturas.map(v => <button key={v} aria-pressed={v === f.sel} onClick={() => ir({ f: v })}>
            <small>{nomeMes(v)}{v === f.aberta ? ' · aberta' : v === f.anterior && v >= hoje ? ' · fechada' : ''}</small>
            <b className="num">{brl0(total(porFatura(v)))}</b><div className="barra"><i style={{ width: `${(total(porFatura(v)) / max) * 100}%` }} /></div></button>)}</div>
          <div className="prox-nav"><button className="btn-mes texto" onClick={() => ir({ f: somarMeses(f.sel.slice(0, 7), -1) + f.sel.slice(7) })}><ChevronLeft size={16} />Fatura anterior</button></div>
          {f.cartao.limite ? <>
            <div className="limite-d"><i style={{ width: `${Math.min(100, (usado / f.cartao.limite) * 100)}%` }} /></div>
            <p style={{ fontWeight: 600 }}>Limite {brl0(f.cartao.limite)} · <b>{brl0(f.cartao.limite - usado)} livres</b></p>
          </> : null}
          <div className="rot-fin" style={{ marginTop: 20 }}><span>Parcelas que faltam</span></div>
          {compras.size === 0 && <p className="dica">Nenhuma compra parcelada pela frente.</p>}
          {[...compras.values()].map(xs => { const c = categorias.find(x => x.id === xs[0].categoria_id)
            return <div key={xs[0].compra_id} className="it" style={{ '--cor': corCat(c, categorias) } as React.CSSProperties}><span className="pt-cat" />{nome(xs[0])} · faltam {xs.length}<span className="pont" /><b>{brl(-xs.reduce((s, t) => s + Number(t.valor), 0))}</b></div> })}
        </div>
      </section>
    </>
  )
}

// ---------- Contas ----------

const VAZIA: DadosConta = { nome: '', banco: 'nubank', tipo: 'cartao', principal: false, fecha: 7, vence: 14, limite: null, saldo: null, saldo_em: null, recarga: null, recarga_dia: null }

function Contas({ contas, saldos }: { contas: ContaSaldo[]; saldos: Saldos }) {
  const { avisar } = useItens()
  const [edit, setEdit] = useState<DadosConta | null>(contas.length ? null : VAZIA)
  const [ocupado, iniciar] = useTransition()
  const rodar = (f: () => Promise<{ erro?: string; dados?: unknown }>, ok: string) => iniciar(async () => { const r = await f(); if (r.erro) return avisar(r.erro); avisar(typeof r.dados === 'string' ? `Conta ${r.dados}` : ok); setEdit(null) })
  const TIPOS = { corrente: 'Conta corrente', cartao: 'Cartão de crédito', poupanca: 'Poupança / caixinha', vr: 'Vale-refeição' } as const
  const linha = (rotulo: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rotulo}</span><span className="val">{filho}</span></label>

  return (
    <div className="contas-tela">
      <div className="painel-fin contas-d contas-cartoes">
        {contas.map(c => (
          <button key={c.id} className="conta-d" onClick={() => setEdit({ id: c.id, nome: c.nome, banco: c.banco, tipo: c.tipo, principal: c.principal, fecha: c.fecha, vence: c.vence, limite: c.limite, saldo: c.saldo == null ? null : Number(c.saldo), saldo_em: c.saldo_em, recarga: c.recarga, recarga_dia: c.recarga_dia })}>
            <CartaoBanco conta={c} valor={saldos[c.id] ? brl(saldos[c.id].valor) : undefined}
              sub={`${c.principal ? 'recebe o salário · ' : ''}${c.tipo === 'cartao' ? `fecha ${c.fecha}, vence ${c.vence}` : saldos[c.id]?.atualizado ? `até ${dm(saldos[c.id].atualizado!)}` : TIPOS[c.tipo]}${c.recarga ? ` · +${brl0(Number(c.recarga))} dia ${c.recarga_dia}` : ''}`} />
          </button>
        ))}
        {!edit && <button className="botao secundario" style={{ marginTop: 12 }} onClick={() => setEdit(VAZIA)}><Plus size={17} />Nova conta ou cartão</button>}
      </div>
      {edit && (
        <form className="painel-fin" onSubmit={e => { e.preventDefault(); rodar(() => salvarConta(edit), edit.id ? 'Conta salva' : 'Conta criada') }}>
          <div className="rot-fin"><span>{edit.id ? 'Editar' : 'Nova conta'}</span></div>
          <div className="campos">
            {linha('Banco', <span className="bancos-f">{Object.entries(BANCOS).map(([id, b]) => (
              <button type="button" key={id} aria-pressed={edit.banco === id} onClick={() => setEdit({ ...edit, banco: id, nome: edit.nome || (id === 'outro' ? '' : b.nome) })}>
                <Logo conta={{ banco: id, nome: b.nome }} t={24} />{b.nome}</button>))}</span>)}
            {linha('Tipo', <select value={edit.tipo} onChange={e => setEdit({ ...edit, tipo: e.target.value as Conta['tipo'] })}>
              {Object.entries(TIPOS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>)}
            {linha('Nome', <input value={edit.nome} onChange={e => setEdit({ ...edit, nome: e.target.value })} placeholder="Como aparece nas listas" />)}
            {edit.tipo === 'corrente' && linha('Salário', <span className="quando"><input type="checkbox" checked={edit.principal} onChange={e => setEdit({ ...edit, principal: e.target.checked })} />cai nesta conta (o &quot;pix&quot; do lançamento rápido usa ela)</span>)}
            {edit.tipo !== 'cartao' && <>
              {linha('Saldo hoje', <span className="quando"><input type="number" step="0.01" value={edit.saldo ?? ''} onChange={e => setEdit({ ...edit, saldo: e.target.value === '' ? null : Number(e.target.value), saldo_em: null })} placeholder="Opcional" />
                <small className="suave">o que o app do banco mostra agora</small></span>)}
              {linha('Recarga', <span className="quando"><input type="number" min={0} step="10" value={edit.recarga ?? ''} onChange={e => setEdit({ ...edit, recarga: Number(e.target.value) || null })} placeholder={edit.tipo === 'vr' ? '360' : 'Opcional'} />
                todo dia<input type="number" min={1} max={31} style={{ width: 64 }} value={edit.recarga_dia ?? 1} onChange={e => setEdit({ ...edit, recarga_dia: Number(e.target.value) || 1 })} /></span>)}
            </>}
            {edit.tipo === 'cartao' && <>
              {linha('Fecha dia', <input type="number" min={1} max={31} value={edit.fecha ?? ''} onChange={e => setEdit({ ...edit, fecha: Number(e.target.value) || null })} />)}
              {linha('Vence dia', <input type="number" min={1} max={31} value={edit.vence ?? ''} onChange={e => setEdit({ ...edit, vence: Number(e.target.value) || null })} />)}
              {linha('Limite', <input type="number" min={0} step="50" value={edit.limite ?? ''} onChange={e => setEdit({ ...edit, limite: Number(e.target.value) || null })} placeholder="Opcional" />)}
            </>}
          </div>
          <div className="dlg-rodape">
            {edit.id && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarConta(edit.id!), 'Conta apagada')}><Trash2 size={17} />Apagar</button>}
            {contas.length > 0 && <button type="button" className="botao secundario" onClick={() => setEdit(null)}>Cancelar</button>}
            <button className="botao" disabled={ocupado}>Salvar</button>
          </div>
        </form>
      )}
    </div>
  )
}

// ---------- Importar ----------

function Importar({ contas, fechar, avisar }: { contas: Conta[]; fechar: () => void; avisar: (t: string) => void }) {
  const [conta, setConta] = useState(contas[0]?.id ?? '')
  const [arquivo, setArquivo] = useState<{ nome: string; linhas: ReturnType<typeof lerArquivo> } | null>(null)
  const [res, setRes] = useState<ResultadoImportacao | null>(null)
  const [ocupado, iniciar] = useTransition()
  const ler = async (f: File | undefined) => {
    if (!f) return
    setRes(null)
    try {
      const linhas = lerArquivo(f.name, decodificar(await f.arrayBuffer()))
      if (!linhas.length) return avisar('Não achei transações neste arquivo')
      setArquivo({ nome: f.name, linhas })
      // Adivinha a conta pelo nome do arquivo ("Nubank_2027-01-14.csv" → cartão Nubank)
      const nome = f.name.toLowerCase()
      const achada = contas.find(c => nome.includes(c.banco) && (c.tipo === 'cartao') === /\d{4}-\d{2}-\d{2}/.test(nome)) ?? contas.find(c => nome.includes(c.banco))
      if (achada) setConta(achada.id)
    } catch (e) { avisar((e as Error).message) }
  }
  const enviar = () => arquivo && iniciar(async () => {
    const r = await importarArquivo(conta, arquivo.nome, arquivo.linhas)
    if (r.erro) return avisar(r.erro)
    setRes(r.dados!); setArquivo(null)
  })
  return (
    <div className="item-form">
      <div className="dlg-topo"><h2 className="titulo">Importar</h2><button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      {contas.length === 0 ? <p className="dica">Cadastre a conta na aba Contas primeiro.</p> : <>
        <label className="soltar" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); ler(e.dataTransfer.files[0]) }}>
          <FileUp size={28} /><b>{arquivo ? arquivo.nome : 'Escolha ou solte o arquivo'}</b>
          <span>{arquivo ? `${arquivo.linhas.length} transações lidas` : 'OFX ou CSV do extrato ou da fatura. O que já foi importado é pulado.'}</span>
          <input type="file" accept=".ofx,.csv,.txt" hidden onChange={e => { ler(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <div className="campos">
          <label className="campo"><span className="rot">Conta</span><span className="val">
            <select value={conta} onChange={e => setConta(e.target.value)}>{contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></span></label>
        </div>
        {res && <div className="resultado-imp">
          <div><b>{res.novas}</b><small>novas</small></div>
          <div><b>{res.repetidas + res.ligadas}</b><small>já existiam{res.ligadas ? ` (${res.ligadas} lançadas à mão)` : ''}</small></div>
          <div><b>{res.revisar}</b><small>para revisar</small></div>
        </div>}
        <div className="dlg-rodape">
          {res ? <Link className="botao" href="/financas" onClick={fechar}>Ver transações</Link>
            : <button className="botao" disabled={!arquivo || !conta || ocupado} onClick={enviar}>{ocupado ? 'Importando…' : 'Importar'}</button>}
        </div>
      </>}
    </div>
  )
}
