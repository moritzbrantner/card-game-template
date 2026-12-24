export type BotParticipantLike = {
  displayName: string;
};

function clampInteger(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number.parseFloat(value)
        : Number.NaN;

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function trimText(value: unknown, fallback: string, maxLength: number) {
  if (typeof value !== 'string') {
    return fallback;
  }

  return value.trim().slice(0, maxLength);
}

export function normalizeName(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

type BaseBotProfile = {
  id: string;
  displayName: string;
  description: string;
  enabled: boolean;
  notes: string;
};

/** The tunable numbers of a profile with the range an admin may set. */
export type BotProfileRanges<TProfile extends BaseBotProfile> = Record<
  Exclude<keyof TProfile, keyof BaseBotProfile>,
  readonly [min: number, max: number]
>;

export function copyProfiles<TProfile extends BaseBotProfile>(
  profiles: readonly TProfile[],
): readonly TProfile[] {
  return profiles.map((profile) => ({ ...profile }));
}

/**
 * Turns stored or submitted values into one valid profile per default. Unknown
 * ids are dropped and unusable values fall back to the default.
 */
export function normalizeProfiles<TProfile extends BaseBotProfile>(
  input: unknown,
  defaults: readonly TProfile[],
  ranges: BotProfileRanges<TProfile>,
): readonly TProfile[] {
  const candidates: readonly unknown[] = Array.isArray(input) ? input : [];

  return defaults.map((fallback) => {
    const raw = (candidates.find(
      (candidate) =>
        typeof candidate === 'object' &&
        candidate !== null &&
        'id' in candidate &&
        candidate.id === fallback.id,
    ) ?? {}) as Partial<Record<keyof TProfile, unknown>>;
    const numbers = Object.fromEntries(
      Object.entries<readonly [number, number]>(ranges).map(
        ([key, [min, max]]) => [
          key,
          clampInteger(
            raw[key as keyof TProfile],
            fallback[key as keyof TProfile] as number,
            min,
            max,
          ),
        ],
      ),
    );

    return {
      ...fallback,
      ...numbers,
      displayName:
        trimText(raw.displayName, fallback.displayName, 80) ||
        fallback.displayName,
      enabled:
        typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
      notes: trimText(raw.notes, fallback.notes, 280),
    };
  });
}

export function resolveEnabledProfile<
  TProfile extends { enabled: boolean; id: string },
>(matchedProfile: TProfile | undefined, fallbackProfile: TProfile) {
  if (matchedProfile?.enabled) {
    return matchedProfile;
  }

  return fallbackProfile.enabled
    ? fallbackProfile
    : (matchedProfile ?? fallbackProfile);
}
