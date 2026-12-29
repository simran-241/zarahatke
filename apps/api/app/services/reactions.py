"""What Dabba Ji says after a reveal. Lines depend on the player and the moment."""

from zlib import crc32

LINES = {
    "aam": ["Sabne yahi bola, {name}!", "{name}, yeh toh gali ka bachcha bhi bolega!",
            "Aam jawab, aam aadmi. Agli baar thoda hatke!"],
    "khaas": ["Thoda alag, achha laga {name}!", "Khaas ho tum, {name}. Par aur upar jaana hai!",
              "Bheed se ek kadam aage, {name}!"],
    "hatke": ["Kuch toh baat hai, {name}!", "Yeh hui na hatke baat!",
              "{name} ne seedha raasta chhod diya!"],
    "zabardast": ["Arey waah, {name}!", "Zabardast! Mohalle mein charcha hogi!",
                  "{name}, tum toh chhupe rustam nikle!"],
    "anmol": ["Aap toh mahaan ho, {name}!", "Tijori mein rakhne wala jawab, {name}!",
              "Anmol! {name}, autograph milega?"],
    "lakhon": ["Lakhon mein ek, {name}!", "{name}, yeh kahan se socha? Taaliyan!",
               "Poore Hindustan mein bas tum, {name}!"],
    "invalid": ["Rukawat ke liye khed hai.", "Signal gul, {name}. Yeh is sawaal ka jawab nahi.",
                "Antenna ghumao, {name}. Yeh nahi chala."],
    "pending": ["Naya jawab! Hum check karenge, {name}.",
                "{name}, isse hamare panch dekhenge. Sahi hua toh points judenge."],
    "timeout": ["Batti gul! Time khatam, {name}.", "Light chali gayi, {name}. Aur time bhi."],
}
STREAK = "Lagataar {n} hatke jawab! {name} rukne wala nahi!"
FAST = "{secs} second mein? {name}, saans toh lo!"
DOUBLED = "Double Dhamaka! {name} ne risk liya, inaam mila!"


def reaction(outcome: str, name: str, seed: str, *, run: int = 0, answer_ms: int = 0,
             multiplier: int = 1) -> str:
    first = name.split()[0]
    if multiplier > 1:
        return DOUBLED.format(name=first)
    if run >= 3:
        return STREAK.format(n=run, name=first)
    if outcome in ("hatke", "zabardast", "anmol") and 0 < answer_ms < 4000:
        return FAST.format(secs=max(1, answer_ms // 1000), name=first)
    pool = LINES[outcome]
    return pool[crc32(seed.encode()) % len(pool)].format(name=first)
