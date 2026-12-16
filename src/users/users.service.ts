import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../auth/auth.decorators';
import { hashPassword } from '../auth/password.util';
import {
  ASSIGNABLE_CMS_ROLES,
  buildEffectivePermissions,
  CMS_RESOURCES,
  CMS_ROLES,
  PERMISSION_ACTIONS,
} from '../auth/permissions.constants';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCmsUserDto,
  normalizePermissionInput,
  UpdateCmsUserDto,
  UpdatePermissionsDto,
} from './dto/cms-user.dto';
import { UserDto } from './dto/user.dto';

const RESOURCE_METADATA = [
  { key: 'sliders', label: 'Hero Banners', group: 'Website Content' },
  { key: 'services', label: 'Services & Pricing', group: 'Website Content' },
  { key: 'works', label: 'Portfolio Gallery', group: 'Website Content' },
  { key: 'testimonials', label: 'Testimonials', group: 'Website Content' },
  { key: 'siteInfo', label: 'About & Contact Info', group: 'Website Content' },
  { key: 'bookings', label: 'Bookings & Appointments', group: 'Operations' },
  { key: 'availability', label: 'Availability Slots', group: 'Operations' },
  { key: 'users', label: 'System Users & Access', group: 'Administration' },
] as const;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  private readonly publicFields = {
    id: true,
    name: true,
    username: true,
    email: true,
    dob: true,
    phone: true,
    role: true,
    status: true,
    marketingOptIn: true,
    createdAt: true,
    updatedAt: true,
    permissions: {
      select: {
        resource: true,
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: true,
      },
    },
  } as const;

  private formatUser<
    T extends {
      role: string;
      permissions?: {
        resource: string;
        canView: boolean;
        canCreate: boolean;
        canEdit: boolean;
        canDelete: boolean;
      }[];
    },
  >(user: T) {
    const { permissions, ...rest } = user;
    return {
      ...rest,
      isProtected: rest.role === 'super_admin',
      permissions: buildEffectivePermissions(rest.role, permissions ?? []),
    };
  }

  getCmsMeta() {
    return {
      roles: ASSIGNABLE_CMS_ROLES,
      resources: RESOURCE_METADATA,
      resourceKeys: CMS_RESOURCES,
      actions: PERMISSION_ACTIONS,
    };
  }

  // Legacy /users endpoints
  async findAll() {
    const users = await this.prisma.user.findMany({
      select: this.publicFields,
      orderBy: { id: 'asc' },
    });
    return users.map((u) => this.formatUser(u));
  }

  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: this.publicFields,
    });
    if (!user) throw new NotFoundException('User not found');
    return this.formatUser(user);
  }

  async storeUser(userDto: UserDto) {
    const user = await this.prisma.user.create({
      data: userDto,
      select: this.publicFields,
    });
    return this.formatUser(user);
  }

  async updateUser(id: number, userDto: UserDto) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');
    if (existing.role === 'super_admin' && userDto.status === false) {
      throw new ForbiddenException('Super Admin cannot be deactivated');
    }
    const user = await this.prisma.user.update({
      where: { id },
      data: userDto,
      select: this.publicFields,
    });
    return this.formatUser(user);
  }

  async deleteUser(id: number) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');
    if (existing.role === 'super_admin') {
      throw new ForbiddenException('Super Admin account cannot be deleted');
    }
    const user = await this.prisma.user.delete({
      where: { id },
      select: this.publicFields,
    });
    return this.formatUser(user);
  }

  // CMS User Management endpoints (/admin/users)
  async findCmsUsers(includeCustomers = false) {
    const users = await this.prisma.user.findMany({
      where: includeCustomers ? undefined : { role: { in: [...CMS_ROLES] } },
      select: this.publicFields,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    // Always place super_admin first
    const sorted = [...users].sort((a, b) => {
      if (a.role === 'super_admin' && b.role !== 'super_admin') return -1;
      if (b.role === 'super_admin' && a.role !== 'super_admin') return 1;
      return a.id - b.id;
    });

    return sorted.map((u) => this.formatUser(u));
  }

  async findCmsUserById(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: this.publicFields,
    });
    if (!user) throw new NotFoundException('User not found');
    return this.formatUser(user);
  }

  async createCmsUser(input: CreateCmsUserDto) {
    const username = input.username.trim().toLowerCase();
    const email = input.email ? input.email.trim().toLowerCase() : null;

    const existingUsername = await this.prisma.user.findUnique({
      where: { username },
    });
    if (existingUsername) {
      throw new ConflictException(`Username "${username}" is already taken`);
    }

    if (email) {
      const existingEmail = await this.prisma.user.findUnique({
        where: { email },
      });
      if (existingEmail) {
        throw new ConflictException(`Email "${email}" is already registered`);
      }
    }

    const permissionRows = normalizePermissionInput(input.permissions);
    const passwordHash = await hashPassword(input.password);

    const created = await this.prisma.user.create({
      data: {
        name: input.name.trim(),
        username,
        email,
        phone: input.phone?.trim() || null,
        role: input.role ?? 'editor',
        status: input.status ?? true,
        passwordHash,
        ...(permissionRows.length
          ? {
              permissions: {
                create: permissionRows,
              },
            }
          : {}),
      },
      select: this.publicFields,
    });

    return this.formatUser(created);
  }

  async updateCmsUser(
    id: number,
    input: UpdateCmsUserDto,
    actor: AuthenticatedUser,
  ) {
    const target = await this.prisma.user.findUnique({
      where: { id },
      include: { permissions: true },
    });
    if (!target) throw new NotFoundException('User not found');

    const targetIsSuperAdmin = target.role === 'super_admin';
    if (targetIsSuperAdmin && actor.role !== 'super_admin') {
      throw new ForbiddenException(
        'Only the Super Admin can edit the Super Admin account',
      );
    }

    if (targetIsSuperAdmin) {
      if (input.status === false) {
        throw new ForbiddenException('Super Admin cannot be deactivated');
      }
      if (input.role && (input.role as string) !== 'super_admin') {
        throw new ForbiddenException('Super Admin role cannot be changed');
      }
    }

    const data: Prisma.UserUpdateInput = {};

    if (input.name !== undefined) {
      data.name = input.name.trim();
    }

    if (input.username !== undefined) {
      const username = input.username.trim().toLowerCase();
      if (username !== target.username) {
        const dup = await this.prisma.user.findUnique({ where: { username } });
        if (dup && dup.id !== id) {
          throw new ConflictException(
            `Username "${username}" is already taken`,
          );
        }
        data.username = username;
      }
    }

    if (input.email !== undefined) {
      const email = input.email ? input.email.trim().toLowerCase() : null;
      if (email && email !== target.email) {
        const dup = await this.prisma.user.findUnique({ where: { email } });
        if (dup && dup.id !== id) {
          throw new ConflictException(`Email "${email}" is already registered`);
        }
      }
      data.email = email;
    }

    if (input.phone !== undefined) {
      data.phone = input.phone ? input.phone.trim() : null;
    }

    if (input.role !== undefined && !targetIsSuperAdmin) {
      data.role = input.role;
    }

    if (input.status !== undefined && !targetIsSuperAdmin) {
      data.status = input.status;
    }

    if (input.password) {
      data.passwordHash = await hashPassword(input.password);
    }

    const permissionRows =
      input.permissions && !targetIsSuperAdmin
        ? normalizePermissionInput(input.permissions)
        : null;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (permissionRows) {
        for (const row of permissionRows) {
          await tx.userPermission.upsert({
            where: {
              userId_resource: { userId: id, resource: row.resource },
            },
            update: {
              canView: row.canView,
              canCreate: row.canCreate,
              canEdit: row.canEdit,
              canDelete: row.canDelete,
            },
            create: {
              userId: id,
              ...row,
            },
          });
        }
      }

      if (input.status === false && !targetIsSuperAdmin) {
        // Revoke active sessions immediately when a user is deactivated
        await tx.session.deleteMany({ where: { userId: id } });
      }

      return tx.user.update({
        where: { id },
        data,
        select: this.publicFields,
      });
    });

    return this.formatUser(updated);
  }

  async updateCmsUserPermissions(
    id: number,
    input: UpdatePermissionsDto,
    actor: AuthenticatedUser,
  ) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('User not found');

    if (target.role === 'super_admin') {
      throw new ForbiddenException(
        'Super Admin always has full permissions and cannot be restricted',
      );
    }

    if (actor.id === target.id && actor.role !== 'super_admin') {
      throw new ForbiddenException('You cannot modify your own permissions');
    }

    const rows = normalizePermissionInput(input.permissions);
    const updated = await this.prisma.$transaction(async (tx) => {
      for (const row of rows) {
        await tx.userPermission.upsert({
          where: { userId_resource: { userId: id, resource: row.resource } },
          update: {
            canView: row.canView,
            canCreate: row.canCreate,
            canEdit: row.canEdit,
            canDelete: row.canDelete,
          },
          create: {
            userId: id,
            ...row,
          },
        });
      }
      return tx.user.findUniqueOrThrow({
        where: { id },
        select: this.publicFields,
      });
    });

    return this.formatUser(updated);
  }

  async deleteCmsUser(id: number, actor: AuthenticatedUser) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('User not found');

    if (target.role === 'super_admin') {
      throw new ForbiddenException('Super Admin account cannot be deleted');
    }

    if (target.id === actor.id) {
      throw new BadRequestException('You cannot delete your own account');
    }

    const deleted = await this.prisma.user.delete({
      where: { id },
      select: this.publicFields,
    });

    return {
      deleted: true,
      user: this.formatUser(deleted),
    };
  }
}
