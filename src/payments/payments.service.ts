import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import Stripe from 'stripe';
import { AppointmentsService } from '../appointments/appointments.service';
import { hashToken } from '../auth/password.util';
import { PrismaService } from '../prisma/prisma.service';
import { type CreateCheckoutSessionDto } from './dto/payments.dto';

@Injectable()
export class PaymentsService {
  private stripeClient: Stripe | null = null;
  private cachedSecretKey: string | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly appointmentsService: AppointmentsService,
  ) {}

  getConfig() {
    const secretKey = (process.env.STRIPE_SECRET_KEY ?? '').trim();
    const publishableKey = (process.env.STRIPE_PUBLISHABLE_KEY ?? '').trim();
    return {
      stripe: {
        enabled: Boolean(secretKey),
        publishableKey: publishableKey || null,
        currency: 'gbp',
      },
    };
  }

  private getStripe(): Stripe {
    const secretKey = (process.env.STRIPE_SECRET_KEY ?? '').trim();
    if (!secretKey) {
      throw new ServiceUnavailableException(
        'Stripe payments are not configured yet. Add STRIPE_SECRET_KEY to blossoms-backend/.env and restart the backend.',
      );
    }
    if (!this.stripeClient || this.cachedSecretKey !== secretKey) {
      this.stripeClient = new Stripe(secretKey);
      this.cachedSecretKey = secretKey;
    }
    return this.stripeClient;
  }

  private resolveSafeOrigin(candidate?: string, headerOrigin?: string): string {
    const configured = (process.env.FRONTEND_ORIGIN ?? '')
      .split(',')
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean);
    const devDefaults =
      process.env.NODE_ENV === 'production'
        ? []
        : [
            'http://localhost:3000',
            'http://127.0.0.1:3000',
            'http://localhost:3001',
            'http://127.0.0.1:3001',
          ];
    const allowed = new Set([...configured, ...devDefaults]);

    for (const raw of [candidate, headerOrigin]) {
      if (!raw) continue;
      const cleaned = raw.trim().replace(/\/$/, '');
      if (allowed.has(cleaned)) return cleaned;
    }

    return configured[0] || 'http://localhost:3001';
  }

  private async authenticateClient(authorization?: string) {
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
      throw new UnauthorizedException('Please sign in to pay for your booking');
    }
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        user: {
          select: { id: true, name: true, email: true, status: true },
        },
      },
    });
    if (!session || session.expiresAt <= new Date() || !session.user.status) {
      throw new UnauthorizedException('Session is invalid or expired');
    }
    return session.user;
  }

  private async findClientAppointment(
    idOrRef: string,
    user: { id: number; email: string | null },
  ) {
    const trimmed = idOrRef.trim();
    const ownership: Prisma.AppointmentWhereInput = user.email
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

    const appt = await this.prisma.appointment.findFirst({
      where: { AND: [ownership, idFilter] },
      include: { items: true },
    });
    if (!appt) {
      throw new NotFoundException('Appointment not found');
    }
    return appt;
  }

  async createCheckoutSession(
    input: CreateCheckoutSessionDto,
    authorization?: string,
    headerOrigin?: string,
  ) {
    const stripe = this.getStripe();
    const user = await this.authenticateClient(authorization);

    let appointment: Prisma.AppointmentGetPayload<{ include: { items: true } }>;

    if (input.appointmentId) {
      appointment = await this.findClientAppointment(
        String(input.appointmentId),
        user,
      );
    } else if (input.booking) {
      const created = await this.appointmentsService.createClientBooking(
        input.booking,
        authorization,
      );
      appointment = await this.prisma.appointment.findUniqueOrThrow({
        where: { id: created.id },
        include: { items: true },
      });
    } else {
      throw new BadRequestException(
        'Provide either appointmentId or booking details to start payment',
      );
    }

    if (appointment.status === 'CANCELLED') {
      throw new BadRequestException('Cannot pay for a cancelled appointment');
    }

    if (appointment.paymentStatus === 'PAID') {
      throw new ConflictException('This appointment has already been paid');
    }

    if (appointment.totalPence < 30) {
      throw new BadRequestException(
        'Minimum online card payment amount is £0.30',
      );
    }

    const referenceCode =
      appointment.referenceCode || `BK-${1000 + appointment.id}`;
    const itemsSum = appointment.items.reduce(
      (sum, item) => sum + Math.max(0, item.pricePence),
      0,
    );

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] =
      appointment.items.length > 0 && itemsSum === appointment.totalPence
        ? appointment.items.map((item) => ({
            quantity: 1,
            price_data: {
              currency: 'gbp',
              unit_amount: item.pricePence,
              product_data: {
                name: item.nameSnapshot,
                description: `Blossoms Beauty & Care · Ref ${referenceCode}`,
              },
            },
          }))
        : [
            {
              quantity: 1,
              price_data: {
                currency: 'gbp',
                unit_amount: appointment.totalPence,
                product_data: {
                  name:
                    appointment.items.map((i) => i.nameSnapshot).join(' + ') ||
                    'Blossoms Beauty Appointment',
                  description: `Blossoms Beauty & Care · Ref ${referenceCode}`,
                },
              },
            },
          ];

    const origin = this.resolveSafeOrigin(input.returnOrigin, headerOrigin);

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: appointment.customerEmail || user.email || undefined,
      client_reference_id: referenceCode,
      metadata: {
        appointmentId: String(appointment.id),
        referenceCode,
        userId: String(user.id),
      },
      line_items: lineItems,
      success_url: `${origin}/account?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/account?payment=cancelled&ref=${encodeURIComponent(referenceCode)}`,
    });

    await this.prisma.appointment.update({
      where: { id: appointment.id },
      data: {
        stripeSessionId: checkoutSession.id,
        paymentMethod: 'stripe',
        paymentStatus: 'PENDING',
        currency: 'gbp',
      },
    });

    return {
      url: checkoutSession.url,
      sessionId: checkoutSession.id,
      appointmentId: appointment.id,
      referenceCode,
    };
  }

  private async markAppointmentPaid(
    appointmentId: number,
    session: Stripe.Checkout.Session,
  ) {
    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id ?? null;

    return this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        paymentStatus: 'PAID',
        paymentMethod: 'stripe',
        status: 'CONFIRMED',
        paidAmountPence: session.amount_total ?? undefined,
        currency: (session.currency || 'gbp').toLowerCase(),
        stripeSessionId: session.id,
        ...(paymentIntentId ? { stripePaymentIntentId: paymentIntentId } : {}),
        paidAt: new Date(),
      },
      include: { items: true },
    });
  }

  async verifyCheckoutSession(sessionId: string, authorization?: string) {
    const stripe = this.getStripe();
    const user = await this.authenticateClient(authorization);

    const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId);
    const metaApptId = checkoutSession.metadata?.appointmentId
      ? Number(checkoutSession.metadata.appointmentId)
      : null;

    const appointment = await this.prisma.appointment.findFirst({
      where: {
        OR: [
          { stripeSessionId: sessionId },
          ...(metaApptId ? [{ id: metaApptId }] : []),
        ],
      },
      include: { items: true },
    });

    if (!appointment) {
      throw new NotFoundException('Matching appointment not found');
    }

    const ownsBooking =
      appointment.userId === user.id ||
      (user.email &&
        appointment.customerEmail?.toLowerCase() === user.email.toLowerCase());
    if (!ownsBooking) {
      throw new UnauthorizedException('This payment session belongs to another account');
    }

    if (checkoutSession.payment_status === 'paid') {
      const updated = await this.markAppointmentPaid(
        appointment.id,
        checkoutSession,
      );
      return {
        paid: true,
        paymentStatus: 'paid',
        referenceCode: updated.referenceCode || `BK-${1000 + updated.id}`,
        appointmentId: updated.id,
      };
    }

    return {
      paid: false,
      paymentStatus: (appointment.paymentStatus || 'PENDING').toLowerCase(),
      referenceCode: appointment.referenceCode || `BK-${1000 + appointment.id}`,
      appointmentId: appointment.id,
    };
  }

  async handleWebhook(rawBody: Buffer | undefined, signature?: string) {
    const stripe = this.getStripe();
    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET ?? '').trim();
    if (!webhookSecret) {
      throw new ServiceUnavailableException(
        'STRIPE_WEBHOOK_SECRET is not configured on the server',
      );
    }
    if (!rawBody || !signature) {
      throw new BadRequestException('Missing Stripe webhook payload or signature');
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err) {
      throw new BadRequestException(
        `Invalid Stripe webhook signature: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === 'paid') {
        const metaId = session.metadata?.appointmentId
          ? Number(session.metadata.appointmentId)
          : null;
        const appt = await this.prisma.appointment.findFirst({
          where: {
            OR: [
              { stripeSessionId: session.id },
              ...(metaId ? [{ id: metaId }] : []),
            ],
          },
        });
        if (appt && appt.paymentStatus !== 'PAID') {
          await this.markAppointmentPaid(appt.id, session);
        }
      }
    } else if (event.type === 'checkout.session.expired') {
      const session = event.data.object as Stripe.Checkout.Session;
      await this.prisma.appointment.updateMany({
        where: { stripeSessionId: session.id, paymentStatus: 'PENDING' },
        data: { paymentStatus: 'FAILED' },
      });
    } else if (event.type === 'charge.refunded') {
      const charge = event.data.object as Stripe.Charge;
      const paymentIntentId =
        typeof charge.payment_intent === 'string'
          ? charge.payment_intent
          : charge.payment_intent?.id;
      if (paymentIntentId) {
        await this.prisma.appointment.updateMany({
          where: { stripePaymentIntentId: paymentIntentId },
          data: { paymentStatus: 'REFUNDED' },
        });
      }
    }

    return { received: true, type: event.type };
  }

  async refundBooking(idOrRef: string) {
    const stripe = this.getStripe();
    const trimmed = idOrRef.trim();

    const appointment = await this.prisma.appointment.findFirst({
      where: /^\d+$/.test(trimmed)
        ? { id: Number(trimmed) }
        : { referenceCode: trimmed },
    });
    if (!appointment) {
      throw new NotFoundException(`Booking "${idOrRef}" not found`);
    }
    if (appointment.paymentStatus !== 'PAID') {
      throw new BadRequestException('Only paid bookings can be refunded');
    }
    if (!appointment.stripePaymentIntentId) {
      throw new BadRequestException(
        'This booking was not paid via Stripe online checkout',
      );
    }

    const refund = await stripe.refunds.create({
      payment_intent: appointment.stripePaymentIntentId,
    });

    await this.prisma.appointment.update({
      where: { id: appointment.id },
      data: { paymentStatus: 'REFUNDED' },
    });

    return {
      refunded: true,
      refundId: refund.id,
      id: appointment.referenceCode || `BK-${1000 + appointment.id}`,
    };
  }
}
