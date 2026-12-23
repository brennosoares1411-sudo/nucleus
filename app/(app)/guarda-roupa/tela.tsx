'use client'
// Guarda-roupa: as rodas (sorteio, mapa de cores, look em 3D), os looks salvos e o calendário.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Inbox, Shirt } from 'lucide-react'
import { BotaoNovo, Topo } from '../topo'
import { noArmario, type Clima } from '@/lib/guarda-roupa'
import type { Look, PecaLinha, Usado } from '@/lib/guarda-roupa-dados'
import { useItens } from '../itens'
import { DialogoPeca, DialogoUsei, EnviarFotos, Revisar } from './dialogos'
import { ListaLooks, Montar, posicaoPara, type Rascunho } from './looks'
import { Calendario } from './calendario'
import { Rodas, useRodas } from './rodas'
import { marcarSujas } from './acoes'
import './guarda-roupa.css'

type Aba = 'rodas' | 'looks' | 'calendario'
export type Dados = { hoje: string; pecas: PecaLinha[]; looks: Look[]; usados: Usado[]; clima: Clima | null; ocasiao: string; motivo: string | null; abaInicial: Aba; revisar: boolean; peca: string | null }
type Usei = { data?: string; look_id: string | null; pecas: string[]; lugar?: string | null; ocasiao?: string | null }
export type Ctx = Dados & { ativas: PecaLinha[]; sujas: Set<string>; sujar: (ids: string[], suja: boolean) => void; verPeca: (x: PecaLinha) => void; adicionar: () => void; usei: (u: Usei) => void
  avisar: (t: string) => void; abrir: (n: React.ReactNode) => void; fechar: () => void; montar: (r: Rascunho) => void }
const NOVO: Rascunho = { nome: '', ocasiao: null, favorito: false, itens: [] }

export function TelaGuardaRoupa({ fonte, ...p }: Dados & { fonte: string }) {
  const { avisar } = useItens()
  const router = useRouter()
  const [aba, setAba] = useState<Aba>(p.abaInicial)
  const [montando, setMontando] = useState<Rascunho | null>(null)
  const [sujas, setSujas] = useState(() => new Set(p.pecas.filter(x => x.suja).map(x => x.id)))
  const dlg = useRef<HTMLDialogElement>(null)
  const [conteudo, setConteudo] = useState<React.ReactNode>(null)
  const abrir = useCallback((n: React.ReactNode) => { setConteudo(n); requestAnimationFrame(() => { if (!dlg.current?.open) dlg.current?.showModal() }) }, [])
  const fechar = () => dlg.current?.close()
  const rascunhos = p.pecas.filter(x => x.rascunho)
  const ativas = p.pecas.filter(x => !x.rascunho && noArmario(x))

  const sujar = (ids: string[], suja: boolean) => {
    const troca = (s: Set<string>, on: boolean) => { const n = new Set(s); ids.forEach(i => on ? n.add(i) : n.delete(i)); return n }
    setSujas(s => troca(s, suja))
    marcarSujas(ids, suja).then(r => { if (r.erro) { avisar(r.erro); setSujas(s => troca(s, !suja)) } }, () => { avisar('Sem conexão.'); setSujas(s => troca(s, !suja)) })
  }
  const trocar = (a: Aba) => { setAba(a); setMontando(null); history.replaceState(null, '', a === 'rodas' ? '/guarda-roupa' : `/guarda-roupa?aba=${a}`) }
  const montar = (r: Rascunho) => { setAba('looks'); setMontando(r) }
  const verPeca = (x: PecaLinha) => abrir(<DialogoPeca key={x.id + x.foto} peca={x} usados={p.usados} hoje={p.hoje} suja={sujas.has(x.id)} sujar={s => sujar([x.id], s)} avisar={avisar} fechar={fechar}
    montarCom={() => montar({ ...NOVO, itens: [posicaoPara(x, 0)] })} />)
  const revisar = () => abrir(<Revisar key={rascunhos.map(r => r.id).join()} rascunhos={rascunhos} avisar={avisar} fechar={fechar} />)
  const adicionar = () => abrir(<EnviarFotos rascunhos={rascunhos.length} avisar={avisar} fechar={fechar} />)
  const usei = (u: Usei) =>
    abrir(<DialogoUsei key={u.data ?? p.hoje} inicial={{ data: u.data ?? p.hoje, look_id: u.look_id, pecas: u.pecas, lugar: u.lugar ?? null, ocasiao: u.ocasiao ?? p.ocasiao }} pecas={p.pecas} avisar={avisar} fechar={fechar} />)

  useEffect(() => {
    if (p.revisar && rascunhos.length) revisar()
    const x = p.pecas.find(y => y.id === p.peca); if (x) verPeca(x)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ctx: Ctx = { ...p, ativas, sujas, sujar, verPeca, adicionar, usei, avisar, abrir, fechar, montar }
  const rodas = useRodas(ctx)

  return (
    <main className={`casa gr gw ${fonte}`} data-aba={aba}>
      <Topo icone={Shirt} titulo="Guarda-roupa"
        acoes={<>{rascunhos.length > 0 && <button id="gr-revisar" className="botao secundario" onClick={revisar}><Inbox size={17} />{rascunhos.length} para revisar</button>}
          <BotaoNovo nome={aba === 'looks' ? 'Montar look' : 'Peças'} onClick={aba === 'looks' ? () => setMontando(NOVO) : adicionar} /></>}
        aba={aba} mudar={trocar} abas={[{ id: 'rodas', nome: 'Rodas', n: ativas.length }, { id: 'looks', nome: 'Looks', n: p.looks.length }, { id: 'calendario', nome: 'Calendário' }]} />

      {aba === 'rodas' && <Rodas ctx={ctx} r={rodas} />}
      {aba === 'looks' && (montando
        ? <Montar key={montando.id ?? 'novo'} inicial={montando} pecas={p.pecas} avisar={avisar} voltar={() => { setMontando(null); router.refresh() }} usar={l => usei({ look_id: l.id ?? null, pecas: l.itens.map(i => i.p) })} />
        : <ListaLooks looks={p.looks} pecas={p.pecas} usados={p.usados} abrir={setMontando} />)}
      {aba === 'calendario' && <Calendario {...ctx} />}

      <dialog className="criar item-dlg gr-dlg" ref={dlg} onClose={() => setConteudo(null)} onClick={e => e.target === dlg.current && fechar()}>{conteudo}</dialog>
    </main>
  )
}
