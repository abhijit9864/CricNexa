import { Controller, Get, Post } from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { AuthUser, CurrentUser, Public, ResponseMessage } from '../common/decorators';

@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Public()
  @Get('plans')
  @ResponseMessage('Subscription plans retrieved.')
  async getPlans() {
    return this.subscriptionsService.getPublicPlans();
  }

  @Get('me')
  @ResponseMessage('Current subscription summary retrieved.')
  async getMySubscription(@CurrentUser() user: AuthUser) {
    return this.subscriptionsService.getMySubscriptionSummary(user.id);
  }

  @Post('cancel')
  @ResponseMessage('Subscription scheduled for cancellation at period end.')
  async cancel(@CurrentUser() user: AuthUser) {
    return this.subscriptionsService.cancelSubscription(user.id);
  }
}
