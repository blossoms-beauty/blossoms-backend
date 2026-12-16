-- Add CMS tables (HeroSlide, WorkItem, SiteSetting, AvailabilitySlot) and extend Service/Treatment/Testimonial/Appointment for full CMS management.

ALTER TABLE "Service"
  ADD COLUMN "pricingTitle" TEXT DEFAULT 'Treatment';

ALTER TABLE "Treatment"
  ADD COLUMN "durationLabel" TEXT;

ALTER TABLE "Testimonial"
  ALTER COLUMN "rating" SET DEFAULT 5,
  ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Appointment"
  DROP CONSTRAINT "Appointment_userId_fkey",
  ALTER COLUMN "userId" DROP NOT NULL,
  ADD COLUMN "referenceCode" TEXT,
  ADD COLUMN "customerName" TEXT,
  ADD COLUMN "customerEmail" TEXT,
  ADD COLUMN "customerPhone" TEXT,
  ADD COLUMN "staff" TEXT,
  ADD COLUMN "durationLabel" TEXT,
  ADD COLUMN "totalLabel" TEXT;

CREATE UNIQUE INDEX "Appointment_referenceCode_key" ON "Appointment"("referenceCode");

ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AppointmentItem"
  DROP CONSTRAINT "AppointmentItem_treatmentId_fkey",
  ALTER COLUMN "treatmentId" DROP NOT NULL,
  ADD COLUMN "priceLabel" TEXT;

ALTER TABLE "AppointmentItem"
  ADD CONSTRAINT "AppointmentItem_treatmentId_fkey"
  FOREIGN KEY ("treatmentId") REFERENCES "Treatment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "AvailabilitySlot" (
  "id" SERIAL NOT NULL,
  "slotKey" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "timezone" TEXT NOT NULL DEFAULT 'Europe/London',
  "staffId" TEXT NOT NULL DEFAULT 'staff-001',
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'available',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AvailabilitySlot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AvailabilitySlot_slotKey_key" ON "AvailabilitySlot"("slotKey");
CREATE INDEX "AvailabilitySlot_date_startsAt_idx" ON "AvailabilitySlot"("date", "startsAt");

CREATE TABLE "HeroSlide" (
  "id" SERIAL NOT NULL,
  "heading" TEXT NOT NULL,
  "subheading" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "image" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HeroSlide_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "HeroSlide_isActive_sortOrder_idx" ON "HeroSlide"("isActive", "sortOrder");

CREATE TABLE "WorkItem" (
  "id" SERIAL NOT NULL,
  "path" TEXT NOT NULL,
  "title" TEXT,
  "alt" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WorkItem_isActive_sortOrder_idx" ON "WorkItem"("isActive", "sortOrder");

CREATE TABLE "SiteSetting" (
  "id" SERIAL NOT NULL,
  "key" TEXT NOT NULL DEFAULT 'default',
  "salonName" TEXT NOT NULL,
  "about" JSONB NOT NULL,
  "contact" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SiteSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SiteSetting_key_key" ON "SiteSetting"("key");
