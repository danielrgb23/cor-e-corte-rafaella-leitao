"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Avatar, Icone } from "@/components/ui";
import { brl, diaDaSemana, diaLocal, hora, mascaraData, nascimentoIso, primeiroNome } from "@/lib/formato";
import { DIAS_SEMANA, comissaoNoDia, descreverDias } from "@/lib/regras";
import type { Colaborador, Servico } from "@/lib/tipos";
import { TrocaFoto, querTrocarFoto } from "./troca-foto";
import { buscarClientes, cancelarLancamento, lancar, meusLancamentos, sair, type ClienteAchado, type MeuResumo, type ResultadoLancamento } from "../acoes-tablet";
import { Logo } from "@/components/logo";
import { normalizarTelefone } from "@/lib/telefone.mjs";

type Cliente = { tipo: "existente"; id: number; nome: string; telefone: string } | { tipo: "novo"; nome: string; telefone: string; nascimento: string };
type Item = { chave: number; servicoId: number; nome: string; comissao: number };

const OCIOSO_MS = 4 * 60 * 1000;
const SAIDA_APOS_ENVIO_S = 12;

export function Mesa({ eu, servicos }: { eu: Colaborador; servicos: Servico[] }) {
  const router = useRouter();
  const [aba, setAba] = useState<"novo" | "meus">("novo");
  const [enviado, setEnviado] = useState<Extract<ResultadoLancamento, { ok: true }> & { cliente: string } | null>(null);

  const encerrar = useCallback(async () => {
    await sair();
    router.refresh();
  }, [router]);

  // Tablet compartilhado: sem toque por alguns minutos, a sessão fecha sozinha.
  useEffect(() => {
    let t = setTimeout(encerrar, OCIOSO_MS);
    const acordar = () => {
      clearTimeout(t);
      t = setTimeout(encerrar, OCIOSO_MS);
    };
    window.addEventListener("pointerdown", acordar);
    window.addEventListener("keydown", acordar);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointerdown", acordar);
      window.removeEventListener("keydown", acordar);
    };
  }, [encerrar]);

  // Quem entrou pela câmera ao lado do nome vem só trocar a foto. Antes de pintar, para não piscar a tela de lançamento.
  const [trocandoFoto, setTrocandoFoto] = useState(false);
  useLayoutEffect(() => {
    if (querTrocarFoto(eu.id)) setTrocandoFoto(true);
  }, [eu.id]);
  if (trocandoFoto) {
    return (
      <main className="trava">
        <span />
        <div className="trava-meio">
          <TrocaFoto quem={eu} />
        </div>
        <span />
      </main>
    );
  }

  return (
    <div className="mesa">
      <header className="mesa-topo">
        <span className="marca">
          <Logo />
        </span>
        <div className="abas" role="tablist">
          <button type="button" role="tab" className="aba" aria-selected={aba === "novo"} onClick={() => setAba("novo")}>
            Novo lançamento
          </button>
          <button type="button" role="tab" className="aba" aria-selected={aba === "meus"} onClick={() => { setEnviado(null); setAba("meus"); }}>
            Meus lançamentos
          </button>
        </div>
        <div className="mesa-quem">
          <Avatar nome={eu.nome} matiz={eu.matiz} foto={eu.foto} tamanho="m" />
          <strong>{primeiroNome(eu.nome)}</strong>
          <button type="button" className="btn" onClick={encerrar}>
            <Icone nome="sair" /> Sair
          </button>
        </div>
      </header>

      {aba === "meus" ? (
        <Meus eu={eu} />
      ) : enviado ? (
        <Final r={enviado} novo={() => setEnviado(null)} sair={encerrar} />
      ) : (
        <Novo servicos={servicos} aoEnviar={setEnviado} aoPerderSessao={() => router.refresh()} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Novo({
  servicos, aoEnviar, aoPerderSessao,
}: {
  servicos: Servico[];
  aoEnviar: (r: Extract<ResultadoLancamento, { ok: true }> & { cliente: string }) => void;
  aoPerderSessao: () => void;
}) {
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [itens, setItens] = useState<Item[]>([]);
  const [obs, setObs] = useState("");
  const [comObs, setComObs] = useState(false);
  const [enviando, iniciar] = useTransition();
  const chave = useRef(0);
  const comandaRef = useRef<HTMLElement>(null);

  const adicionar = (s: Servico) => {
    chave.current += 1;
    setItens((l) => [...l, { chave: chave.current, servicoId: s.id, nome: s.nome, comissao: comissaoNoDia(s, diaDaSemana(diaLocal())) }]);
  };

  const comissaoTotal = itens.reduce((a, i) => a + i.comissao, 0);
  const falta = !cliente
    ? "Escolha o cliente para registrar."
    : !itens.length
      ? "Adicione pelo menos um serviço."
      : "";

  const enviar = () => {
    if (falta || !cliente) return;
    iniciar(async () => {
      const r = await lancar({
        cliente: cliente.tipo === "existente" ? { id: cliente.id } : { nome: cliente.nome, telefone: cliente.telefone, nascimento: cliente.nascimento },
        itens: itens.map((i) => ({ servicoId: i.servicoId })),
        obs,
      });
      if (r.ok) aoEnviar({ ...r, cliente: cliente.nome });
      else {
        toast.error(r.erro);
        if (r.sessao) aoPerderSessao();
      }
    });
  };

  return (
    <>
      <div className="mesa-corpo">
        <div className="catalogo">
          <section className="passo">
            <h2>Cliente</h2>
            <EscolhaCliente cliente={cliente} aoEscolher={setCliente} />
          </section>
          <section className="passo">
            <h2>
              Serviços <span>Toque para adicionar. A comissão vem da tabela do salão.</span>
            </h2>
            <Catalogo servicos={servicos} itens={itens} aoAdicionar={adicionar} />
          </section>
        </div>

        <aside className="comanda" ref={comandaRef} aria-label="Resumo do atendimento">
          <div className="comanda-rolo">
            <div>
              <h3>Cliente</h3>
              <p className={`comanda-cliente${cliente ? "" : " falta"}`}>{cliente ? cliente.nome : "Ainda não escolhido"}</p>
            </div>

            <div>
              <h3>Serviços feitos</h3>
              {itens.length ? (
                <>
                  <ul className="itens">
                    {itens.map((i) => (
                      <li key={i.chave}>
                        <div>
                          <strong>{i.nome}</strong>
                          {i.comissao === 0 && <small>sem comissão hoje</small>}
                        </div>
                        <span className="preco">{brl(i.comissao)}</span>
                        <button type="button" className="tirar" onClick={() => setItens((l) => l.filter((x) => x.chave !== i.chave))} aria-label={`Tirar ${i.nome}`}>
                          <Icone nome="x" tamanho={18} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="apoio">Toque nos serviços que você fez neste atendimento.</p>
              )}
            </div>

            <div className="obs">
              {comObs ? (
                <textarea value={obs} onChange={(e) => setObs(e.target.value)} maxLength={300} placeholder="Algo que a administração precisa saber?" aria-label="Observação" autoFocus />
              ) : (
                <button type="button" className="mais-gente" onClick={() => setComObs(true)}>
                  <Icone nome="mais" tamanho={18} /> Adicionar observação
                </button>
              )}
            </div>
          </div>

          <div className="comanda-pe">
            {itens.length > 0 && (
              <div className="sua-comissao">
                <span>Sua comissão</span>
                <b>{brl(comissaoTotal)}</b>
              </div>
            )}
            {itens.length > 0 && comissaoTotal === 0 && (
              <p style={{ textAlign: "left" }}>{itens.length === 1 ? "Este serviço não gera" : "Estes serviços não geram"} comissão {[0, 6].includes(diaDaSemana(diaLocal())) ? "no" : "na"} {DIAS_SEMANA[diaDaSemana(diaLocal())].toLowerCase()}.</p>
            )}
            <button type="button" className="btn btn-mel btn-g" onClick={enviar} disabled={!!falta || enviando}>
              {enviando ? "Registrando…" : "Registrar atendimento"}
            </button>
            <p>{falta}</p>
          </div>
        </aside>
      </div>

      {itens.length > 0 && (
        <div className="atalho-comanda">
          <span className="num">
            {itens.length} {itens.length === 1 ? "serviço" : "serviços"} · {brl(comissaoTotal)} de comissão
          </span>
          <button type="button" className="btn btn-mel" onClick={() => comandaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            Revisar e registrar
          </button>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

function EscolhaCliente({ cliente, aoEscolher }: { cliente: Cliente | null; aoEscolher: (c: Cliente | null) => void }) {
  const [termo, setTermo] = useState("");
  const [achados, setAchados] = useState<ClienteAchado[] | null>(null);
  const [novo, setNovo] = useState<{ nome: string; telefone: string; nascimento: string } | null>(null);
  const pedido = useRef(0);

  useEffect(() => {
    const t = termo.trim();
    if (t.length < 2) {
      setAchados(null);
      return;
    }
    const meu = ++pedido.current;
    const espera = setTimeout(async () => {
      const r = await buscarClientes(t);
      if (meu === pedido.current) setAchados(r);
    }, 220);
    return () => clearTimeout(espera);
  }, [termo]);

  if (cliente) {
    return (
      <div className="cliente-ok">
        <div>
          <strong>{cliente.nome}</strong>
          <span>{cliente.tipo === "novo" ? "Cliente novo" : cliente.telefone || "Cliente da casa"}</span>
        </div>
        <button type="button" className="btn" onClick={() => { aoEscolher(null); setTermo(""); setNovo(null); }}>
          Trocar
        </button>
      </div>
    );
  }

  if (novo) {
    const nascInvalido = novo.nascimento.length > 0 && !nascimentoIso(novo.nascimento);
    const telOk = !!normalizarTelefone(novo.telefone);
    const telDigitado = novo.telefone.replace(/\D/g, "").length >= 10;
    const ok = novo.nome.trim().length >= 2 && telOk && !nascInvalido;
    return (
      <form
        className="cliente-novo"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) aoEscolher({ tipo: "novo", nome: novo.nome.trim(), telefone: novo.telefone, nascimento: novo.nascimento });
        }}
      >
        <label className="campo">
          <span>Nome do cliente</span>
          <input value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} autoComplete="off" autoCapitalize="words" enterKeyHint="next" autoFocus />
        </label>
        <label className="campo">
          <span>WhatsApp</span>
          <input
            value={novo.telefone}
            onChange={(e) => setNovo({ ...novo, telefone: e.target.value })}
            inputMode="tel"
            autoComplete="off"
            placeholder="(81) 9 0000-0000"
            enterKeyHint="done"
            required
            aria-invalid={telDigitado && !telOk}
          />
          <small>{telDigitado && !telOk ? "Número inválido. Use DDD + celular." : "Obrigatório, com DDD."}</small>
        </label>
        <label className="campo">
          <span>Data de nascimento</span>
          <input
            value={novo.nascimento}
            onChange={(e) => setNovo({ ...novo, nascimento: mascaraData(e.target.value) })}
            inputMode="numeric"
            autoComplete="off"
            placeholder="DD/MM/AAAA"
            maxLength={10}
            enterKeyHint="done"
            aria-invalid={nascInvalido && novo.nascimento.length === 10}
          />
          <small>{nascInvalido && novo.nascimento.length === 10 ? "Data inválida." : "Opcional."}</small>
        </label>
        <div className="acoes">
          <button type="button" className="btn btn-g btn-liso" onClick={() => setNovo(null)}>
            Voltar
          </button>
          <button type="submit" className="btn btn-escuro btn-g" disabled={!ok}>
            Usar este cliente
          </button>
        </div>
      </form>
    );
  }

  const t = termo.trim();
  return (
    <>
      <div className="busca">
        <Icone nome="busca" tamanho={20} />
        <input value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Nome ou telefone do cliente" autoComplete="off" autoCapitalize="words" enterKeyHint="search" aria-label="Buscar cliente" />
      </div>
      {t.length >= 2 && (
        <ul className="achados">
          {achados?.map((c) => (
            <li key={c.id}>
              <button type="button" className="achado" onClick={() => aoEscolher({ tipo: "existente", ...c })}>
                <strong>{c.nome}</strong>
                <span className="fim">{c.telefone}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="achado novo" onClick={() => setNovo({ nome: /\d{4}/.test(t) ? "" : t, telefone: /\d{4}/.test(t) ? t : "", nascimento: "" })}>
              <Icone nome="mais" tamanho={18} />
              {achados && !achados.length ? `Ninguém com “${t}”. Cadastrar cliente novo` : "Cadastrar cliente novo"}
            </button>
          </li>
        </ul>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function Catalogo({ servicos, itens, aoAdicionar }: { servicos: Servico[]; itens: Item[]; aoAdicionar: (s: Servico) => void }) {
  const categorias = useMemo(() => [...new Set(servicos.map((s) => s.categoria))], [servicos]);
  const [categoria, setCategoria] = useState<string>(categorias[0] ?? "");
  const [termo, setTermo] = useState("");
  
  const t = semAcento(termo.trim());
  const lista = t ? servicos.filter((s) => semAcento(s.nome).includes(t)) : servicos.filter((s) => s.categoria === categoria);
  const qtd = (id: number) => itens.filter((i) => i.servicoId === id).length;

  if (!servicos.length) return <p className="vazio">Nenhum serviço liberado para você ainda. Peça à administração para marcar os seus serviços.</p>;

  return (
    <>
      <div className="busca">
        <Icone nome="busca" tamanho={20} />
        <input value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Buscar serviço" autoComplete="off" enterKeyHint="search" aria-label="Buscar serviço" />
      </div>
      {!t && (
        <div className="chips" role="group" aria-label="Categorias">
          {categorias.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={c === categoria} onClick={() => setCategoria(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
      {lista.length ? (
        <ul className="servicos">
          {lista.map((s) => {
            const n = qtd(s.id);
            const hoje = comissaoNoDia(s, diaDaSemana(diaLocal()));
            return (
              <li key={s.id}>
                <button type="button" className="servico" onClick={() => aoAdicionar(s)}>
                  <span className="servico-nome">
                    <strong>{s.nome}</strong>
                    {(() => {
                      const partes = [
                        t ? s.categoria : null,
                        s.comissaoValor && s.comissaoDias.length < 6 ? `comissão: ${descreverDias(s.comissaoDias)}` : null,
                      ].filter(Boolean);
                      return partes.length ? <span>{partes.join(" · ")}</span> : null;
                    })()}
                  </span>
                  {n > 0 && <span className="servico-qtd" aria-label={`${n} na comanda`}>{n}</span>}
                  <span className="servico-preco">{hoje ? brl(hoje) : "sem comissão hoje"}</span>
                  <span className="servico-mais">
                    <Icone nome="mais" tamanho={18} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="vazio">Nenhum serviço com “{termo.trim()}”.</p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

function Final({ r, novo, sair }: { r: Extract<ResultadoLancamento, { ok: true }> & { cliente: string }; novo: () => void; sair: () => void }) {
  const [resta, setResta] = useState(SAIDA_APOS_ENVIO_S);

  useEffect(() => {
    if (resta <= 0) {
      sair();
      return;
    }
    const t = setTimeout(() => setResta((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resta, sair]);

  return (
    <div className="final">
      <div className="final-caixa">
        <span className="final-selo">
          <Icone nome="certo" tamanho={32} />
        </span>
        <div>
          <h1>Atendimento registrado</h1>
          <p className="apoio" style={{ marginTop: 8 }}>
            A comissão já entrou na sua conta. Errou algo? Apague em “Meus lançamentos”.
          </p>
        </div>
        <dl>
          <div>
            <dt>Cliente</dt>
            <dd>{r.cliente}</dd>
          </div>
          <div>
            <dt>Sua comissão</dt>
            <dd>{brl(r.minhaComissao)}</dd>
          </div>
        </dl>
        <div className="final-acoes">
          <button type="button" className="btn btn-escuro btn-g" onClick={novo}>
            Lançar outro atendimento
          </button>
          <button type="button" className="btn btn-g" onClick={sair}>
            Sair agora ({resta} s)
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Meus({ eu }: { eu: Colaborador }) {
  const [dados, setDados] = useState<MeuResumo | null>(null);
  const [falhou, setFalhou] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const r = await meusLancamentos();
      if (r) setDados(r);
      else setFalhou(true);
    } catch {
      setFalhou(true);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const cancelar = async (id: number) => {
    const r = await cancelarLancamento(id);
    if (r.ok) toast.success("Lançamento apagado.");
    else toast.error(r.erro ?? "Não foi possível cancelar.");
    void carregar();
  };

  if (falhou) return <div className="meus"><p className="vazio">Não foi possível carregar. Saia e entre de novo com seu PIN.</p></div>;
  if (!dados) return <div className="meus" aria-busy="true"><p className="vazio">Carregando seus lançamentos…</p></div>;

  return (
    <div className="meus">
      <section className="passo">
        <h2>Este mês</h2>
        <dl className="faixa" style={{ margin: 0, "--n": 2 } as React.CSSProperties}>
          <div>
            <dt>A receber</dt>
            <dd className="lider">{brl(dados.mes.aReceber)}</dd>
            <span className="d">comissão ainda não paga</span>
          </div>
          <div>
            <dt>Comissão no mês</dt>
            <dd>{brl(dados.mes.comissao)}</dd>
            <span className="d">
              em {dados.mes.atendimentos} {dados.mes.atendimentos === 1 ? "atendimento" : "atendimentos"}
            </span>
          </div>
        </dl>
      </section>

      <section className="passo">
        <h2>
          Hoje <span>{dados.hoje.length ? `${dados.hoje.length} ${dados.hoje.length === 1 ? "lançamento" : "lançamentos"}` : ""}</span>
        </h2>
        {dados.hoje.length ? (
          <div className="cartoes">
            {dados.hoje.map((a) => {
              const minha = a.partes.find((p) => p.colaboradorId === eu.id);
              return (
                <article className="lanc" key={a.id}>
                  <div className="lanc-topo">
                    <span className="apoio num">{hora(a.criadoEm)}</span>
                    <strong>{a.cliente.nome}</strong>
                    <span className="fim">
                      <span className="lanc-total">{brl(minha?.valor ?? 0)}</span>
                    </span>
                  </div>
                  <ul className="lanc-itens">
                    {a.itens.map((i, k) => (
                      <li key={k}>
                        <span>
                          {i.nome}
                          {i.opcao ? ` · ${i.opcao}` : ""}
                        </span>
                        <span>{brl(i.comissao)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="lanc-pe">
                    <span className="apoio">
                      Sua comissão: <b className="num" style={{ color: "var(--ink)" }}>{brl(minha?.valor ?? 0)}</b>
                    </span>
                    {a.lancadoPor.id === eu.id && !a.partes.some((p) => p.pago) && (
                      <span className="fim">
                        <button type="button" className="btn btn-perigo" onClick={() => cancelar(a.id)}>
                          Apagar lançamento
                        </button>
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="vazio">Você ainda não lançou nada hoje.</p>
        )}
      </section>
    </div>
  );
}
