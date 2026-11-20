import { listarColaboradores, listarServicos, servicosDoColaborador } from "@/lib/atendimentos";
import { diaDaSemana, diaLocal } from "@/lib/formato";
import { colaboradorDaSessao } from "@/lib/auth";
import { Descanso } from "./tablet/descanso";
import { Entrada } from "./tablet/entrada";
import { Mesa } from "./tablet/mesa";

export const dynamic = "force-dynamic";

export default async function Tablet() {
  const [colaboradores, sessao] = await Promise.all([listarColaboradores(), colaboradorDaSessao()]);
  const eu = colaboradores.find((c) => c.id === sessao);
  const servicos = eu ? await servicosDoColaborador(eu.id) : [];
  // Na escolha do nome, avisa se algum serviço paga comissão hoje.
  const hoje = diaDaSemana(diaLocal());
  const comissaoHoje = eu ? false : (await listarServicos()).some((s) => s.comissaoValor > 0 && s.comissaoDias.includes(hoje));
  // A tela de descanso fica no mesmo lugar da árvore nas duas telas, para não reiniciar a contagem ao entrar ou sair.
  return (
    <>
      {eu ? <Mesa eu={eu} servicos={servicos} /> : <Entrada colaboradores={colaboradores} comissaoHoje={comissaoHoje} />}
      <Descanso />
    </>
  );
}
