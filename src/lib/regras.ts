// Regras puras de cálculo, usadas no servidor e na prévia do tablet.

export const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
/** Dias em que o salão abre, na ordem da semana de trabalho (terça a domingo). São os que aparecem no cadastro de serviços. */
export const DIAS_ABERTOS = [2, 3, 4, 5, 6, 0];
/** Dias em que a comissão cai por padrão em serviços novos: sexta e sábado (igual a DIAS_COMISSAO_PADRAO em shared.mjs). */
export const DIAS_COMISSAO_PADRAO = [5, 6];

/**
 * A comissão do serviço é um valor fixo que só cai nos dias da semana marcados para ele (0 = domingo).
 * Nos outros dias o serviço é registrado normalmente, mas não gera comissão.
 */
export function comissaoNoDia(s: { comissaoValor: number; comissaoDias: number[] }, diaSemana: number): number {
  return s.comissaoDias.includes(diaSemana) ? s.comissaoValor : 0;
}

/** "qui e sáb", "ter, qui e sáb", "todos os dias", "nenhum dia". */
export function descreverDias(dias: number[]): string {
  const ordem = DIAS_ABERTOS.filter((d) => dias.includes(d));
  if (!ordem.length) return "nenhum dia";
  if (ordem.length === DIAS_ABERTOS.length) return "todos os dias";
  const nomes = ordem.map((d) => DIAS_CURTOS[d]);
  return nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}
