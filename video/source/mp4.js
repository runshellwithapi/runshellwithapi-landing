// Minimal MP4 writer for one H.264 track with a constant frame rate and no
// reordered frames, which is what the browser's encoder produces here.
const bytes = (...parts) => {
  const flat = parts.map((p) => (typeof p === "string" ? new TextEncoder().encode(p) : p instanceof Uint8Array ? p : Uint8Array.from(p)));
  const out = new Uint8Array(flat.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of flat) { out.set(p, at); at += p.length; }
  return out;
};
const u16 = (n) => [(n >> 8) & 255, n & 255];
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u32s = (list) => { const v = new DataView(new ArrayBuffer(list.length * 4)); list.forEach((n, i) => v.setUint32(i * 4, n)); return new Uint8Array(v.buffer); };
const zeros = (n) => new Uint8Array(n);
const box = (type, ...parts) => { const body = bytes(...parts); return bytes(u32(body.length + 8), type, body); };
const full = (type, flags, ...parts) => box(type, u32(flags), ...parts);
const MATRIX = [65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824].flatMap(u32);
const COLOR = { bt709: 1, smpte170m: 6, bt470bg: 5, "iec61966-2-1": 13, rgb: 0 };

export function mp4({ width, height, fps, samples, description, colorSpace }) {
  const n = samples.length;
  const avc1 = box("avc1", zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x480000), u32(0x480000),
    zeros(4), u16(1), zeros(32), u16(24), u16(0xffff), box("avcC", description),
    colorSpace ? box("colr", "nclx", u16(COLOR[colorSpace.primaries] ?? 2), u16(COLOR[colorSpace.transfer] ?? 2),
      u16(COLOR[colorSpace.matrix] ?? 2), [colorSpace.fullRange ? 128 : 0]) : []);
  const moov = (offset) => box("moov",
    full("mvhd", 0, zeros(8), u32(fps), u32(n), u32(65536), u16(256), zeros(10), MATRIX, zeros(24), u32(2)),
    box("trak",
      full("tkhd", 3, zeros(8), u32(1), zeros(4), u32(n), zeros(8), zeros(8), MATRIX, u32(width * 65536), u32(height * 65536)),
      box("mdia",
        full("mdhd", 0, zeros(8), u32(fps), u32(n), u16(0x55c4), u16(0)),
        full("hdlr", 0, zeros(4), "vide", zeros(12), "video\0"),
        box("minf", full("vmhd", 1, zeros(8)), box("dinf", full("dref", 0, u32(1), full("url ", 1))),
          box("stbl",
            full("stsd", 0, u32(1), avc1),
            full("stts", 0, u32(1), u32(n), u32(1)),
            full("stss", 0, u32(samples.filter((s) => s.key).length), u32s(samples.flatMap((s, i) => (s.key ? [i + 1] : [])))),
            full("stsc", 0, u32(1), u32(1), u32(n), u32(1)),
            full("stsz", 0, u32(0), u32(n), u32s(samples.map((s) => s.data.length))),
            full("stco", 0, u32(1), u32(offset)))))));
  const head = box("ftyp", "isom", u32(512), "isomiso2avc1mp41");
  const start = head.length + moov(0).length + 8;
  // moov before mdat, so that playback can begin before the download ends.
  return bytes(head, moov(start), box("mdat", ...samples.map((s) => s.data)));
}
