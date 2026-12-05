import type { Metadata } from "next";
import Link from "next/link";
import { Botao } from "@/components/formulario";
import { SeletorPeriodo } from "@/components/periodo";
import { Pessoa } from "@/components/ui";
import { buscarAtendimentos } from "@/lib/atendimentos";
import { q } from "@/lib/db";
import { brl, diaComSemana, diaCurto, hora } from "@/lib/formato";
import { PlanilhaEPagamento } from "@/components/pagar-periodo";
import { abertoNoPeriodo, lerPeriodo, saldos } from "@/lib/metricas";
import { AvisoConvites } from "../aviso-convites";
import { desfazerPagamento, excluirLancamento, pagar } from "../../acoes";

export const metadata: Metadata = { title: "Comissões" };

type Busca = { p?: string; de?: string; ate?: string; f?: string };

export default async function Comissoes({ searchParams }: { searchParams: Promise<Busca> }) {
  const sp = await searchParams;
  const periodo = lerPeriodo(sp);
  const filtro = new URLSearchParams(Object.entries({ p: sp.p, de: sp.de, ate: sp.ate }).filter(([, v]) => v) as [string, string][]).toString();
  const aqui = (extra = "") => `/admin/comissoes?${[filtro, extra].filter(Boolean).join("&")}`;
  const planilha = (extra = "") => `/admin/comissoes/planilha?${[filtro, extra].filter(Boolean).join("&")}`;

  const [linhas, abertos, pagamentos] = await Promise.all([
    saldos(periodo.de, periodo.ate),
    abertoNoPeriodo(periodo.de, periodo.ate),
    q<{ id: number; dia: string; valor: number; obs: string; nome: string; matiz: number; partes: number }>(
      `SELECT g.id, g.dia, g.valor, g.obs, c.nome, c.matiz, (SELECT COUNT(*) FROM atendimento_partes p WHERE p.pagamento_id = g.id) AS partes
       FROM pagamentos g JOIN colaboradores c ON c.id = g.colaborador_id WHERE g.dia BETWEEN ? AND ? ORDER BY g.criado_em DESC LIMIT 100`,
      [periodo.de, periodo.ate],
    ),
  ]);
  const aPagar = linhas.reduce((a, l) => a + l.aPagar, 0);
  const gerado = linhas.reduce((a, l) => a + l.geradoNoPeriodo, 0);
  const pago = linhas.reduce((a, l) => a + l.pagoNoPeriodo, 0);

  const aberto = linhas.find((l) => String(l.id) === sp.f);
  const lancamentos = aberto
    ? await buscarAtendimentos(
        "a.status = 'aprovado' AND a.id IN (SELECT atendimento_id FROM atendimento_partes WHERE colaborador_id = ? AND pagamento_id IS NULL)",
        [aberto.id],
        "a.criado_em DESC",
        300,
      )
    : [];

  return (
    <>
      <AvisoConvites />
      <header className="cabeca">
        <div>
          <h1>Comissões</h1>
          <p>A pagar soma tudo o que ainda não foi pago, de qualquer data. O período muda só as colunas de gerado e pago.</p>
        </div>
        <div className="periodo">
          <SeletorPeriodo base="/admin/comissoes" periodo={periodo} />
          <PlanilhaEPagamento
            href={planilha()}
            de={periodo.de}
            ate={periodo.ate}
            rotulo={periodo.de === periodo.ate ? diaCurto(periodo.de) : `${diaCurto(periodo.de)} a ${diaCurto(periodo.ate)}`}
            abertos={abertos}
          />
        </div>
      </header>

      <dl className="faixa" style={{ margin: 0 }}>
        <div>
          <dt className="k">A pagar agora</dt>
          <dd className="v lider">{brl(aPagar)}</dd>
          <span className="d">ainda não pago</span>
        </div>
        <div>
          <dt className="k">Gerado no período</dt>
          <dd className="v">{brl(gerado)}</dd>
          <span className="d">{periodo.rotulo.toLowerCase()}</span>
        </div>
        <div>
          <dt className="k">Pago no período</dt>
          <dd className="v">{brl(pago)}</dd>
          <span className="d">{periodo.rotulo.toLowerCase()}</span>
        </div>
      </dl>

      <section className="bloco">
        <div className="bloco-topo">
          <h2>Por funcionário</h2>
        </div>
        {linhas.length ? (
          <div className="tabela-rolo">
            <table className="tabela" style={{ marginTop: 6, minWidth: 820 }}>
              <thead>
                <tr>
                  <th>Funcionário</th>
                  <th className="n">A pagar</th>
                  <th className="n">Atendimentos</th>
                  <th className="n">Gerado no período</th>
                  <th className="n">Pago no período</th>
                  <th>Último pagamento</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.id} className={l.ativo ? undefined : "inativo"}>
                    <td>
                      <Pessoa nome={l.nome} matiz={l.matiz} />
                    </td>
                    <td className="n forte">{l.aPagar ? brl(l.aPagar) : <span className="traco">{brl(0)}</span>}</td>
                    <td className="n">{l.atendimentos}</td>
                    <td className="n">{l.geradoNoPeriodo ? brl(l.geradoNoPeriodo) : <span className="traco">{brl(0)}</span>}</td>
                    <td className="n">{l.pagoNoPeriodo ? brl(l.pagoNoPeriodo) : <span className="traco">{brl(0)}</span>}</td>
                    <td>{l.ultimoPagamento ? diaCurto(l.ultimoPagamento) : <span className="traco">nunca</span>}</td>
                    <td className="n">
                      <span className="acoes-linha">
                        {l.aPagar > 0 && (
                          <Link className="btn btn-p btn-liso" href={aberto?.id === l.id ? aqui() : aqui(`f=${l.id}`)} scroll={false}>
                            {aberto?.id === l.id ? "Fechar" : "Ver lançamentos"}
                          </Link>
                        )}
                        {l.aPagar > 0 && (
                          <details className="recusar">
                            <summary className="btn btn-p">Pagar</summary>
                            <form action={pagar} className="recusa" style={{ display: "inline-flex", justifyContent: "flex-end" }}>
                              <input type="hidden" name="colaboradorId" value={l.id} />
                              <input name="obs" placeholder="Como pagou? (Pix, dinheiro…)" maxLength={200} aria-label="Observação do pagamento" style={{ minWidth: 200 }} />
                              <Botao className="btn btn-escuro" ocupado="Registrando…">
                                Registrar {brl(l.aPagar)}
                              </Botao>
                            </form>
                          </details>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="n">{brl(aPagar)}</td>
                  <td className="n">{linhas.reduce((a, l) => a + l.atendimentos, 0)}</td>
                  <td className="n">{brl(gerado)}</td>
                  <td className="n">{brl(pago)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="sem-dados">
            <p>
              Cadastre a equipe em <Link href="/admin/funcionarios">Funcionários</Link> para acompanhar as comissões.
            </p>
          </div>
        )}
      </section>

      {aberto && (
        <section className="bloco" id="lancamentos">
          <div className="bloco-topo">
            <h2>A pagar para {aberto.nome}</h2>
            <span>
              <a href={planilha(`f=${aberto.id}`)} download>
                Planilha de {aberto.nome.split(" ")[0]} ({periodo.rotulo.toLowerCase()})
              </a>
              {" · "}
              {lancamentos.length} {lancamentos.length === 1 ? "lançamento" : "lançamentos"} · {brl(aberto.aPagar)}
            </span>
          </div>
          <div className="tabela-rolo">
            <table className="tabela" style={{ marginTop: 6, minWidth: 660 }}>
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Cliente</th>
                  <th>Serviços</th>
                  <th className="n">Comissão</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {lancamentos.map((a) => {
                  const parte = a.partes.find((p) => p.colaboradorId === aberto.id);
                  return (
                    <tr key={a.id}>
                      <td className="num" style={{ whiteSpace: "nowrap" }}>
                        {diaComSemana(a.dia)}, {hora(a.criadoEm)}
                      </td>
                      <td>{a.cliente.nome}</td>
                      <td>
                        {a.itens.map((i) => `${i.nome}${i.opcao ? ` (${i.opcao})` : ""}`).join(", ")}
                      </td>
                      <td className="n forte">{brl(parte?.valor ?? 0)}</td>
                      <td className="n">
                        {!a.partes.some((p) => p.pago) && (
                          <details className="recusar">
                            <summary className="btn btn-p btn-liso btn-perigo">Apagar</summary>
                            <form action={excluirLancamento} style={{ display: "inline-flex" }}>
                              <input type="hidden" name="id" value={a.id} />
                              <Botao className="btn btn-p btn-perigo" ocupado="Apagando…">
                                Confirmar
                              </Botao>
                            </form>
                          </details>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="bloco">
        <div className="bloco-topo">
          <h2>Pagamentos registrados</h2>
          <span>{periodo.rotulo}</span>
        </div>
        {pagamentos.length ? (
          <div className="tabela-rolo">
            <table className="tabela" style={{ marginTop: 6, minWidth: 620 }}>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Funcionário</th>
                  <th className="n">Valor</th>
                  <th className="n">Atendimentos</th>
                  <th>Observação</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pagamentos.map((g) => (
                  <tr key={g.id}>
                    <td className="num">{diaCurto(g.dia)}</td>
                    <td>
                      <Pessoa nome={g.nome} matiz={g.matiz} />
                    </td>
                    <td className="n forte">{brl(g.valor)}</td>
                    <td className="n">{g.partes}</td>
                    <td className="apoio">{g.obs || <span className="traco">{"—"}</span>}</td>
                    <td className="n">
                      <form action={desfazerPagamento}>
                        <input type="hidden" name="id" value={g.id} />
                        <Botao className="btn btn-p btn-liso" ocupado="Desfazendo…">
                          Desfazer
                        </Botao>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="sem-dados">
            <p>Nenhum pagamento registrado neste período.</p>
          </div>
        )}
      </section>
    </>
  );
}
