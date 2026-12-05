# Checklist de testes (depois do app inteiro)

Decisão de 05/12/2026: os testes ficam para o fim, módulo a módulo, depois de todas as fases construídas.
Cada fase nova acrescenta aqui a sua seção. Ao testar, marque `[x]` e anote o que estranhar com o número do item.

## Fase 1: Agenda e Tarefas
1. [ ] Lembrete de evento e de tarefa com hora chega na hora certa (notificação no iPhone).
2. [ ] Editar evento recorrente: "só este" e "todos".
3. [ ] Convites do Google Agenda aparecem e respondem.
4. [ ] Arrastar tarefa na grade (PC).
5. [ ] Linguagem natural em casos reais ("dentista terça 15h", "pagar luz dia 10").
6. [ ] Troca de página no iPhone está rápida.

## Fase 2: Finanças
Antes de testar, cadastre:
1. [ ] **Contas:** saldo de hoje em cada conta corrente; VR (tipo Vale-refeição, recarga 360 no dia 1); caixinha do Nubank (tipo Poupança / caixinha) com o saldo.
2. [ ] **Fixas:** salário (tipo Renda), contas fixas e assinaturas com o dia de vencimento.
3. [ ] **Cartões:** datas de fechamento, vencimento e limite (Santander só se voltar a usar).

Leva (a): importação e lançamento
4. [ ] Exportar extrato e fatura de Nubank, Bradesco e Santander (OFX/CSV) e importar; importar **o mesmo arquivo duas vezes** não duplica.
5. [ ] Compra parcelada aparece parcela a parcela nas faturas certas.
6. [ ] Sem categoria cai na Revisão; corrigir com "lembrar" vira regra e aplica às parecidas.
7. [ ] Lançar pelo "+" ("mercado 87,50 nubank ontem") e pelo Atalho "Gasto".
8. [ ] Automação da Carteira: na primeira compra por aproximação, o gasto entra (texto original nas Notas); se não entender, chega "Gasto não lançado".
9. [ ] Confirmar o dia do salário no aviso do topo; o mês financeiro começa nele.
10. [ ] Lembrete das 21h chega só em dia sem lançamento.

Levas (b) e (c)
11. [ ] **Painel:** o "por dia" e o "até o salário de…" fazem sentido; tocar num dia do "dia a dia" abre o que entrou e saiu.
12. [ ] **Orçamento:** limite em 2 ou 3 categorias; tubos e selos (Tranquilo / Atenção / Passou); tocar no tubo filtra as transações.
13. [ ] **Transações:** "É conta fixa" / "É assinatura" / "É meu salário" numa transação; "Dividir com" aparece em Pessoas.
14. [ ] **Fixas:** "paga este mês" / "a pagar" certos; fluxo previsto de 60 dias.
15. [ ] **Metas e dívidas:** meta ligada à caixinha mostra o progresso; dívida mostra quanto economiza quitando.
16. [ ] **Pessoas:** anotar, acertar, desfazer, ver acertados.
17. [ ] **Simulador:** "notebook 4.800 em 10x", ver o veredito; 2º cenário à vista para comparar; salvar.
18. [ ] **Relatórios:** tocar num mês e numa categoria; baixar o CSV e abrir no Excel (acentos certos).
19. [ ] **Início:** cartões "Posso gastar", "Próxima conta" e VR.
20. [ ] **Agenda:** camada "Contas" mostra faturas, fixas e salário nos dias certos; desligar a camada some com eles.
21. [ ] **VR:** a recarga entra sozinha no dia 1.
22. [ ] **Alertas das 9h:** fatura (2 dias antes e no dia), fixa na véspera, orçamento 80%/100%, assinatura mais cara, gasto fora do padrão; desligar em Agenda > camadas.
23. [ ] Backup inclui as tabelas novas (abrir o arquivo do Drive).
