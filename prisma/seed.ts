import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/auth/password.util';
import { CMS_RESOURCES } from '../src/auth/permissions.constants';
import {
  DEFAULT_AVAILABILITY,
  DEFAULT_BOOKINGS,
  DEFAULT_SITE_INFO,
  DEFAULT_SLIDERS,
  DEFAULT_TESTIMONIALS,
  DEFAULT_WORKS,
} from '../src/cms/cms-defaults';
import {
  parseDurationMinutes,
  parsePricePence,
} from '../src/cms/cms.service';
import catalogData from './catalog-seed.json';

const catalog = catalogData as unknown as {
  services: {
    id: number;
    slug: string;
    title: string;
    description: string;
    path: string;
  }[];
  serviceItem: {
    id: number;
    parent_id: number;
    title: string;
    description: string;
    pricingTitle?: string;
    pricings: {
      key: string;
      value: string;
      duration?: string;
      description?: string;
    }[];
  }[];
};

const prisma = new PrismaClient();
const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

async function seedSuperAdmin() {
  const username = (process.env.SUPER_ADMIN_USERNAME ?? 'admin')
    .trim()
    .toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD ?? '123admin@';
  const passwordHash = await hashPassword(password);

  const superAdmin = await prisma.user.upsert({
    where: { username },
    update: {
      name: 'Super Admin',
      role: 'super_admin',
      status: true,
      passwordHash,
    },
    create: {
      name: 'Super Admin',
      username,
      email: 'admin@blossomsbeauty.co.uk',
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
    `Seeded Super Admin user (username: "${superAdmin.username}", role: "${superAdmin.role}", id: ${superAdmin.id}).`,
  );
}

async function seedCatalog() {
  const categories = new Map<number, number>();
  for (const item of catalog.services) {
    const category = await prisma.serviceCategory.upsert({
      where: { slug: item.slug },
      update: {
        title: item.title,
        description: item.description,
        image: item.path,
        sortOrder: item.id - 1,
        isActive: true,
      },
      create: {
        title: item.title,
        slug: item.slug,
        description: item.description,
        image: item.path,
        sortOrder: item.id - 1,
      },
    });
    categories.set(item.id, category.id);
  }

  for (const detail of catalog.serviceItem) {
    const parent = catalog.services.find((item) => item.id === detail.parent_id);
    const categoryId = categories.get(detail.parent_id);
    if (!parent || !categoryId) continue;
    const service = await prisma.service.upsert({
      where: { slug: `${parent.slug}-${slugify(detail.title)}` },
      update: {
        categoryId,
        title: detail.title,
        description: detail.description,
        pricingTitle: detail.pricingTitle ?? 'Treatment',
        sortOrder: detail.id,
        isActive: true,
      },
      create: {
        categoryId,
        title: detail.title,
        slug: `${parent.slug}-${slugify(detail.title)}`,
        description: detail.description,
        pricingTitle: detail.pricingTitle ?? 'Treatment',
        sortOrder: detail.id,
      },
    });
    for (const [index, pricing] of detail.pricings.entries()) {
      const durationMin = parseDurationMinutes(pricing.duration);
      const amount = parsePricePence(pricing.value);
      const name = pricing.key;
      await prisma.treatment.upsert({
        where: { serviceId_name: { serviceId: service.id, name } },
        update: {
          description: pricing.description,
          pricePence: amount,
          priceLabel: pricing.value,
          durationMin,
          durationLabel: pricing.duration ?? null,
          sortOrder: index,
          isBookable: durationMin !== null && amount !== null,
          isActive: true,
        },
        create: {
          serviceId: service.id,
          name,
          description: pricing.description,
          pricePence: amount,
          priceLabel: pricing.value,
          durationMin,
          durationLabel: pricing.duration ?? null,
          sortOrder: index,
          isBookable: durationMin !== null && amount !== null,
        },
      });
    }
  }
  console.log(
    `Seeded ${catalog.services.length} categories and ${catalog.serviceItem.length} service groups.`,
  );
}

async function seedCmsContent() {
  const existingSlides = await prisma.heroSlide.count();
  if (existingSlides === 0) {
    await prisma.heroSlide.createMany({
      data: DEFAULT_SLIDERS.map((slide, index) => ({
        ...slide,
        sortOrder: index,
        isActive: true,
      })),
    });
    console.log(`Seeded ${DEFAULT_SLIDERS.length} hero banner slides.`);
  }

  const existingWorks = await prisma.workItem.count();
  if (existingWorks === 0) {
    await prisma.workItem.createMany({
      data: DEFAULT_WORKS.map((work, index) => ({
        path: work.path,
        sortOrder: index,
        isActive: true,
      })),
    });
    console.log(`Seeded ${DEFAULT_WORKS.length} portfolio gallery items.`);
  }

  const existingTestimonials = await prisma.testimonial.count();
  if (existingTestimonials === 0) {
    await prisma.testimonial.createMany({
      data: DEFAULT_TESTIMONIALS.map((item, index) => ({
        name: item.name,
        message: item.words,
        image: item.path,
        rating: item.rating,
        sortOrder: index,
        isActive: true,
      })),
    });
    console.log(`Seeded ${DEFAULT_TESTIMONIALS.length} testimonials.`);
  }

  await prisma.siteSetting.upsert({
    where: { key: 'default' },
    update: {},
    create: {
      key: 'default',
      salonName: DEFAULT_SITE_INFO.salonName,
      about: DEFAULT_SITE_INFO.about,
      contact: DEFAULT_SITE_INFO.contact,
    },
  });
  console.log('Ensured default site settings.');

  const existingSlots = await prisma.availabilitySlot.count();
  if (existingSlots === 0) {
    const flatSlots = DEFAULT_AVAILABILITY.flatMap((day) =>
      day.slots.map((slot) => ({
        slotKey: slot.id,
        date: day.date,
        timezone: day.timezone,
        staffId: day.staffId,
        startsAt: new Date(slot.start),
        endsAt: new Date(slot.end),
        status: slot.status,
      })),
    );
    await prisma.availabilitySlot.createMany({ data: flatSlots });
    console.log(`Seeded ${flatSlots.length} availability slots.`);
  }

  const existingBookings = await prisma.appointment.count();
  if (existingBookings === 0) {
    for (const booking of DEFAULT_BOOKINGS) {
      const startsAt = new Date(`${booking.date}T${booking.time}:00.000Z`);
      const durationMin = parseDurationMinutes(booking.duration) ?? 60;
      const endsAt = new Date(startsAt.getTime() + durationMin * 60000);
      const totalPence = parsePricePence(booking.total) ?? 0;

      await prisma.appointment.create({
        data: {
          referenceCode: booking.referenceCode,
          customerName: booking.customerName,
          customerEmail: booking.email,
          customerPhone: booking.phone,
          staff: booking.staff,
          durationLabel: booking.duration,
          totalLabel: booking.total,
          totalPence,
          startsAt,
          endsAt,
          timezone: 'Europe/London',
          status: booking.status.toUpperCase(),
          notes: booking.notes,
          items: {
            create: booking.services.map((s) => ({
              nameSnapshot: s.name,
              priceLabel: s.price,
              pricePence: parsePricePence(s.price) ?? totalPence,
              durationMin,
            })),
          },
        },
      });
    }
    console.log(`Seeded ${DEFAULT_BOOKINGS.length} initial bookings.`);
  }
}

async function main() {
  await seedSuperAdmin();
  await seedCatalog();
  await seedCmsContent();
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
