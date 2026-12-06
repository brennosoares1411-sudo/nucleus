# Fase 7: Cultura, Treino e Documentos

Vamos construir a fase 7 do Nucleus. Antes de qualquer coisa, leia `PLANO.md`, `ROADMAP.md`, `DESIGN.md`, `TESTES.md`, `modulos/cultura.md`, `modulos/treino.md`, `modulos/documentos.md`, `modulos/pessoas.md`, `modulos/diario-anotacoes.md` e `modulos/inicio.md`. As decisões ali estão fechadas: não refaça o grilling. Pergunte só o que faltar e mudar o que você vai fazer, em perguntas numeradas com recomendação.

## Onde estamos
- Fases 0 a 6 concluídas e publicadas (`brennosoares1411-sudo/nucleus`, `main`). App em `https://nucleus-sv1r.vercel.app`.
- **Testes ficam para o fim.** Não peça para eu testar a cada leva: acrescente ao `TESTES.md` uma seção "Fase 7", numerada, no mesmo formato das outras.
- **Tudo que depende de mim e demora (exportar Letterboxd, conectar o Spotify, chave do Hevy, pasta do Drive) também vai para o `TESTES.md`, em "Antes de testar".** Construa sem esses dados: use dados fictícios e deixe cada integração pronta para ligar quando a chave ou o arquivo chegar. Só me peça algo na hora se for impossível seguir sem isso.
- Rotas e menu em `lib/areas.ts` (marcar `pronto: true`). Filmes e Séries, Música e Livros são três módulos separados na área Mundo (ou onde o `lib/areas.ts` já os colocou); Treino e Documentos, nas áreas que o arquivo indicar.
- Reaproveitar, não refazer:
  - **Casco** (`app/(app)/casco.tsx`), busca Ctrl K (`app/(app)/acoes-busca.ts`) e o "+" (`app/(app)/itens.tsx`, `useItens().abrir`).
  - **Início** (`app/(app)/page.tsx`), **Agenda** (`lib/agenda.ts`) e o **aviso matinal/relógio de 1 minuto** (pg_cron + web-push) para os avisos de vencimento e de episódio.
  - **Pessoas** (fase 6): "quem indicou" e "indicado para" ligam à tabela de pessoas, sem tela própria; a linha do tempo da pessoa já tem espaço para indicação.
  - **Diário:** "O que aconteceu" (`app/(app)/diario/aconteceu.tsx`) e a linha do dia por hora ganham treino, filmes/séries vistos, música e livros; o `@` do editor de notas passa a citar filmes, álbuns e livros.
  - **Fotos:** Supabase Storage em bucket privado, comprimidas no aparelho (citações de livros com foto, capas escolhidas à mão).
  - **Gemini** (chave já existe, usada em Finanças e Receitas) só se ajudar de verdade (ex.: ler o texto de uma foto de citação ou de documento). **Documentos e dados pessoais sensíveis nunca vão ao Gemini nem a outro serviço externo.**
  - **Backup** (`lib/backup.ts`, `lib/drive.ts`): toda tabela nova entra em `TABELAS`.
  - **Banco:** a nova migração é `0010_cultura_treino_docs.sql`, com RLS em toda tabela. O upsert do Supabase não funciona com índice único parcial.
  - **Teste rodável** `node lib/x.check.ts` (sem imports com alias) para a lógica com regra (ex.: avisos 60/30/7, volume por músculo, recordes, parser do Letterboxd).
- Início completo (fase 8) ainda não: cada módulo novo entra no Início só com o cartão mínimo.

## Regras
- **Cultura:** três módulos separados, cada um com grade e busca simples. "Quem indicou" é opcional. Sem podcasts, sem empréstimo de livro, sem meta anual. Nada de "ingressos" ou "lombadas" nem misturar Assistir/Ouvir/Indicações numa tela só: uma coisa por tela, claro e ordenado.
- **Treino:** Hevy **só leitura**. A chave fica só como segredo no servidor (variável de ambiente na Vercel e em `.env.local`), **nunca no chat, no código ou no banco**. O app espelha treino, exercício e série; não escreve no Hevy.
- **Documentos:** sem senhas e sem veículo/IPVA. Arquivos ficam numa pasta do Google Drive; o app guarda só dados e link. Vencimento sem arquivo é permitido. Copiar o número em um toque.
- Nenhum registro duplicado entre módulos. Custo zero.

## Escopo, em levas
- **(a) Filmes e Séries, Música, Livros:**
  - Filmes e Séries: TMDB (busca, pôster, elenco, onde assistir); quero ver / vendo / vi / abandonei; episódios, nota, comentário, streaming; aviso de episódio novo; importar histórico do Letterboxd (CSV). Stremio: verificar se há integração possível (ver abaixo); Prime só como streaming.
  - Música: Spotify Premium como principal, YouTube Music pouco usado; álbuns para ouvir com nota; músicas avulsas; abrir no serviço; sem podcasts.
  - Livros: quero ler / lendo / lido / abandonei; página atual; nota; citações com foto; físico/digital; dados por título/ISBN.
- **(b) Treino:** integração com o Hevy (só leitura), calendário, músculos trabalhados na semana, recordes e evolução de carga, treino no Diário e na Agenda. Telas: Semana (mapa do corpo), histórico, exercício.
- **(c) Documentos e Vencimentos:** categorias livres (iniciais: identidade, moradia, trabalho, estudos, saúde, garantias), Drive, digitalização pelo iPhone, avisos 60/30/7 dias ajustáveis, copiar número, compartilhar arquivo. Telas: Carteira (identidade e cartões), fichário (o resto), documento, vencimentos.

## Confirmar na documentação atual antes de decidir
- **TMDB:** termos do plano grátis (uso pessoal, atribuição obrigatória), limites, endpoint de "onde assistir" (vem do JustWatch, exige crédito) e como saber o próximo episódio.
- **Letterboxd:** formato do arquivo de exportação (zip de CSVs: `watched`, `ratings`, `reviews`, `diary`, `watchlist`) e como casar com o TMDB.
- **Stremio:** existe API ou exportação oficial da biblioteca/histórico? Se não houver forma estável, diga e deixe fora.
- **Spotify:** o plano grátis de desenvolvedor (modo de desenvolvimento, limite de usuários e as mudanças recentes de acesso à API) ainda permite ler biblioteca e álbuns salvos do meu próprio usuário? Escopos necessários, fluxo OAuth sem expirar o acesso. Se a API estiver restrita, proponha o caminho mais simples (por exemplo busca sem login + link para abrir no Spotify).
- **Hevy:** documentação atual da API (endpoints de treinos, exercícios e eventos de mudança, paginação, limites) e se a chave Pro funciona do servidor.
- **Livros:** fonte gratuita por título/ISBN (Open Library, Google Books) e qual traz capa e páginas com mais confiança.
- **Google Drive:** escopo mínimo para criar e ler só a pasta de documentos (a autorização do backup já existe: ver se dá para reaproveitar sem pedir acesso amplo) e como abrir o link no iPhone.
- **Digitalização no iPhone:** o que o Safari/PWA permite (câmera/arquivo; "Digitalizar documentos" do iOS via Atalho) e qual é o caminho mais simples.
- Limites do agendamento grátis (Vercel e pg_cron) para a sincronização do Hevy e os avisos de vencimento e de episódio.

## Ordem de trabalho
**Etapa A: protótipos. Pare aqui e espere minha escolha.**
- HTML estático em `prototipos/fase-7/`, dados fictícios, no padrão do `DESIGN.md`, claro e escuro, com botão de visualização iPhone.
- **Filmes e Séries, 2 direções:** parede de pôsteres de cinema (a do `modulos/cultura.md`) e uma grade comum com abas por estado.
- **Música, 2 direções:** prateleira de capas com toca-discos e uma grade comum de álbuns.
- **Livros, 2 direções:** estante e uma grade comum de capas.
- **Treino, 2 direções:** mapa do corpo que acende com números grandes estilo esportivo, e uma versão só de calendário e gráficos.
- **Documentos, 2 direções:** carteira (identidade e cartões) + fichário, e uma lista única por vencimento.
- Prefiro formatos claros e ordenados; evite composição decorativa que confunda. Cada módulo pode ter sua identidade, mas leitura em primeiro lugar.
- Não abra o Chrome: eu abro os HTML (me dê os caminhos completos).

**Etapa B: implementação**, só depois que eu escolher. Levas (a), (b) e (c) em sequência. Pare só quando precisar de algo que só eu posso fazer.
- Me guie um passo por vez, esperando confirmação, com caminhos exatos, como para um leigo. Segredos nunca no chat nem no código.
- **SQL:** não use o Claude in Chrome. Copie a migração para a área de transferência (`Get-Content -Raw -Encoding UTF8 <arquivo> | Set-Clipboard`) e passe o link `https://supabase.com/dashboard/project/gscmatoxjomczysvizid/sql/new`. A migração roda antes de publicar.
- Peça autorização antes de cada envio ao GitHub.
- Não teste o app pelo Claude in Chrome. Rode typecheck, os testes `*.check.ts` e `npx next build` antes de pedir para publicar.

## Pronto quando
- Busco um filme, série, álbum ou livro, marco o estado, dou nota e vejo na grade; importo o Letterboxd; aviso de episódio novo chega no iPhone.
- O Treino espelha o Hevy (quando a chave estiver no servidor): vejo a semana no mapa do corpo, recordes e evolução de carga; o treino aparece no Diário e na Agenda.
- Cadastro um documento com ou sem arquivo, copio o número em um toque e recebo o aviso 60/30/7 dias antes do vencimento.
- Tabelas e fotos novas entram no backup.

No fim, diga o que você conferiu e o que não, marque as pendências no `ROADMAP.md` (as que dependem de mim vão para "Antes de testar" no `TESTES.md`) e acrescente a seção "Fase 7" ao `TESTES.md`.
