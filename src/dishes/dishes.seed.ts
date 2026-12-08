import { Dish } from './dish.types';

export const DISHES_SEED: readonly Dish[] = [
  { id: 1, restaurantId: 1, name: 'Doro Wat', priceSantim: 45000 },
  { id: 2, restaurantId: 1, name: 'Beyaynetu Platter', priceSantim: 25000 },
  { id: 3, restaurantId: 2, name: 'Special Kitfo', priceSantim: 52000 },
  { id: 4, restaurantId: 2, name: 'Shekla Tibs', priceSantim: 48000 },
  { id: 5, restaurantId: 3, name: 'Mahberawi Combo', priceSantim: 55000 },
  { id: 6, restaurantId: 3, name: 'Shiro Tegamino', priceSantim: 22000 },
  { id: 7, restaurantId: 4, name: 'Fasting Buffet', priceSantim: 30000 },
  { id: 8, restaurantId: 4, name: 'Misir Wat with Injera', priceSantim: 24000 },
];
