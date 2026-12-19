import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { BillingCycle, PaymentStatus, PlanCode } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { CryptoService } from '../common/crypto.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  getPaymentConfig() {
    const hasLiveKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    return {
      provider: 'razorpay',
      mode: hasLiveKeys && process.env.RAZORPAY_MODE === 'live' ? 'LIVE' : 'TEST',
      configured: hasLiveKeys,
      keyId: hasLiveKeys ? process.env.RAZORPAY_KEY_ID : null,
      instructions: hasLiveKeys
        ? []
        : [
            'Running in safe server-side TEST mode (no real money is charged).',
            'Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in apps/api/.env for real Razorpay checkout.',
          ],
    };
  }

  async createOrder(userId: string, planCode: PlanCode, billingCycle: BillingCycle) {
    if (planCode === PlanCode.FREE) {
      const sub = await this.subscriptions.activatePlan(userId, PlanCode.FREE, billingCycle);
      return { freeActivation: true, subscription: sub };
    }

    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { code: planCode } });
    if (!plan) throw new NotFoundException('Subscription plan not found.');

    const amountInr = billingCycle === BillingCycle.ANNUAL ? plan.annualPriceInr : plan.monthlyPriceInr;
    const amountPaise = amountInr * 100;
    const config = this.getPaymentConfig();

    const razorpayOrderId = `order_${this.crypto.randomToken(8)}`;

    // NOTE: In production with live Razorpay keys, call POST https://api.razorpay.com/v1/orders here.
    const payment = await this.prisma.payment.create({
      data: {
        userId,
        planCode,
        billingCycle,
        amountInr,
        amountPaise,
        currency: 'INR',
        status: PaymentStatus.CREATED,
        mode: config.mode,
        razorpayOrderId,
        metadata: { planName: plan.name, billingCycle },
      },
    });

    return {
      freeActivation: false,
      paymentId: payment.id,
      orderId: razorpayOrderId,
      amountInr,
      amountPaise,
      currency: 'INR',
      mode: config.mode,
      razorpayConfigured: config.configured,
      razorpayKeyId: config.keyId,
    };
  }

  async verifyPayment(
    userId: string,
    payload: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    },
  ) {
    const payment = await this.prisma.payment.findUnique({
      where: { razorpayOrderId: payload.razorpayOrderId },
    });
    if (!payment || payment.userId !== userId) {
      throw new NotFoundException('Payment order not found.');
    }
    if (payment.status === PaymentStatus.CAPTURED) {
      return { alreadyProcessed: true, payment };
    }

    const secret = process.env.RAZORPAY_KEY_SECRET || 'cricnexa_test_secret_not_for_prod';

    // Always verify HMAC-SHA256 server-side! Never activate purely on a client "success" flag.
    const expectedSignature = this.crypto.hmacSha256(
      `${payload.razorpayOrderId}|${payload.razorpayPaymentId}`,
      secret,
    );

    const isTestDemoSignature =
      payment.mode === 'TEST' &&
      !process.env.RAZORPAY_KEY_SECRET &&
      payload.razorpaySignature === `test_sig_${this.crypto.hmacSha256(`${payload.razorpayOrderId}|${payload.razorpayPaymentId}`, 'cricnexa_test_mode')}`;

    const signatureValid =
      isTestDemoSignature || this.crypto.timingSafeEqual(expectedSignature, payload.razorpaySignature);

    if (!signatureValid) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.FAILED, failureReason: 'Invalid payment signature.' },
      });
      throw new BadRequestException('Payment signature verification failed.');
    }

    const subscription = await this.subscriptions.activatePlan(userId, payment.planCode, payment.billingCycle);

    const gstSetting = await this.prisma.platformSetting.findUnique({ where: { key: 'gst_percentage' } });
    const gstPct = typeof gstSetting?.value === 'number' ? gstSetting.value : 18;
    const subtotalInr = Math.round(payment.amountInr / (1 + gstPct / 100));
    const taxInr = payment.amountInr - subtotalInr;
    const invoiceNumber = `CN-${new Date().getFullYear()}-${String(Math.floor(100000 + Math.random() * 900000))}`;

    const updatedPayment = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.CAPTURED,
          razorpayPaymentId: payload.razorpayPaymentId,
          razorpaySignature: payload.razorpaySignature,
          subscriptionId: subscription.id,
        },
      });

      await tx.invoice.create({
        data: {
          invoiceNumber,
          userId,
          subscriptionId: subscription.id,
          paymentId: updated.id,
          subtotalInr,
          taxInr,
          totalInr: payment.amountInr,
          status: 'PAID',
          paidAt: new Date(),
        },
      });

      await tx.notification.create({
        data: {
          userId,
          type: 'PAYMENT',
          title: `Subscription Activated: ${payment.planCode}`,
          message: `Payment of ₹${payment.amountInr} (${payment.mode} mode) verified. Invoice ${invoiceNumber} generated.`,
          linkUrl: '/billing',
        },
      });

      return updated;
    });

    return { payment: updatedPayment, subscription, invoiceNumber };
  }

  /**
   * Safe helper exclusively for TEST mode when Razorpay keys are NOT configured.
   * Refuses to execute in LIVE mode.
   */
  async simulateTestCheckout(userId: string, razorpayOrderId: string) {
    const config = this.getPaymentConfig();
    if (config.mode === 'LIVE' || config.configured) {
      throw new BadRequestException('Simulated test checkout is disabled when live Razorpay credentials are configured.');
    }
    const razorpayPaymentId = `pay_test_${this.crypto.randomToken(6)}`;
    const razorpaySignature = `test_sig_${this.crypto.hmacSha256(`${razorpayOrderId}|${razorpayPaymentId}`, 'cricnexa_test_mode')}`;
    return this.verifyPayment(userId, { razorpayOrderId, razorpayPaymentId, razorpaySignature });
  }

  async handleWebhook(rawBody: string, signature?: string) {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return { received: true, warning: 'RAZORPAY_WEBHOOK_SECRET is not configured; webhook ignored.' };
    }
    if (!signature) throw new UnauthorizedException('Missing X-Razorpay-Signature header.');
    const expected = this.crypto.hmacSha256(rawBody, webhookSecret);
    if (!this.crypto.timingSafeEqual(expected, signature)) {
      throw new UnauthorizedException('Invalid Razorpay webhook signature.');
    }
    const event = JSON.parse(rawBody);
    await this.prisma.auditLog.create({
      data: {
        action: `RAZORPAY_WEBHOOK_${String(event.event || 'UNKNOWN').toUpperCase()}`,
        entityType: 'Payment',
        metadata: event,
      },
    });
    return { received: true, event: event.event };
  }

  async getBillingHistory(userId: string) {
    const [payments, invoices] = await Promise.all([
      this.prisma.payment.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.invoice.findMany({ where: { userId }, orderBy: { issuedAt: 'desc' }, take: 50 }),
    ]);
    return { payments, invoices };
  }
}
