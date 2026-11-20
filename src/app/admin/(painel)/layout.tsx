import Link from "next/link";
import { Icone } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { logout } from "../acoes";
import { Nav } from "./nav";

export const dynamic = "force-dynamic";

export default async function Painel({ children }: { children: React.ReactNode }) {
  await exigirAdmin();
  return (
    <div className="painel">
      <aside className="lado">
        <Link href="/admin/comissoes" className="marca">
          <span>
            Rafaella<em>.</em>Leitão
          </span>
          <small>Comissões · administração</small>
        </Link>
        <Nav />
        <div className="lado-pe nav">
          <Link href="/">
            <Icone nome="tablet" />
            Tela do tablet
          </Link>
          <form action={logout}>
            <button type="submit">
              <Icone nome="sair" />
              Sair
            </button>
          </form>
        </div>
      </aside>
      <main className="conteudo">
        <div className="larg">{children}</div>
      </main>
    </div>
  );
}
