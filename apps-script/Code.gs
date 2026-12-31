// Instalar com cadastro.js em um projeto V8. Configurar a propriedade PLANILHA_ID.
function resposta_(dados) {
  return ContentService.createTextOutput(JSON.stringify(dados))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(evento) {
  const bruto = evento && evento.postData && evento.postData.contents;
  if (typeof bruto !== "string" || bruto.length > 12000) return resposta_({ok: false});
  let dados;
  try {
    dados = JSON.parse(bruto);
  } catch (e) {
    return resposta_({ok: false});
  }
  if (!dados || typeof dados !== "object" || Array.isArray(dados) || dados.site)
    return resposta_({ok: false});

  const agora = new Date();
  const hoje = Utilities.formatDate(agora, "America/Sao_Paulo", "yyyy-MM-dd");
  const chaves = Object.keys(Cadastro.campos);
  for (const campo of chaves) {
    if (campo in dados && typeof dados[campo] !== "string") return resposta_({ok: false});
    const mensagem = Cadastro.erro(campo, dados[campo], hoje);
    if (mensagem) return resposta_({ok: false, campo, mensagem});
  }
  dados.nome = Cadastro.limparNome(dados.nome);
  dados.cpf = Cadastro.digitos(dados.cpf);
  const id = PropertiesService.getScriptProperties().getProperty("PLANILHA_ID");
  if (!id) return resposta_({ok: false});

  const trava = LockService.getScriptLock();
  if (!trava.tryLock(5000)) return resposta_({ok: false});
  try {
    const aba = SpreadsheetApp.openById(id).getSheetByName("Cadastros");
    if (!aba) return resposta_({ok: false});
    if (aba.getLastRow() === 0) aba.appendRow(["Recebido em (UTC)"].concat(chaves.map(k => Cadastro.campos[k])));
    // Escrever texto literal, inclusive CPF e CEP com zeros iniciais.
    const linha = [agora.toISOString()].concat(chaves.map(k => {
      const valor = (dados[k] || "").trim();
      return /^[=+\-@']/.test(valor) ? "'" + valor : valor;
    }));
    aba.getRange(aba.getLastRow() + 1, 1, 1, linha.length).setNumberFormat("@").setValues([linha]);
    SpreadsheetApp.flush();
    return resposta_({ok: true});
  } catch (e) {
    return resposta_({ok: false});
  } finally {
    trava.releaseLock();
  }
}
