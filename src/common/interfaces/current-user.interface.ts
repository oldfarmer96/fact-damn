export interface CurrentUserI {
  id: string;
  email: string;
  tenantId: string;
  roles: string[];
  jti: string;
  exp?: number;
}
