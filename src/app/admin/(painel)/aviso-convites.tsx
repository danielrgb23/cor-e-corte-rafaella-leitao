import Link from "next/link";
import { Icone } from "@/components/ui";
import { textoAviso } from "@/lib/convites";
import { elegiveisHoje } from "@/lib/convites-db";

/** Aviso do topo do dashboard. Usa a mesma regra da tela de convites e some quando não há ninguém para convidar. */
export async function AvisoConvites() {
  const { cfg, lista } = await elegiveisHoje();
  const texto = textoAviso(lista.length, cfg.minDias);
  if (!texto) return null;
  return (
    <div className="aviso" role="status">
      <Icone nome="conversa" tamanho={18} />
      <strong>{texto}</strong>
      <Link href="/admin/convites" className="btn btn-escuro">
        Ver e enviar
      </Link>
    </div>
  );
}
