import { AuthenticatedUser } from '../../users/user.types';

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}
