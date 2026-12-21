'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { Maximize2, Minimize2, MonitorUp, RotateCw, Video, VideoOff, Volume2, VolumeX } from 'lucide-react';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { BallChip, MatchSnapshot } from '@/components/scoring/types';
import { apiFetch } from '@/lib/api';
import { getLiveSocket } from '@/lib/socket';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export default function TvScoreboardPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [layout, setLayout] = useState<'broadcast' | 'stadium' | 'cream'>('broadcast');
  const [eventFlash, setEventFlash] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Live Video Overlay State (from WebRTC Camera Phone OR Laptop Screen Capture / scrcpy)
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  const [cameraOnline, setCameraOnline] = useState(false);
  const [cameraLabel, setCameraLabel] = useState<string | null>(null);
  const [hasVideoStream, setHasVideoStream] = useState(false);
  const [relayFrame, setRelayFrame] = useState<string | null>(null);
  const [rtcState, setRtcState] = useState<string>('idle');
  const [screenCaptureActive, setScreenCaptureActive] = useState(false);
  const [showVideoLayer, setShowVideoLayer] = useState(true);
  const [videoFit, setVideoFit] = useState<'contain' | 'cover'>('contain');
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [muted, setMuted] = useState(true);

  const attachStream = useCallback((stream: MediaStream | null) => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      if (stream) {
        videoRef.current.play().catch(() => {});
      }
    }
    setHasVideoStream(Boolean(stream));
  }, []);

  const stopScreenCapture = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setScreenCaptureActive(false);
    if (!cameraOnline) attachStream(null);
  }, [attachStream, cameraOnline]);

  const startScreenCapture = async () => {
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: true,
      });
      // Disconnect any active P2P camera preview locally while capturing screen
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      screenStreamRef.current = displayStream;
      setScreenCaptureActive(true);
      setShowVideoLayer(true);
      attachStream(displayStream);

      const [videoTrack] = displayStream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => {
          screenStreamRef.current = null;
          setScreenCaptureActive(false);
          attachStream(null);
        };
      }
    } catch {
      // User cancelled picker — stay on current view
    }
  };

  useEffect(() => {
    apiFetch<MatchSnapshot>(`/scoring/${matchId}`)
      .then((res) => setSnapshot(res.data ?? null))
      .catch(() => {});

    const socket = getLiveSocket();
    const join = () => socket.emit('joinMatch', { matchId });
    if (socket.connected) join();
    socket.on('connect', join);

    const onScoreUpdated = (payload: { matchId: string; snapshot: MatchSnapshot; eventTag?: string | null }) => {
      if (payload.matchId === matchId && payload.snapshot) {
        setSnapshot(payload.snapshot);
        if (payload.eventTag && ['FOUR', 'SIX', 'WICKET'].includes(payload.eventTag)) {
          setEventFlash(payload.eventTag);
          setTimeout(() => setEventFlash(null), 2600);
        }
      }
    };

    const onCameraStatus = (payload: {
      matchId: string;
      isLive: boolean;
      label: string | null;
      broadcasterSocketId: string | null;
    }) => {
      if (payload.matchId !== matchId) return;
      setCameraOnline(payload.isLive);
      setCameraLabel(payload.label);
      if (payload.isLive && !screenStreamRef.current) {
        socket.emit('viewer:requestStream', { matchId });
      } else if (!payload.isLive) {
        setRelayFrame(null);
        setRtcState('idle');
        if (pcRef.current) {
          pcRef.current.close();
          pcRef.current = null;
        }
        if (!screenStreamRef.current) {
          attachStream(null);
        }
      }
    };

    const onOffer = async (payload: { fromSocketId: string; matchId: string; sdp: RTCSessionDescriptionInit }) => {
      if (payload.matchId !== matchId || screenStreamRef.current) return;
      if (pcRef.current) pcRef.current.close();
      pendingIceRef.current = [];
      remoteStreamRef.current = new MediaStream();
      setRtcState('negotiating');

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      pc.ontrack = (event) => {
        const stream = event.streams?.[0] ?? (() => {
          const rs = remoteStreamRef.current ?? new MediaStream();
          rs.addTrack(event.track);
          remoteStreamRef.current = rs;
          return rs;
        })();
        setShowVideoLayer(true);
        attachStream(stream);
      };

      pc.oniceconnectionstatechange = () => {
        setRtcState(pc.iceConnectionState);
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('webrtc:ice', {
            targetSocketId: payload.fromSocketId,
            matchId,
            candidate: event.candidate,
          });
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
      for (const c of pendingIceRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      }
      pendingIceRef.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc:answer', {
        targetSocketId: payload.fromSocketId,
        matchId,
        sdp: answer,
      });
    };

    const onIce = async (payload: { fromSocketId: string; matchId: string; candidate: RTCIceCandidateInit }) => {
      if (payload.matchId !== matchId) return;
      if (!pcRef.current || !pcRef.current.remoteDescription) {
        pendingIceRef.current.push(payload.candidate);
        return;
      }
      await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
    };

    const onCameraFrame = (payload: { matchId: string; frame: string }) => {
      if (payload.matchId !== matchId || screenStreamRef.current) return;
      setRelayFrame(payload.frame);
    };

    socket.on('scoreUpdated', onScoreUpdated);
    socket.on('camera:status', onCameraStatus);
    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:ice', onIce);
    socket.on('camera:frame', onCameraFrame);

    return () => {
      socket.off('connect', join);
      socket.off('scoreUpdated', onScoreUpdated);
      socket.off('camera:status', onCameraStatus);
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:ice', onIce);
      socket.off('camera:frame', onCameraFrame);
      socket.emit('leaveMatch', { matchId });
      if (pcRef.current) pcRef.current.close();
      if (screenStreamRef.current) screenStreamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, [matchId, attachStream]);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const active = snapshot?.activeInnings;
  const isLight = layout === 'cream';
  const webrtcConnected = hasVideoStream && (rtcState === 'connected' || rtcState === 'completed' || screenCaptureActive);
  const usingRelay = Boolean(relayFrame) && !webrtcConnected && !screenCaptureActive;
  const liveVideoMode = (webrtcConnected || usingRelay) && showVideoLayer;

  const strikerRow = active?.batting.find((b) => b.playerId === active.currentStrikerId);
  const nonStrikerRow = active?.batting.find((b) => b.playerId === active.currentNonStrikerId);
  const currentBatters = [
    ...(strikerRow ? [{ ...strikerRow, onStrike: true }] : []),
    ...(nonStrikerRow && nonStrikerRow.playerId !== strikerRow?.playerId
      ? [{ ...nonStrikerRow, onStrike: false }]
      : []),
  ];
  const bowlerRow = active?.bowling.find((bw) => bw.playerId === active.currentBowlerId);

  const isRotated = rotation === 90 || rotation === 270;
  const mediaContainerClass = isRotated
    ? `fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[100vh] h-[100vw] z-0 ${videoFit === 'contain' ? 'object-contain' : 'object-cover'}`
    : `fixed inset-0 w-full h-full z-0 ${videoFit === 'contain' ? 'object-contain' : 'object-cover'}`;
  const mediaTransformStyle: React.CSSProperties = {
    transform: isRotated
      ? `translate(-50%, -50%) rotate(${rotation}deg)`
      : rotation === 180
        ? 'rotate(180deg)'
        : undefined,
  };

  return (
    <div
      className={`min-h-screen flex flex-col justify-between relative overflow-hidden transition-colors ${
        liveVideoMode
          ? 'bg-black text-white p-0'
          : isLight
            ? 'bg-cream text-burgundy p-6 sm:p-10'
            : layout === 'stadium'
              ? 'bg-charcoal text-cream p-6 sm:p-10'
              : 'bg-burgundy text-cream p-6 sm:p-10'
      }`}
    >
      {/* Hidden-when-inactive / Full-screen Live Video Background Layer */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        style={mediaTransformStyle}
        className={`${mediaContainerClass} bg-black ${webrtcConnected && showVideoLayer ? 'block' : 'hidden'}`}
      />
      {/* Automatic Firewall-Bypass Live Relay Image Layer */}
      {usingRelay && showVideoLayer && relayFrame && (
        <img
          src={relayFrame}
          alt="Live Camera Feed"
          style={mediaTransformStyle}
          className={`${mediaContainerClass} bg-black`}
        />
      )}
      {liveVideoMode && (
        <div className="fixed inset-0 z-0 pointer-events-none bg-gradient-to-t from-burgundy-deep/80 via-transparent to-burgundy-deep/40" />
      )}

      {/* Subtle Boundary / Wicket Animation Flash */}
      {eventFlash && (
        <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-crimson/20 backdrop-blur-[2px]">
          <div className="rounded-3xl bg-crimson text-cream px-14 py-8 shadow-elevated animate-score-pop border-2 border-cream">
            <p className="font-display text-6xl sm:text-8xl font-bold tracking-wider">{eventFlash}!</p>
          </div>
        </div>
      )}

      {/* Top Broadcast Strip */}
      <div className={`relative z-20 flex items-center justify-between gap-4 ${liveVideoMode ? 'p-5 sm:p-6' : ''}`}>
        <div className="flex items-center gap-3.5">
          <div className={liveVideoMode ? 'inline-flex items-center gap-3 rounded-2xl bg-burgundy/85 backdrop-blur-md border border-white/15 px-4 py-2 shadow-lg' : 'flex items-center gap-4'}>
            <CricNexaLogo variant={isLight && !liveVideoMode ? 'light' : 'dark'} size="sm" />
            {cameraOnline && !liveVideoMode && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse-dot" />
                {rtcState === 'failed'
                  ? 'Switching to Relay...'
                  : `Connecting Camera (${rtcState})`}
              </span>
            )}
            {liveVideoMode && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse-dot" />
                LIVE
              </span>
            )}
            {snapshot && (
              <div className="hidden sm:block border-l border-current/20 pl-3.5">
                <p className="text-[10px] uppercase tracking-[0.18em] opacity-75">
                  {snapshot.match.tournament.name}
                  {liveVideoMode && (screenCaptureActive ? ' · Screen/scrcpy' : cameraLabel ? ` · ${cameraLabel}` : '')}
                </p>
                <p className="text-xs sm:text-sm font-bold">{snapshot.match.teamA.name} vs {snapshot.match.teamB.name}</p>
              </div>
            )}
          </div>
        </div>

        {/* Discreet Corner Controls */}
        <div className="flex items-center gap-2 opacity-65 hover:opacity-100 transition">
          <button
            onClick={screenCaptureActive ? stopScreenCapture : startScreenCapture}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border inline-flex items-center gap-1.5 ${
              screenCaptureActive
                ? 'bg-crimson text-white border-crimson'
                : liveVideoMode
                  ? 'bg-burgundy/80 text-white border-white/25'
                  : 'border-current/25'
            }`}
            title="Capture laptop window (e.g. scrcpy Android USB camera)"
          >
            <MonitorUp className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{screenCaptureActive ? 'Stop Screen' : 'Capture / scrcpy'}</span>
          </button>

          {(hasVideoStream || Boolean(relayFrame)) && (
            <>
              <button
                onClick={() => setRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
                className="px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border border-white/25 bg-burgundy/80 text-white inline-flex items-center gap-1"
                title="Rotate camera feed 90° (fix portrait-locked phone)"
              >
                <RotateCw className="h-3.5 w-3.5" /> {rotation}°
              </button>
              <button
                onClick={() => setVideoFit((f) => (f === 'contain' ? 'cover' : 'contain'))}
                className="px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border border-white/25 bg-burgundy/80 text-white"
                title={videoFit === 'contain' ? 'Fill screen (may crop edges)' : 'Fit full camera frame (no zoom)'}
              >
                {videoFit === 'contain' ? 'Fit' : 'Fill'}
              </button>
              <button
                onClick={() => setMuted((m) => !m)}
                className="p-2 rounded-full border border-white/25 bg-burgundy/80 text-white"
                title={muted ? 'Unmute audio' : 'Mute audio'}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                onClick={() => setShowVideoLayer((v) => !v)}
                className="p-2 rounded-full border border-white/25 bg-burgundy/80 text-white"
                title={showVideoLayer ? 'Switch to Score-Only View' : 'Show Live Video'}
              >
                {showVideoLayer ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
              </button>
            </>
          )}

          {!liveVideoMode &&
            (['broadcast', 'stadium', 'cream'] as const).map((preset) => (
              <button
                key={preset}
                onClick={() => setLayout(preset)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                  layout === preset ? 'bg-crimson text-cream border-crimson' : 'border-current/25'
                }`}
              >
                {preset}
              </button>
            ))}

          <button
            onClick={toggleFullscreen}
            className={`p-2 rounded-full border ${liveVideoMode ? 'border-white/25 bg-burgundy/80 text-white' : 'border-current/25'}`}
            title="Toggle Fullscreen (HDMI / TV)"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────
          MODE A: LIVE VIDEO + REAL-CRICKET TV LOWER-THIRD SCORE BAR
         ─────────────────────────────────────────────────────────────────── */}
      {liveVideoMode && active ? (
        <div className="relative z-20 mt-auto p-4 sm:p-6">
          <div className="max-w-7xl mx-auto rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.45)] border border-rose/30">
            {/* Optional Chase / Result Thin Top Ribbon */}
            {(snapshot?.match.resultText || active.targetRuns) && (
              <div className="bg-crimson text-white px-5 py-1.5 flex items-center justify-between text-xs sm:text-sm font-bold tracking-wide">
                <span>
                  {snapshot?.match.resultText
                    ? snapshot.match.resultText
                    : `TARGET ${active.targetRuns} · NEED ${active.runsRemaining} RUNS FROM ${active.ballsRemaining} BALLS`}
                </span>
                {active.requiredRunRate !== null && !snapshot?.match.resultText && (
                  <span>RRR {active.requiredRunRate.toFixed(2)}</span>
                )}
              </div>
            )}

            {/* Main Lower-Third Strip (4 Broadcast Columns) */}
            <div className="bg-burgundy/95 backdrop-blur-md text-cream grid grid-cols-1 lg:grid-cols-12 items-stretch divide-y lg:divide-y-0 lg:divide-x divide-white/15">
              {/* 1. Team Score Box */}
              <div className="lg:col-span-3 bg-burgundy-deep px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-rose">
                    {active.battingTeam.shortName} · INN {active.inningsNumber}
                  </p>
                  <div className="flex items-baseline gap-2.5 mt-0.5">
                    <span className="font-display text-4xl font-extrabold leading-none text-white">
                      {active.totalRuns}/{active.totalWickets}
                    </span>
                    <span className="text-sm font-bold text-rose">{active.overs} ov</span>
                  </div>
                </div>
                <div className="text-right text-[11px] font-bold text-white/80">
                  <p className="text-rose">CRR</p>
                  <p className="text-sm text-white">{active.runRate.toFixed(2)}</p>
                </div>
              </div>

              {/* 2. Active Batsmen */}
              <div className="lg:col-span-4 px-5 py-3 flex flex-col justify-center gap-1">
                {currentBatters.length === 0 ? (
                  <p className="text-xs opacity-70">Waiting for batters...</p>
                ) : (
                  currentBatters.map((b) => (
                    <div key={b.playerId} className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-bold flex items-center gap-1.5 truncate">
                        {b.onStrike && <span className="h-2 w-2 rounded-full bg-rose shrink-0 animate-pulse-dot" />}
                        <span className="truncate">{b.playerName}{b.onStrike ? '*' : ''}</span>
                      </span>
                      <span className="font-display font-extrabold whitespace-nowrap">
                        {b.runs} <span className="text-xs font-normal text-rose">({b.balls})</span>
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* 3. Current Bowler */}
              <div className="lg:col-span-2 px-5 py-3 flex flex-col justify-center">
                <p className="text-[10px] font-bold uppercase tracking-widest text-rose">Bowling</p>
                {bowlerRow ? (
                  <>
                    <p className="text-sm font-bold truncate mt-0.5">{bowlerRow.playerName}</p>
                    <p className="text-xs font-bold text-white/85">
                      {bowlerRow.wickets}-{bowlerRow.runsConceded}{' '}
                      <span className="text-rose">({bowlerRow.overs})</span>
                    </p>
                  </>
                ) : (
                  <p className="text-xs opacity-70">—</p>
                )}
              </div>

              {/* 4. This Over Ball Chips */}
              <div className="lg:col-span-3 px-5 py-3 flex items-center justify-between lg:justify-end gap-3 overflow-x-auto">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-rose shrink-0">
                  This Over
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {active.lastSixBalls.map((b) => (
                    <BallChip key={b.deliveryId} ball={b} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ───────────────────────────────────────────────────────────────────
           MODE B: SCORE-ONLY FULL-SCREEN TV BOARD (when no camera is live)
           ─────────────────────────────────────────────────────────────────── */
        <>
          <div className="my-auto py-8 relative z-10">
            {!snapshot || !active ? (
              <div className="text-center">
                <p className="font-display text-4xl font-bold opacity-80">Waiting for Live Match Feed</p>
                <p className="text-sm opacity-60 mt-2">
                  Scores update automatically the moment the scorer records a ball.
                </p>
              </div>
            ) : (
              <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                <div className="lg:col-span-6">
                  <p className={`text-lg sm:text-2xl font-bold uppercase tracking-[0.18em] mb-2 ${isLight ? 'text-crimson' : 'text-rose'}`}>
                    {active.battingTeam.name} · Innings {active.inningsNumber}
                  </p>
                  <div className="flex items-baseline flex-wrap gap-6">
                    <span className="font-display font-extrabold leading-none text-[5.5rem] sm:text-[8.5rem] xl:text-[10.5rem] tracking-tighter">
                      {active.totalRuns}/{active.totalWickets}
                    </span>
                    <div className="space-y-1.5">
                      <p className={`text-3xl sm:text-4xl xl:text-5xl font-display font-bold ${isLight ? 'text-crimson' : 'text-rose'}`}>
                        {active.overs}{' '}
                        <span className="text-xl sm:text-2xl font-normal opacity-80">/ {active.oversLimit} ov</span>
                      </p>
                      <p className="text-lg sm:text-2xl font-bold opacity-85">
                        CRR {active.runRate.toFixed(2)}
                        {active.requiredRunRate !== null && ` · RRR ${active.requiredRunRate.toFixed(2)}`}
                      </p>
                    </div>
                  </div>
                  {active.targetRuns && !snapshot.match.resultText && (
                    <p className={`mt-4 text-xl sm:text-2xl font-display font-bold ${isLight ? 'text-crimson' : 'text-rose'}`}>
                      Target {active.targetRuns} — Need {active.runsRemaining} runs from {active.ballsRemaining} balls
                    </p>
                  )}
                  {snapshot.match.resultText && (
                    <p className={`mt-4 text-2xl sm:text-3xl font-display font-bold ${isLight ? 'text-crimson' : 'text-rose'}`}>
                      {snapshot.match.resultText}
                    </p>
                  )}
                </div>

                <div className="lg:col-span-6">
                  <div
                    className={`rounded-3xl border p-5 sm:p-7 backdrop-blur-sm ${
                      isLight
                        ? 'bg-white border-cream-border shadow-elevated'
                        : 'bg-white/5 border-white/15 shadow-elevated'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <p className={`text-xs font-bold uppercase tracking-[0.2em] ${isLight ? 'text-crimson' : 'text-rose'}`}>
                        At The Crease
                      </p>
                      {active.currentPartnership && (
                        <span className={`text-xs font-bold px-3 py-1 rounded-full ${isLight ? 'bg-cream-sand text-burgundy' : 'bg-white/10 text-cream'}`}>
                          P&apos;ship: {active.currentPartnership.runs} ({active.currentPartnership.balls})
                        </span>
                      )}
                    </div>

                    {currentBatters.length === 0 ? (
                      <p className="text-sm opacity-70 py-4">Waiting for opening batters...</p>
                    ) : (
                      <table className="w-full text-left">
                        <thead>
                          <tr
                            className={`text-[11px] sm:text-xs font-bold uppercase tracking-widest border-b ${
                              isLight ? 'border-cream-border text-charcoal-light' : 'border-white/15 text-rose/80'
                            }`}
                          >
                            <th className="pb-3 pr-3">Batsman</th>
                            <th className="pb-3 px-2 text-right">R</th>
                            <th className="pb-3 px-2 text-right">B</th>
                            <th className="pb-3 px-2 text-right">4s</th>
                            <th className="pb-3 px-2 text-right">6s</th>
                            <th className="pb-3 pl-2 text-right">SR</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${isLight ? 'divide-cream-border/70' : 'divide-white/10'}`}>
                          {currentBatters.map((b) => (
                            <tr key={b.playerId}>
                              <td className="py-4 pr-3">
                                <div className="flex items-center gap-2">
                                  {b.onStrike && (
                                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 animate-pulse-dot ${isLight ? 'bg-crimson' : 'bg-rose'}`} />
                                  )}
                                  <span className="font-display text-lg sm:text-2xl font-extrabold truncate">
                                    {b.playerName}{b.onStrike ? ' *' : ''}
                                  </span>
                                </div>
                              </td>
                              <td className={`py-4 px-2 text-right font-display text-2xl sm:text-3xl font-extrabold ${isLight ? 'text-crimson' : 'text-cream'}`}>
                                {b.runs}
                              </td>
                              <td className="py-4 px-2 text-right font-display text-lg sm:text-xl font-bold opacity-80">{b.balls}</td>
                              <td className="py-4 px-2 text-right font-display text-lg sm:text-xl font-bold opacity-85">{b.fours}</td>
                              <td className="py-4 px-2 text-right font-display text-lg sm:text-xl font-bold opacity-85">{b.sixes}</td>
                              <td className={`py-4 pl-2 text-right font-display text-lg sm:text-xl font-bold ${isLight ? 'text-burgundy' : 'text-rose'}`}>
                                {b.strikeRate.toFixed(1)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {bowlerRow && (
                      <div
                        className={`mt-4 pt-4 border-t flex items-center justify-between gap-4 text-sm sm:text-base ${
                          isLight ? 'border-cream-border' : 'border-white/15'
                        }`}
                      >
                        <div>
                          <span className={`text-[11px] font-bold uppercase tracking-widest block ${isLight ? 'text-charcoal-light' : 'text-rose/80'}`}>
                            Current Bowler
                          </span>
                          <span className="font-display font-bold text-base sm:text-lg">{bowlerRow.playerName}</span>
                        </div>
                        <div className="text-right font-display font-bold text-base sm:text-lg">
                          <span>{bowlerRow.wickets}-{bowlerRow.runsConceded}</span>
                          <span className="opacity-70 text-sm ml-2">({bowlerRow.overs} ov · Econ {bowlerRow.economy.toFixed(1)})</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {active && (
            <div
              className={`relative z-10 rounded-3xl border px-6 py-4 flex items-center justify-center sm:justify-between gap-4 flex-wrap ${
                isLight ? 'bg-white border-cream-border' : 'bg-cream/10 border-cream/15'
              }`}
            >
              <span className={`text-xs sm:text-sm font-bold uppercase tracking-[0.22em] shrink-0 ${isLight ? 'text-crimson' : 'text-rose'}`}>
                This Over
              </span>
              <div className="flex items-center gap-3 overflow-x-auto py-0.5">
                {active.lastSixBalls.length === 0 ? (
                  <span className="text-sm opacity-65">No deliveries bowled yet</span>
                ) : (
                  active.lastSixBalls.map((b) => <BallChip key={b.deliveryId} ball={b} size="lg" />)
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
