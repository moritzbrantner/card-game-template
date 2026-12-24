import type { TcgCard, TcgSpellEffect } from './types.ts';

const CARD_REALMS = [
  {
    id: 'ember',
    label: 'Ember',
    attackBonus: 1,
    healthBonus: 0,
    effect: 'deal-2',
  },
  {
    id: 'tide',
    label: 'Tide',
    attackBonus: 0,
    healthBonus: 1,
    effect: 'heal-2',
  },
  {
    id: 'grove',
    label: 'Grove',
    attackBonus: 0,
    healthBonus: 2,
    effect: 'heal-2',
  },
  {
    id: 'storm',
    label: 'Storm',
    attackBonus: 1,
    healthBonus: 0,
    effect: 'deal-2',
  },
  { id: 'sun', label: 'Sun', attackBonus: 0, healthBonus: 1, effect: 'heal-2' },
  {
    id: 'moon',
    label: 'Moon',
    attackBonus: 1,
    healthBonus: 1,
    effect: 'deal-2',
  },
  {
    id: 'iron',
    label: 'Iron',
    attackBonus: 0,
    healthBonus: 2,
    effect: 'heal-2',
  },
  {
    id: 'thorn',
    label: 'Thorn',
    attackBonus: 1,
    healthBonus: 0,
    effect: 'deal-2',
  },
  {
    id: 'frost',
    label: 'Frost',
    attackBonus: 0,
    healthBonus: 1,
    effect: 'heal-2',
  },
  {
    id: 'void',
    label: 'Void',
    attackBonus: 1,
    healthBonus: 0,
    effect: 'deal-2',
  },
] as const;

const CREATURE_ARCHETYPES = [
  { id: 'scout', label: 'Scout', cost: 1, attack: 1, health: 2 },
  { id: 'adept', label: 'Adept', cost: 1, attack: 2, health: 1 },
  { id: 'guard', label: 'Guard', cost: 2, attack: 1, health: 4 },
  { id: 'raider', label: 'Raider', cost: 2, attack: 3, health: 2 },
  { id: 'mystic', label: 'Mystic', cost: 3, attack: 3, health: 3 },
  { id: 'warden', label: 'Warden', cost: 4, attack: 4, health: 5 },
  { id: 'colossus', label: 'Colossus', cost: 6, attack: 6, health: 7 },
] as const;

const SPELL_ARCHETYPES = [
  { id: 'spark', label: 'Spark', cost: 1 },
  { id: 'surge', label: 'Surge', cost: 2 },
  { id: 'rite', label: 'Rite', cost: 3 },
] as const;

export const tcgCardCatalog: readonly TcgCard[] = [
  ...CARD_REALMS.flatMap((realm) =>
    CREATURE_ARCHETYPES.map((archetype) => ({
      id: `${realm.id}-${archetype.id}`,
      kind: 'creature' as const,
      label: `${realm.label} ${archetype.label}`,
      cost: archetype.cost,
      attack: archetype.attack + realm.attackBonus,
      health: archetype.health + realm.healthBonus,
    })),
  ),
  ...CARD_REALMS.flatMap((realm) =>
    SPELL_ARCHETYPES.map((archetype) => ({
      id: `${realm.id}-${archetype.id}`,
      kind: 'spell' as const,
      label: `${realm.label} ${archetype.label}`,
      cost: archetype.cost,
      effect: realm.effect as TcgSpellEffect,
    })),
  ),
];

export const tcgCardCatalogById = new Map(
  tcgCardCatalog.map((card) => [card.id, card]),
);
