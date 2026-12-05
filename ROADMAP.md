# Roadmap

Cada fase: protótipos > escolha > implementação > teste > algo usável.

## Fase 0: Base e design
Identidade, sidebar, barra do iPhone, login, banco, PWA, Início simples, backup.

Pendências do usuário:
- [x] Contas Supabase, Vercel e GitHub criadas; projeto Supabase com o banco rodado; app em nucleus-sv1r.vercel.app.
- [x] Google Cloud: cliente OAuth publicado "Em produção" + Google ligado no Supabase (04/12).
- [x] 2 variáveis do Google na Vercel + Redeploy (04/12).
- [x] Testar login no PC e no iPhone (app instalado), tema, backup manual, isolamento, cron (04/12, relatado pelo usuário).
- [x] Autorizar o Google Drive (backup semanal) (04/12).
- [x] Barra inferior encostada embaixo no iPhone (corrigida e conferida em 04/12).

Pendências técnicas (deixadas para depois):
- [x] Busca no menu recolhido fica apertada sob o botão de recolher (corrigida na fase 2, 05/12).
- Service worker criado na fase 1 (só notificações); offline chega nas fases que precisarem.
- Backups antigos no Drive não são apagados; decidir retenção.

## Fase 1: Agenda e Tarefas
Google Agenda em dois sentidos, notificações, Atalho do iOS. Visual escolhido: protótipo A · Grade (`prototipos/fase-1/a-grade.html`).

Pendências do usuário (passo a passo na sessão):
- [x] Rodar `supabase/migrations/0002_agenda.sql` no Supabase.
- [x] Google Cloud: ativar a Google Calendar API e adicionar os escopos `calendar.events` e `calendar.calendarlist.readonly`.
- [x] Vercel: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` (gerar com `node scripts/vapid.mjs`).
- [x] Publicar (push no GitHub).
- [x] Guardar o `CRON_SECRET` no Vault do Supabase e rodar `supabase/migrations/0003_relogio.sql` (relógio de 1 minuto).
- [x] Autorizar o Google Agenda (Ajustes ou Agenda) e escolher as agendas.
- [x] Ligar as notificações no iPhone (app instalado) e testar.
- [x] Gerar a chave do Atalho em Ajustes e criar o Atalho de compartilhar.
- [x] Técnica: app OAuth publicado "Em produção", sem expiração de 7 dias.

Pendências técnicas:
- Conferir no uso: lembrete de evento/tarefa chegando na hora, edição de evento recorrente (este/todos), convites, arrastar tarefa na grade, NL em casos reais.
- Conferir se a troca de página no iPhone ficou rápida (funções movidas para São Paulo).
- Evento com hora que atravessa a meia-noite aparece só no dia em que começa.
- No iPhone não dá para arrastar (sem data → abra a tarefa e escolha o dia).
- Pessoa/lugar da tarefa é texto até Pessoas e Lugares chegarem; anexo é um link.
- [x] Busca (Ctrl K) procura tarefas, eventos e transações (fase 2, 05/12).

## Fase 2: Finanças
Levas: (a) contas, importação, transações, categorias, cartão; (b) orçamento, fixas, fluxo, metas, pessoas; (c) relatórios, alertas, simulador.

Pendências:
- [ ] Exportar de Nubank, Bradesco e Santander um extrato e uma fatura de exemplo (OFX/CSV/PDF), para ver o que cada um entrega.
- [x] Meu Pluggy: não usar (05/12). Em troca, captura fácil: Atalho "Gasto", automação da Carteira e lembrete às 21h.
- [ ] Informar datas e limite dos cartões (Santander só se voltar a usar).
- [x] Categorias iniciais aprovadas (05/12).
- [x] Direção escolhida: D · Pista + Recibo (`prototipos/fase-2/d-mistura.html`), sem o "rio" (05/12).
- [ ] Rodar `supabase/migrations/0004_financas.sql` no Supabase.
- [ ] Criar a chave grátis do Gemini e pôr em `.env.local` e na Vercel (`GEMINI_API_KEY`).
- [ ] Publicar (push no GitHub) e testar a leva (a).
- [ ] Criar o Atalho "Gasto" e a automação da Carteira (passo a passo na sessão).

Pendências técnicas (leva a):
- Formato dos arquivos: OFX (SGML ou XML, Windows-1252 ou UTF-8) e CSV do Nubank (`date,title,amount` no cartão; `Data,Valor,Identificador,Descrição` na conta) seguem o que se conhece; conferir com os arquivos reais.
- Parcela na fatura do Nubank: a data da linha é tomada como a data da compra; o vencimento vem do nome do arquivo (`Nubank_AAAA-MM-DD.csv`). Conferir com um arquivo real.
- Feriados: só os nacionais no cálculo do 5º dia útil; a confirmação do salário corrige.
- Gemini: limites da camada grátis não são publicados por modelo; usa o alias `gemini-flash-lite-latest` (trocável em `GEMINI_MODELO`).
- A camada "Contas" da Agenda e o "quanto posso gastar" no Início ficam para a leva (b), junto das fixas.

## Fase 3: Casa, Receitas e estoque
Planta, rotinas, mercado, receitas, cardápio.

Pendências:
- [ ] Desenhar a planta da casa no editor.
- [ ] Cadastrar as rotinas (inclusive lavar roupa).
- [ ] Criar chave gratuita do Gemini.
- [ ] Separar 2 ou 3 links de Instagram, YouTube e site para testar a importação.

## Fase 4: Guarda-roupa
Pendências:
- [ ] Escolher entre os protótipos A (2D) e B (3D).
- [ ] Descrever ou fotografar o armário real.
- [ ] Fotografar algumas peças para teste.

## Fase 5: Diário e Anotações
Pendências:
- [ ] Escolher entre caderno e polaroids.

## Fase 6: Pessoas, Lugares e Wishlist
Wishlist liga ao simulador da fase 2.

Pendências:
- [ ] Pedir os arquivos de dados do Instagram e do Facebook (demoram a chegar) e exportar contatos do iPhone/Google.
- [ ] Exportar lugares salvos do Google Maps.
- [ ] Escolher visual de Pessoas (3 protótipos) e de Wishlist (3 protótipos).

## Fase 7: Cultura, Treino e Documentos
Pendências:
- [ ] Exportar o histórico do Letterboxd.
- [ ] Conectar o Spotify.
- [ ] Colocar a chave do Hevy na configuração secreta do servidor (não colar em chat).
- [ ] Escolher a pasta do Drive para os documentos.
- [ ] Técnica: verificar se há integração possível com o Stremio.

## Fase 8: Início completo e acabamento
Sem pendências.

O Início ganha cartões a cada fase. Ligações com módulos ainda não construídos entram quando o segundo módulo chegar.
