# Finanças
## Contas
Nubank (cartão + caixinha), Bradesco (conta), Santander (conta + cartão parado), VR Ticket. Novas contas sempre adicionáveis.
Cartão Nubank: fecha dia 7, vence 14. Datas e limite configuráveis por cartão.
## Entrada
Base: importar OFX/CSV e lançamento manual. O módulo precisa funcionar inteiro só com isso.
Meu Pluggy é opcional e **não decidido**: o usuário não o considera seguro. Não integrar sem ele aprovar.
Sem Pluggy, salário, saldo de caixinha, saldos e alertas dependem do que foi importado ou digitado; mostrar a data da última atualização.
Até 12 meses de histórico.
## Funcionalidades
- Contas, transações, cartões (faturas, parcelas futuras).
- Categorias, subcategorias e regras; o que sobrar o Gemini sugere (só descrição); correção vira regra.
- Transações entram direto; sem categoria vão para revisão rápida.
- Mês começa quando o salário cai (previsão 5º dia útil, sábado conta), com confirmação.
- Compra conta no mês da fatura, parcela a parcela.
- Orçamento por categoria; destaque "quanto ainda posso gastar" (já descontando fixas e parcelas).
- Fixas e assinaturas; fluxo previsto.
- Metas: nome e valor alvo, ligadas a caixinha do Nubank; sem prazo nem aporte. Dinheiro guardado não entra no disponível.
- Dívidas: registro (saldo, parcela, juros, fim, quitar antes); hoje não há nenhuma.
- A receber e a pagar a pessoas, dividir compra.
- VR: R$ 360 todo dia 1 (mesmo não útil), saldo à parte, lançamento manual, quanto por dia, fora do "posso gastar".
- Alertas: fatura, fixa, orçamento 80/100%, assinatura mais cara, gasto fora do padrão.
- Relatórios: mês a mês, categorias, maiores gastos, estabelecimentos, retrospectiva; gráficos clicáveis; CSV.
- Fora: investimentos, patrimônio, anexos, imposto de renda. Mercado e Wishlist não geram lançamento.
## Simulador completo
- Blocos somáveis e reordenáveis: à vista/parcelado, juros, entrada, renda extra, mudança de salário, nova fixa ou cancelamento, adiar compra.
- Até 3 cenários salvos lado a lado, 12 meses: saldo, faturas, limite; veredito (cabe/aperta em X/não cabe) por colchão mínimo definido.
- Gasto variável: média de 3 meses por categoria, ajustável. Pode partir de item da Wishlist. Não cria lançamentos.
## Design
Painel limpo, profissional, pouco texto. Sem "rio do dinheiro" (Sankey): recusado em 05/12. Cada banco com seu logo.
## Telas
Painel, transações, revisão, cartões/faturas, orçamento, fixas, fluxo, metas, pessoas, relatórios, simulador.
## Dados
Conta, cartão, fatura, transação, parcela, categoria, regra, orçamento, recorrência, meta, dívida, acerto com pessoa, cenário.
## Pendente
Ver ROADMAP.md, fase 2: decisão sobre Pluggy; datas do cartão Santander se voltar a usar; categorias iniciais (propor no protótipo).
