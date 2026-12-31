# Estudos (M1)
Decisões fechadas no grilling de 17/12/2026 (6 rodadas). Reconstrói dentro do Nucleus o app local "Trilhas" (repo `trilhas`), sem ainda nenhum progresso para migrar.
Área nova **Estudos** (camada própria na Agenda). Atalho `g u` (`g s` já é Ajustes).

**Visual atual (31/12): Sala escura.** Protótipo em `prototipos/estudos-portal`. Abertura grafite com a capa grande, resto claro ou escuro conforme o tema, aula sempre escura, petróleo como única cor de destaque, letra Hanken Grotesk, cantos de 8 a 12 px. A cor por curso saiu: quem diferencia é a capa (imagem de um vídeo do curso, ilustração do assunto em `public/estudos/capas` ou imagem enviada, em `lib/estudos-capa.ts`). Substitui o "Nucleus" de 30/12, rejeitado. As classes usam o prefixo `es-` (e `dt-` na prova), porque o CSS global tem nomes curtos como `.tx` e `.lado`. Áreas sempre escuras precisam redeclarar os tokens (está no topo de `estudos.css`), porque o compilador resolve `light-dark()` onde o token é declarado. Plano antigo em [estudos-plano.md](estudos-plano.md).

**Saíram da tela em 30/12 (os dados ficam no banco):** sequência de dias, conquistas, marcos, virar tarefa e Para estudar. A rota do Atalho "Guardar para estudar" continua, mas o que ele guarda não aparece mais.

## Escopo
- **Cursos e trilhas, hierarquia flexível:** trilha (opcional, com fases e o "porquê" de cada uma) → curso → módulo (opcional) → aula. Tipos de curso: videoaulas, livro, idioma. Cada curso tem um matiz próprio (linha do metrô, lombada do fichário).
- **Aula com várias fontes:** vídeo do YouTube, vídeo do Telegram (via ponte), PDF, áudio, link de curso pago, capítulo de livro (título e páginas). Várias fontes do mesmo tipo = professores diferentes; a duração da aula é a da fonte mais longa.
- **Pré-requisitos só avisam** ("falta X antes"); nada é trancado.
- **Concluir aula:** botão ou sozinho quando o vídeo chega a 90%. Concluir move o mapa, enche os fichários, registra na Agenda e no Diário e fecha a tarefa ligada.
- **Horas:** soma da duração das aulas concluídas. Nada é cronometrado nem lançado à mão.
- **Sequência:** dias seguidos com ao menos uma aula concluída. Conquistas simples. Sem XP nem nível.
- **Vídeo:** nota presa ao minuto (botão do polegar no iPhone; tecla N no PC, que pausa); J/L ±10 s; `,` `.` velocidade. Vídeo do YouTube que proíbe incorporar abre no YouTube, com tempo digitado.
- **PDF:** leitor do app antigo (PDF.js): grifo de texto ou área em 4 cores com comentário, última página lembrada, grifos aparecem onde o mesmo PDF abrir. No iPhone, segurar e arrastar. O PDF aberto fica guardado no aparelho.
- **Simulados dentro dos cursos:** cronômetro, mapa de erros por tema, "refazer só as que errei". Tipos: múltipla escolha, V ou F, numérica, aberta (autoavaliação), ensaio. Questões importadas, escritas por mim ou geradas pelo Gemini (rascunho).
- **Idiomas** (inglês, espanhol, francês, Libras): vocabulário por aula (palavra, tradução, frase, áudio pela voz do aparelho; na Libras, o trecho do vídeo ±4 s) e um "Treinar" de rodada aleatória, sem agenda.
- **Hoje (3 blocos):** Continuar (próxima aula do último curso aberto), Para estudar (caixa do Atalho), Planejado (bloco de hoje na Agenda).
- **Para estudar:** Atalho do iOS "Guardar para estudar" (qualquer link) e "+" do casco; depois encaixa num curso.
- **Wikipedia:** termo selecionado em nota ou PDF → "o que é isso?" com o resumo em português (sem IA).
- ~~Sala 3D como tela inicial~~ (saiu com a escolha da D; a tela inicial é "Meu aprendizado", com o bloco Hoje e os cursos). Texto original:
- **Sala 3D = tela inicial do Estudos** (cada objeto navega):
  - lousa: a trilha como mapa de metrô (linha = fase ou curso, estação = módulo, enche com o progresso; tocar mostra as aulas; "você está aqui");
  - fichários: um por curso, lombada enchendo com o progresso;
  - caixa de entrada na mesa: itens de "Para estudar";
  - relógio de parede: horas da semana;
  - quadros: certificados (vazios até a pendência);
  - estante de idiomas: um dicionário por idioma.
  Leve no iPhone; com "reduzir movimento" ou aparelho fraco vira ilustração 2D com os mesmos toques.
- **Telegram pela ponte no PC** (substitui o servidor local do app antigo): programa que liga com o Windows, fica perto do relógio e guarda a sessão da conta do Telegram só no PC. Funções: tocar vídeo dos canais (Range), indexar canal novo com prévia (o Gemini sugere como ler as legendas), subir pasta de PDFs e podcasts para um canal privado meu e registrar cada arquivo na aula. O iPhone fala com ela pelo Tailscale. O Estudos mostra "ponte ligada/desligada"; desligada, o vídeo abre no app do Telegram.
- **Página "Como funciona"** dentro do Estudos: ponte, Tailscale e canal privado, passo a passo, com o estado atual.
- **Importação inicial:** todos os cursos do app antigo. Saúde Completa montado uma vez (Medcel como espinha + Estratégia por semelhança + PDFs) e importado, ajustável à mão; remonta só se os canais mudarem. Ciência de Dados: texto, slides e quizzes do repositório público da Profa. Cibele, com a fonte creditada em cada aula.
- **Curso novo do YouTube:** colar o link da playlist (YouTube Data API, chave grátis) monta as aulas com título e duração.
- **Busca Ctrl K:** aulas, notas, grifos e palavras. "+": nova nota de estudo, guardar para estudar.

## Decisões
- Arquivos grandes (vídeos, PDFs, podcasts) **nunca** ficam no Supabase nem passam pela Vercel. Vídeos nos canais; PDFs e podcasts num canal privado meu no Telegram. PDF pequeno (até 5 MB) criado à mão pode ir para o bucket `mundo`.
- A sessão da conta do Telegram nunca sai do PC. Não há bot.
- PDF do canal: o Nucleus busca pela ponte; ponte desligada → abre no Telegram. (A busca direta dos arquivos até 20 MB pelo Bot API saiu junto com o bot.)
- **Regra da IA para Estudos:** as anotações de estudo (notas, grifos, marcas no vídeo, palavras, texto de PDF, transcrições) sempre podem ir ao Gemini, a pedido. Certificados também podem (para a pendência). Diário, outros documentos e Pessoas continuam proibidos. Tudo o que a IA cria entra como rascunho.
- Gemini, a pedido: resumir aula do YouTube pelo link; explicar grifo ou nota; gerar questões de simulado de PDF ou notas; sugerir como ler as legendas de um canal novo; sugerir a ordem dos módulos de um curso novo.
- **Agenda:** camada "Estudos" com o que concluí no dia e os blocos que eu planejar. Só o bloco planejado gera aviso, pelo push que já existe.
- **Diário:** fato do dia "concluiu 3 aulas de Cardiologia" (só o número; nada do Diário vem para o Estudos).
- **Tarefas:** "virar tarefa" numa aula ou curso; concluir a aula fecha a tarefa.
- Visual: ver "Visual atual" no começo. Fases são títulos dentro da lista de módulos.
- Backup: todas as tabelas do Estudos. Os arquivos do Telegram não entram (já estão guardados lá).

## Telas
- **No alto:** Início, Cursos, Treinar, Caderno (no iPhone, barra embaixo); campo único que busca ou aceita link colado; aviso da ponte só quando ela está desligada.
- **Início:** Continuar com a capa grande, outros cursos, Treinar; o planejado de hoje só quando houver.
- **Cursos:** grade com filtros, Novo curso e a aba Progresso.
- **Treinar:** Detran, palavras e simulados dos cursos.
- **Curso:** faixa grafite com capa, progresso, Continuar, Editar e Trocar capa; abas Aulas, Simulados e Caderno; ao lado, apostilas e últimas notas.
- **Aula:** Vídeo, Apostila ou Lado a lado; painel à direita com Aulas, Notas e Grifos. Os botões (Anotar, Guardar palavra, O que é isso?, Gemini, Fontes, Editar, Concluir) são só ícone, com o nome ao passar o mouse e sempre em `aria-label`. No iPhone o vídeo fica preso no alto e os principais ficam no polegar.
- **Caderno:** notas, grifos e palavras de todos os cursos, com busca e filtros.
- **Prova:** a mesma tela para o Detran e os simulados dos cursos (régua, dúvida, teclas).
- **Progresso (aba de Cursos):** certificados, horas por semana, cursos concluídos.

## Dados (proposta)
Trilha, fase, curso, módulo, aula (pré-requisitos, concluída em), fonte, nota (com tempo), grifo, palavra, questão, simulado e respostas, item para estudar, bloco planejado, canal do Telegram (padrão de leitura), certificado (para a pendência).

## Fora
- Revisão espaçada (FSRS), cartões, revisão por gesto, bot do Telegram, avisos de estudo.
- Cronômetro, Pomodoro, lançamento manual de horas.
- Tipo de curso "preparatório para prova".
- Ligações com Livros, Finanças e Música.
- Pendências futuras: a IA lê a pasta de certificados do PC, cadastra no Estudos e os arquivos vão para o Drive; exercícios de código Python e R; importar do Anki; cartão de imagem com áreas tapadas.

## Riscos a validar
- A ponte só serve quando o PC está ligado; no iPhone fora de casa depende do Tailscale instalado e ativo.
- Automatizar uma conta de usuário do Telegram (MTProto) pode levar a limites ou bloqueio pelo Telegram; subir pastas grandes devagar.
- Gemini com link do YouTube no plano grátis: confirmar suporte e limites.
- Cota da YouTube Data API (10 mil unidades por dia): confirmar.
- PDF.js (pdfjs-dist 6.5, Apache-2.0) no Next 16: worker e build.
- Volume: ~1.600 aulas e ~5.200 fontes só do Saúde Completa no banco grátis (texto, cabe).
- Conteúdo de terceiros (cursos dos canais, CC BY-NC-SA do curso de Dados): só uso pessoal, nada público.
