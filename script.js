const readline = require("node:readline");
const { Writable } = require("node:stream");

function analisarSenha(entrada) {
    const senha = entrada.normalize("NFC");
    let pontos = 0;
    let problemas = [];
    const comprimento = [...senha].length;

    if (comprimento >= 8) {
        pontos += 20;
    } else {
        problemas.push("Senha possui menos de 8 caracteres.");
    }

    if (comprimento >= 12) {
        pontos += 20;
    }

    if (/\p{Lu}/u.test(senha)) {
        pontos += 15;
    } else {
        problemas.push("Adicione letras maiúsculas.");
    }

    if (/\p{Ll}/u.test(senha)) {
        pontos += 15;
    } else {
        problemas.push("Adicione letras minúsculas.");
    }

    if (/[0-9]/.test(senha)) {
        pontos += 15;
    } else {
        problemas.push("Adicione números.");
    }

    const semLetras = senha.replace(/\p{L}\p{M}*/gu, "");
    if (/[^0-9]/u.test(semLetras)) {
        pontos += 15;
    } else {
        problemas.push("Adicione caracteres especiais.");
    }

    let nivel;
    if (pontos >= 80) {
        nivel = "SENHA FORTE";
    } else if (pontos >= 50) {
        nivel = "SENHA MODERADA";
    } else {
        nivel = "SENHA FRACA";
    }

    return { pontos, nivel, problemas };
}

if (require.main === module) {
    const entradaInterativa = Boolean(process.stdin.isTTY);
    const terminal = readline.createInterface({
        input: process.stdin,
        output: entradaInterativa
            ? new Writable({ write(_chunk, _encoding, callback) { callback(); } })
            : process.stdout,
        terminal: entradaInterativa,
        historySize: 0
    });

    console.log("\n================================");
    console.log("       CYBERSCAN CLI");
    console.log("    ANALISADOR DE SENHAS");
    console.log("================================\n");

    const pergunta = "Digite uma senha para analisar: ";
    if (entradaInterativa) {
        process.stdout.write(pergunta);
        terminal.once("SIGINT", () => {
            process.stdout.write("\n");
            terminal.close();
            process.exitCode = 130;
        });
    }

    terminal.question(entradaInterativa ? "" : pergunta, (senha) => {
        const { pontos, nivel, problemas } = analisarSenha(senha);

        console.log("\n========== RELATÓRIO ==========");
        console.log(`Pontuação: ${pontos}/100`);
        console.log(`Nível: ${nivel}`);
        console.log("\nProblemas encontrados:");

        if (problemas.length === 0) {
            console.log("Nenhum problema encontrado!");
        } else {
            problemas.forEach((problema, index) => {
                console.log(`${index + 1}. ${problema}`);
            });
        }

        console.log("\n================================");
        console.log("       ANÁLISE CONCLUÍDA");
        console.log("================================\n");

        terminal.close();
    });
}

module.exports = { analisarSenha };
