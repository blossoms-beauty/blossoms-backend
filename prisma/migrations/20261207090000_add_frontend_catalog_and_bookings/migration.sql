-- Preserve existing demo data while adding catalog and appointment storage.
ALTER TABLE "User" ALTER COLUMN "dob" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT, ADD COLUMN "marketingOptIn" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Testimonial" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE TABLE "Address" ("id" SERIAL NOT NULL, "userId" INTEGER NOT NULL, "line1" TEXT NOT NULL, "line2" TEXT, "town" TEXT NOT NULL, "county" TEXT, "postcode" TEXT NOT NULL, "country" TEXT NOT NULL DEFAULT 'United Kingdom', CONSTRAINT "Address_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "Address_userId_key" ON "Address"("userId");
ALTER TABLE "Address" ADD CONSTRAINT "Address_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "ServiceCategory" ("id" SERIAL NOT NULL, "title" TEXT NOT NULL, "slug" TEXT NOT NULL, "description" TEXT, "image" TEXT, "sortOrder" INTEGER NOT NULL DEFAULT 0, "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "ServiceCategory_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "ServiceCategory_slug_key" ON "ServiceCategory"("slug");
CREATE TABLE "Service" ("id" SERIAL NOT NULL, "categoryId" INTEGER NOT NULL, "title" TEXT NOT NULL, "slug" TEXT NOT NULL, "description" TEXT, "image" TEXT, "sortOrder" INTEGER NOT NULL DEFAULT 0, "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Service_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "Service_slug_key" ON "Service"("slug");
ALTER TABLE "Service" ADD CONSTRAINT "Service_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ServiceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "Treatment" ("id" SERIAL NOT NULL, "serviceId" INTEGER NOT NULL, "name" TEXT NOT NULL, "description" TEXT, "pricePence" INTEGER, "priceLabel" TEXT NOT NULL, "durationMin" INTEGER, "sortOrder" INTEGER NOT NULL DEFAULT 0, "isBookable" BOOLEAN NOT NULL DEFAULT true, "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Treatment_pkey" PRIMARY KEY ("id"));
CREATE INDEX "Treatment_serviceId_isActive_sortOrder_idx" ON "Treatment"("serviceId", "isActive", "sortOrder");
ALTER TABLE "Treatment" ADD CONSTRAINT "Treatment_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "BusinessHours" ("id" SERIAL NOT NULL, "weekday" INTEGER NOT NULL, "opensAt" TEXT, "closesAt" TEXT, "timezone" TEXT NOT NULL DEFAULT 'Europe/London', "isClosed" BOOLEAN NOT NULL DEFAULT false, CONSTRAINT "BusinessHours_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "BusinessHours_weekday_key" ON "BusinessHours"("weekday");
CREATE TABLE "Appointment" ("id" SERIAL NOT NULL, "userId" INTEGER NOT NULL, "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL, "timezone" TEXT NOT NULL DEFAULT 'Europe/London', "status" TEXT NOT NULL DEFAULT 'CONFIRMED', "notes" TEXT, "totalPence" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id"));
CREATE INDEX "Appointment_startsAt_endsAt_status_idx" ON "Appointment"("startsAt", "endsAt", "status");
CREATE INDEX "Appointment_userId_startsAt_idx" ON "Appointment"("userId", "startsAt");
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "AppointmentItem" ("id" SERIAL NOT NULL, "appointmentId" INTEGER NOT NULL, "treatmentId" INTEGER NOT NULL, "nameSnapshot" TEXT NOT NULL, "pricePence" INTEGER NOT NULL, "durationMin" INTEGER NOT NULL, CONSTRAINT "AppointmentItem_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "AppointmentItem_appointmentId_treatmentId_key" ON "AppointmentItem"("appointmentId", "treatmentId");
ALTER TABLE "AppointmentItem" ADD CONSTRAINT "AppointmentItem_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AppointmentItem" ADD CONSTRAINT "AppointmentItem_treatmentId_fkey" FOREIGN KEY ("treatmentId") REFERENCES "Treatment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- Current salon hours: Tuesday through Sunday, 10:00–17:00 (Europe/London).
INSERT INTO "BusinessHours" ("weekday", "opensAt", "closesAt", "timezone", "isClosed") VALUES
  (0, '10:00', '17:00', 'Europe/London', false),
  (1, NULL, NULL, 'Europe/London', true),
  (2, '10:00', '17:00', 'Europe/London', false),
  (3, '10:00', '17:00', 'Europe/London', false),
  (4, '10:00', '17:00', 'Europe/London', false),
  (5, '10:00', '17:00', 'Europe/London', false),
  (6, '10:00', '17:00', 'Europe/London', false);
CREATE UNIQUE INDEX "Treatment_serviceId_name_key" ON "Treatment"("serviceId", "name");
CREATE TABLE "Session" (
  "id" SERIAL NOT NULL, "userId" INTEGER NOT NULL, "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE INDEX "Session_userId_expiresAt_idx" ON "Session"("userId", "expiresAt");
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
