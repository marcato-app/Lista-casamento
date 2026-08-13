// Máscara e validação de data no formato brasileiro (DD/MM/AAAA) pros
// campos de formulário -- o banco guarda como AAAA-MM-DD (tipo `date`
// do Postgres), então essas funções fazem a conversão nos dois
// sentidos e recusam datas inválidas antes de mandar pro banco (evita
// o erro genérico "invalid input syntax for type date").

export function aplicarMascaraData(valorDigitado) {
  const somenteDigitos = String(valorDigitado).replace(/\D/g, "").slice(0, 8);
  if (somenteDigitos.length > 4) {
    return `${somenteDigitos.slice(0, 2)}/${somenteDigitos.slice(2, 4)}/${somenteDigitos.slice(4)}`;
  }
  if (somenteDigitos.length > 2) {
    return `${somenteDigitos.slice(0, 2)}/${somenteDigitos.slice(2)}`;
  }
  return somenteDigitos;
}

// "DD/MM/AAAA" -> "AAAA-MM-DD", ou null se a data não existe de verdade
// (dia fora do mês, mês inválido, etc.) ou o texto está incompleto.
export function dataBrParaIso(dataBr) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(dataBr).trim());
  if (!match) return null;

  const [, dia, mes, ano] = match;
  const diaNum = Number(dia);
  const mesNum = Number(mes);
  const anoNum = Number(ano);

  if (mesNum < 1 || mesNum > 12) return null;
  const diasNoMes = new Date(anoNum, mesNum, 0).getDate();
  if (diaNum < 1 || diaNum > diasNoMes) return null;

  return `${ano}-${mes}-${dia}`;
}

// "AAAA-MM-DD" (como vem do banco) -> "DD/MM/AAAA" (como o campo mostra).
export function dataIsoParaBr(dataIso) {
  if (!dataIso) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dataIso));
  if (!match) return "";
  const [, ano, mes, dia] = match;
  return `${dia}/${mes}/${ano}`;
}

// Máscara de horário "HH:mm" enquanto digita (só números, dois pontos
// automáticos) -- sem validação de intervalo, é só pra ajudar a digitar
// (o valor é salvo como texto livre, exibido do jeito que foi digitado).
export function aplicarMascaraHora(valorDigitado) {
  const somenteDigitos = String(valorDigitado).replace(/\D/g, "").slice(0, 4);
  if (somenteDigitos.length > 2) {
    return `${somenteDigitos.slice(0, 2)}:${somenteDigitos.slice(2)}`;
  }
  return somenteDigitos;
}

// Quantos dias faltam pra "AAAA-MM-DD" (0 se já passou/é hoje, null se
// a data não existe ou já passou há mais de 1 dia).
export function diasParaData(dataIso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dataIso || ""));
  if (!match) return null;
  const alvo = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const diffMs = alvo.getTime() - hoje.getTime();
  const dias = Math.round(diffMs / (24 * 60 * 60 * 1000));
  return dias >= 0 ? dias : null;
}

// "AAAA-MM-DD" -> "12 de dezembro de 2026" (pra exibir na página pública).
const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function dataIsoPorExtenso(dataIso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dataIso || ""));
  if (!match) return "";
  const [, ano, mes, dia] = match;
  const mesNome = MESES[Number(mes) - 1];
  if (!mesNome) return "";
  return `${Number(dia)} de ${mesNome} de ${ano}`;
}
