"""Confere, no CI, o histórico das migrações do banco e a remoção de dado sem declaração.

  python3 .github/scripts/conferir_migracoes.py                 # no GitHub Actions, pelo evento
  python3 .github/scripts/conferir_migracoes.py --base origin/main   # na máquina, antes do PR

ERRO (código 1):
- a migração que já estava na base e mudou, sumiu ou trocou de nome: o que foi publicado não se edita, corrige-se
  numa migração nova;
- o arquivo novo que não é `<pasta nova>/migration.sql`, e a pasta nova que ordena antes de uma já publicada (o
  Prisma aplica pela ordem do nome: o banco que já existe e o banco criado do zero rodariam em ordens diferentes);
- a migração nova que remove dado direto (`DROP TABLE`, `DROP SCHEMA`, `TRUNCATE`, `ALTER TABLE ... DROP` de coluna,
  `DELETE` sem `WHERE`) sem a declaração na primeira linha: `-- destrutiva: <o que se perde> | <como se recupera>`;
- a falta do `migration_lock.toml`.
Não confere, e fica para quem lê o SQL (`knowledge/migracoes.md`): a troca de tipo, o `SET NOT NULL`, o `RENAME`,
o índice, a restrição, o `UPDATE` em massa, o `DELETE` com `WHERE` que pega tudo, e o SQL dentro de função ou de
`EXECUTE`. A declaração diz que alguém olhou; se ela é verdadeira, quem confere é a revisão.
O histórico se compara pela árvore do git (caminho, modo e conteúdo), e não pelo diff: pega a edição, a exclusão e a
troca de nome sem depender da heurística de similaridade. No PR, a base é o primeiro pai do commit de merge que o
`actions/checkout` testa; no push, o `before` do evento, que cobre o push de vários commits. Pede `fetch-depth: 0`.
Só a biblioteca padrão, para rodar no CI sem instalar nada.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

PASTA = "apps/api/prisma/migrations/"
LOCK = PASTA + "migration_lock.toml"
ZERO = "0" * 40
MARCA = "-- destrutiva:"
VAZIOS = {"", "todo", "...", "?", "a definir"}


def git(*args: str) -> bytes:
    return subprocess.check_output(["git", *args], stderr=subprocess.DEVNULL)


def sha(valor) -> str:
    if not isinstance(valor, str) or not re.fullmatch("[0-9a-f]{40}", valor) or valor == ZERO:
        raise ValueError("o SHA do evento falta ou não é um SHA")
    return valor


def intervalo(evento: str, dados: dict, ponta: str) -> str | None:
    """A revisão contra a qual a ponta se compara. None: tudo entra como novo (o primeiro push da referência)."""
    if git("rev-parse", "HEAD").decode().strip() != sha(ponta):
        raise ValueError("o checkout não está no commit do evento")
    if evento == "pull_request":
        pais = git("show", "-s", "--format=%P", ponta).decode().split()
        if len(pais) != 2 or pais[1] != sha(dados["pull_request"]["head"]["sha"]):
            raise ValueError("o checkout do PR não é o commit de merge com os dois pais (falta o fetch-depth: 0?)")
        return pais[0]
    if evento == "push" and sha(dados["after"]) == ponta:
        if dados.get("created") is True and dados["before"] == ZERO:
            return None
        return sha(dados["before"])
    raise ValueError(f"o evento {evento!r} não diz contra o que comparar")


def arvore(revisao: str | None) -> dict[str, tuple[bytes, str]]:
    """caminho -> (modo, id do conteúdo) de tudo o que a revisão tem na pasta das migrações."""
    if revisao is None:
        return {}
    arquivos = {}
    for item in git("ls-tree", "-rz", "--full-tree", revisao, "--", PASTA).split(b"\0"):
        if item:
            meta, caminho = item.split(b"\t", 1)
            modo, _, oid = meta.split()
            arquivos[caminho.decode("utf-8")] = (modo, oid.decode("ascii"))
    return arquivos


# O SQL em pedaços: comentário de linha, abertura de comentário de bloco, texto (E'...', '...', $tag$...$tag$),
# identificador citado, palavra e sinal. Texto e identificador citado viram "ID": o que está escrito dentro deles
# não é instrução.
PEDACO = re.compile(
    r"""--[^\r\n]*|/\*|[Ee]'(?:''|\\.|[^'\\])*'|'(?:''|[^'])*'|"(?:[^"]|"")*" """
    r"""|(?P<tag>\$(?:[^\W\d]\w*)?\$).*?(?P=tag)|[\w][\w$]*|[^\s]""",
    re.S | re.X,
)


def instrucoes(sql: str):
    """Cada instrução em maiúsculas, sem comentário, com os textos e os nomes citados trocados por ID."""
    palavras: list[str] = []
    pos = 0
    while m := PEDACO.search(sql, pos):
        pos = m.end()
        t = m.group()
        if t.startswith("--"):
            continue
        if t == "/*":  # o comentário de bloco do PostgreSQL aninha
            nivel = 1
            for marca in re.finditer(r"/\*|\*/", sql[pos:]):
                nivel += 1 if marca.group() == "/*" else -1
                if not nivel:
                    pos += marca.end()
                    break
            else:
                raise ValueError("comentário de bloco sem fim no SQL")
        elif t == ";":
            yield " ".join(palavras)
            palavras = []
        elif t[0] in "\"'$" or t[:2].upper() == "E'":
            palavras.append("ID")
        else:
            palavras.append(t.upper())
    if palavras:
        yield " ".join(palavras)


def riscos(sql: str):
    """As remoções diretas de dado. O resto do risco é da leitura do SQL, e não desta trava."""
    for s in instrucoes(sql):
        if re.match(r"^(DROP (TABLE|SCHEMA)|TRUNCATE)\b", s):
            yield " ".join(s.split()[:2]) if s.startswith("DROP") else "TRUNCATE"
        if s.startswith("ALTER TABLE ") and re.search(
            r"\bDROP (?!CONSTRAINT\b|DEFAULT\b|EXPRESSION\b|IDENTITY\b|NOT NULL\b)", s
        ):
            yield "DROP de coluna"
        if s.startswith("DELETE FROM "):
            nivel = 0
            for t in s.split():
                nivel += (t == "(") - (t == ")")
                if not nivel and t == "WHERE":
                    break
            else:
                yield "DELETE sem WHERE"


def declarado(sql: str) -> bool:
    """A primeira linha não vazia é a declaração, com as duas partes preenchidas de verdade."""
    linha = sql.lstrip().partition("\n")[0].strip()
    if not linha.startswith(MARCA):
        return False
    partes = linha.removeprefix(MARCA).split("|")
    return len(partes) == 2 and all(p.strip().lower() not in VAZIOS and "<" not in p for p in partes)


def erros(base: str | None, ponta: str):
    antes, depois = arvore(base), arvore(ponta)
    if LOCK not in depois:
        yield f"{LOCK} não está no repositório: ele diz ao Prisma qual é o banco das migrações"
    for caminho in sorted(antes):
        if antes[caminho] != depois.get(caminho):
            yield (f"{caminho} já estava publicado e mudou ou sumiu. Restaure o original e faça a correção numa "
                   "migração nova: o banco que já aplicou este arquivo não o aplica de novo")
    publicadas = {c[len(PASTA):].split("/")[0] for c in antes if c.endswith("/migration.sql")}
    ultima = max(publicadas, default="")
    for caminho in sorted(depois.keys() - antes.keys() - {LOCK}):
        modo, oid = depois[caminho]
        resto = caminho[len(PASTA):]
        pasta = resto.split("/")[0]
        if modo != b"100644" or not re.fullmatch(r"[^/]+/migration\.sql", resto) or pasta in publicadas:
            yield f"{caminho} está fora do padrão: a migração nova é uma pasta nova com um migration.sql"
            continue
        if pasta < ultima:
            yield (f"{caminho} ordena antes de {ultima}, que já está publicada. Renomeie a pasta com a data e a "
                   "hora de agora: o Prisma aplica pela ordem do nome")
        sql = git("cat-file", "blob", oid).decode("utf-8-sig")
        achados = sorted(set(riscos(sql)))
        if achados and not declarado(sql):
            yield (f"{caminho} remove dado ({', '.join(achados)}) sem a declaração. Se a remoção é a intenção, "
                   f"a primeira linha do arquivo diz '{MARCA} <o que se perde> | <como se recupera>', com texto "
                   "de verdade; se era para renomear, troque por RENAME (knowledge/migracoes.md)")


def revisoes(argv: list[str]) -> tuple[str | None, str] | None:
    """(base, ponta) a comparar; None quando não há contra o que comparar (a execução manual)."""
    if "--base" in argv:
        ponta = git("rev-parse", "HEAD").decode().strip()
        return git("merge-base", argv[argv.index("--base") + 1], ponta).decode().strip(), ponta
    evento = os.environ["GITHUB_EVENT_NAME"]
    if evento == "workflow_dispatch":
        return None
    dados = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    ponta = os.environ["GITHUB_SHA"]
    return intervalo(evento, dados, ponta), ponta


def main(argv: list[str]) -> int:
    try:
        par = revisoes(argv)
        if par is None:
            print("::warning::Execução manual: o histórico das migrações não foi conferido (não há base de comparação).")
            return 0
        problemas = list(erros(*par))
    except (KeyError, IndexError, OSError, ValueError, subprocess.CalledProcessError) as exc:
        print(f"ERRO: não deu para conferir as migrações ({exc}). No CI, confira o fetch-depth: 0 do checkout; "
              "na máquina, passe --base <revisão>.")
        return 1
    for problema in problemas:
        print(f"ERRO: {problema}")
    print(f"{len(problemas)} ERRO")
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
