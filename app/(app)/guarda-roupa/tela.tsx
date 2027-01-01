'use client'
// Guarda-roupa: Hoje (look e grade de peças), os looks salvos e o calendário.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Images, Inbox, Shirt, Volume2, VolumeX } from 'lucide-react'
import { BotaoNovo, MenuMais, Topo } from '../topo'
import { noArmario, type Clima } from '@/lib/guarda-roupa'
import type { Look, PecaLinha, Usado } from '@/lib/guarda-roupa-dados'
import { useItens } from '../itens'
import { DialogoPeca, DialogoUsei, EnviarFotos, Revisar } from './dialogos'
import { ListaLooks, Montar, posicaoPara, type Rascunho } from './looks'
import { Calendario } from './calendario'
import { Hoje, useRodas } from './rodas'
import './guarda-roupa.css'

type Aba = 'hoje' | 'looks' | 'calendario'
export type Dados = { hoje: string; pecas: PecaLinha[]; looks: Look[]; usados: Usado[]; clima: Clima | null; ocasiao: string; motivo: string | null; abaInicial: Aba; revisar: boolean; peca: string | null }
type Usei = { id?: string; data?: string; look_id: string | null; pecas: string[]; lugar?: string | null; ocasiao?: string | null }
export type Ctx = Dados & { ativas: PecaLinha[]; verPeca: (x: PecaLinha) => void; adicionar: () => void; usei: (u: Usei) => void
  avisar: (t: string) => void; abrir: (n: React.ReactNode) => void; fechar: () => void; montar: (r: Rascunho) => void }
const NOVO: Rascunho = { nome: '', ocasiao: null, favorito: false, itens: [] }

export function TelaGuardaRoupa(p: Dados) {
  const { avisar } = useItens()
  const router = useRouter()
  const [aba, setAba] = useState<Aba>(p.abaInicial)
  const [montando, setMontando] = useState<Rascunho | null>(null)
  const [som, setSom] = useState(true)
  const dlg = useRef<HTMLDialogElement>(null)
  const [conteudo, setConteudo] = useState<React.ReactNode>(null)
  const abrir = useCallback((n: React.ReactNode) => { setConteudo(n); requestAnimationFrame(() => { if (!dlg.current?.open) dlg.current?.showModal() }) }, [])
  const fechar = () => dlg.current?.close()
  const rascunhos = p.pecas.filter(x => x.rascunho)
  const ativas = p.pecas.filter(x => !x.rascunho && noArmario(x))

  const trocar = (a: Aba) => { setAba(a); setMontando(null); history.replaceState(null, '', a === 'hoje' ? '/guarda-roupa' : `/guarda-roupa?aba=${a}`) }
  const montar = (r: Rascunho) => { setAba('looks'); setMontando(r) }
  const verPeca = (x: PecaLinha) => abrir(<DialogoPeca key={x.id + x.foto} peca={x} usados={p.usados} hoje={p.hoje} avisar={avisar} fechar={fechar}
    montarCom={() => montar({ ...NOVO, itens: [posicaoPara(x, 0)] })} />)
  const revisar = () => abrir(<Revisar key={rascunhos.map(r => r.id).join()} rascunhos={rascunhos} avisar={avisar} fechar={fechar} />)
  const adicionar = () => abrir(<EnviarFotos rascunhos={rascunhos.length} avisar={avisar} fechar={fechar} />)
  const usei = (u: Usei) =>
    abrir(<DialogoUsei key={u.data ?? p.hoje} usoId={u.id} vestir={() => vestir(u.pecas)} inicial={{ data: u.data ?? p.hoje, look_id: u.look_id, pecas: u.pecas, lugar: u.lugar ?? null, ocasiao: u.ocasiao ?? p.ocasiao }} pecas={p.pecas} avisar={avisar} fechar={fechar} />)

  useEffect(() => {
    setSom(localStorage.getItem('gw-som') !== 'nao')
    if (p.revisar && rascunhos.length) revisar()
    const x = p.pecas.find(y => y.id === p.peca); if (x) verPeca(x)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ctx: Ctx = { ...p, ativas, verPeca, adicionar, usei, avisar, abrir, fechar, montar }
  const rodas = useRodas(ctx)
  const vestir = (ids: string[]) => { rodas.setSel(rodas.doUso(ids)); trocar('hoje') }
  const trocaSom = () => { setSom(!som); localStorage.setItem('gw-som', som ? 'nao' : 'sim') }

  return (
    <main className="casa gr gw" data-aba={aba}>
      <Topo icone={Shirt} titulo="Guarda-roupa"
        acoes={<>{rascunhos.length > 0 && <button id="gr-revisar" className="botao secundario" onClick={revisar}><Inbox size={17} />{rascunhos.length} para revisar</button>}
          {aba === 'looks' && <BotaoNovo nome="Montar look" onClick={() => setMontando(NOVO)} />}
          <MenuMais itens={[{ nome: 'Adicionar peças', icone: Images, onClick: adicionar }, { nome: som ? 'Desligar o som' : 'Ligar o som', icone: som ? VolumeX : Volume2, onClick: trocaSom }]} /></>}
        aba={aba} mudar={trocar} abas={[{ id: 'hoje', nome: 'Hoje' }, { id: 'looks', nome: 'Looks' }, { id: 'calendario', nome: 'Calendário' }]} />

      {aba === 'hoje' && <Hoje ctx={ctx} r={rodas} som={som} />}
      {aba === 'looks' && (montando
        ? <Montar key={montando.id ?? 'novo'} inicial={montando} pecas={p.pecas} avisar={avisar} voltar={() => { setMontando(null); router.refresh() }} usar={l => usei({ look_id: l.id ?? null, pecas: l.itens.map(i => i.p) })} />
        : <ListaLooks looks={p.looks} pecas={p.pecas} usados={p.usados} abrir={setMontando} vestir={vestir} />)}
      {aba === 'calendario' && <Calendario {...ctx} />}

      <dialog className="criar item-dlg gr-dlg" ref={dlg} onClose={() => setConteudo(null)} onClick={e => e.target === dlg.current && fechar()}>{conteudo}</dialog>
    </main>
  )
}
