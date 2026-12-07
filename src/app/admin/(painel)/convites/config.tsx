"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Formulario } from "@/components/formulario";
import { Icone } from "@/components/ui";
import { FRASE_SAIR, TEMPLATE_PADRAO, VARIAVEIS, montarMensagem, type ConfigConvites } from "@/lib/convites";
import { salvarConfigConvites } from "../../acoes-convites";

const EXEMPLO = { nome: "Maria Isabel", dias: 42, servicos: ["Escova", "Hidratação"] };

/** Configurações e mensagem dos convites, recolhidas. Fecham ao salvar ou em "Cancelar" (que descarta o que foi mudado). */
export function ConfigConvitesForm({ cfg }: { cfg: ConfigConvites }) {
  const [aberto, setAberto] = useState(false);
  const [versao, setVersao] = useState(0);
  const fechar = () => {
    setAberto(false);
    setVersao((v) => v + 1);
  };

  return (
    <details
      className="config-convites"
      open={aberto}
      onToggle={(e) => {
        const agora = e.currentTarget.open;
        if (agora === aberto) return;
        setAberto(agora);
        if (!agora) setVersao((v) => v + 1);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && aberto) {
          e.preventDefault();
          fechar();
        }
      }}
    >
      <summary className="bloco-topo">
        <h2>Configurações e mensagem</h2>
        <span>
          {cfg.minDias} a {cfg.maxDias} dias · um convite a cada {cfg.cooldownDias} dias, no máximo
        </span>
        <span className="editar-rotulo">
          {aberto ? (
            <>
              Fechar <Icone nome="x" tamanho={14} />
            </>
          ) : (
            <>
              Editar <Icone nome="seta" tamanho={14} />
            </>
          )}
        </span>
      </summary>
      <div className="bloco-corpo">
        <Campos
          key={versao}
          cfg={cfg}
          cancelar={fechar}
          aoSalvar={(msg) => {
            toast.success(msg);
            fechar();
          }}
        />
      </div>
    </details>
  );
}

function Campos({ cfg, cancelar, aoSalvar }: { cfg: ConfigConvites; cancelar: () => void; aoSalvar: (msg: string) => void }) {
  const [template, setTemplate] = useState(cfg.template);
  const semFrase = !template.replace(/\s+/g, " ").includes(FRASE_SAIR);

  return (
    <Formulario acao={salvarConfigConvites} enviar="Salvar configurações" cancelar={cancelar} aoSalvar={aoSalvar}>
      <div className="linha" style={{ padding: 0, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", alignItems: "start" }}>
        <label className="campo">
          <span>Mínimo de dias sem voltar</span>
          <input name="minDias" type="number" inputMode="numeric" min={1} max={365} defaultValue={cfg.minDias} required />
        </label>
        <label className="campo">
          <span>Máximo de dias sem voltar</span>
          <input name="maxDias" type="number" inputMode="numeric" min={1} max={365} defaultValue={cfg.maxDias} required />
        </label>
        <label className="campo">
          <span>Dias entre convites</span>
          <input name="cooldownDias" type="number" inputMode="numeric" min={1} max={365} defaultValue={cfg.cooldownDias} required />
          <small>Mesmo cliente não recebe dois convites nesse intervalo.</small>
        </label>
      </div>
      <div className="mensagem-convite">
        <label className="campo">
          <span>Mensagem</span>
          <textarea name="template" value={template} onChange={(e) => setTemplate(e.target.value)} rows={9} maxLength={1000} aria-invalid={semFrase} />
          <small>
            Variáveis: {VARIAVEIS.map((v) => `{${v}}`).join(", ")}. A frase “{FRASE_SAIR}” é obrigatória.
            {template !== TEMPLATE_PADRAO && (
              <>
                {" "}
                <button type="button" className="link" onClick={() => setTemplate(TEMPLATE_PADRAO)}>
                  Usar a mensagem padrão
                </button>
              </>
            )}
          </small>
          {semFrase && <small className="erro-form">Falta a frase de descadastro. Sem ela não dá para salvar.</small>}
        </label>
        <div className="campo">
          <span className="rotulo">Como o cliente vai ler</span>
          <p className="previa-whatsapp">{montarMensagem(template, EXEMPLO)}</p>
          <small>Exemplo: Maria Isabel, 42 dias, último serviço escova e hidratação.</small>
        </div>
      </div>
    </Formulario>
  );
}
