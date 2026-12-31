"""Import question bank files. `python -m app.importer <folder>`

Upserts on the bank's question `id`. Answers that players or reviewers added are kept. An answer
that left the bank is switched off, not deleted, because old games refer to it.
"""

import json
import sys
from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

from .config import settings
from .engine.normalize import exact_key


class BankError(ValueError):
    pass


def read_bank(folder: Path) -> list[dict]:
    questions, seen = [], {}
    for path in sorted(folder.glob("*.json")):
        try:
            rows = json.loads(path.read_text(encoding="utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise BankError(f"{path.name}: {exc}") from exc
        for row in rows:
            if row["id"] in seen:
                raise BankError(f"{row['id']} is in both {seen[row['id']]} and {path.name}")
            seen[row["id"]] = path.name
            _check(row)
            questions.append(row)
    return questions


def _check(q: dict) -> None:
    owner: dict[str, str] = {}
    for answer in q["answers"]:
        for label in (answer["canonical"], *answer["aliases"]):
            key = exact_key(label)
            if not key or owner.setdefault(key, answer["canonical"]) != answer["canonical"]:
                raise BankError(f"{q['id']}: {label!r} is empty or belongs to two answers")


def import_bank(conn: psycopg.Connection, questions: list[dict]) -> int:
    for q in questions:
        (question_id,) = conn.execute(
            """
            insert into questions (external_id, category_slug, prompt_hinglish, prompt_en,
              prompt_hi, hint, validation_rule, difficulty, round_types, picture, sources, as_of)
            values (%(id)s, %(category)s, %(prompt_hinglish)s, %(prompt_en)s, %(prompt_hi)s,
              %(hint)s, %(validation_rule)s, %(difficulty)s, %(round_types)s, %(picture)s,
              %(sources)s, %(as_of)s)
            on conflict (external_id) do update set
              category_slug = excluded.category_slug, prompt_hinglish = excluded.prompt_hinglish,
              prompt_en = excluded.prompt_en, prompt_hi = excluded.prompt_hi,
              hint = excluded.hint, validation_rule = excluded.validation_rule,
              difficulty = excluded.difficulty, round_types = excluded.round_types,
              picture = excluded.picture, sources = excluded.sources, as_of = excluded.as_of,
              updated_at = now()
            returning id
            """,
            {**q, "picture": Jsonb(q["picture"]) if q.get("picture") else None},
        ).fetchone()
        conn.execute(
            "update answers set active = false where question_id = %s and source = 'curated'",
            (question_id,),
        )
        conn.execute(
            "delete from answer_aliases where question_id = %s and source = 'curated'",
            (question_id,),
        )
        # Two batches per question instead of a network round trip per answer and alias.
        pending = []
        with conn.pipeline() as pipeline:
            for a in q["answers"]:
                cursor = conn.execute(
                    """
                    insert into answers (question_id, canonical, display_hi, normalized, seed_weight,
                      fun_fact, source_url)
                    values (%s, %s, %s, %s, %s, %s, %s)
                    on conflict (question_id, normalized) do update set
                      canonical = excluded.canonical, display_hi = excluded.display_hi,
                      seed_weight = excluded.seed_weight, fun_fact = excluded.fun_fact,
                      source_url = excluded.source_url, source = 'curated', active = true
                    returning id
                    """,
                    (question_id, a["canonical"], a["display_hi"], exact_key(a["canonical"]),
                     a["seed_weight"], a.get("fun_fact"), a.get("source")),
                )
                pending.append((a, cursor))
            pipeline.sync()
            for a, cursor in pending:
                (answer_id,) = cursor.fetchone()
                for alias in {exact_key(x): x for x in a["aliases"]}.values():
                    conn.execute(
                        """
                        insert into answer_aliases (question_id, answer_id, alias, normalized)
                        values (%s, %s, %s, %s)
                        on conflict (question_id, normalized) do update set
                          answer_id = excluded.answer_id, alias = excluded.alias, source = 'curated'
                        """,
                        (question_id, answer_id, alias, exact_key(alias)),
                    )
    return len(questions)


if __name__ == "__main__":
    default = Path(__file__).resolve().parents[3] / "seed" / "questions"
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else default
    bank = read_bank(folder)
    with psycopg.connect(settings().database_url) as connection:
        print(f"imported {import_bank(connection, bank)} questions from {folder}")
