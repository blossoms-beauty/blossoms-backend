export const USER_ROLES = [
  'super_admin',
  'admin',
  'editor',
  'staff',
  'customer',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const CMS_ROLES: readonly UserRole[] = [
  'super_admin',
  'admin',
  'editor',
  'staff',
] as const;

export const ASSIGNABLE_CMS_ROLES = ['admin', 'editor', 'staff'] as const;
export type AssignableCmsRole = (typeof ASSIGNABLE_CMS_ROLES)[number];

export const CMS_RESOURCES = [
  'users',
  'sliders',
  'services',
  'works',
  'testimonials',
  'siteInfo',
  'bookings',
  'availability',
] as const;

export type CmsResource = (typeof CMS_RESOURCES)[number];

export const PERMISSION_ACTIONS = ['view', 'create', 'edit', 'delete'] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export interface ResourcePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export type PermissionMap = Record<CmsResource, ResourcePermission>;

export interface StoredPermissionRow {
  resource: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export function buildEffectivePermissions(
  role: string,
  rows: StoredPermissionRow[] = [],
): PermissionMap {
  const isSuperAdmin = role === 'super_admin';
  const byResource = new Map(rows.map((row) => [row.resource, row]));

  const map = {} as PermissionMap;
  for (const resource of CMS_RESOURCES) {
    if (isSuperAdmin) {
      map[resource] = { view: true, create: true, edit: true, delete: true };
    } else {
      const row = byResource.get(resource);
      map[resource] = {
        view: Boolean(row?.canView),
        create: Boolean(row?.canCreate),
        edit: Boolean(row?.canEdit),
        delete: Boolean(row?.canDelete),
      };
    }
  }
  return map;
}

export function hasCmsPermission(
  role: string,
  permissions: PermissionMap,
  resource: CmsResource,
  action: PermissionAction,
): boolean {
  if (role === 'super_admin') return true;
  return Boolean(permissions[resource]?.[action]);
}
