import type { Metadata } from "next";
import { Botao, Formulario } from "@/components/formulario";
import { FotoCampo } from "@/components/foto";
import { MarcarVarios } from "@/components/marcar-varios";
import { Pessoa } from "@/components/ui";
import { ligacoesServicos, listarColaboradores, listarServicos } from "@/lib/atendimentos";
import type { Colaborador, Servico } from "@/lib/tipos";
import { liberarTudo, salvarColaborador } from "../../acoes";

export const metadata: Metadata = { title: "Funcionários" };

function Campos({ c, servicos, marcados }: { c?: Colaborador; servicos: Servico[]; marcados: number[] }) {
  const categorias = [...new Set(servicos.map((s) => s.categoria))];
  return (
    <>
      {c && <input type="hidden" name="id" value={c.id} />}
      {c && <FotoCampo nome={c.nome} matiz={c.matiz} foto={c.foto} />}
      <div className="linha" style={{ padding: 0, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", alignItems: "start" }}>
        <label className="campo">
          <span>Nome</span>
          <input name="nome" defaultValue={c?.nome} required maxLength={60} autoComplete="off" />
        </label>
        <label className="campo">
          <span>Função</span>
          <input name="funcao" defaultValue={c?.funcao} maxLength={40} placeholder="Cabeleireira, manicure, auxiliar…" autoComplete="off" />
        </label>
        <label className="campo">
          <span>{c ? "Novo PIN" : "PIN de 4 números"}</span>
          <input name="pin" inputMode="numeric" pattern="\d{4}" maxLength={4} required={!c} autoComplete="off" placeholder={c ? "Deixe vazio para manter" : "0000"} />
          <small>{c ? "Trocar o PIN também libera um acesso bloqueado." : "É a assinatura do funcionário no tablet. Entregue em particular."}</small>
        </label>
      </div>
      <div className="campo">
        <span className="rotulo">Serviços que faz</span>
        <small style={{ marginTop: -2 }}>Só estes aparecem no tablet para este funcionário. Por padrão, todos vêm marcados: desmarque os que a pessoa não faz.</small>
        <MarcarVarios
          name="servico"
          marcados={marcados}
          grupos={categorias.map((cat) => ({ titulo: cat, itens: servicos.filter((s) => s.categoria === cat).map((s) => ({ id: s.id, rotulo: s.nome })) }))}
          vazio="Cadastre os serviços primeiro, na tela Serviços."
        />
      </div>
      {c && (
        <label className="marcar">
          <input type="checkbox" name="ativo" defaultChecked={c.ativo} /> Ativo (aparece no tablet)
        </label>
      )}
    </>
  );
}

export default async function Funcionarios() {
  const [lista, servicos, ligacoes] = await Promise.all([listarColaboradores(false), listarServicos(), ligacoesServicos()]);
  const ativos = new Set(servicos.map((s) => s.id));
  const de = (id: number) => ligacoes.filter((l) => l.colaboradorId === id && ativos.has(l.servicoId)).map((l) => l.servicoId);
  const cols = "minmax(160px, 1.4fr) minmax(120px, 1fr) 110px 110px 70px";
  return (
    <>
      <header className="cabeca">
        <div>
          <h1>Funcionários</h1>
          <p>Quem pode lançar atendimentos no tablet e quais serviços cada pessoa faz. Cada uma entra com o próprio PIN e só vê os serviços marcados aqui.</p>
        </div>
      </header>

      <section className="bloco">
        <div className="bloco-topo">
          <h2>Cadastrar funcionário</h2>
        </div>
        <Formulario acao={salvarColaborador} enviar="Cadastrar" limpar>
          <Campos servicos={servicos} marcados={servicos.map((s) => s.id)} />
        </Formulario>
      </section>

      <section className="bloco">
        <div className="bloco-topo" style={{ paddingBottom: 6 }}>
          <h2>Equipe</h2>
          <span>
            {lista.filter((c) => c.ativo).length} ativos
            {lista.length > 0 && servicos.length > 0 && (
              <form action={liberarTudo} style={{ display: "inline-flex", marginLeft: 12 }}>
                <Botao className="btn btn-p btn-liso" ocupado="Liberando…">
                  Liberar todos os serviços para todos
                </Botao>
              </form>
            )}
          </span>
        </div>
        {lista.length ? (
          <div className="lista-rolo">
            <div className="lista" style={{ "--cols": cols, "--min": "660px" } as React.CSSProperties}>
              <div className="lista-cab">
                <span>Nome</span>
                <span>Função</span>
                <span className="n">Serviços</span>
                <span>Situação</span>
                <span />
              </div>
              {lista.map((c) => (
                <details key={c.id}>
                  <summary className={`linha${c.ativo ? "" : " inativo"}`}>
                    <Pessoa nome={c.nome} matiz={c.matiz} foto={c.foto} />
                    <span className="apoio">{c.funcao || "—"}</span>
                    <span className={`n ${de(c.id).length ? "" : "erro-form"}`}>{de(c.id).length === servicos.length && servicos.length ? "todos" : de(c.id).length || "nenhum"}</span>
                    <span>
                      <span className={`pill ${c.ativo ? "pill-aprovado" : "pill-neutro"}`}>{c.ativo ? "Ativo" : "Inativo"}</span>
                    </span>
                    <span className="editar-rotulo">Editar</span>
                  </summary>
                  <Formulario acao={salvarColaborador}>
                    <Campos c={c} servicos={servicos} marcados={de(c.id)} />
                  </Formulario>
                </details>
              ))}
            </div>
          </div>
        ) : (
          <div className="sem-dados">
            <p>Ninguém cadastrado ainda. Use o formulário acima: nome, função e um PIN de 4 números.</p>
          </div>
        )}
      </section>
    </>
  );
}
