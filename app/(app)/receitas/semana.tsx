'use client'
// Escolher a comida de uma refeição. Tocar num prato já salva; o "+" ao lado junta vários e salva de uma vez.
// Serve para pôr, trocar (tira o que estava) e editar uma refeição extra.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Plus, Search, X } from 'lucide-react'
import { normalizar, REFEICOES } from '@/lib/casa'
import { restam, type Grupo, type Refeicao } from '@/lib/cardapio'
import { DIAS, dm, ds, ESPACOS, Foto, linhaNova, nomeGrupo, nomeLinha, nomeTipo, Opcao, resumo, Topo } from './pecas'
import type { Ctx, Receita } from './tela'

type Prato = { receita_id: string | null; texto: string | null }
export function DialogoRefeicao({ data: dataIni, tipo: tipoIni, trocar, receitaInicial, escolherDia, ...p }: Ctx & { data: string; tipo: string; trocar?: Grupo[]; receitaInicial?: string; escolherDia?: boolean }) {
  const { receitas, fechar } = p, ini: Refeicao | undefined = trocar?.[0]?.linhas[0], extraIni = ini?.tipo === 'extra'
  const [data, setData] = useState(dataIni), [tipo, setTipo] = useState(tipoIni), [espaco, setEspaco] = useState(extraIni ? ini.espaco : 'receita')
  const [nome, setNome] = useState(ini?.nome_extra ?? ''), [hora, setHora] = useState(ini?.hora_extra ?? '')
  // Trocar um prato só começa vazio (tocou, trocou); com vários pratos ou num extra, começa com o que já está lá.
  const [pratos, setPratos] = useState<Prato[]>(() => receitaInicial ? [{ receita_id: receitaInicial, texto: null }]
    : trocar && (trocar.length > 1 || extraIni) ? trocar.filter(g => !g.marmita).flatMap(g => g.linhas).filter(l => l.receita_id || l.texto).map(l => ({ receita_id: l.receita_id, texto: l.receita_id ? null : l.texto })) : [])
  const [busca, setBusca] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  // No PC o cursor já cai na busca; no celular o teclado taparia a lista.
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) campo.current?.focus({ preventScroll: true }) }, [])
  const comReceita = espaco === 'receita' || espaco === 'sobra', extra = tipo === 'extra'
  const nomeDe = (x: Prato) => receitas.find(r => r.id === x.receita_id)?.nome ?? x.texto ?? ''
  const mesmo = (a: Prato, b: Prato) => a.receita_id ? a.receita_id === b.receita_id : !b.receita_id && normalizar(a.texto ?? '') === normalizar(b.texto ?? '')
  const marcado = (x: Prato) => pratos.some(y => mesmo(x, y))
  const juntar = (x: Prato) => { setPratos(l => l.some(y => mesmo(x, y)) ? l.filter(y => !mesmo(x, y)) : [...l, x]); setBusca('') }

  const salvar = (l: Prato[], marmita?: Grupo['linhas'], id?: string) => {
    const base = { data, tipo, nome_extra: extra ? nome.trim() || 'Extra' : null, hora_extra: extra ? hora || null : null }
    const por = marmita ? marmita.map(m => linhaNova({ ...base, receita_id: m.receita_id, texto: m.texto, marmita_id: id }))
      : (l.length ? l : [{ receita_id: null, texto: null }]).map(x => linhaNova({ ...base, ...x, espaco }))
    fechar()
    p.mexer(`${extra ? base.nome_extra : nomeTipo(tipo)} de ${DIAS[ds(data)].toLowerCase()}: ${por.map(x => nomeLinha(x, receitas)).join(', ')}`, { tirar: (trocar ?? []).flatMap(g => g.linhas.map(x => x.id)), por })
  }
  // Tocou: salva na hora, a não ser que já esteja juntando pratos ou falte o nome do extra e o dia.
  const tocar = (x: Prato) => pratos.length || extra || escolherDia ? juntar(x) : salvar([x])

  const digitado = busca.trim(), palavras = normalizar(digitado).split(/\s+/).filter(Boolean)
  const vezes = useMemo(() => { const m = new Map<string, number>(); for (const r of p.refeicoes) if (r.receita_id) m.set(r.receita_id, (m.get(r.receita_id) ?? 0) + (r.tipo === tipo ? 3 : 1)); return m }, [p.refeicoes, tipo])
  const escritos = useMemo(() => [...new Map(p.refeicoes.filter(r => !r.receita_id && !r.marmita_id && r.texto && r.espaco === espaco).map(r => [normalizar(r.texto!), r.texto!])).values()], [p.refeicoes, espaco])
  const bate = (t: string) => { const n = normalizar(t); return palavras.every(w => n.includes(w)) }
  const opcoes: { p: Prato; r?: Receita }[] = [
    ...(comReceita ? receitas.filter(r => !r.rascunho && bate(`${r.nome} ${r.colecao ?? ''}`)).sort((a, b) => (vezes.get(b.id) ?? 0) - (vezes.get(a.id) ?? 0) || Number(b.favorita) - Number(a.favorita) || a.nome.localeCompare(b.nome)).map(r => ({ p: { receita_id: r.id, texto: null }, r })) : []),
    ...escritos.filter(bate).map(texto => ({ p: { receita_id: null, texto } })),
  ].slice(0, 60)
  const novo = digitado && !opcoes.some(o => normalizar(nomeDe(o.p)) === normalizar(digitado)) ? { receita_id: null, texto: digitado } : null
  const prontas = espaco === 'receita' && !digitado && !extra ? p.marmitas.flatMap(m => { const n = restam(m, p.grupos, p.foi), g = p.grupos.find(x => x.marmita === m.id); return n > 0 && m.data <= data && m.vence >= p.hoje && g ? [{ m, n, g }] : [] }) : []
  const final = digitado ? [...pratos, { receita_id: null, texto: digitado }] : pratos
  const mais = (x: Prato) => <button type="button" className={`k-red${marcado(x) ? ' k-on' : ''}`} onClick={() => juntar(x)} aria-label={marcado(x) ? `Tirar ${nomeDe(x)}` : `Juntar ${nomeDe(x)} e continuar escolhendo`} title="Juntar e continuar">{marcado(x) ? <Check /> : <Plus />}</button>
  return (
    <form className="item-form" onSubmit={e => { e.preventDefault(); if (final.length || !comReceita) salvar(final) }}>
      <Topo titulo={`${extra ? 'Extra' : nomeTipo(tipo)}, ${DIAS[ds(data)]} ${dm(data)}`} fechar={fechar} />
      {(escolherDia || extra) && <div className="k-g2">
        {escolherDia && <><label className="k-rot">Dia<input className="k-cx" type="date" required value={data} onChange={e => e.target.value && setData(e.target.value)} /></label>
          <label className="k-rot">Refeição<select className="k-cx" value={tipo} onChange={e => setTipo(e.target.value)}>{REFEICOES.map(([t, n]) => <option key={t} value={t}>{n}</option>)}<option value="extra">Extra</option></select></label></>}
        {extra && <><label className="k-rot">Nome<input className="k-cx" value={nome} maxLength={40} onChange={e => setNome(e.target.value)} placeholder="Ex.: pré-treino" /></label>
          <label className="k-rot">Hora<input className="k-cx" type="time" value={hora} onChange={e => setHora(e.target.value)} /></label></>}
      </div>}
      <div className="k-seg">{(Object.keys(ESPACOS) as (keyof typeof ESPACOS)[]).map(e => <button type="button" key={e} aria-pressed={espaco === e} onClick={() => { setEspaco(e); if (e === 'delivery' || e === 'fora') setPratos(l => l.filter(x => !x.receita_id)) }}>{ESPACOS[e]}</button>)}</div>
      {pratos.length > 0 && <div className="ec-ja" aria-label="Escolhidos">{pratos.map((x, k) => <button type="button" key={k} aria-label={`Tirar ${nomeDe(x)}`} onClick={() => setPratos(l => l.filter((_, n) => n !== k))}>{nomeDe(x)}<X size={16} /></button>)}</div>}
      <label className="ec-busca"><Search size={20} aria-hidden /><input ref={campo} value={busca} maxLength={200} autoComplete="off" enterKeyHint="done" aria-label="Buscar comida" placeholder={comReceita ? 'Buscar ou escrever uma comida' : espaco === 'delivery' ? 'Ex.: pizza' : 'Ex.: almoço na mãe'} onChange={e => setBusca(e.target.value)}
        onKeyDown={e => { if (e.key !== 'Enter' || !digitado) return; e.preventDefault(); tocar(opcoes[0]?.p ?? novo!) }} />
        {busca && <button type="button" aria-label="Limpar busca" onClick={() => { setBusca(''); campo.current?.focus() }}><X size={18} /></button>}</label>
      <div>
        {novo && <Opcao nome={`Usar “${digitado}”`} sub="Sem receita" onClick={() => tocar(novo)} />}
        {prontas.map(({ m, n, g }) => <Opcao key={m.id} foto={<Foto r={receitas.find(r => r.id === g.linhas[0].receita_id)} />} nome="Marmita pronta" sub={`${nomeGrupo(g, receitas)}. ${n > 1 ? `Restam ${n}` : 'Resta 1'}`} onClick={() => salvar([], g.linhas, m.id)} />)}
        {opcoes.map(({ p: x, r }) => <Opcao key={r?.id ?? x.texto} foto={<Foto r={r} espaco={espaco} />} nome={nomeDe(x)} sub={r && resumo(r, p)} marcado={marcado(x)} onClick={() => tocar(x)} lado={mais(x)} />)}
      </div>
      {(final.length > 0 || !comReceita) && <div className="dlg-rodape"><button className="botao">{final.length > 1 ? `Salvar ${final.length} pratos` : 'Salvar'}</button></div>}
    </form>
  )
}
