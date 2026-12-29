/**
 * The one place for the name. Wordmark, scorecards, metadata, manifest and share text read it.
 * After a change, run `node scripts/make-brand-assets.mjs` to redraw the icons and the social card.
 */
export const BRAND = {
  name: "Zara Hatke!",
  /** For the middle of a sentence. */
  plain: "Zara Hatke",
  /** File names of downloaded tickets. */
  slug: "zara-hatke",
  tagline: ["Sahi toh sab sochte hain,", "tum zara hatke socho!"],
  description: "India ka rarity trivia game. Sabse alag sahi jawab do, zyada points kamao. 10 sawaal, 30 second, roz ek naya show.",
  shortDescription: "India ka rarity trivia game. Roz 10 naye sawaal.",
  challenge: "Tum kitna hatke soch sakte ho?",
  wordmark: {
    /** The small word on top. */
    top: "Zara",
    /** The big letters. The one with `walks` has stepped out of the queue and grown legs. */
    letters: [
      { char: "H", color: "#ffcf48" }, { char: "A", color: "#ffcf48" }, { char: "T", color: "#d4f66b", walks: true },
      { char: "K", color: "#ffcf48" }, { char: "E", color: "#ffcf48" }, { char: "!", color: "#ff9bc5", leans: true },
    ] as { char: string; color: string; walks?: boolean; leans?: boolean }[],
  },
};
export const TAGLINE = BRAND.tagline.join(" ");
