# M2 Estúdio de música (com o M82 Mural de inspirações)

Vamos construir o **Estúdio de música** do Nucleus, com o **Mural de inspirações** dentro dele. É um módulo enorme e diferente de tudo o que já existe. Por isso, **nada de código antes de três etapas**:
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

## Onde estamos (17/12/2026)
- O app está em `https://nucleus-sv1r.vercel.app`. É um PWA pessoal, só meu, feito com Next.js 16, React 19, TypeScript, Supabase e Vercel Hobby. O último módulo foi o M45 Passaporte (commit `4f26fe4`).
- **Custo zero é regra.** Nada pago, só planos grátis. Se algo só existir pago, traga a alternativa grátis.
- **Regra da IA:** só o Gemini, no plano grátis (`lib/gemini.ts`, `geminiJSON`). Ele só roda quando eu peço, e eu sempre reviso: o que a IA cria entra como rascunho. "Diário, anotações, documentos e pessoas nunca vão para a IA."
  - **Pergunte no grilling** se as letras podem ir para a IA. Do jeito que eu imaginei, ela sugeriria rimas, progressões e confere a métrica.
  - Pessoas (parceiros, músicos) nunca vão.
- Limites do iPhone (PWA instalado):
  - não há Vibration API nem botões de ação na notificação;
  - não há Web MIDI;
  - o `share_target` não funciona: o compartilhamento passa por Atalho do iOS;
  - gravar áudio: confirme o formato do MediaRecorder no Safari e o comportamento em segundo plano.
- Padrões que já existem e devem ser reaproveitados, não refeitos:
  - **Casco** (`app/(app)/casco.tsx`): menu, barra do iPhone, busca Ctrl K, "+", atalhos `g <tecla>` (`IR_PARA`/`NOME_ATALHO`), players globais (`ProvedorSom` do Spotify, `ProvedorRadio`) e o banner do dia.
  - **Áreas** em `lib/areas.ts`. Cultura é `#d38bff`. Decida no grilling se o Estúdio entra em Cultura.
  - **Topo** com `topo.tsx` (`Topo`, `BotaoNovo`, `MenuMais`) e os componentes de `mundo-comum.tsx` (`Campo`, `Dialogo`, `useRodar`, `EscolherFoto`).
  - **Banco:**
    - toda tabela com RLS "dono lê/cria/altera/apaga" e grants para `authenticated` e `service_role`;
    - fotos e arquivos no bucket `mundo` (`userId/uuid.ext`, servidos por `/api/foto-mundo`);
    - helpers em `lib/mundo-banco.ts`.
    - O Supabase grátis tem **1 GB de armazenamento**. Áudio enche isso rápido: discuta guardar as gravações no Drive (`lib/drive.ts`).
  - **Ações do servidor:** arquivos `'use server'` só exportam funções async.
  - **Lógica pura** vai em `lib/x.ts`, com teste `node lib/x.check.ts` e imports no formato `./x.ts`.
  - **Agenda por camadas:** `lib/agenda.ts` e `agenda/util`.
  - **Atalho do iOS:** `lib/atalho.ts`, `lib/atalho-corpo.ts` e a Wishlist como exemplo.
  - **Backup:** `lib/backup.ts`.
- **Visual:** fonte Archivo; títulos em itálico 900 (classe `titulo`); o gesto da marca é o skewX; a mola é `var(--mola)`. Respeite `prefers-reduced-motion`. O iPhone começa em ≤700px. Claro e escuro.

## O que eu já sei que quero (ponto de partida do grilling, não decisão fechada)
- **Só produção, sem lançamento nem distribuição.** Eu vou produzir, não lançar.
- **Caixa de ideias:**
  - gravação com um toque, com tom e BPM detectados no aparelho;
  - as ideias viram "fitas".
- **Letras com versões:** diff entre versões, contagem de sílabas e esquema de rimas colorido.
- **Cifra sobre a letra:**
  - transpor;
  - diagramas de violão e teclado;
  - campo harmônico;
  - tocar a progressão com Tone.js.
- **Estrutura em blocos** (intro, verso, refrão…) numa linha do tempo, com gráfico de energia.
- **Referências do Spotify** com marcação de tempo ("o baixo de tal música aos 1:12").
- **Etapas de produção:**
  - composição → arranjo → gravação → mix → master → capa (sem lançamento);
  - checklist e anexos por etapa;
  - custo de produção ligado a Finanças.
- **Ambiente 3D, o estúdio:**
  - a mesa de som tem um fader por música, e a altura do fader é a etapa;
  - uma parede de fitas cassete guarda as ideias;
  - um quadro branco mostra a estrutura;
  - a cabine de voz guarda as letras;
  - um quadro de cortiça guarda capas e referências.
- **iPhone:**
  - um botão de gravar gigante;
  - modo palco: cifra rolando sozinha no BPM certo, com a tela sempre acesa.
- **Ligações:** Música, Agenda (sessões de estúdio), Finanças, Diário, Estudos (teoria musical), Pessoas (parceiros, sem IA) e a Sala de teclado (M18).
- **Integrações:**
  - Web Audio e Tone.js;
  - Spotify Web API. Os audio features estão fechados para apps novos: confirme o que ainda está aberto;
  - Drive;
  - Atalho do iOS "Ideia musical".
- **M82 Mural de inspirações (dentro do Estúdio, não como módulo solto):**
  - guarda imagens, prints, frases, cores e links, pelo Atalho do iOS "Salvar no mural";
  - paredes por tema;
  - paleta extraída no aparelho;
  - frases de livros e filmes (ligadas a Livros e Filmes);
  - uma parede pode se ligar a um projeto do Estúdio, da Casa ou do Guarda-roupa;
  - ambiente: parede de cortiça onde arrasto as imagens livremente;
  - no iPhone: mosaico.

## Etapa A: grilling extenso. Pare ao fim de cada rodada e espere minhas respostas.
- Faça **rodadas de 8 a 12 perguntas numeradas**, cada uma com a sua recomendação e o porquê. Quando houver alternativas, dê opções curtas (a/b/c) para eu responder rápido.
- Comece por mim:
  - o que eu toco e componho;
  - com que programa produzo (DAW);
  - como guardo ideias hoje;
  - sozinho ou com parceiros;
  - quantas músicas em andamento.
- Depois cubra, sem pular nenhum, e acrescente o que faltar:
  - o modelo de dados (projeto/álbum, música, ideia/fita, gravação, letra e versões, cifra, estrutura, referência, etapa, sessão, custo, parede, item do mural);
  - gravação:
    - qualidade e formato;
    - onde fica o áudio (Drive ou bucket, e o limite de 1 GB);
    - duração máxima;
    - corte;
    - detecção de tom e BPM no aparelho: a biblioteca, a precisão aceitável e o que fazer quando erra;
  - letras: métrica, rimas em português (sem IA: sílaba tônica e terminação), versões e comparação;
  - cifra:
    - a notação;
    - os instrumentos dos diagramas;
    - a afinação;
    - capotraste;
    - tocar com Tone.js (os timbres e de onde vêm as amostras);
  - estrutura, energia, BPM e duração;
  - etapas: quais, o checklist de cada uma, anexos (stems, projeto do DAW, links) e prazos;
  - modo palco: rolagem, tamanho da letra, Wake Lock no iPhone e setlists;
  - a sala 3D:
    - o que é navegação e o que é só cenário;
    - desempenho no iPhone;
    - fallback 2D;
    - cada objeto e o dado que ele mostra;
  - o Mural: paredes, arrastar livre e posições, paleta, fontes das imagens, Atalho e ligações com Casa e Guarda-roupa;
  - cada ligação com outro módulo, nos dois sentidos;
  - a IA: o que vai e o que nunca vai;
  - o que fica de fora desta versão.
- Siga perguntando até não sobrar decisão aberta. Então escreva `modulos/estudio.md` no formato dos outros módulos (escopo, decisões, fora, riscos) e peça minha confirmação.

## Confirmar na documentação atual antes de decidir
- MediaRecorder no Safari/iOS (formato, gravação com a tela bloqueada) e Wake Lock no PWA instalado.
- Bibliotecas grátis para tom e BPM no navegador (ex.: Essentia.js, Meyda, autocorrelação própria): tamanho, licença e precisão.
- Tone.js: amostras de piano e violão de licença livre (ex.: Salamander) e onde hospedá-las sem custo.
- Spotify Web API: o que um app novo em modo de desenvolvimento ainda pode usar.
- Limites do Drive para áudio e streaming de volta para o player.

## Etapa B: protótipos. Pare aqui e espere minha escolha.
- HTML estático em `prototipos/m2-estudio/`, no estilo das pastas `prototipos/fase-*` (CSS e JS comuns, botão que alterna PC ↔ iPhone, claro e escuro, dados fictícios realistas).
- **2 ou 3 direções realmente diferentes**, cada uma com:
  - o estúdio 3D (pode ser Three.js simples ou uma imagem montada, desde que mostre a ideia);
  - a parede de fitas;
  - gravar uma ideia no iPhone;
  - a música aberta: letra com versões, rimas e sílabas; cifra com diagramas; estrutura com energia; referências; etapas;
  - o modo palco;
  - o Mural: parede de cortiça no PC e mosaico no iPhone.
- Os protótipos que tocam algo (progressão, metrônomo) devem tocar de verdade.
- Confira cada tela com Playwright e captura de tela antes de me mostrar. Mande os arquivos para eu abrir.

## Etapa C: plano. Pare aqui e espere minha aprovação.
- O plano tem fases pequenas, cada uma utilizável sozinha. Por exemplo: base e músicas → gravação e fitas → letras → cifra e Tone.js → estrutura e referências → etapas e custos → modo palco → Mural → 3D → IA. Cada fase leva:
  - migrações;
  - arquivos;
  - testes `lib/*.check.ts` (sílabas, rimas, transposição e campo harmônico são lógica pura e devem ter teste);
  - o que eu preciso fazer (Atalhos, chaves).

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
- Gravo uma ideia no iPhone com um toque. Ela vira fita com tom e BPM.
- Escrevo a letra com versões, rimas e sílabas. Ponho a cifra, transponho e ouço a progressão.
- Monto a estrutura e acompanho as etapas até a capa, com o custo em Finanças.
- Toco no modo palco com a tela acesa.
- Salvo uma imagem no Mural pelo Compartilhar e a arrasto na parede.
- O estúdio 3D mostra o estado real das músicas.
- O backup inclui tudo.
