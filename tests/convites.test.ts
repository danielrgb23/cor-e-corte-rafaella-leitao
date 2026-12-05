import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FRASE_SAIR, TEMPLATE_PADRAO, CONFIG_PADRAO, linkWhatsApp, montarMensagem, textoAviso, validarConfig } from "../src/lib/convites.ts";
import { normalizarTelefone, telefoneLegivel } from "../src/lib/telefone.mjs";

describe("normalização de telefone", () => {
  it("aceita os formatos comuns e devolve E.164 sem +", () => {
    for (const t of ["(81) 99999-8888", "81999998888", "+55 81 99999-8888", "55 (81) 9 9999-8888", "081 99999-8888"]) {
      assert.equal(normalizarTelefone(t), "5581999998888", t);
    }
  });
  it("acrescenta o 9 em celular antigo de 8 dígitos", () => {
    assert.equal(normalizarTelefone("(81) 8353-5612"), "5581983535612");
  });
  it("recusa vazio, fixo, curto e números de preenchimento", () => {
    for (const t of ["", null, "123", "(81) 3333-4444", "(81) 99999-9999", "(81) 00000-0000", "(81) 9999-9999", "(00) 99123-4567"]) {
      assert.equal(normalizarTelefone(t), "", String(t));
    }
  });
  it("mostra legível", () => {
    assert.equal(telefoneLegivel("5581999998888"), "(81) 99999-8888");
  });
});

describe("mensagem e link wa.me", () => {
  it("troca as variáveis do template", () => {
    const m = montarMensagem("Oi, {nome}! {dias} dias. Próximo horário de {ultimo_servico} no {salao}.", {
      nome: "maria Isabel oliveira",
      dias: 42,
      servicos: ["Escova", "Hidratação"],
    });
    assert.equal(m, "Oi, Maria! 42 dias. Próximo horário de escova e hidratação no Rafaella Leitão.");
  });
  it("usa 'beleza' quando o último serviço não é conhecido", () => {
    assert.match(montarMensagem(TEMPLATE_PADRAO, { nome: "Ana", dias: 30, servicos: [] }), /horário de beleza\?/);
  });
  it("o template padrão é válido e tem a frase de descadastro", () => {
    assert.equal(validarConfig(CONFIG_PADRAO), null);
    assert.ok(TEMPLATE_PADRAO.includes(FRASE_SAIR));
  });
  it("codifica acentos, quebras de linha e emoji", () => {
    const link = linkWhatsApp("5581999998888", "Olá, Conceição! 💇‍♀️\nAté já");
    assert.ok(link.startsWith("https://wa.me/5581999998888?text="));
    const q = link.split("?text=")[1];
    assert.ok(!/[\s\n#&?]/.test(q), "sem caracteres crus na query");
    assert.ok(q.includes("Ol%C3%A1"));
    assert.ok(q.includes("Concei%C3%A7%C3%A3o"));
    assert.ok(q.includes("%0A"));
    assert.ok(q.includes("%F0%9F%92%87%E2%80%8D%E2%99%80%EF%B8%8F"));
    assert.equal(decodeURIComponent(q), "Olá, Conceição! 💇‍♀️\nAté já");
  });
});

describe("validação da configuração", () => {
  it("não salva template sem a frase de opt-out", () => {
    assert.match(validarConfig({ ...CONFIG_PADRAO, template: "Oi, {nome}! Volte logo." }) ?? "", /descadastro/);
  });
  it("aceita a frase com outra quebra de linha no meio", () => {
    const t = `Oi, {nome}!\n${FRASE_SAIR.replace("receber ", "receber\n")}`;
    assert.equal(validarConfig({ ...CONFIG_PADRAO, template: t }), null);
  });
  it("recusa variável desconhecida e mínimo maior que máximo", () => {
    assert.match(validarConfig({ ...CONFIG_PADRAO, template: `{apelido} ${FRASE_SAIR}` }) ?? "", /\{apelido\}/);
    assert.match(validarConfig({ ...CONFIG_PADRAO, minDias: 70 }) ?? "", /maior/);
  });
});

describe("aviso do dashboard", () => {
  it("N = 0 esconde", () => {
    assert.equal(textoAviso(0, 30), null);
  });
  it("N = 1 no singular", () => {
    assert.equal(textoAviso(1, 30), "Existe 1 cliente que não retorna há 30 dias.");
  });
  it("N > 1 no plural", () => {
    assert.equal(textoAviso(12, 30), "Existem 12 clientes que não retornam há 30 dias.");
  });
});
