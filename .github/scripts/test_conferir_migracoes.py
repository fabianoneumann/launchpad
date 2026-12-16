"""Os testes do conferir_migracoes.py, sem rede: o SQL em tabela, e o histórico em repositórios git descartáveis,
pela mesma entrada que o CI usa (o evento em arquivo e as variáveis do GitHub Actions)."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import conferir_migracoes as cm  # noqa: E402

DECLARACAO = "-- destrutiva: apaga os apelidos | restaurar a coluna do backup de antes\n"
DROP = 'ALTER TABLE "users" DROP COLUMN "apelido";'


class SQL(unittest.TestCase):
    def test_tabela(self):
        # (o SQL, remove dado?, a declaração vale?)
        casos = [
            ("drop table if exists t cascade", True, False),
            ("DROP SCHEMA x CASCADE;", True, False),
            (DROP, True, False),
            ("ALTER\nTABLE t ADD x int,\nDROP /* A /* B */ C */ COLUMN y;", True, False),
            ('alter table only t drop "campo antigo";', True, False),
            ("TRUNCATE t;", True, False),
            ("delete from t using (select id from a where id=1) z;", True, False),
            ("DELETE FROM t; SELECT * FROM t WHERE x;", True, False),
            ("DELETE FROM t WHERE id=42;", False, False),
            ("-- DROP TABLE x;\n/* TRUNCATE t; */ SELECT 1;", False, False),
            ("SELECT 'x''; DROP TABLE y;', \"TRUNCATE\";", False, False),
            (r"SELECT E'x\'; DROP TABLE y;';", False, False),
            ("SELECT $$\n" + DECLARACAO + "DROP TABLE t;$$;\n" + DROP, True, False),
            ("DO $corpo$ BEGIN EXECUTE 'DROP TABLE x'; END $corpo$;", False, False),
            ("/*\n" + DECLARACAO + "*/\n" + DROP, True, False),
            ("-- destrutiva:   \n" + DROP, True, False),
            ("-- destrutiva: <o que se perde> | <como se recupera>\n" + DROP, True, False),
            ("-- destrutiva: apaga dados | TODO\n" + DROP, True, False),
            ("-- destrutiva: apaga dados\n" + DROP, True, False),
            ("\n" + DECLARACAO + DROP, True, True),
            ("-- destrutiva: x | y\n" + DROP, True, False),
            ("-- destrutiva: linhas com idade < 18 e tipo a|b | o backup de antes, conferido\n" + DROP, True, True),
            # o cabeçalho que o Prisma escreve: a declaração vai acima dele
            (DECLARACAO + "/*\n  Warnings:\n  - You are about to drop the column.\n*/\n" + DROP, True, True),
            ("/*\n  Warnings:\n  - You are about to drop the column.\n*/\n" + DECLARACAO + DROP, True, False),
            ("WITH x AS (SELECT 1) DELETE FROM t;", True, False),
            ("WITH x AS (SELECT 1) DELETE FROM t WHERE id IN (SELECT 1);", False, False),
            ("ALTER TABLE t DROP identity;", True, False),
            ("ALTER TABLE t ALTER COLUMN x DROP IDENTITY IF EXISTS;", False, False),
            ("DROP MATERIALIZED VIEW v;", True, False),
            # o que a trava deixa para a leitura do SQL
            ("ALTER TABLE t ALTER COLUMN x DROP NOT NULL, ALTER y DROP DEFAULT;", False, False),
            ("ALTER TABLE t DROP CONSTRAINT c, ALTER x TYPE bigint;", False, False),
            ("ALTER TABLE t ALTER x SET NOT NULL;", False, False),
            ("ALTER TABLE t ADD x TEXT NOT NULL DEFAULT 'pt-BR';", False, False),
            ("ALTER TABLE t RENAME COLUMN x TO y; DROP INDEX idx;", False, False),
            ("CREATE UNIQUE INDEX a ON t (x);", False, False),
            ("ALTER TYPE role ADD VALUE 'ADMIN';", False, False),
            ("ALTER TABLE t ADD FOREIGN KEY (x) REFERENCES a ON DELETE CASCADE;", False, False),
        ]
        for sql, risco, declarado in casos:
            with self.subTest(sql=sql):
                self.assertEqual(bool(list(cm.riscos(sql))), risco)
                self.assertEqual(cm.declarado(sql), declarado)

    def test_as_migracoes_do_repositorio_passam(self):
        pasta = Path(__file__).resolve().parents[2] / cm.PASTA
        for arq in sorted(pasta.glob("*/migration.sql")):
            with self.subTest(arq=arq.parent.name):
                sql = arq.read_text(encoding="utf-8-sig")
                self.assertTrue(cm.declarado(sql) or not list(cm.riscos(sql)))


class Historico(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raiz = Path(tmp.name)
        self.git("init", "-q", "-b", "main")
        self.git("config", "user.name", "Teste")
        self.git("config", "user.email", "teste@example.invalid")
        self.git("config", "commit.gpgsign", "false")
        self.git("config", "core.autocrlf", "false")
        self.git("config", "core.hooksPath", str(self.raiz / "sem-hooks"))
        self.lock = self.raiz / cm.LOCK
        self.antiga = self.raiz / cm.PASTA / "20260101000000_base/migration.sql"
        self.nova = self.raiz / cm.PASTA / "20260201000000_outra/migration.sql"
        self.antiga.parent.mkdir(parents=True)
        self.antiga.write_text("CREATE TABLE t(id int);", encoding="utf-8")
        self.lock.write_text('provider = "postgresql"', encoding="utf-8")
        self.base = self.commit()

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.raiz, stderr=subprocess.DEVNULL).decode().strip()

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-q", "--allow-empty", "-m", "teste")
        return self.git("rev-parse", "HEAD")

    def rodar(self, args=(), env=None):
        return subprocess.run([sys.executable, str(Path(cm.__file__).resolve()), *args], cwd=self.raiz,
                              env=env, capture_output=True, text=True, encoding="utf-8")

    def conferir(self, codigo, texto="", evento="push", **dados):
        ponta = self.git("rev-parse", "HEAD")
        payload = self.raiz / ".git" / "evento.json"
        payload.write_text(json.dumps({"before": self.base, "after": ponta, **dados}), encoding="utf-8")
        env = dict(os.environ, GITHUB_EVENT_NAME=evento, GITHUB_SHA=ponta, GITHUB_EVENT_PATH=str(payload),
                   PYTHONUTF8="1")
        r = self.rodar(env=env)
        self.assertEqual(r.returncode, codigo, (r.stdout, r.stderr))
        self.assertIn(texto, r.stdout)

    def test_a_edicao_num_push_de_varios_commits(self):
        self.antiga.write_text("-- editei", encoding="utf-8")
        editada = self.commit()
        self.commit()
        self.conferir(1, "já estava publicado")
        self.conferir(0, before=editada)  # contra o commit anterior sozinho, a edição passaria: vale o before

    def test_a_exclusao_a_troca_de_nome_e_o_lock(self):
        self.nova.parent.mkdir()
        self.antiga.rename(self.nova)
        self.commit()
        self.conferir(1, "20260101000000_base")
        self.nova.rename(self.antiga)
        self.nova.parent.rmdir()
        self.commit()
        self.conferir(0)
        self.lock.unlink()
        self.commit()
        self.conferir(1, "migration_lock.toml")

    def test_a_migracao_nova(self):
        self.nova.parent.mkdir()
        self.nova.write_text("ALTER TABLE t ADD x int;", encoding="utf-8")
        self.commit()
        self.conferir(0, "0 ERRO")
        self.nova.write_text(DROP, encoding="utf-8")
        self.commit()
        self.conferir(1, "sem a declaração")
        self.nova.write_text(DECLARACAO + DROP, encoding="utf-8")
        self.commit()
        self.conferir(0)

    def test_o_arquivo_fora_do_padrao_e_a_pasta_fora_de_ordem(self):
        solto = self.raiz / cm.PASTA / "solto.sql"
        solto.write_text("SELECT 1;", encoding="utf-8")
        self.commit()
        self.conferir(1, "fora do padrão")
        solto.unlink()
        velha = self.raiz / cm.PASTA / "20250101000000_atrasada/migration.sql"
        velha.parent.mkdir()
        velha.write_text("SELECT 1;", encoding="utf-8")
        self.commit()
        # no push ao main, a pasta já entrou: avisa e não manda renomear; na máquina e no PR, recusa
        self.conferir(0, "::warning::")
        r = self.rodar(["--base", self.base], env=dict(os.environ, PYTHONUTF8="1"))
        self.assertEqual(r.returncode, 1, (r.stdout, r.stderr))
        self.assertIn("ordena antes", r.stdout)
        velha.parent.rename(velha.parent.with_name("ajuste"))
        self.commit()
        self.conferir(1, "fora do padrão")  # a pasta sem a data ordenaria depois de todas, para sempre

    def test_o_pr_com_a_base_que_andou(self):
        self.git("checkout", "-qb", "pr")
        self.nova.parent.mkdir()
        self.nova.write_text(DROP, encoding="utf-8")
        head = self.commit()
        self.git("checkout", "-q", "main")
        outra = self.raiz / cm.PASTA / "20260115000000_da_base/migration.sql"
        outra.parent.mkdir()
        outra.write_text("SELECT 1;", encoding="utf-8")
        self.commit()
        self.git("merge", "--no-ff", "-q", "-m", "merge do PR", head)
        pr = {"head": {"sha": head}}
        # a migração que só a base recebeu não conta como apagada pelo PR; a remoção sem declaração conta
        self.conferir(1, "sem a declaração", "pull_request", pull_request=pr)
        self.conferir(1, "commit de merge", "pull_request", pull_request={"head": {"sha": "1" * 40}})

    def test_o_que_nao_da_para_comparar(self):
        self.conferir(0, before=cm.ZERO, created=True)  # o primeiro push da referência: tudo é novo
        self.conferir(1, "não deu para conferir", before=cm.ZERO)
        self.conferir(1, "não deu para conferir", before="1" * 40)
        self.conferir(0, "::warning::", "workflow_dispatch")

    def test_na_maquina_com_base(self):
        self.git("checkout", "-qb", "trabalho")
        self.antiga.write_text("-- editei", encoding="utf-8")
        self.commit()
        r = self.rodar(["--base", "main"], env=dict(os.environ, PYTHONUTF8="1"))
        self.assertEqual(r.returncode, 1, (r.stdout, r.stderr))
        self.assertIn("já estava publicado", r.stdout)


if __name__ == "__main__":
    unittest.main()
