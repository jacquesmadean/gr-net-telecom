"use strict";

// Planos e validação do cadastro.
var Cadastro = (() => {
  const planos = [
    [200, "69,90", "Velocidade e estabilidade para o seu dia a dia."],
    [400, "79,90", "Navegação rápida e conexão sem interrupções."],
    [500, "89,90", "Ideal para jogos online, lives e downloads."],
    [600, "99,90", "Mais velocidade para toda a família."]
  ];
  const titulo = p => p[0] + "MB - R$ " + p[1];
  const digitos = s => s.replace(/\D/g, "");
  const limparNome = s => s.normalize("NFC").trim().replace(/\s+/gu, " ");

  function nomeValido(s) {
    const nome = limparNome(s);
    const partes = nome.split(" ");
    const palavra = /^\p{L}[\p{L}\p{M}]*(?:[-'’‐‑]\p{L}[\p{L}\p{M}]*)*$/u;
    const substantivo = p => !/^(?:d[aeo]|d[ao]s|e)$/iu.test(p)
      && (p.match(/\p{L}/gu) || []).length >= 2;
    return nome.length <= 150 && partes.length >= 2 && partes.every(p => palavra.test(p))
      && substantivo(partes[0]) && substantivo(partes[partes.length - 1]);
  }

  function cpfValido(s) {
    if (!/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(s)) return false;
    const cpf = digitos(s);
    if (/^(\d)\1{10}$/.test(cpf)) return false;
    for (const tamanho of [9, 10]) {
      let soma = 0;
      for (let i = 0; i < tamanho; i++) soma += Number(cpf[i]) * (tamanho + 1 - i);
      const resto = soma % 11;
      if (Number(cpf[tamanho]) !== (resto < 2 ? 0 : 11 - resto)) return false;
    }
    return true;
  }

  function hoje(agora = new Date()) {
    const data = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(agora);
    const campo = tipo => data.find(p => p.type === tipo).value;
    return [campo("year"), campo("month"), campo("day")].join("-");
  }

  function dataReal(data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
    const dia = new Date(data + "T00:00:00Z");
    return Number.isFinite(dia.getTime()) && dia.toISOString().slice(0, 10) === data;
  }

  function limite(aniversario) {
    const data = (Number(aniversario.slice(0, 4)) - 18) + aniversario.slice(4);
    return dataReal(data) ? data : data.slice(0, 8) + "28";
  }

  function erro(campo, valor, dia) {
    const v = typeof valor === "string" ? valor : "";
    switch (campo) {
      case "nome":
        if (!nomeValido(v)) return "Informe nome e sobrenome por extenso.";
        break;
      case "cpf":
        if (!cpfValido(v)) return "CPF inválido. Confira os 11 dígitos.";
        break;
      case "nascimento":
        if (!v) return "Informe a data de nascimento completa.";
        if (!dataReal(v) || v < "1900-01-01" || v > dia)
          return "Informe uma data de nascimento válida a partir de 1900.";
        if (v > limite(dia)) return "É preciso ter 18 anos completos.";
        break;
      case "telefone":
        if (!/^(?:[1-9]\d\d{8,9}|\([1-9]\d\) \d{4,5}-\d{4})$/.test(v))
          return "Informe o telefone com DDD.";
        break;
      case "email":
        if (v && (v.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(v))) return "Confira o e-mail.";
        break;
      case "cep":
        if (!/^\d{5}-?\d{3}$/.test(v)) return "Informe os 8 números do CEP.";
        break;
      case "plano":
        if (!planos.some(p => titulo(p) === v)) return "Escolha um plano.";
        break;
      case "vencimento":
        if (!["05","10","15","20","25"].includes(v)) return "Escolha o dia de vencimento.";
        break;
      case "turno":
        if (!["Manhã", "Tarde"].includes(v)) return "Escolha o turno.";
        break;
      case "lgpd":
        if (v !== "Autorizado") return "Marque a autorização para continuar.";
        break;
      case "referencia":
      case "obs":
        if (v.length > 500) return "Use até 500 caracteres.";
        break;
      default:
        if (!v.trim()) return "Informe " + ({rua: "a rua", numero: "o número ou S/N", bairro: "o bairro", cidade: "a cidade"})[campo] + ".";
        if (v.length > 200) return "Use até 200 caracteres.";
    }
    return "";
  }

  const campos = {
    nome: "Nome", cpf: "CPF", nascimento: "Nascimento", telefone: "WhatsApp", email: "E-mail",
    cep: "CEP", rua: "Rua", numero: "Número", bairro: "Bairro", cidade: "Cidade",
    referencia: "Referência", plano: "Plano", vencimento: "Vencimento", turno: "Turno",
    obs: "Observações", lgpd: "Autorização"
  };
  return { planos, titulo, digitos, limparNome, nomeValido, cpfValido, hoje, limite, erro, campos };
})();

// Configuração e comportamento da página.
const WHATSAPP = "5586994542188";
const PLANILHA_URL = ""; // URL /exec da implantação do Apps Script, se habilitado.
const REDES = { Instagram: "", Facebook: "", YouTube: "" };
const { planos, titulo, digitos, limparNome, hoje, limite, erro, campos } = Cadastro;

const $ = seletor => document.querySelector(seletor);
const form = $("#f");
const el = form.elements;
const etapas = [...form.querySelectorAll("fieldset")];
let etapa = 0;
let enviando = false;

function selecionar(i) {
  if (enviando) return;
  if (!form.hidden) {
    el.plano.value = titulo(planos[i]);
    destacar();
    validar(el.plano);
  }
  $("#cadastro").scrollIntoView();
}

function destacar() {
  document.querySelectorAll(".plan").forEach((cartao, i) =>
    cartao.classList.toggle("sel", el.plano.selectedIndex === i + 1));
}

el.plano.add(new Option("Escolha um plano", ""));
el.plano.onchange = destacar;
planos.forEach((p, i) => {
  el.plano.add(new Option(titulo(p), titulo(p)));
  const cartao = document.createElement("div");
  cartao.className = "card plan";
  cartao.innerHTML = "<b>" + p[0] + "MB</b><small>" + p[2] + "</small>" +
    '<div class="pr">R$ ' + p[1] + '</div><small>por mês</small><button class="btn" type="button">Assinar</button>';
  cartao.querySelector("button").onclick = () => selecionar(i);
  $("#plans").append(cartao);
});

const respostas = {};
document.querySelectorAll(".q button").forEach(botao => {
  botao.onclick = () => {
    const grupo = botao.parentNode;
    grupo.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === botao));
    respostas[grupo.dataset.q] = Number(botao.dataset.v);
    const { p, u } = respostas;
    if (p === undefined || u === undefined) return;
    const i = Math.min(3, Math.max(p + Number(u === 2), u));
    $("#res").innerHTML = "Sugestão: <strong>" + titulo(planos[i]) +
      '</strong> <button class="btn" type="button" id="qb">Assinar este</button>';
    $("#qb").onclick = () => selecionar(i);
  };
});

for (const [nome, url] of Object.entries(REDES)) {
  if (!url) continue;
  const link = document.createElement("a");
  link.href = url;
  link.textContent = nome + " ";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  $("#social").append(link);
}

function atualizarLimite() {
  const dia = hoje();
  el.nascimento.max = limite(dia);
  return dia;
}
el.nascimento.onfocus = atualizarLimite;
atualizarLimite();

el.cpf.oninput = evento => {
  const campo = evento.target;
  const valor = campo.value.trim();
  const numeros = digitos(valor);
  // Não transformar um documento com letras ou dígitos excedentes em outro CPF.
  if (numeros.length > 11 || /[^\d.-]/.test(valor)) return;
  if (evento.inputType === "insertFromPaste" &&
      !/^(?:\d+|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(valor)) return;
  const cursor = digitos(campo.value.slice(0, campo.selectionStart)).length;
  campo.value = numeros.replace(/^(\d{3})(\d{1,3})?(\d{1,3})?(\d{1,2})?$/,
    (_, a, b, c, d) => a + (b ? "." + b : "") + (c ? "." + c : "") + (d ? "-" + d : ""));
  let pos = 0;
  for (let n = 0; n < cursor && pos < campo.value.length; pos++) {
    if (/\d/.test(campo.value[pos])) n++;
  }
  campo.setSelectionRange(pos, pos);
};

el.telefone.oninput = () => {
  const n = digitos(el.telefone.value).slice(0, 11);
  el.telefone.value = n.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{4,5})(\d{4})$/, "$1-$2");
};

const confirmacoes = {
  nome: "Nome e sobrenome preenchidos.",
  cpf: "Dígitos do CPF válidos.",
  nascimento: "Titular com 18 anos ou mais.",
  telefone: "Telefone com DDD preenchido.",
  email: "Formato de e-mail válido.",
  plano: "Plano selecionado.",
  lgpd: "Autorização marcada."
};

const avisos = new Map();
function avisar(campo, estado, texto) {
  const aviso = avisos.get(campo);
  const icone = estado === "ok" ? "✓ " : estado === "erro" ? "! " : "";
  aviso.className = "aviso " + estado;
  if (aviso.textContent !== icone + texto) aviso.textContent = icone + texto;
  if (estado === "erro") campo.setAttribute("aria-invalid", "true");
  else campo.removeAttribute("aria-invalid");
  campo.classList.toggle("valido", estado === "ok");
}

function validar(campo, dia) {
  const valor = campo.type === "checkbox" ? (campo.checked ? "Autorizado" : "") : campo.value;
  if (campo === el.nascimento && !dia) dia = atualizarLimite();
  const msg = erro(campo.name, valor, dia);
  if (msg || !campo.validity.valid) {
    avisar(campo, "erro", msg || "Confira este campo.");
    return false;
  }
  // A consulta controla o aviso de CEP, inclusive ao sair do campo.
  if (campo === el.cep) {
    if (digitos(valor) !== cepConsultado) consultarCep();
  } else if (valor.trim()) {
    avisar(campo, "ok", confirmacoes[campo.name] || "Preenchido.");
  } else {
    avisar(campo, "", "");
  }
  return true;
}

let consulta, cepConsultado = "";
const preenchidosPorCep = new Map();
async function consultarCep() {
  consulta?.abort();
  const cep = digitos(el.cep.value);
  // Se o CEP mudar, preservar os campos editados manualmente.
  for (const [campo, anterior] of preenchidosPorCep) {
    if (campo.value === anterior) {
      campo.value = "";
      avisar(campo, "", "");
    }
  }
  preenchidosPorCep.clear();
  cepConsultado = cep;
  if (cep.length !== 8) return;
  const atual = new AbortController();
  consulta = atual;
  const timer = setTimeout(() => atual.abort(), 8000);
  avisar(el.cep, "info", "Consultando CEP…");
  try {
    const resposta = await fetch("https://viacep.com.br/ws/" + cep + "/json/", {
      referrerPolicy: "no-referrer", signal: atual.signal
    });
    if (!resposta.ok) throw new Error("ViaCEP indisponível");
    const dados = await resposta.json();
    if (atual !== consulta || digitos(el.cep.value) !== cep) return;
    if (dados.erro) {
      avisar(el.cep, "alerta", "CEP não localizado. Confira o número ou preencha o endereço.");
      return;
    }
    if (!dados.localidade) throw new Error("Resposta incompleta");
    avisar(el.cep, "ok", "CEP localizado.");
    if (etapa !== 1) return;
    for (const [chave, valor] of [["rua", dados.logradouro], ["bairro", dados.bairro], ["cidade", dados.localidade]]) {
      if (valor && !el[chave].value.trim()) {
        el[chave].value = valor;
        preenchidosPorCep.set(el[chave], valor);
        validar(el[chave]);
      }
    }
  } catch {
    if (atual === consulta && digitos(el.cep.value) === cep)
      avisar(el.cep, "alerta", "Consulta indisponível. Preencha o endereço manualmente.");
  } finally {
    clearTimeout(timer);
  }
}

el.cep.oninput = () => {
  const cep = digitos(el.cep.value).slice(0, 8);
  el.cep.value = cep.replace(/(\d{5})(\d)/, "$1-$2");
  if (cep !== cepConsultado || cep.length !== 8) {
    avisar(el.cep, "", "");
    consultarCep();
  }
};

for (const nome of Object.keys(campos)) {
  const campo = el[nome];
  const aviso = document.createElement("small");
  aviso.id = "aviso-" + nome;
  aviso.className = "aviso";
  aviso.setAttribute("role", "status");
  campo.setAttribute("aria-describedby", aviso.id);
  campo.closest("label").after(aviso);
  avisos.set(campo, aviso);

  let espera;
  const conferir = () => {
    clearTimeout(espera);
    validar(campo);
  };
  campo.addEventListener("blur", conferir);
  if (campo === el.cep) continue;
  if (campo.type === "checkbox" || campo.tagName === "SELECT") {
    campo.addEventListener("change", conferir);
    continue;
  }
  campo.addEventListener("input", evento => {
    clearTimeout(espera);
    if (evento.isComposing) return;
    if (campo === el.cpf && digitos(campo.value).length >= 11) return conferir();
    if (campo === el.nascimento && campo.value && campo.value >= "1900-01-01") return conferir();
    avisar(campo, "", "");
    if (campo.value && campo !== el.cpf && campo !== el.nascimento)
      espera = setTimeout(conferir, 600);
  });
}

function mostrar(indice, focar = true) {
  etapa = indice;
  $("#err").textContent = "";
  etapas.forEach((grupo, i) => grupo.classList.toggle("on", i === etapa));
  form.querySelectorAll(".steps span").forEach((s, i) => s.classList.toggle("on", i <= etapa));
  $("#back").hidden = etapa === 0;
  $("#next").textContent = etapa < 2 ? "Continuar" : PLANILHA_URL ? "Enviar cadastro" : "Revisar dados";
  if (focar) {
    const legenda = etapas[etapa].querySelector("legend");
    legenda.tabIndex = -1;
    legenda.focus({ preventScroll: true });
    form.scrollIntoView();
  }
}

function falha(campo, mensagem) {
  const indice = etapas.findIndex(g => g.contains(campo));
  if (indice >= 0 && etapa !== indice) mostrar(indice, false);
  $("#err").textContent = "";
  if (mensagem) avisar(campo, "erro", mensagem);
  campo.focus();
}

$("#back").onclick = () => {
  if (etapa > 0 && !enviando) mostrar(etapa - 1);
};

function resumo(dados, salvo) {
  const linhas = Object.keys(campos).filter(k => k !== "lgpd" && dados[k]).map(k => {
    const valor = k === "nascimento" ? dados[k].split("-").reverse().join("/") : dados[k];
    return campos[k] + ": " + valor;
  });
  $("#sum").textContent = "*Cadastro GR Net Telecom*\n" + linhas.join("\n");
  // Somente o plano, de uma lista fixa, pode entrar na URL.
  const texto = salvo ? "Olá! Enviei meu cadastro pelo site." : "Olá! Quero contratar o plano " + dados.plano + ".";
  $("#send").href = "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(texto);
  $("#okt").textContent = salvo ? "Cadastro recebido" : "Confira seus dados";
  $("#okp").textContent = salvo ? "Nossa equipe vai entrar em contato." :
    "O cadastro ainda não foi enviado. Confira os dados, toque em Copiar dados e cole a mensagem na conversa com a GR Net Telecom no WhatsApp.";
  $("#copy-status").textContent = "";
  $("#edit").hidden = salvo;
  $("#copy").hidden = salvo;
  $("#sum").hidden = salvo;
  form.hidden = true;
  $("#ok").hidden = false;
  $("#ok").scrollIntoView();
  $("#okt").tabIndex = -1;
  $("#okt").focus({ preventScroll: true });
  if (salvo) {
    form.reset();
    $("#sum").textContent = "";
  }
}

$("#edit").onclick = () => {
  $("#ok").hidden = true;
  $("#sum").textContent = "";
  form.hidden = false;
  mostrar(0);
};
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("#sum").textContent);
    $("#copy-status").textContent = "Dados copiados. Cole e envie na conversa do WhatsApp.";
  } catch {
    $("#copy-status").textContent = "Selecione o texto acima e copie manualmente.";
  }
};

form.onsubmit = async evento => {
  evento.preventDefault();
  if (enviando || form.hidden || el.site.value) return;
  $("#err").textContent = "";
  el.nome.value = limparNome(el.nome.value);
  const dia = atualizarLimite();
  const dados = Object.fromEntries(new FormData(form));
  dados.lgpd = el.lgpd.checked ? "Autorizado" : "";
  for (const grupo of etapas.slice(0, etapa + 1)) {
    for (const campo of grupo.querySelectorAll("input,select,textarea")) {
      if (!validar(campo, dia)) {
        falha(campo);
        return;
      }
    }
  }
  if (etapa < 2) return mostrar(etapa + 1);
  if (!PLANILHA_URL) return resumo(dados, false);

  enviando = true;
  $("#next").disabled = $("#back").disabled = true;
  etapas[etapa].disabled = true;
  $("#next").textContent = "Enviando…";
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), 20000);
  let resposta;
  try {
    const r = await fetch(PLANILHA_URL, {
      method: "POST", body: JSON.stringify(dados), signal: controle.signal, referrerPolicy: "no-referrer"
    });
    if (r.ok) resposta = await r.json();
  } catch {
    // Uma falha de rede não confirma nem descarta a gravação.
  } finally {
    clearTimeout(timer);
    enviando = false;
    etapas[etapa].disabled = false;
    $("#next").disabled = $("#back").disabled = false;
    $("#next").textContent = "Enviar cadastro";
  }
  if (resposta?.ok === true) return resumo(dados, true);
  if (resposta && Object.hasOwn(campos, resposta.campo)) {
    falha(el[resposta.campo], resposta.mensagem || "Confira o campo destacado.");
    return;
  }
  $("#err").textContent = "Não foi possível confirmar o envio. Confira com a equipe pelo WhatsApp antes de reenviar.";
};

mostrar(0, false);
$("#next").disabled = false;
