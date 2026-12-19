import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { TournamentsService } from './tournaments.service';
import { AuthUser, CurrentUser, Public, ResponseMessage, Roles } from '../common/decorators';
import { RoleName } from '@cricnexa/database';

@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Public()
  @Get('public')
  @ResponseMessage('Public tournaments retrieved.')
  async listPublic(@Query('search') search?: string, @Query('page') page?: number, @Query('limit') limit?: number) {
    return this.tournamentsService.list({ search, page, limit, onlyPublic: true });
  }

  @Get()
  @ResponseMessage('Tournaments retrieved.')
  async list(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const organizerId = user.role === RoleName.SUPER_ADMIN ? undefined : user.id;
    return this.tournamentsService.list({ search, organizerId, page, limit });
  }

  @Public()
  @Get(':id')
  @ResponseMessage('Tournament details retrieved.')
  async getById(@Param('id') id: string) {
    return this.tournamentsService.getById(id);
  }

  @Public()
  @Get(':id/points-table')
  @ResponseMessage('Tournament points table retrieved.')
  async getPointsTable(@Param('id') id: string) {
    return this.tournamentsService.computePointsTable(id);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post()
  @ResponseMessage('Tournament created successfully.')
  async create(@CurrentUser() user: AuthUser, @Body() body: Parameters<TournamentsService['create']>[1]) {
    return this.tournamentsService.create(user, body);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Patch(':id')
  @ResponseMessage('Tournament updated successfully.')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.tournamentsService.update(user, id, body);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Delete(':id')
  @ResponseMessage('Tournament archived successfully.')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tournamentsService.remove(user, id);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post(':id/register-team')
  @ResponseMessage('Team registered to tournament.')
  async registerTeam(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { teamId: string; groupName?: string },
  ) {
    return this.tournamentsService.registerTeam(user, id, body.teamId, body.groupName);
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post(':id/generate-fixtures')
  @ResponseMessage('Fixtures generated successfully.')
  async generateFixtures(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { mode?: 'LEAGUE' | 'KNOCKOUT' },
  ) {
    return this.tournamentsService.generateFixtures(user, id, body.mode ?? 'LEAGUE');
  }
}
