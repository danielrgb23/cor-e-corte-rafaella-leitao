import type { Metadata } from "next";
import { linkWhatsApp, montarMensagem } from "@/lib/convites";
import { elegiveisHoje } from "@/lib/convites-db";
import { telefoneLegivel } from "@/lib/telefone.mjs";
import { ConfigConvitesForm } from "./config";
import { ListaConvites, type LinhaConvite } from "./lista";

export const metadata: Metadata = { title: "Convites de retorno" };

export default async function Convites() {
  const { cfg, lista } = await elegiveisHoje();
  const linhas: LinhaConvite[] = lista.map((c) => ({
    id: c.id,
    nome: c.nome,
    telefone: telefoneLegivel(c.telefone),
    ultimaVisita: c.ultimaVisita,
    dias: c.dias,
    servicos: c.servicos,
    profissional: c.profissional,
    link: linkWhatsApp(c.telefone, montarMensagem(cfg.template, { nome: c.nome, dias: c.dias, servicos: c.servicos })),
  }));

  return (
    <>
      <header className="cabeca">
        <div>
          <h1>Convites de retorno</h1>
          <p>
            Clientes que não voltam há {cfg.minDias} a {cfg.maxDias} dias. “Enviar no WhatsApp” abre a conversa com a mensagem pronta no
            WhatsApp do salão: é só conferir e apertar enviar. Nada é enviado sozinho.
          </p>
        </div>
      </header>

      <ListaConvites linhas={linhas} />

      <section className="bloco">
        <details className="config-convites">
          <summary className="bloco-topo">
            <h2>Configurações e mensagem</h2>
            <span>
              {cfg.minDias} a {cfg.maxDias} dias · um convite a cada {cfg.cooldownDias} dias, no máximo
            </span>
          </summary>
          <div className="bloco-corpo">
            <ConfigConvitesForm cfg={cfg} />
          </div>
        </details>
      </section>
    </>
  );
}
