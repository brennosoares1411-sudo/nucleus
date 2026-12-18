# Estúdio (M2, com o M82 Mural): plano em fases
Visual escolhido em 18/12/2026: **A · Console, versão 3** (`prototipos/m2-estudio/a-console.html`):
- a mesa de som 2D na entrada;
- as fitas num rack;
- a música mostra uma parte de cada vez (Letra, Harmonia, Áudios, Referências, Etapas);
- a letra é uma folha calma, e Rascunho, Rimas e Versões abrem numa gaveta;
- gravar tem dois estados;
- o Mural tem um botão "Adicionar".

Decisões em [estudio.md](estudio.md).

## Regras de todas as fases
- **Publicação:** cada fase é publicada no `main` e fica usável sozinha.
- **Ao fim de cada fase:**
  - rodar `npx tsc --noEmit`, `npx next build` e `node lib/*.check.ts` (o `testes.check.ts` já falhava);
  - marcar o item no `ROADMAP.md`;
  - esperar o "segue".
- **Next 16:** antes de escrever código de rota, upload ou streaming, ler o guia em `node_modules/next/dist/docs/`.
- **Migrações:**
  - usam o próximo número livre na hora, conferido depois de `git fetch`; os números abaixo são a previsão de hoje (a última é a 0037);
  - você roda o SQL no Supabase à mão;
  - cada fase põe as tabelas novas no backup (`lib/backup.ts`).
- **Custo zero:**
  - o áudio fica no seu Google Drive;
  - as imagens do Mural ficam no bucket `mundo`;
  - nenhuma API paga.
- **IA:** só o Gemini grátis (`geminiJSON`), só a pedido e sempre como rascunho.
  - Pode ir: letra, cifra, título e o áudio de uma fita para transcrever.
  - Nunca vai: pessoas, Diário, Finanças, áudio de mix ou master, e nada do Mural.
- **Dependências novas** (licenças já conferidas): `tone` (MIT), `pitchy` (MIT) e `web-audio-beat-detector` (MIT).
  - Piano: amostras Salamander (CC-BY), um subconjunto guardado em `public/estudio/piano/`, com o crédito na tela.
  - Rimas: dicionário `falabrasil/dicts-br` (MIT), pré-processado.

## S1. Base: área Estúdio, mesa, músicas, projetos e etapas
**O que dá para fazer:**
- Área Estúdio (magenta) no menu: `/estudio`, atalho `g q`.
- A mesa: um canal por música, agrupado por projeto ou "Sem projeto". O fader muda a etapa (Ideia → Composição → Beat/Arranjo → Gravação → Mix → Master → Pronta) e o medidor pisca nas músicas mexidas hoje.
- Criar e editar música e projeto. O projeto é manual: você escolhe as músicas.
- Na música aberta, só por enquanto: o cabeçalho (tom, BPM) e a parte **Etapas**:
  - checklist do modelo + itens só desta música;
  - pular ou tirar etapa;
  - anexos por link.

**Migração `0038_estudio.sql`:**
- `estudio_projetos`;
- `estudio_musicas` (título, projeto, tom, BPM, etapa, etapas puladas, `mexida_em`);
- `estudio_checklist` (item, etapa, feito, se é do modelo ou só da música);
- `estudio_anexos`;
- o modelo do checklist em `preferencias.estudio`;
- RLS só do dono.

**Arquivos:**
- `lib/estudio.ts`: etapa ↔ posição do fader, etapas puladas, progresso do checklist.
- `lib/areas.ts`: área nova.
- Atalho `g q` no casco.
- `app/(app)/estudio/`: `page.tsx` (mesa), `musica/[id]/`, `acoes.ts`, `estudio.css` (o visual da Console).

**Testes:** `lib/estudio.check.ts` (fader ↔ etapa, pular etapa, progresso, ordem da mesa).

**Você:** rodar a migração.

## S2. Letra e estrutura
**O que dá para fazer:**
- **Estrutura:** a faixa de blocos (intro, verso, pré, refrão, ponte, outro), com compassos, energia de 1 a 5, duração pelo BPM e reordenar. O refrão é escrito uma vez e repete.
- **Letra:** a folha calma, dividida nos blocos.
  - **Sílabas** (poéticas e gramaticais, com elisões que você desfaz) é uma camada que liga e desliga.
  - **Rascunho** da música na gaveta.
  - **Versões** na gaveta:
    - automáticas por sessão (10 min parado ou ao sair);
    - com nome;
    - comparação palavra por palavra;
    - depois de 30 dias, as automáticas ficam uma por dia.

**Migração `0039_estudio_letra.sql`:**
- `estudio_blocos` (ordem, tipo, nome, compassos, energia, repete de, tom e BPM próprios opcionais, linhas em ChordPro);
- `estudio_versoes`;
- `estudio_rascunho`.

**Arquivos:**
- `lib/silabas.ts`: divisão, tônica, elisões, poéticas e gramaticais, sem IA.
- `lib/diff-palavras.ts`.
- `lib/chordpro.ts`: ler e escrever linhas com `[Am]`, texto sem cifra.
- Componentes da folha e da gaveta.

**Testes:**
- `lib/silabas.check.ts` (cidade, raiz/rainha, ônibus, ditongos, elisão, contagem poética);
- `lib/diff-palavras.check.ts`;
- `lib/chordpro.check.ts`.

**Você:** rodar a migração.

## S3. Rimas
**O que dá para fazer:**
- A camada **Rimas** colore as rimas perfeitas e as toantes e mostra o esquema (ABAB).
- Com a camada ligada, tocar numa palavra abre "Sugerir rimas":
  - do dicionário fonético (dicts-br);
  - da sua lista pessoal;
  - "Rimas com sentido", pelo Gemini, a pedido e como rascunho.

**Migração `0040_estudio_rimas.sql`:** `estudio_minhas_rimas` (sua lista).

**Arquivos:**
- `scripts/estudio-rimas.mjs`: roda uma vez aqui e gera `public/estudio/rimas/*.json` por terminação, carregado só quando a gaveta abre.
- `lib/rimas.ts`: terminação perfeita e toante, esquema do bloco.
- `lib/estudio-ia.ts`: o que pode ir ao Gemini.

**Testes:**
- `lib/rimas.check.ts` (canção/estação, dia/poesia, avenida/saída, toantes, esquema);
- `lib/estudio-ia.check.ts` (nunca manda pessoas, Diário, Finanças nem mix/master).

**Você:** rodar a migração.

## S4. Cifra e Harmonia
**O que dá para fazer:**
- **Na letra:**
  - acorde sobre a sílaba (o "+" acima da palavra abre a paleta do tom);
  - digitar `[Am]` no PC;
  - "Colar cifra" de site (converte cifra sobre a linha);
  - ver em graus;
  - transpor.
- **Na parte Harmonia:**
  - diagrama no teclado (mão direita perto do acorde anterior, baixo na esquerda);
  - campo harmônico pela função (casa, passagem, tensão, fora do tom) e "depois deste costuma vir";
  - tocador em laço do bloco, com piano Salamander, pad, baixo, batida e metrônomo (Tone.js, carregado só nessa parte).

**Sem migração** (os acordes ficam nas linhas ChordPro da S2).

**Arquivos:**
- `lib/teoria.ts`: ler acorde, transpor, campo, graus, função, voicing.
- `lib/cifra-site.ts`: converter cifra colada.
- Componentes Teclado, Campo e Tocador.
- `public/estudio/piano/`: as amostras, com o crédito.

**Testes:** `lib/teoria.check.ts` (campo de Lá menor com o V harmônico, transposição F/A +1, graus, voicing perto do anterior, cifra colada alinhada).

**Você:** nada novo.

## S5. Modo palco
**O que dá para fazer:**
- Tela cheia com a letra rolando pela estrutura no BPM.
- Contagem antes de começar, metrônomo visual e com som.
- Só letra ou só acordes, transpor, tamanho do texto (botões e pinça).
- Arrastar volta o ponto.
- A tela fica acesa (Wake Lock; no iPhone instalado, iOS 18.4+).

**Sem migração.**

**Arquivos:** `app/(app)/estudio/musica/[id]/palco.tsx`, `lib/palco.ts` (tempo ↔ posição pela estrutura).

**Testes:** `lib/palco.check.ts` (posição no meio de um bloco, bloco que repete, troca de BPM).

**Você:** nada novo.

## S6. Fitas e gravação (áudio no Drive)
**O que dá para fazer:**
- Gravar ideia no iPhone com um toque:
  - AAC mono 128 kbps, até 15 min;
  - a tela fica acesa e aparece o aviso para não bloquear;
  - sem internet, a fita fica no aparelho e sobe para o Drive depois.
- Escrever uma ideia em vez de gravar.
- A parede de fitas (rack) com filtros (todas, soltas, áudio, escritas) e o detalhe ao lado.
- Ouvir a fita, que vem do Drive em pedaços (dá para pular no meio).
- "Virar música" e "Juntar a…".

**Migração `0041_estudio_fitas.sql`:**
- `estudio_fitas` (tipo, título, duração, origem, id no Drive, picos da onda, música);
- pasta "Nucleus Estúdio" em `preferencias.estudio`.

**Arquivos:**
- `lib/drive.ts`: abrir sessão de envio "resumable" e ler um trecho (Range).
- `app/api/estudio/envio/`: o servidor abre a sessão e o aparelho envia direto ao Drive.
- `app/api/estudio/audio/[id]/`: devolve o áudio por trechos (Range).
- `lib/fila-audio.ts`: fila no aparelho (IndexedDB).
- Tela Gravar (dois estados) e a parede de fitas.

**Testes:**
- `lib/fila-audio.check.ts` (fila, novas tentativas, nada se perde);
- `lib/estudio-audio.check.ts` (cabeçalho Range, picos).

**Você:**
- rodar a migração;
- conferir que o Google está ligado com o Drive (já está, por causa do backup);
- testar uma gravação no iPhone instalado.

**Risco a conferir primeiro:**
- O envio direto do navegador ao Drive pode esbarrar em CORS.
- Se esbarrar, o plano B é mandar pedaços de até 4 MB pela nossa rota, que repassa ao Drive (cabe no limite de 4,5 MB da Vercel).

## S7. Fita esperta: tom, BPM, aparar, WAV, importar e Atalho
**O que dá para fazer:**
- **Tom e BPM:**
  - detectados no aparelho, com uma segunda opção, "confirmar", toque no ritmo e "sem tempo fixo";
  - tracejado enquanto não confirmado.
- **Edição sem estragar o original:** aparar e marcadores.
- **WAV:** baixar em WAV para o FL Studio.
- **Importar vários arquivos** (inclusive .opus do WhatsApp, se o Safari decodificar).
- **Atalho "Ideia musical":** no WhatsApp, Compartilhar → Atalho → a fita aparece solta.
- **Transcrever a letra cantada** com o Gemini, a pedido e como rascunho.

**Migração `0042_estudio_fita_extra.sql`:** aparar, marcadores, tom e BPM com "confirmado" na fita.

**Arquivos:**
- `lib/tom.ts`: cromas, perfil de Krumhansl, segunda opção.
- `lib/bpm.ts`: em volta do `web-audio-beat-detector`, tap tempo.
- `lib/wav.ts`.
- `app/api/atalho/ideia/`: devolve um endereço de envio; o Atalho manda o áudio direto ao Drive.

**Testes:**
- `lib/tom.check.ts` (perfis de maior e menor, relativo como segunda opção);
- `lib/bpm.check.ts` (tap tempo, metade e dobro);
- `lib/wav.check.ts` (cabeçalho).

**Você:**
- rodar a migração;
- criar o Atalho "Ideia musical" (eu passo o modelo e o passo a passo).

## S8. Áudios da música e A/B
**O que dá para fazer:**
- Na parte Áudios, as versões de áudio da música (beat, voz guia, bounce, mix, master) no Drive.
- Comparar A e B no mesmo ponto, com a troca sem parar.
- Tocar num bloco da estrutura pula para ele (marcas dos blocos na onda).
- Gravar voz por cima do beat no iPhone (com fones, arquivo separado, sem alinhar).

**Migração `0043_estudio_audios.sql`:** `estudio_audios` (tipo, nome, id no Drive, duração, picos, início de cada bloco).

**Arquivos:** componente A/B, envio de arquivo do PC (mesma rota da S6), gravar com beat tocando.

**Testes:** `lib/estudio-ab.check.ts` (posição mantida na troca, início dos blocos pelo BPM).

**Você:** rodar a migração.

## S9. Referências
**O que dá para fazer:**
- Referências do Spotify ou do YouTube com tempo, nota, etiqueta (baixo, bateria, voz, mix…) e bloco.
- Tocar do ponto:
  - no PC, pelo player do Nucleus;
  - no iPhone, abre o app.
- "Virar referência" no mini-player da Música.

**Migração `0044_estudio_refs.sql`:** `estudio_referencias`.

**Arquivos:** busca pela `lib/spotify.ts` que já existe, `som.tsx` (botão "virar referência"), parte Referências.

**Testes:** `lib/estudio-refs.check.ts` (ler link do Spotify e do YouTube com tempo, formatar tempo).

**Você:** rodar a migração.

## S10. Mural
**O que dá para fazer:**
- **Mural no menu do Estúdio** (`/mural`, `g y`), com paredes livres e "Sem parede".
- **O que entra:** imagem, frase, cor e link com prévia.
- **No PC, cortiça:** arrastar, girar e mudar o tamanho, com as posições salvas.
- **No iPhone, mosaico.**
- **Paleta de 5 cores** tirada das imagens no aparelho (tocar copia; botão direito fixa como cor).
- **Ligações:**
  - parede ligada a uma música ou projeto;
  - botão "Mural" nas citações de Livros e "frase para o mural" em Filmes.
- **Atalho "Salvar no mural"** e Ctrl V.
- **Sem IA.**

**Migração `0045_mural.sql`:**
- `mural_paredes`;
- `mural_itens` (tipo, posição, giro, largura, imagem no bucket `mundo`, origem Livros/Filmes).

**Arquivos:**
- `app/(app)/mural/`;
- `lib/mural.ts` (paleta, posições);
- imagem convertida para WebP de 1600 px no aparelho;
- `app/api/atalho/mural/`;
- prévia de link no servidor.

**Testes:** `lib/mural.check.ts` (paleta sem cores repetidas, posição dentro da parede, conversão de tamanho).

**Você:**
- rodar a migração;
- criar o Atalho "Salvar no mural" (eu passo o modelo).

## S11. Ligações e acabamento
**O que dá para fazer:**
- **Agenda:** a camada "Estúdio" mostra o que você fez no dia (gravou fita, mudou etapa, nova versão), só leitura.
- **Ctrl K:** acha músicas, fitas, trechos da letra e itens do Mural.
- **"+":** nova fita escrita, nova música, item no Mural.
- **Música:** a ficha mostra as referências.
- **Backup:** todas as tabelas do Estúdio e do Mural; as imagens do Mural copiadas ao Drive (subpasta `mural`).
- **Sala de teclado (M18):** fica a porta pronta para quando ela existir.

**Sem migração prevista.**

**Testes:** `lib/estudio-agenda.check.ts` (o que entra na camada do dia).

**Você:** nada novo.

## Depois (só quando você pedir)
3D da sala, violão nos diagramas, edição de áudio de verdade, setlists, Web MIDI.
