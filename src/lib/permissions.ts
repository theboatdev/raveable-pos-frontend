import type { Me, Permission } from '@/lib/api/types';

/** UI hint only: the API enforces every permission itself. */
export const can = (me: Pick<Me, 'permissions'>, permission: Permission) =>
  me.permissions.includes(permission);
