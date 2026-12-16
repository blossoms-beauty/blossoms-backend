import { Module } from '@nestjs/common';
import { ProfilesModule } from './profiles/profiles.module';
import { PrismaModule } from './prisma/prisma.module';
import { TestimonialsModule } from './testimonials/testimonials.module';
import { UsersModule } from './users/users.module';
import { CatalogModule } from './catalog/catalog.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { AuthModule } from './auth/auth.module';
import { CmsModule } from './cms/cms.module';
import { PaymentsModule } from './payments/payments.module';

@Module({
  imports: [
    ProfilesModule,
    PrismaModule,
    TestimonialsModule,
    UsersModule,
    CatalogModule,
    AppointmentsModule,
    AuthModule,
    CmsModule,
    PaymentsModule,
  ],
})
export class AppModule {}
