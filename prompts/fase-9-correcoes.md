# Fase 9: Correções dos testes

Esta rodada começa depois que eu terminar os testes do `TESTES.md` (fases 1 a 8). Eu trago a lista do que falhou ou ficou estranho; você corrige.

## Como trabalhar
- Leia `ROADMAP.md`, `TESTES.md` e `DESIGN.md`. Os itens que eu marcar com problema vêm numerados, com o que vi na tela.
- **Para cada problema:** ache a causa raiz antes de mexer (veja todos os lugares que usam o mesmo código), corrija uma vez só no ponto comum e rode typecheck, `node lib/*.check.ts` e `npx next build`.
- Se o problema for de dado real (formato do Hevy, CSV do Letterboxd, resposta do TMDB ou do Spotify), peça só o trecho necessário, sem chaves e sem dados pessoais, e ajuste o código ao formato verdadeiro.
- Se precisar de migração (`0011_...` em diante), copie para a área de transferência, passe o link do SQL do Supabase e rode antes de publicar.
- Pode dar commit e push na `main` sem perguntar quando tudo passar. Me avise o que mudou, em português simples.
- Sem Claude in Chrome para testar o app. Eu reteste e confirmo.
- Marque no `TESTES.md` o que foi corrigido e peça só o reteste dos itens mexidos.

## Pronto quando
Todos os itens da minha lista corrigidos, os checks e o build passando, e o `ROADMAP.md` sem pendências do plano original.
