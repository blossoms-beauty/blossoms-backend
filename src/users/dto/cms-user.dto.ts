import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import {
  ASSIGNABLE_CMS_ROLES,
  type AssignableCmsRole,
  CMS_RESOURCES,
  type CmsResource,
} from '../../auth/permissions.constants';

const toBoolean = ({ value }: { value: unknown }) => {
  if (value === 1 || value === '1' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'false') return false;
  return value;
};

const toTrimmedOrUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
};

export class ResourcePermissionDto {
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  view?: boolean;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  create?: boolean;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  edit?: boolean;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  delete?: boolean;
}

export class CreateCmsUserDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @MinLength(3)
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message:
      'Username may only contain letters, numbers, dots, underscores, and hyphens',
  })
  username!: string;

  @IsOptional()
  @Transform(toTrimmedOrUndefined)
  @IsEmail()
  email?: string;

  @IsOptional()
  @Transform(toTrimmedOrUndefined)
  @IsString()
  phone?: string;

  @IsString()
  @MinLength(6)
  password!: string;

  @IsOptional()
  @IsIn(ASSIGNABLE_CMS_ROLES)
  role?: AssignableCmsRole;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  status?: boolean;

  @IsOptional()
  @IsObject()
  permissions?: Partial<Record<CmsResource, ResourcePermissionDto>>;
}

export class UpdateCmsUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message:
      'Username may only contain letters, numbers, dots, underscores, and hyphens',
  })
  username?: string;

  @IsOptional()
  @Transform(toTrimmedOrUndefined)
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @Transform(toTrimmedOrUndefined)
  @IsString()
  phone?: string | null;

  @IsOptional()
  @Transform(toTrimmedOrUndefined)
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsIn(ASSIGNABLE_CMS_ROLES)
  role?: AssignableCmsRole;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  status?: boolean;

  @IsOptional()
  @IsObject()
  permissions?: Partial<Record<CmsResource, ResourcePermissionDto>>;
}

export class UpdatePermissionsDto {
  @IsObject()
  permissions!: Partial<Record<CmsResource, ResourcePermissionDto>>;
}

export function normalizePermissionInput(
  input?: Partial<Record<CmsResource, ResourcePermissionDto>>,
) {
  if (!input) return [];
  return CMS_RESOURCES.map((resource) => {
    const entry = input[resource];
    const canCreate = Boolean(entry?.create);
    const canEdit = Boolean(entry?.edit);
    const canDelete = Boolean(entry?.delete);
    // Granting create/edit/delete implies view access on that resource
    const canView = Boolean(entry?.view || canCreate || canEdit || canDelete);
    return {
      resource,
      canView,
      canCreate,
      canEdit,
      canDelete,
    };
  });
}
