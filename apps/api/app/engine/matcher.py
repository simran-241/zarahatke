"""Match a cleaned answer against one question's accepted answers.

Stages run from strict to loose. A stage that points at two different answers is ambiguous, and
ambiguity is never resolved by guessing.
"""

from collections import defaultdict
from dataclasses import dataclass, field

from .normalize import FILLER, exact_key, sound_key, words


@dataclass(frozen=True)
class Match:
    answer_id: str
    matched_by: str
    confidence: float


_ROWS = ("qwertyuiop", "asdfghjkl", "zxcvbnm")
_POS = {c: (r, i) for r, row in enumerate(_ROWS) for i, c in enumerate(row)}
_VOWELS = set("aeiouy")
_SOUND_PAIRS = {frozenset(p) for p in ("vb", "vw", "zj", "sz", "kc", "kq", "td", "gk", "yj")}


def _swap_cost(a: str, b: str) -> float:
    if a.isdigit() or b.isdigit():
        return 9.0  # Kargil 1999 and Kargil 1998 are not typos of each other
    if (a in _VOWELS and b in _VOWELS) or frozenset((a, b)) in _SOUND_PAIRS:
        return 0.5
    if a in _POS and b in _POS:
        (ra, ia), (rb, ib) = _POS[a], _POS[b]
        if abs(ra - rb) <= 1 and abs(ia - ib) <= 1:
            return 0.7
    return 1.2


def _gap_cost(s: str, i: int) -> float:
    ch = s[i]
    if ch.isdigit():
        return 9.0
    doubled = (i > 0 and s[i - 1] == ch) or (i + 1 < len(s) and s[i + 1] == ch)
    return 0.5 if doubled or ch in _VOWELS or ch == "h" else 1.0


def typo_cost(a: str, b: str) -> float:
    """Edit distance where likely typing slips are cheap and changing the word is expensive."""
    rows = [[0.0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        rows[i][0] = rows[i - 1][0] + _gap_cost(a, i - 1)
    for j in range(1, len(b) + 1):
        rows[0][j] = rows[0][j - 1] + _gap_cost(b, j - 1)
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            same = a[i - 1] == b[j - 1]
            best = min(
                rows[i - 1][j] + _gap_cost(a, i - 1),
                rows[i][j - 1] + _gap_cost(b, j - 1),
                rows[i - 1][j - 1] + (0 if same else _swap_cost(a[i - 1], b[j - 1])),
            )
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1] and not same:
                best = min(best, rows[i - 2][j - 2] + 0.5)
            rows[i][j] = best
    return rows[-1][-1]


def typo_budget(length: int) -> float:
    if length < 4:
        return 0.0
    if length < 6:
        return 0.5
    if length < 8:
        return 0.7
    return 1.2 if length < 12 else 2.0


@dataclass
class AnswerIndex:
    exact: dict[str, str] = field(default_factory=dict)
    sound: dict[str, set[str]] = field(default_factory=lambda: defaultdict(set))
    tokens: list[tuple[frozenset[str], str]] = field(default_factory=list)
    spellings: list[tuple[str, str, bool]] = field(default_factory=list)  # (key, answer, folded)

    def add(self, answer_id: str, label: str) -> None:
        self.exact.setdefault(exact_key(label), answer_id)
        if len(key := sound_key(label)) >= 3:
            self.sound[key].add(answer_id)
            self.spellings.append((key, answer_id, True))
        if parts := frozenset(words(label)):
            self.tokens.append((parts, answer_id))
            self.spellings.append(("".join(words(label)), answer_id, False))

    def match(self, text: str) -> Match | None:
        if answer := self.exact.get(exact_key(text)):
            return Match(answer, "exact", 1.0)

        typed = words(text)
        core = [w for w in typed if w not in FILLER]
        if core and core != typed and (answer := self.exact.get("".join(core))):
            return Match(answer, "filler", 0.98)

        for phrase in (text, " ".join(core)):
            found = self.sound.get(sound_key(phrase), set())
            if len(found) == 1:
                return Match(next(iter(found)), "sound", 0.94)
            if found:
                return None
        return self._part(core) or self._typo("".join(core) or "".join(typed))

    def _part(self, core: list[str]) -> Match | None:
        """'Bachchan sahab ki Sholay' is not accepted, but 'Virat' for 'Virat Kohli' is."""
        typed = frozenset(core)
        if sum(map(len, typed)) < 4:
            return None
        owners = set()
        for parts, answer in self.tokens:
            if typed < parts and sum(map(len, typed)) * 2 >= sum(map(len, parts)):
                owners.add(answer)
        # Any other answer that contains the same words makes the short form ambiguous.
        everyone = {answer for parts, answer in self.tokens if typed < parts}
        if len(owners) == 1 and everyone == owners:
            return Match(owners.pop(), "part", 0.88)
        return None

    def _typo(self, typed: str) -> Match | None:
        best: dict[str, float] = {}
        keys = {False: typed, True: sound_key(typed)}
        for spelling, answer, folded in self.spellings:
            key = keys[folded]
            budget = min(typo_budget(len(key)), typo_budget(len(spelling)))
            if not budget or abs(len(spelling) - len(key)) > 3:
                continue
            # Folding already forgave some differences, so what is left counts slightly more.
            cost = typo_cost(key, spelling) + (0.2 if folded else 0)
            best[answer] = min(best.get(answer, 99.0), cost if cost <= budget else cost + 50)
        ranked = sorted(best.items(), key=lambda kv: kv[1])
        if not ranked or ranked[0][1] >= 50:
            return None
        if len(ranked) > 1 and ranked[1][1] % 50 - ranked[0][1] < 0.5:
            return None
        return Match(ranked[0][0], "typo", round(0.92 - 0.1 * ranked[0][1], 2))
