# Fase 2: Finanças

Vamos construir a fase 2 do Nucleus. Antes de qualquer coisa, leia `PLANO.md`, `ROADMAP.md`, `DESIGN.md`, `modulos/financas.md` e `modulos/inicio.md`. As decisões ali estão fechadas: não refaça o grilling. Pergunte só o que faltar e mudar o que você vai fazer, em perguntas numeradas com recomendação.

## Onde estamos (05/12/2026)
- Fases 0 e 1 concluídas. Último commit em `brennosoares1411-sudo/nucleus` (`main`). App em `https://nucleus-sv1r.vercel.app`, com funções na região `gru1` (São Paulo, igual ao Supabase).
- Já existe e deve ser reaproveitado, não refeito:
  - **Casco** (`app/(app)/casco.tsx`): menu do PC, barra do iPhone (Finanças já tem lugar nela), busca Ctrl K e "+". O "+" abre o diálogo único de `app/(app)/itens.tsx` (`useItens().abrir`). Finanças entra nele como mais um tipo.
  - **Início** (`app/(app)/page.tsx` + `linha-do-tempo.tsx`): linha do tempo de hoje e cartão de backup. Nesta fase ganha o resumo de Finanças ("quanto ainda posso gastar").
  - **Agenda e camadas** (`lib/agenda.ts`, `app/(app)/agenda/calendario.tsx`): o mecanismo de camadas está pronto (`preferencias.camadas`). A camada "contas" (vencimentos de fatura e fixas) chega nesta fase.
  - **Notificações**: `lib/avisos.ts` (`enviarAviso`) e a rota `app/api/cron/minuto` (pg_cron chama a cada minuto). Os alertas de Finanças devem passar por aí, com um tipo desligável em `preferencias.avisos`.
  - **Linguagem natural** (`lib/linguagem.ts`, teste `node lib/linguagem.check.ts`): reaproveitar para lançamento rápido ("mercado 87,50 nubank ontem").
  - **Backup** (`lib/backup.ts`): toda tabela nova entra em `TABELAS`.
  - **Banco**: migrações `0001` a `0003`. A nova é `0004_financas.sql`, com RLS em toda tabela (mesmo loop de políticas da `0002`).
- Visual da fase 1 escolhido: A · Grade. Os estilos estão em `app/globals.css`, seção "Fase 1".

## Pendências que dependem de mim (perguntar no começo)
- Arquivos de exemplo de Nubank, Bradesco e Santander (extrato e fatura, em OFX, CSV ou PDF) para ver o que cada banco entrega. Sem eles, prototipe com dados fictícios e deixe o importador para quando eu mandar.
- Meu Pluggy: padrão é não usar.
- Datas e limite dos cartões. O Nubank fecha dia 7 e vence dia 14.
- Chave grátis do Gemini, só se a sugestão de categoria entrar nesta leva.

## Escopo, em levas
- **(a)** Contas, importação OFX/CSV, lançamento manual, transações, categorias e regras, revisão rápida, cartões com fatura e parcelas, mês que começa no salário.
- **(b)** Orçamento com "quanto ainda posso gastar", fixas e assinaturas, fluxo previsto, metas ligadas à caixinha, VR, dívidas, pessoas (a receber, a pagar, dividir).
- **(c)** Relatórios (Sankey "rio do dinheiro", gráficos clicáveis, CSV), alertas e simulador.

Fora: tudo o que `modulos/financas.md` lista como fora.

## Confirmar na documentação atual antes de decidir
- Formato OFX dos 3 bancos (encoding, SGML ou XML, FITID para não duplicar) e o CSV de fatura do Nubank.
- Gemini: modelo gratuito atual, limites e se a chave pode ficar só no servidor.
- Sankey sem dependência nova (SVG próprio) versus uma lib pequena; traga a recomendação.

## Ordem de trabalho
**Etapa A: protótipos. Pare aqui e espere minha escolha.**
- Painel limpo e profissional, dentro do padrão do Nucleus (`DESIGN.md`, cor da área Dinheiro). Metáfora própria do módulo.
- 2 ou 3 direções realmente diferentes, cada uma com:
  - painel;
  - transações com revisão;
  - fatura do cartão;
  - orçamento;
  - um relance do simulador;
  - lançamento rápido no "+".

  Claro e escuro, com proposta de categorias iniciais.
- HTML estático em `prototipos/fase-2/`, com dados fictícios e botão que alterna para a visualização iPhone. Confira cada um no Chrome com captura de tela antes de me mostrar (protótipo pode; o app real não).

**Etapa B: implementação**, só depois que eu escolher. Leva (a) primeiro. Ao terminar cada leva, pare, diga o que testar e espere meu ok para a próxima.
- Sem dependência nova se o que já existe resolver.
- Me guie passo a passo no que só eu posso fazer, um passo por vez, esperando minha confirmação, com caminhos exatos de cada tela. Segredos nunca no chat nem no código; gere-os direto para a área de transferência ou para `.env.local`.
- **SQL:** não use o Claude in Chrome. Copie a migração para a minha área de transferência (`Get-Content -Raw <arquivo> | Set-Clipboard`) e me passe o link do SQL Editor (`https://supabase.com/dashboard/project/gscmatoxjomczysvizid/sql/new`). Eu rodo e conto o resultado.
- Peça autorização antes de cada envio ao GitHub (publicar).
- Não teste o app pelo Claude in Chrome; eu testo e relato.
- Lógica de dinheiro (parcelas, mês da fatura, início do mês pelo salário, "posso gastar") com teste rodável no estilo de `lib/linguagem.check.ts`.

## Pronto quando (leva a)
- Importo um OFX ou CSV de verdade sem duplicar transações; lanço à mão pelo "+".
- Uma compra parcelada aparece parcela a parcela nas faturas certas.
- O que não tem categoria cai na revisão; uma correção vira regra.
- O mês começa no dia do salário, com confirmação.
- As tabelas novas entram no backup.

No fim de cada leva, diga o que foi testado e o que não foi, e marque as pendências no `ROADMAP.md`.

Pendências antigas para resolver de passagem:
- busca apertada no menu recolhido (fase 0);
- busca Ctrl K procurar tarefas e eventos (fase 1).
