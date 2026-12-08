import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

const TELEBIRR_NUMBER_REGEX = /^(?:\+251|0)9\d{8}$/;

export function IsTeleBirrNumber(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyKey: string | symbol): void => {
    registerDecorator({
      name: 'isTeleBirrNumber',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && TELEBIRR_NUMBER_REGEX.test(value);
        },
        defaultMessage(args: ValidationArguments): string {
          return `${args.property} must be a TeleBirr number: 09xxxxxxxx or +2519xxxxxxxx`;
        },
      },
    });
  };
}
