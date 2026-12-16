import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminOperationsController, CmsController } from './cms.controller';
import { CmsService } from './cms.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [CmsController, AdminOperationsController],
  providers: [CmsService],
  exports: [CmsService],
})
export class CmsModule {}
