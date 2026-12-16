import { config as loadEnv } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/auth/password.util';
import { CMS_RESOURCES } from '../src/auth/permissions.constants';

// Load local env files without overriding container-provided environment variables
loadEnv({ path: '.env' });
loadEnv({ path: '.env.local' });

export async function seedSuperAdmin(prismaClient?: PrismaClient) {
  const prisma = prismaClient ?? new PrismaClient();
  const shouldDisconnect = !prismaClient;

  try {
    const name = (process.env.SUPER_ADMIN_NAME ?? 'Super Admin').trim();
    const username = (process.env.SUPER_ADMIN_USERNAME ?? 'admin')
      .trim()
      .toLowerCase();
    const email = (
      process.env.SUPER_ADMIN_EMAIL ?? 'admin@blossomsbeauty.co.uk'
    )
      .trim()
      .toLowerCase();
    const password = process.env.SUPER_ADMIN_PASSWORD ?? '123admin@';
    const resetPassword = process.env.SUPER_ADMIN_RESET_PASSWORD === 'true';

    const existing = await prisma.user.findUnique({ where: { username } });
    const passwordHash =
      !existing?.passwordHash || resetPassword
        ? await hashPassword(password)
        : existing.passwordHash;

    const superAdmin = await prisma.user.upsert({
      where: { username },
      update: {
        name,
        role: 'super_admin',
        status: true,
        passwordHash,
      },
      create: {
        name,
        username,
        email,
        role: 'super_admin',
        status: true,
        passwordHash,
      },
    });

    for (const resource of CMS_RESOURCES) {
      await prisma.userPermission.upsert({
        where: {
          userId_resource: { userId: superAdmin.id, resource },
        },
        update: {
          canView: true,
          canCreate: true,
          canEdit: true,
          canDelete: true,
        },
        create: {
          userId: superAdmin.id,
          resource,
          canView: true,
          canCreate: true,
          canEdit: true,
          canDelete: true,
        },
      });
    }

    console.log(
      `Seeded Super Admin user (username: "${superAdmin.username}", role: "${superAdmin.role}", status: ${superAdmin.status}, id: ${superAdmin.id}).`,
    );
    return superAdmin;
  } finally {
    if (shouldDisconnect) {
      await prisma.$disconnect();
    }
  }
}

if (require.main === module) {
  seedSuperAdmin().catch((err) => {
    console.error('Super Admin seed failed:', err);
    process.exitCode = 1;
  });
}
