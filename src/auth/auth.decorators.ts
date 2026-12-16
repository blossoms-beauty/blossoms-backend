import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import {
  CmsResource,
  PermissionAction,
  PermissionMap,
  UserRole,
} from './permissions.constants';

export const ROLES_METADATA_KEY = 'blossoms:roles';
export const PERMISSION_METADATA_KEY = 'blossoms:permission';

export interface PermissionRequirement {
  resource: CmsResource;
  action: PermissionAction;
}

export interface AuthenticatedUser {
  id: number;
  name: string;
  username: string | null;
  email: string | null;
  phone: string | null;
  dob: string | null;
  role: string;
  status: boolean;
  marketingOptIn: boolean;
  permissions: PermissionMap;
  createdAt: Date;
  updatedAt: Date;
}

export const RequireRoles = (...roles: UserRole[]) =>
  SetMetadata(ROLES_METADATA_KEY, roles);

export const RequirePermission = (
  resource: CmsResource,
  action: PermissionAction,
) =>
  SetMetadata(PERMISSION_METADATA_KEY, {
    resource,
    action,
  } satisfies PermissionRequirement);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser | undefined => {
    const request = ctx
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    return request.user;
  },
);
