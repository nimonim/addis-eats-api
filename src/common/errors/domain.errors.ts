export abstract class DomainError extends Error {
  abstract readonly statusCode: number;

  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class RestaurantNotFoundError extends DomainError {
  readonly statusCode = 404;

  constructor(id: number) {
    super(`Restaurant with id ${id} was not found`);
  }
}

export class DishNotFoundError extends DomainError {
  readonly statusCode = 404;

  constructor(id: number) {
    super(`Dish with id ${id} was not found`);
  }
}

export class InvalidRestaurantReferenceError extends DomainError {
  readonly statusCode = 400;

  constructor(restaurantId: number) {
    super(`Referenced restaurant with id ${restaurantId} does not exist`);
  }
}
