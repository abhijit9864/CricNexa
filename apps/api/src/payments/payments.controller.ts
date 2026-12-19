import { Body, Controller, Get, Headers, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { BillingCycle, PlanCode } from '@cricnexa/database';
import { PaymentsService } from './payments.service';
import { AuthUser, CurrentUser, Public, ResponseMessage } from '../common/decorators';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Public()
  @Get('config')
  @ResponseMessage('Payment gateway configuration retrieved.')
  getConfig() {
    return this.paymentsService.getPaymentConfig();
  }

  @Post('create-order')
  @ResponseMessage('Payment order created.')
  async createOrder(
    @CurrentUser() user: AuthUser,
    @Body() body: { planCode: PlanCode; billingCycle: BillingCycle },
  ) {
    return this.paymentsService.createOrder(user.id, body.planCode, body.billingCycle);
  }

  @Post('verify')
  @ResponseMessage('Payment verified and subscription activated.')
  async verify(
    @CurrentUser() user: AuthUser,
    @Body() body: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string },
  ) {
    return this.paymentsService.verifyPayment(user.id, body);
  }

  @Post('simulate-test')
  @ResponseMessage('Test-mode payment verified and subscription activated.')
  async simulateTest(@CurrentUser() user: AuthUser, @Body() body: { razorpayOrderId: string }) {
    return this.paymentsService.simulateTestCheckout(user.id, body.razorpayOrderId);
  }

  @Public()
  @Post('webhook')
  @ResponseMessage('Webhook processed.')
  async webhook(@Req() req: Request, @Headers('x-razorpay-signature') sig?: string) {
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    return this.paymentsService.handleWebhook(rawBody, sig);
  }

  @Get('history')
  @ResponseMessage('Billing history retrieved.')
  async history(@CurrentUser() user: AuthUser) {
    return this.paymentsService.getBillingHistory(user.id);
  }
}
