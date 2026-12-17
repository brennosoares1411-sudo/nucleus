# Estudos (M1): plano em fases
Visual escolhido em 17/12/2026: **D · Como hoje** (`prototipos/m1-estudos/d-como-hoje.html`), a interface do app Trilhas (claro, faixa grafite, azul-petróleo), sem 3D. Decisões em [estudos.md](estudos.md).

Cada fase é publicada no `main` e fica usável sozinha. Ao fim de cada uma: `npx tsc --noEmit`, `npx next build`, `node lib/*.check.ts` (o `testes.check.ts` já falhava), item marcado no `ROADMAP.md` e espera do "segue".
As migrações usam o próximo número livre na hora (conferido depois de `git fetch`); os números abaixo são a previsão de hoje. Cada fase põe as tabelas novas no backup (`lib/backup.ts`).

## E1. Base: cursos, aulas do YouTube e progresso
O que dá para fazer: criar um curso colando uma playlist do YouTube (ou à mão), ver "Meu aprendizado" e a página do curso ("O caminho" e "Conteúdo do curso"), assistir à aula e concluir (botão ou 90% do vídeo). Horas e sequência já contam.
- Migração `0031_estudos.sql`: `estudos_trilhas`, `estudos_fases`, `estudos_cursos`, `estudos_modulos`, `estudos_aulas` (pré-requisitos, `concluida_em`), `estudos_fontes` (tipo, professor, duração, endereço), com RLS por usuário.
- Arquivos:
  - `lib/estudos.ts`: progresso por curso, fase e módulo; horas (soma da fonte mais longa); sequência; próxima aula; aviso de pré-requisito.
  - `lib/youtube.ts`: ler playlist pela YouTube Data API (título e duração).
  - `app/(app)/estudos/`: `page.tsx` (Meu aprendizado), `curso/[id]/`, `aula/[id]/`, `acoes.ts`, `estudos.css`.
  - Player do YouTube (IFrame API) com as teclas J/L e `,` `.`; vídeo que não deixa incorporar abre no YouTube.
  - Área Estudos no menu (`lib/areas.ts`) e atalho `g u` (o `g s` já é Ajustes).
- Testes: `lib/estudos.check.ts` (horas, sequência, progresso, próxima aula, 90%).
- Você: criar a chave grátis da YouTube Data API no Google Cloud e pôr `YOUTUBE_API_KEY` na Vercel (eu guio). Rodar a migração.

## E2. Notas no tempo, palavras e IA na aula
O que dá para fazer: anotar no minuto do vídeo (tecla N, que pausa; botão grande no iPhone), voltar ao minuto pela nota, guardar palavras, "o que é isso?" da Wikipedia e, a pedido, o Gemini resume as notas, explica uma nota ou resume a aula do YouTube pelo link (sempre rascunho).
- Migração `0032_estudos_notas.sql`: `estudos_notas` (aula, segundo, texto), `estudos_palavras` (idioma, tradução, frase, trecho do vídeo).
- Arquivos: abas Visão geral / Palavras / Notas da aula; `lib/estudos-ia.ts` (`geminiJSON`, só anotações de estudo); `lib/wikipedia.ts`; página "Anotações" de todos os cursos.
- Testes: `lib/estudos-ia.check.ts` (o que pode ir ao Gemini e o que nunca vai), formatação de tempo.
- Você: nada novo (o Gemini já está configurado).

## E3. Importar do app Trilhas
O que dá para fazer: seus cursos do app antigo aparecem no Nucleus. Saúde Completa com as 9 fases, 47 seções e 1.576 aulas (Medcel e Estratégia MED como professores) e Ciência de Dados com textos, slides e créditos da fonte. Vídeos do Telegram ainda abrem no app do Telegram (a ponte vem na E5).
- Sem migração nova (usa as tabelas da E1).
- Arquivos: `scripts/estudos-exportar.mjs` (roda no seu PC, dentro da pasta do Trilhas, e gera um arquivo para importar); tela "Importar" no Estudos; `lib/estudos-importar.ts`.
- Testes: `lib/estudos-importar.check.ts` (conversão de cursos, fases, aulas e fontes; não duplica ao importar de novo).
- Você: rodar o script no PC (um comando) e subir o arquivo na tela Importar.

## E4. PDF com grifos
O que dá para fazer: abrir a apostila na aula, grifar texto ou área em 4 cores com comentário, voltar à última página, ver os grifos em "Anotações". O Gemini explica um grifo ou gera questões (rascunho).
- Migração `0033_estudos_pdf.sql`: `estudos_grifos`, última página por PDF.
- Dependência nova: `pdfjs-dist` (Apache-2.0); a conferir o worker no Next 16 antes.
- Arquivos: leitor `app/(app)/estudos/pdf/`; PDF pequeno (até 5 MB) no bucket `mundo`; PDF do Telegram pela ponte (E5).
- Testes: `lib/estudos-grifos.check.ts` (posição do grifo como fração da página, cores).
- Você: nada novo.

## E5. Ponte do PC para o Telegram
O que dá para fazer: tocar os vídeos dos canais do Telegram dentro da aula (PC e iPhone pelo Tailscale), ver "ponte ligada/desligada", indexar canal novo com prévia e subir pastas de PDFs e podcasts para um canal privado seu. Página "Como funciona" com o passo a passo.
- Migração `0034_estudos_canais.sql`: `estudos_canais` (padrão de leitura das legendas), endereço da ponte nas preferências.
- Arquivos: pasta `ponte/` (programa Node para o Windows, a partir do servidor do app antigo; sessão do Telegram só no PC); `app/(app)/estudos/como-funciona/`.
- Testes: `lib/estudos-ponte.check.ts` (leitura das legendas por padrão, endereço da ponte).
- Você: instalar o Tailscale no PC e no iPhone; rodar a ponte e entrar na conta do Telegram no PC; criar o canal privado. Eu guio cada passo.
- Risco: o Telegram pode limitar contas automatizadas; a subida de pastas vai devagar.

## E6. Hoje, Para estudar, Agenda, Diário e Tarefas
O que dá para fazer: o bloco Hoje (continuar, planejado, para estudar); guardar link pelo Atalho do iOS ou pelo "+" e depois encaixar num curso; planejar um bloco de estudo (vira aviso pelo push que já existe); a camada Estudos na Agenda com o que você concluiu; o fato do dia no Diário ("concluiu 3 aulas de Cardiologia"); "virar tarefa" numa aula, que fecha ao concluir.
- Migração `0035_estudos_hoje.sql`: `estudos_para_estudar`, `estudos_blocos`, ligação aula ↔ tarefa.
- Arquivos: `lib/agenda.ts` (camada), `lib/diario.ts` (fato), `app/api/atalho` (tipo "estudar"), busca Ctrl K com aulas, notas, grifos e palavras.
- Testes: `lib/estudos-hoje.check.ts` (próxima aula, fato do Diário só com números).
- Você: criar o Atalho "Guardar para estudar" (eu passo o modelo).

## E7. Simulados
O que dá para fazer: simulado dentro do curso com cronômetro, mapa de erros por tema e "refazer só as que errei". Questões importadas (quizzes do Ciência de Dados), escritas por você ou geradas pelo Gemini a partir de notas e PDF (rascunho até aprovar). Tipos: múltipla escolha, V ou F, numérica, aberta (autoavaliação) e ensaio.
- Migração `0036_estudos_simulados.sql`: `estudos_questoes`, `estudos_simulados`, `estudos_respostas`.
- Testes: `lib/estudos-simulado.check.ts` (correção por tipo, mapa de erros, refazer).
- Você: nada novo.

## E8. Idiomas, Linha do tempo e acabamento
O que dá para fazer: vocabulário por idioma com áudio pela voz do aparelho (Libras com o trecho de ±4 s do vídeo) e "Treinar" em rodada aleatória; Linha do tempo com horas por semana, marcos, cursos concluídos e lugar para os certificados; conquistas simples.
- Sem migração prevista (usa `estudos_palavras` e as conclusões).
- Testes: `lib/estudos-tempo.check.ts` (horas por semana, marcos, conquistas).
- Você: nada novo.

## Depois (só quando você pedir)
Certificados lidos pela IA e guardados no Drive; exercícios de código Python e R; importar do Anki; cartão de imagem com áreas tapadas.
