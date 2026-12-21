'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  Lock,
  Mic,
  MicOff,
  QrCode,
  Radio,
  RefreshCw,
  Smartphone,
  Tv,
  Wifi,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { getLiveSocket } from '@/lib/socket';

interface StudioPayload {
  match: { id: string; teamA: string; teamB: string; tournament: string; status: string };
  planCapabilities: {
    planCode: string;
    planName: string;
    maxSimultaneousCameras: number;
    allowCameraSwitching: boolean;
    allowHdStreaming: boolean;
    allowRecording: boolean;
  };
}

interface MobileLinkData {
  matchId: string;
  token: string;
  path: string;
  expiresAt: string;
  matchTitle: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export default function CameraStudioPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const [studio, setStudio] = useState<StudioPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Mobile Camera Link + QR state
  const [mobileLink, setMobileLink] = useState<MobileLinkData | null>(null);
  const [linkLoading, setLinkLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [baseUrlOverride, setBaseUrlOverride] = useState('');
  const [remoteCameraLive, setRemoteCameraLive] = useState(false);

  // Laptop webcam fallback state
  const [label, setLabel] = useState('Laptop Camera');
  const [micEnabled, setMicEnabled] = useState(true);
  const [previewActive, setPreviewActive] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const isLiveRef = useRef(false);

  useEffect(() => {
    isLiveRef.current = isLive;
    if (typeof window !== 'undefined') {
      setBaseUrlOverride(window.location.origin);
    }
  }, [isLive]);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<StudioPayload>(`/streaming/${matchId}`);
      setStudio(res.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load camera studio.');
    }
  }, [matchId]);

  const generateLink = useCallback(async () => {
    setLinkLoading(true);
    setError(null);
    try {
      const res = await apiFetch<MobileLinkData>(`/streaming/${matchId}/mobile-link`, {
        method: 'POST',
      });
      setMobileLink(res.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate mobile camera link.');
    } finally {
      setLinkLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    load();
  }, [load]);

  const canStream = Boolean(studio && studio.planCapabilities.maxSimultaneousCameras > 0);

  // Auto-generate shareable link once Pro/Premium plan loads
  useEffect(() => {
    if (canStream && !mobileLink && !linkLoading) {
      generateLink();
    }
  }, [canStream, mobileLink, linkLoading, generateLink]);

  useEffect(() => {
    const socket = getLiveSocket();
    socket.emit('joinMatch', { matchId });

    const onCameraStatus = (payload: { matchId: string; isLive: boolean }) => {
      if (payload.matchId === matchId) {
        setRemoteCameraLive(payload.isLive);
      }
    };
    const onViewerJoined = async (payload: { matchId: string; viewerSocketId: string }) => {
      if (payload.matchId !== matchId || !streamRef.current || !isLiveRef.current) return;
      const pc = new RTCPeerConnection(RTC_CONFIG);
      peersRef.current.set(payload.viewerSocketId, pc);
      streamRef.current.getTracks().forEach((t) => pc.addTrack(t, streamRef.current!));
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          socket.emit('webrtc:ice', { targetSocketId: payload.viewerSocketId, matchId, candidate: e.candidate });
        }
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('webrtc:offer', { targetSocketId: payload.viewerSocketId, matchId, sdp: offer });
    };
    const onAnswer = async (payload: { fromSocketId: string; matchId: string; sdp: RTCSessionDescriptionInit }) => {
      const pc = peersRef.current.get(payload.fromSocketId);
      if (pc && pc.signalingState !== 'stable') {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp)).catch(() => {});
      }
    };
    const onIce = async (payload: { fromSocketId: string; matchId: string; candidate: RTCIceCandidateInit }) => {
      const pc = peersRef.current.get(payload.fromSocketId);
      if (pc) await pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
    };

    socket.on('camera:status', onCameraStatus);
    socket.on('viewer:joined', onViewerJoined);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice', onIce);

    return () => {
      socket.off('camera:status', onCameraStatus);
      socket.off('viewer:joined', onViewerJoined);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice', onIce);
      for (const pc of peersRef.current.values()) pc.close();
      peersRef.current.clear();
      if (isLiveRef.current) socket.emit('camera:stop', { matchId });
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, [matchId]);

  const fullMobileUrl = mobileLink
    ? `${(baseUrlOverride || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000')).replace(/\/$/, '')}${mobileLink.path}`
    : '';

  const copyLink = async () => {
    if (!fullMobileUrl) return;
    try {
      await navigator.clipboard.writeText(fullMobileUrl);
      setCopied(true);
      setNotice('Mobile camera link copied! Open it on your phone (via HTTPS) and tap Allow Camera.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const startLocalPreview = async () => {
    setError(null);
    try {
      let media: MediaStream;
      try {
        media = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch {
        media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      media.getAudioTracks().forEach((t) => (t.enabled = micEnabled));
      streamRef.current = media;
      setPreviewActive(true);
      if (videoRef.current) videoRef.current.srcObject = media;
      return media;
    } catch (err) {
      setError(
        err instanceof Error
          ? `No webcam found on this PC (${err.message}). Use the Mobile Camera Link / QR Code above instead!`
          : 'No camera found on this device.',
      );
      return null;
    }
  };

  const goLiveLaptop = async () => {
    let media = streamRef.current;
    if (!media) {
      media = await startLocalPreview();
      if (!media) return;
    }
    setIsLive(true);
    isLiveRef.current = true;
    getLiveSocket().emit('camera:goLive', { matchId, label });
    setNotice('Laptop webcam is LIVE on TV Mode!');
  };

  const stopLaptop = () => {
    for (const pc of peersRef.current.values()) pc.close();
    peersRef.current.clear();
    setIsLive(false);
    isLiveRef.current = false;
    getLiveSocket().emit('camera:stop', { matchId });
  };

  return (
    <DashboardShell
      title="Camera Studio"
      subtitle={studio ? `${studio.match.teamA} vs ${studio.match.teamB} · ${studio.match.tournament}` : 'Broadcast Control'}
      actions={
        <div className="flex items-center gap-2">
          <Link href={`/scoreboard/${matchId}`} target="_blank">
            <Button size="sm" variant="primary">
              <Tv className="h-3.5 w-3.5" /> Open TV Mode <ExternalLink className="h-3 w-3" />
            </Button>
          </Link>
          <Link href={`/scoring/${matchId}`}>
            <Button size="sm" variant="outline">
              <Radio className="h-3.5 w-3.5" /> Scoring
            </Button>
          </Link>
        </div>
      }
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}
      {notice && <div className="mb-4"><AlertBanner message={notice} /></div>}

      {studio && (
        <div className="space-y-6">
          {/* Plan Status Strip */}
          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-burgundy text-cream border-burgundy">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="rose">{studio.planCapabilities.planName} Plan</Badge>
                <span className="text-xs text-cream/85 inline-flex items-center gap-1.5">
                  <Wifi className="h-3.5 w-3.5 text-rose" />
                  {canStream
                    ? 'Open the Mobile Camera Link on your phone → Live video appears directly on TV Mode!'
                    : 'Upgrade to Pro (₹199/mo) to generate Mobile Camera Links & broadcast to TV Mode'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {remoteCameraLive && <Badge variant="live">CAMERA LIVE</Badge>}
              {!canStream && (
                <Link href="/subscriptions">
                  <Button variant="cream" size="sm">
                    <Lock className="h-3.5 w-3.5" /> Upgrade to Pro (₹199)
                  </Button>
                </Link>
              )}
            </div>
          </Card>

          {/* MAIN FEATURE: Shareable Mobile Camera Link + QR Code */}
          {canStream && (
            <Card className="p-6 border-2 border-rose/60 shadow-elevated">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="h-9 w-9 rounded-xl bg-burgundy text-white flex items-center justify-center shrink-0">
                      <Smartphone className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold text-burgundy">
                        Mobile Camera Link (No App, No Login Needed)
                      </h2>
                      <p className="text-xs text-charcoal-muted">
                        Scan the QR code or send this link to your ground phone. Tap <strong>Allow Camera &amp; Go Live</strong> and the video instantly shows on <strong>TV Mode</strong> with the live score bar.
                      </p>
                    </div>
                  </div>

                  {mobileLink && (
                    <>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          readOnly
                          value={fullMobileUrl}
                          className="cn-input font-mono text-xs bg-cream-card"
                          onFocus={(e) => e.target.select()}
                        />
                        <Button size="sm" onClick={copyLink} className="shrink-0">
                          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          {copied ? 'Copied!' : 'Copy Link'}
                        </Button>
                        <Button size="sm" variant="outline" loading={linkLoading} onClick={generateLink} className="shrink-0">
                          <RefreshCw className="h-3.5 w-3.5" /> New Link
                        </Button>
                      </div>

                      <div className="rounded-xl bg-cream-card border border-cream-border px-4 py-3 text-xs text-charcoal-muted space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <label className="font-bold text-burgundy shrink-0">Phone Domain / HTTPS URL:</label>
                          <input
                            value={baseUrlOverride}
                            onChange={(e) => setBaseUrlOverride(e.target.value)}
                            placeholder="https://your-tunnel.trycloudflare.com"
                            className="cn-input py-1.5 text-xs font-mono"
                          />
                        </div>
                        <p className="text-[11px] text-charcoal-light">
                          Mobile browsers require <strong>https://</strong> for camera permission. On your live domain this works automatically. For local testing on your phone, run{' '}
                          <code className="text-burgundy bg-white px-1.5 py-0.5 rounded border border-cream-border">
                            npx cloudflared tunnel --url http://localhost:3000
                          </code>{' '}
                          and paste that HTTPS URL above.
                        </p>
                      </div>
                    </>
                  )}
                </div>

                {/* Real Offline SVG QR Code */}
                <div className="lg:col-span-4 flex flex-col items-center justify-center rounded-2xl border border-cream-border bg-white p-5">
                  {fullMobileUrl ? (
                    <>
                      <QRCodeSVG
                        value={fullMobileUrl}
                        size={172}
                        fgColor="#421C27"
                        bgColor="#FFFFFF"
                        level="M"
                      />
                      <p className="mt-3 text-xs font-bold text-burgundy flex items-center gap-1.5">
                        <QrCode className="h-3.5 w-3.5 text-crimson" /> Scan with Phone Camera
                      </p>
                      <p className="text-[11px] text-charcoal-light mt-0.5">Valid for 12 hours · This match only</p>
                    </>
                  ) : (
                    <div className="h-44 flex items-center justify-center text-xs text-charcoal-muted">
                      Generating QR code...
                    </div>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* Optional: Use This Laptop's Webcam Directly */}
          <Card className="p-5">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <h2 className="text-sm font-bold text-burgundy flex items-center gap-2">
                <Camera className="h-4 w-4 text-crimson" /> Optional: Use This Device&apos;s Own Webcam
              </h2>
              <Badge variant={isLive ? 'live' : previewActive ? 'burgundy' : 'muted'}>
                {isLive ? 'LIVE' : previewActive ? 'PREVIEW' : 'OFFLINE'}
              </Badge>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              <div className="lg:col-span-5 aspect-video rounded-xl bg-charcoal overflow-hidden flex items-center justify-center">
                <video ref={videoRef} autoPlay playsInline muted className={`h-full w-full object-cover ${previewActive ? 'block' : 'hidden'}`} />
                {!previewActive && (
                  <p className="text-xs text-cream/65 px-4 text-center">
                    Only needed if this laptop has a built-in/USB webcam.
                  </p>
                )}
              </div>
              <div className="lg:col-span-7 space-y-3">
                <input
                  className="cn-input text-xs max-w-xs"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Laptop Camera"
                />
                <div className="flex flex-wrap gap-2">
                  {!isLive ? (
                    <Button size="sm" onClick={goLiveLaptop} disabled={!canStream}>
                      <Radio className="h-3.5 w-3.5" /> Go Live (Webcam)
                    </Button>
                  ) : (
                    <Button size="sm" variant="danger" onClick={stopLaptop}>
                      Stop Webcam
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setMicEnabled((m) => !m)}>
                    {micEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                    {micEnabled ? 'Mic On' : 'Muted'}
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
