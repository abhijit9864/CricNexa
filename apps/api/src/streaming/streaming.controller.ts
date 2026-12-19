import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { CameraSourceType, RoleName, StreamStatus } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { CryptoService } from '../common/crypto.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { ScoringGateway } from '../scoring/scoring.gateway';
import { resolveStreamingProvider } from './streaming.provider';
import { AuthUser, CurrentUser, Public, ResponseMessage, Roles } from '../common/decorators';

@Controller('streaming')
export class StreamingController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly subscriptions: SubscriptionsService,
    private readonly gateway: ScoringGateway,
  ) {}

  @Public()
  @Get('provider-status')
  @ResponseMessage('Streaming provider configuration status retrieved.')
  getProviderStatus() {
    return resolveStreamingProvider().getStatus();
  }

  @Get(':matchId')
  @ResponseMessage('Camera studio state retrieved.')
  async getStudio(@CurrentUser() user: AuthUser, @Param('matchId') matchId: string) {
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, deletedAt: null },
      include: { teamA: true, teamB: true, tournament: true },
    });
    if (!match) throw new NotFoundException('Match not found.');

    const providerStatus = resolveStreamingProvider().getStatus();
    const { plan } = await this.subscriptions.getActivePlanForUser(user.id);

    let stream = await this.prisma.cameraStream.findUnique({
      where: { matchId },
      include: { sources: { orderBy: { createdAt: 'asc' } }, recordings: { orderBy: { createdAt: 'desc' } } },
    });

    if (!stream) {
      stream = await this.prisma.cameraStream.create({
        data: {
          matchId,
          provider: providerStatus.provider,
          status: providerStatus.configured ? StreamStatus.OFFLINE : StreamStatus.UNCONFIGURED,
        },
        include: { sources: true, recordings: true },
      });
    }

    return {
      match: { id: match.id, teamA: match.teamA.name, teamB: match.teamB.name, tournament: match.tournament.name, status: match.status },
      providerStatus,
      planCapabilities: {
        planCode: plan.code,
        planName: plan.name,
        maxSimultaneousCameras: plan.maxSimultaneousCameras,
        allowCameraSwitching: plan.allowCameraSwitching,
        allowHdStreaming: plan.allowHdStreaming,
        allowRecording: plan.allowRecording,
      },
      stream: {
        ...stream,
        sources: stream.sources.map((s) => ({
          id: s.id,
          label: s.label,
          type: s.type,
          isPrimary: s.isPrimary,
          status: s.status,
          rtmpIngestUrl: s.rtmpIngestUrl,
          hasStreamKey: Boolean(s.encryptedStreamKey),
          maskedStreamKey: s.encryptedStreamKey ? '••••••••••••' : null,
          resolution: s.resolution,
          bitrateKbps: s.bitrateKbps,
          playbackUrl: s.playbackUrl,
        })),
      },
    };
  }

  @Roles(RoleName.ORGANIZER, RoleName.SCORER, RoleName.SUPER_ADMIN)
  @Post(':matchId/sources')
  @ResponseMessage('Camera source registered.')
  async addSource(
    @CurrentUser() user: AuthUser,
    @Param('matchId') matchId: string,
    @Body() body: { label: string; type: CameraSourceType; resolution?: string; isPrimary?: boolean },
  ) {
    const provider = resolveStreamingProvider();
    const providerStatus = provider.getStatus();

    const stream = await this.prisma.cameraStream.upsert({
      where: { matchId },
      update: {},
      create: {
        matchId,
        provider: providerStatus.provider,
        status: providerStatus.configured ? StreamStatus.OFFLINE : StreamStatus.UNCONFIGURED,
      },
      include: { sources: true },
    });

    // Strict backend subscription quota check
    await this.subscriptions.assertCanUseCameras(user.id, stream.sources.length);

    const provisioned = await provider.provisionSource(matchId, body.label, body.type);
    const isPrimary = body.isPrimary || stream.sources.length === 0;

    if (isPrimary) {
      await this.prisma.cameraSource.updateMany({
        where: { cameraStreamId: stream.id },
        data: { isPrimary: false },
      });
    }

    const source = await this.prisma.cameraSource.create({
      data: {
        cameraStreamId: stream.id,
        label: body.label.trim(),
        type: body.type,
        isPrimary,
        status: providerStatus.configured ? StreamStatus.OFFLINE : StreamStatus.UNCONFIGURED,
        rtmpIngestUrl: provisioned.rtmpIngestUrl,
        encryptedStreamKey: provisioned.streamKey ? this.crypto.encrypt(provisioned.streamKey) : null,
        playbackUrl: provisioned.playbackUrl,
        resolution: body.resolution || '720p',
      },
    });

    if (isPrimary) {
      await this.prisma.cameraStream.update({
        where: { id: stream.id },
        data: { activeSourceId: source.id },
      });
    }

    this.gateway.emitStreamUpdate(matchId, { activeSourceId: isPrimary ? source.id : stream.activeSourceId });

    return {
      id: source.id,
      label: source.label,
      type: source.type,
      isPrimary: source.isPrimary,
      status: source.status,
      rtmpIngestUrl: source.rtmpIngestUrl,
      hasStreamKey: Boolean(source.encryptedStreamKey),
      providerConfigured: providerStatus.configured,
    };
  }

  @Roles(RoleName.ORGANIZER, RoleName.SCORER, RoleName.SUPER_ADMIN)
  @Patch(':matchId/sources/:sourceId/primary')
  @ResponseMessage('Active camera angle switched.')
  async switchPrimary(
    @CurrentUser() user: AuthUser,
    @Param('matchId') matchId: string,
    @Param('sourceId') sourceId: string,
  ) {
    const { plan } = await this.subscriptions.getActivePlanForUser(user.id);
    if (!plan.allowCameraSwitching) {
      throw new BadRequestException('Multi-camera angle switching requires the Premium plan.');
    }

    const stream = await this.prisma.cameraStream.findUnique({ where: { matchId } });
    if (!stream) throw new NotFoundException('Stream not found.');

    await this.prisma.$transaction([
      this.prisma.cameraSource.updateMany({ where: { cameraStreamId: stream.id }, data: { isPrimary: false } }),
      this.prisma.cameraSource.update({ where: { id: sourceId }, data: { isPrimary: true } }),
      this.prisma.cameraStream.update({ where: { id: stream.id }, data: { activeSourceId: sourceId } }),
    ]);

    this.gateway.emitStreamUpdate(matchId, { activeSourceId: sourceId });
    return { activeSourceId: sourceId };
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Delete(':matchId/sources/:sourceId')
  @ResponseMessage('Camera source removed.')
  async removeSource(@Param('matchId') matchId: string, @Param('sourceId') sourceId: string) {
    await this.prisma.cameraSource.delete({ where: { id: sourceId } });
    this.gateway.emitStreamUpdate(matchId, { removedSourceId: sourceId });
    return { removed: true };
  }
}
