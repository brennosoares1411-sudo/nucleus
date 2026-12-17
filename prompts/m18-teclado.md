# M18 Sala de teclado

Vamos construir a **Sala de teclado** do Nucleus. É um módulo enorme e diferente de tudo o que já existe. Por isso, **nada de código antes de três etapas**:
1. um grilling extenso;
2. protótipos aprovados;
3. um plano aprovado.

Antes de qualquer coisa, leia:
- `AGENTS.md`. O Next.js deste projeto é o 16 e muda APIs, então leia o guia certo em `node_modules/next/dist/docs/` antes de escrever código.
- `PLANO.md`, `ROADMAP.md`, `DESIGN.md` e `IDEIAS.md`.
- `modulos/cultura.md`.
- A Música atual:
  - `app/(app)/musica/`: sala 3D, vitrola, painel do Spotify, `som.tsx` com o player global;
  - `lib/spotify.ts`.
- O padrão de 3D: `app/(app)/livros/estante3d.tsx`.
- Se o M2 Estúdio de música já tiver sido feito, `modulos/estudio.md` e o código dele: cifra, Tone.js e diagramas de teclado devem ser compartilhados, não duplicados.

## Onde estamos (17/12/2026)
- O app está em `https://nucleus-sv1r.vercel.app`. É um PWA pessoal, só meu, feito com Next.js 16, React 19, TypeScript, Supabase e Vercel Hobby. O último módulo foi o M45 Passaporte (commit `4f26fe4`).
- **Custo zero é regra.** Nada pago, só planos grátis. Se algo só existir pago, traga a alternativa grátis.
- **Regra da IA:** só o Gemini, no plano grátis (`lib/gemini.ts`, `geminiJSON`). Ele só roda quando eu peço, e eu sempre reviso: o que a IA cria entra como rascunho. "Diário, anotações, documentos e pessoas nunca vão para a IA."
  - Atenção: acordes e melodia "inventados" por IA podem estar errados. Se a IA entrar, eu preciso ver isso e conferir.
- Limites do iPhone (PWA instalado):
  - **não há Web MIDI no Safari/iOS**: teclado ligado por cabo só no PC (Chrome/Edge);
  - não há Vibration API nem botões de ação na notificação;
  - confirme a latência de áudio e de microfone no iPhone.
- Padrões que já existem e devem ser reaproveitados, não refeitos:
  - **Casco** (`app/(app)/casco.tsx`): menu, barra do iPhone, busca Ctrl K, "+", atalhos `g <tecla>` (`IR_PARA`/`NOME_ATALHO`), players globais (`ProvedorSom` do Spotify, `ProvedorRadio`).
  - **Áreas** em `lib/areas.ts`. Cultura é `#d38bff`. Decida no grilling em que área a Sala entra.
  - **Topo** com `topo.tsx` (`Topo`, `BotaoNovo`, `MenuMais`) e os componentes de `mundo-comum.tsx` (`Campo`, `Dialogo`, `useRodar`).
  - **Banco:**
    - toda tabela com RLS "dono lê/cria/altera/apaga" e grants para `authenticated` e `service_role`;
    - arquivos no bucket `mundo` (`userId/uuid.ext`);
    - helpers em `lib/mundo-banco.ts`;
    - o Supabase grátis tem 1 GB de armazenamento.
  - **Ações do servidor:** arquivos `'use server'` só exportam funções async.
  - **Lógica pura** vai em `lib/x.ts`, com teste `node lib/x.check.ts` e imports no formato `./x.ts`.
  - **Agenda por camadas** (`lib/agenda.ts`, `agenda/util`), para os horários de prática.
  - **Backup:** `lib/backup.ts`.
- **Visual:** fonte Archivo; títulos em itálico 900 (classe `titulo`); o gesto da marca é o skewX; a mola é `var(--mola)`. Respeite `prefers-reduced-motion`. O iPhone começa em ≤700px. Claro e escuro.

## O que eu já sei que quero (ponto de partida do grilling, não decisão fechada)
- **Estou começando a aprender piano.** Quero:
  - **cadastrar músicas que quero aprender**;
  - **colocar uma música e receber os acordes e a melodia**;
  - **alternar entre só os acordes** (para eu cantar a melodia) **e a melodia tocada também**.
- O ponto mais difícil, e que o grilling precisa resolver com honestidade e sem custo, é **de onde vêm os acordes e a melodia**. Caminhos a pesquisar e me apresentar com prós e contras:
  - digitar a cifra eu mesmo;
  - colar a cifra de um site;
  - importar MIDI ou MusicXML;
  - transcrever um áudio meu ou um arquivo que eu tenha (ex.: Basic Pitch, que roda no navegador);
  - IA a pedido, como rascunho;
  - Spotify: só como referência, porque o áudio do Spotify não pode ser processado.
- **Como mostrar:**
  - teclado na tela com as teclas acendendo;
  - notas caindo ou rolo de piano (num visual próprio do Nucleus);
  - partitura simples, ou cifra com o desenho do acorde no teclado;
  - mão esquerda e mão direita separadas.
- **Ideias da antiga "Sala de ensaio" para oferecer no grilling:**
  - repertório com nível de domínio;
  - metrônomo;
  - loop de um trecho;
  - tocar mais devagar;
  - uma gravação por mês para ouvir a evolução;
  - setlists;
  - instrumentos.
- **Também a discutir:**
  - modo aula: esperar eu acertar a nota, pelo MIDI no PC ou pelo microfone com detecção de nota;
  - exercícios (escalas, inversões, acordes do campo harmônico);
  - metas e tempo de prática;
  - ligação com a Música (Spotify) e com o Estúdio (M2);
  - um ambiente 3D da sala com o teclado. Defina o objeto e o que cada coisa mostra.
- **Integrações possíveis:** Web Audio, Tone.js (amostras de piano livres), Web MIDI (só no PC), alphaTab, OpenSheetMusicDisplay, VexFlow ou abcjs para partitura, e Spotify.

## Etapa A: grilling extenso. Pare ao fim de cada rodada e espere minhas respostas.
- Faça **rodadas de 8 a 12 perguntas numeradas**, cada uma com a sua recomendação e o porquê. Quando houver alternativas, dê opções curtas (a/b/c) para eu responder rápido.
- Comece por mim:
  - meu teclado (tem MIDI/USB? quantas teclas?);
  - onde pratico (PC, iPad, iPhone apoiado no teclado);
  - se leio partitura ou só cifra;
  - se tenho aula ou sou autodidata;
  - que músicas e estilos quero tocar;
  - quanto tempo por dia.
- Depois cubra, sem pular nenhum, e acrescente o que faltar:
  - a fonte dos acordes e da melodia: compare os caminhos acima com um exemplo real de uma música que eu escolher;
  - o modelo de dados (música, versão/arranjo, acordes com tempo, melodia em notas, trecho, prática, gravação, exercício, setlist, meta);
  - a reprodução:
    - modo só acordes e modo acordes + melodia;
    - volume de cada mão;
    - andamento;
    - loop;
    - contagem;
    - transposição para um tom mais fácil;
  - a visualização: teclado na tela, rolo de piano, partitura ou cifra, e o tamanho no iPhone apoiado no teclado;
  - o modo aula:
    - esperar a nota;
    - MIDI no PC;
    - microfone no iPhone: a detecção de nota e de acorde é viável? com que precisão?
  - prática: cronômetro, registro automático, sequência, metas, nível de domínio por música e por trecho;
  - gravações mensais: onde ficam (Drive ou bucket, e o limite de 1 GB) e comparação;
  - exercícios e um pouco de teoria (ligação com Estudos, M1, se existir);
  - a sala 3D:
    - o que é navegação e o que é só cenário;
    - desempenho no iPhone;
    - fallback 2D;
  - cada ligação com outro módulo, nos dois sentidos;
  - a IA: o que vai e o que nunca vai;
  - o que fica de fora desta versão.
- Siga perguntando até não sobrar decisão aberta. Então escreva `modulos/teclado.md` no formato dos outros módulos (escopo, decisões, fora, riscos) e peça minha confirmação.

## Confirmar na documentação atual antes de decidir
- Web MIDI: quais navegadores e se é preciso HTTPS ou permissão.
- Basic Pitch (ou outra transcrição grátis no navegador): tamanho do modelo, tempo de processamento, precisão em piano e voz, licença.
- Detecção de nota e acorde pelo microfone no iPhone: latência e precisão.
- Tone.js com amostras de piano livres (ex.: Salamander): licença, tamanho e onde hospedar de graça.
- Bibliotecas de partitura (OpenSheetMusicDisplay, VexFlow, abcjs, alphaTab): licença, tamanho, MusicXML/MIDI e desempenho no iPhone.
- Sites de cifra: os termos de uso permitem colar ou importar?

## Etapa B: protótipos. Pare aqui e espere minha escolha.
- HTML estático em `prototipos/m18-teclado/`, no estilo das pastas `prototipos/fase-*` (CSS e JS comuns, botão que alterna PC ↔ iPhone, claro e escuro, dados fictícios realistas: uma música curta de domínio público com acordes e melodia de verdade).
- **2 ou 3 direções realmente diferentes**, cada uma com:
  - a sala (3D ou 2D);
  - o repertório com o nível de domínio;
  - a música aberta, com a troca "só acordes" ↔ "acordes + melodia" **tocando de verdade** (Tone.js);
  - o teclado na tela acendendo;
  - loop e andamento;
  - o modo aula;
  - o metrônomo;
  - a prática do dia;
  - a gravação mensal;
  - a tela do iPhone apoiado no teclado.
- Confira cada tela com Playwright e captura de tela antes de me mostrar. Mande os arquivos para eu abrir.

## Etapa C: plano. Pare aqui e espere minha aprovação.
- O plano tem fases pequenas, cada uma utilizável sozinha. Por exemplo: repertório → música com acordes e reprodução → melodia e as duas visões → loop, andamento e metrônomo → prática e metas → MIDI no PC → modo aula → gravações → 3D → IA. Cada fase leva:
  - migrações;
  - arquivos;
  - testes `lib/*.check.ts` (acordes → notas, transposição, inversões e tempo são lógica pura e devem ter teste);
  - o que eu preciso fazer.

## Etapa D: implementação, fase por fase
- **Migrações:** eu rodo o SQL no Supabase à mão.
  - Use o próximo número livre em `supabase/migrations/`. Confira depois de `git fetch`, porque outras sessões podem ter criado migrações.
  - Avise-me de cada uma e anote-a no `ROADMAP.md`.
- **Dependências:** dependência nova só se o que já existe não resolver. Confira a licença.
- **Segredos:** nunca no chat nem no código. Eu ponho as variáveis na Vercel, e você me guia passo a passo.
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
- Cadastro uma música que quero aprender e consigo os acordes e a melodia por um caminho que funciona de verdade e sem custo.
- Ouço só os acordes, para cantar junto, ou os acordes com a melodia. Vejo as teclas acendendo, num andamento mais lento e em loop.
- No PC, o teclado ligado por MIDI marca o que acertei. No iPhone, uso a tela apoiada no teclado.
- Registro a prática e o domínio de cada música e ouço a evolução nas gravações mensais.
- O backup inclui tudo.
