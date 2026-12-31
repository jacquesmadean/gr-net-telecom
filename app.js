"use strict";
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
  link.style.color = "var(--cyan)";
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

el.cep.oninput = async () => {
  const cep = digitos(el.cep.value).slice(0, 8);
  el.cep.value = cep.replace(/(\d{5})(\d)/, "$1-$2");
  if (cep.length !== 8) return;
  const anteriores = { rua: el.rua.value, bairro: el.bairro.value, cidade: el.cidade.value };
  try {
    const resposta = await fetch("https://viacep.com.br/ws/" + cep + "/json/", {referrerPolicy: "no-referrer"});
    const dados = await resposta.json();
    if (dados.erro || digitos(el.cep.value) !== cep || etapa !== 1) return;
    for (const [chave, valor] of [["rua", dados.logradouro], ["bairro", dados.bairro], ["cidade", dados.localidade]]) {
      if (valor && el[chave].value === anteriores[chave]) el[chave].value = valor;
    }
  } catch {
    // Sem consulta de CEP, o preenchimento manual permanece disponível.
  }
};

function limparErro() {
  const campo = form.querySelector('[aria-invalid="true"]');
  if (campo) {
    campo.removeAttribute("aria-invalid");
    campo.removeAttribute("aria-describedby");
  }
  $("#err").textContent = "";
}

form.addEventListener("input", e => {
  if (e.target.hasAttribute("aria-invalid")) limparErro();
});

function mostrar(indice, focar = true) {
  etapa = indice;
  limparErro();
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
  limparErro();
  $("#err").textContent = mensagem;
  campo.setAttribute("aria-invalid", "true");
  campo.setAttribute("aria-describedby", "err");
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
  limparErro();
  el.nome.value = limparNome(el.nome.value);
  const dia = atualizarLimite();
  const dados = Object.fromEntries(new FormData(form));
  dados.lgpd = el.lgpd.checked ? "Autorizado" : "";
  for (const grupo of etapas.slice(0, etapa + 1)) {
    for (const campo of grupo.querySelectorAll("input,select,textarea")) {
      const msg = erro(campo.name, dados[campo.name], dia);
      if (msg || !campo.checkValidity()) {
        falha(campo, msg || "Confira o campo destacado.");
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
