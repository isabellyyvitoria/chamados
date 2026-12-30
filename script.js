"use strict";

/* Fila Viva — núcleo de chamados + interface.
   Os dados ficam no navegador; nenhuma informação é enviada para servidor. */

const STATUS = {
  novo: "Novo",
  atendimento: "Em atendimento",
  aguardando_solicitante: "Aguardando solicitante",
  aguardando_terceiro: "Aguardando terceiro",
  resolvido: "Resolvido",
  fechado: "Fechado",
  cancelado: "Cancelado"
};
const STATUS_ESPERA = ["aguardando_solicitante", "aguardando_terceiro"];
const STATUS_ENCERRADOS = ["resolvido", "fechado", "cancelado"];
const PRIORIDADES = { 1: "Crítica", 2: "Alta", 3: "Média", 4: "Baixa" };
const CATEGORIAS = ["Rede e internet", "Computador", "Impressora", "Conta e acesso", "E-mail", "Sistema / aplicativo", "Telefone", "Segurança", "Outro"];
const POLITICAS_PADRAO = {
  1: { resposta: 0.5, resolucao: 4 },
  2: { resposta: 2, resolucao: 8 },
  3: { resposta: 8, resolucao: 24 },
  4: { resposta: 24, resolucao: 72 }
};
const HORA = 60 * 60 * 1000;
const CHAVE_DADOS = "fila-viva-dados-v1";
const CHAVE_TEMA = "fila-viva-tema";

function prioridadeDaMatriz(impacto, urgencia) {
  const soma = Number(impacto) + Number(urgencia);
  if (soma >= 6) return 1;
  if (soma === 5) return 2;
  if (soma === 4) return 3;
  return 4;
}

function textoLimpo(valor, limite = 500) {
  return String(valor ?? "").trim().slice(0, limite);
}

function criarChamado(dados, opcoes = {}) {
  const agora = opcoes.agora ?? Date.now();
  const titulo = textoLimpo(dados.titulo, 120);
  const solicitante = textoLimpo(dados.solicitante, 80);
  if (!titulo) throw new Error("Informe o título do chamado.");
  if (!solicitante) throw new Error("Informe quem solicitou o atendimento.");
  const impacto = [1, 2, 3].includes(Number(dados.impacto)) ? Number(dados.impacto) : 2;
  const urgencia = [1, 2, 3].includes(Number(dados.urgencia)) ? Number(dados.urgencia) : 2;
  const prioridade = [1, 2, 3, 4].includes(Number(dados.prioridade))
    ? Number(dados.prioridade)
    : prioridadeDaMatriz(impacto, urgencia);
  const status = STATUS[dados.status] ? dados.status : "novo";
  const chamado = {
    id: opcoes.id || `ch-${agora}-${Math.random().toString(36).slice(2, 8)}`,
    codigo: opcoes.codigo || "CH-0001",
    titulo,
    solicitante,
    setor: textoLimpo(dados.setor, 80),
    categoria: CATEGORIAS.includes(dados.categoria) ? dados.categoria : "Outro",
    canal: textoLimpo(dados.canal, 40) || "Presencial",
    responsavel: textoLimpo(dados.responsavel, 80),
    descricao: textoLimpo(dados.descricao, 2000),
    impacto,
    urgencia,
    prioridade,
    status,
    criadoEm: agora,
    primeiraRespostaEm: null,
    resolvidoEm: null,
    fechadoEm: null,
    esperaDesde: STATUS_ESPERA.includes(status) ? agora : null,
    tempoEsperaMs: 0,
    historico: [{ em: agora, tipo: "criacao", titulo: "Chamado criado", texto: `Registrado pelo canal ${textoLimpo(dados.canal, 40) || "Presencial"}.` }]
  };
  if (status === "atendimento") chamado.primeiraRespostaEm = agora;
  if (status === "resolvido" || status === "fechado") chamado.resolvidoEm = agora;
  if (status === "fechado" || status === "cancelado") chamado.fechadoEm = agora;
  return chamado;
}

function registrar(chamado, tipo, titulo, texto, agora = Date.now()) {
  chamado.historico.push({ em: agora, tipo, titulo, texto: textoLimpo(texto, 2000) });
  chamado.historico.sort((a, b) => a.em - b.em);
  return chamado;
}

function aplicarStatus(chamado, novoStatus, agora = Date.now(), observacao = "") {
  if (!STATUS[novoStatus]) throw new Error("Status inválido.");
  const anterior = chamado.status;
  if (anterior === novoStatus) return chamado;

  if (STATUS_ESPERA.includes(anterior) && chamado.esperaDesde) {
    chamado.tempoEsperaMs += Math.max(0, agora - chamado.esperaDesde);
    chamado.esperaDesde = null;
  }
  if (STATUS_ESPERA.includes(novoStatus)) chamado.esperaDesde = agora;
  if (novoStatus === "atendimento" && !chamado.primeiraRespostaEm) chamado.primeiraRespostaEm = agora;
  if (novoStatus === "resolvido") {
    chamado.resolvidoEm = agora;
    chamado.fechadoEm = null;
  }
  if (novoStatus === "fechado") {
    if (!chamado.resolvidoEm) chamado.resolvidoEm = agora;
    chamado.fechadoEm = agora;
  }
  if (novoStatus === "cancelado") chamado.fechadoEm = agora;
  if (["novo", "atendimento", ...STATUS_ESPERA].includes(novoStatus) && STATUS_ENCERRADOS.includes(anterior)) {
    chamado.resolvidoEm = null;
    chamado.fechadoEm = null;
  }
  chamado.status = novoStatus;
  registrar(
    chamado,
    "status",
    `Status: ${STATUS[anterior]} → ${STATUS[novoStatus]}`,
    observacao || (STATUS_ESPERA.includes(novoStatus)
      ? "Relógio de resolução pausado durante a espera."
      : STATUS_ESPERA.includes(anterior)
        ? "Relógio de resolução retomado."
        : ""),
    agora
  );
  return chamado;
}

function adicionarComentario(chamado, tipo, texto, agora = Date.now()) {
  const conteudo = textoLimpo(texto, 2000);
  if (!conteudo) throw new Error("Escreva o registro antes de salvar.");
  const titulos = { resposta: "Resposta ao solicitante", nota: "Nota interna", diagnostico: "Diagnóstico / procedimento" };
  if (tipo === "resposta" && !chamado.primeiraRespostaEm) chamado.primeiraRespostaEm = agora;
  registrar(chamado, tipo, titulos[tipo] || "Registro", conteudo, agora);
  return chamado;
}

function tempoEfetivoMs(chamado, agora = Date.now()) {
  const fim = chamado.resolvidoEm || chamado.fechadoEm || agora;
  let espera = chamado.tempoEsperaMs || 0;
  if (chamado.esperaDesde && !chamado.resolvidoEm) espera += Math.max(0, agora - chamado.esperaDesde);
  return Math.max(0, fim - chamado.criadoEm - espera);
}

function avaliarPrazo(decorridoMs, limiteHoras, concluido) {
  const limiteMs = Number(limiteHoras) * HORA;
  const percentual = limiteMs > 0 ? (decorridoMs / limiteMs) * 100 : 100;
  let estado = "dentro";
  if (decorridoMs > limiteMs) estado = concluido ? "violado" : "vencido";
  else if (!concluido && percentual >= 75) estado = "risco";
  else if (concluido) estado = "cumprido";
  return { limiteMs, decorridoMs, restanteMs: limiteMs - decorridoMs, percentual, estado };
}

function avaliarSla(chamado, politicas = POLITICAS_PADRAO, agora = Date.now()) {
  const politica = politicas[chamado.prioridade] || POLITICAS_PADRAO[3];
  const encerrado = STATUS_ENCERRADOS.includes(chamado.status);
  const respostaDecorrida = (chamado.primeiraRespostaEm || (encerrado ? chamado.resolvidoEm || chamado.fechadoEm : agora)) - chamado.criadoEm;
  const resposta = avaliarPrazo(Math.max(0, respostaDecorrida), politica.resposta, Boolean(chamado.primeiraRespostaEm || encerrado));
  const resolucao = avaliarPrazo(tempoEfetivoMs(chamado, agora), politica.resolucao, Boolean(chamado.resolvidoEm));
  let geral = "dentro";
  if (!encerrado && (resposta.estado === "vencido" || resolucao.estado === "vencido")) geral = "vencido";
  else if (!encerrado && (resposta.estado === "risco" || resolucao.estado === "risco")) geral = "risco";
  else if (encerrado) geral = resolucao.estado === "violado" || resposta.estado === "violado" ? "violado" : "cumprido";
  return { politica, resposta, resolucao, geral, pausado: STATUS_ESPERA.includes(chamado.status) };
}

function ordenarFila(chamados, politicas = POLITICAS_PADRAO, agora = Date.now()) {
  const pesoEstado = { vencido: 0, risco: 1, dentro: 2, cumprido: 3, violado: 3 };
  return [...chamados].sort((a, b) => {
    const aEnc = STATUS_ENCERRADOS.includes(a.status);
    const bEnc = STATUS_ENCERRADOS.includes(b.status);
    if (aEnc !== bEnc) return aEnc ? 1 : -1;
    if (aEnc && bEnc) return (b.resolvidoEm || b.fechadoEm || 0) - (a.resolvidoEm || a.fechadoEm || 0);
    const slaA = avaliarSla(a, politicas, agora);
    const slaB = avaliarSla(b, politicas, agora);
    if (pesoEstado[slaA.geral] !== pesoEstado[slaB.geral]) return pesoEstado[slaA.geral] - pesoEstado[slaB.geral];
    if (a.prioridade !== b.prioridade) return a.prioridade - b.prioridade;
    if (slaA.pausado !== slaB.pausado) return slaA.pausado ? 1 : -1;
    if (slaA.resolucao.restanteMs !== slaB.resolucao.restanteMs) return slaA.resolucao.restanteMs - slaB.resolucao.restanteMs;
    return a.criadoEm - b.criadoEm;
  });
}

function resumir(chamados, politicas = POLITICAS_PADRAO, agora = Date.now()) {
  const abertos = chamados.filter((c) => !STATUS_ENCERRADOS.includes(c.status));
  const concluidos = chamados.filter((c) => ["resolvido", "fechado"].includes(c.status) && c.resolvidoEm);
  const inicioHoje = new Date(agora); inicioHoje.setHours(0, 0, 0, 0);
  const cumpridos = concluidos.filter((c) => avaliarSla(c, politicas, agora).geral === "cumprido").length;
  return {
    total: chamados.length,
    abertos: abertos.length,
    vencidos: abertos.filter((c) => avaliarSla(c, politicas, agora).geral === "vencido").length,
    risco: abertos.filter((c) => avaliarSla(c, politicas, agora).geral === "risco").length,
    resolvidosHoje: concluidos.filter((c) => c.resolvidoEm >= inicioHoje.getTime()).length,
    cumprimentoSla: concluidos.length ? Math.round((cumpridos / concluidos.length) * 100) : null,
    tempoMedioMs: concluidos.length
      ? concluidos.reduce((soma, c) => soma + tempoEfetivoMs(c, agora), 0) / concluidos.length
      : null
  };
}

function formatarDuracao(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return "—";
  const sinal = ms < 0 ? "−" : "";
  const minutos = Math.round(Math.abs(ms) / 60000);
  if (minutos < 60) return `${sinal}${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas < 48) return `${sinal}${horas} h${resto ? ` ${String(resto).padStart(2, "0")} min` : ""}`;
  const dias = Math.floor(horas / 24);
  return `${sinal}${dias} d ${horas % 24} h`;
}

function escaparCsv(valor) {
  const texto = String(valor ?? "");
  return /[;"\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

function chamadosCsv(chamados, politicas = POLITICAS_PADRAO, agora = Date.now()) {
  const cabecalho = ["Código", "Título", "Solicitante", "Setor", "Categoria", "Prioridade", "Status", "Responsável", "Criado em", "Primeira resposta", "Resolvido em", "Tempo efetivo", "SLA"];
  const linhas = ordenarFila(chamados, politicas, agora).map((c) => {
    const sla = avaliarSla(c, politicas, agora);
    return [c.codigo, c.titulo, c.solicitante, c.setor, c.categoria, PRIORIDADES[c.prioridade], STATUS[c.status], c.responsavel,
      new Date(c.criadoEm).toISOString(), c.primeiraRespostaEm ? new Date(c.primeiraRespostaEm).toISOString() : "",
      c.resolvidoEm ? new Date(c.resolvidoEm).toISOString() : "", formatarDuracao(tempoEfetivoMs(c, agora)), sla.geral]
      .map(escaparCsv).join(";");
  });
  return [cabecalho.join(";"), ...linhas].join("\n");
}

function relatorioMarkdown(chamados, politicas = POLITICAS_PADRAO, agora = Date.now()) {
  const resumo = resumir(chamados, politicas, agora);
  const linhas = ordenarFila(chamados, politicas, agora).map((c) => {
    const sla = avaliarSla(c, politicas, agora);
    const prazo = STATUS_ENCERRADOS.includes(c.status)
      ? sla.geral
      : sla.pausado ? "pausado em espera" : `${formatarDuracao(sla.resolucao.restanteMs)} restantes`;
    return `| ${c.codigo} | ${c.titulo.replaceAll("|", "\\|")} | ${PRIORIDADES[c.prioridade]} | ${STATUS[c.status]} | ${c.responsavel || "—"} | ${prazo} |`;
  });
  return [
    "# Relatório de chamados — Fila Viva",
    "",
    `Gerado em ${new Date(agora).toLocaleString("pt-BR")}.`,
    "",
    `- Chamados no relatório: ${resumo.total}`,
    `- Abertos: ${resumo.abertos}`,
    `- SLA vencido: ${resumo.vencidos}`,
    `- Em risco: ${resumo.risco}`,
    `- Resolvidos hoje: ${resumo.resolvidosHoje}`,
    `- Cumprimento de SLA: ${resumo.cumprimentoSla === null ? "sem concluídos" : `${resumo.cumprimentoSla}%`}`,
    `- Tempo médio de resolução: ${formatarDuracao(resumo.tempoMedioMs)}`,
    "",
    "| Código | Título | Prioridade | Status | Responsável | Prazo / SLA |",
    "| --- | --- | --- | --- | --- | --- |",
    ...(linhas.length ? linhas : ["| — | Nenhum chamado | — | — | — | — |"]),
    "",
    "Prazos em horas corridas; esperas registradas pausam o relógio de resolução."
  ].join("\n");
}

function validarBackup(dados) {
  const lista = Array.isArray(dados) ? dados : dados?.chamados;
  if (!Array.isArray(lista)) throw new Error("Arquivo inválido: lista de chamados não encontrada.");
  const chamados = lista.map((item, indice) => {
    if (!item || typeof item !== "object" || !textoLimpo(item.titulo) || !Number.isFinite(item.criadoEm)) {
      throw new Error(`Chamado ${indice + 1} do backup está incompleto.`);
    }
    return {
      ...criarChamado({
        titulo: item.titulo, solicitante: item.solicitante || "Não informado", setor: item.setor,
        categoria: item.categoria, canal: item.canal, responsavel: item.responsavel,
        descricao: item.descricao, impacto: item.impacto, urgencia: item.urgencia,
        prioridade: item.prioridade, status: item.status
      }, { agora: item.criadoEm, id: textoLimpo(item.id, 80) || `importado-${indice + 1}`, codigo: textoLimpo(item.codigo, 30) || `CH-${String(indice + 1).padStart(4, "0")}` }),
      primeiraRespostaEm: Number.isFinite(item.primeiraRespostaEm) ? item.primeiraRespostaEm : null,
      resolvidoEm: Number.isFinite(item.resolvidoEm) ? item.resolvidoEm : null,
      fechadoEm: Number.isFinite(item.fechadoEm) ? item.fechadoEm : null,
      esperaDesde: Number.isFinite(item.esperaDesde) ? item.esperaDesde : null,
      tempoEsperaMs: Number.isFinite(item.tempoEsperaMs) ? Math.max(0, item.tempoEsperaMs) : 0,
      historico: Array.isArray(item.historico) && item.historico.length
        ? item.historico.filter((h) => h && Number.isFinite(h.em)).map((h) => ({
            em: h.em, tipo: textoLimpo(h.tipo, 40) || "registro",
            titulo: textoLimpo(h.titulo, 140) || "Registro", texto: textoLimpo(h.texto, 2000)
          }))
        : [{ em: item.criadoEm, tipo: "criacao", titulo: "Chamado importado", texto: "" }]
    };
  });
  const politicas = structuredClone(POLITICAS_PADRAO);
  if (dados?.politicas) {
    for (const prioridade of [1, 2, 3, 4]) {
      const p = dados.politicas[prioridade];
      if (p && Number(p.resposta) > 0 && Number(p.resolucao) > 0) {
        politicas[prioridade] = { resposta: Number(p.resposta), resolucao: Number(p.resolucao) };
      }
    }
  }
  const maiorCodigo = chamados.reduce((maior, c) => {
    const numero = Number(String(c.codigo).replace(/\D/g, ""));
    return Number.isFinite(numero) ? Math.max(maior, numero) : maior;
  }, 0);
  return { chamados, politicas, proximoNumero: Math.max(Number(dados?.proximoNumero) || 1, maiorCodigo + 1) };
}

const NucleoFilaViva = {
  STATUS, PRIORIDADES, CATEGORIAS, POLITICAS_PADRAO, prioridadeDaMatriz, criarChamado,
  aplicarStatus, adicionarComentario, tempoEfetivoMs, avaliarSla, ordenarFila, resumir,
  formatarDuracao, chamadosCsv, relatorioMarkdown, validarBackup
};
if (typeof module !== "undefined" && module.exports) module.exports = NucleoFilaViva;

/* ---------------- Interface ---------------- */
if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  let estado = { chamados: [], politicas: structuredClone(POLITICAS_PADRAO), proximoNumero: 1 };
  let selecionadoId = null;

  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_DADOS) || "null");
    if (salvo) estado = validarBackup(salvo);
  } catch { /* começa vazio se o armazenamento estiver inválido */ }

  const temaSalvo = localStorage.getItem(CHAVE_TEMA);
  if (temaSalvo) document.documentElement.dataset.tema = temaSalvo;
  else if (matchMedia("(prefers-color-scheme: dark)").matches) document.documentElement.dataset.tema = "escuro";

  function salvar() {
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(estado));
  }
  function escaparHtml(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function formatarData(ms) {
    return ms ? new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
  }
  function aviso(texto) { $("aviso").textContent = texto; }
  function baixar(nome, conteudo, tipo) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const link = document.createElement("a");
    link.href = url; link.download = nome; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function opcoes(select, valores, rotulos = {}) {
    const atual = select.value;
    const primeira = select.querySelector("option")?.outerHTML || "";
    select.innerHTML = primeira + valores.map((v) => `<option value="${escaparHtml(v)}">${escaparHtml(rotulos[v] || v)}</option>`).join("");
    if ([...select.options].some((o) => o.value === atual)) select.value = atual;
  }
  function preencherOpcoesFixas() {
    opcoes($("filtro-status"), Object.keys(STATUS), STATUS);
    opcoes($("filtro-prioridade"), Object.keys(PRIORIDADES), PRIORIDADES);
    opcoes($("filtro-categoria"), CATEGORIAS);
    $("campo-categoria").innerHTML = CATEGORIAS.map((c) => `<option>${escaparHtml(c)}</option>`).join("");
    $("campo-status").innerHTML = Object.entries(STATUS).map(([v, r]) => `<option value="${v}">${r}</option>`).join("");
    $("campo-prioridade").innerHTML = Object.entries(PRIORIDADES).map(([v, r]) => `<option value="${v}">${v} — ${r}</option>`).join("");
  }
  function chamadosFiltrados() {
    const busca = $("filtro-busca").value.trim().toLowerCase();
    return estado.chamados.filter((c) => {
      if (!$("filtro-encerrados").checked && STATUS_ENCERRADOS.includes(c.status)) return false;
      if ($("filtro-status").value && c.status !== $("filtro-status").value) return false;
      if ($("filtro-prioridade").value && c.prioridade !== Number($("filtro-prioridade").value)) return false;
      if ($("filtro-categoria").value && c.categoria !== $("filtro-categoria").value) return false;
      if ($("filtro-responsavel").value && c.responsavel !== $("filtro-responsavel").value) return false;
      if ($("filtro-risco").checked && !["vencido", "risco"].includes(avaliarSla(c, estado.politicas).geral)) return false;
      if (busca) {
        const texto = [c.codigo, c.titulo, c.solicitante, c.setor, c.categoria, c.responsavel, c.descricao].join(" ").toLowerCase();
        if (!texto.includes(busca)) return false;
      }
      return true;
    });
  }
  function textoPrazo(chamado, sla) {
    if (STATUS_ENCERRADOS.includes(chamado.status)) return sla.geral === "cumprido" ? "Concluído dentro do SLA" : "Concluído fora do SLA";
    if (sla.pausado) return `Pausado em espera · restam ${formatarDuracao(sla.resolucao.restanteMs)}`;
    if (sla.geral === "vencido") return `SLA vencido há ${formatarDuracao(Math.abs(Math.min(sla.resolucao.restanteMs, sla.resposta.restanteMs)))}`;
    return `${formatarDuracao(sla.resolucao.restanteMs)} para resolver`;
  }
  function classePrazo(sla) {
    if (["vencido", "violado"].includes(sla.geral)) return "prazo-vencido";
    if (sla.geral === "risco") return "prazo-risco";
    return "prazo-ok";
  }

  function renderizar() {
    const agora = Date.now();
    const resumo = resumir(estado.chamados, estado.politicas, agora);
    $("ind-abertos").textContent = resumo.abertos;
    $("ind-vencidos").textContent = resumo.vencidos;
    $("ind-risco").textContent = resumo.risco;
    $("ind-hoje").textContent = resumo.resolvidosHoje;
    $("ind-sla").textContent = resumo.cumprimentoSla === null ? "—" : `${resumo.cumprimentoSla}%`;
    $("ind-media").textContent = formatarDuracao(resumo.tempoMedioMs);
    $("resumo-fila").textContent = estado.chamados.length
      ? `${resumo.abertos} aberto(s), ${resumo.vencidos} vencido(s) e ${resumo.risco} em risco.`
      : "Nenhum chamado cadastrado.";

    const responsaveis = [...new Set(estado.chamados.map((c) => c.responsavel).filter(Boolean))].sort();
    opcoes($("filtro-responsavel"), responsaveis);

    const lista = ordenarFila(chamadosFiltrados(), estado.politicas, agora);
    $("contador-fila").textContent = `${lista.length} exibido(s)`;
    $("fila-vazia").classList.toggle("oculto", lista.length > 0);
    $("lista-chamados").innerHTML = lista.map((c) => {
      const sla = avaliarSla(c, estado.politicas, agora);
      return `<button type="button" class="chamado p${c.prioridade} ${c.id === selecionadoId ? "selecionado" : ""}" data-id="${escaparHtml(c.id)}">
        <span class="chamado-topo"><span class="codigo">${escaparHtml(c.codigo)}</span><span class="etiqueta p${c.prioridade}">${PRIORIDADES[c.prioridade]}</span></span>
        <h3>${escaparHtml(c.titulo)}</h3>
        <span class="chamado-meta">${escaparHtml(c.solicitante)}${c.setor ? ` · ${escaparHtml(c.setor)}` : ""} · ${STATUS[c.status]}</span>
        <span class="chamado-prazo ${classePrazo(sla)}">${textoPrazo(c, sla)}</span>
      </button>`;
    }).join("");
    document.querySelectorAll(".chamado").forEach((botao) => botao.addEventListener("click", () => {
      selecionadoId = botao.dataset.id;
      renderizar();
      if (innerWidth < 821) document.querySelector(".detalhe").scrollIntoView({ behavior: "smooth" });
    }));
    renderizarDetalhe(agora);
    renderizarSla();
  }

  function renderizarDetalhe(agora = Date.now()) {
    const chamado = estado.chamados.find((c) => c.id === selecionadoId);
    $("detalhe-vazio").classList.toggle("oculto", Boolean(chamado));
    $("detalhe-conteudo").classList.toggle("oculto", !chamado);
    if (!chamado) return;
    const sla = avaliarSla(chamado, estado.politicas, agora);
    $("detalhe-codigo").textContent = chamado.codigo;
    $("detalhe-titulo").textContent = chamado.titulo;
    $("detalhe-meta").textContent = `${chamado.solicitante}${chamado.setor ? ` · ${chamado.setor}` : ""} · aberto em ${formatarData(chamado.criadoEm)} pelo canal ${chamado.canal}`;
    $("detalhe-etiquetas").innerHTML = [
      `<span class="etiqueta p${chamado.prioridade}">Prioridade ${chamado.prioridade} — ${PRIORIDADES[chamado.prioridade]}</span>`,
      `<span class="etiqueta">${STATUS[chamado.status]}</span>`,
      `<span class="etiqueta">${escaparHtml(chamado.categoria)}</span>`,
      `<span class="etiqueta">Responsável: ${escaparHtml(chamado.responsavel || "não definido")}</span>`,
      `<span class="etiqueta">Impacto ${chamado.impacto} · Urgência ${chamado.urgencia}</span>`
    ].join("");
    $("detalhe-descricao").textContent = chamado.descricao || "Sem descrição registrada.";

    const respostaLimite = estado.politicas[chamado.prioridade].resposta;
    const resolucaoLimite = estado.politicas[chamado.prioridade].resolucao;
    $("prazo-resposta").textContent = chamado.primeiraRespostaEm
      ? `Respondido em ${formatarDuracao(chamado.primeiraRespostaEm - chamado.criadoEm)}`
      : sla.resposta.restanteMs < 0 ? `Vencido há ${formatarDuracao(Math.abs(sla.resposta.restanteMs))}` : `${formatarDuracao(sla.resposta.restanteMs)} restantes`;
    $("prazo-resposta-info").textContent = `Meta: ${formatarDuracao(respostaLimite * HORA)} · ${sla.resposta.estado}`;
    $("prazo-resolucao").textContent = chamado.resolvidoEm
      ? `Resolvido em ${formatarDuracao(tempoEfetivoMs(chamado, agora))}`
      : sla.pausado ? "Pausado em espera" : sla.resolucao.restanteMs < 0 ? `Vencido há ${formatarDuracao(Math.abs(sla.resolucao.restanteMs))}` : `${formatarDuracao(sla.resolucao.restanteMs)} restantes`;
    $("prazo-resolucao-info").textContent = `Meta: ${formatarDuracao(resolucaoLimite * HORA)} · tempo efetivo ${formatarDuracao(tempoEfetivoMs(chamado, agora))} · ${sla.resolucao.estado}`;
    for (const [id, prazo] of [["barra-resposta", sla.resposta], ["barra-resolucao", sla.resolucao]]) {
      const barra = $(id);
      barra.style.width = `${Math.min(100, Math.max(0, prazo.percentual))}%`;
      barra.className = ["vencido", "violado"].includes(prazo.estado) ? "vencido" : prazo.estado === "risco" ? "risco" : "";
    }
    $("historico").innerHTML = [...chamado.historico].sort((a, b) => b.em - a.em).map((h) => `
      <li><time>${formatarData(h.em)}</time><strong>${escaparHtml(h.titulo)}</strong>${h.texto ? `<p>${escaparHtml(h.texto)}</p>` : ""}</li>`).join("");
  }

  function renderizarSla() {
    if (document.activeElement?.closest?.("#grade-sla")) return;
    $("grade-sla").innerHTML = [1, 2, 3, 4].map((p) => `
      <fieldset><legend>${p} — ${PRIORIDADES[p]}</legend>
        <label>Primeira resposta (h)<input type="number" min="0.1" step="0.5" value="${estado.politicas[p].resposta}" data-prioridade="${p}" data-campo="resposta"></label>
        <label>Resolução (h)<input type="number" min="0.5" step="0.5" value="${estado.politicas[p].resolucao}" data-prioridade="${p}" data-campo="resolucao"></label>
      </fieldset>`).join("");
  }

  function atualizarPrioridadeSugerida() {
    if ($("campo-prioridade-auto").checked) {
      $("campo-prioridade").value = prioridadeDaMatriz($("campo-impacto").value, $("campo-urgencia").value);
    }
    $("campo-prioridade").disabled = $("campo-prioridade-auto").checked;
  }
  function abrirFormulario(chamado = null) {
    $("erro-form").textContent = "";
    $("titulo-dialogo").textContent = chamado ? `Editar ${chamado.codigo}` : "Novo chamado";
    $("campo-id").value = chamado?.id || "";
    $("campo-titulo").value = chamado?.titulo || "";
    $("campo-solicitante").value = chamado?.solicitante || "";
    $("campo-setor").value = chamado?.setor || "";
    $("campo-categoria").value = chamado?.categoria || "Rede e internet";
    $("campo-canal").value = chamado?.canal || "Presencial";
    $("campo-responsavel").value = chamado?.responsavel || "";
    $("campo-status").value = chamado?.status || "novo";
    $("campo-impacto").value = chamado?.impacto || 2;
    $("campo-urgencia").value = chamado?.urgencia || 2;
    $("campo-prioridade-auto").checked = !chamado;
    $("campo-prioridade").value = chamado?.prioridade || prioridadeDaMatriz(2, 2);
    $("campo-descricao").value = chamado?.descricao || "";
    atualizarPrioridadeSugerida();
    $("dialogo-chamado").showModal();
    $("campo-titulo").focus();
  }

  $("botao-novo").addEventListener("click", () => abrirFormulario());
  $("fechar-dialogo").addEventListener("click", () => $("dialogo-chamado").close());
  $("cancelar-dialogo").addEventListener("click", () => $("dialogo-chamado").close());
  ["campo-impacto", "campo-urgencia", "campo-prioridade-auto"].forEach((id) => $(id).addEventListener("change", atualizarPrioridadeSugerida));

  $("form-chamado").addEventListener("submit", (evento) => {
    evento.preventDefault();
    const dados = {
      titulo: $("campo-titulo").value, solicitante: $("campo-solicitante").value, setor: $("campo-setor").value,
      categoria: $("campo-categoria").value, canal: $("campo-canal").value, responsavel: $("campo-responsavel").value,
      status: $("campo-status").value, impacto: $("campo-impacto").value, urgencia: $("campo-urgencia").value,
      prioridade: $("campo-prioridade").value, descricao: $("campo-descricao").value
    };
    try {
      const id = $("campo-id").value;
      if (id) {
        const chamado = estado.chamados.find((c) => c.id === id);
        if (!chamado) throw new Error("Chamado não encontrado.");
        const statusNovo = dados.status;
        Object.assign(chamado, {
          titulo: textoLimpo(dados.titulo, 120), solicitante: textoLimpo(dados.solicitante, 80),
          setor: textoLimpo(dados.setor, 80), categoria: dados.categoria, canal: dados.canal,
          responsavel: textoLimpo(dados.responsavel, 80), descricao: textoLimpo(dados.descricao, 2000),
          impacto: Number(dados.impacto), urgencia: Number(dados.urgencia), prioridade: Number(dados.prioridade)
        });
        if (!chamado.titulo || !chamado.solicitante) throw new Error("Título e solicitante são obrigatórios.");
        registrar(chamado, "edicao", "Dados do chamado atualizados", "");
        if (statusNovo !== chamado.status) aplicarStatus(chamado, statusNovo);
        selecionadoId = chamado.id;
        aviso(`${chamado.codigo} atualizado.`);
      } else {
        const codigo = `CH-${String(estado.proximoNumero).padStart(4, "0")}`;
        const chamado = criarChamado(dados, { codigo });
        estado.proximoNumero += 1;
        estado.chamados.push(chamado);
        selecionadoId = chamado.id;
        aviso(`${codigo} criado e colocado na fila.`);
      }
      salvar();
      $("dialogo-chamado").close();
      renderizar();
    } catch (erro) {
      $("erro-form").textContent = erro.message;
    }
  });

  $("botao-editar").addEventListener("click", () => {
    const chamado = estado.chamados.find((c) => c.id === selecionadoId);
    if (chamado) abrirFormulario(chamado);
  });
  $("botao-excluir").addEventListener("click", () => {
    const chamado = estado.chamados.find((c) => c.id === selecionadoId);
    if (!chamado || !confirm(`Excluir ${chamado.codigo} e todo o histórico?`)) return;
    estado.chamados = estado.chamados.filter((c) => c.id !== chamado.id);
    selecionadoId = null;
    salvar(); renderizar(); aviso(`${chamado.codigo} excluído.`);
  });

  document.querySelectorAll("[data-acao]").forEach((botao) => botao.addEventListener("click", () => {
    const chamado = estado.chamados.find((c) => c.id === selecionadoId);
    if (!chamado) return;
    const mapa = {
      iniciar: "atendimento", "aguardar-solicitante": "aguardando_solicitante",
      "aguardar-terceiro": "aguardando_terceiro", resolver: "resolvido", fechar: "fechado", reabrir: "atendimento"
    };
    aplicarStatus(chamado, mapa[botao.dataset.acao]);
    salvar(); renderizar();
    aviso(`${chamado.codigo}: ${STATUS[chamado.status]}.`);
  }));

  $("form-comentario").addEventListener("submit", (evento) => {
    evento.preventDefault();
    const chamado = estado.chamados.find((c) => c.id === selecionadoId);
    if (!chamado) return;
    try {
      adicionarComentario(chamado, $("comentario-tipo").value, $("comentario-texto").value);
      $("comentario-texto").value = "";
      salvar(); renderizar(); aviso("Registro adicionado ao histórico.");
    } catch (erro) { aviso(erro.message); }
  });

  ["filtro-busca", "filtro-status", "filtro-prioridade", "filtro-categoria", "filtro-responsavel", "filtro-risco", "filtro-encerrados"]
    .forEach((id) => $(id).addEventListener("input", renderizar));

  $("botao-exemplo").addEventListener("click", () => {
    if (estado.chamados.length && !confirm("Adicionar os chamados fictícios de exemplo à fila atual?")) return;
    const agora = Date.now();
    const exemplos = [
      { dados: { titulo: "Internet do escritório caiu", solicitante: "Marina (exemplo)", setor: "Administrativo", categoria: "Rede e internet", canal: "Telefone", responsavel: "Suporte", impacto: 3, urgencia: 3, descricao: "Nenhum computador do setor acessa a internet. Roteador com luz vermelha." }, criado: agora - 5 * HORA, status: "atendimento" },
      { dados: { titulo: "Impressora fiscal não imprime", solicitante: "Carlos (exemplo)", setor: "Vendas", categoria: "Impressora", canal: "Presencial", responsavel: "Suporte", impacto: 2, urgencia: 3, descricao: "Fila de impressão parada e erro de comunicação." }, criado: agora - 6 * HORA, status: "novo" },
      { dados: { titulo: "Acesso ao sistema aguardando liberação", solicitante: "Ana (exemplo)", setor: "Financeiro", categoria: "Conta e acesso", canal: "E-mail", responsavel: "Suporte", impacto: 1, urgencia: 2, descricao: "Gestor precisa confirmar o perfil de acesso." }, criado: agora - 30 * HORA, status: "aguardando_solicitante" },
      { dados: { titulo: "Mouse sem fio trocado", solicitante: "Paulo (exemplo)", setor: "Atendimento", categoria: "Computador", canal: "Mensagem", responsavel: "Suporte", impacto: 1, urgencia: 1, descricao: "Mouse não respondia mesmo com pilha nova." }, criado: agora - 3 * HORA, status: "resolvido" }
    ];
    for (const exemplo of exemplos) {
      const codigo = `CH-${String(estado.proximoNumero).padStart(4, "0")}`;
      estado.proximoNumero += 1;
      const chamado = criarChamado(exemplo.dados, { agora: exemplo.criado, codigo });
      if (exemplo.status === "atendimento") aplicarStatus(chamado, "atendimento", exemplo.criado + 10 * 60000);
      if (exemplo.status === "aguardando_solicitante") {
        aplicarStatus(chamado, "atendimento", exemplo.criado + 30 * 60000);
        aplicarStatus(chamado, "aguardando_solicitante", agora - 20 * HORA, "Aguardando confirmação do gestor.");
      }
      if (exemplo.status === "resolvido") {
        aplicarStatus(chamado, "atendimento", exemplo.criado + 15 * 60000);
        adicionarComentario(chamado, "diagnostico", "Receptor USB testado em outra porta; mouse substituído e funcionamento confirmado.", agora - 40 * 60000);
        aplicarStatus(chamado, "resolvido", agora - 30 * 60000);
      }
      estado.chamados.push(chamado);
    }
    selecionadoId = ordenarFila(estado.chamados, estado.politicas)[0]?.id || null;
    salvar(); renderizar(); aviso("Exemplo fictício carregado. Você pode excluir os chamados quando quiser.");
  });

  $("exportar-md").addEventListener("click", () => {
    baixar("relatorio-chamados.md", relatorioMarkdown(chamadosFiltrados(), estado.politicas), "text/markdown;charset=utf-8");
    aviso("Relatório gerado com os filtros atuais.");
  });
  $("exportar-csv").addEventListener("click", () => {
    baixar("chamados.csv", `\ufeff${chamadosCsv(chamadosFiltrados(), estado.politicas)}`, "text/csv;charset=utf-8");
    aviso("CSV gerado com os filtros atuais.");
  });
  $("exportar-backup").addEventListener("click", () => {
    baixar("fila-viva-backup.json", JSON.stringify(estado, null, 2), "application/json;charset=utf-8");
    aviso("Backup completo gerado.");
  });
  $("copiar-resumo").addEventListener("click", async () => {
    const resumo = resumir(estado.chamados, estado.politicas);
    const texto = `Fila Viva: ${resumo.abertos} aberto(s), ${resumo.vencidos} com SLA vencido, ${resumo.risco} em risco e ${resumo.resolvidosHoje} resolvido(s) hoje.`;
    try { await navigator.clipboard.writeText(texto); aviso("Resumo copiado."); }
    catch { aviso(texto); }
  });
  $("importar").addEventListener("change", async (evento) => {
    const arquivo = evento.target.files[0];
    if (!arquivo) return;
    try {
      const importado = validarBackup(JSON.parse(await arquivo.text()));
      if (!confirm(`Substituir os dados atuais por ${importado.chamados.length} chamado(s) do backup?`)) return;
      estado = importado;
      selecionadoId = ordenarFila(estado.chamados, estado.politicas)[0]?.id || null;
      salvar(); renderizar(); aviso("Backup importado com sucesso.");
    } catch (erro) { aviso(`Não foi possível importar: ${erro.message}`); }
    evento.target.value = "";
  });
  $("limpar-dados").addEventListener("click", () => {
    if (!confirm("Apagar todos os chamados e históricos deste navegador? Faça backup antes se precisar.")) return;
    estado = { chamados: [], politicas: structuredClone(POLITICAS_PADRAO), proximoNumero: 1 };
    selecionadoId = null;
    salvar(); renderizar(); aviso("Todos os dados locais foram apagados.");
  });
  $("salvar-sla").addEventListener("click", () => {
    const novas = structuredClone(estado.politicas);
    let valido = true;
    document.querySelectorAll("#grade-sla input").forEach((input) => {
      const valor = Number(input.value);
      if (!Number.isFinite(valor) || valor <= 0) valido = false;
      else novas[input.dataset.prioridade][input.dataset.campo] = valor;
    });
    if (!valido) { aviso("Confira os prazos: todos precisam ser maiores que zero."); return; }
    estado.politicas = novas;
    salvar(); renderizar(); aviso("Prazos de SLA atualizados.");
  });
  $("botao-tema").addEventListener("click", () => {
    const novo = document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro";
    document.documentElement.dataset.tema = novo;
    localStorage.setItem(CHAVE_TEMA, novo);
  });

  function atualizarRelogio() {
    $("relogio").textContent = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  preencherOpcoesFixas();
  selecionadoId = ordenarFila(estado.chamados, estado.politicas)[0]?.id || null;
  atualizarRelogio();
  renderizar();
  setInterval(() => { atualizarRelogio(); renderizar(); }, 60000);
}
