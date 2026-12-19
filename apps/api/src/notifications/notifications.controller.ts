import { Controller, Get, Patch, Param, Post, Body } from '@nestjs/common';
import { NotificationType, RoleName } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { AuthUser, CurrentUser, ResponseMessage, Roles } from '../common/decorators';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ResponseMessage('Notifications retrieved.')
  async list(@CurrentUser() user: AuthUser) {
    const items = await this.prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const unreadCount = items.filter((n) => !n.isRead).length;
    return { items, unreadCount };
  }

  @Patch(':id/read')
  @ResponseMessage('Notification marked as read.')
  async markRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId: user.id },
      data: { isRead: true, readAt: new Date() },
    });
    return { id, isRead: true };
  }

  @Patch('read-all')
  @ResponseMessage('All notifications marked as read.')
  async markAllRead(@CurrentUser() user: AuthUser) {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updated: true };
  }

  @Roles(RoleName.SUPER_ADMIN, RoleName.ORGANIZER)
  @Post('announce')
  @ResponseMessage('Announcement sent.')
  async announce(
    @CurrentUser() user: AuthUser,
    @Body() body: { title: string; message: string; linkUrl?: string; targetUserId?: string },
  ) {
    const recipientIds = body.targetUserId
      ? [body.targetUserId]
      : [user.id];
    const created = await this.prisma.notification.createMany({
      data: recipientIds.map((userId) => ({
        userId,
        type: NotificationType.ANNOUNCEMENT,
        title: body.title,
        message: body.message,
        linkUrl: body.linkUrl,
      })),
    });
    return { sentCount: created.count };
  }
}
