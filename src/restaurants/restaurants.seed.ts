import { Restaurant } from './restaurant.types';

export const RESTAURANTS_SEED: readonly Restaurant[] = [
  {
    id: 1,
    name: 'Yod Abyssinia (Bole)',
    area: 'Bole',
    isOpen: true,
    ownerEmail: 'yod@example.et',
  },
  {
    id: 2,
    name: 'Kategna (Kazanchis)',
    area: 'Kazanchis',
    isOpen: false,
    ownerEmail: 'orders@kategna.et',
  },
];
