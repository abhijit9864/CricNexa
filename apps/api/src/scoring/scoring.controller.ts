import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ExtraType, RoleName, WicketType } from '@cricnexa/database';
import { ScoringService } from './scoring.service';
import { AuthUser, CurrentUser, Public, ResponseMessage, Roles } from '../common/decorators';

@Controller('scoring')
export class ScoringController {
  constructor(private readonly scoringService: ScoringService) {}

  @Public()
  @Get(':matchId')
  @ResponseMessage('Live match snapshot retrieved.')
  async getSnapshot(@Param('matchId') matchId: string) {
    return this.scoringService.getMatchSnapshot(matchId);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SCORER, RoleName.SUPER_ADMIN)
  @Post(':matchId/innings/start')
  @ResponseMessage('Innings started.')
  async startInnings(
    @CurrentUser() user: AuthUser,
    @Param('matchId') matchId: string,
    @Body()
    body: {
      inningsNumber: number;
      battingTeamId: string;
      bowlingTeamId: string;
      openingStrikerId: string;
      openingNonStrikerId: string;
      openingBowlerId: string;
    },
  ) {
    await this.scoringService.assertCanScoreMatch(user, matchId);
    return this.scoringService.startInnings(matchId, body);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SCORER, RoleName.SUPER_ADMIN)
  @Post(':matchId/deliveries')
  @ResponseMessage('Delivery recorded and scores updated.')
  async recordDelivery(
    @CurrentUser() user: AuthUser,
    @Param('matchId') matchId: string,
    @Body()
    body: {
      inningsId: string;
      batsmanId: string;
      nonStrikerId: string;
      bowlerId: string;
      runsOffBat?: number;
      extraRuns?: number;
      extraType?: ExtraType;
      penaltyRuns?: number;
      isWicket?: boolean;
      wicketType?: WicketType;
      dismissedPlayerId?: string;
      fielderId?: string;
      nextBatsmanId?: string;
      commentaryText?: string;
    },
  ) {
    await this.scoringService.assertCanScoreMatch(user, matchId);
    return this.scoringService.recordDelivery(user, matchId, body);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SCORER, RoleName.SUPER_ADMIN)
  @Post(':matchId/undo')
  @ResponseMessage('Last delivery undone and innings recalculated.')
  async undo(
    @CurrentUser() user: AuthUser,
    @Param('matchId') matchId: string,
    @Body() body: { inningsId: string; reason?: string },
  ) {
    await this.scoringService.assertCanScoreMatch(user, matchId);
    return this.scoringService.undoLastDelivery(user, matchId, body.inningsId, body.reason);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SCORER, RoleName.SUPER_ADMIN)
  @Post(':matchId/innings/:inningsId/complete')
  @ResponseMessage('Innings marked completed.')
  async completeInnings(
    @CurrentUser() user: AuthUser,
    @Param('matchId') matchId: string,
    @Param('inningsId') inningsId: string,
  ) {
    await this.scoringService.assertCanScoreMatch(user, matchId);
    return this.scoringService.completeInnings(matchId, inningsId);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SCORER, RoleName.SUPER_ADMIN)
  @Get(':matchId/audit')
  @ResponseMessage('Scoring correction audit retrieved.')
  async getAudit(@Param('matchId') matchId: string) {
    return this.scoringService.getCorrectionAudit(matchId);
  }
}
