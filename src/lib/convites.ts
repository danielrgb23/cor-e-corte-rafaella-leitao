// Convite de retorno pelo WhatsApp: mensagem, link wa.me e o texto do aviso do dashboard.
// Puro (sem dependências): roda no servidor, no navegador e nos testes.

/** Nome do salão como vai na mensagem ao cliente. */
export const SALAO = "Rafaella Leitão";

/** Frase de descadastro. Precisa estar em todo template: não dá para salvar sem ela. */
export const FRASE_SAIR = "Se não quiser mais receber mensagens assim, é só responder SAIR.";

/** Quando o último serviço não é conhecido (visita importada do sistema antigo): "seu próximo horário de beleza". */
export const SERVICO_PADRAO = "beleza";

export const TEMPLATE_PADRAO = [
  "Oi, {nome}! Tudo bem? 💛",
  "Aqui é do salão {salao}. Já faz {dias} dias desde a sua última visita e a gente está com saudade de você por aqui!",
  "Que tal reservar um tempinho só seu e agendar seu próximo horário de {ultimo_servico}? Separamos horários especiais para te receber com todo o carinho ✨",
  "É só responder esta mensagem que a gente encontra o melhor dia para você.",
  "",
  `(${FRASE_SAIR})`,
].join("\n");

export type ConfigConvites = { minDias: number; maxDias: number; cooldownDias: number; template: string };

export const CONFIG_PADRAO: ConfigConvites = { minDias: 30, maxDias: 60, cooldownDias: 30, template: TEMPLATE_PADRAO };

export const VARIAVEIS = ["nome", "dias", "ultimo_servico", "salao"] as const;

const espacos = (s: string) => s.replace(/\s+/g, " ").trim();

/** Confere a configuração antes de salvar. Devolve a mensagem de erro, ou null se estiver tudo certo. */
export function validarConfig(c: ConfigConvites): string | null {
  for (const [v, rotulo] of [[c.minDias, "mínimo de dias"], [c.maxDias, "máximo de dias"], [c.cooldownDias, "intervalo entre convites"]] as const) {
    if (!Number.isInteger(v) || v < 1 || v > 365) return `O ${rotulo} precisa ser um número inteiro entre 1 e 365.`;
  }
  if (c.minDias > c.maxDias) return "O mínimo de dias não pode ser maior que o máximo.";
  const t = c.template.trim();
  if (!t) return "Escreva a mensagem.";
  if (t.length > 1000) return "A mensagem está longa demais (máximo de 1000 caracteres).";
  if (!espacos(t).includes(FRASE_SAIR)) return `A mensagem precisa ter a frase de descadastro: "${FRASE_SAIR}"`;
  const desconhecidas = [...t.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]).filter((v) => !(VARIAVEIS as readonly string[]).includes(v));
  if (desconhecidas.length) return `Variável desconhecida: {${desconhecidas[0]}}. Use só ${VARIAVEIS.map((v) => `{${v}}`).join(", ")}.`;
  return null;
}

const MINUSCULAS = new Set(["da", "de", "do", "das", "dos", "e"]);

/** "maria Isabel oliveira" → "Maria". Cadastros antigos vêm com maiúsculas trocadas. */
export function primeiroNomeBonito(nome: string): string {
  const p = espacos(nome).split(" ")[0] ?? "";
  if (!p) return "";
  return p
    .toLocaleLowerCase("pt-BR")
    .split("-")
    .map((x) => (MINUSCULAS.has(x) ? x : x.charAt(0).toLocaleUpperCase("pt-BR") + x.slice(1)))
    .join("-");
}

/** Lista de serviços como vai na frase: ["Escova", "Hidratação"] → "escova e hidratação". */
export function servicosNaFrase(servicos: string[]): string {
  const s = [...new Set(servicos.map((x) => espacos(x).toLocaleLowerCase("pt-BR")).filter(Boolean))];
  if (!s.length) return SERVICO_PADRAO;
  return s.length === 1 ? s[0] : `${s.slice(0, -1).join(", ")} e ${s[s.length - 1]}`;
}

export type DadosMensagem = { nome: string; dias: number; servicos: string[] };

/** Troca as variáveis do template. Variável desconhecida fica como está (o admin não consegue salvar uma). */
export function montarMensagem(template: string, d: DadosMensagem): string {
  const valores: Record<string, string> = {
    nome: primeiroNomeBonito(d.nome),
    dias: String(d.dias),
    ultimo_servico: servicosNaFrase(d.servicos),
    salao: SALAO,
  };
  return template.replace(/\{([a-z_]+)\}/g, (todo, v: string) => valores[v] ?? todo).trim();
}

/** https://wa.me/5581999998888?text=… com a mensagem codificada (acentos, quebras de linha e emoji). */
export function linkWhatsApp(telefoneE164: string, texto: string): string {
  return `https://wa.me/${telefoneE164.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
}

/** Texto do aviso do dashboard, ou null quando não há ninguém para convidar (o aviso some). */
export function textoAviso(n: number, minDias: number): string | null {
  if (!n || n < 1) return null;
  return n === 1
    ? `Existe 1 cliente que não retorna há ${minDias} dias.`
    : `Existem ${n} clientes que não retornam há ${minDias} dias.`;
}
