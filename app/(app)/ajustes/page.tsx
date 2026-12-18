import Link from 'next/link'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { Bell, CalendarDays, CircleUser, DatabaseBackup, Download, FlaskConical, HardDriveUpload, LogOut, Mail, Palette, RefreshCw, Smartphone, Sparkles } from 'lucide-react'
import './visual.css'
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { backupNoDrive } from '@/lib/backup'
import { dataCurtaSP } from '@/lib/tempo'
import { Notificacoes } from '../notificacoes'
import { ChaveAtalho } from './atalho'
import { WidgetIphone } from './widget'
import { AutomacoesIA, CaixaDeCorreio, ExplicarErro } from './correio'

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

export default async function Ajustes({ searchParams }: { searchParams: Promise<{ drive?: string; gmail?: string }> }) {
  const { drive, gmail } = await searchParams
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
    <main className="ajustes-v">
      <div className="cracha">
        <span className="cracha-foto" aria-hidden="true">{(data!.claims.email ?? '?')[0].toUpperCase()}</span>
        <div><small>Nucleus · acesso pessoal</small><h1 className="pagina titulo">Ajustes</h1><p>{data!.claims.email}</p></div>
      </div>
      <div className="ajustes">
        <section className="cartao" style={cor('cultura')}>
          <h2 className="titulo"><i aria-hidden="true"><Palette size={18} /></i>Tema</h2>
          <p>&quot;Sistema&quot; segue o claro ou escuro do aparelho.</p>
          <form action={salvarTema} className="segmentos">
            {TEMAS.map(([v, rotulo]) => <button key={v} name="tema" value={v} aria-pressed={tema === v}>{rotulo}</button>)}
          </form>
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo"><i aria-hidden="true"><DatabaseBackup size={18} /></i>Backup</h2>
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
          {integ?.ultimo_erro && <ExplicarErro servico="Google Drive" erro={integ.ultimo_erro} />}
          {conectado && <p style={{ marginTop: 10 }}><a href="/api/drive/conectar" style={{ textDecoration: 'underline' }}>Reconectar o Drive</a></p>}
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo"><i aria-hidden="true"><CalendarDays size={18} /></i>Google Agenda</h2>
          <p>{integ?.google_escopos?.includes('calendar.events')
            ? `Conectado. Última sincronização: ${integ.agenda_sincronizada_em ? dataCurtaSP(integ.agenda_sincronizada_em) : 'ainda nenhuma'}. Escolha as agendas no ícone de camadas da Agenda.`
            : 'Conecte para ver e criar eventos nos dois sentidos. O Google mostra um aviso de "app não verificado": toque em Avançado e continue.'}</p>
          <div className="acoes"><a className="botao secundario" href="/api/drive/conectar?para=agenda"><CalendarDays size={18} />
            {integ?.google_escopos?.includes('calendar.events') ? 'Reconectar' : 'Conectar Google Agenda'}</a></div>
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo"><i aria-hidden="true"><Mail size={18} /></i>Gmail</h2>
          {integ?.google_escopos?.includes('gmail.readonly')
            ? <><p>Conectado só para leitura. Veja a caixa principal sem sair do Nucleus.</p>{gmail === 'ok' && <p className="mensagem">Gmail conectado.</p>}<CaixaDeCorreio /></>
            : <><p>Conecte para ver os e-mails novos da caixa principal aqui. Só leitura; nada é guardado. O Google mostra o aviso de &quot;app não verificado&quot;: toque em Avançado e continue.</p>
              {gmail === 'erro' && <p className="mensagem erro">O Google não liberou o acesso. Tente de novo.</p>}
              <div className="acoes"><a className="botao secundario" href="/api/drive/conectar?para=gmail"><Mail size={18} />Conectar o Gmail</a></div></>}
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo"><i aria-hidden="true"><Sparkles size={18} /></i>Automações</h2>
          <p>Ideias do que ligar no Nucleus, pelo que você mais usa.</p>
          <AutomacoesIA />
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo"><i aria-hidden="true"><Bell size={18} /></i>Notificações</h2>
          <p>Compromissos e tarefas com hora. Cada aparelho liga as suas; os tipos ligam e desligam no ícone de camadas da Agenda.</p>
          <Notificacoes />
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo"><i aria-hidden="true"><Smartphone size={18} /></i>Atalho do iPhone</h2>
          <p>Uma chave para os atalhos: links pelo menu Compartilhar, os Atalhos &quot;Mercado&quot;, &quot;Diário&quot;, &quot;Ideia musical&quot;, &quot;Salvar no mural&quot; e &quot;Gasto&quot; e a automação da Carteira ao pagar. {integ?.atalho_chave_hash ? 'Já existe uma chave.' : 'Gere a chave e cole no Atalho.'}</p>
          <ChaveAtalho temChave={Boolean(integ?.atalho_chave_hash)} />
          <WidgetIphone />
          <p className="mensagem">{ultima?.atalho_ultima
            ? <>Última chamada recebida: {new Date(ultima.atalho_ultima.em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · <code>{ultima.atalho_ultima.corpo}</code></>
            : 'Nenhuma chamada da Carteira ou do Atalho "Gasto" recebida ainda.'}</p>
          <details className="guia">
            <summary>Atalho &quot;Mercado&quot;: falar e cair na lista de compras</summary>
            <p>Você diz &quot;E aí Siri, Mercado&quot;, fala &quot;2 leite, banana e café&quot; e os itens entram na lista, cada um no seu corredor.</p>
            <ol>
              <li>Abra o app <b>Atalhos</b>, aba <b>Atalhos</b>, e toque no <b>+</b> (canto de cima).</li>
              <li>Toque no nome lá em cima e chame o atalho de <b>Mercado</b> (é o que você vai falar para a Siri).</li>
              <li>Toque em <b>Adicionar Ação</b>, busque <b>Ditar Texto</b> e toque nela. Em <b>Parar de Ouvir</b>, escolha <b>Após Pausa</b>. Se preferir digitar, use <b>Pedir Entrada</b> (tipo Texto) no lugar.</li>
              <li>Adicione a ação <b>Obter Conteúdo de URL</b>. No campo URL, digite: <code>https://nucleus-sv1r.vercel.app/api/atalho/mercado</code></li>
              <li>Toque na setinha <b>&gt;</b> da ação. <b>Método</b>: <b>POST</b>.</li>
              <li><b>Cabeçalhos</b> › Adicionar novo cabeçalho. Chave: <code>Authorization</code>. Texto: <code>Bearer </code> (com espaço) e cole a chave gerada acima logo depois.</li>
              <li><b>Corpo da Solicitação</b>: <b>JSON</b>. Adicionar novo campo › <b>Texto</b>. Chave: <code>texto</code>. No valor, toque e escolha a variável <b>Texto Ditado</b> (ou <b>Entrada Fornecida</b>).</li>
              <li>Adicione a ação <b>Mostrar Resultado</b> (ou <b>Mostrar Notificação</b>) com <b>Conteúdo do URL</b>: aparece &quot;Na lista: …&quot;.</li>
              <li>Toque em <b>OK</b>. Teste: &quot;E aí Siri, Mercado&quot;. Para pôr na tela de início: segure o atalho › Compartilhar › <b>Adicionar à Tela de Início</b>.</li>
            </ol>
            <p><b>Bônus, &quot;O que falta comprar&quot;:</b> outro atalho só com <b>Obter Conteúdo de URL</b> no mesmo endereço, Método <b>GET</b>, o mesmo cabeçalho, e <b>Mostrar Resultado</b>. A Siri lê a lista no mercado.</p>
          </details>
          <details className="guia">
            <summary>Atalho &quot;Diário&quot;: ditar um registro de hoje</summary>
            <p>Você diz &quot;E aí Siri, Diário&quot;, conta o que aconteceu e vira um registro de hoje, na hora de agora. O texto vai só para o seu banco; nada passa pela IA.</p>
            <ol>
              <li>No app <b>Atalhos</b>, toque no <b>+</b> e chame o atalho de <b>Diário</b>.</li>
              <li>Adicione <b>Ditar Texto</b>. Em <b>Parar de Ouvir</b>, escolha <b>Ao Tocar</b> (assim você pode pausar para pensar). Para escrever, use <b>Pedir Entrada</b> (tipo Texto, várias linhas).</li>
              <li>Adicione <b>Obter Conteúdo de URL</b> com a URL <code>https://nucleus-sv1r.vercel.app/api/atalho/diario</code></li>
              <li>Na setinha <b>&gt;</b>: Método <b>POST</b>; o mesmo cabeçalho <code>Authorization</code> com <code>Bearer </code> + a chave.</li>
              <li><b>Corpo da Solicitação</b>: <b>JSON</b>, campo <b>Texto</b> com chave <code>texto</code> e valor <b>Texto Ditado</b> (ou <b>Entrada Fornecida</b>).</li>
              <li>Adicione <b>Mostrar Notificação</b> com <b>Conteúdo do URL</b>: aparece &quot;Guardado no diário às 21:40&quot;.</li>
              <li>Toque em <b>OK</b>. Dica: em Ajustes do iPhone › Botão de Ação (ou Tocar no Verso, em Acessibilidade › Toque), escolha o atalho Diário para abrir com um gesto.</li>
            </ol>
            <p>O registro aparece no Diário na próxima vez que você abrir (o app busca o que chegou do servidor).</p>
          </details>
          <details className="guia">
            <summary>Atalho &quot;Ideia musical&quot;: áudio do WhatsApp vira fita no Estúdio</summary>
            <p>No WhatsApp, segure a mensagem de voz › <b>Encaminhar</b> › botão Compartilhar › <b>Ideia musical</b>. O áudio vai para o seu Drive (pasta &quot;Nucleus Estúdio&quot;) e aparece como fita solta em Estúdio › Fitas. Precisa do Google Drive conectado aqui em Ajustes. Nada passa pela IA.</p>
            <ol>
              <li>No app <b>Atalhos</b>, toque no <b>+</b> e chame o atalho de <b>Ideia musical</b>.</li>
              <li>Toque no <b>ⓘ</b> (embaixo) e ligue <b>Mostrar na Planilha de Compartilhamento</b>. Em <b>Tipos</b>, deixe só <b>Arquivos</b> e <b>Mídia</b> (o áudio do WhatsApp chega como arquivo).</li>
              <li>Adicione <b>Obter Conteúdo de URL</b> com a URL <code>https://nucleus-sv1r.vercel.app/api/atalho/ideia</code></li>
              <li>Na setinha <b>&gt;</b>: Método <b>POST</b>; cabeçalho <code>Authorization</code> com <code>Bearer </code> (com espaço) + a chave gerada acima.</li>
              <li>Ainda em <b>Cabeçalhos</b>, outro: chave <code>X-Nome</code>, e no valor escolha a variável <b>Entrada do Atalho</b>, toque nela e mude para <b>Nome</b>. (Opcional: dá o título da fita.)</li>
              <li><b>Corpo da Solicitação</b>: <b>Formulário</b>. Adicionar novo campo › <b>Arquivo</b>. Chave: <code>Arquivo</code>. Valor: a variável <b>Entrada do Atalho</b>.</li>
              <li>Adicione <b>Mostrar Notificação</b> com <b>Conteúdo do URL</b>: aparece &quot;Fita guardada: …&quot; (ou o erro).</li>
              <li>Toque em <b>OK</b>. Teste encaminhando um áudio curto para o atalho.</li>
            </ol>
            <p>Limite do atalho: uns <b>4 MB</b> (cerca de 15 minutos de áudio do WhatsApp). Maior que isso: salve o áudio em Arquivos e use <b>Importar</b> em Estúdio › Fitas. O tom e o BPM você pede na própria fita (&quot;Detectar tom e BPM&quot;).</p>
          </details>
          <details className="guia">
            <summary>Atalho &quot;Salvar no mural&quot;: imagem, link ou frase para o Mural</summary>
            <p>Em qualquer app: Compartilhar › <b>Salvar no mural</b>. Cai no Mural, em &quot;Sem parede&quot;. Nada passa pela IA.</p>
            <ol>
              <li>No app <b>Atalhos</b>, toque no <b>+</b> e chame o atalho de <b>Salvar no mural</b>. No <b>ⓘ</b>, ligue <b>Mostrar na Planilha de Compartilhamento</b> (tipos: <b>Imagens</b>, <b>URLs</b>, <b>Texto</b>).</li>
              <li>Adicione <b>Se</b>: Entrada do Atalho <b>tem qualquer valor</b> do tipo Imagem (ou use <b>Obter Imagens da Entrada</b>). Dentro do <b>Se</b>:
                <ul>
                  <li><b>Redimensionar Imagem</b> para largura <code>1600</code> (altura automática);</li>
                  <li><b>Converter Imagem</b> para <b>JPEG</b>;</li>
                  <li><b>Obter Conteúdo de URL</b>: <code>https://nucleus-sv1r.vercel.app/api/atalho/mural</code>, Método <b>POST</b>, cabeçalho <code>Authorization</code> = <code>Bearer </code> + a chave, Corpo <b>Formulário</b> com campo <b>Arquivo</b> chave <code>Arquivo</code> = a imagem convertida.</li>
                </ul></li>
              <li>Em <b>Senão</b>: a mesma <b>Obter Conteúdo de URL</b>, mas no Formulário um campo <b>Texto</b> com chave <code>Texto</code> = <b>Entrada do Atalho</b> (link, frase ou cor como <code>#a1b2c3</code>).</li>
              <li>Depois do <b>Terminar Se</b>, <b>Mostrar Notificação</b> com <b>Conteúdo do URL</b>.</li>
            </ol>
          </details>
          <details className="guia">
            <summary>Atalho &quot;Guardar na Wishlist&quot;: lojas que bloqueiam (Mercado Livre, Shopee)</summary>
            <p>No Safari, na página do produto: Compartilhar › <b>Guardar na Wishlist</b>. O Atalho lê nome, preço e foto da página que você abriu e manda para <code>https://nucleus-sv1r.vercel.app/api/atalho/wishlist</code> com esta chave.</p>
            <p>O passo a passo com o código para colar está na Wishlist, em <b>⋯ › Atalho do iPhone</b>.</p>
          </details>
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
          </details>
        </section>

        <section className="cartao" style={cor('hoje')}>
          <h2 className="titulo"><i aria-hidden="true"><FlaskConical size={18} /></i>Programas e testes</h2>
          <p>Atalhos para Lyra e Trilha de Dados (só no PC) e o roteiro passo a passo dos testes.</p>
          <div className="acoes"><Link className="botao secundario" href="/programas">Programas</Link><Link className="botao secundario" href="/testes">Roteiro de testes</Link></div>
        </section>

        <section className="cartao" style={cor('eu')}>
          <h2 className="titulo"><i aria-hidden="true"><CircleUser size={18} /></i>Conta</h2>
          <p>Só esta conta Google entra no Nucleus.</p>
          <form action={sair} className="acoes"><button className="botao secundario"><LogOut size={18} />Sair</button></form>
        </section>
      </div>
    </main>
  )
}
