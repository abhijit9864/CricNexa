import { Module } from '@nestjs/common';
import { StreamingController } from './streaming.controller';
import { ScoringModule } from '../scoring/scoring.module';

@Module({
  imports: [ScoringModule],
  controllers: [StreamingController],
})
export class StreamingModule {}
