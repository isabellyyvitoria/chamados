# Fila Viva

![Fila Viva — Organizador de Chamados](assets/previa.svg)

**Organizador de chamados e acompanhamento de SLA**

## Demonstração

▶ [Acessar o Fila Viva](https://isabellyyvitoria.github.io/chamados/)

## Contexto

Em equipes de suporte técnico, organizar solicitações, definir prioridades e acompanhar prazos são atividades importantes para manter a qualidade do atendimento. Sem um controle centralizado, chamados urgentes podem passar despercebidos e históricos podem se perder.

## Objetivo

Desenvolver uma aplicação para organizar chamados de suporte, estruturar a fila de atendimento e acompanhar indicadores relacionados aos prazos de serviço.

## Solução desenvolvida

O Fila Viva organiza solicitações com base em impacto, urgência e SLA, permitindo acompanhar o ciclo de atendimento desde a abertura até a resolução.

## Funcionalidades

- Cadastro de chamados.
- Classificação por impacto e urgência.
- Definição de prioridades.
- Organização automática da fila.
- Controle de SLA de primeira resposta e resolução.
- Pausa do prazo durante períodos de espera.
- Histórico de respostas, diagnósticos e notas internas.
- Acompanhamento de status.
- Indicadores de atendimento.
- Busca e filtros.
- Exportação de relatórios em Markdown e CSV.
- Backup e importação em JSON.

## Decisões técnicas

A aplicação utiliza regras de negócio para organizar a fila, calcular prazos e acompanhar o histórico. O relógio de resolução considera os períodos em que o chamado aguarda uma resposta externa.

## Tecnologias

- HTML5
- CSS3
- JavaScript
- LocalStorage
- Git e GitHub

## Testes

16 verificações automatizadas aprovadas, cobrindo a matriz de prioridade, validação do cadastro, primeira resposta, pausa do SLA em espera, classificação de vencido, risco e dentro do prazo, ordenação da fila, resolução, fechamento e reabertura, indicadores, formatação de duração, CSV, relatório Markdown e importação de backup válido e inválido.

```bash
node tests/chamados.test.mjs
```

## Limitações

Os dados ficam armazenados no navegador. A aplicação não possui autenticação, permissões ou sincronização entre diferentes atendentes. Os prazos são calculados em horas corridas.

## Resultado

Uma ferramenta de organização de suporte técnico que demonstra a aplicação de conceitos de priorização, acompanhamento de SLA, registro de atendimentos e indicadores operacionais.

## Repositório

[https://github.com/isabellyyvitoria/chamados](https://github.com/isabellyyvitoria/chamados)

## Estrutura

```text
chamados/
├── index.html
├── style.css
├── script.js
├── assets/
│   └── previa.svg
└── tests/
    └── chamados.test.mjs
```

## Desenvolvedora

Isabelly Santos — técnica em Redes de Computadores e fundadora do TIABC Vagas.

[LinkedIn](https://www.linkedin.com/in/isabellysvantos) · [GitHub](https://github.com/isabellyyvitoria)
