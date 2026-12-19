export const UserRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ORGANIZER: 'ORGANIZER',
  SCORER: 'SCORER',
  VIEWER: 'VIEWER',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const TournamentFormat = {
  T10: 'T10',
  T20: 'T20',
  OVERS_30: 'OVERS_30',
  OVERS_40: 'OVERS_40',
  OVERS_50: 'OVERS_50',
  CUSTOM: 'CUSTOM',
} as const;
export type TournamentFormat = (typeof TournamentFormat)[keyof typeof TournamentFormat];

export const TournamentStructure = {
  LEAGUE: 'LEAGUE',
  KNOCKOUT: 'KNOCKOUT',
  LEAGUE_KNOCKOUT: 'LEAGUE_KNOCKOUT',
} as const;
export type TournamentStructure = (typeof TournamentStructure)[keyof typeof TournamentStructure];

export const TournamentVisibility = {
  PUBLIC: 'PUBLIC',
  PRIVATE: 'PRIVATE',
  UNLISTED: 'UNLISTED',
} as const;
export type TournamentVisibility = (typeof TournamentVisibility)[keyof typeof TournamentVisibility];

export const RegistrationStatus = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
  INVITE_ONLY: 'INVITE_ONLY',
} as const;
export type RegistrationStatus = (typeof RegistrationStatus)[keyof typeof RegistrationStatus];

export const MatchStatus = {
  SCHEDULED: 'SCHEDULED',
  TOSS_DONE: 'TOSS_DONE',
  LIVE: 'LIVE',
  INNINGS_BREAK: 'INNINGS_BREAK',
  COMPLETED: 'COMPLETED',
  ABANDONED: 'ABANDONED',
  CANCELLED: 'CANCELLED',
} as const;
export type MatchStatus = (typeof MatchStatus)[keyof typeof MatchStatus];

export const PlayingRole = {
  BATTER: 'BATTER',
  BOWLER: 'BOWLER',
  ALL_ROUNDER: 'ALL_ROUNDER',
  WICKET_KEEPER: 'WICKET_KEEPER',
} as const;
export type PlayingRole = (typeof PlayingRole)[keyof typeof PlayingRole];

export const BattingStyle = {
  RIGHT_HAND: 'RIGHT_HAND',
  LEFT_HAND: 'LEFT_HAND',
} as const;
export type BattingStyle = (typeof BattingStyle)[keyof typeof BattingStyle];

export const BowlingStyle = {
  RIGHT_ARM_FAST: 'RIGHT_ARM_FAST',
  RIGHT_ARM_MEDIUM: 'RIGHT_ARM_MEDIUM',
  RIGHT_ARM_OFF_SPIN: 'RIGHT_ARM_OFF_SPIN',
  RIGHT_ARM_LEG_SPIN: 'RIGHT_ARM_LEG_SPIN',
  LEFT_ARM_FAST: 'LEFT_ARM_FAST',
  LEFT_ARM_MEDIUM: 'LEFT_ARM_MEDIUM',
  LEFT_ARM_ORTHODOX: 'LEFT_ARM_ORTHODOX',
  LEFT_ARM_CHINAMAN: 'LEFT_ARM_CHINAMAN',
  NONE: 'NONE',
} as const;
export type BowlingStyle = (typeof BowlingStyle)[keyof typeof BowlingStyle];

export const ExtraType = {
  NONE: 'NONE',
  WIDE: 'WIDE',
  NO_BALL: 'NO_BALL',
  BYE: 'BYE',
  LEG_BYE: 'LEG_BYE',
  PENALTY: 'PENALTY',
} as const;
export type ExtraType = (typeof ExtraType)[keyof typeof ExtraType];

export const WicketType = {
  NONE: 'NONE',
  BOWLED: 'BOWLED',
  CAUGHT: 'CAUGHT',
  LBW: 'LBW',
  RUN_OUT: 'RUN_OUT',
  STUMPED: 'STUMPED',
  HIT_WICKET: 'HIT_WICKET',
  RETIRED_HURT: 'RETIRED_HURT',
  RETIRED_OUT: 'RETIRED_OUT',
  OBSTRUCTING_FIELD: 'OBSTRUCTING_FIELD',
} as const;
export type WicketType = (typeof WicketType)[keyof typeof WicketType];

export const PlanCode = {
  FREE: 'FREE',
  PRO: 'PRO',
  PREMIUM: 'PREMIUM',
} as const;
export type PlanCode = (typeof PlanCode)[keyof typeof PlanCode];

export const BillingCycle = {
  MONTHLY: 'MONTHLY',
  ANNUAL: 'ANNUAL',
} as const;
export type BillingCycle = (typeof BillingCycle)[keyof typeof BillingCycle];

export const SubscriptionStatus = {
  ACTIVE: 'ACTIVE',
  PAST_DUE: 'PAST_DUE',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
  TRIALING: 'TRIALING',
} as const;
export type SubscriptionStatus = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

export const PaymentStatus = {
  CREATED: 'CREATED',
  AUTHORIZED: 'AUTHORIZED',
  CAPTURED: 'CAPTURED',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const CameraSourceType = {
  MOBILE_WEBRTC: 'MOBILE_WEBRTC',
  PRO_RTMP: 'PRO_RTMP',
} as const;
export type CameraSourceType = (typeof CameraSourceType)[keyof typeof CameraSourceType];

export const StreamStatus = {
  OFFLINE: 'OFFLINE',
  CONNECTING: 'CONNECTING',
  LIVE: 'LIVE',
  ENDED: 'ENDED',
  ERROR: 'ERROR',
  UNCONFIGURED: 'UNCONFIGURED',
} as const;
export type StreamStatus = (typeof StreamStatus)[keyof typeof StreamStatus];

export const FORMAT_OVERS_MAP: Record<string, number> = {
  T10: 10,
  T20: 20,
  OVERS_30: 30,
  OVERS_40: 40,
  OVERS_50: 50,
  CUSTOM: 20,
};
