# Fase 1: Agenda e Tarefas

Vamos construir a fase 1 do Nucleus. Antes de qualquer coisa, leia `PLANO.md`, `ROADMAP.md`, `DESIGN.md`, `modulos/agenda-tarefas.md` e `modulos/inicio.md`. As decisões ali estão fechadas: não refaça o grilling. Pergunte só o que faltar e mudar o que você vai fazer, em perguntas numeradas com recomendação.

## Onde estamos (04/12/2026)
- Fase 0 concluída e testada (PC e iPhone instalado). Último commit `3b512b1` em `brennosoares1411-sudo/nucleus` (`main`); app em `https://nucleus-sv1r.vercel.app`.
- Já existe e deve ser reaproveitado, não refeito:
  - Casco (`app/(app)/casco.tsx`): menu do PC, barra do iPhone, busca Ctrl K, "+". Agenda e Tarefas hoje aparecem como "em breve".
  - Início (`app/(app)/page.tsx`): saudação, data, "Agora". Nesta fase ganha a linha do tempo de hoje (eventos e tarefas).
  - Google: login pelo Supabase; OAuth próprio para o Drive em `lib/drive.ts` (fetch, sem SDK), refresh token em `integracoes.google_refresh_token`. Variáveis `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` já na Vercel.
  - Fuso: `lib/tempo.ts` com teste `node lib/tempo.check.ts`.
  - Backup: `lib/backup.ts`. Tabelas novas entram no "Baixar tudo" e no backup do Drive.
  - Tarefa diária: `app/api/cron/diario` (Vercel Hobby, 1x/dia).
  - Banco: `supabase/migrations/0001_base.sql` (RLS por usuário, trava `barrar_desconhecidos`). A nova migração é `0002_...sql`, com RLS em toda tabela.
- App OAuth do Google publicado "Em produção", público Externo, só com escopos não sensíveis até agora.

## Escopo
1. Tarefas no Nucleus: campos, listas com cor, visões (Hoje, 7 dias, Sem data, Concluídas), atrasadas no topo de Hoje, repetição.
2. Calendário: dia, semana, mês e lista (padrão: semana no PC, dia no iPhone), com tarefas no lugar certo (com hora = bloco de 30 min; só data = faixa no topo; sem data = lista lateral arrastável).
3. Google Agenda em dois sentidos, só a conta pessoal: escolher quais agendas ligar, cores do Google, convites, recorrência, Meet. Tarefas só vão ao Google se marcadas.
4. Criação em linguagem natural sem IA ("dentista sexta 15h"), no "+" e na Agenda. Deixe um teste rodável no estilo de `lib/tempo.check.ts`.
5. Camadas: deixe o mecanismo e os aniversários prontos; as outras (contas, documentos, treinos, casa, refeições) chegam com seus módulos.
6. Notificações de compromissos e tarefas com hora, cada tipo desligável.
7. Atalho do iOS no menu Compartilhar: manda o link ao Nucleus, que pergunta o destino (nesta fase: tarefa ou evento).
8. Início: linha do tempo de hoje.

Fora: tudo o que `modulos/agenda-tarefas.md` lista como fora.

## Confirmar na documentação atual antes de decidir
- Escopo do Google Agenda: `calendar` / `calendar.events` são **sensíveis**. Num app "Em produção" sem verificação, o que acontece (tela de app não verificado, limite de usuários, validade do refresh token)? Dá para uso pessoal sem pedir verificação? Pedir o escopo depois, de forma incremental, sem quebrar o Drive (um refresh token só em `integracoes`?).
- Sincronização: sync incremental (`syncToken`) ao abrir o app e/ou push (`events.watch`, exige URL HTTPS e renovação do canal). O cron da Vercel Hobby roda só 1x/dia.
- Notificações no iPhone: Web Push só com o app instalado, precisa de service worker (ainda não existe) e de chaves VAPID. **Risco principal:** lembretes na hora certa precisam de algo que rode a cada minuto ou poucos minutos; o cron da Vercel Hobby não serve. Ver alternativas grátis (ex.: `pg_cron` + `pg_net` no Supabase chamando uma rota) e trazer a recomendação.
- Atalho do iOS: como o Atalho abre o PWA instalado com o link (URL com parâmetro? `share_target` do manifest não funciona no iOS).

## Ordem de trabalho
**Etapa A: protótipos. Pare aqui e espere minha escolha.**
- Visual semelhante ao Google Agenda, dentro do padrão do Nucleus (`DESIGN.md`, cor da área Hoje). Metáfora própria do módulo.
- 2 ou 3 direções realmente diferentes, cada uma com: semana no PC, dia no iPhone, mês, lista de Tarefas (Hoje com atrasadas), detalhe/criação com linguagem natural e o Início com a linha do tempo. Claro e escuro.
- HTML estático em `prototipos/`, aberto no PC, com botão que alterna para a visualização iPhone. Dados fictícios.
- Confira cada protótipo no Chrome com captura de tela antes de me mostrar.

**Etapa B: implementação**, só depois que eu escolher.
- Sem dependência nova se o que já existe resolver (fetch para a API do Google, como no Drive).
- Me guie passo a passo no que só eu posso fazer (escopo novo no Google Cloud, autorizar o Google Agenda, chaves de push na Vercel, criar o Atalho no iPhone), um passo por vez, esperando minha confirmação. Segredos nunca no chat nem no código.
- Peça autorização antes de rodar SQL no Supabase, publicar ou enviar para o GitHub (cada envio).
- Não teste o app pelo Claude in Chrome; eu testo e relato. O Chrome serve só para o SQL no Supabase, com autorização.

## Pronto quando
- Crio, edito, concluo e repito tarefas no PC e no iPhone; atrasadas aparecem no topo de Hoje e não mudam de data sozinhas.
- Eventos do Google aparecem no Nucleus e o que crio ou edito no Nucleus aparece no Google (e vice-versa), nas agendas que liguei.
- "dentista sexta 15h" vira o item certo, no fuso certo.
- Recebo uma notificação no iPhone (app instalado) na hora de um compromisso.
- Compartilho um link pelo Atalho e ele vira tarefa ou evento.
- O Início mostra a linha do tempo de hoje; o backup inclui as tabelas novas.

No fim, diga o que foi testado e o que não foi, e marque as pendências no `ROADMAP.md`. Pendências da fase 0 que podem ser resolvidas de passagem: busca apertada no menu recolhido; service worker (agora necessário para o push).
