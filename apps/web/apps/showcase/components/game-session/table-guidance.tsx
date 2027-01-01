import { cn } from '@moritzbrantner/ui';

/**
 * Keeps a hand inside the page: a fan from the `sm` breakpoint up, and rows of
 * whole cards below it, so nobody has to scroll sideways to see their cards.
 */
export const responsiveHandClassName =
  'mt-4 px-3! pb-3! pt-6! sm:[justify-content:safe_center]! max-sm:flex-wrap max-sm:justify-center! max-sm:gap-1.5 max-sm:overflow-visible! max-sm:px-0! max-sm:pt-1! max-sm:[&>div]:m-0! max-sm:[&>div]:transform-none!';

/** Says what the player can do now, or why the last card they tried is refused. */
export function TurnHint({
  text,
  tone = 'info',
}: {
  text: string;
  tone?: 'info' | 'refused';
}) {
  return (
    <p
      role="status"
      className={cn(
        'rounded-2xl border px-4 py-3 text-center text-base font-medium',
        tone === 'refused'
          ? 'border-amber-300/50 bg-amber-300/14 text-amber-50'
          : 'border-white/14 bg-white/8 text-white',
      )}
    >
      {text}
    </p>
  );
}

/** Bots move at once, so this list is the only place their moves are visible. */
export function RecentMoves({
  moves,
  title,
}: {
  moves: readonly string[];
  title: string;
}) {
  if (moves.length === 0) {
    return null;
  }

  return (
    <div className="text-sm text-white/75">
      <h3 className="font-semibold text-white">{title}</h3>
      <ol className="mt-1 space-y-0.5">
        {moves.map((move, index) => (
          <li key={`${index}-${move}`}>{move}</li>
        ))}
      </ol>
    </div>
  );
}

export function HowToPlay({ rules, title }: { rules: string; title: string }) {
  return (
    <details className="mt-5 max-w-3xl text-zinc-700 dark:text-zinc-300">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center font-semibold text-zinc-950 underline underline-offset-4 dark:text-zinc-50">
        {title}
      </summary>
      <ul className="list-disc space-y-1 pl-5 leading-7">
        {rules.split('\n').map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </details>
  );
}

const RECENT_MOVE_COUNT = 4;

/**
 * One line for each of the newest moves, oldest first. A move is put into
 * words from the events the rules package reports for it, so the text is in
 * the language of the page.
 */
export function recentMoveLines<TEvent>(
  eventLog: readonly (readonly TEvent[])[],
  describeEvent: (event: TEvent) => string | null,
) {
  return eventLog
    .map((events) =>
      events
        .map(describeEvent)
        .filter((sentence) => sentence !== null)
        .join(' '),
    )
    .filter((line) => line !== '')
    .slice(-RECENT_MOVE_COUNT);
}

export function fillLabel(
  template: string,
  values: Record<string, string | number>,
) {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    String(values[key] ?? placeholder),
  );
}
