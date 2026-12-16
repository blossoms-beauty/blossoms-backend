import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppointmentsService } from '../appointments/appointments.service';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  const origSecret = process.env.STRIPE_SECRET_KEY;
  const origPub = process.env.STRIPE_PUBLISHABLE_KEY;

  beforeEach(async () => {
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_PUBLISHABLE_KEY;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: {} },
        { provide: AppointmentsService, useValue: {} },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
  });

  afterAll(() => {
    if (origSecret !== undefined) process.env.STRIPE_SECRET_KEY = origSecret;
    else delete process.env.STRIPE_SECRET_KEY;
    if (origPub !== undefined) process.env.STRIPE_PUBLISHABLE_KEY = origPub;
    else delete process.env.STRIPE_PUBLISHABLE_KEY;
  });

  it('reports stripe disabled when STRIPE_SECRET_KEY is unset', () => {
    expect(service.getConfig()).toEqual({
      stripe: { enabled: false, publishableKey: null, currency: 'gbp' },
    });
  });

  it('reports stripe enabled when STRIPE_SECRET_KEY is set', () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_dummy';
    expect(service.getConfig()).toEqual({
      stripe: {
        enabled: true,
        publishableKey: 'pk_test_dummy',
        currency: 'gbp',
      },
    });
  });

  it('throws ServiceUnavailableException when starting checkout without key', async () => {
    await expect(
      service.createCheckoutSession({ appointmentId: '1' }, 'Bearer tok'),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
