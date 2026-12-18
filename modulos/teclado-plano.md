# M18 Sala de teclado: plano

Visual: o caderno do protótipo D, sem a sala 3D (decisão de 18/12/2026). Música aberta mínima: título, só acordes ↔ acordes + melodia, cifra ou rolo, teclado, barra (tocar, andamento, trecho); o resto em "Ajustes".
Modelo: linha do tempo em batidas. Cifra em ChordPro (`# Seção` + `[Acorde]`), `duracoes` (batidas de cada acorde, na ordem), `melodia` [{b, d, n, dedo}]. Lógica pura em `lib/teclado.ts` (teste `node lib/teclado.check.ts`). Som: o piano e o clique do Estúdio (`estudio/musica/[id]/motor.ts`).

| Fase | O que dá para usar | Migração | Arquivos principais |
|---|---|---|---|
| T1 Base | caderno, colar cifra, exemplo, tocar com níveis, laço, andamento, transpor, fácil | 0047_teclado.sql | lib/teclado.ts, lib/teclado-exemplo.ts, app/(app)/teclado/* |
| T2 Tempo e melodia | marcar trocas no ritmo, arrastar no rolo, melodia pelo teclado da tela | — | lib/teclado.ts (toque → durações), [id]/marcar.tsx |
| T3 Modo aula | seguir, esperar e confirmar, subir aos poucos, nota por trecho | 0048 (notas dos trechos) | [id]/aula.tsx |
| T4 Prática | cronômetro, meta, sequência, sugestão do dia | 0049 (dias de prática) | lib/teclado-pratica.ts |
| T5 Gravação do mês | gravar, Drive, A/B | 0050 | reusa estudio-drive e estudio-ab |
| T6 Partitura e exercícios | abcjs (MIT), 4 exercícios | — | lib/teclado-abc.ts |
| T7 Microfone | afinador, cantar melodia, aula pelo mic, voz | — | lib/teclado-mic.ts (YIN e cromas próprios, sem pacote) |
| T8 Original e IA | Spotify, rascunho de acordes "não conferido" | 0051 | reusa o player e lib/gemini.ts |
