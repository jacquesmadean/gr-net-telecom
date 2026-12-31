// Compartilhado pelo navegador, pelos testes e pelo Apps Script (V8).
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
        if (!nomeValido(v)) return "Informe nome e sobrenome por extenso, como Ana da Silva.";
        break;
      case "cpf":
        if (!cpfValido(v)) return "CPF inválido. Confira os 11 números e os dígitos finais.";
        break;
      case "nascimento":
        if (!dataReal(v) || v < "1900-01-01" || v > dia)
          return "Informe uma data de nascimento válida a partir de 1900.";
        if (v > limite(dia)) return "O titular precisa ter 18 anos completos para se cadastrar.";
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
        if (!v.trim() || v.length > 200) return "Preencha o campo destacado com até 200 caracteres.";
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
if (typeof module !== "undefined") module.exports = Cadastro;
