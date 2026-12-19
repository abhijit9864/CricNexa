import { Module } from '@nestjs/common';
import { ScorersController } from './scorers.controller';

@Module({
  controllers: [ScorersController],
})
export class ScorersModule {}
