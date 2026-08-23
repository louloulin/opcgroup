/**
 * Minimal ZIP STORE encoder/decoder.
 *
 * Implements ZIP version 2.0 with method 0 (STORE, no compression).
 * Suitable for portability exports where files are already small (JSON <1MB each).
 * Avoids adding archiver/yauzl as dependencies.
 *
 * Format reference: APPNOTE.TXT v6.3.10 from pkware.com
 *   - Local File Header per file
 *   - File data
 *   - Central Directory entry per file
 *   - End of Central Directory record
 */

type Entry = { name: string; data: Buffer; crc32: number; size: number };

function crc32(buf: Buffer): number {
  let c: number;
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = (crc ^ buf[i]) & 0xff;
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(d: Date): { date: number; time: number } {
  const time =
    ((d.getHours() & 0x1f) << 11) |
    ((d.getMinutes() & 0x3f) << 5) |
    ((Math.floor(d.getSeconds() / 2)) & 0x1f);
  const date =
    (((d.getFullYear() - 1980) & 0x7f) << 9) |
    (((d.getMonth() + 1) & 0x0f) << 5) |
    (d.getDate() & 0x1f);
  return { date, time };
}

export function buildZip(files: Record<string, string | Buffer>): Buffer {
  const now = new Date();
  const { date, time } = dosDateTime(now);

  const entries: Entry[] = [];
  const localParts: Buffer[] = [];
  let offset = 0;

  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    const crc = crc32(data);
    const nameBuf = Buffer.from(name, "utf8");

    // Local file header (signature 0x04034b50)
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);                // version needed
    header.writeUInt16LE(0x0800, 6);            // flags: UTF-8 names
    header.writeUInt16LE(0, 8);                 // method: STORE
    header.writeUInt16LE(time, 10);
    header.writeUInt16LE(date, 12);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(nameBuf.length, 26);
    header.writeUInt16LE(0, 28);                // extra length

    localParts.push(header, nameBuf, data);
    offset += header.length + nameBuf.length + data.length;

    entries.push({ name, data, crc32: crc, size: data.length });
  }

  // Central directory (signature 0x02014b50)
  const cdParts: Buffer[] = [];
  let cdSize = 0;
  let localOffset = 0;
  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);                    // version made by
    cd.writeUInt16LE(20, 6);                    // version needed
    cd.writeUInt16LE(0x0800, 8);                // flags: UTF-8
    cd.writeUInt16LE(0, 10);                    // method: STORE
    cd.writeUInt16LE(time, 12);
    cd.writeUInt16LE(date, 14);
    cd.writeUInt32LE(entry.crc32, 16);
    cd.writeUInt32LE(entry.size, 20);
    cd.writeUInt32LE(entry.size, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);                    // extra length
    cd.writeUInt16LE(0, 32);                    // comment length
    cd.writeUInt16LE(0, 34);                    // disk number
    cd.writeUInt16LE(0, 36);                    // internal attrs
    cd.writeUInt32LE(0, 38);                    // external attrs
    cd.writeUInt32LE(localOffset, 42);

    cdParts.push(cd, nameBuf);
    cdSize += cd.length + nameBuf.length;
    localOffset += 30 + nameBuf.length + entry.size;
  }

  // End of central directory (signature 0x06054b50)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);                     // disk number
  eocd.writeUInt16LE(0, 6);                     // disk with start of CD
  eocd.writeUInt16LE(entries.length, 8);        // entries on this disk
  eocd.writeUInt16LE(entries.length, 10);       // total entries
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);                    // comment length

  return Buffer.concat([...localParts, ...cdParts, eocd]);
}

export function parseZip(buf: Buffer): Record<string, Buffer> {
  const out: Record<string, Buffer> = {};
  let pos = 0;

  // Walk central directory by reading EOCD first.
  // Find EOCD signature by scanning from the end.
  let eocdPos = buf.length - 22;
  while (eocdPos >= 0 && buf.readUInt32LE(eocdPos) !== 0x06054b50) {
    eocdPos--;
  }
  if (eocdPos < 0) throw new Error("Not a valid ZIP file (no EOCD)");

  const cdEntries = buf.readUInt16LE(eocdPos + 10);
  const cdSize = buf.readUInt32LE(eocdPos + 12);
  const cdOffset = buf.readUInt32LE(eocdPos + 16);
  pos = cdOffset;
  const cdEnd = cdOffset + cdSize;

  for (let i = 0; i < cdEntries; i++) {
    if (pos >= cdEnd) break;
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error("Bad CD entry");
    const method = buf.readUInt16LE(pos + 10);
    const crc = buf.readUInt32LE(pos + 16);
    const size = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    // Read local header
    if (buf.readUInt32LE(localOffset) !== 0x04034b50) throw new Error("Bad local header");
    const lhNameLen = buf.readUInt16LE(localOffset + 26);
    const lhExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lhNameLen + lhExtraLen;

    if (method !== 0) {
      throw new Error("Only STORE (method 0) is supported in this minimal parser");
    }
    const data = buf.subarray(dataStart, dataStart + size);
    const computedCrc = crc32(data);
    if (computedCrc !== crc) {
      throw new Error(`CRC32 mismatch for ${name}`);
    }
    out[name] = Buffer.from(data);
  }

  return out;
}