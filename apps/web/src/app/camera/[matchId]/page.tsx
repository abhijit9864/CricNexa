'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Camera, Lock, Mic, MonitorPlay, Plus, Radio, Trash2, VideoOff } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

interface StudioPayload {
  match: { id: string; teamA: string; teamB: string; tournament: string; status: string };
  providerStatus: {
    provider: string;
    configured: boolean;
    supportsWebRtc: boolean;
    supportsRtmp: boolean;
    supportsHls: boolean;
    setupInstructions: string[];
  };
  planCapabilities: {
    planCode: string;
    planName: string;
    maxSimultaneousCameras: number;
    allowCameraSwitching: boolean;
    allowHdStreaming: boolean;
    allowRecording: boolean;
  };
  stream: {
    id: string;
    status: string;
    activeSourceId?: string | null;
    sources: Array<{
      id: string;
      label: string;
      type: 'MOBILE_WEBRTC' | 'PRO_RTMP';
      isPrimary: boolean;
      status: string;
      rtmpIngestUrl?: string | null;
      hasStreamKey: boolean;
      maskedStreamKey?: string | null;
      resolution?: string | null;
    }>;
  };
}

export default function CameraStudioPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const [studio, setStudio] = useState<StudioPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [label, setLabel] = useState('Main Pitch Camera');
  const [sourceType, setSourceType] = useState<'MOBILE_WEBRTC' | 'PRO_RTMP'>('MOBILE_WEBRTC');
  const [resolution, setResolution] = useState('720p');

  // Local browser preview state (never pretends to broadcast without a provider!)
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [streamObj, setStreamObj] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [previewActive, setPreviewActive] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<StudioPayload>(`/streaming/${matchId}`);
      setStudio(res.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load camera studio.');
    }
  }, [matchId]);

  useEffect(() => {
    load();
    return () => {
      if (streamObj) streamObj.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const startLocalPreview = async () => {
    setError(null);
    try {
      if (streamObj) streamObj.getTracks().forEach((t) => t.stop());
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode },
        audio: true,
      });
      setStreamObj(media);
      setPreviewActive(true);
      if (videoRef.current) videoRef.current.srcObject = media;
    } catch (err) {
      setError(err instanceof Error ? `Camera permission denied or unavailable: ${err.message}` : 'Camera access failed.');
    }
  };

  const stopLocalPreview = () => {
    if (streamObj) streamObj.getTracks().forEach((t) => t.stop());
    setStreamObj(null);
    setPreviewActive(false);
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const addSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/streaming/${matchId}/sources`, {
        method: 'POST',
        body: JSON.stringify({ label, type: sourceType, resolution }),
      });
      setNotice('Camera source registered successfully.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not register camera source.');
    }
  };

  const switchPrimary = async (sourceId: string) => {
    setError(null);
    try {
      await apiFetch(`/streaming/${matchId}/sources/${sourceId}/primary`, { method: 'PATCH' });
      setNotice('Primary camera angle switched.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not switch camera.');
    }
  };

  const removeSource = async (sourceId: string) => {
    try {
      await apiFetch(`/streaming/${matchId}/sources/${sourceId}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove source.');
    }
  };

  return (
    <DashboardShell
      title="Camera Studio"
      subtitle={studio ? `${studio.match.teamA} vs ${studio.match.teamB} · ${studio.match.tournament}` : 'Broadcast Control'}
      actions={
        <Link href={`/scoring/${matchId}`}>
          <Button size="sm" variant="outline"><Radio className="h-3.5 w-3.5" /> Scoring Desk</Button>
        </Link>
      }
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}
      {notice && <div className="mb-4"><AlertBanner message={notice} /></div>}

      {studio && (
        <div className="space-y-6">
          {/* Honest Provider Configuration Banner */}
          {!studio.providerStatus.configured && (
            <div className="rounded-2xl border border-rose bg-cream-sand/80 p-5">
              <div className="flex items-start gap-3">
                <VideoOff className="h-5 w-5 text-crimson shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-burgundy">Streaming Provider Not Configured (Honest Setup Mode)</h3>
                  <p className="text-sm text-charcoal-muted mt-1">
                    No managed streaming credentials are currently set. Browser camera preview works on your device, but live WebRTC/RTMP/HLS broadcasting to spectators is disabled until configured. CricNexa never fakes a live video feed.
                  </p>
                  <ol className="list-decimal list-inside text-xs text-charcoal-muted mt-3 space-y-1">
                    {studio.providerStatus.setupInstructions.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* Plan Enforcement Banner */}
          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-burgundy text-cream border-burgundy">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="rose">{studio.planCapabilities.planName} Plan</Badge>
                <span className="text-xs text-cream/80">
                  Max Cameras: <strong>{studio.planCapabilities.maxSimultaneousCameras}</strong> · Angle Switching:{' '}
                  <strong>{studio.planCapabilities.allowCameraSwitching ? 'Enabled' : 'Premium Only'}</strong>
                </span>
              </div>
              <p className="text-xs text-cream/75 mt-1">
                Camera access limits are enforced strictly on the backend API.
              </p>
            </div>
            {studio.planCapabilities.maxSimultaneousCameras === 0 && (
              <Link href="/subscriptions">
                <Button variant="cream" size="sm"><Lock className="h-3.5 w-3.5" /> Upgrade to Pro</Button>
              </Link>
            )}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Local Mobile / Browser Camera Preview */}
            <Card className="p-5 lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-burgundy flex items-center gap-2">
                  <Camera className="h-4 w-4 text-crimson" /> Device Camera Preview (WebRTC Ready)
                </h2>
                <Badge variant={previewActive ? 'live' : 'muted'}>{previewActive ? 'PREVIEW ON' : 'OFFLINE'}</Badge>
              </div>

              <div className="aspect-video rounded-2xl bg-charcoal overflow-hidden relative flex items-center justify-center">
                <video ref={videoRef} autoPlay playsInline muted className={`h-full w-full object-cover ${previewActive ? 'block' : 'hidden'}`} />
                {!previewActive && (
                  <div className="text-center px-6">
                    <Camera className="h-10 w-10 text-rose/60 mx-auto mb-2" />
                    <p className="text-sm text-cream/80 font-semibold">Camera Preview Inactive</p>
                    <p className="text-xs text-cream/55 mt-1">Grant browser camera &amp; mic access to test framing.</p>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {!previewActive ? (
                  <Button size="sm" onClick={startLocalPreview}>Start Camera Preview</Button>
                ) : (
                  <Button size="sm" variant="danger" onClick={stopLocalPreview}>Stop Preview</Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                >
                  Camera: {facingMode === 'environment' ? 'Rear' : 'Front'}
                </Button>
                <span className="text-xs text-charcoal-light inline-flex items-center gap-1 ml-auto">
                  <Mic className="h-3.5 w-3.5" /> Mic follows browser permissions
                </span>
              </div>
            </Card>

            {/* Register Sources & Multi-Cam Switcher */}
            <div className="lg:col-span-5 space-y-5">
              <Card className="p-5">
                <h2 className="text-base font-bold text-burgundy flex items-center gap-2 mb-4">
                  <MonitorPlay className="h-4 w-4 text-crimson" /> Add Camera Source
                </h2>
                <form onSubmit={addSource} className="space-y-3">
                  <div>
                    <label className="cn-label">Camera Label</label>
                    <input required className="cn-input text-xs" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Bowler End Cam" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="cn-label">Connection Mode</label>
                      <select className="cn-input text-xs" value={sourceType} onChange={(e) => setSourceType(e.target.value as 'MOBILE_WEBRTC' | 'PRO_RTMP')}>
                        <option value="MOBILE_WEBRTC">Mobile WebRTC</option>
                        <option value="PRO_RTMP">Pro RTMP Encoder</option>
                      </select>
                    </div>
                    <div>
                      <label className="cn-label">Resolution</label>
                      <select className="cn-input text-xs" value={resolution} onChange={(e) => setResolution(e.target.value)}>
                        <option value="720p">720p Standard</option>
                        <option value="1080p">1080p HD (Premium)</option>
                      </select>
                    </div>
                  </div>
                  <Button type="submit" size="sm" className="w-full" disabled={studio.planCapabilities.maxSimultaneousCameras === 0}>
                    <Plus className="h-3.5 w-3.5" /> Register Camera Source
                  </Button>
                </form>
              </Card>

              <Card className="p-5">
                <h2 className="text-base font-bold text-burgundy mb-3">
                  Registered Sources ({studio.stream.sources.length}/{studio.planCapabilities.maxSimultaneousCameras})
                </h2>
                {studio.stream.sources.length === 0 ? (
                  <p className="text-xs text-charcoal-muted">No camera sources registered yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {studio.stream.sources.map((s) => (
                      <div key={s.id} className="rounded-xl border border-cream-border bg-cream-card p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-burgundy">{s.label}</p>
                            <p className="text-[11px] text-charcoal-light">{s.type.replace('_', ' ')} · {s.resolution || '720p'}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {s.isPrimary ? <Badge variant="burgundy">MAIN</Badge> : (
                              <Button size="sm" variant="outline" onClick={() => switchPrimary(s.id)}>Set Main</Button>
                            )}
                            <button onClick={() => removeSource(s.id)} className="text-charcoal-light hover:text-crimson p-1">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        {s.rtmpIngestUrl && (
                          <p className="text-[11px] text-charcoal-muted mt-2 font-mono break-all">
                            RTMP: {s.rtmpIngestUrl} · Key: {s.maskedStreamKey}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
