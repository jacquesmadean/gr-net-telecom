const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ler = arquivo => fs.readFileSync(__dirname + "/../" + arquivo, "utf8");

// Executa os manipuladores da página sem navegador nem chamadas de rede.
function pagina(resposta) {
  const html = ler("index.html");
  const controle = () => ({
    value: "", hidden: false, classList: {toggle() {}}, add() {}, append() {},
    setSelectionRange() {}, setAttribute() {}, focus() {}, scrollIntoView() {},
    checkValidity() {return true;}, querySelector() {return controle();}
  });
  const ids = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m => ["#" + m[1], controle()]));
  const form = ids["#f"];
  const campos = form.elements = {site: controle()};
  const grupos = [...html.matchAll(/<fieldset[^>]*>([\s\S]*?)<\/fieldset>/g)].map(m => {
    const lista = [...m[1].matchAll(/\bname="([^"]+)"/g)].map(([,name]) =>
      campos[name] = {...controle(), name});
    return {...controle(), querySelectorAll: () => lista, contains: c => lista.includes(c)};
  });
  form.querySelectorAll = s => s === "fieldset" ? grupos : [];
  form.querySelector = () => null;
  form.addEventListener = form.reset = () => {};
  const pedidos = [];
  const ambiente = vm.createContext({
    document: {querySelector: s => ids[s], querySelectorAll: () => [], createElement: controle},
    Option: class {},
    FormData: class {
      constructor() {return Object.entries(campos).map(([nome, c]) => [nome, c.value]);}
    },
    fetch: async (url, op) => {
      pedidos.push(JSON.parse(op.body));
      return {ok: true, json: async () => resposta};
    },
    setTimeout, clearTimeout, AbortController
  });
  vm.runInContext(ler("cadastro.js"), ambiente);
  const script = ler("app.js");
  vm.runInContext(resposta ? script.replace('const PLANILHA_URL = "";', 'const PLANILHA_URL = "mock";') : script, ambiente);
  const valores = {
    nome:"Ana  de Sá", cpf:"52998224725", nascimento:"1990-01-01", telefone:"86900000000",
    cep:"00000-000", rua:"Rua Exemplo", numero:"12", bairro:"Centro", cidade:"Exemplo",
    plano:"200MB - R$ 69,90", turno:"Tarde", vencimento:"10"
  };
  for (const [chave, valor] of Object.entries(valores)) campos[chave].value = valor;
  campos.lgpd.checked = true;
  campos.telefone.oninput();
  campos.cpf.oninput({target:campos.cpf, inputType:"insertFromPaste"});
  return {ids, campos, pedidos, avancar: () => form.onsubmit({preventDefault() {}})};
}

test("máscara, revisão, edição e link sem dados pessoais", async () => {
  const {ids, campos, avancar, pedidos} = pagina();
  assert.equal(campos.cpf.value, "529.982.247-25");
  assert.equal(campos.telefone.value, "(86) 90000-0000");
  await avancar(); await avancar(); await avancar();
  assert.equal(ids["#f"].hidden, true);
  assert.match(ids["#sum"].textContent, /Ana de Sá/);
  assert.equal(decodeURIComponent(ids["#send"].href.split("?text=")[1]), "Olá! Quero contratar o plano 200MB - R$ 69,90.");
  assert.equal(pedidos.length, 0);
  ids["#edit"].onclick();
  assert.equal(ids["#f"].hidden, false);
  assert.equal(ids["#sum"].textContent, "");
});
test("colar CPF longo não produz CPF válido por truncamento", async () => {
  const {ids, campos, avancar} = pagina();
  campos.cpf.value = "529982247250";
  campos.cpf.oninput({target:campos.cpf, inputType:"insertFromPaste"});
  await avancar();
  assert.match(ids["#err"].textContent, /CPF inválido/);
});
test("revalidação de etapa anterior impede envio de menor", async () => {
  const {ids, campos, avancar, pedidos} = pagina({ok:true});
  await avancar(); await avancar();
  campos.nascimento.value = campos.nascimento.max.replace(/^\d{4}/, ano => String(Number(ano) + 1));
  await avancar();
  assert.match(ids["#err"].textContent, /18 anos/);
  assert.equal(pedidos.length, 0);
});
test("recusa do servidor não abre saída pelo WhatsApp", async () => {
  const {ids, avancar, pedidos} = pagina({ok:false, campo:"cpf", mensagem:"CPF inválido."});
  await avancar(); await avancar(); await avancar();
  assert.equal(pedidos.length, 1);
  assert.equal(ids["#f"].hidden, false);
  assert.equal(ids["#err"].textContent, "CPF inválido.");
});
test("envio com confirmação e proteção contra duplo clique", async () => {
  const {ids, avancar, pedidos} = pagina({ok:true});
  await avancar(); await avancar(); await Promise.all([avancar(), avancar()]);
  assert.equal(pedidos.length, 1);
  assert.equal(ids["#okt"].textContent, "Cadastro recebido");
  assert.equal(ids["#sum"].textContent, "");
});
