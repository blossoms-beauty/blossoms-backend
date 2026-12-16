import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UseGuards,
  type RawBodyRequest,
} from '@nestjs/common';
import { type Request } from 'express';
import { RequirePermission } from '../auth/auth.decorators';
import { CmsAuthGuard } from '../auth/cms-auth.guard';
import {
  CreateCheckoutSessionDto,
  VerifyCheckoutSessionDto,
} from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('config')
  getConfig() {
    return this.paymentsService.getConfig();
  }

  @Post('checkout-session')
  createCheckoutSession(
    @Body() body: CreateCheckoutSessionDto,
    @Headers('authorization') authorization?: string,
    @Headers('origin') origin?: string,
  ) {
    return this.paymentsService.createCheckoutSession(
      body,
      authorization,
      origin,
    );
  }

  @Post('verify-session')
  verifyCheckoutSession(
    @Body() body: VerifyCheckoutSessionDto,
    @Headers('authorization') authorization?: string,
  ) {
    return this.paymentsService.verifyCheckoutSession(
      body.sessionId,
      authorization,
    );
  }

  @Post('webhook')
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    return this.paymentsService.handleWebhook(req.rawBody, signature);
  }

  @Post('refund/:id')
  @UseGuards(CmsAuthGuard)
  @RequirePermission('bookings', 'edit')
  refund(@Param('id') id: string) {
    return this.paymentsService.refundBooking(id);
  }
}
