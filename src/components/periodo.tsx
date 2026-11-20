import Link from "next/link";
import type { Periodo } from "@/lib/metricas";

const OPCOES = [
  ["hoje", "Hoje"],
  ["7d", "7 dias"],
  ["mes", "Este mês"],
  ["mes-passado", "Mês passado"],
  ["30d", "30 dias"],
] as const;

/** Seletor de período por links (funciona sem JavaScript) e um intervalo livre. */
export function SeletorPeriodo({ base, periodo }: { base: string; periodo: Periodo }) {
  return (
    <div className="periodo">
      <div className="seg" role="group" aria-label="Período">
        {OPCOES.map(([chave, rotulo]) => (
          <Link key={chave} href={`${base}?p=${chave}`} aria-current={periodo.chave === chave ? "true" : undefined}>
            {rotulo}
          </Link>
        ))}
      </div>
      <form action={base} method="get">
        <input type="hidden" name="p" value="custom" />
        <input type="date" name="de" defaultValue={periodo.de} aria-label="De" required />
        a
        <input type="date" name="ate" defaultValue={periodo.ate} aria-label="Até" required />
        <button type="submit" className="btn">Ver</button>
      </form>
    </div>
  );
}
