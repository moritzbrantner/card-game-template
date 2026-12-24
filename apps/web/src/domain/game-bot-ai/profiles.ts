export type BotParticipantLike = {
  displayName: string;
};

export function clampInteger(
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

export function trimText(value: unknown, fallback: string, maxLength: number) {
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
