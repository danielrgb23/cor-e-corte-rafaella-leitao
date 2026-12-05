// Telefone de cliente no formato E.164 brasileiro, sem o "+": 55 + DDD + número (ex.: 5581999998888).
// Puro (sem dependências): usado no tablet, no servidor, nos scripts e nos testes.

/** Números que não são de ninguém, muito usados para "pular" o campo: 99999-9999, 00000-0000, 88888-8888… */
const FALSO = /^(\d)\1{7}$/;

/**
 * Aceita "(81) 99999-8888", "81999998888", "+55 81 99999-8888", "081 99999-8888" e celular antigo com 8 dígitos
 * ("(81) 9999-8888" vira 81 9 9999-8888). Devolve "" quando não é um celular brasileiro válido.
 * @param {unknown} texto
 * @returns {string}
 */
export function normalizarTelefone(texto) {
  let d = String(texto ?? "").replace(/\D/g, "");
  if (d.startsWith("0")) d = d.replace(/^0+/, ""); // prefixo de operadora/longa distância antigo
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length === 10 && /[6-9]/.test(d[2])) d = `${d.slice(0, 2)}9${d.slice(2)}`; // celular sem o 9 da frente
  if (d.length !== 11) return "";
  const [ddd, numero] = [d.slice(0, 2), d.slice(2)];
  if (!/^[1-9][1-9]$/.test(ddd) || numero[0] !== "9") return "";
  if (FALSO.test(numero.slice(1)) || FALSO.test(numero.slice(0, 8))) return "";
  return `55${d}`;
}

/** "5581999998888" → "(81) 99999-8888". Aceita também o formato antigo de 10/11 dígitos. */
export function telefoneLegivel(tel) {
  let d = String(tel ?? "").replace(/\D/g, "");
  if (d.length === 13 && d.startsWith("55")) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return String(tel ?? "");
}
