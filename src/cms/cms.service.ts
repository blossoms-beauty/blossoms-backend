import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { type AuthenticatedUser } from '../auth/auth.decorators';
import {
  type CmsResource,
  hasCmsPermission,
} from '../auth/permissions.constants';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_SITE_INFO,
  DEFAULT_SLIDERS,
  DEFAULT_TESTIMONIALS,
  DEFAULT_WORKS,
} from './cms-defaults';
import {
  type AvailabilityDayInput,
  type CreateCmsBookingDto,
  type SaveAllContentDto,
  type ServiceCategoryInput,
  type ServiceDetailInput,
  type SiteInfoInput,
  type SliderInput,
  type TestimonialInput,
  type UpdateCmsBookingDto,
  type WorkInput,
} from './dto/cms.dto';

const TZ = 'Europe/London';

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'item';

export function parseDurationMinutes(value?: string | null): number | null {
  if (!value) return null;
  const hours = Number(
    value.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)/i)?.[1] ?? 0,
  );
  const minutes = Number(value.match(/(\d+)\s*min/i)?.[1] ?? 0);
  const total = Math.round(hours * 60 + minutes);
  return total > 0 ? total : null;
}

export function formatDurationLabel(totalMin?: number | null): string {
  if (!totalMin || totalMin <= 0) return '';
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return [
    hours ? `${hours} hr${hours === 1 ? '' : 's'}` : '',
    mins ? `${mins} min` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function parsePricePence(value?: string | null): number | null {
  if (!value) return null;
  const match = value.replace(/,/g, '').match(/(\d+(?:\.\d{1,2})?)/);
  return match ? Math.round(Number(match[1]) * 100) : null;
}

export function formatPricePence(pence: number): string {
  const pounds = pence / 100;
  return `£${Number.isInteger(pounds) ? pounds : pounds.toFixed(2)}`;
}

function formatDateInLondon(date: Date): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    date: `${map.year}-${map.month}-${map.day}`,
    time: `${map.hour}:${map.minute}`,
  };
}

function buildUtcDate(dateStr: string, timeStr: string): Date {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? dateStr
    : new Date().toISOString().slice(0, 10);
  const safeTime = /^\d{2}:\d{2}/.test(timeStr) ? timeStr.slice(0, 5) : '10:00';
  const parsed = new Date(`${safeDate}T${safeTime}:00.000Z`);
  if (!Number.isFinite(parsed.getTime())) {
    throw new BadRequestException('Invalid booking date or time');
  }
  return parsed;
}

@Injectable()
export class CmsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSliders() {
    const rows = await this.prisma.heroSlide.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      heading: row.heading,
      subheading: row.subheading,
      description: row.description,
      image: row.image,
    }));
  }

  async saveSliders(sliders: SliderInput[]) {
    if (!Array.isArray(sliders) || sliders.length === 0) {
      throw new BadRequestException('At least one hero banner slide is required');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.heroSlide.deleteMany();
      await tx.heroSlide.createMany({
        data: sliders.map((slide, index) => ({
          heading: (slide.heading ?? '').trim() || 'Blossoms Beauty',
          subheading: (slide.subheading ?? '').trim(),
          description: (slide.description ?? '').trim(),
          image: (slide.image ?? '').trim() || '/assets/sliders/1.jpg',
          sortOrder: index,
          isActive: true,
        })),
      });
    });
    return this.getSliders();
  }

  async getWorks() {
    const rows = await this.prisma.workItem.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      path: row.path,
      ...(row.title ? { title: row.title } : {}),
      ...(row.alt ? { alt: row.alt } : {}),
    }));
  }

  async saveWorks(works: WorkInput[]) {
    await this.prisma.$transaction(async (tx) => {
      await tx.workItem.deleteMany();
      if (works.length > 0) {
        await tx.workItem.createMany({
          data: works.map((item, index) => ({
            path: (item.path ?? '').trim() || '/assets/works/1.jpg',
            title: item.title?.trim() || null,
            alt: item.alt?.trim() || null,
            sortOrder: index,
            isActive: true,
          })),
        });
      }
    });
    return this.getWorks();
  }

  async getTestimonials() {
    const rows = await this.prisma.testimonial.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      words: row.message,
      path: row.image || '/assets/testimonials/1.jpeg',
      rating: row.rating,
      ...(row.role ? { role: row.role } : {}),
    }));
  }

  async saveTestimonials(testimonials: TestimonialInput[]) {
    await this.prisma.$transaction(async (tx) => {
      await tx.testimonial.deleteMany();
      if (testimonials.length > 0) {
        await tx.testimonial.createMany({
          data: testimonials.map((item, index) => ({
            name: (item.name ?? '').trim() || 'Client',
            message: (item.words ?? item.message ?? '').trim(),
            image: (item.path ?? item.image ?? '').trim() || '/assets/testimonials/1.jpeg',
            role: item.role?.trim() || null,
            rating:
              typeof item.rating === 'number' &&
              item.rating >= 1 &&
              item.rating <= 5
                ? item.rating
                : 5,
            sortOrder: index,
            isActive: true,
          })),
        });
      }
    });
    return this.getTestimonials();
  }

  async getSiteInfo() {
    const setting = await this.prisma.siteSetting.findUnique({
      where: { key: 'default' },
    });
    if (!setting) {
      return structuredClone(DEFAULT_SITE_INFO);
    }
    return {
      salonName: setting.salonName,
      about: {
        ...DEFAULT_SITE_INFO.about,
        ...((setting.about as Record<string, unknown>) || {}),
      },
      contact: {
        ...DEFAULT_SITE_INFO.contact,
        ...((setting.contact as Record<string, unknown>) || {}),
      },
    };
  }

  async saveSiteInfo(siteInfo: SiteInfoInput) {
    const existing = await this.getSiteInfo();
    const salonName =
      (siteInfo.salonName ?? existing.salonName ?? DEFAULT_SITE_INFO.salonName).trim();
    const about = {
      ...existing.about,
      ...(siteInfo.about || {}),
    } as Prisma.InputJsonValue;
    const contact = {
      ...existing.contact,
      ...(siteInfo.contact || {}),
    } as Prisma.InputJsonValue;

    await this.prisma.siteSetting.upsert({
      where: { key: 'default' },
      update: { salonName, about, contact },
      create: { key: 'default', salonName, about, contact },
    });

    return this.getSiteInfo();
  }

  async getServicesPayload() {
    const categories = await this.prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: {
        services: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
          include: {
            treatments: {
              where: { isActive: true },
              orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
            },
          },
        },
      },
    });

    const services = categories.map((cat) => ({
      id: cat.id,
      title: cat.title,
      slug: cat.slug,
      path: cat.image || '/assets/services/1.jpg',
      description: cat.description || '',
    }));

    const serviceDetails = categories.flatMap((cat) =>
      cat.services.map((svc) => ({
        id: svc.id,
        parent_id: cat.id,
        title: svc.title,
        description: svc.description || '',
        pricingTitle: svc.pricingTitle || 'Treatment',
        pricings: svc.treatments.map((t) => ({
          id: t.id,
          key: t.name,
          value: t.priceLabel,
          ...(t.durationLabel || t.durationMin
            ? { duration: t.durationLabel || formatDurationLabel(t.durationMin) }
            : {}),
          ...(t.description ? { description: t.description } : {}),
        })),
      })),
    );

    return { services, serviceDetails };
  }

  async saveServicesAndDetails(
    servicesInput: ServiceCategoryInput[],
    detailsInput: ServiceDetailInput[],
  ) {
    await this.prisma.$transaction(async (tx) => {
      const existingCats = await tx.serviceCategory.findMany();
      const existingCatIds = new Set(existingCats.map((c) => c.id));
      const catIdMap = new Map<number, { id: number; slug: string }>();
      const keptCategoryIds: number[] = [];

      for (const [index, cat] of servicesInput.entries()) {
        const title = (cat.title ?? '').trim() || `Category ${index + 1}`;
        const rawSlug = (cat.slug ?? '').trim() || slugify(title);
        const image = (cat.path ?? cat.image ?? '').trim() || '/assets/services/1.jpg';
        const description = (cat.description ?? '').trim();

        let savedCat;
        if (cat.id && existingCatIds.has(cat.id)) {
          savedCat = await tx.serviceCategory.update({
            where: { id: cat.id },
            data: {
              title,
              description,
              image,
              sortOrder: index,
              isActive: true,
            },
          });
        } else {
          // Avoid slug collision when creating a new category
          let candidateSlug = rawSlug;
          let counter = 2;
          while (
            await tx.serviceCategory.findUnique({
              where: { slug: candidateSlug },
            })
          ) {
            candidateSlug = `${rawSlug}-${counter++}`;
          }
          savedCat = await tx.serviceCategory.create({
            data: {
              title,
              slug: candidateSlug,
              description,
              image,
              sortOrder: index,
              isActive: true,
            },
          });
        }

        if (cat.id !== undefined) {
          catIdMap.set(cat.id, { id: savedCat.id, slug: savedCat.slug });
        }
        catIdMap.set(savedCat.id, { id: savedCat.id, slug: savedCat.slug });
        keptCategoryIds.push(savedCat.id);
      }

      // Soft-deactivate categories removed from the CMS list
      await tx.serviceCategory.updateMany({
        where: { id: { notIn: keptCategoryIds } },
        data: { isActive: false },
      });

      const existingServices = await tx.service.findMany();
      const existingServiceIds = new Set(existingServices.map((s) => s.id));
      const keptServiceIds: number[] = [];

      for (const [index, detail] of detailsInput.entries()) {
        const mappedParent = catIdMap.get(detail.parent_id);
        if (!mappedParent) continue;

        const title = (detail.title ?? '').trim() || `Service Group ${index + 1}`;
        const description = (detail.description ?? '').trim();
        const pricingTitle = (detail.pricingTitle ?? 'Treatment').trim() || 'Treatment';

        let savedService;
        if (detail.id && existingServiceIds.has(detail.id)) {
          savedService = await tx.service.update({
            where: { id: detail.id },
            data: {
              categoryId: mappedParent.id,
              title,
              description,
              pricingTitle,
              sortOrder: index,
              isActive: true,
            },
          });
        } else {
          const baseSlug = `${mappedParent.slug}-${slugify(title)}`;
          let candidateSlug = baseSlug;
          let counter = 2;
          while (
            await tx.service.findUnique({ where: { slug: candidateSlug } })
          ) {
            candidateSlug = `${baseSlug}-${counter++}`;
          }
          savedService = await tx.service.create({
            data: {
              categoryId: mappedParent.id,
              title,
              slug: candidateSlug,
              description,
              pricingTitle,
              sortOrder: index,
              isActive: true,
            },
          });
        }

        keptServiceIds.push(savedService.id);

        // Replace treatments for this service group cleanly
        await tx.treatment.deleteMany({
          where: { serviceId: savedService.id },
        });

        const seenNames = new Map<string, number>();
        const rows = Array.isArray(detail.pricings) ? detail.pricings : [];
        for (const [rowIdx, row] of rows.entries()) {
          const baseName = (row.key ?? '').trim() || `Treatment ${rowIdx + 1}`;
          const seenCount = seenNames.get(baseName.toLowerCase()) ?? 0;
          seenNames.set(baseName.toLowerCase(), seenCount + 1);
          const uniqueName =
            seenCount === 0 ? baseName : `${baseName} (${seenCount + 1})`;

          const priceLabel = (row.value ?? '').trim() || '£0';
          const pricePence = parsePricePence(priceLabel);
          const durationLabel = row.duration?.trim() || null;
          const durationMin = parseDurationMinutes(durationLabel);

          await tx.treatment.create({
            data: {
              serviceId: savedService.id,
              name: uniqueName,
              description: row.description?.trim() || null,
              priceLabel,
              pricePence,
              durationLabel,
              durationMin,
              sortOrder: rowIdx,
              isBookable: pricePence !== null && durationMin !== null,
              isActive: true,
            },
          });
        }
      }

      await tx.service.updateMany({
        where: { id: { notIn: keptServiceIds } },
        data: { isActive: false },
      });
    });

    return this.getServicesPayload();
  }

  async getAllContent() {
    const [sliders, { services, serviceDetails }, works, testimonials, siteInfo] =
      await Promise.all([
        this.getSliders(),
        this.getServicesPayload(),
        this.getWorks(),
        this.getTestimonials(),
        this.getSiteInfo(),
      ]);

    return {
      sliders,
      services,
      serviceDetails,
      works,
      testimonials,
      siteInfo,
    };
  }

  async saveAllContent(input: SaveAllContentDto, actor: AuthenticatedUser) {
    const check = (resource: CmsResource) => {
      if (!hasCmsPermission(actor.role, actor.permissions, resource, 'edit')) {
        throw new ForbiddenException(
          `Missing "edit" permission for "${resource}"`,
        );
      }
    };

    if (input.sliders) {
      check('sliders');
      await this.saveSliders(input.sliders);
    }
    if (input.services && input.serviceDetails) {
      check('services');
      await this.saveServicesAndDetails(input.services, input.serviceDetails);
    }
    if (input.works) {
      check('works');
      await this.saveWorks(input.works);
    }
    if (input.testimonials) {
      check('testimonials');
      await this.saveTestimonials(input.testimonials);
    }
    if (input.siteInfo) {
      check('siteInfo');
      await this.saveSiteInfo(input.siteInfo);
    }

    return this.getAllContent();
  }

  async resetContentToDefaults() {
    await this.saveSliders(DEFAULT_SLIDERS);
    await this.saveWorks(DEFAULT_WORKS);
    await this.saveTestimonials(DEFAULT_TESTIMONIALS);
    await this.saveSiteInfo(DEFAULT_SITE_INFO);
    return this.getAllContent();
  }

  // --- Availability Slots ---
  async getAvailabilitySlots() {
    const rows = await this.prisma.availabilitySlot.findMany({
      orderBy: [{ date: 'asc' }, { startsAt: 'asc' }],
    });

    const grouped = new Map<
      string,
      {
        date: string;
        timezone: string;
        staffId: string;
        slots: { id: string; start: string; end: string; status: string }[];
      }
    >();

    for (const row of rows) {
      let day = grouped.get(row.date);
      if (!day) {
        day = {
          date: row.date,
          timezone: row.timezone,
          staffId: row.staffId,
          slots: [],
        };
        grouped.set(row.date, day);
      }
      day.slots.push({
        id: row.slotKey,
        start: row.startsAt.toISOString(),
        end: row.endsAt.toISOString(),
        status: row.status,
      });
    }

    return Array.from(grouped.values());
  }

  async saveAvailabilitySlots(days: AvailabilityDayInput[]) {
    const flat: {
      slotKey: string;
      date: string;
      timezone: string;
      staffId: string;
      startsAt: Date;
      endsAt: Date;
      status: string;
    }[] = [];

    const seenKeys = new Set<string>();
    for (const day of days) {
      if (!day?.date || !Array.isArray(day.slots)) continue;
      for (const slot of day.slots) {
        const startsAt = new Date(slot.start);
        const endsAt = new Date(slot.end);
        if (
          !Number.isFinite(startsAt.getTime()) ||
          !Number.isFinite(endsAt.getTime())
        ) {
          continue;
        }
        const rawKey =
          slot.id?.trim() ||
          `slot-${day.date.replace(/-/g, '')}-${startsAt.getUTCHours()}${String(startsAt.getUTCMinutes()).padStart(2, '0')}`;
        let slotKey = rawKey;
        let suffix = 2;
        while (seenKeys.has(slotKey)) {
          slotKey = `${rawKey}-${suffix++}`;
        }
        seenKeys.add(slotKey);

        flat.push({
          slotKey,
          date: day.date,
          timezone: day.timezone || TZ,
          staffId: day.staffId || 'staff-001',
          startsAt,
          endsAt,
          status: slot.status === 'booked' ? 'booked' : 'available',
        });
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.availabilitySlot.deleteMany();
      if (flat.length > 0) {
        await tx.availabilitySlot.createMany({ data: flat });
      }
    });

    return this.getAvailabilitySlots();
  }

  // --- Bookings Management ---
  private formatBooking(
    appt: Prisma.AppointmentGetPayload<{
      include: { items: true; user: true };
    }>,
  ) {
    const { date, time } = formatDateInLondon(appt.startsAt);
    const computedDurationMin = Math.max(
      0,
      Math.round((appt.endsAt.getTime() - appt.startsAt.getTime()) / 60000),
    );

    return {
      id: appt.referenceCode || `BK-${1000 + appt.id}`,
      dbId: appt.id,
      customerName: appt.customerName || appt.user?.name || 'Guest Client',
      email: appt.customerEmail || appt.user?.email || '',
      phone: appt.customerPhone || appt.user?.phone || '',
      date,
      time,
      duration: appt.durationLabel || formatDurationLabel(computedDurationMin),
      services: appt.items.map((item) => ({
        name: item.nameSnapshot,
        price: item.priceLabel || formatPricePence(item.pricePence),
      })),
      total: appt.totalLabel || formatPricePence(appt.totalPence),
      totalPence: appt.totalPence,
      staff: appt.staff || 'Sabina',
      status: appt.status.toLowerCase(),
      paymentStatus: (appt.paymentStatus || 'UNPAID').toLowerCase(),
      paymentMethod: appt.paymentMethod || null,
      paidAt: appt.paidAt ? appt.paidAt.toISOString() : null,
      canRefund:
        (appt.paymentStatus || '').toUpperCase() === 'PAID' &&
        Boolean(appt.stripePaymentIntentId),
      notes: appt.notes || '',
      createdAt: appt.createdAt.toISOString(),
    };
  }

  private async findBookingByIdentifier(identifier: string) {
    const trimmed = identifier.trim();
    const byRef = await this.prisma.appointment.findUnique({
      where: { referenceCode: trimmed },
      include: { items: true, user: true },
    });
    if (byRef) return byRef;

    if (/^\d+$/.test(trimmed)) {
      const byId = await this.prisma.appointment.findUnique({
        where: { id: Number(trimmed) },
        include: { items: true, user: true },
      });
      if (byId) return byId;
    }

    throw new NotFoundException(`Booking "${identifier}" not found`);
  }

  private async nextReferenceCode(): Promise<string> {
    const existing = await this.prisma.appointment.findMany({
      select: { id: true, referenceCode: true },
    });
    const maxNum = existing.reduce((max, row) => {
      const parsed = row.referenceCode
        ? Number(row.referenceCode.replace(/\D/g, '')) || 1000
        : 1000 + row.id;
      return Math.max(max, parsed);
    }, 1042);
    return `BK-${maxNum + 1}`;
  }

  async listBookings() {
    const appointments = await this.prisma.appointment.findMany({
      include: { items: true, user: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return appointments.map((appt) => this.formatBooking(appt));
  }

  async createBooking(input: CreateCmsBookingDto) {
    const referenceCode = await this.nextReferenceCode();
    const startsAt = buildUtcDate(input.date, input.time);
    const durationMin = parseDurationMinutes(input.duration) ?? 60;
    const endsAt = new Date(startsAt.getTime() + durationMin * 60000);
    const services = input.services?.length
      ? input.services
      : [{ name: 'Salon Treatment', price: input.total || '£0' }];
    const totalLabel = input.total?.trim() || services[0]?.price || '£0';
    const totalPence =
      parsePricePence(totalLabel) ??
      services.reduce((sum, s) => sum + (parsePricePence(s.price) ?? 0), 0);

    const created = await this.prisma.appointment.create({
      data: {
        referenceCode,
        customerName: input.customerName.trim(),
        customerEmail: input.email?.trim() || null,
        customerPhone: input.phone?.trim() || null,
        staff: input.staff?.trim() || 'Sabina',
        durationLabel: input.duration?.trim() || formatDurationLabel(durationMin),
        totalLabel,
        totalPence,
        startsAt,
        endsAt,
        timezone: TZ,
        status: (input.status || 'confirmed').toUpperCase(),
        notes: input.notes?.trim() || null,
        items: {
          create: services.map((s) => ({
            nameSnapshot: s.name.trim(),
            priceLabel: s.price?.trim() || totalLabel,
            pricePence: parsePricePence(s.price) ?? totalPence,
            durationMin,
          })),
        },
      },
      include: { items: true, user: true },
    });

    return this.formatBooking(created);
  }

  async updateBooking(identifier: string, input: UpdateCmsBookingDto) {
    const existing = await this.findBookingByIdentifier(identifier);
    const { date: existingDate, time: existingTime } = formatDateInLondon(
      existing.startsAt,
    );

    const nextDate = input.date ?? existingDate;
    const nextTime = input.time ?? existingTime;
    const nextDurationLabel =
      input.duration !== undefined
        ? input.duration.trim()
        : existing.durationLabel;
    const nextDurationMin =
      parseDurationMinutes(nextDurationLabel) ??
      Math.max(
        15,
        Math.round(
          (existing.endsAt.getTime() - existing.startsAt.getTime()) / 60000,
        ),
      );

    const startsAt =
      input.date !== undefined || input.time !== undefined
        ? buildUtcDate(nextDate, nextTime)
        : existing.startsAt;
    const endsAt = new Date(startsAt.getTime() + nextDurationMin * 60000);

    const nextTotalLabel =
      input.total !== undefined ? input.total.trim() : existing.totalLabel;
    const nextTotalPence =
      input.total !== undefined
        ? (parsePricePence(input.total) ?? existing.totalPence)
        : existing.totalPence;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.services && input.services.length > 0) {
        await tx.appointmentItem.deleteMany({
          where: { appointmentId: existing.id },
        });
        await tx.appointmentItem.createMany({
          data: input.services.map((s) => ({
            appointmentId: existing.id,
            nameSnapshot: s.name.trim(),
            priceLabel: s.price?.trim() || nextTotalLabel || '£0',
            pricePence: parsePricePence(s.price) ?? nextTotalPence,
            durationMin: nextDurationMin,
          })),
        });
      }

      return tx.appointment.update({
        where: { id: existing.id },
        data: {
          ...(input.customerName !== undefined
            ? { customerName: input.customerName.trim() }
            : {}),
          ...(input.email !== undefined
            ? { customerEmail: input.email.trim() || null }
            : {}),
          ...(input.phone !== undefined
            ? { customerPhone: input.phone.trim() || null }
            : {}),
          ...(input.staff !== undefined
            ? { staff: input.staff.trim() || null }
            : {}),
          ...(input.duration !== undefined
            ? { durationLabel: nextDurationLabel }
            : {}),
          ...(input.total !== undefined
            ? { totalLabel: nextTotalLabel, totalPence: nextTotalPence }
            : {}),
          ...(input.status !== undefined
            ? { status: input.status.toUpperCase() }
            : {}),
          ...(input.notes !== undefined
            ? { notes: input.notes.trim() || null }
            : {}),
          startsAt,
          endsAt,
        },
        include: { items: true, user: true },
      });
    });

    return this.formatBooking(updated);
  }

  async deleteBooking(identifier: string) {
    const existing = await this.findBookingByIdentifier(identifier);
    await this.prisma.appointment.delete({ where: { id: existing.id } });
    return { deleted: true, id: existing.referenceCode || `BK-${1000 + existing.id}` };
  }
}
