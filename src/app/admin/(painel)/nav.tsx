"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone } from "@/components/ui";

const ITENS = [
  { href: "/admin/comissoes", rotulo: "Comissões", icone: "comissao" },
  { href: "/admin/convites", rotulo: "Convites", icone: "conversa" },
  { href: "/admin/funcionarios", rotulo: "Funcionários", icone: "gente" },
  { href: "/admin/servicos", rotulo: "Serviços", icone: "tesoura" },
];

export function Nav() {
  const caminho = usePathname();
  return (
    <nav className="nav" aria-label="Painel">
      {ITENS.map((i) => {
        const atual = caminho.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={atual ? "page" : undefined}>
            <Icone nome={i.icone} />
            {i.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
