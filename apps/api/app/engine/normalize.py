"""Turn what a player typed into comparable keys.

`exact_key` is the question bank's own rule: the bank guarantees it never collides inside a
question. `sound_key` is looser and only used after the exact key found nothing.
"""

import re
import unicodedata

MAX_ANSWER_LENGTH = 80


def clean_text(text: str, limit: int = MAX_ANSWER_LENGTH) -> str:
    """Strip control and invisible characters (keeping Devanagari joiners) and squeeze spaces."""
    text = unicodedata.normalize("NFC", text)
    kept = (
        c for c in text
        if c in "\u200c\u200d" or c.isspace() or unicodedata.category(c)[0] != "C"
    )
    return " ".join("".join(kept).split())[:limit].strip()


def _is_devanagari_mark(ch: str) -> bool:
    return "\u0900" <= ch <= "\u097f" and unicodedata.category(ch)[0] == "M"


def exact_key(text: str) -> str:
    out = []
    for ch in unicodedata.normalize("NFKD", text).lower().replace("&", "and"):
        if "\u0300" <= ch <= "\u036f" or ch == "\u093c":
            continue
        if ch.isalnum() or _is_devanagari_mark(ch):
            out.append(ch)
    return "".join(out)


_CONSONANTS = dict(zip(
    "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ",
    ("k kh g gh n ch chh j jh n t th d dh n t th d dh n p ph b bh m y r l v sh sh s h l").split(),
    strict=True,
))
_VOWELS = dict(zip("अआइईउऊऋएऐओऔऑऍ", "a aa i ee u oo ri e ai o au o e".split(), strict=True))
_MATRAS = dict(zip("ािीुूृेैोौॉॅ", "aa i ee u oo ri e ai o au o e".split(), strict=True))
_NUKTA = {"ज": "z", "फ": "f", "ड": "d", "ढ": "dh", "क": "q", "ख": "kh", "ग": "g"}
_VIRAMA, _NUKTA_SIGN = "\u094d", "\u093c"


def _romanise_word(word: str) -> str:
    # Each unit is [consonant, vowel]; an inherent 'a' stays marked as "A" until schwas are dropped.
    units: list[list[str]] = []
    chars = unicodedata.normalize("NFD", word)
    for i, ch in enumerate(chars):
        if ch in _CONSONANTS:
            nukta = chars[i + 1:i + 2] == _NUKTA_SIGN
            units.append([_NUKTA.get(ch, _CONSONANTS[ch]) if nukta else _CONSONANTS[ch], "A"])
        elif ch in _VOWELS:
            units.append(["", _VOWELS[ch]])
        elif ch in _MATRAS and units:
            units[-1][1] = _MATRAS[ch]
        elif ch == _VIRAMA and units:
            units[-1][1] = ""
        elif ch in "\u0902\u0901":  # anusvara, chandrabindu
            units.append(["n", ""])
        elif ch == "\u0903":
            units.append(["h", ""])
        elif ch.isalnum():
            units.append([ch, ""])
    # Hindi drops the inherent vowel at the end of a word, and in the middle between two full
    # syllables (लखनऊ, जयपुर -> jaypur).
    if len(units) > 1 and units[-1][1] == "A":
        units[-1][1] = ""
    for i in range(len(units) - 2, 0, -1):
        if units[i][1] == "A" and units[i - 1][1] and units[i + 1][1] and units[i + 1][0]:
            units[i][1] = ""
    return "".join(c + ("a" if v == "A" else v) for c, v in units)


def romanise(text: str) -> str:
    """Devanagari to rough Latin. Other scripts pass through."""
    return re.sub(r"[\u0900-\u0963\u0966-\u097f]+", lambda m: _romanise_word(m[0]), text)


_FOLDS = [
    (r"[^a-z0-9]", ""),
    (r"chh", "ch"), (r"ksh|x", "ks"), (r"ph", "f"), (r"[jz]h?", "j"), (r"sh", "s"),
    (r"ck|q", "k"), (r"c(?!h)", "k"), (r"w", "v"), (r"([kgtdb])h", r"\1"),
    (r"oo|ou", "u"), (r"ee|ea|ii|y", "i"), (r"e+i|ai|ae|ay", "e"), (r"au|ow", "o"), (r"a+", "a"),
    (r"m(?=[pb])", "n"), (r"(.)\1+", r"\1"), (r"(?<=[a-z])h(?![aeiou])", ""), (r"(?<=..)a$", ""),
]


def sound_key(text: str) -> str:
    """Fold common Hinglish spellings: Zanjeer/Janjir, Phool/Fool, Lakshya/Laksya."""
    key = unicodedata.normalize("NFKD", romanise(text)).lower().replace("&", "and")
    for pattern, replacement in _FOLDS:
        key = re.sub(pattern, replacement, key)
    return key


# Words a player may add around an answer without changing it.
FILLER = frozenset(
    "the a an film movie picture song gaana gana city state river nadi shehar sir ji shri sri shree "
    "mr mrs dr bhai wala wali vala waala hai is it its answer jawab mera my i think of from".split()
)


def words(text: str) -> list[str]:
    text = unicodedata.normalize("NFKD", romanise(text)).lower().replace("&", " and ")
    return re.findall(r"[a-z0-9]+", text)
