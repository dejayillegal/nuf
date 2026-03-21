import { gunzipSync } from "node:zlib";
import { XMLParser } from "fast-xml-parser";
import type { AbletonProject, Clip, Device, Parameter, Track } from "@aas/shared-types/src/domain";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  allowBooleanAttributes: true
});

type UnknownRecord = Record<string, unknown>;

function asRecord(input: unknown): UnknownRecord {
  if (typeof input !== "object" || input === null) {
    return {};
  }
  return input as UnknownRecord;
}

function asArray<T>(input: T | T[] | undefined): T[] {
  if (!input) return [];
  return Array.isArray(input) ? input : [input];
}

function asNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asString(value: unknown, fallback: string): string {
  if (typeof value === "string" && value.trim()) {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
}

function maybeGunzip(input: Buffer): string {
  const isGzip = input.length > 2 && input[0] === 0x1f && input[1] === 0x8b;
  const raw = isGzip ? gunzipSync(input) : input;
  return raw.toString("utf8");
}

function parseParameters(rawDevice: unknown): Parameter[] {
  const device = asRecord(rawDevice);
  const parameterList = asRecord(device.ParameterList);
  const params = asArray(parameterList.Parameter);

  return params.map((rawParam, idx) => {
    const param = asRecord(rawParam);
    return {
      id: asString(param.Id, String(idx)),
      name: asString(param.Name, `Param ${idx + 1}`),
      min: asNumber(param.Min, 0),
      max: asNumber(param.Max, 1),
      value: asNumber(param.Value, 0)
    };
  });
}

function parseDevices(rawTrack: unknown): Device[] {
  const track = asRecord(rawTrack);
  const deviceChain = asRecord(track.DeviceChain);
  const deviceContainer = asRecord(deviceChain.Devices ?? track.Devices);
  const rawDevices = asArray(deviceContainer.Device ?? deviceContainer.PluginDevice);

  return rawDevices.map((rawDevice, idx) => {
    const device = asRecord(rawDevice);
    const className = asString(device.ClassName, "Unknown");
    return {
      id: asString(device.Id, String(idx)),
      name: asString(device.Name, asString(device.ClassName, `Device ${idx + 1}`)),
      type: className,
      parameters: parseParameters(device)
    };
  });
}

function parseClips(rawTrack: unknown): Clip[] {
  const track = asRecord(rawTrack);
  const clipSlotList = asRecord(track.ClipSlotList);
  const clipSlots = asArray(clipSlotList.ClipSlot);

  return clipSlots
    .map((slot) => {
      const slotRecord = asRecord(slot);
      return asRecord(slotRecord.Clip ?? slotRecord.AudioClip ?? slotRecord.MidiClip);
    })
    .filter((clip) => Object.keys(clip).length > 0)
    .map((clip, idx) => ({
      id: asString(clip.Id, String(idx)),
      name: asString(clip.Name, `Clip ${idx + 1}`),
      startBeat: asNumber(clip.CurrentStart ?? clip.StartRelative, 0),
      endBeat: asNumber(clip.CurrentEnd ?? clip.EndRelative, 16)
    }));
}

function parseTracks(parsed: unknown): Track[] {
  const root = asRecord(parsed);
  const ableton = asRecord(root.Ableton);
  const liveSet = asRecord(ableton.LiveSet ?? root.LiveSet);
  const tracks = asRecord(liveSet.Tracks);

  const allRawTracks = [
    ...asArray(tracks.AudioTrack),
    ...asArray(tracks.MidiTrack),
    ...asArray(tracks.ReturnTrack),
    ...asArray(liveSet.MasterTrack)
  ];

  return allRawTracks.map((rawTrack, idx) => {
    const track = asRecord(rawTrack);
    const className = asString(track.ClassName, "");
    const isReturnTrack = Boolean(track.IsReturnTrack);
    const isMasterTrack = Boolean(track.IsMasterTrack);

    return {
      id: asString(track.Id, String(idx)),
      name: asString(track.Name, `Track ${idx + 1}`),
      type: isReturnTrack ? "return" : isMasterTrack ? "master" : className.includes("Midi") ? "midi" : "audio",
      clips: parseClips(track),
      devices: parseDevices(track),
      automation: []
    };
  });
}

function inferTotalBars(tracks: Track[], fallbackBars: number): number {
  const maxBeat = tracks.flatMap((track) => track.clips.map((clip) => clip.endBeat)).reduce((acc, beat) => Math.max(acc, beat), 0);
  const inferredBars = Math.ceil(maxBeat / 4);
  return Math.max(8, inferredBars || fallbackBars);
}

export function parseAlsBuffer(input: Buffer): AbletonProject {
  const xml = maybeGunzip(input);
  const parsed = xmlParser.parse(xml);
  const tracks = parseTracks(parsed);

  const root = asRecord(parsed);
  const ableton = asRecord(root.Ableton);
  const liveSet = asRecord(ableton.LiveSet);
  const masterTrack = asRecord(liveSet.MasterTrack);
  const tempoNode = asRecord(masterTrack.Tempo);

  const fallbackBars = 128;
  const tempo = asNumber(tempoNode.Manual, 130);

  return {
    id: crypto.randomUUID(),
    name: asString(liveSet.Name, "Imported ALS Project"),
    version: asString(ableton.MinorVersion, "unknown"),
    arrangement: {
      tempo,
      totalBars: inferTotalBars(tracks, fallbackBars),
      sections: []
    },
    tracks
  };
}
