# Fila Viva — Organizador de Chamados

![Fila Viva — Organizador de Chamados](assets/previa.svg)

Uma fila de suporte que responde à pergunta mais importante do plantão: **o que eu atendo primeiro?**

O Fila Viva organiza chamados por prioridade e risco de SLA, registra cada etapa do atendimento e transforma a fila em relatório — tudo no navegador, sem cadastro e sem enviar os dados para um servidor.

## Demonstração

▶ [Acessar o Fila Viva](https://isabellyyvitoria.github.io/chamados/)

## 01 · O problema

Em equipes pequenas, o suporte costuma viver espalhado entre mensagens, e-mails, cadernos e planilhas. O chamado urgente fica atrás do mais recente, ninguém sabe quanto tempo falta para o prazo vencer e, quando o problema volta, o histórico do atendimento anterior já se perdeu.

Ferramentas completas de service desk resolvem isso, mas exigem implantação, contas, permissões e treinamento. Para estudar a rotina de suporte — ou organizar uma operação pequena — falta uma etapa intermediária: simples de abrir, mas com as regras de verdade de uma fila profissional.

## 02 · O que eu construí

Uma aplicação web de organização de chamados com:

- **Cadastro completo** — título, solicitante, setor, categoria, canal, responsável e descrição;
- **Prioridade pela matriz impacto × urgência**, com possibilidade de ajuste manual;
- **Fila ordenada automaticamente** — SLA vencido primeiro, depois maior prioridade e menor tempo restante;
- **SLA de primeira resposta e de resolução** por prioridade, com prazos configuráveis;
- **Relógio de resolução que pausa** enquanto o chamado aguarda o solicitante ou um terceiro;
- **Status do fluxo real de suporte** — novo, em atendimento, aguardando solicitante, aguardando terceiro, resolvido, fechado e cancelado;
- **Histórico completo** de cada chamado, com respostas, notas internas e diagnósticos;
- **Indicadores** de abertos, vencidos, em risco, resolvidos hoje, cumprimento de SLA e tempo médio;
- **Busca e filtros** por status, prioridade, categoria, responsável e risco;
- **Relatório em Markdown, exportação em CSV, resumo copiável e backup completo em JSON** com importação;
- **Exemplo fictício** para conhecer a ferramenta sem cadastrar dados reais;
- Tema claro e escuro, interface responsiva e dados salvos localmente no navegador.

## 03 · Como funciona, parte por parte

1. **O chamado entra** com solicitante, categoria e descrição do sintoma.
2. **Impacto e urgência definem a prioridade** — de Crítica a Baixa — pela matriz clássica de suporte.
3. **A fila se reorganiza sozinha**: quem está vencido sobe, quem está em risco aparece em seguida.
4. **O atendimento é registrado**: iniciar marca a primeira resposta; cada diagnóstico e resposta entra no histórico com data e hora.
5. **Esperas pausam o prazo** de resolução, para o SLA medir o tempo de trabalho, não o tempo de espera de terceiros.
6. **Ao resolver**, o chamado alimenta os indicadores de cumprimento de SLA e tempo médio.
7. **O relatório sai pronto** para compartilhar com a equipe ou guardar como evidência do plantão.

### Prazos padrão de SLA

| Prioridade | Primeira resposta | Resolução |
| --- | ---: | ---: |
| 1 — Crítica | 30 min | 4 h |
| 2 — Alta | 2 h | 8 h |
| 3 — Média | 8 h | 24 h |
| 4 — Baixa | 24 h | 72 h |

Os prazos contam em horas corridas e podem ser ajustados na própria interface.

## 04 · Meu papel

Idealizei o projeto a partir da rotina de suporte técnico: triagem por impacto e urgência, controle de prazo e registro do que foi feito. Defini as regras da fila, os status, o comportamento do SLA durante esperas e os indicadores que fazem sentido para quem está no plantão.

O projeto complementa o restante do meu portfólio de infraestrutura: configurar a rede, diagnosticar a conectividade, monitorar serviços, analisar registros — e organizar as pessoas que pedem ajuda quando algo para.

## 05 · Limites honestos

- Os dados ficam **somente neste navegador**. Trocar de aparelho ou limpar os dados do navegador apaga a fila; por isso existe o backup em JSON.
- É uma ferramenta **para uma pessoa ou estação de trabalho**: não há login, permissões nem sincronização entre atendentes.
- O SLA usa **horas corridas**, sem calendário de horário comercial ou feriados.
- Não registre senhas, chaves ou dados pessoais desnecessários no histórico dos chamados.

Esses limites são intencionais nesta versão: ela prova a regra de negócio da fila sem fingir ser uma central multiusuário.

## Tecnologias utilizadas

| Tecnologia | Aplicação |
| --- | --- |
| HTML5 | Estrutura da interface |
| CSS3 | Identidade visual vinho e dourado, temas e responsividade |
| JavaScript | Fila, SLA, histórico, indicadores, relatórios e persistência local |
| localStorage | Armazenamento dos chamados no navegador |
| Git e GitHub | Controle de versão e organização do código |

Sem frameworks e sem etapa de build: `index.html`, `style.css` e `script.js` separados, cada arquivo com sua responsabilidade.

## Estrutura do projeto

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html` | Estrutura e conteúdo da interface |
| `style.css` | Estilização, temas e adaptação ao celular |
| `script.js` | Núcleo de chamados/SLA e comportamento da interface |
| `tests/chamados.test.mjs` | Testes automatizados do núcleo |
| `assets/previa.svg` | Faixa de apresentação do projeto |
| `README.md` | Documentação e case do projeto |

## Testes

Os testes automatizados foram executados com sucesso: **16 verificações aprovadas**, cobrindo a matriz de prioridade, validação do cadastro, primeira resposta, pausa do SLA em espera, classificação de vencido/risco/dentro, ordenação da fila, resolver/fechar/reabrir, indicadores, formatação de duração, CSV, relatório Markdown e importação de backup válido e inválido.

```bash
node tests/chamados.test.mjs
```

## Desenvolvedora

**Isabelly Santos**

Técnica em Redes de Computadores e fundadora do TIABC Vagas, com interesse em infraestrutura, Segurança da Informação, Cloud Computing e Ciência de Dados.

[LinkedIn](https://www.linkedin.com/in/isabellysvantos) · [GitHub](https://github.com/isabellyyvitoria)

---

Projeto independente desenvolvido por Isabelly Santos.
