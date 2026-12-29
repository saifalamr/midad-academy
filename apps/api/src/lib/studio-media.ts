import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { httpError } from './access';
import { config } from '../config';
import { prisma } from './prisma';
export const assetPrefix = '/stitch/studio/';
export const bundled = new Set([
  '/stitch/avatar_knight_3d.png',
  '/stitch/avatar_lion_3d.png',
  '/stitch/avatar_parrot_3d.png',
  '/stitch/avatar_robot_3d.png',
  '/stitch/avatar_scientist_3d.png',
  '/stitch/badge_trophy_gold.png',
  '/stitch/celebration_mascot.png',
  '/stitch/game_camel_3d.png',
  '/stitch/game_cat_3d.png',
  '/stitch/game_world_letters.png',
  '/stitch/game_world_pet.png',
  '/stitch/game_world_stories.png',
  '/stitch/hero_mascot_art.png',
  '/stitch/journey_island_letters.png',
  '/stitch/lesson_sun_3d.png',
  '/stitch/midad-logo.png',
  '/stitch/pet_bird_3d.png',
  '/stitch/pet_dragon_3d.png',
  '/stitch/pet_falcon_3d.png',
  '/stitch/pet_fox_companion.png',
  '/stitch/pet_habitat_garden.png',
  '/stitch/pet_rabbit_3d.png',
  '/stitch/placement_apple.png',
  '/stitch/placement_book.png',
  '/stitch/student_avatar_zaid.png',
  '/stitch/teacher_omar_avatar.png',
  '/stitch/teacher_sara_avatar.png',
  '/stitch/world_challenge_arena.png',
  '/stitch/world_listening_island.png',
  '/stitch/world_reading_castle.png',
  '/stitch/world_word_forest.png',
  '/stitch/world_writing_academy.png',
]);
export const configured = () =>
  Boolean(
    config.CLOUDINARY_CLOUD_NAME && config.CLOUDINARY_API_KEY && config.CLOUDINARY_API_SECRET
  );
const fail = () => httpError(400, 'Invalid media / ملف غير صالح');
export async function decodeAsset(bytes: Buffer, mime: string) {
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw fail();
  if (['audio/wav', 'audio/x-wav'].includes(mime)) {
    // Canonical PCM16 only. Reject auxiliary chunks and trailing data.
    if (
      bytes.length <= 44 ||
      bytes.toString('latin1', 0, 4) !== 'RIFF' ||
      bytes.readUInt32LE(4) !== bytes.length - 8 ||
      bytes.toString('latin1', 8, 16) !== 'WAVEfmt ' ||
      bytes.readUInt32LE(16) !== 16 ||
      bytes.readUInt16LE(20) !== 1 ||
      bytes.readUInt16LE(34) !== 16 ||
      bytes.toString('latin1', 36, 40) !== 'data' ||
      bytes.readUInt32LE(40) !== bytes.length - 44
    )
      throw fail();
    const channels = bytes.readUInt16LE(22),
      rate = bytes.readUInt32LE(24),
      stride = channels * 2;
    if (
      ![1, 2].includes(channels) ||
      rate < 8000 ||
      rate > 48000 ||
      bytes.readUInt32LE(28) !== stride * rate ||
      bytes.readUInt16LE(32) !== stride ||
      (bytes.length - 44) % stride
    )
      throw fail();
    return {
      bytes,
      info: { format: 'wav', channels, rate, duration: (bytes.length - 44) / stride / rate },
    };
  }
  try {
    if (
      !(
        (mime === 'image/png' && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') ||
        (mime === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
        (mime === 'image/webp' &&
          bytes.toString('latin1', 0, 4) === 'RIFF' &&
          bytes.toString('latin1', 8, 12) === 'WEBP')
      )
    )
      throw fail();
    const image = sharp(bytes, { limitInputPixels: 12000000, failOn: 'warning' });
    const meta = await image.metadata();
    if (
      !['png', 'jpeg', 'webp'].includes(meta.format) ||
      mime !== 'image/' + meta.format ||
      meta.width > 4096 ||
      meta.height > 4096 ||
      (meta.pages ?? 1) > 1
    )
      throw fail();
    const decoded = await image
      .rotate()
      .webp({ lossless: true })
      .toBuffer({ resolveWithObject: true });
    const { width, height } = decoded.info;
    if (decoded.data.length > 5 * 1024 * 1024) throw fail();
    return { bytes: decoded.data, info: { format: 'webp', width, height, alpha: meta.hasAlpha } };
  } catch {
    throw fail();
  }
}
export async function storeAsset(input: Buffer, mime: string) {
  const { bytes, info } = await decodeAsset(input, mime);
  if (!configured()) throw httpError(503, 'Cloudinary unavailable / التخزين غير مهيأ');
  const id = randomUUID(),
    publicId = 'arabic-platform/game-studio/' + id;
  const resource = info.format === 'wav' ? 'video' : 'image';
  try {
    const saved = await new Promise<UploadApiResponse>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { public_id: publicId, type: 'authenticated', overwrite: false, resource_type: resource },
          (e, r) => (e || !r ? reject(Error()) : resolve(r))
        )
        .end(bytes);
    });
    if (
      saved.public_id !== publicId ||
      saved.format !== info.format ||
      saved.resource_type !== resource
    )
      throw fail();
    return { id, payload: { ...info, size: bytes.length, ref: assetPrefix + id } };
  } catch {
    throw httpError(502, 'Asset upload failed / تعذر حفظ الملف');
  }
}
export function download(id: string, format: string) {
  if (!configured()) throw httpError(503, 'Storage unavailable');
  return cloudinary.utils.private_download_url('arabic-platform/game-studio/' + id, format, {
    resource_type: format === 'wav' ? 'video' : 'image',
    type: 'authenticated',
    attachment: false,
    expires_at: Math.floor(Date.now() / 1000) + 600,
  });
}
const fields = new Set([
  'imageUrl',
  'audioUrl',
  'promptAudioUrl',
  'background',
  'player',
  'audio',
  'portrait',
  'art',
  'image',
  'instructionAudioUrl',
]);
export function mediaRefs(v: unknown) {
  const refs = new Map<string, boolean>();
  function walk(x: unknown, depth: number) {
    if (depth > 20) throw fail();
    if (x && typeof x === 'object')
      for (const [key, value] of Object.entries(x)) {
        if (fields.has(key) && typeof value === 'string' && value) {
          const audio = key.toLowerCase().includes('audio');
          if (refs.has(value) && refs.get(value) !== audio) throw fail();
          refs.set(value, audio);
        } else walk(value, depth + 1);
      }
  }
  walk(v, 0);
  if (refs.size > 150) throw fail();
  return refs;
}
// Run only on authorized gameplay projections, never on arbitrary user content.
export async function resolveMedia(value: unknown, admin = false) {
  const ids = [...mediaRefs(value).keys()]
    .filter((u) => u.startsWith(assetPrefix))
    .map((u) => u.slice(assetPrefix.length));
  if (!ids.length) return value;
  const rows = await prisma.gameStudioRevision.findMany({
    where: { id: { in: ids }, kind: 'ASSET', ...(!admin ? { status: 'PUBLISHED' } : {}) },
    select: { id: true, payload: true },
  });
  const urls = new Map(
    rows.map((r) => [assetPrefix + r.id, download(r.id, (r.payload as { format: string }).format)])
  );
  return JSON.parse(
    JSON.stringify(value, (k, v: unknown) =>
      fields.has(k) && typeof v === 'string' ? (urls.get(v) ?? v) : v
    )
  ) as unknown;
}

// Legacy playback links are browser-only. Never proxy or follow redirects here.
export function audioLink(value: string) {
  if (!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+\//i.test(value) || value.includes('\\'))
    return false;
  try {
    const { hostname } = new URL(value);
    return (
      /\.[a-z]{2,}$/i.test(hostname) &&
      !/\.(localhost|local|internal|lan|home|onion)$/i.test(hostname)
    );
  } catch {
    return false;
  }
}

export function recordingHeader(bytes: Buffer, mime: string) {
  if (bytes.length < 16 || bytes.length > 5 * 1024 * 1024) return false;
  const tag = bytes.toString('latin1', 0, 4);
  switch (mime) {
    case 'audio/ogg':
      return tag === 'OggS' && bytes[4] === 0;
    case 'audio/webm':
      return bytes.readUInt32BE() === 0x1a45dfa3 && bytes.subarray(0, 80).includes('webm');
    case 'audio/mp4':
      return bytes.toString('latin1', 4, 8) === 'ftyp';
    case 'audio/mpeg':
      return tag.startsWith('ID3') || (bytes[0] === 255 && (bytes[1] & 224) === 224);
    case 'audio/wav':
    case 'audio/x-wav':
      return (
        tag === 'RIFF' &&
        bytes.readUInt32LE(4) === bytes.length - 8 &&
        bytes.toString('latin1', 8, 12) === 'WAVE' &&
        bytes.includes('fmt ') &&
        bytes.includes('data')
      );
    default:
      return false;
  }
}
