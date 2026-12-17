# M1 Estudos

Vamos construir o módulo **Estudos** do Nucleus. É um módulo enorme e diferente de tudo o que já existe. Por isso, **nada de código antes de três etapas**:
1. um grilling extenso;
2. protótipos aprovados;
3. um plano aprovado.

Antes de qualquer coisa, leia:
- `AGENTS.md`. O Next.js deste projeto é o 16 e muda APIs, então leia o guia certo em `node_modules/next/dist/docs/` antes de escrever código.
- `PLANO.md`, `ROADMAP.md`, `DESIGN.md` e `IDEIAS.md`.
- Para ver como os módulos estão escritos: `modulos/cultura.md` e `modulos/lugares.md`.
- Para o padrão de 3D: `app/(app)/livros/estante3d.tsx` e `app/(app)/treino/academia3d.tsx`.

## Onde estamos (17/12/2026)
- O app está em `https://nucleus-sv1r.vercel.app`. É um PWA pessoal, só meu, feito com Next.js 16, React 19, TypeScript, Supabase e Vercel Hobby. O último módulo foi o M45 Passaporte (commit `4f26fe4`).
- **Custo zero é regra.** Nada pago, só planos grátis. Se algo só existir pago, traga a alternativa grátis.
- **Regra da IA:** só o Gemini, no plano grátis (`lib/gemini.ts`, `geminiJSON`). Ele só roda quando eu peço, e eu sempre reviso: o que a IA cria entra como rascunho. "Diário, anotações, documentos e pessoas nunca vão para a IA."
  - **Pergunte no grilling** se as anotações de estudo contam como "anotações" nessa regra. Do jeito que eu imaginei, a IA criaria cartões e questões a partir delas.
- Limites do iPhone (PWA instalado):
  - não há Vibration API nem botões de ação na notificação;
  - não há Web MIDI;
  - o Web Push só funciona com o app instalado.
- Padrões que já existem e devem ser reaproveitados, não refeitos:
  - **Casco** (`app/(app)/casco.tsx`): menu, barra do iPhone, busca Ctrl K, "+", atalhos `g <tecla>` (`IR_PARA`/`NOME_ATALHO`), players globais (`ProvedorSom`, `ProvedorRadio`) e o banner do dia.
  - **Áreas** em `lib/areas.ts`, com uma cor por área: hoje `#5b8cff`, casa `#ffb51f`, dinheiro `#34d27f`, eu `#ff6d4d`, cultura `#d38bff`, mundo `#2dd2bf`. Decida no grilling em qual área Estudos entra.
  - **Topo** com `topo.tsx` (`Topo`, `BotaoNovo`, `MenuMais`) e os componentes de `mundo-comum.tsx` (`Campo`, `Dialogo`, `useRodar`, `EscolherFoto`).
  - **Banco:**
    - toda tabela com RLS "dono lê/cria/altera/apaga" e grants para `authenticated` e `service_role`;
    - fotos e arquivos no bucket `mundo` (`userId/uuid.ext`);
    - helpers em `lib/mundo-banco.ts` (`tentar`, `ok`, `texto`, `usuario`, `subirFoto`).
  - **Ações do servidor:** arquivos `'use server'` só exportam funções async.
  - **Lógica pura** vai em `lib/x.ts`, com teste `node lib/x.check.ts` e imports no formato `./x.ts`.
  - **Agenda por camadas:**
    - `lib/agenda.ts` (`carregarPeriodo`, `CORES_CAMADA`);
    - `agenda/util` (`camadaDe`, `NOME_CAMADA`);
    - a lista `CAMADAS` em `calendario.tsx`.
  - **Integrações:** Tarefas, Livros, Finanças, Diário, Música (Spotify), Documentos, o Drive (`lib/drive.ts`), o YouTube (`lib/youtube.ts`), zip (`lib/zip.ts`) e o Atalho do iOS (`lib/atalho.ts`).
  - **Backup:** tabelas novas entram no backup (`lib/backup.ts`).
- **Visual:** fonte Archivo; títulos em itálico 900 (classe `titulo`); o gesto da marca é o skewX; a mola é `var(--mola)`. Respeite `prefers-reduced-motion`. O iPhone começa em ≤700px. Claro e escuro.

## O que eu já sei que quero (ponto de partida do grilling, não decisão fechada)
- **Já tenho um app de trilhas meu, integrado ao Telegram, e quero reconstruí-lo dentro do Nucleus**, com o 3D e tudo abaixo.
  - **O primeiro passo da sessão é me pedir acesso a esse repositório** (`add_repo`) e lê-lo inteiro: modelo de dados, fluxos, o bot do Telegram e o que funciona bem ou mal.
  - O grilling parte do que ele já faz.
- **Trilhas → cursos → módulos → aulas**, com pré-requisitos.
  - Fontes: playlist do YouTube, PDF, curso pago (link), livro (ligado a Livros).
  - Idiomas são um tipo de trilha, com vocabulário e pronúncia.
- **Notas com marca de tempo** no player de vídeo e **grifos em PDF**.
- **Revisão espaçada FSRS** (`ts-fsrs`). A revisão do dia aparece como bloco na Agenda.
- **Provas e simulados** com cronômetro e mapa de erros. Cada erro vira cartão.
- **Certificados** e uma linha do tempo da vida com as horas estudadas.
- **Sessões de estudo** com cronômetro.
- **Ambiente 3D, a sala de estudos:**
  - a lousa mostra a trilha como mapa de metrô;
  - as lombadas dos fichários enchem com o progresso;
  - a altura da pilha de cartões é o que vence hoje;
  - o relógio de parede é o cronômetro da sessão;
  - os diplomas ficam em quadros.
- **iPhone:**
  - "Hoje" com três blocos;
  - revisão por gesto (direita "lembrei", esquerda "errei", cima "fácil");
  - botão de nota ao alcance do polegar.
- **Ligações:** Agenda, Tarefas, Livros, Finanças (custo por hora estudada), Diário, Música/Spotify (playlist de foco) e Documentos (certificados).
- **Integrações:**
  - YouTube Data API;
  - PDFs do Drive;
  - importar `.apkg` do Anki;
  - Wikipedia;
  - Atalho do iOS "Guardar para estudar";
  - o bot do Telegram que já existe.
- **IA a pedido** (se a regra das anotações permitir): cartões e questões a partir de notas, explicar um grifo, resumir a transcrição de uma aula, sugerir a ordem de uma trilha. Tudo entra como rascunho.

## Etapa A: grilling extenso. Pare ao fim de cada rodada e espere minhas respostas.
- Faça **rodadas de 8 a 12 perguntas numeradas**, cada uma com a sua recomendação e o porquê. Quando houver alternativas, dê opções curtas (a/b/c) para eu responder rápido.
- Comece pelo app de trilhas atual: o que manter, o que mudar e o que jogar fora. Depois cubra, sem pular nenhum, e acrescente o que faltar:
  - o modelo de dados (trilha, curso, módulo, aula, fonte, nota, grifo, cartão, baralho, prova, questão, sessão, certificado, meta);
  - o Telegram: o que o bot faz hoje e o que deve continuar (webhook numa rota da Vercel é grátis), comandos e avisos;
  - a revisão: parâmetros do FSRS, limite diário, novos por dia, tipos de cartão (frente/verso, cloze, imagem, áudio de pronúncia) e importação do Anki;
  - vídeo e PDF:
    - as notas com tempo funcionam com qualquer vídeo do YouTube?
    - a transcrição: confirme se dá para pegar legenda de vídeo alheio sem custo;
    - PDF.js para grifos; onde ficam os PDFs (Drive ou bucket, e o limite de 1 GB do Supabase);
  - idiomas: vocabulário, frases, pronúncia (a Web Speech API e os seus limites no iOS) e frequência;
  - provas e simulados: de onde vêm as questões, correção, mapa de erros, notas e editais;
  - metas, horas, sequência, relatórios e o "Hoje";
  - a sala 3D:
    - o que é navegação e o que é só cenário;
    - desempenho no iPhone;
    - fallback 2D;
    - cada objeto e o dado que ele mostra;
  - notificações: lembrete de revisão e de sessão planejada;
  - cada ligação com outro módulo, nos dois sentidos;
  - a IA: o que vai e o que nunca vai;
  - privacidade e backup;
  - o que fica de fora desta versão.
- Siga perguntando até não sobrar decisão aberta. Então escreva `modulos/estudos.md` no formato dos outros módulos (escopo, decisões, fora, riscos) e peça minha confirmação.

## Confirmar na documentação atual antes de decidir
- `ts-fsrs`: versão atual, licença e API.
- Formato `.apkg`: o SQLite dentro de um zip, a mídia e se o `sql.js` (wasm) roda no navegador sem custo.
- YouTube:
  - a cota grátis da Data API;
  - IFrame API para o tempo atual;
  - legendas de vídeos de terceiros, que a API oficial não dá.
- PDF.js no Next 16.
- Telegram Bot API com webhook na Vercel Hobby.
- Wake Lock e áudio no PWA do iPhone.

## Etapa B: protótipos. Pare aqui e espere minha escolha.
- HTML estático em `prototipos/m1-estudos/`, no estilo das pastas `prototipos/fase-*` (CSS e JS comuns, botão que alterna PC ↔ iPhone, claro e escuro, dados fictícios realistas).
- **2 ou 3 direções realmente diferentes**, cada uma com:
  - a sala 3D (pode ser Three.js simples ou uma imagem montada, desde que mostre a ideia);
  - o "Hoje";
  - a trilha como mapa de metrô;
  - uma aula com vídeo e notas com tempo;
  - um PDF com grifos;
  - a revisão por gesto no iPhone;
  - uma prova;
  - a linha do tempo e as horas.
- Confira cada tela com Playwright e captura de tela antes de me mostrar. Mande os arquivos para eu abrir.

## Etapa C: plano. Pare aqui e espere minha aprovação.
- O plano tem fases pequenas, cada uma utilizável sozinha. Por exemplo: base e trilhas → aulas e notas → revisão FSRS → Telegram → provas → 3D → IA. Cada fase leva:
  - migrações;
  - arquivos;
  - testes `lib/*.check.ts`;
  - o que eu preciso fazer (chaves, Atalho, bot).

## Etapa D: implementação, fase por fase
- **Migrações:** eu rodo o SQL no Supabase à mão.
  - Use o próximo número livre em `supabase/migrations/`. Confira depois de `git fetch`, porque outras sessões podem ter criado migrações.
  - Avise-me de cada uma e anote-a no `ROADMAP.md`.
- **Dependências:** dependência nova só se o que já existe não resolver. Confira a licença.
- **Segredos:**
  - nunca no chat nem no código;
  - eu ponho as variáveis na Vercel, e você me guia passo a passo;
  - o token do bot do Telegram também vai para a Vercel.
- Antes de cada envio, rode `npx tsc --noEmit`, `npx next build` e os `node lib/*.check.ts`. O `lib/testes.check.ts` já falhava antes; deixe como está.
- **Envio: sem pull request.**
  - Trabalhe no branch da sessão e mande direto para o `main` (`git push origin HEAD:main`). Se o `main` andou, faça `git fetch` e um merge antes.
  - Os commits terminam com as linhas de coautoria que a sessão indicar.
  - Nenhum nome de modelo em commit ou arquivo.
  - Nada de dados meus (e-mail, nome) em serviços externos.
- Ao fim de cada fase:
  - diga o que foi testado e o que não foi (a rede do sandbox não alcança as APIs externas);
  - marque o item no `ROADMAP.md`;
  - espere eu testar e dizer "segue".

## Pronto quando
- Minhas trilhas do app antigo estão no Nucleus. O bot do Telegram fala com o Nucleus.
- Estudo uma aula do YouTube com notas no tempo, grifo um PDF e reviso os cartões do dia no iPhone por gesto. A revisão aparece na Agenda.
- Faço um simulado. Os erros viram cartões.
- Vejo as horas e os certificados na linha do tempo.
- A sala 3D mostra o progresso real.
- O backup inclui tudo.
