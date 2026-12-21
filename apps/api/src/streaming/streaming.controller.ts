import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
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

  private signCameraToken(matchId: string, expiresAtMs: number): string {
    const secret = process.env.JWT_ACCESS_SECRET || 'cricnexa-dev-access-secret-min-32-chars';
    const payload = `${matchId}.${expiresAtMs}`;
    const sig = this.crypto.hmacSha256(payload, secret).slice(0, 32);
    return `${expiresAtMs}.${sig}`;
  }

  private verifyCameraToken(matchId: string, token?: string): boolean {
    if (!token) return false;
    const [expStr, sig] = token.split('.');
    const expiresAtMs = Number(expStr);
    if (!expiresAtMs || !sig || Date.now() > expiresAtMs) return false;
    const secret = process.env.JWT_ACCESS_SECRET || 'cricnexa-dev-access-secret-min-32-chars';
    const expected = this.crypto.hmacSha256(`${matchId}.${expiresAtMs}`, secret).slice(0, 32);
    return this.crypto.timingSafeEqual(expected, sig);
  }

  /**
   * Generates a secure 12-hour shareable mobile camera link for a match.
   * Phone opens `/cam/[matchId]?key=<token>` with NO login required.
   */
  @Roles(RoleName.ORGANIZER, RoleName.SCORER, RoleName.SUPER_ADMIN)
  @Post(':matchId/mobile-link')
  @ResponseMessage('Mobile camera link generated.')
  async generateMobileLink(@CurrentUser() user: AuthUser, @Param('matchId') matchId: string) {
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, deletedAt: null },
      include: { teamA: true, teamB: true, tournament: true },
    });
    if (!match) throw new NotFoundException('Match not found.');

    const { plan } = await this.subscriptions.getActivePlanForUser(user.id);
    if (plan.maxSimultaneousCameras <= 0 && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Mobile camera streaming requires the Pro (₹199/mo) or Premium plan.',
      );
    }

    const expiresAtMs = Date.now() + 12 * 60 * 60 * 1000; // 12 hours
    const token = this.signCameraToken(matchId, expiresAtMs);
    const path = `/cam/${matchId}?key=${encodeURIComponent(token)}`;

    return {
      matchId,
      token,
      path,
      expiresAt: new Date(expiresAtMs).toISOString(),
      matchTitle: `${match.teamA.name} vs ${match.teamB.name}`,
      tournamentName: match.tournament.name,
    };
  }

  /**
   * Public verification endpoint called by the mobile phone when opening `/cam/[matchId]?key=...`.
   */
  @Public()
  @Get(':matchId/mobile-link/verify')
  @ResponseMessage('Mobile camera link verified.')
  async verifyMobileLink(@Param('matchId') matchId: string, @Query('key') key?: string) {
    const valid = this.verifyCameraToken(matchId, key);
    if (!valid) {
      throw new ForbiddenException('This mobile camera link is invalid or has expired. Generate a new link from Camera Studio.');
    }
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, deletedAt: null },
      include: { teamA: { select: { name: true, shortName: true } }, teamB: { select: { name: true, shortName: true } }, tournament: { select: { name: true } } },
    });
    if (!match) throw new NotFoundException('Match not found.');
    return {
      valid: true,
      matchId: match.id,
      matchTitle: `${match.teamA.name} vs ${match.teamB.name}`,
      teamAShort: match.teamA.shortName,
      teamBShort: match.teamB.shortName,
      tournamentName: match.tournament.name,
    };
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
