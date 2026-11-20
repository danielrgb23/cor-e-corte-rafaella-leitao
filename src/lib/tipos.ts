export type Status = "pendente" | "aprovado" | "recusado" | "cancelado";

export type Forma = "dinheiro" | "pix" | "debito" | "credito";

export const FORMAS: { id: Forma; rotulo: string }[] = [
  { id: "pix", rotulo: "Pix" },
  { id: "dinheiro", rotulo: "Dinheiro" },
  { id: "debito", rotulo: "Débito" },
  { id: "credito", rotulo: "Crédito" },
];

export const rotuloForma = (f: string | null) => FORMAS.find((x) => x.id === f)?.rotulo ?? "Não informada";

export type Opcao = { rotulo: string; preco: number };

export type Servico = {
  id: number;
  nome: string;
  categoria: string;
  /** Comissão fixa em centavos, paga só nos dias de `comissaoDias`. */
  comissaoValor: number;
  /** Dias da semana em que a comissão cai (0 = domingo … 6 = sábado). */
  comissaoDias: number[];
  ativo: boolean;
};

export type Colaborador = { id: number; nome: string; funcao: string; matiz: number; ativo: boolean; /** URL da foto, ou null para mostrar a inicial. */ foto: string | null };

export type CodigoAlerta = "duplicado" | "volume" | "fora_horario" | "sequencia" | "cliente_sem_telefone";

export type Alerta = { codigo: CodigoAlerta; texto: string };

export type ItemLancado = { nome: string; categoria: string; opcao: string | null; preco: number; comissao: number };

export type Parte = { colaboradorId: number; nome: string; matiz: number; pct: number; valor: number; pago: boolean };

export type Atendimento = {
  id: number;
  dia: string;
  criadoEm: string;
  status: Status;
  alertas: Alerta[];
  total: number;
  comissaoTotal: number;
  obs: string;
  motivoRecusa: string | null;
  formaPagamento: Forma | null;
  revisadoPor: string | null;
  cliente: { id: number; nome: string; telefone: string };
  lancadoPor: { id: number; nome: string; matiz: number };
  itens: ItemLancado[];
  partes: Parte[];
};
