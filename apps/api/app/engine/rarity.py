"""Response frequencies decide rarity. Nothing else does."""

from dataclasses import dataclass

TIERS = ("aam", "khaas", "hatke", "zabardast", "anmol", "lakhon")


@dataclass(frozen=True)
class ScoringConfig:
    prior_strength: float
    min_sample: int
    real_sample: int
    unseen_share: float
    provisional_cap: str
    tiers: tuple[tuple[str, float, int], ...]  # (tier, minimum share, points), common first

    @classmethod
    def parse(cls, raw: dict) -> "ScoringConfig":
        tiers = tuple((t["tier"], float(t["min_share"]), int(t["points"])) for t in raw["tiers"])
        shares = [t[1] for t in tiers]
        if tuple(t[0] for t in tiers) != TIERS or shares != sorted(shares, reverse=True):
            raise ValueError("tiers must run from common to rare with falling shares")
        if shares[-1] != 0:
            raise ValueError("the rarest tier must start at a share of 0")
        return cls(
            prior_strength=float(raw["prior_strength"]),
            min_sample=int(raw["min_sample"]),
            real_sample=int(raw["real_sample"]),
            unseen_share=float(raw["unseen_share"]),
            provisional_cap=raw["provisional_cap"],
            tiers=tiers,
        )

    def tier_for(self, share: float) -> tuple[str, int]:
        return next((tier, points) for tier, floor, points in self.tiers if share >= floor)

    def basis(self, players: int) -> str:
        if players < self.min_sample:
            return "seeded"
        return "blended" if players < self.real_sample else "real"

    def share(self, seed: float, count: int, players: int) -> float:
        basis = self.basis(players)
        if basis == "seeded":
            return seed
        if basis == "real":
            # One phantom player keeps an unused answer above zero without the old estimate.
            return min(1.0, (count + seed) / (players + 1))
        k = self.prior_strength
        return min(1.0, (count + k * seed) / (players + k))

    def provisional(self) -> tuple[str, int, float]:
        """A valid answer the snapshot has never seen: rewarded, but not with a jackpot."""
        tier, _ = self.tier_for(self.unseen_share)
        tier = TIERS[min(TIERS.index(tier), TIERS.index(self.provisional_cap))]
        return tier, next(p for t, _, p in self.tiers if t == tier), self.unseen_share
