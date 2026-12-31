const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");
const { test } = require("node:test");
const { analisarSenha } = require("../script");

test("awards 20 points at each length cutoff", () => {
    for (const [length, pontos] of [[7, 15], [8, 35], [11, 35], [12, 55]]) {
        assert.equal(analisarSenha("a".repeat(length)).pontos, pontos, `length ${length}`);
    }
});

for (const [senha, regra] of [["A", "uppercase"], ["a", "lowercase"], ["1", "digit"], ["!", "special character"]]) {
    test(`awards 15 points for a ${regra}`, () => {
        assert.equal(analisarSenha(senha).pontos, 15);
        assert.equal(analisarSenha(senha.repeat(2)).pontos, 15);
    });
}

test("classifies the closest attainable scores below and at both cutoffs", () => {
    for (const [senha, pontos, nivel] of [
        ["Aa1", 45, "SENHA FRACA"],
        ["abcdefg1", 50, "SENHA MODERADA"],
        ["Abcdefghijkl", 70, "SENHA MODERADA"],
        ["Abcdef1!", 80, "SENHA FORTE"]
    ]) {
        const resultado = analisarSenha(senha);
        assert.equal(resultado.pontos, pontos, senha);
        assert.equal(resultado.nivel, nivel, senha);
    }
});

test("reports all missing requirements in order for empty input", () => {
    assert.deepEqual(analisarSenha(""), {
        pontos: 0,
        nivel: "SENHA FRACA",
        problemas: [
            "Senha possui menos de 8 caracteres.",
            "Adicione letras maiúsculas.",
            "Adicione letras minúsculas.",
            "Adicione números.",
            "Adicione caracteres especiais."
        ]
    });
});

test("reports only the missing requirements for a partial match", () => {
    assert.deepEqual(analisarSenha("abcdefgh").problemas, [
        "Adicione letras maiúsculas.",
        "Adicione números.",
        "Adicione caracteres especiais."
    ]);
});

test("counts accented letters by case, not as special characters", () => {
    for (const [senha, problema] of [
        ["É", "Adicione letras minúsculas."],
        ["é", "Adicione letras maiúsculas."],
        ["E\u0301", "Adicione letras minúsculas."],
        ["e\u0301", "Adicione letras maiúsculas."],
        ["q\u0301", "Adicione letras maiúsculas."]
    ]) {
        assert.deepEqual(analisarSenha(senha), {
            pontos: 15,
            nivel: "SENHA FRACA",
            problemas: [
                "Senha possui menos de 8 caracteres.",
                problema,
                "Adicione números.",
                "Adicione caracteres especiais."
            ]
        });
    }
});

test("counts a digit keycap emoji as both a digit and a special character", () => {
    assert.deepEqual(analisarSenha("1️⃣"), {
        pontos: 30,
        nivel: "SENHA FRACA",
        problemas: [
            "Senha possui menos de 8 caracteres.",
            "Adicione letras maiúsculas.",
            "Adicione letras minúsculas."
        ]
    });
});

test("scores decomposed accents by their NFC length at both cutoffs", () => {
    for (const [length, pontos, nivel] of [
        [7, 45, "SENHA FRACA"],
        [8, 65, "SENHA MODERADA"],
        [11, 65, "SENHA MODERADA"],
        [12, 85, "SENHA FORTE"]
    ]) {
        const senha = "E\u0301e\u03011" + "a".repeat(length - 3);
        const problemas = ["Adicione caracteres especiais."];
        if (length < 8) {
            problemas.unshift("Senha possui menos de 8 caracteres.");
        }
        assert.deepEqual(analisarSenha(senha), { pontos, nivel, problemas });
    }
});

test("uses Unicode code points at both length cutoffs", () => {
    for (const [length, pontos] of [[4, 15], [7, 15], [8, 35], [11, 35], [12, 55]]) {
        assert.equal(analisarSenha("🙂".repeat(length)).pontos, pontos, `length ${length}`);
    }
});

test("caps the score at 100 for a very long password that meets every rule", () => {
    assert.deepEqual(analisarSenha("Ab1!".repeat(25000)), {
        pontos: 100,
        nivel: "SENHA FORTE",
        problemas: []
    });
});

const scriptPath = join(__dirname, "..", "script.js");

function executarTerminalInterativo(input) {
    return spawnSync(process.execPath, ["-e", `
        process.stdin.isTTY = true;
        process.stdin.setRawMode = () => {};
        process.argv = [process.execPath, ${JSON.stringify(scriptPath)}];
        require("node:module").runMain();
    `], { input, encoding: "utf8", timeout: 5000 });
}

test("interactive input supports editing without echoing the password", () => {
    const resultado = executarTerminalInterativo("abcX\x7f!\r");
    assert.ifError(resultado.error);
    assert.equal(resultado.status, 0);
    assert.equal(resultado.stderr, "");
    assert.match(resultado.stdout, /Digite uma senha para analisar: \n/);
    assert.match(resultado.stdout, /Pontuação: 30\/100/);
    assert.doesNotMatch(resultado.stdout, /abc|\x1b/);
});

test("an empty interactive submission prints a weak-password report", () => {
    const resultado = executarTerminalInterativo("\r");
    assert.ifError(resultado.error);
    assert.equal(resultado.status, 0);
    assert.equal(resultado.stderr, "");
    assert.match(resultado.stdout, /Pontuação: 0\/100/);
});

test("Ctrl+C cancels interactive input without exposing it or printing a report", () => {
    const resultado = executarTerminalInterativo("nao-exibir\x03");
    assert.ifError(resultado.error);
    assert.equal(resultado.status, 130);
    assert.equal(resultado.stderr, "");
    assert.match(resultado.stdout, /Digite uma senha para analisar: \n/);
    assert.doesNotMatch(resultado.stdout, /nao-exibir|RELATÓRIO/);
});

test("importing the analyzer does not start the CLI", () => {
    const resultado = spawnSync(process.execPath, ["-e", `require(${JSON.stringify(scriptPath)})`], {
        encoding: "utf8",
        timeout: 5000
    });
    assert.ifError(resultado.error);
    assert.equal(resultado.status, 0);
    assert.equal(resultado.stderr, "");
    assert.equal(resultado.stdout, "");
});

test("the CLI reads a password from stdin and prints the complete report", () => {
    for (const [senha, relatorio] of [
        ["Abc123!@#xyz", [
            "Pontuação: 100/100",
            "Nível: SENHA FORTE",
            "",
            "Problemas encontrados:",
            "Nenhum problema encontrado!"
        ]],
        ["abc", [
            "Pontuação: 15/100",
            "Nível: SENHA FRACA",
            "",
            "Problemas encontrados:",
            "1. Senha possui menos de 8 caracteres.",
            "2. Adicione letras maiúsculas.",
            "3. Adicione números.",
            "4. Adicione caracteres especiais."
        ]]
    ]) {
        const resultado = spawnSync(process.execPath, [scriptPath], {
            input: `${senha}\n`,
            encoding: "utf8",
            timeout: 5000
        });
        assert.ifError(resultado.error);
        assert.equal(resultado.status, 0);
        assert.equal(resultado.stderr, "");
        assert.equal(resultado.stdout, [
            "",
            "================================",
            "       CYBERSCAN CLI",
            "    ANALISADOR DE SENHAS",
            "================================",
            "",
            "Digite uma senha para analisar: ",
            "========== RELATÓRIO ==========",
            ...relatorio,
            "",
            "================================",
            "       ANÁLISE CONCLUÍDA",
            "================================",
            "",
            ""
        ].join("\n"));
    }
});
