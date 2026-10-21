'use client';

import { CameraOff, Loader2, Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { api, ApiError, errorMessage } from '@/lib/api';
import { fmtTime } from '@/lib/utils';

interface JoinResponse {
  provider: 'mock' | 'daily';
  roomUrl: string;
  token?: string;
  role: 'patient' | 'provider';
  closesAt: string;
  patientPresent: boolean;
  providerPresent: boolean;
}

/**
 * Telehealth room. With Daily.co configured it embeds the real call; the mock provider shows a
 * local camera preview and a waiting room driven by presence heartbeats, so the flow works
 * end to end without any video account.
 */
export function VisitRoom({ appointmentId, leaveHref }: { appointmentId: string; leaveHref: string }) {
  const router = useRouter();
  const [join, setJoin] = React.useState<JoinResponse | null>(null);
  const [error, setError] = React.useState<{ message: string; opensAt?: string } | null>(null);
  const [presence, setPresence] = React.useState({ patientPresent: false, providerPresent: false });

  React.useEffect(() => {
    api<JoinResponse>(`/appointments/${appointmentId}/video-room`, { method: 'POST' })
      .then((j) => {
        setJoin(j);
        setPresence({ patientPresent: j.patientPresent, providerPresent: j.providerPresent });
      })
      .catch((err) => setError({ message: errorMessage(err), opensAt: err instanceof ApiError ? (err.details as { opensAt?: string } | undefined)?.opensAt : undefined }));
  }, [appointmentId]);

  React.useEffect(() => {
    if (!join) return;
    const t = window.setInterval(() => {
      api<typeof presence>(`/appointments/${appointmentId}/video-presence`, { method: 'POST', background: true }).then(setPresence).catch(() => undefined);
    }, 10_000);
    return () => window.clearInterval(t);
  }, [join, appointmentId]);

  if (error) {
    return (
      <Card className="mx-auto max-w-md p-6 text-center">
        <VideoOff className="mx-auto size-10 text-muted-foreground" aria-hidden />
        <h1 className="mt-3 text-lg font-semibold">Can&apos;t join yet</h1>
        <p className="mt-1 text-sm text-muted-foreground">{error.message}</p>
        {error.opensAt && <p className="mt-1 text-sm">The room opens at {fmtTime(error.opensAt)}.</p>}
        <Button className="mt-4" variant="outline" onClick={() => router.push(leaveHref)}>
          Back
        </Button>
      </Card>
    );
  }
  if (!join) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> Connecting to your visit…
      </div>
    );
  }

  const otherHere = join.role === 'patient' ? presence.providerPresent : presence.patientPresent;
  const otherName = join.role === 'patient' ? 'your provider' : 'the patient';

  if (join.provider === 'daily') {
    return (
      <div className="space-y-3">
        <iframe title="Video visit" src={`${join.roomUrl}${join.token ? `?t=${join.token}` : ''}`} allow="camera; microphone; fullscreen; display-capture" className="h-[75dvh] w-full rounded-xl border" />
        <Button variant="destructive" onClick={() => router.push(leaveHref)}>
          <PhoneOff /> Leave
        </Button>
      </div>
    );
  }
  return <MockRoom otherHere={otherHere} otherName={otherName} onLeave={() => router.push(leaveHref)} />;
}

function MockRoom({ otherHere, otherName, onLeave }: { otherHere: boolean; otherName: string; onLeave: () => void }) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const [camError, setCamError] = React.useState<string | null>(null);
  const [muted, setMuted] = React.useState(false);

  const startCamera = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setStream(s);
      if (videoRef.current) videoRef.current.srcObject = s;
    } catch {
      setCamError('Camera not available. You can still join with audio from your device settings.');
    }
  };
  React.useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  const toggleMic = () => {
    stream?.getAudioTracks().forEach((t) => (t.enabled = muted));
    setMuted(!muted);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-slate-900 text-slate-200">
          {otherHere ? (
            <div className="text-center">
              <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-primary/30 text-2xl">●</div>
              <p className="mt-3 font-medium" role="status">
                Connected with {otherName}
              </p>
              <p className="text-xs text-slate-400">Demo room: video is simulated without a video provider account.</p>
            </div>
          ) : (
            <div className="text-center" role="status">
              <Loader2 className="mx-auto size-8 animate-spin" aria-hidden />
              <p className="mt-3 font-medium">Waiting room</p>
              <p className="text-sm text-slate-400">Waiting for {otherName} to join…</p>
            </div>
          )}
          <span className="absolute left-3 top-3 rounded bg-black/50 px-2 py-0.5 text-xs">Secure visit</span>
        </div>
        <div className="space-y-3">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-800">
            <video ref={videoRef} autoPlay muted playsInline className="size-full object-cover" aria-label="Your camera preview" />
            {!stream && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center text-sm text-slate-300">
                <CameraOff className="size-6" aria-hidden />
                {camError ?? 'Your camera is off'}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {!stream ? (
              <Button variant="secondary" onClick={() => void startCamera()}>
                <Video /> Turn on camera
              </Button>
            ) : (
              <Button variant="secondary" onClick={toggleMic} aria-pressed={muted}>
                {muted ? <MicOff /> : <Mic />} {muted ? 'Unmute' : 'Mute'}
              </Button>
            )}
            <Button variant="destructive" onClick={onLeave}>
              <PhoneOff /> Leave
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
