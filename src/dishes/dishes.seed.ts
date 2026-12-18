import { Dish } from './dish.types';

export const DISHES_SEED: readonly Dish[] = [
  { id: 1, restaurantId: 1, name: 'Doro Wat', priceSantim: 24000, available: true },
  { id: 2, restaurantId: 1, name: 'Tibs', priceSantim: 19500, available: true },
  { id: 3, restaurantId: 1, name: 'Shiro', priceSantim: 12000, available: true },
  { id: 4, restaurantId: 2, name: 'Kitfo', priceSantim: 26000, available: true },
  { id: 5, restaurantId: 2, name: 'Beyaynetu', priceSantim: 15000, available: true },
  { id: 6, restaurantId: 2, name: 'Chechebsa', priceSantim: 11000, available: true },
];
