import {
  hashPassword,
  persistUsersToFile,
} from '../src/users/users.repository';
import { User } from '../src/users/user.types';

function seedTwoUsers(): void {
  const customerEmail =
    process.env.CUSTOMER_EMAIL?.trim().toLowerCase() || 'almaz@example.et';
  const customerPassword =
    process.env.CUSTOMER_PASSWORD?.trim() || 'CustomerPass123!';

  const staffEmail =
    process.env.STAFF_EMAIL?.trim().toLowerCase() || 'staff@addiseats.et';
  const staffPassword = process.env.STAFF_PASSWORD?.trim() || 'StaffPass123!';

  const users: User[] = [
    {
      id: 1,
      name: 'Almaz Tadesse',
      email: customerEmail,
      phone: '+251911223344',
      role: 'customer',
      passwordHash: hashPassword(customerPassword),
    },
    {
      id: 2,
      name: 'Dawit Bekele',
      email: staffEmail,
      phone: '+251922334455',
      role: 'staff',
      passwordHash: hashPassword(staffPassword),
    },
  ];

  persistUsersToFile(users);
  process.stdout.write(
    `Seeded 2 users (${users[0].role}, ${users[1].role}) into local store.\n`,
  );
}

seedTwoUsers();
