const state = { convidados: [], filtro: "todos", busca: "" };
const $ = (seletor) => document.querySelector(seletor);

function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

async function requisicao(url, opcoes = {}) {
    const resposta = await fetch(url, opcoes);
    const tipo = resposta.headers.get("content-type") || "";
    const dados = tipo.includes("application/json") ? await resposta.json() : await resposta.blob();
    if (!resposta.ok) throw new Error(dados.error || "Não foi possível concluir a ação.");
    return dados;
}

function notificar(mensagem, erro = false) {
    const toast = criarElemento("div", `toast${erro ? " is-error" : ""}`, mensagem);
    toast.setAttribute("role", erro ? "alert" : "status");
    $("#toastRegion").append(toast);
    window.setTimeout(() => toast.remove(), 4200);
}

function textoBusca(valor) {
    return String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

function atualizarResumo() {
    const total = state.convidados.length;
    const presentes = state.convidados.filter((pessoa) => pessoa.verificado).length;
    const pendentes = total - presentes;
    const progresso = total ? Math.round((presentes / total) * 100) : 0;
    $("#total").textContent = total;
    $("#total-checked").textContent = presentes;
    $("#total-pending").textContent = pendentes;
    $("#progress-value").textContent = `${progresso}%`;
    $("#progress-bar").style.width = `${progresso}%`;
    $("#resetButton").hidden = presentes === 0;
}

function convidadosVisiveis() {
    return state.convidados.filter((pessoa) => {
        const correspondeAoFiltro = state.filtro === "todos"
            || (state.filtro === "presentes" && pessoa.verificado)
            || (state.filtro === "pendentes" && !pessoa.verificado);
        const campos = [pessoa.nome, pessoa.empresa, pessoa.cargo].map(textoBusca);
        return correspondeAoFiltro && campos.some((campo) => campo.includes(state.busca));
    });
}

function iniciais(nome) {
    return nome.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join("").toLocaleUpperCase("pt-BR");
}

function renderizar() {
    const linhas = $("#guestRows");
    linhas.replaceChildren();
    const lista = convidadosVisiveis();
    $("#resultCount").textContent = `${lista.length} ${lista.length === 1 ? "pessoa" : "pessoas"}`;

    if (!lista.length) {
        const linha = criarElemento("tr");
        const celula = criarElemento("td", "empty-cell");
        celula.colSpan = 5;
        const estadoVazio = criarElemento("div", "empty-state");
        estadoVazio.append(criarElemento("span", "empty-icon", state.convidados.length ? "⌕" : "＋"));
        estadoVazio.append(criarElemento("strong", "", state.convidados.length ? "Nenhum resultado para essa busca" : "Sua lista começa aqui"));
        estadoVazio.append(criarElemento("span", "", state.convidados.length ? "Tente outro nome ou filtro." : "Importe uma planilha .xlsx ou adicione alguém manualmente."));
        celula.append(estadoVazio);
        linha.append(celula);
        linhas.append(linha);
        atualizarResumo();
        return;
    }

    for (const pessoa of lista) {
        const linha = criarElemento("tr", pessoa.verificado ? "row-present" : "");
        const nome = criarElemento("td");
        const pessoaCelula = criarElemento("div", "person-cell");
        pessoaCelula.append(criarElemento("span", "avatar", iniciais(pessoa.nome)));
        pessoaCelula.append(criarElemento("span", "", pessoa.nome));
        nome.append(pessoaCelula);
        const organizacao = criarElemento("td", "", pessoa.empresa || "—");
        const funcao = criarElemento("td", "", pessoa.cargo || "—");
        const status = criarElemento("td");
        status.append(criarElemento("span", `status-pill${pessoa.verificado ? " is-present" : ""}`, pessoa.verificado ? "Presente" : "Pendente"));
        const acao = criarElemento("td");
        const botao = criarElemento("button", `check-button${pessoa.verificado ? " is-present" : ""}`, pessoa.verificado ? "Desfazer" : "Confirmar");
        botao.type = "button";
        botao.setAttribute("aria-label", `${pessoa.verificado ? "Desfazer presença de" : "Confirmar presença de"} ${pessoa.nome}`);
        botao.addEventListener("click", () => alternarPresenca(pessoa, botao));
        acao.append(botao);
        linha.append(nome, organizacao, funcao, status, acao);
        linhas.append(linha);
    }
    atualizarResumo();
}

async function carregarConvidados() {
    try {
        state.convidados = await requisicao("/api/convidados");
        renderizar();
    } catch (erro) {
        notificar(erro.message, true);
    }
}

async function alternarPresenca(pessoa, botao) {
    botao.disabled = true;
    try {
        const atualizada = await requisicao("/api/verificar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: pessoa.id }),
        });
        state.convidados = state.convidados.map((item) => item.id === atualizada.id ? atualizada : item);
        renderizar();
        notificar(atualizada.verificado ? `${atualizada.nome} chegou.` : `Presença de ${atualizada.nome} desfeita.`);
    } catch (erro) {
        botao.disabled = false;
        notificar(erro.message, true);
    }
}

function configurarBuscaEFiltros() {
    $("#searchInput").addEventListener("input", (evento) => {
        state.busca = textoBusca(evento.target.value.trim());
        renderizar();
    });
    $("#searchInput").addEventListener("keydown", (evento) => {
        if (evento.key === "Escape") {
            evento.target.value = "";
            state.busca = "";
            renderizar();
        }
    });
    document.addEventListener("keydown", (evento) => {
        if (evento.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
            evento.preventDefault();
            $("#searchInput").focus();
        }
    });
    document.querySelectorAll("[data-filter]").forEach((botao) => botao.addEventListener("click", () => {
        state.filtro = botao.dataset.filter;
        document.querySelectorAll("[data-filter]").forEach((item) => {
            const ativo = item === botao;
            item.classList.toggle("is-active", ativo);
            item.setAttribute("aria-pressed", String(ativo));
        });
        renderizar();
    }));
}

function configurarImportacao() {
    $("#excelFile").addEventListener("change", async (evento) => {
        const arquivo = evento.target.files[0];
        if (!arquivo) return;
        const dados = new FormData();
        dados.append("file", arquivo);
        const botao = document.querySelector(".button-import");
        botao.setAttribute("aria-busy", "true");
        try {
            const resultado = await requisicao("/api/upload", { method: "POST", body: dados });
            await carregarConvidados();
            notificar(`${resultado.adicionados} adicionados · ${resultado.duplicados} duplicados ignorados.`);
        } catch (erro) {
            notificar(erro.message, true);
        } finally {
            botao.removeAttribute("aria-busy");
            evento.target.value = "";
        }
    });
}

function configurarCadastroManual() {
    const formulario = $("#addForm");
    $("#addToggle").addEventListener("click", () => {
        formulario.hidden = !formulario.hidden;
        $("#addToggle").setAttribute("aria-expanded", String(!formulario.hidden));
        if (!formulario.hidden) formulario.elements.nome.focus();
    });
    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const dados = Object.fromEntries(new FormData(formulario));
        try {
            await requisicao("/api/convidados", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(dados),
            });
            formulario.reset();
            formulario.hidden = true;
            $("#addToggle").setAttribute("aria-expanded", "false");
            await carregarConvidados();
            notificar("Pessoa adicionada à lista.");
        } catch (erro) {
            notificar(erro.message, true);
        }
    });
}

function configurarExportacao() {
    $("#exportButton").addEventListener("click", async () => {
        const botao = $("#exportButton");
        botao.disabled = true;
        try {
            const pdf = await requisicao("/api/exportar-pdf", { method: "POST" });
            const url = URL.createObjectURL(pdf);
            const link = document.createElement("a");
            link.href = url;
            link.download = `presentes-${new Date().toISOString().slice(0, 10)}.pdf`;
            link.click();
            URL.revokeObjectURL(url);
            notificar("Lista de presentes exportada.");
        } catch (erro) {
            notificar(erro.message, true);
        } finally {
            botao.disabled = false;
        }
    });
}

function configurarReinicio() {
    $("#resetButton").addEventListener("click", async () => {
        if (!window.confirm("Desfazer a presença de todas as pessoas?")) return;
        try {
            await requisicao("/api/resetar-checkin", { method: "POST" });
            await carregarConvidados();
            notificar("Todas as presenças foram reiniciadas.");
        } catch (erro) {
            notificar(erro.message, true);
        }
    });
}

$("#todayLabel").textContent = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date());
configurarBuscaEFiltros();
configurarImportacao();
configurarCadastroManual();
configurarExportacao();
configurarReinicio();
carregarConvidados();
