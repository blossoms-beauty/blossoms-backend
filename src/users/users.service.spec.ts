import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthenticatedUser } from '../auth/auth.decorators';
import { verifyPassword } from '../auth/password.util';
import { buildEffectivePermissions } from '../auth/permissions.constants';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    userPermission: {
      upsert: jest.Mock;
    };
    session: {
      deleteMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const superAdminActor: AuthenticatedUser = {
    id: 1,
    name: 'Super Admin',
    username: 'admin',
    email: 'admin@blossomsbeauty.co.uk',
    phone: null,
    dob: null,
    role: 'super_admin',
    status: true,
    marketingOptIn: false,
    permissions: buildEffectivePermissions('super_admin'),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      userPermission: {
        upsert: jest.fn(),
      },
      session: {
        deleteMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('hashes password and stores normalized permissions on createCmsUser', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({
      id: 2,
      name: data.name,
      username: data.username,
      email: data.email,
      dob: null,
      phone: data.phone,
      role: data.role,
      status: data.status,
      marketingOptIn: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      permissions: data.permissions?.create ?? [],
    }));

    const result = await service.createCmsUser({
      name: 'Sabina Manager',
      username: 'Sabina',
      password: 'password123',
      role: 'editor',
      status: true,
      permissions: {
        services: { edit: true },
        bookings: { view: true, delete: true },
      },
    });

    const createCall = prisma.user.create.mock.calls[0][0];
    expect(createCall.data.username).toBe('sabina');
    expect(createCall.data.passwordHash).not.toBe('password123');
    expect(
      await verifyPassword('password123', createCall.data.passwordHash),
    ).toBe(true);
    expect(result.permissions.services.view).toBe(true);
    expect(result.permissions.services.edit).toBe(true);
    expect(result.permissions.bookings.delete).toBe(true);
    expect(result.permissions.users.delete).toBe(false);
    expect(result.isProtected).toBe(false);
  });

  it('prevents deleting the Super Admin account', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      username: 'admin',
      role: 'super_admin',
    });

    await expect(
      service.deleteCmsUser(1, { ...superAdminActor, id: 2 }),
    ).rejects.toThrow(ForbiddenException);
    await expect(service.deleteUser(1)).rejects.toThrow(ForbiddenException);
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it('prevents deleting own account', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 2,
      username: 'editor1',
      role: 'editor',
    });

    await expect(
      service.deleteCmsUser(2, { ...superAdminActor, id: 2, role: 'admin' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents deactivating Super Admin', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      username: 'admin',
      role: 'super_admin',
      permissions: [],
    });

    await expect(
      service.updateCmsUser(1, { status: false }, superAdminActor),
    ).rejects.toThrow(ForbiddenException);
  });
});
