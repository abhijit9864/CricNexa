import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaClient } from '@cricnexa/database';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL via Prisma.');
    } catch (err) {
      this.logger.warn(
        `PostgreSQL connection pending (${err instanceof Error ? err.message : 'unknown'}). Ensure DATABASE_URL is reachable.`,
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
