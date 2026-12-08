import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

interface SchedulableOrderShape {
  isScheduled?: unknown;
}

function isFutureDate(value: unknown): boolean {
  return (
    value instanceof Date &&
    !Number.isNaN(value.getTime()) &&
    value.getTime() > Date.now()
  );
}

@ValidatorConstraint({ name: 'scheduledNeedsTime', async: false })
export class ScheduledNeedsTimeConstraint
  implements ValidatorConstraintInterface
{
  validate(value: unknown, args: ValidationArguments): boolean {
    const object = args.object as SchedulableOrderShape;
    const isScheduled = object.isScheduled === true;

    if (isScheduled) {
      return isFutureDate(value);
    }

    if (value === undefined || value === null) {
      return true;
    }

    return isFutureDate(value);
  }

  defaultMessage(args: ValidationArguments): string {
    const object = args.object as SchedulableOrderShape;
    if (object.isScheduled === true) {
      return `${args.property} must be provided and be a future Date when isScheduled is true`;
    }
    return `${args.property} must be a valid future Date`;
  }
}

export function ScheduledNeedsTime(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyKey: string | symbol): void => {
    registerDecorator({
      name: 'scheduledNeedsTime',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: validationOptions,
      validator: ScheduledNeedsTimeConstraint,
    });
  };
}
