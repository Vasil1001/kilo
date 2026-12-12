export interface AuthContext {
  userId: string;
  email: string;
  isDemo: boolean;
}

export interface ValidatedRequestData<TBody = unknown, TQuery = unknown, TParams = unknown> {
  body: TBody;
  query: TQuery;
  params: TParams;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthContext;
    }
    interface Locals {
      validated?: ValidatedRequestData;
    }
  }
}
