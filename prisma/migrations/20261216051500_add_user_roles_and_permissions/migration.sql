-- Add CMS user management fields (username, role) and granular CRUD permissions table.
ALTER TABLE "User"
  ADD COLUMN "username" TEXT,
  ADD COLUMN "role" TEXT NOT NULL DEFAULT 'customer',
  ALTER COLUMN "email" DROP NOT NULL,
  ALTER COLUMN "phone" DROP NOT NULL;

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

CREATE TABLE "UserPermission" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "resource" TEXT NOT NULL,
  "canView" BOOLEAN NOT NULL DEFAULT false,
  "canCreate" BOOLEAN NOT NULL DEFAULT false,
  "canEdit" BOOLEAN NOT NULL DEFAULT false,
  "canDelete" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserPermission_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UserPermission_userId_resource_key" ON "UserPermission"("userId", "resource");
CREATE INDEX "UserPermission_userId_idx" ON "UserPermission"("userId");

ALTER TABLE "UserPermission"
  ADD CONSTRAINT "UserPermission_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
