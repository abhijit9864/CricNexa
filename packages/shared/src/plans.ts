import { PlanCode } from './enums';

export interface PlanLimits {
  maxActiveTournaments: number | null; // null = unlimited
  maxTeamsPerTournament: number | null;
  maxPlayersPerTeam: number | null;
  maxSimultaneousCameras: number;
  allowCameraSwitching: boolean;
  allowHdStreaming: boolean;
  allowRecording: boolean;
  allowReplays: boolean;
  allowHighlights: boolean;
  allowCustomBranding: boolean;
  allowAdvancedAnalytics: boolean;
  allowPrioritySupport: boolean;
}

export interface DefaultPlanConfig {
  code: PlanCode;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  annualPriceInr: number;
  limits: PlanLimits;
  features: string[];
  highlighted?: boolean;
}

export const DEFAULT_PLANS: DefaultPlanConfig[] = [
  {
    code: PlanCode.FREE,
    name: 'Free',
    tagline: 'For local friendly cups and community clubs getting started.',
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    limits: {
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
    },
    features: [
      '1 active tournament',
      'Up to 4 teams per tournament',
      'Up to 15 players per team',
      'Live ball-by-ball scoring',
      'Public live-score display & TV scoreboard',
      'Basic tournament statistics',
    ],
  },
  {
    code: PlanCode.PRO,
    name: 'Pro',
    tagline: 'For active organizers & academies streaming matches from one angle.',
    monthlyPriceInr: 199,
    annualPriceInr: 1990,
    highlighted: true,
    limits: {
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
    },
    features: [
      '5 active tournaments',
      'Up to 8 teams per tournament',
      'Up to 20 players per team',
      '1 simultaneous camera stream (WebRTC or RTMP)',
      'Advanced scorecards & match history',
      'Detailed batting & bowling statistics',
      'Standard video quality streaming',
    ],
  },
  {
    code: PlanCode.PREMIUM,
    name: 'Premium',
    tagline: 'For leagues & broadcasters delivering multi-camera HD productions.',
    monthlyPriceInr: 499,
    annualPriceInr: 4990,
    limits: {
      maxActiveTournaments: null,
      maxTeamsPerTournament: null,
      maxPlayersPerTeam: 30, // configurable by admin
      maxSimultaneousCameras: 6,
      allowCameraSwitching: true,
      allowHdStreaming: true,
      allowRecording: true,
      allowReplays: true,
      allowHighlights: true,
      allowCustomBranding: true,
      allowAdvancedAnalytics: true,
      allowPrioritySupport: true,
    },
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
];

export function isWithinLimit(currentCount: number, maxAllowed: number | null): boolean {
  if (maxAllowed === null || maxAllowed === undefined) return true;
  return currentCount < maxAllowed;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
