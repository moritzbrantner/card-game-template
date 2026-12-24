import { defaultPokerRules } from './catalog.ts';
import type { PokerMove, PokerRules, PokerSetup } from './types.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseOptionalNumber(
  value: unknown,
  fallback: number,
  label: string,
): number {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }

  return value;
}

export function parsePokerSetup(value: unknown): PokerSetup {
  if (value === undefined || value === null) {
    return {};
  }

  if (!isRecord(value)) {
    throw new TypeError('Poker setup must be an object.');
  }

  const setup: PokerSetup = {};

  if (value.seed !== undefined) {
    if (typeof value.seed !== 'string' && typeof value.seed !== 'number') {
      throw new TypeError('Poker setup seed must be a string or number.');
    }

    setup.seed = value.seed;
  }

  if (value.rules !== undefined) {
    if (!isRecord(value.rules)) {
      throw new TypeError('Poker setup rules must be an object.');
    }

    const rules: Partial<PokerRules> = {
      startingStack: parseOptionalNumber(
        value.rules.startingStack,
        defaultPokerRules.startingStack,
        'Poker starting stack',
      ),
    };

    if (value.rules.betSizes !== undefined) {
      if (!Array.isArray(value.rules.betSizes)) {
        throw new TypeError('Poker bet sizes must be an array.');
      }

      rules.betSizes = value.rules.betSizes.map((amount) =>
        parseOptionalNumber(
          amount,
          defaultPokerRules.betSizes[0] ?? 10,
          'Poker bet size',
        ),
      );
    }

    setup.rules = rules;
  }

  return setup;
}

export function parsePokerMove(value: unknown): PokerMove {
  if (!isRecord(value)) {
    throw new TypeError('Poker move must be an object.');
  }

  if (typeof value.playerId !== 'string' || value.playerId.length === 0) {
    throw new TypeError('Poker move playerId is required.');
  }

  if (typeof value.createdAt !== 'string' || value.createdAt.length === 0) {
    throw new TypeError('Poker move createdAt is required.');
  }

  if (
    value.kind === 'check' ||
    value.kind === 'fold' ||
    value.kind === 'call'
  ) {
    return {
      playerId: value.playerId,
      kind: value.kind,
      createdAt: value.createdAt,
      payload: {},
    };
  }

  if (value.kind === 'bet') {
    const payload = isRecord(value.payload) ? value.payload : {};

    if (
      typeof payload.amount !== 'number' ||
      !Number.isFinite(payload.amount)
    ) {
      throw new TypeError('Poker bet amount must be a finite number.');
    }

    return {
      playerId: value.playerId,
      kind: 'bet',
      createdAt: value.createdAt,
      payload: {
        amount: payload.amount,
      },
    };
  }

  throw new TypeError('Poker move kind is not supported.');
}
