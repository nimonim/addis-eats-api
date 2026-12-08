import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

const MIN_SANTIM = 1;
const MAX_SANTIM = 10_000_000;

@ValidatorConstraint({ name: 'isSantim', async: false })
export class IsSantimConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return (
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= MIN_SANTIM &&
      value <= MAX_SANTIM
    );
  }

  defaultMessage(args: ValidationArguments): string {
    return `${args.property} must be a whole number of santim, between 1 and 10,000,000 (100,000 ETB)`;
  }
}

export function IsSantim(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyKey: string | symbol): void => {
    registerDecorator({
      name: 'isSantim',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: validationOptions,
      validator: IsSantimConstraint,
    });
  };
}
