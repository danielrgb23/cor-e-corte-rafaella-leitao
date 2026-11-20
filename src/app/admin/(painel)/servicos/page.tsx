import type { Metadata } from "next";
import { Formulario } from "@/components/formulario";
import { MarcarVarios } from "@/components/marcar-varios";
import { ligacoesServicos, listarColaboradores, listarServicos } from "@/lib/atendimentos";
import { brl, valorCampo } from "@/lib/formato";
import { DIAS_ABERTOS, DIAS_COMISSAO_PADRAO, DIAS_SEMANA, descreverDias } from "@/lib/regras";
import type { Colaborador, Servico } from "@/lib/tipos";
import { salvarServico } from "../../acoes";

export const metadata: Metadata = { title: "Serviços" };

function Campos({ s, equipe, marcados }: { s?: Servico; equipe: Colaborador[]; marcados: number[] }) {
  return (
    <>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="linha" style={{ padding: 0, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", alignItems: "start" }}>
        <label className="campo">
          <span>Nome do serviço</span>
          <input name="nome" defaultValue={s?.nome} required maxLength={80} autoComplete="off" />
        </label>
        <label className="campo">
          <span>Categoria</span>
          <input name="categoria" defaultValue={s?.categoria} list="categorias" required maxLength={50} autoComplete="off" />
        </label>
        <label className="campo">
          <span>Comissão (R$)</span>
          <input name="comissao" inputMode="decimal" defaultValue={s ? valorCampo(s.comissaoValor) : ""} required placeholder="0,00" />
        </label>
      </div>
      <fieldset className="campo" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="rotulo" style={{ marginBottom: 6 }}>Dias em que a comissão cai</legend>
        <div className="dias-comissao">
          {DIAS_ABERTOS.map((d) => (
            <label key={d} className="dia-marcar">
              <input type="checkbox" name={`dia${d}`} defaultChecked={(s?.comissaoDias ?? DIAS_COMISSAO_PADRAO).includes(d)} />
              <span>{DIAS_SEMANA[d]}</span>
            </label>
          ))}
        </div>
        <small>Nos dias desmarcados o serviço é registrado normalmente, mas não gera comissão.</small>
      </fieldset>
      <div className="campo">
        <span className="rotulo">Quem faz</span>
        <small style={{ marginTop: -2 }}>Só estes funcionários veem o serviço no tablet.</small>
        <MarcarVarios name="faz" marcados={marcados} grupos={[{ itens: equipe.map((c) => ({ id: c.id, rotulo: c.nome })) }]} vazio="Nenhum funcionário ativo cadastrado." />
      </div>
      {s && (
        <label className="marcar">
          <input type="checkbox" name="ativo" defaultChecked={s.ativo} /> Ativo (aparece no tablet)
        </label>
      )}
    </>
  );
}

export default async function Servicos() {
  const [lista, equipe, ligacoes] = await Promise.all([listarServicos(false), listarColaboradores(), ligacoesServicos()]);
  const ativos = new Set(equipe.map((c) => c.id));
  const quem = (id: number) => ligacoes.filter((l) => l.servicoId === id && ativos.has(l.colaboradorId)).map((l) => l.colaboradorId);
  const categorias = [...new Set(lista.map((s) => s.categoria))];
  const cols = "minmax(200px, 2fr) minmax(140px, 1fr) 90px 80px 60px";
  return (
    <>
      <header className="cabeca">
        <div>
          <h1>Serviços</h1>
          <p>A comissão fixa em reais de cada serviço, que só cai nos dias da semana marcados, e quem pode fazer o serviço. O tablet usa estes valores: o funcionário só escolhe o serviço.</p>
        </div>
      </header>

      <datalist id="categorias">
        {categorias.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <section className="bloco">
        <div className="bloco-topo">
          <h2>Cadastrar serviço</h2>
        </div>
        <Formulario acao={salvarServico} enviar="Cadastrar" limpar>
          <Campos equipe={equipe} marcados={equipe.map((c) => c.id)} />
        </Formulario>
      </section>

      <section className="bloco">
        <div className="bloco-topo" style={{ paddingBottom: 6 }}>
          <h2>Catálogo</h2>
          <span>
            {lista.filter((s) => s.ativo).length} ativos em {categorias.length} categorias
          </span>
        </div>
        <div className="lista-rolo">
          <div className="lista" style={{ "--cols": cols, "--min": "680px" } as React.CSSProperties}>
            <div className="lista-cab">
              <span>Serviço</span>
              <span className="n">Comissão</span>
              <span className="n">Quem faz</span>
              <span>Situação</span>
              <span />
            </div>
            {categorias.map((cat) => (
              <div key={cat} style={{ display: "contents" }}>
                <div className="lista-secao">
                  <span>{cat}</span>
                </div>
                {lista
                  .filter((s) => s.categoria === cat)
                  .map((s) => (
                    <details key={s.id}>
                      <summary className={`linha${s.ativo ? "" : " inativo"}`}>
                        <span>{s.nome}</span>
                        <span className="n">
                          {brl(s.comissaoValor)}
                          <span className={`pequeno ${s.comissaoDias.length || !s.comissaoValor ? "apoio" : "erro-form"}`} style={{ display: "block" }}>
                            {s.comissaoValor ? descreverDias(s.comissaoDias) : "sem comissão"}
                          </span>
                        </span>
                        <span className={`n ${quem(s.id).length ? "" : "erro-form"}`}>{quem(s.id).length === equipe.length && equipe.length ? "todos" : quem(s.id).length || "ninguém"}</span>
                        <span>
                          <span className={`pill ${s.ativo ? "pill-aprovado" : "pill-neutro"}`}>{s.ativo ? "Ativo" : "Inativo"}</span>
                        </span>
                        <span className="editar-rotulo">Editar</span>
                      </summary>
                      <Formulario acao={salvarServico}>
                        <Campos s={s} equipe={equipe} marcados={quem(s.id)} />
                      </Formulario>
                    </details>
                  ))}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
