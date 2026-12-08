import crypto from 'node:crypto';
import path from 'node:path';
import { unzipSync } from 'fflate';
import mammoth from 'mammoth';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_FILES_PER_UPLOAD = 6;
const MAX_UNZIPPED_BYTES = 45 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 1200;
const MAX_EXTRACTED_CHARS = 80_000;
const ATTACHMENT_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_STORED_ATTACHMENTS = 200;

export type AttachmentKind = 'image' | 'document';

export interface StoredAttachment {
  id: string;
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  inlineBase64?: string;
  extractedText?: string;
  createdAt: number;
}

export interface PublicAttachmentMeta {
  id: string;
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
}

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const DOCUMENT_EXTENSIONS = new Set(['.pdf', '.txt', '.doc', '.docx', '.xls', '.xlsx', '.pptx']);

const MIME_BY_EXTENSION: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

// Private in-memory attachment store (never exposed over HTTP GET)
const attachmentStore = new Map<string, StoredAttachment>();

function pruneAttachmentStore(): void {
  const now = Date.now();
  for (const [id, item] of attachmentStore.entries()) {
    if (now - item.createdAt > ATTACHMENT_TTL_MS) {
      attachmentStore.delete(id);
    }
  }
  while (attachmentStore.size >= MAX_STORED_ATTACHMENTS) {
    const oldestKey = attachmentStore.keys().next().value;
    if (!oldestKey) break;
    attachmentStore.delete(oldestKey);
  }
}

export function getStoredAttachment(id: string): StoredAttachment | undefined {
  const item = attachmentStore.get(id);
  if (!item) return undefined;
  if (Date.now() - item.createdAt > ATTACHMENT_TTL_MS) {
    attachmentStore.delete(id);
    return undefined;
  }
  return item;
}

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || 'file').replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_').trim();
  if (!base) return 'attachment';
  return base.length > 120 ? base.slice(0, 120) : base;
}

function detectImageSignature(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function hasPdfSignature(buf: Buffer): boolean {
  const header = buf.subarray(0, 1024).toString('latin1');
  return header.includes('%PDF-');
}

function hasZipSignature(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    ((buf[2] === 0x03 && buf[3] === 0x04) || (buf[2] === 0x05 && buf[3] === 0x06))
  );
}

function hasOle2Signature(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0xd0 &&
    buf[1] === 0xcf &&
    buf[2] === 0x11 &&
    buf[3] === 0xe0 &&
    buf[4] === 0xa1 &&
    buf[5] === 0xb1 &&
    buf[6] === 0x1a &&
    buf[7] === 0xe1
  );
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    });
}

function safeUnzipOoxml(buf: Buffer): Record<string, Uint8Array> {
  let totalUncompressed = 0;
  let entryCount = 0;
  return unzipSync(new Uint8Array(buf), {
    filter: (file) => {
      entryCount += 1;
      if (entryCount > MAX_ZIP_ENTRIES) {
        throw new Error('Archive contains too many entries to safely process.');
      }
      totalUncompressed += file.originalSize;
      if (totalUncompressed > MAX_UNZIPPED_BYTES) {
        throw new Error('Decompressed document exceeds safe processing limits.');
      }
      return true;
    },
  });
}

function extractPptxText(buf: Buffer): string {
  const entries = safeUnzipOoxml(buf);
  const slideKeys = Object.keys(entries)
    .filter((key) => /^ppt\/slides\/slide\d+\.xml$/i.test(key))
    .sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

  if (slideKeys.length === 0) {
    throw new Error('No readable slides were found in this PowerPoint file.');
  }

  const slideTexts: string[] = [];
  for (let i = 0; i < slideKeys.length; i++) {
    const xml = Buffer.from(entries[slideKeys[i]]).toString('utf8');
    const paragraphs: string[] = [];
    const pMatches = xml.match(/<a:p\b[^>]*>[\s\S]*?<\/a:p>/g) ?? [];

    for (const pXml of pMatches) {
      const textRuns = [...pXml.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)].map((m) =>
        decodeXmlEntities(m[1]),
      );
      const line = textRuns.join('').trim();
      if (line) paragraphs.push(line);
    }

    if (paragraphs.length > 0) {
      slideTexts.push(`Slide ${i + 1}:\n${paragraphs.join('\n')}`);
    }
  }

  const combined = slideTexts.join('\n\n').trim();
  if (!combined) {
    throw new Error('This PowerPoint file contains no extractable text.');
  }
  return combined;
}

function colLettersToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function extractXlsxText(buf: Buffer): string {
  const entries = safeUnzipOoxml(buf);

  // Parse shared strings if present
  const sharedStrings: string[] = [];
  const sharedKey = Object.keys(entries).find((k) => k.toLowerCase() === 'xl/sharedstrings.xml');
  if (sharedKey) {
    const ssXml = Buffer.from(entries[sharedKey]).toString('utf8');
    const siMatches = ssXml.match(/<si\b[^>]*>[\s\S]*?<\/si>/g) ?? [];
    for (const si of siMatches) {
      const parts = [...si.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) =>
        decodeXmlEntities(m[1]),
      );
      sharedStrings.push(parts.join(''));
    }
  }

  // Parse workbook sheet names
  const sheetNames: string[] = [];
  const wbKey = Object.keys(entries).find((k) => k.toLowerCase() === 'xl/workbook.xml');
  if (wbKey) {
    const wbXml = Buffer.from(entries[wbKey]).toString('utf8');
    for (const m of wbXml.matchAll(/<sheet\b[^>]*\bname="([^"]+)"/g)) {
      sheetNames.push(decodeXmlEntities(m[1]));
    }
  }

  const sheetKeys = Object.keys(entries)
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

  if (sheetKeys.length === 0) {
    throw new Error('No worksheets were found in this Excel workbook.');
  }

  const sheetsOutput: string[] = [];

  for (let sIdx = 0; sIdx < sheetKeys.length; sIdx++) {
    const xml = Buffer.from(entries[sheetKeys[sIdx]]).toString('utf8');
    const rows: string[] = [];
    const rowMatches = xml.match(/<row\b[^>]*>[\s\S]*?<\/row>/g) ?? [];

    for (let rIdx = 0; rIdx < rowMatches.length && rows.length < 400; rIdx++) {
      const rowXml = rowMatches[rIdx];
      const cells = [...rowXml.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)];
      const rowValues: string[] = [];

      for (const cell of cells) {
        const attrs = cell[1];
        const inner = cell[2];
        const refMatch = /\br="([A-Z]+\d+)"/i.exec(attrs);
        const typeMatch = /\bt="([^"]+)"/.exec(attrs);
        const cellType = typeMatch ? typeMatch[1] : '';
        const colIdx = refMatch ? colLettersToIndex(refMatch[1]) : rowValues.length;

        let val = '';
        if (cellType === 'inlineStr') {
          const tParts = [...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) =>
            decodeXmlEntities(m[1]),
          );
          val = tParts.join('');
        } else {
          const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner);
          const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : '';
          if (cellType === 's') {
            const idx = parseInt(rawV, 10);
            val = Number.isFinite(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : rawV;
          } else if (cellType === 'b') {
            val = rawV === '1' ? 'TRUE' : 'FALSE';
          } else {
            val = rawV;
          }
        }

        while (rowValues.length < colIdx) {
          rowValues.push('');
        }
        rowValues[colIdx] = val.replace(/\s+/g, ' ').trim();
      }

      if (rowValues.some((v) => v.length > 0)) {
        rows.push(rowValues.join(' | '));
      }
    }

    if (rows.length > 0) {
      const sheetTitle = sheetNames[sIdx] || `Sheet ${sIdx + 1}`;
      sheetsOutput.push(`Sheet: ${sheetTitle}\n${rows.join('\n')}`);
    }
  }

  const combined = sheetsOutput.join('\n\n').trim();
  if (!combined) {
    throw new Error('This spreadsheet contains no readable cell values.');
  }
  return combined;
}

// Minimal OLE2 Compound Binary File stream reader for legacy .doc and .xls files
function readOle2Streams(buf: Buffer): Map<string, Buffer> {
  const streams = new Map<string, Buffer>();
  if (buf.length < 512 || !hasOle2Signature(buf)) {
    return streams;
  }

  const sectorShift = buf.readUInt16LE(30);
  const sectorSize = 1 << sectorShift;
  if (sectorSize !== 512 && sectorSize !== 4096) return streams;

  const firstDirSector = buf.readUInt32LE(48);
  const miniStreamCutoff = buf.readUInt32LE(56);
  const firstMiniFatSector = buf.readUInt32LE(60);
  const numMiniFatSectors = buf.readUInt32LE(64);
  const firstDifatSector = buf.readUInt32LE(68);
  const numDifatSectors = buf.readUInt32LE(72);

  const ENDOFCHAIN = 0xfffffffe;
  const FREESECT = 0xffffffff;

  const getSectorOffset = (sect: number) => (sect + 1) * sectorSize;

  // Build DIFAT sector list
  const fatSectors: number[] = [];
  for (let i = 0; i < 109; i++) {
    const s = buf.readUInt32LE(76 + i * 4);
    if (s !== FREESECT && s !== ENDOFCHAIN) fatSectors.push(s);
  }

  let difatSect = firstDifatSector;
  let difatCount = 0;
  while (difatSect !== ENDOFCHAIN && difatSect !== FREESECT && difatCount < numDifatSectors && difatCount < 64) {
    const off = getSectorOffset(difatSect);
    if (off + sectorSize > buf.length) break;
    const entriesPerSect = sectorSize / 4 - 1;
    for (let i = 0; i < entriesPerSect; i++) {
      const s = buf.readUInt32LE(off + i * 4);
      if (s !== FREESECT && s !== ENDOFCHAIN) fatSectors.push(s);
    }
    difatSect = buf.readUInt32LE(off + entriesPerSect * 4);
    difatCount++;
  }

  // Build FAT table
  const fat: number[] = [];
  for (const fs of fatSectors) {
    const off = getSectorOffset(fs);
    if (off + sectorSize > buf.length) continue;
    for (let i = 0; i < sectorSize / 4; i++) {
      fat.push(buf.readUInt32LE(off + i * 4));
    }
  }

  const readChain = (startSector: number, maxBytes?: number): Buffer => {
    const chunks: Buffer[] = [];
    const visited = new Set<number>();
    let sect = startSector;
    let total = 0;
    while (sect !== ENDOFCHAIN && sect !== FREESECT && sect < fat.length && !visited.has(sect)) {
      visited.add(sect);
      const off = getSectorOffset(sect);
      if (off + sectorSize > buf.length) break;
      chunks.push(buf.subarray(off, off + sectorSize));
      total += sectorSize;
      if (maxBytes !== undefined && total >= maxBytes) break;
      sect = fat[sect];
    }
    const joined = Buffer.concat(chunks);
    return maxBytes !== undefined ? joined.subarray(0, maxBytes) : joined;
  };

  const dirData = readChain(firstDirSector);
  if (dirData.length < 128) return streams;

  // Read mini-FAT and root mini-stream if needed
  const miniFat: number[] = [];
  if (firstMiniFatSector !== ENDOFCHAIN && firstMiniFatSector !== FREESECT && numMiniFatSectors > 0) {
    const mfData = readChain(firstMiniFatSector);
    for (let i = 0; i + 4 <= mfData.length; i += 4) {
      miniFat.push(mfData.readUInt32LE(i));
    }
  }

  const rootStartSector = dirData.readUInt32LE(116);
  const rootStreamSize = dirData.readUInt32LE(120);
  const miniStream =
    rootStartSector !== ENDOFCHAIN && rootStartSector !== FREESECT && rootStreamSize > 0
      ? readChain(rootStartSector, rootStreamSize)
      : Buffer.alloc(0);

  const readMiniChain = (startSector: number, size: number): Buffer => {
    const chunks: Buffer[] = [];
    const visited = new Set<number>();
    let sect = startSector;
    let total = 0;
    while (sect !== ENDOFCHAIN && sect !== FREESECT && sect < miniFat.length && !visited.has(sect)) {
      visited.add(sect);
      const off = sect * 64;
      if (off + 64 > miniStream.length) break;
      chunks.push(miniStream.subarray(off, off + 64));
      total += 64;
      if (total >= size) break;
      sect = miniFat[sect];
    }
    return Buffer.concat(chunks).subarray(0, size);
  };

  for (let off = 0; off + 128 <= dirData.length; off += 128) {
    const entryType = dirData[off + 66];
    if (entryType !== 2) continue; // 2 = stream
    const nameLen = dirData.readUInt16LE(off + 64);
    if (nameLen < 2 || nameLen > 64) continue;
    const name = dirData.subarray(off, off + nameLen - 2).toString('utf16le');
    const startSect = dirData.readUInt32LE(off + 116);
    const size = dirData.readUInt32LE(off + 120);
    if (size === 0 || size > MAX_DOCUMENT_BYTES) continue;

    const data = size < miniStreamCutoff ? readMiniChain(startSect, size) : readChain(startSect, size);
    streams.set(name, data);
  }

  return streams;
}

function extractReadableRuns(buf: Buffer): string {
  // Check for UTF-16LE runs or ASCII runs inside legacy binary Office streams
  const asciiRuns = buf
    .toString('latin1')
    .match(/[\x20-\x7e\r\n\t]{6,}/g)
    ?.map((s) => s.trim())
    .filter((s) => /[a-zA-Z0-9]{3,}/.test(s)) ?? [];

  const utf16Runs: string[] = [];
  let current = '';
  for (let i = 0; i + 1 < buf.length; i += 2) {
    const code = buf.readUInt16LE(i);
    if ((code >= 0x20 && code <= 0x7e) || code === 0x0a || code === 0x0d || code === 0x09) {
      current += String.fromCharCode(code);
    } else {
      if (current.trim().length >= 6 && /[a-zA-Z0-9]{3,}/.test(current)) {
        utf16Runs.push(current.trim());
      }
      current = '';
    }
  }
  if (current.trim().length >= 6 && /[a-zA-Z0-9]{3,}/.test(current)) {
    utf16Runs.push(current.trim());
  }

  const combined = [...utf16Runs, ...asciiRuns]
    .filter((line) => !/^(WordDocument|Microsoft Word|Root Entry|SummaryInformation|Normal\.dotm|Times New Roman|Calibri|Arial)$/i.test(line))
    .join('\n')
    .trim();

  return combined;
}

function extractLegacyDocText(buf: Buffer): string {
  // Some .doc files are actually RTF or HTML/XML exported as .doc
  const head = buf.subarray(0, 64).toString('latin1').trimStart();
  if (head.startsWith('{\\rtf')) {
    const stripped = buf
      .toString('latin1')
      .replace(/\{\\[^{}]+\}/g, ' ')
      .replace(/\\[a-z]+\d*\s?/gi, ' ')
      .replace(/[{}]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (stripped.length > 0) return stripped;
  }
  if (head.startsWith('<html') || head.startsWith('<?xml') || head.startsWith('<!DOCTYPE')) {
    const text = decodeXmlEntities(
      buf
        .toString('utf8')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    );
    if (text.length > 0) return text;
  }

  if (!hasOle2Signature(buf)) {
    throw new Error('This .doc file does not have a valid Word document structure.');
  }

  const streams = readOle2Streams(buf);
  const wordStream = streams.get('WordDocument');
  if (!wordStream || wordStream.length < 64) {
    throw new Error('Could not locate readable Word content in this .doc file.');
  }

  // Check encryption flag in Word FIB (offset 0x0B bit 0x01)
  const flags = wordStream.readUInt16LE(10);
  if ((flags & 0x0100) !== 0) {
    throw new Error('This .doc file is password-protected or encrypted and cannot be read.');
  }

  // Read FIB ccpText if available to isolate main body text
  const text = extractReadableRuns(wordStream);
  if (!text) {
    throw new Error('No readable text could be extracted from this .doc file. Consider saving as .docx or .pdf.');
  }
  return text;
}

function extractLegacyXlsText(buf: Buffer): string {
  // Some .xls files are CSV/TSV or HTML tables saved with .xls extension
  const head = buf.subarray(0, 64).toString('utf8').trimStart();
  if (head.startsWith('<html') || head.startsWith('<?xml') || head.startsWith('<table')) {
    const text = decodeXmlEntities(
      buf
        .toString('utf8')
        .replace(/<tr\b[^>]*>/gi, '\n')
        .replace(/<t[dh]\b[^>]*>/gi, ' | ')
        .replace(/<[^>]+>/g, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n\s+/g, '\n')
        .trim(),
    );
    if (text.length > 0) return text;
  }

  if (!hasOle2Signature(buf)) {
    // Check if plain CSV/TSV text
    const isLikelyBinary = buf.subarray(0, 512).includes(0);
    if (!isLikelyBinary) {
      const txt = buf.toString('utf8').trim();
      if (txt) return txt;
    }
    throw new Error('This .xls file does not have a valid Excel workbook structure.');
  }

  const streams = readOle2Streams(buf);
  const wbStream = streams.get('Workbook') ?? streams.get('Book');
  if (!wbStream) {
    throw new Error('Could not locate readable workbook data in this .xls file.');
  }

  // Parse BIFF8 SST (0x00FC) and CONTINUE (0x003C) or fallback readable strings
  const sstStrings: string[] = [];
  let offset = 0;
  let isEncrypted = false;

  while (offset + 4 <= wbStream.length) {
    const recType = wbStream.readUInt16LE(offset);
    const recLen = wbStream.readUInt16LE(offset + 2);
    if (offset + 4 + recLen > wbStream.length) break;
    const recData = wbStream.subarray(offset + 4, offset + 4 + recLen);

    if (recType === 0x002f) {
      // FILEPASS record -> encrypted workbook
      isEncrypted = true;
      break;
    }

    if (recType === 0x00fc && recData.length >= 8) {
      const uniqueCount = recData.readUInt32LE(4);
      let pos = 8;
      for (let i = 0; i < uniqueCount && pos + 3 <= recData.length; i++) {
        const charCount = recData.readUInt16LE(pos);
        const optFlags = recData[pos + 2];
        pos += 3;
        const isUtf16 = (optFlags & 0x01) !== 0;
        const hasAsian = (optFlags & 0x04) !== 0;
        const hasRich = (optFlags & 0x08) !== 0;
        const richRuns = hasRich && pos + 2 <= recData.length ? recData.readUInt16LE(pos) : 0;
        if (hasRich) pos += 2;
        const asianLen = hasAsian && pos + 4 <= recData.length ? recData.readUInt32LE(pos) : 0;
        if (hasAsian) pos += 4;

        const byteLen = isUtf16 ? charCount * 2 : charCount;
        if (pos + byteLen > recData.length) break;
        const str = recData.subarray(pos, pos + byteLen).toString(isUtf16 ? 'utf16le' : 'latin1');
        sstStrings.push(str.trim());
        pos += byteLen + richRuns * 4 + asianLen;
      }
    }

    offset += 4 + recLen;
  }

  if (isEncrypted) {
    throw new Error('This .xls file is password-protected or encrypted and cannot be read.');
  }

  if (sstStrings.length > 0) {
    return sstStrings.filter(Boolean).join('\n');
  }

  const fallback = extractReadableRuns(wbStream);
  if (!fallback) {
    throw new Error('No readable text could be extracted from this .xls file. Consider saving as .xlsx.');
  }
  return fallback;
}

export async function processAndStoreUpload(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): Promise<PublicAttachmentMeta> {
  const safeName = sanitizeFilename(file.originalname);
  const ext = path.extname(safeName).toLowerCase();

  if (IMAGE_EXTENSIONS.has(ext)) {
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error(`"${safeName}" exceeds the 10 MB image size limit.`);
    }
    const detectedMime = detectImageSignature(file.buffer);
    if (!detectedMime) {
      throw new Error(`"${safeName}" is not a valid JPG, PNG, or WEBP image.`);
    }

    pruneAttachmentStore();
    const id = crypto.randomUUID();
    const record: StoredAttachment = {
      id,
      name: safeName,
      extension: ext,
      mimeType: detectedMime,
      size: file.size,
      kind: 'image',
      inlineBase64: file.buffer.toString('base64'),
      createdAt: Date.now(),
    };
    attachmentStore.set(id, record);

    return {
      id,
      name: safeName,
      extension: ext,
      mimeType: detectedMime,
      size: file.size,
      kind: 'image',
    };
  }

  if (!DOCUMENT_EXTENSIONS.has(ext)) {
    throw new Error(
      `"${safeName}" is not a supported format. Allowed images: JPG, PNG, WEBP. Allowed documents: PDF, TXT, DOC, DOCX, XLS, XLSX, PPTX.`,
    );
  }

  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new Error(`"${safeName}" exceeds the 15 MB document size limit.`);
  }
  if (file.size === 0) {
    throw new Error(`"${safeName}" is empty and cannot be processed.`);
  }

  const canonicalMime = MIME_BY_EXTENSION[ext];
  let inlineBase64: string | undefined;
  let extractedText: string | undefined;

  if (ext === '.pdf') {
    if (!hasPdfSignature(file.buffer)) {
      throw new Error(`"${safeName}" is not a valid PDF document.`);
    }
    inlineBase64 = file.buffer.toString('base64');
  } else if (ext === '.txt') {
    // Reject binary files masquerading as .txt
    if (file.buffer.subarray(0, 4096).includes(0)) {
      throw new Error(`"${safeName}" appears to be a binary file rather than plain text.`);
    }
    const decoded = file.buffer.toString('utf8').trim();
    if (!decoded) {
      throw new Error(`"${safeName}" contains no readable text.`);
    }
    extractedText = decoded;
  } else if (ext === '.docx') {
    if (!hasZipSignature(file.buffer)) {
      throw new Error(`"${safeName}" is not a valid DOCX document.`);
    }
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const text = result.value.trim();
    if (!text) {
      throw new Error(`"${safeName}" contains no readable text.`);
    }
    extractedText = text;
  } else if (ext === '.xlsx') {
    if (!hasZipSignature(file.buffer)) {
      throw new Error(`"${safeName}" is not a valid XLSX spreadsheet.`);
    }
    extractedText = extractXlsxText(file.buffer);
  } else if (ext === '.pptx') {
    if (!hasZipSignature(file.buffer)) {
      throw new Error(`"${safeName}" is not a valid PPTX presentation.`);
    }
    extractedText = extractPptxText(file.buffer);
  } else if (ext === '.doc') {
    extractedText = extractLegacyDocText(file.buffer);
  } else if (ext === '.xls') {
    extractedText = extractLegacyXlsText(file.buffer);
  }

  if (extractedText && extractedText.length > MAX_EXTRACTED_CHARS) {
    extractedText = `${extractedText.slice(0, MAX_EXTRACTED_CHARS)}\n\n[Note: Document text truncated at ${MAX_EXTRACTED_CHARS.toLocaleString()} characters due to size limits.]`;
  }

  pruneAttachmentStore();
  const id = crypto.randomUUID();
  const record: StoredAttachment = {
    id,
    name: safeName,
    extension: ext,
    mimeType: canonicalMime,
    size: file.size,
    kind: 'document',
    inlineBase64,
    extractedText,
    createdAt: Date.now(),
  };
  attachmentStore.set(id, record);

  return {
    id,
    name: safeName,
    extension: ext,
    mimeType: canonicalMime,
    size: file.size,
    kind: 'document',
  };
}
