import { wordlist } from "@scure/bip39/wordlists/english.js";

export const PHRASE = /^[a-z]+(?:-[a-z]+){3}$/;

/** Four random words, 44 bits of entropy. */
export function randomPhrase(): string {
  const random = crypto.getRandomValues(new Uint16Array(4));
  // The list has 2048 words, which divides 65536, so the modulo is unbiased.
  return Array.from(random, (n) => wordlist[n % wordlist.length]).join("-");
}
