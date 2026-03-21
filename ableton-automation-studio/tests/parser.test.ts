import { describe, expect, it } from "vitest";
import { parseAlsBuffer } from "../packages/parser/src/index";

describe("parseAlsBuffer", () => {
  it("parses minimal XML and infers totalBars from clips", () => {
    const xml = `<?xml version="1.0"?><Ableton><MinorVersion>11.0</MinorVersion><LiveSet><Name>Demo</Name><MasterTrack><Tempo><Manual>128</Manual></Tempo></MasterTrack><Tracks><AudioTrack><Id>track-a</Id><Name>Drums</Name><ClipSlotList><ClipSlot><AudioClip><Id>c1</Id><Name>Loop</Name><CurrentStart>0</CurrentStart><CurrentEnd>64</CurrentEnd></AudioClip></ClipSlot></ClipSlotList></AudioTrack></Tracks></LiveSet></Ableton>`;
    const project = parseAlsBuffer(Buffer.from(xml, "utf8"));

    expect(project.name).toBe("Demo");
    expect(project.arrangement.tempo).toBe(128);
    expect(project.arrangement.totalBars).toBe(16);
    expect(project.tracks[0]?.clips[0]?.endBeat).toBe(64);
  });

  it("falls back to defaults when fields are malformed", () => {
    const xml = `<?xml version="1.0"?><Ableton><LiveSet><Tracks><AudioTrack><Name></Name></AudioTrack></Tracks></LiveSet></Ableton>`;
    const project = parseAlsBuffer(Buffer.from(xml, "utf8"));

    expect(project.name).toBe("Imported ALS Project");
    expect(project.arrangement.tempo).toBe(130);
    expect(project.arrangement.totalBars).toBeGreaterThanOrEqual(8);
  });
});
