import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import {
  AuthenticatedUser,
  PERMISSION_METADATA_KEY,
  PermissionRequirement,
  ROLES_METADATA_KEY,
} from './auth.decorators';
import { hashToken } from './password.util';
import {
  buildEffectivePermissions,
  CMS_ROLES,
  hasCmsPermission,
  UserRole,
} from './permissions.constants';

@Injectable()
export class CmsAuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      user?: AuthenticatedUser;
    }>();

    const header = request.headers.authorization;
    const match = header?.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      throw new UnauthorizedException('A bearer access token is required');
    }

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(match[1]) },
      include: {
        user: {
          include: {
            permissions: true,
          },
        },
      },
    });

    if (!session || session.expiresAt <= new Date() || !session.user.status) {
      throw new UnauthorizedException('Session is invalid or expired');
    }

    const { passwordHash: _passwordHash, permissions, ...baseUser } =
      session.user;
    const effectivePermissions = buildEffectivePermissions(
      baseUser.role,
      permissions,
    );

    const authUser: AuthenticatedUser = {
      ...baseUser,
      permissions: effectivePermissions,
    };
    request.user = authUser;

    if (!CMS_ROLES.includes(authUser.role as UserRole)) {
      throw new ForbiddenException('CMS access is restricted to staff accounts');
    }

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (
      requiredRoles?.length &&
      authUser.role !== 'super_admin' &&
      !requiredRoles.includes(authUser.role as UserRole)
    ) {
      throw new ForbiddenException(
        'You do not have the required role for this action',
      );
    }

    const requiredPermission =
      this.reflector.getAllAndOverride<PermissionRequirement>(
        PERMISSION_METADATA_KEY,
        [context.getHandler(), context.getClass()],
      );
    if (
      requiredPermission &&
      !hasCmsPermission(
        authUser.role,
        authUser.permissions,
        requiredPermission.resource,
        requiredPermission.action,
      )
    ) {
      throw new ForbiddenException(
        `Missing "${requiredPermission.action}" permission for "${requiredPermission.resource}"`,
      );
    }

    return true;
  }
}
