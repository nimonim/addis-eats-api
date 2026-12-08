import { Restaurant } from './restaurant.types';

export const RESTAURANTS_SEED: readonly Restaurant[] = [
  {
    id: 1,
    name: 'Yod Abyssinia Traditional Restaurant',
    area: 'Bole',
    isOpen: true,
    ownerEmail: 'orders@yodabyssinia.et',
  },
  {
    id: 2,
    name: 'Kategna Ethiopian Cuisine',
    area: 'Bole',
    isOpen: false,
    ownerEmail: 'orders@kategna.et',
  },
  {
    id: 3,
    name: '2000 Habesha Cultural Restaurant',
    area: 'Kazanchis',
    isOpen: true,
    ownerEmail: 'orders@2000habesha.et',
  },
  {
    id: 4,
    name: 'Taitu Hotel Vegetarian Buffet',
    area: 'Piassa',
    isOpen: false,
    ownerEmail: 'orders@taitu.et',
  },
];
