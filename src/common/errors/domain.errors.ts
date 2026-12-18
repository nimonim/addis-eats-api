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

export class OrderNotFoundError extends DomainError {
  readonly statusCode = 404;

  constructor(id: number) {
    super(`Order with id ${id} was not found`);
  }
}

export class SupportMessageNotFoundError extends DomainError {
  readonly statusCode = 404;

  constructor(id: number) {
    super(`Support message with id ${id} was not found`);
  }
}

export class InvalidRestaurantReferenceError extends DomainError {
  readonly statusCode = 400;

  constructor(restaurantId: number) {
    super(`Referenced restaurant with id ${restaurantId} does not exist`);
  }
}

export class InvalidCredentialsError extends DomainError {
  readonly statusCode = 401;

  constructor() {
    super('Invalid email or password');
  }
}

export class OrderDeletionForbiddenError extends DomainError {
  readonly statusCode = 403;

  constructor(reason: string) {
    super(reason);
  }
}

export class InvalidTransitionError extends DomainError {
  readonly statusCode = 409;

  constructor(fromStatus: string, toStatus: string) {
    super(`Cannot transition order status from ${fromStatus} to ${toStatus}`);
  }
}

export class RestaurantClosedError extends DomainError {
  readonly statusCode = 409;

  constructor(restaurantId: number) {
    super(`Restaurant with id ${restaurantId} is currently closed`);
  }
}

export class EmailAlreadyRegisteredError extends DomainError {
  readonly statusCode = 409;

  constructor() {
    super('Email is already registered');
  }
}

export class DishNotOnMenuError extends DomainError {
  readonly statusCode = 422;

  constructor(dishId: number, restaurantId: number) {
    super(
      `Dish with id ${dishId} is not on the menu for restaurant ${restaurantId}`,
    );
  }
}

export class PaymentDeclinedError extends DomainError {
  readonly statusCode = 402;

  constructor(reason = 'Payment was declined') {
    super(reason);
  }
}

export class LoginRateLimitExceededError extends DomainError {
  readonly statusCode = 429;

  constructor() {
    super('Too many failed login attempts. Please try again later.');
  }
}
