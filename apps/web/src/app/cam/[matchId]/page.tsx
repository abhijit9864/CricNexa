'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Camera, Mic, MicOff, Radio, RefreshCw, RotateCw, ShieldAlert, StopCircle, Wifi } from 'lucide-react';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { apiFetch } from '@/lib/api';
import { getLiveSocket } from '@/lib/socket';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

interface VerifyResponse {
  valid: boolean;
  matchId: string;
  matchTitle: string;
  teamAShort: string;
  teamBShort: string;
  tournamentName: string;
}

function MobileCameraInner() {
  const { matchId } = useParams<{ matchId: string }>();
  const searchParams = useSearchParams();
  const key = searchParams.get('key') || '';

  const [verifying, setVerifying] = useState(true);
  const [matchInfo, setMatchInfo] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [isLive, setIsLive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [micEnabled, setMicEnabled] = useState(true);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const rotationRef = useRef<0 | 90 | 180 | 270>(0);
  const [connectedViewers, setConnectedViewers] = useState(0);
  const [socketConnected, setSocketConnected] = useState(false);
  const [iceStatus, setIceStatus] = useState<string>('idle');
  const [relayActive, setRelayActive] = useState(false);
  const [insecureHttp, setInsecureHttp] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const relayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isLiveRef = useRef(false);

  const stopRelay = useCallback(() => {
    if (relayTimerRef.current) {
      clearInterval(relayTimerRef.current);
      relayTimerRef.current = null;
    }
    setRelayActive(false);
  }, []);

  const startRelay = useCallback(() => {
    if (relayTimerRef.current) return; // already running
    setRelayActive(true);
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    const canvas = canvasRef.current;
    const socket = getLiveSocket();

    // Smooth ~10 FPS adaptive fallback over existing HTTPS/WebSocket tunnel
    relayTimerRef.current = setInterval(() => {
      const video = videoRef.current;
      if (!isLiveRef.current || !video || video.readyState < 2 || video.videoWidth === 0) return;
      const deg = rotationRef.current;
      const swapped = deg === 90 || deg === 270;
      const srcW = swapped ? video.videoHeight : video.videoWidth;
      const srcH = swapped ? video.videoWidth : video.videoHeight;
      const targetW = srcW >= srcH ? 960 : 540;
      const targetH = Math.round((srcH / srcW) * targetW) || 540;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.translate(targetW / 2, targetH / 2);
      ctx.rotate((deg * Math.PI) / 180);
      if (swapped) {
        ctx.drawImage(video, -targetH / 2, -targetW / 2, targetH, targetW);
      } else {
        ctx.drawImage(video, -targetW / 2, -targetH / 2, targetW, targetH);
      }
      ctx.restore();
      const frame = canvas.toDataURL('image/jpeg', 0.62);
      socket.emit('camera:frame', { matchId, frame });
    }, 100);
  }, [matchId]);

  useEffect(() => {
    isLiveRef.current = isLive;
  }, [isLive]);

  useEffect(() => {
    rotationRef.current = rotation;
  }, [rotation]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
      if (window.location.protocol !== 'https:' && !isLocalhost) {
        setInsecureHttp(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!key) {
      setError('Missing camera link token. Please scan the QR code or copy the full link from Camera Studio.');
      setVerifying(false);
      return;
    }
    apiFetch<VerifyResponse>(`/streaming/${matchId}/mobile-link/verify?key=${encodeURIComponent(key)}`)
      .then((res) => {
        setMatchInfo(res.data ?? null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Invalid or expired camera link.');
      })
      .finally(() => setVerifying(false));
  }, [matchId, key]);

  const closeAllPeers = useCallback(() => {
    for (const pc of peersRef.current.values()) pc.close();
    peersRef.current.clear();
    setConnectedViewers(0);
  }, []);

  const stopBroadcast = useCallback(() => {
    stopRelay();
    closeAllPeers();
    setIsLive(false);
    isLiveRef.current = false;
    getLiveSocket().emit('camera:stop', { matchId });
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  }, [closeAllPeers, matchId, stopRelay]);

  useEffect(() => {
    const socket = getLiveSocket();
    setSocketConnected(socket.connected);

    const onConnect = () => {
      setSocketConnected(true);
      socket.emit('joinMatch', { matchId });
      if (isLiveRef.current) {
        socket.emit('camera:goLive', { matchId, label: 'Mobile Pitch Camera', token: key });
      }
    };
    const onDisconnect = () => setSocketConnected(false);

    if (socket.connected) {
      socket.emit('joinMatch', { matchId });
    }

    const createOfferForViewer = async (viewerSocketId: string) => {
      const media = streamRef.current;
      if (!media || !isLiveRef.current) return;

      const prev = peersRef.current.get(viewerSocketId);
      if (prev) prev.close();

      setIceStatus('offering');
      const pc = new RTCPeerConnection(RTC_CONFIG);
      peersRef.current.set(viewerSocketId, pc);
      pendingIceRef.current.set(viewerSocketId, []);
      media.getTracks().forEach((track) => pc.addTrack(track, media));

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('webrtc:ice', { targetSocketId: viewerSocketId, matchId, candidate: event.candidate });
        }
      };

      pc.oniceconnectionstatechange = () => {
        const st = pc.iceConnectionState;
        setIceStatus(st);
        if (st === 'connected' || st === 'completed') {
          stopRelay();
        } else if (st === 'disconnected' || st === 'failed') {
          startRelay();
        }
      };

      // Safety fallback: if WebRTC P2P hasn't connected within 3 seconds, start relay automatically
      setTimeout(() => {
        if (isLiveRef.current && pc.iceConnectionState !== 'connected' && pc.iceConnectionState !== 'completed') {
          startRelay();
        }
      }, 3000);

      pc.onconnectionstatechange = () => {
        let active = 0;
        for (const p of peersRef.current.values()) {
          if (p.connectionState === 'connected' || p.connectionState === 'connecting') active += 1;
        }
        setConnectedViewers(active);
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('webrtc:offer', { targetSocketId: viewerSocketId, matchId, sdp: offer });
    };

    const onViewerJoined = (payload: { matchId: string; viewerSocketId: string }) => {
      if (payload.matchId === matchId) createOfferForViewer(payload.viewerSocketId).catch(() => {});
    };
    const onAnswer = async (payload: { fromSocketId: string; matchId: string; sdp: RTCSessionDescriptionInit }) => {
      if (payload.matchId !== matchId) return;
      const pc = peersRef.current.get(payload.fromSocketId);
      if (pc && pc.signalingState !== 'stable') {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp)).catch(() => {});
        const queued = pendingIceRef.current.get(payload.fromSocketId) ?? [];
        for (const c of queued) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        pendingIceRef.current.set(payload.fromSocketId, []);
      }
    };
    const onIce = async (payload: { fromSocketId: string; matchId: string; candidate: RTCIceCandidateInit }) => {
      if (payload.matchId !== matchId) return;
      const pc = peersRef.current.get(payload.fromSocketId);
      if (!pc || !pc.remoteDescription) {
        const list = pendingIceRef.current.get(payload.fromSocketId) ?? [];
        list.push(payload.candidate);
        pendingIceRef.current.set(payload.fromSocketId, list);
        return;
      }
      await pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
    };
    const onReplaced = () => {
      stopBroadcast();
      setError('Another camera replaced this broadcast.');
    };
    const onCameraError = (payload: { message?: string }) => {
      setError(payload?.message || 'Camera broadcast rejected by server.');
      stopBroadcast();
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('viewer:joined', onViewerJoined);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice', onIce);
    socket.on('camera:replaced', onReplaced);
    socket.on('camera:error', onCameraError);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('viewer:joined', onViewerJoined);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice', onIce);
      socket.off('camera:replaced', onReplaced);
      socket.off('camera:error', onCameraError);
      stopRelay();
      closeAllPeers();
      if (isLiveRef.current) socket.emit('camera:stop', { matchId });
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, [matchId, key, closeAllPeers, stopBroadcast, startRelay, stopRelay]);

  const startCameraAndGoLive = async (nextFacing = facingMode) => {
    setError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Camera API unavailable. Please open this link over HTTPS in Chrome or Safari.');
        return;
      }
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());

      let media: MediaStream;
      try {
        media = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: nextFacing },
            aspectRatio: { ideal: 16 / 9 },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
          audio: true,
        });
      } catch {
        media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      media.getAudioTracks().forEach((t) => (t.enabled = micEnabled));
      streamRef.current = media;
      if (videoRef.current) {
        videoRef.current.srcObject = media;
        videoRef.current.play().catch(() => {});
      }

      setIsLive(true);
      isLiveRef.current = true;
      getLiveSocket().emit('camera:goLive', {
        matchId,
        label: 'Mobile Pitch Camera',
        token: key,
      });
      // Immediately warm relay fallback after 2.5s if direct WebRTC P2P isn't connected yet
      setTimeout(() => {
        if (isLiveRef.current && peersRef.current.size === 0) {
          startRelay();
        } else {
          const anyConnected = Array.from(peersRef.current.values()).some(
            (p) => p.iceConnectionState === 'connected' || p.iceConnectionState === 'completed',
          );
          if (isLiveRef.current && !anyConnected) startRelay();
        }
      }, 2500);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Please allow camera permission in your browser (${err.message}).`
          : 'Camera permission denied.',
      );
    }
  };

  const flipCamera = async () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (!isLive) return;
    try {
      const nextMedia = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: next }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: micEnabled,
      });
      const newVideoTrack = nextMedia.getVideoTracks()[0];
      for (const pc of peersRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && newVideoTrack) await sender.replaceTrack(newVideoTrack);
      }
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = nextMedia;
      if (videoRef.current) videoRef.current.srcObject = nextMedia;
    } catch {
      // Keep current track if flip fails
    }
  };

  const toggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => (t.enabled = next));
    }
  };

  return (
    <div className="min-h-screen bg-burgundy-deep text-white relative overflow-hidden flex flex-col">
      {/* Live Full-Screen Camera Video */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`fixed inset-0 w-full h-full object-contain bg-black z-0 ${isLive ? 'block' : 'hidden'}`}
      />

      {/* Top Overlay Header */}
      <div className="relative z-20 p-4 flex items-center justify-between gap-3 bg-gradient-to-b from-burgundy-deep/85 to-transparent">
        <div className="flex items-center gap-2.5">
          <CricNexaLogo variant="dark" size="sm" />
          {matchInfo && (
            <div className="leading-tight">
              <p className="text-[10px] uppercase tracking-widest text-rose font-bold">{matchInfo.tournamentName}</p>
              <p className="text-xs font-bold text-white">{matchInfo.teamAShort} vs {matchInfo.teamBShort}</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isLive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-[11px] font-bold">
              <Wifi className="h-3.5 w-3.5 text-rose" />
              {!socketConnected
                ? 'Server Reconnecting...'
                : connectedViewers > 0 && !relayActive
                  ? `HD P2P Live (${connectedViewers})`
                  : relayActive
                    ? 'Relay Live on TV'
                    : iceStatus !== 'idle'
                      ? `Connecting: ${iceStatus}`
                      : 'Waiting for TV Mode'}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
              isLive ? 'bg-crimson text-white' : 'bg-white/15 text-rose'
            }`}
          >
            {isLive && <span className="h-2 w-2 rounded-full bg-white animate-pulse-dot" />}
            {isLive ? 'LIVE' : 'READY'}
          </span>
        </div>
      </div>

      {/* Pre-Live / Error Center Screen */}
      {!isLive && (
        <div className="relative z-20 flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-burgundy/95 border border-rose/25 p-7 text-center shadow-elevated">
            {verifying ? (
              <div className="py-6">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-rose border-t-transparent mx-auto mb-3" />
                <p className="text-sm font-bold text-rose">Verifying camera link...</p>
              </div>
            ) : error ? (
              <div className="space-y-4">
                <ShieldAlert className="h-10 w-10 text-rose mx-auto" />
                <h1 className="text-xl font-display font-extrabold">Cannot Start Camera</h1>
                <p className="text-xs text-cream/80 leading-relaxed">{error}</p>
                {matchInfo && (
                  <button
                    onClick={() => startCameraAndGoLive()}
                    className="w-full rounded-2xl bg-crimson py-3.5 text-sm font-bold text-white"
                  >
                    Try Again
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="h-16 w-16 rounded-2xl bg-crimson text-white flex items-center justify-center mx-auto shadow-lg">
                  <Camera className="h-8 w-8" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-rose">
                    {matchInfo?.tournamentName}
                  </p>
                  <h1 className="text-2xl font-display font-extrabold mt-1">
                    {matchInfo?.matchTitle}
                  </h1>
                  <p className="text-xs text-cream/75 mt-2">
                    Tap below, allow camera permission, and hold your phone sideways (landscape). Video will appear automatically on the Big Screen TV Mode.
                  </p>
                </div>

                {insecureHttp && (
                  <div className="rounded-xl bg-crimson/25 border border-rose/40 px-3.5 py-2.5 text-[11px] text-left text-cream">
                    <strong>Note:</strong> Mobile browsers require <strong>https://</strong> for camera access. Open this link via HTTPS (or your deployed CricNexa domain).
                  </div>
                )}

                <button
                  onClick={() => startCameraAndGoLive()}
                  className="w-full rounded-2xl bg-crimson hover:bg-crimson-hover py-4 text-base font-extrabold text-white shadow-lg flex items-center justify-center gap-2 transition active:scale-[0.98]"
                >
                  <Radio className="h-5 w-5" /> Allow Camera &amp; Go Live
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Minimal Floating Live Controls */}
      {isLive && (
        <div className="relative z-20 mt-auto p-5 flex items-center justify-center gap-3 bg-gradient-to-t from-burgundy-deep/85 to-transparent">
          <button
            onClick={() => setRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
            className="h-12 px-4 rounded-full bg-white/15 backdrop-blur border border-white/25 text-xs font-bold inline-flex items-center gap-2"
          >
            <RotateCw className="h-4 w-4" /> {rotation}°
          </button>
          <button
            onClick={flipCamera}
            className="h-12 px-4 rounded-full bg-white/15 backdrop-blur border border-white/25 text-xs font-bold inline-flex items-center gap-2"
          >
            <RefreshCw className="h-4 w-4" /> {facingMode === 'environment' ? 'Rear' : 'Front'}
          </button>
          <button
            onClick={toggleMic}
            className={`h-12 px-4 rounded-full backdrop-blur border text-xs font-bold inline-flex items-center gap-2 ${
              micEnabled ? 'bg-white/15 border-white/25' : 'bg-crimson border-rose'
            }`}
          >
            {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            {micEnabled ? 'Mic On' : 'Muted'}
          </button>
          <button
            onClick={stopBroadcast}
            className="h-12 px-5 rounded-full bg-crimson border border-rose/60 text-xs font-extrabold inline-flex items-center gap-2 shadow-lg"
          >
            <StopCircle className="h-4 w-4" /> Stop Live
          </button>
        </div>
      )}
    </div>
  );
}

export default function MobileCameraPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-burgundy-deep" />}>
      <MobileCameraInner />
    </Suspense>
  );
}
