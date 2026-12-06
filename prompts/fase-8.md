# Fase 8: Início completo e acabamento

Vamos construir a fase 8 do Nucleus, a última do plano. Antes de qualquer coisa, leia `PLANO.md`, `ROADMAP.md`, `DESIGN.md`, `TESTES.md`, `modulos/inicio.md` e os `modulos/*.md` dos módulos que alimentam o Início. As decisões ali estão fechadas: não refaça o grilling. Pergunte só o que faltar e mudar o que você vai fazer, em perguntas numeradas com recomendação.

## Onde estamos
- Fases 0 a 7 concluídas e publicadas (`brennosoares1411-sudo/nucleus`, `main`). App em `https://nucleus-sv1r.vercel.app`.
- **Testes ficam para o fim.** Não peça para eu testar a cada leva: acrescente ao `TESTES.md` uma seção "Fase 8", numerada, no mesmo formato das outras.
- **Tudo que depende de mim vai para "Antes de testar" no `TESTES.md`.** Só me peça algo na hora se for impossível seguir sem isso.
- **Permissão de envio:** pode dar commit e push na `main` sem perguntar, depois de typecheck, `node lib/*.check.ts` e `npx next build` passarem.
- **SQL:** se houver migração (`0011_...`), copie para a área de transferência (`Get-Content -Raw -Encoding UTF8 <arquivo> | Set-Clipboard`) e passe o link `https://supabase.com/dashboard/project/gscmatoxjomczysvizid/sql/new`. Ela roda antes de publicar. Toda tabela nova entra em `TABELAS` de `lib/backup.ts`, com RLS.
- Não use o Claude in Chrome para testar o app nem para SQL. Protótipos: abra o `index.html` no meu navegador com `Start-Process` e dê os caminhos completos.
- Me guie um passo por vez, com caminhos exatos, como para um leigo. Segredos nunca no chat nem no código.

## Estado atual do Início (`app/(app)/page.tsx`)
Hoje ele é uma colagem de cartões mínimos que cada fase acrescentou (finanças, casa, look, diário, pessoas e, da fase 7, documento a vencer, último treino, episódio novo, lendo, ouvindo). Falta o destaque do dia e a hierarquia.

## Escopo
1. **Destaque: o dia.** Saudação e linha do tempo de hoje: eventos, tarefas, casa (rotinas), refeições, treino do dia, vencimentos. Em ordem de hora, com o que já passou apagado.
2. **Cartões menores, por área e com cor própria:**
   - Dinheiro: posso gastar, fatura, contas, VR.
   - Casa e comida: pendências, cardápio do dia, o que vence no estoque.
   - Look e clima.
   - Pessoas e cultura: aniversários, episódio novo, lendo/ouvindo, último treino, documento a vencer.
3. **Hierarquia visual:** um destaque claro, cartões de tamanhos diferentes, cor da área forte (pedido meu na fase 7: "falta cor, hierarquia visual, tudo aparece a mesma coisa"). Uma tela só, PC e iPhone, sem rolagem infinita.
4. **Acabamento do sistema inteiro:**
   - Aplicar a faixa de cor e a hierarquia da fase 7 (`DESIGN.md`) às telas antigas que ficaram no estilo anterior (Finanças, Casa, Receitas, Guarda-roupa, Diário, Anotações, Pessoas, Lugares, Wishlist, Agenda, Tarefas). Uma tela por vez, sem mudar o comportamento.
   - Estados vazios, carregamento e erros claros em todo módulo.
   - Acessibilidade básica (foco visível, contraste, alvos de toque), claro e escuro.
   - Desempenho: o Início carrega os dados em paralelo, sem tela quebrada se uma tabela falhar.
   - Pendências técnicas listadas no `ROADMAP.md` (por exemplo logotipo do TMDB, Treino offline) que couberem sem refazer nada.
5. **Nada de módulo novo.** Se a lista do `ROADMAP.md` tiver algo que dependa de uma chave minha, vai para o `TESTES.md`.

## Etapa A: protótipos. Pare aqui e espere minha escolha.
- HTML estático em `prototipos/fase-8/`, dados fictícios, no padrão do `DESIGN.md`, claro e escuro, com botão de visualização iPhone.
- **Início, 2 ou 3 direções** (o dia em destaque com cartões em volta; uma linha do tempo vertical com cartões laterais; e uma terceira à sua escolha). Leitura em primeiro lugar, sem decoração que confunda.
- **Uma tela antiga redesenhada** (por exemplo Finanças) mostrando como a faixa de cor e a hierarquia entram nas telas existentes.

## Etapa B: implementação
Só depois que eu escolher. Pare só quando precisar de algo que só eu posso fazer.

## Pronto quando
- O Início mostra o dia em destaque e os cartões por área, com cor e hierarquia, no PC e no iPhone, sem erro se faltar dado.
- As telas antigas seguem o mesmo padrão visual das novas.
- Typecheck, checks e build passam; `ROADMAP.md` e `TESTES.md` ("Fase 8") atualizados.

No fim, diga o que você conferiu e o que não.
