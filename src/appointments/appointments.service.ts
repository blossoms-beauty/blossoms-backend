import { BadRequestException, ConflictException, Injectable, UnauthorizedException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import {
  formatDurationLabel,
  formatPricePence,
  parseDurationMinutes,
  parsePricePence,
} from '../cms/cms.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { CreateClientAppointmentDto } from './dto/create-client-appointment.dto';

const TZ = 'Europe/London';
const tokenHash = (value: string) => createHash('sha256').update(value).digest('hex');
const DEFAULT_HOURS: Record<number, [string, string] | null> = {
  0: ['10:00', '17:00'], 1: null, 2: ['10:00', '17:00'], 3: ['10:00', '17:00'],
  4: ['10:00', '17:00'], 5: ['10:00', '17:00'], 6: ['10:00', '17:00'],
};

function zonedLocalToUtc(date: string, minutesAfterMidnight: number, timezone: string) {
  const hour = Math.floor(minutesAfterMidnight / 60);
  const minute = minutesAfterMidnight % 60;
  const [year, month, day] = date.split('-').map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(guess));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const represented = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute));
  return new Date(guess - (represented - guess));
}

function londonDate(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

@Injectable()
export class AppointmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async userFromHeader(header?: string) {
    const token = header?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new UnauthorizedException('A bearer access token is required');
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: tokenHash(token) },
      select: {
        userId: true,
        expiresAt: true,
        user: { select: { id: true, name: true, email: true, phone: true, status: true } },
      },
    });
    if (!session || session.expiresAt <= new Date() || !session.user.status) {
      throw new UnauthorizedException('Session is invalid or expired');
    }
    return session.user;
  }

  private async userIdFromHeader(header?: string) {
    const user = await this.userFromHeader(header);
    return user.id;
  }

  private formatClientAppointment(
    appt: Prisma.AppointmentGetPayload<{ include: { items: true } }>,
  ) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(appt.startsAt);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const durationMin = Math.max(
      0,
      Math.round((appt.endsAt.getTime() - appt.startsAt.getTime()) / 60000),
    );

    return {
      id: appt.id,
      referenceCode: appt.referenceCode || `BK-${1000 + appt.id}`,
      startsAt: appt.startsAt.toISOString(),
      endsAt: appt.endsAt.toISOString(),
      date: `${map.year}-${map.month}-${map.day}`,
      time: `${map.hour}:${map.minute}`,
      duration: appt.durationLabel || formatDurationLabel(durationMin),
      total: appt.totalLabel || formatPricePence(appt.totalPence),
      totalPence: appt.totalPence,
      staff: appt.staff || 'Blossoms Team',
      status: appt.status.toLowerCase(),
      paymentStatus: (appt.paymentStatus || 'UNPAID').toLowerCase(),
      paymentMethod: appt.paymentMethod || null,
      paidAmountPence: appt.paidAmountPence ?? 0,
      paidAt: appt.paidAt ? appt.paidAt.toISOString() : null,
      notes: appt.notes || '',
      createdAt: appt.createdAt.toISOString(),
      services: appt.items.map((item) => ({
        id: item.id,
        name: item.nameSnapshot,
        price: item.priceLabel || formatPricePence(item.pricePence),
        durationMin: item.durationMin,
      })),
    };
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

  async findMine(header?: string) {
    const user = await this.userFromHeader(header);
    const where: Prisma.AppointmentWhereInput = user.email
      ? {
          OR: [
            { userId: user.id },
            { customerEmail: { equals: user.email, mode: 'insensitive' } },
          ],
        }
      : { userId: user.id };

    const list = await this.prisma.appointment.findMany({
      where,
      include: { items: true },
      orderBy: [{ startsAt: 'desc' }, { id: 'desc' }],
    });
    return list.map((appt) => this.formatClientAppointment(appt));
  }

  async createClientBooking(input: CreateClientAppointmentDto, header?: string) {
    const user = await this.userFromHeader(header);
    const startsAt = new Date(input.startsAt);
    if (!Number.isFinite(startsAt.getTime())) {
      throw new BadRequestException('Invalid appointment start time');
    }

    const parsedDuration =
      parseDurationMinutes(input.duration) ??
      input.services.reduce(
        (sum, s) => sum + (parseDurationMinutes(s.duration) ?? 0),
        0,
      );
    const fallbackDuration = parsedDuration > 0 ? parsedDuration : 30;
    const endsAt = input.endsAt
      ? new Date(input.endsAt)
      : new Date(startsAt.getTime() + fallbackDuration * 60000);

    const totalPence =
      parsePricePence(input.total) ??
      input.services.reduce((sum, s) => sum + (parsePricePence(s.price) ?? 0), 0);
    const totalLabel = input.total?.trim() || formatPricePence(totalPence);
    const referenceCode = await this.nextReferenceCode();

    const created = await this.prisma.$transaction(async (tx) => {
      if (input.slotId) {
        const slot = await tx.availabilitySlot.findUnique({
          where: { slotKey: input.slotId },
        });
        if (slot) {
          if (slot.status === 'booked') {
            throw new ConflictException('That time slot has just been booked. Please select another slot.');
          }
          await tx.availabilitySlot.update({
            where: { id: slot.id },
            data: { status: 'booked' },
          });
        }
      }

      return tx.appointment.create({
        data: {
          referenceCode,
          userId: user.id,
          customerName: user.name,
          customerEmail: user.email,
          customerPhone: user.phone,
          staff: 'Sabina',
          durationLabel: input.duration?.trim() || formatDurationLabel(fallbackDuration),
          totalLabel,
          totalPence,
          startsAt,
          endsAt: Number.isFinite(endsAt.getTime()) && endsAt > startsAt
            ? endsAt
            : new Date(startsAt.getTime() + fallbackDuration * 60000),
          timezone: TZ,
          status: 'PENDING',
          notes: input.notes?.trim() || null,
          items: {
            create: input.services.map((s) => ({
              nameSnapshot: s.name.trim(),
              priceLabel: s.price?.trim() || totalLabel,
              pricePence: parsePricePence(s.price) ?? totalPence,
              durationMin: parseDurationMinutes(s.duration) ?? fallbackDuration,
            })),
          },
        },
        include: { items: true },
      });
    });

    return this.formatClientAppointment(created);
  }

  async cancel(idOrRef: string, header?: string) {
    const user = await this.userFromHeader(header);
    const trimmed = idOrRef.trim();
    const ownershipFilter: Prisma.AppointmentWhereInput = user.email
      ? {
          OR: [
            { userId: user.id },
            { customerEmail: { equals: user.email, mode: 'insensitive' } },
          ],
        }
      : { userId: user.id };

    const idFilter: Prisma.AppointmentWhereInput = /^\d+$/.test(trimmed)
      ? { id: Number(trimmed) }
      : { referenceCode: trimmed };

    const appointment = await this.prisma.appointment.findFirst({
      where: {
        AND: [ownershipFilter, idFilter],
        status: { in: ['CONFIRMED', 'PENDING'] },
      },
    });
    if (!appointment) throw new NotFoundException('Active appointment not found');

    const updated = await this.prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: 'CANCELLED' },
      include: { items: true },
    });
    return this.formatClientAppointment(updated);
  }

  async availability(from: string, to: string, durationMin: number) {
    if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to))
      throw new BadRequestException('from and to must be dates in YYYY-MM-DD format');
    if (!Number.isInteger(durationMin) || durationMin < 5 || durationMin > 480)
      throw new BadRequestException('durationMin must be between 5 and 480');
    const startDate = new Date(`${from}T00:00:00.000Z`);
    const endDate = new Date(`${to}T23:59:59.999Z`);
    if (endDate < startDate || endDate.getTime() - startDate.getTime() > 62 * 86400000)
      throw new BadRequestException('Date range must be ordered and no longer than 62 days');

    const hours = await this.prisma.businessHours.findMany();
    const hoursByDay = new Map(hours.map((item) => [item.weekday, item]));
    const appointments = await this.prisma.appointment.findMany({
      where: { startsAt: { lte: endDate }, endsAt: { gt: startDate }, status: { in: ['CONFIRMED', 'PENDING'] } },
      select: { startsAt: true, endsAt: true },
    });
    const result: { date: string; timezone: string; slots: { id: string; start: string; end: string; status: string }[] }[] = [];
    for (let day = new Date(`${from}T12:00:00.000Z`); day <= new Date(`${to}T12:00:00.000Z`); day.setUTCDate(day.getUTCDate() + 1)) {
      const date = day.toISOString().slice(0, 10);
      const weekday = day.getUTCDay();
      const configured = hoursByDay.get(weekday);
      const timezone = configured?.timezone ?? TZ;
      const opening = configured ? (configured.isClosed ? null : [configured.opensAt, configured.closesAt] as [string | null, string | null]) : DEFAULT_HOURS[weekday];
      if (!opening?.[0] || !opening[1]) continue;
      const [openHour, openMinute] = opening[0].split(':').map(Number);
      const [closeHour, closeMinute] = opening[1].split(':').map(Number);
      const open = openHour * 60 + openMinute;
      const close = closeHour * 60 + closeMinute;
      const slots: { id: string; start: string; end: string; status: string }[] = [];
      for (let minute = open; minute + durationMin <= close; minute += 30) {
        const start = zonedLocalToUtc(date, minute, timezone);
        const end = new Date(start.getTime() + durationMin * 60000);
        const busy = appointments.some((booking) => start < booking.endsAt && end > booking.startsAt);
        if (!busy && start > new Date()) slots.push({ id: `slot-${start.getTime()}`, start: start.toISOString(), end: end.toISOString(), status: 'available' });
      }
      if (slots.length) result.push({ date, timezone, slots });
    }
    return { availability: result };
  }

  async create(input: CreateAppointmentDto, authorization?: string) {
    const userId = await this.userIdFromHeader(authorization);
    const ids = [...new Set(input.treatmentIds)];
    const treatments = await this.prisma.treatment.findMany({ where: { id: { in: ids }, isActive: true, isBookable: true } });
    if (treatments.length !== ids.length) throw new BadRequestException('One or more treatments are unavailable');
    if (treatments.some((item) => item.pricePence === null || item.durationMin === null))
      throw new BadRequestException('A selected treatment cannot be booked online');
    const duration = treatments.reduce((sum, item) => sum + (item.durationMin ?? 0), 0);
    const startsAt = new Date(input.startsAt);
    if (!Number.isFinite(startsAt.getTime()) || startsAt <= new Date()) throw new BadRequestException('Appointment must be in the future');
    const endsAt = new Date(startsAt.getTime() + duration * 60000);
    const date = londonDate(startsAt);
    const offered = await this.availability(date, date, duration);
    if (!offered.availability.some((day) => day.slots.some((slot) => new Date(slot.start).getTime() === startsAt.getTime())))
      throw new BadRequestException('Selected time is outside business hours or is no longer available');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const conflicting = await tx.appointment.findFirst({ where: { startsAt: { lt: endsAt }, endsAt: { gt: startsAt }, status: { in: ['CONFIRMED', 'PENDING'] } } });
        if (conflicting) throw new ConflictException('That appointment time is no longer available');
        const data: Prisma.AppointmentCreateInput = {
          user: { connect: { id: userId } }, startsAt, endsAt, timezone: TZ,
          totalPence: treatments.reduce((sum, item) => sum + (item.pricePence ?? 0), 0), notes: input.notes,
          items: { create: treatments.map((item) => ({ treatment: { connect: { id: item.id } }, nameSnapshot: item.name, pricePence: item.pricePence!, durationMin: item.durationMin! })) },
        };
        return tx.appointment.create({ data, include: { items: true } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new ConflictException('That appointment time is no longer available');
      throw error;
    }
  }
}
