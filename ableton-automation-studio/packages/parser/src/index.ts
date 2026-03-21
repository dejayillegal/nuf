import { gunzipSync } from "node:zlib";
import { XMLParser } from "fast-xml-parser";
import type { AbletonProject, Track, Device, Parameter, Clip } from "@aas/shared-types/src/domain";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  allowBooleanAttributes: true
});

function maybeGunzip(input: Buffer): string {
  const isGzip = input.length > 2 && input[0] === 0x1f && input[1] === 0x8b;
  const raw = isGzip ? gunzipSync(input) : input;
  return raw.toString("utf8");
}

function asArray<T>(input: T | T[] | undefined): T[] {
  if (!input) return [];
  return Array.isArray(input) ? input : [input];
}

function parseParameters(rawDevice: any): Parameter[] {
  const params = asArray(rawDevice?.ParameterList?.Parameter);
  return params.map((p: any, idx) => ({
    id: String(p?.Id ?? idx),
    name: String(p?.Name ?? `Param ${idx + 1}`),
    min: Number(p?.Min ?? 0),
    max: Number(p?.Max ?? 1),
    value: Number(p?.Value ?? 0)
  }));
}

function parseDevices(rawTrack: any): Device[] {
  const deviceContainer = rawTrack?.DeviceChain?.Devices ?? rawTrack?.Devices;
  const rawDevices = asArray(deviceContainer?.Device ?? deviceContainer?.PluginDevice ?? []);
  return rawDevices.map((d: any, idx) => ({
    id: String(d?.Id ?? idx),
    name: String(d?.Name ?? d?.ClassName ?? `Device ${idx + 1}`),
    type: String(d?.ClassName ?? "Unknown"),
    parameters: parseParameters(d)
  }));
}

function parseClips(rawTrack: any): Clip[] {
  const clipSlots = asArray(rawTrack?.ClipSlotList?.ClipSlot);
  const clips = clipSlots.map((slot: any, idx) => slot?.Clip || slot?.AudioClip || slot?.MidiClip).filter(Boolean);
  return clips.map((clip: any, idx) => ({
    id: String(clip?.Id ?? idx),
    name: String(clip?.Name ?? `Clip ${idx + 1}`),
    startBeat: Number(clip?.CurrentStart ?? clip?.StartRelative ?? 0),
    endBeat: Number(clip?.CurrentEnd ?? clip?.EndRelative ?? 16)
  }));
}

function parseTracks(parsed: any): Track[] {
  const liveSet = parsed?.Ableton?.LiveSet ?? parsed?.LiveSet ?? {};
  const allRawTracks = [
    ...asArray(liveSet?.Tracks?.AudioTrack),
    ...asArray(liveSet?.Tracks?.MidiTrack),
    ...asArray(liveSet?.Tracks?.ReturnTrack),
    ...asArray(liveSet?.MasterTrack)
  ];

  return allRawTracks.map((t: any, idx) => ({
    id: String(t?.Id ?? idx),
    name: String(t?.Name ?? `Track ${idx + 1}`),
    type: t?.IsReturnTrack ? "return" : t?.IsMasterTrack ? "master" : t?.ClassName?.includes("Midi") ? "midi" : "audio",
    clips: parseClips(t),
    devices: parseDevices(t),
    automation: []
  }));
}

export function parseAlsBuffer(input: Buffer): AbletonProject {
  const xml = maybeGunzip(input);
  const parsed = xmlParser.parse(xml);
  const tracks = parseTracks(parsed);
  const tempo = Number(parsed?.Ableton?.LiveSet?.MasterTrack?.Tempo?.Manual ?? 130);

  return {
    id: crypto.randomUUID(),
    name: String(parsed?.Ableton?.LiveSet?.Name ?? "Imported ALS Project"),
    version: String(parsed?.Ableton?.MinorVersion ?? "unknown"),
    arrangement: {
      tempo,
      totalBars: 128,
      sections: []
    },
    tracks
  };
}
