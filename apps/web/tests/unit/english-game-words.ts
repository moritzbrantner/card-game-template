/**
 * Words the rules packages and the shared table use in their English texts.
 * None of them is a German word, so one in German game text is a leak.
 */
export const ENGLISH_GAME_WORDS =
  /\b(draw|drew|discard(ed)?|pass(ed)?|lay|laid|hit|add(ed)?|played?|picked up|skipped|forced|red|green|blue|yellow|wild|skip|reverse|sets? of|street|cards?|pile|selected|hidden|you|turn|actor|opening|round|started|lost|swapped|direction|everyone)\b/i;
