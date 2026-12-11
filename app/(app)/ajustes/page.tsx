import Link from 'next/link'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { CalendarDays, Download, HardDriveUpload, LogOut, RefreshCw } from 'lucide-react'
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { backupNoDrive } from '@/lib/backup'
import { dataCurtaSP } from '@/lib/tempo'
import { Notificacoes } from '../notificacoes'
import { ChaveAtalho } from './atalho'

const TEMAS = [['sistema', 'Sistema'], ['claro', 'Claro'], ['escuro', 'Escuro']] as const

async function salvarTema(form: FormData) {
  'use server'
  const tema = String(form.get('tema'))
  if (!TEMAS.some(([v]) => v === tema)) return
  const supabase = await supabaseServidor()
  await supabase.from('preferencias').upsert({ tema, atualizado_em: new Date().toISOString() })
  revalidatePath('/', 'layout')
}

async function backupAgora() {
  'use server'
  const { data } = await (await supabaseServidor()).auth.getClaims()
  let r = 'ok'
  try { await backupNoDrive(data!.claims.sub) } catch { r = 'erro' }
  redirect(`/ajustes?drive=${r}`)
}

async function sair() {
  'use server'
  await (await supabaseServidor()).auth.signOut()
  redirect('/entrar')
}

const cor = (id: string) => ({ '--cor': `var(--${id})` }) as React.CSSProperties

export default async function Ajustes({ searchParams }: { searchParams: Promise<{ drive?: string }> }) {
  const { drive } = await searchParams
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const [{ data: pref }, { data: integ }, { data: ultima }] = await Promise.all([
    supabase.from('preferencias').select('tema').maybeSingle(),
    supabaseAdmin().from('integracoes').select('google_refresh_token, google_escopos, ultimo_backup, ultimo_erro, agenda_sincronizada_em, atalho_chave_hash').eq('user_id', data!.claims.sub).maybeSingle(),
    supabaseAdmin().from('integracoes').select('atalho_ultima').eq('user_id', data!.claims.sub).maybeSingle(), // à parte: sem a migração 0012, o resto não quebra
  ])
  const tema = pref?.tema ?? 'sistema'
  const conectado = Boolean(integ?.google_refresh_token)

  return (
    <main>
      <p className="data">{data!.claims.email}</p>
      <h1 className="pagina titulo">Ajustes</h1>
      <div className="ajustes">
        <section className="cartao" style={cor('cultura')}>
          <h2 className="titulo">Tema</h2>
          <p>&quot;Sistema&quot; segue o claro ou escuro do aparelho.</p>
          <form action={salvarTema} className="segmentos">
            {TEMAS.map(([v, rotulo]) => <button key={v} name="tema" value={v} aria-pressed={tema === v}>{rotulo}</button>)}
          </form>
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo">Backup</h2>
          <p>
            {conectado
              ? `Cópia semanal automática na pasta "Nucleus backups" do Google Drive. Última: ${integ?.ultimo_backup ? dataCurtaSP(integ.ultimo_backup) : 'ainda nenhuma'}. As fotos do Guarda-roupa vão para a subpasta "guarda-roupa" (o arquivo baixado leva só a lista das peças).`
              : 'Baixe tudo quando quiser. Conecte o Google Drive para receber uma cópia toda semana.'}
          </p>
          <div className="acoes">
            <a className="botao" href="/api/backup" download><Download size={18} />Baixar tudo</a>
            {conectado
              ? <form action={backupAgora}><button className="botao secundario"><RefreshCw size={18} />Copiar no Drive agora</button></form>
              : <a className="botao secundario" href="/api/drive/conectar"><HardDriveUpload size={18} />Conectar Google Drive</a>}
          </div>
          {drive === 'ok' && <p className="mensagem">Cópia enviada ao Drive.</p>}
          {(drive === 'erro' || integ?.ultimo_erro) && (
            <p className="mensagem erro">O último envio ao Drive falhou{integ?.ultimo_erro ? `: ${integ.ultimo_erro}` : ''}. Tente de novo; se repetir, reconecte o Drive.</p>
          )}
          {conectado && <p style={{ marginTop: 10 }}><a href="/api/drive/conectar" style={{ textDecoration: 'underline' }}>Reconectar o Drive</a></p>}
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo">Google Agenda</h2>
          <p>{integ?.google_escopos?.includes('calendar.events')
            ? `Conectado. Última sincronização: ${integ.agenda_sincronizada_em ? dataCurtaSP(integ.agenda_sincronizada_em) : 'ainda nenhuma'}. Escolha as agendas no ícone de camadas da Agenda.`
            : 'Conecte para ver e criar eventos nos dois sentidos. O Google mostra um aviso de "app não verificado": toque em Avançado e continue.'}</p>
          <div className="acoes"><a className="botao secundario" href="/api/drive/conectar?para=agenda"><CalendarDays size={18} />
            {integ?.google_escopos?.includes('calendar.events') ? 'Reconectar' : 'Conectar Google Agenda'}</a></div>
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo">Notificações</h2>
          <p>Compromissos e tarefas com hora. Cada aparelho liga as suas; os tipos ligam e desligam no ícone de camadas da Agenda.</p>
          <Notificacoes />
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo">Atalho do iPhone</h2>
          <p>Uma chave para os atalhos: links pelo menu Compartilhar, o Atalho &quot;Gasto&quot; e a automação da Carteira ao pagar. {integ?.atalho_chave_hash ? 'Já existe uma chave.' : 'Gere a chave e cole no Atalho.'}</p>
          <ChaveAtalho temChave={Boolean(integ?.atalho_chave_hash)} />
          <p className="mensagem">{ultima?.atalho_ultima
            ? <>Última chamada recebida: {new Date(ultima.atalho_ultima.em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · <code>{ultima.atalho_ultima.corpo}</code></>
            : 'Nenhuma chamada da Carteira ou do Atalho "Gasto" recebida ainda.'}</p>
          <details className="guia">
            <summary>Como criar a automação da Carteira (passo a passo)</summary>
            <p>Dispara só em pagamento por <b>aproximação com Apple Pay</b> (iPhone ou relógio). Cartão físico, compra online e Pix não disparam.</p>
            <ol>
              <li>Abra o app <b>Atalhos</b> e toque na aba <b>Automação</b> (embaixo, no meio).</li>
              <li>Toque no <b>+</b> (canto de cima) e role até <b>Transação</b> (ícone da Carteira). Toque nele.</li>
              <li>Em <b>Cartão</b>, marque os cartões que você usa no Apple Pay. Deixe <b>Categoria</b> e <b>Comerciante</b> como estão (qualquer).</li>
              <li>Embaixo, escolha <b>Executar Imediatamente</b> (não &quot;Após Confirmação&quot;) e desligue <b>Notificar ao Executar</b> se quiser. Toque em <b>Seguinte</b>.</li>
              <li>Toque em <b>Nova Ação em Branco</b> (ou &quot;Criar Novo Atalho&quot;).</li>
              <li>Toque em <b>Adicionar Ação</b>, busque <b>Obter Conteúdo de URL</b> e toque nela.</li>
              <li>No campo <b>URL</b>, digite: <code>https://nucleus-sv1r.vercel.app/api/gasto</code></li>
              <li>Toque na setinha <b>&gt;</b> ao lado da ação (ou &quot;Mostrar Mais&quot;). Em <b>Método</b>, escolha <b>POST</b>.</li>
              <li>Em <b>Cabeçalhos</b>, toque em <b>Adicionar novo cabeçalho</b>. Chave: <code>Authorization</code>. Texto: <code>Bearer </code> (com espaço) e cole a chave gerada acima logo depois.</li>
              <li>Em <b>Corpo da Solicitação</b>, escolha <b>JSON</b>. Toque em <b>Adicionar novo campo</b> → <b>Texto</b>, três vezes:
                <ul>
                  <li>Chave <code>valor</code>: toque no campo do valor, escolha a variável <b>Entrada do Atalho</b>, toque nela de novo e mude para <b>Quantia</b> (Amount).</li>
                  <li>Chave <code>estabelecimento</code>: mesma coisa, escolhendo <b>Comerciante</b> (Merchant).</li>
                  <li>Chave <code>cartao</code>: mesma coisa, escolhendo <b>Cartão ou Passe</b> (Card or Pass).</li>
                </ul></li>
              <li>Opcional, para conferir nos primeiros dias: adicione a ação <b>Mostrar Notificação</b> com <b>Conteúdo do URL</b>. A resposta do Nucleus aparece na tela (&quot;Gasto lançado…&quot; ou o erro).</li>
              <li>Toque em <b>OK</b>/<b>Concluído</b>. Pague algo por aproximação e volte aqui: a linha &quot;Última chamada recebida&quot; mostra o que chegou.</li>
            </ol>
            <p>Também vale mandar um campo só, <code>texto</code> = <b>Entrada do Atalho</b>: o Nucleus acha o valor com R$ (ignora &quot;desconto de R$…&quot; e &quot;cashback&quot;), o cartão e o estabelecimento. Valor com &quot;+&quot; (estorno) entra como entrada. Os três campos acima são o jeito mais garantido.</p>
          </details>
          <details className="guia">
            <summary>Não lançou sozinho? Confira nesta ordem</summary>
            <ol>
              <li><b>A &quot;Última chamada recebida&quot; acima não mudou depois da compra:</b> o iPhone nem chegou a mandar. Na automação, confira <b>Executar Imediatamente</b> (com &quot;Após Confirmação&quot; ela espera você tocar numa notificação), se o cartão usado está marcado em <b>Cartão</b> e se a compra foi por <b>aproximação com Apple Pay</b> (cartão físico, compra online, Pix e débito automático não disparam).</li>
              <li><b>Mudou, mas não entrou em Finanças:</b> chega a notificação &quot;Gasto não lançado&quot; com o texto recebido. Copie a linha da última chamada e me mande: é o formato que o iPhone usou.</li>
              <li><b>Erro 401:</b> a chave do Atalho mudou. Gere de novo aqui e cole no cabeçalho <code>Authorization</code>.</li>
              <li><b>Entrou no cartão errado:</b> o Nucleus escolhe pelo nome do cartão na Carteira (&quot;Nubank…&quot;, &quot;Bradesco Débito&quot; vai na conta corrente). Dê às contas em Finanças o nome do banco.</li>
            </ol>
          </details>
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo">Programas</h2>
          <p>Atalhos para Lyra e Trilha de Dados (só no PC).</p>
          <div className="acoes"><Link className="botao secundario" href="/programas">Programas</Link></div>
        </section>

        <section className="cartao" style={cor('eu')}>
          <h2 className="titulo">Conta</h2>
          <p>Só esta conta Google entra no Nucleus.</p>
          <form action={sair} className="acoes"><button className="botao secundario"><LogOut size={18} />Sair</button></form>
        </section>
      </div>
    </main>
  )
}
