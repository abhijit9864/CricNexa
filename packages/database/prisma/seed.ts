import { PrismaClient, RoleName, PlanCode, TournamentFormat, TournamentStructure, TournamentVisibility, MatchStatus, PlayingRole, BattingStyle, BowlingStyle, ExtraType, WicketType, BillingCycle, SubscriptionStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding CricNexa database (development demo data)...');

  // 1. Roles
  const rolesData: { name: RoleName; description: string }[] = [
    { name: RoleName.SUPER_ADMIN, description: 'Full platform administration access' },
    { name: RoleName.ORGANIZER, description: 'Tournament organizer with dashboard & streaming access' },
    { name: RoleName.SCORER, description: 'Authorized live match scorer' },
    { name: RoleName.VIEWER, description: 'Public spectator and registered fan' },
  ];

  const roles: Record<RoleName, string> = {} as Record<RoleName, string>;
  for (const r of rolesData) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
    roles[r.name] = role.id;
  }

  // 2. Configurable Subscription Plans
  const freePlan = await prisma.subscriptionPlan.upsert({
    where: { code: PlanCode.FREE },
    update: {},
    create: {
      code: PlanCode.FREE,
      name: 'Free',
      tagline: 'For local friendly cups and community clubs getting started.',
      monthlyPriceInr: 0,
      annualPriceInr: 0,
      maxActiveTournaments: 1,
      maxTeamsPerTournament: 4,
      maxPlayersPerTeam: 15,
      maxSimultaneousCameras: 0,
      allowCameraSwitching: false,
      allowHdStreaming: false,
      allowRecording: false,
      allowReplays: false,
      allowHighlights: false,
      allowCustomBranding: false,
      allowAdvancedAnalytics: false,
      allowPrioritySupport: false,
      features: [
        '1 active tournament',
        'Up to 4 teams per tournament',
        'Up to 15 players per team',
        'Live ball-by-ball scoring',
        'Public live-score display & TV scoreboard',
        'Basic tournament statistics',
      ],
    },
  });

  const proPlan = await prisma.subscriptionPlan.upsert({
    where: { code: PlanCode.PRO },
    update: {},
    create: {
      code: PlanCode.PRO,
      name: 'Pro',
      tagline: 'For active organizers & academies streaming matches from one angle.',
      monthlyPriceInr: 199,
      annualPriceInr: 1990,
      maxActiveTournaments: 5,
      maxTeamsPerTournament: 8,
      maxPlayersPerTeam: 20,
      maxSimultaneousCameras: 1,
      allowCameraSwitching: false,
      allowHdStreaming: false,
      allowRecording: false,
      allowReplays: false,
      allowHighlights: false,
      allowCustomBranding: false,
      allowAdvancedAnalytics: true,
      allowPrioritySupport: false,
      features: [
        '5 active tournaments',
        'Up to 8 teams per tournament',
        'Up to 20 players per team',
        '1 simultaneous camera stream (WebRTC or RTMP)',
        'Advanced scorecards & match history',
        'Detailed batting & bowling statistics',
      ],
    },
  });

  const premiumPlan = await prisma.subscriptionPlan.upsert({
    where: { code: PlanCode.PREMIUM },
    update: {},
    create: {
      code: PlanCode.PREMIUM,
      name: 'Premium',
      tagline: 'For leagues & broadcasters delivering multi-camera HD productions.',
      monthlyPriceInr: 499,
      annualPriceInr: 4990,
      maxActiveTournaments: null,
      maxTeamsPerTournament: null,
      maxPlayersPerTeam: 30,
      maxSimultaneousCameras: 6,
      allowCameraSwitching: true,
      allowHdStreaming: true,
      allowRecording: true,
      allowReplays: true,
      allowHighlights: true,
      allowCustomBranding: true,
      allowAdvancedAnalytics: true,
      allowPrioritySupport: true,
      features: [
        'Unlimited active tournaments',
        'Unlimited teams per tournament',
        'Configurable player limits',
        'Multi-camera live streaming & angle switching',
        'HD streaming where supported',
        'Match recording, replays & highlights',
        'Custom tournament branding & analytics',
        'Priority organizer support',
      ],
    },
  });

  // 3. Default Users (development demo credentials — change before production!)
  const passwordHash = await bcrypt.hash('CricNexa@2026', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@cricnexa.in' },
    update: {},
    create: {
      email: 'admin@cricnexa.in',
      phone: '+919000000001',
      passwordHash,
      fullName: 'CricNexa Admin',
      roleId: roles[RoleName.SUPER_ADMIN],
      isEmailVerified: true,
      isPhoneVerified: true,
    },
  });

  const organizer = await prisma.user.upsert({
    where: { email: 'organizer@cricnexa.in' },
    update: {},
    create: {
      email: 'organizer@cricnexa.in',
      phone: '+919820012345',
      passwordHash,
      fullName: 'Rajesh Kulkarni',
      roleId: roles[RoleName.ORGANIZER],
      isEmailVerified: true,
      isPhoneVerified: true,
      organizerProfile: {
        create: {
          organizationName: 'Deccan Premier Cricket Association (Demo)',
          city: 'Pune',
          state: 'Maharashtra',
          bio: 'Organizing grassroots T20 and 40-over leather-ball tournaments across Maharashtra.',
          verified: true,
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: 'scorer@cricnexa.in' },
    update: {},
    create: {
      email: 'scorer@cricnexa.in',
      phone: '+919820054321',
      passwordHash,
      fullName: 'Sneha Joshi',
      roleId: roles[RoleName.SCORER],
      isEmailVerified: true,
    },
  });

  // Active Demo Subscriptions
  const existingOrgSub = await prisma.subscription.findFirst({ where: { userId: organizer.id } });
  if (!existingOrgSub) {
    await prisma.subscription.create({
      data: {
        userId: organizer.id,
        planId: proPlan.id,
        billingCycle: BillingCycle.MONTHLY,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  }

  const existingAdminSub = await prisma.subscription.findFirst({ where: { userId: admin.id } });
  if (!existingAdminSub) {
    await prisma.subscription.create({
      data: {
        userId: admin.id,
        planId: premiumPlan.id,
        billingCycle: BillingCycle.ANNUAL,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });
  }

  // 4. Platform Settings
  await prisma.platformSetting.upsert({
    where: { key: 'gst_percentage' },
    update: {},
    create: { key: 'gst_percentage', value: 18, description: 'GST % applied on paid Indian SaaS invoices' },
  });
  await prisma.platformSetting.upsert({
    where: { key: 'streaming_retention_days' },
    update: {},
    create: { key: 'streaming_retention_days', value: 30, description: 'Default recording retention period in days' },
  });
  await prisma.platformSetting.upsert({
    where: { key: 'maintenance_mode' },
    update: {},
    create: { key: 'maintenance_mode', value: false, description: 'Toggle platform-wide maintenance notice' },
  });

  // 5. Demo Tournament (clearly marked isDemo: true)
  const tournament = await prisma.tournament.upsert({
    where: { slug: 'pune-premier-cup-2026-demo' },
    update: {},
    create: {
      organizerId: organizer.id,
      name: 'Pune Premier Cup 2026 [Demo]',
      slug: 'pune-premier-cup-2026-demo',
      description: 'Sample T20 league showcasing CricNexa live scoring, points tables, and tournament controls.',
      location: 'Deccan Gymkhana Ground, Pune',
      city: 'Pune',
      state: 'Maharashtra',
      startDate: new Date('2026-12-15T09:00:00Z'),
      endDate: new Date('2026-12-28T18:00:00Z'),
      format: TournamentFormat.T20,
      structure: TournamentStructure.LEAGUE_KNOCKOUT,
      oversPerInnings: 20,
      maxTeams: 8,
      visibility: TournamentVisibility.PUBLIC,
      isDemo: true,
    },
  });

  // Demo Teams
  const teamSpecs = [
    { name: 'Shivajinagar Royals', shortName: 'SVR', city: 'Pune', captainName: 'Rohan Deshmukh' },
    { name: 'Kothrud Strikers', shortName: 'KTS', city: 'Pune', captainName: 'Aarav Patil' },
    { name: 'Baner Chargers', shortName: 'BNC', city: 'Pune', captainName: 'Vikram Nair' },
    { name: 'Aundh Warriors', shortName: 'AUW', city: 'Pune', captainName: 'Siddharth Iyer' },
  ];

  const teams = [];
  for (const spec of teamSpecs) {
    let team = await prisma.team.findFirst({ where: { name: spec.name, ownerId: organizer.id } });
    if (!team) {
      team = await prisma.team.create({
        data: {
          ownerId: organizer.id,
          ...spec,
          isDemo: true,
        },
      });
    }
    teams.push(team);
    await prisma.tournamentRegistration.upsert({
      where: { tournamentId_teamId: { tournamentId: tournament.id, teamId: team.id } },
      update: {},
      create: {
        tournamentId: tournament.id,
        teamId: team.id,
        groupName: 'Group A',
      },
    });
  }

  // Demo Players for Team 0 & Team 1
  const rosterA = [
    { fullName: 'Rohan Deshmukh', playingRole: PlayingRole.BATTER, battingStyle: BattingStyle.RIGHT_HAND, bowlingStyle: BowlingStyle.NONE, jerseyNumber: 7, isCaptain: true },
    { fullName: 'Omkar Shinde', playingRole: PlayingRole.WICKET_KEEPER, battingStyle: BattingStyle.LEFT_HAND, bowlingStyle: BowlingStyle.NONE, jerseyNumber: 18 },
    { fullName: 'Karan Gaikwad', playingRole: PlayingRole.ALL_ROUNDER, battingStyle: BattingStyle.RIGHT_HAND, bowlingStyle: BowlingStyle.RIGHT_ARM_MEDIUM, jerseyNumber: 45 },
    { fullName: 'Pranav Joshi', playingRole: PlayingRole.BOWLER, battingStyle: BattingStyle.RIGHT_HAND, bowlingStyle: BowlingStyle.RIGHT_ARM_FAST, jerseyNumber: 93 },
    { fullName: 'Nikhil Kale', playingRole: PlayingRole.BOWLER, battingStyle: BattingStyle.LEFT_HAND, bowlingStyle: BowlingStyle.LEFT_ARM_ORTHODOX, jerseyNumber: 8 },
  ];
  const rosterB = [
    { fullName: 'Aarav Patil', playingRole: PlayingRole.BATTER, battingStyle: BattingStyle.RIGHT_HAND, bowlingStyle: BowlingStyle.RIGHT_ARM_OFF_SPIN, jerseyNumber: 10, isCaptain: true },
    { fullName: 'Harsh Vardhan', playingRole: PlayingRole.ALL_ROUNDER, battingStyle: BattingStyle.LEFT_HAND, bowlingStyle: BowlingStyle.LEFT_ARM_MEDIUM, jerseyNumber: 12 },
    { fullName: 'Tejas More', playingRole: PlayingRole.WICKET_KEEPER, battingStyle: BattingStyle.RIGHT_HAND, bowlingStyle: BowlingStyle.NONE, jerseyNumber: 23 },
    { fullName: 'Sagar Sawant', playingRole: PlayingRole.BOWLER, battingStyle: BattingStyle.RIGHT_HAND, bowlingStyle: BowlingStyle.RIGHT_ARM_LEG_SPIN, jerseyNumber: 63 },
    { fullName: 'Yash Bhosale', playingRole: PlayingRole.BOWLER, battingStyle: BattingStyle.RIGHT_HAND, bowlingStyle: BowlingStyle.RIGHT_ARM_FAST, jerseyNumber: 24 },
  ];

  const playersA = [];
  for (const p of rosterA) {
    let player = await prisma.player.findFirst({ where: { fullName: p.fullName, isDemo: true } });
    if (!player) {
      player = await prisma.player.create({
        data: {
          ownerId: organizer.id,
          fullName: p.fullName,
          playingRole: p.playingRole,
          battingStyle: p.battingStyle,
          bowlingStyle: p.bowlingStyle,
          jerseyNumber: p.jerseyNumber,
          city: 'Pune',
          isDemo: true,
        },
      });
    } else if (!player.ownerId) {
      player = await prisma.player.update({
        where: { id: player.id },
        data: { ownerId: organizer.id },
      });
    }
    playersA.push(player);
    await prisma.teamPlayer.upsert({
      where: { teamId_playerId: { teamId: teams[0].id, playerId: player.id } },
      update: {},
      create: { teamId: teams[0].id, playerId: player.id, jerseyNumber: p.jerseyNumber, isCaptain: Boolean(p.isCaptain) },
    });
  }

  const playersB = [];
  for (const p of rosterB) {
    let player = await prisma.player.findFirst({ where: { fullName: p.fullName, isDemo: true } });
    if (!player) {
      player = await prisma.player.create({
        data: {
          ownerId: organizer.id,
          fullName: p.fullName,
          playingRole: p.playingRole,
          battingStyle: p.battingStyle,
          bowlingStyle: p.bowlingStyle,
          jerseyNumber: p.jerseyNumber,
          city: 'Pune',
          isDemo: true,
        },
      });
    } else if (!player.ownerId) {
      player = await prisma.player.update({
        where: { id: player.id },
        data: { ownerId: organizer.id },
      });
    }
    playersB.push(player);
    await prisma.teamPlayer.upsert({
      where: { teamId_playerId: { teamId: teams[1].id, playerId: player.id } },
      update: {},
      create: { teamId: teams[1].id, playerId: player.id, jerseyNumber: p.jerseyNumber, isCaptain: Boolean(p.isCaptain) },
    });
  }

  // Demo Match with Sample Deliveries (clearly flagged isDemo: true)
  let sampleMatch = await prisma.match.findFirst({
    where: { tournamentId: tournament.id, matchNumber: 1, isDemo: true },
  });

  if (!sampleMatch) {
    sampleMatch = await prisma.match.create({
      data: {
        tournamentId: tournament.id,
        matchNumber: 1,
        roundName: 'League Stage',
        teamAId: teams[0].id,
        teamBId: teams[1].id,
        venue: 'Deccan Gymkhana Ground 1, Pune',
        scheduledAt: new Date(),
        format: TournamentFormat.T20,
        oversPerInnings: 20,
        status: MatchStatus.LIVE,
        tossWinnerId: teams[0].id,
        tossDecision: 'BAT',
        startedAt: new Date(),
        isPublic: true,
        isDemo: true,
      },
    });

    const innings = await prisma.innings.create({
      data: {
        matchId: sampleMatch.id,
        inningsNumber: 1,
        battingTeamId: teams[0].id,
        bowlingTeamId: teams[1].id,
        oversLimit: 20,
        totalRuns: 15,
        totalWickets: 0,
        legalBalls: 6,
        extrasWides: 1,
        openingStrikerId: playersA[0].id,
        openingNonStrikerId: playersA[1].id,
        openingBowlerId: playersB[4].id,
        currentStrikerId: playersA[0].id,
        currentNonStrikerId: playersA[1].id,
        currentBowlerId: playersB[4].id,
      },
    });

    const demoBalls = [
      { seq: 1, bat: playersA[0].id, non: playersA[1].id, runs: 4, extra: 0, type: ExtraType.NONE, over: 0, ball: 1, text: 'FOUR! Driven cleanly through extra cover by Rohan Deshmukh.' },
      { seq: 2, bat: playersA[0].id, non: playersA[1].id, runs: 1, extra: 0, type: ExtraType.NONE, over: 0, ball: 2, text: 'Pushed to mid-on for a quick single.' },
      { seq: 3, bat: playersA[1].id, non: playersA[0].id, runs: 0, extra: 1, type: ExtraType.WIDE, over: 0, ball: 2, text: 'Wide down the leg side from Yash Bhosale.' },
      { seq: 4, bat: playersA[1].id, non: playersA[0].id, runs: 6, extra: 0, type: ExtraType.NONE, over: 0, ball: 3, text: 'SIX! High over long-on! Massive strike by Omkar Shinde.' },
      { seq: 5, bat: playersA[1].id, non: playersA[0].id, runs: 0, extra: 0, type: ExtraType.NONE, over: 0, ball: 4, text: 'Good length dot ball, defended solidly.' },
      { seq: 6, bat: playersA[1].id, non: playersA[0].id, runs: 2, extra: 0, type: ExtraType.NONE, over: 0, ball: 5, text: 'Flicked wide of fine leg for a brisk brace.' },
      { seq: 7, bat: playersA[1].id, non: playersA[0].id, runs: 1, extra: 0, type: ExtraType.NONE, over: 0, ball: 6, text: 'Single to deep square leg to finish the over.' },
    ];

    for (const d of demoBalls) {
      const created = await prisma.delivery.create({
        data: {
          inningsId: innings.id,
          sequenceNumber: d.seq,
          overNumber: d.over,
          ballInOver: d.ball,
          batsmanId: d.bat,
          nonStrikerId: d.non,
          bowlerId: playersB[4].id,
          runsOffBat: d.runs,
          extraRuns: d.extra,
          extraType: d.type,
          penaltyRuns: 0,
          isWicket: false,
          wicketType: WicketType.NONE,
          commentaryText: d.text,
          scoredById: organizer.id,
        },
      });
      await prisma.commentary.create({
        data: {
          matchId: sampleMatch.id,
          inningsId: innings.id,
          deliveryId: created.id,
          overBall: `${d.over}.${d.ball}`,
          text: d.text,
          isEvent: d.runs === 4 || d.runs === 6,
          eventTag: d.runs === 4 ? 'FOUR' : d.runs === 6 ? 'SIX' : null,
        },
      });
    }

    await prisma.battingScore.createMany({
      data: [
        { inningsId: innings.id, playerId: playersA[0].id, battingOrder: 1, runs: 5, balls: 2, fours: 1, sixes: 0, strikeRate: 250 },
        { inningsId: innings.id, playerId: playersA[1].id, battingOrder: 2, runs: 9, balls: 4, fours: 0, sixes: 1, strikeRate: 225 },
      ],
    });
    await prisma.bowlingScore.create({
      data: { inningsId: innings.id, playerId: playersB[4].id, legalBalls: 6, overs: '1.0', maidens: 0, runsConceded: 15, wickets: 0, wides: 1, noBalls: 0, economy: 15 },
    });
    await prisma.partnership.create({
      data: { inningsId: innings.id, wicketNumber: 1, batterOneId: playersA[0].id, batterTwoId: playersA[1].id, runs: 15, balls: 6, isCurrent: true },
    });

    // Upcoming scheduled match
    await prisma.match.create({
      data: {
        tournamentId: tournament.id,
        matchNumber: 2,
        roundName: 'League Stage',
        teamAId: teams[2].id,
        teamBId: teams[3].id,
        venue: 'Deccan Gymkhana Ground 2, Pune',
        scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        format: TournamentFormat.T20,
        oversPerInnings: 20,
        status: MatchStatus.SCHEDULED,
        isPublic: true,
        isDemo: true,
      },
    });
  }

  // Notification sample
  const notifCount = await prisma.notification.count({ where: { userId: organizer.id } });
  if (notifCount === 0) {
    await prisma.notification.create({
      data: {
        userId: organizer.id,
        type: 'TOURNAMENT_UPDATE',
        title: 'Welcome to CricNexa',
        message: 'Demo tournament "Pune Premier Cup 2026 [Demo]" is ready for testing live scoring and TV scoreboards.',
        linkUrl: `/tournaments/${tournament.id}`,
      },
    });
  }

  console.log('Seed completed!');
  console.log(`  Free Plan ID:    ${freePlan.id}`);
  console.log(`  Pro Plan ID:     ${proPlan.id}`);
  console.log(`  Premium Plan ID: ${premiumPlan.id}`);
  console.log('  Demo Logins (password: CricNexa@2026):');
  console.log('    Super Admin: admin@cricnexa.in');
  console.log('    Organizer:   organizer@cricnexa.in (Pro Plan)');
  console.log('    Scorer:      scorer@cricnexa.in');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
