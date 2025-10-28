import 'express-session';

declare module 'express-session' {
  interface SessionData {
    userId?: number;
    serviceProviderId?: number;
    isAdmin?: boolean;
    username?: string;
  }
}
