import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminAuthController, AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CmsAuthGuard } from './cms-auth.guard';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController, AdminAuthController],
  providers: [AuthService, CmsAuthGuard],
  exports: [AuthService, CmsAuthGuard],
})
export class AuthModule {}
