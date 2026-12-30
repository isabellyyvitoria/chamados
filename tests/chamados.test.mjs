import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  prioridadeDaMatriz, criarChamado, aplicarStatus, adicionarComentario,
  tempoEfetivoMs, avaliarSla, ordenarFila, resumir, formatarDuracao,
  chamadosCsv, relatorioMarkdown, validarBackup
} = require("../script.js");

const H = 60 * 60 * 1000;
const t0 = Date.UTC(2026, 11, 29, 12, 0, 0);
let total = 0;
function verificar(nome, fn) {
  fn();
  total += 1;
  console.log(`ok ${total} - ${nome}`);
}

verificar("matriz impacto x urgência define prioridade", () => {
  assert.equal(prioridadeDaMatriz(3, 3), 1);
  assert.equal(prioridadeDaMatriz(3, 2), 2);
  assert.equal(prioridadeDaMatriz(2, 2), 3);
  assert.equal(prioridadeDaMatriz(1, 1), 4);
});

verificar("criação valida título e solicitante", () => {
  assert.throws(() => criarChamado({ titulo: "", solicitante: "Ana" }), /título/);
  assert.throws(() => criarChamado({ titulo: "Rede caiu", solicitante: "" }), /solicitou/);
});

const critico = criarChamado(
  { titulo: "Internet caiu", solicitante: "Marina", setor: "Administrativo", categoria: "Rede e internet", impacto: 3, urgencia: 3 },
  { agora: t0, codigo: "CH-0001", id: "a" }
);
verificar("chamado nasce novo, com código e histórico", () => {
  assert.equal(critico.status, "novo");
  assert.equal(critico.prioridade, 1);
  assert.equal(critico.historico.length, 1);
});

verificar("iniciar atendimento registra primeira resposta", () => {
  aplicarStatus(critico, "atendimento", t0 + 20 * 60000);
  assert.equal(critico.primeiraRespostaEm, t0 + 20 * 60000);
  assert.match(critico.historico.at(-1).titulo, /Em atendimento/);
});

verificar("resposta ao solicitante também conta como primeira resposta", () => {
  const c = criarChamado({ titulo: "E-mail parado", solicitante: "João" }, { agora: t0, codigo: "CH-0002", id: "b" });
  adicionarComentario(c, "resposta", "Estamos verificando a caixa postal.", t0 + H);
  assert.equal(c.primeiraRespostaEm, t0 + H);
});

verificar("espera pausa o tempo efetivo de resolução", () => {
  const c = criarChamado({ titulo: "Acesso", solicitante: "Ana", prioridade: 3 }, { agora: t0, codigo: "CH-0003", id: "c" });
  aplicarStatus(c, "atendimento", t0 + H);
  aplicarStatus(c, "aguardando_solicitante", t0 + 2 * H);
  aplicarStatus(c, "atendimento", t0 + 12 * H);
  assert.equal(tempoEfetivoMs(c, t0 + 13 * H), 3 * H);
});

verificar("SLA vencido, em risco e dentro são classificados", () => {
  const vencido = criarChamado({ titulo: "Servidor fora", solicitante: "Leo", prioridade: 1 }, { agora: t0, codigo: "CH-0004", id: "d" });
  assert.equal(avaliarSla(vencido, undefined, t0 + 5 * H).geral, "vencido");
  const risco = criarChamado({ titulo: "Lentidão", solicitante: "Leo", prioridade: 2 }, { agora: t0, codigo: "CH-0005", id: "e" });
  aplicarStatus(risco, "atendimento", t0 + 30 * 60000);
  assert.equal(avaliarSla(risco, undefined, t0 + 7 * H).geral, "risco");
  const dentro = criarChamado({ titulo: "Troca de mouse", solicitante: "Leo", prioridade: 4 }, { agora: t0, codigo: "CH-0006", id: "f" });
  aplicarStatus(dentro, "atendimento", t0 + H);
  assert.equal(avaliarSla(dentro, undefined, t0 + 2 * H).geral, "dentro");
});

verificar("fila coloca vencido antes de prioridade menor", () => {
  const baixaVencida = criarChamado({ titulo: "Antigo", solicitante: "A", prioridade: 4 }, { agora: t0 - 100 * H, codigo: "CH-0007", id: "g" });
  const altaNova = criarChamado({ titulo: "Novo", solicitante: "B", prioridade: 2 }, { agora: t0, codigo: "CH-0008", id: "h" });
  aplicarStatus(altaNova, "atendimento", t0 + 60000);
  const fila = ordenarFila([altaNova, baixaVencida], undefined, t0 + H);
  assert.equal(fila[0].id, "g");
});

verificar("resolver, fechar e reabrir atualizam os tempos", () => {
  const c = criarChamado({ titulo: "Impressora", solicitante: "Ana", prioridade: 3 }, { agora: t0, codigo: "CH-0009", id: "i" });
  aplicarStatus(c, "atendimento", t0 + H);
  aplicarStatus(c, "resolvido", t0 + 4 * H);
  assert.equal(c.resolvidoEm, t0 + 4 * H);
  aplicarStatus(c, "fechado", t0 + 5 * H);
  assert.equal(c.fechadoEm, t0 + 5 * H);
  aplicarStatus(c, "atendimento", t0 + 6 * H);
  assert.equal(c.resolvidoEm, null);
  assert.equal(c.fechadoEm, null);
});

verificar("resumo conta abertos, vencidos, hoje, SLA e média", () => {
  const aberto = criarChamado({ titulo: "Rede", solicitante: "A", prioridade: 1 }, { agora: t0 - 10 * H, codigo: "CH-0010", id: "j" });
  const resolvido = criarChamado({ titulo: "Mouse", solicitante: "B", prioridade: 4 }, { agora: t0 - 3 * H, codigo: "CH-0011", id: "k" });
  aplicarStatus(resolvido, "atendimento", t0 - 2 * H);
  aplicarStatus(resolvido, "resolvido", t0 - H);
  const resumo = resumir([aberto, resolvido], undefined, t0);
  assert.equal(resumo.abertos, 1);
  assert.equal(resumo.vencidos, 1);
  assert.equal(resumo.resolvidosHoje, 1);
  assert.equal(resumo.cumprimentoSla, 100);
  assert.equal(resumo.tempoMedioMs, 2 * H);
});

verificar("duração é formatada em minutos, horas e dias", () => {
  assert.equal(formatarDuracao(30 * 60000), "30 min");
  assert.equal(formatarDuracao(2.5 * H), "2 h 30 min");
  assert.equal(formatarDuracao(50 * H), "2 d 2 h");
  assert.equal(formatarDuracao(null), "—");
});

verificar("CSV escapa separadores e aspas", () => {
  const c = criarChamado({ titulo: 'Erro; "grave"', solicitante: "Ana", prioridade: 2 }, { agora: t0, codigo: "CH-0012", id: "l" });
  const csv = chamadosCsv([c], undefined, t0 + H);
  assert.match(csv, /"Erro; ""grave"""/);
  assert.match(csv, /^Código;Título;/);
});

verificar("relatório Markdown traz indicadores e tabela", () => {
  const md = relatorioMarkdown([critico], undefined, t0 + H);
  assert.match(md, /# Relatório de chamados/);
  assert.match(md, /CH-0001/);
  assert.match(md, /Internet caiu/);
});

verificar("backup válido é importado e próximo código é preservado", () => {
  const backup = validarBackup({
    chamados: [critico],
    politicas: { 1: { resposta: 1, resolucao: 6 } },
    proximoNumero: 20
  });
  assert.equal(backup.chamados[0].codigo, "CH-0001");
  assert.equal(backup.politicas[1].resolucao, 6);
  assert.equal(backup.proximoNumero, 20);
});

verificar("backup inválido é recusado com explicação", () => {
  assert.throws(() => validarBackup({ chamados: [{ titulo: "Sem data" }] }), /incompleto/);
  assert.throws(() => validarBackup({}), /lista de chamados/);
});

verificar("comentário vazio não entra no histórico", () => {
  assert.throws(() => adicionarComentario(critico, "nota", "   "), /Escreva/);
});

console.log(`\n${total} verificações aprovadas.`);
