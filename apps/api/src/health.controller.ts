import { Controller, Get } from '@nestjs/common';
import { Public, ResponseMessage } from './common/decorators';
import { PrismaService } from './common/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ResponseMessage('CricNexa API is running.')
  async check() {
    let database = 'disconnected';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = 'connected';
    } catch {
      database = 'unreachable';
    }
    return {
      service: 'cricnexa-api',
      status: 'ok',
      database,
      timestamp: new Date().toISOString(),
    };
  }
}
