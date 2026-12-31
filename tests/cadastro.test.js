const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const c = require("../cadastro.js");

test("nomes compostos, acentos, partículas, espaços e apóstrofos", () => {
  for (const nome of ["  Ana   da  Silva ", "João d’Ávila", "Ana-Maria O'Neill", "Li Sá", "José de Melo"])
    assert.ok(c.nomeValido(nome), nome);
  assert.equal(c.limparNome("  Joa\u0303o   de Sá "), "João de Sá");
});
test("nome isolado, partícula final e sobrenome abreviado", () => {
  for (const nome of ["", "Ana", "   ", "Ana de", "João e", "B Silva", "Ana S", "Ana S.", "Ana 123", "Ana -", "João@ Santos", "Ana--Maria Sá"])
    assert.equal(c.nomeValido(nome), false, nome);
});
test("CPF com e sem máscara e zero inicial", () => {
  for (const cpf of ["529.982.247-25", "52998224725", "01234567890"]) assert.ok(c.cpfValido(cpf));
});
test("CPF repetido, malformado, com excesso de caracteres ou verificador inválido", () => {
  for (let n = 0; n <= 9; n++) assert.equal(c.cpfValido(String(n).repeat(11)), false);
  for (const cpf of ["52998224735", "52998224724", "5299822472", "529982247259", "x52998224725", "529982247-25"])
    assert.equal(c.cpfValido(cpf), false, cpf);
});
const nascimento = (data, hoje = "2026-12-31") => c.erro("nascimento", data, hoje);
test("aceita no aniversário de 18 anos e rejeita na véspera", () => {
  assert.equal(nascimento("2008-12-31"), "");
  assert.match(nascimento("2009-01-01"), /18 anos/);
  assert.match(nascimento("2008-12-31", "2026-12-30"), /18 anos/);
  assert.equal(nascimento("2008-12-31", "2027-01-01"), "");
});
test("datas impossíveis, futuras ou incompletas", () => {
  for (const data of ["", "2001-02-29", "2002-04-31", "1999-13-01", "2027-01-01", "0001-01-01", "2000-2-01"])
    assert.ok(nascimento(data), data);
});
test("anos bissextos e corte em 1º de março", () => {
  assert.equal(c.limite("2024-02-29"), "2006-02-28");
  assert.ok(nascimento("2008-02-29", "2026-02-28"));
  assert.equal(nascimento("2008-02-29", "2026-03-01"), "");
});
test("mudança de dia no horário de Brasília", () => {
  assert.equal(c.hoje(new Date("2027-01-01T02:59:59Z")), "2026-12-31");
  assert.equal(c.hoje(new Date("2027-01-01T03:00:00Z")), "2027-01-01");
});

function simular() {
  const linhas = [];
  const aba = {
    getLastRow: () => linhas.length,
    appendRow: l => linhas.push(l),
    getRange: () => ({
      setNumberFormat() {return this;},
      setValues: valores => linhas.push(...valores)
    })
  };
  const contexto = vm.createContext({
    ContentService: {MimeType: {JSON: "json"}, createTextOutput: t => ({setMimeType: () => JSON.parse(t)})},
    PropertiesService: {getScriptProperties: () => ({getProperty: () => "teste"})},
    LockService: {getScriptLock: () => ({tryLock: () => true, releaseLock() {}})},
    SpreadsheetApp: {openById: () => ({getSheetByName: () => aba}), flush() {}},
    Utilities: {formatDate: () => "2026-12-31"}
  });
  for (const nome of ["cadastro.js", "apps-script/Code.gs"])
    vm.runInContext(fs.readFileSync(__dirname + "/../" + nome, "utf8"), contexto);
  const base = {
    nome: "Ana  de Sá", cpf: "012.345.678-90", nascimento: "2008-12-31",
    telefone: "(86) 90000-0000", cep: "00000-000", rua: "Rua Exemplo", numero: "S/N",
    bairro: "Centro", cidade: "Exemplo", plano: c.titulo(c.planos[0]),
    vencimento: "05", turno: "Tarde", lgpd: "Autorizado"
  };
  const enviar = extra => contexto.doPost({postData: {contents: JSON.stringify({...base,...extra})}});
  return {linhas, enviar};
}

test("servidor rejeita tentativa direta de contornar as regras da página", () => {
  const {enviar, linhas} = simular();
  for (const campo of [{nome:"Ana"}, {cpf:"00000000000"}, {nascimento:"2009-01-01", idade:42},
    {nascimento:"2000-02-31"}, {lgpd:""}, {site:"spam"}, {plano:"outro"}, {nome:["Ana Sá"]}])
    assert.equal(enviar(campo).ok, false);
  assert.equal(linhas.length, 0);
});
test("servidor preserva o zero do CPF e neutraliza fórmulas", () => {
  const {enviar, linhas} = simular();
  assert.equal(enviar({obs:"  =1+1"}).ok, true);
  assert.equal(linhas.length, 2);
  assert.equal(linhas[1][1], "Ana de Sá");
  assert.equal(linhas[1][2], "01234567890");
  assert.ok(linhas[1].includes("'=1+1"));
});
