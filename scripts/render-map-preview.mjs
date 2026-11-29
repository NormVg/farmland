#!/usr/bin/env node
// Renders app/utils/world-map.json to a single PNG for whole-map composition review.
// Dependency-free: node:zlib supplies the IDAT deflate stream and CRC32 is hand-rolled.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const TILE_PX = 8;
const DEFAULT_OUTPUT = '/tmp/farmland-map.png';
const MAP_PATH = fileURLToPath(new URL('../app/utils/world-map.json', import.meta.url));

const GROUND_COLORS = {
  '.': '#6fae5c',
  '-': '#b89a6a',
  's': '#d9c489',
  '~': '#3f7fae',
  'f': '#d989b0',
  't': '#4f8a4c',
  'n': '#dfe9ef',
  'v': '#c2542f',
  'C': '#4a4f57',
  'B': '#8a6a44',
  'D': '#8a6a44',
  'A': '#8a6a44',
  'a': '#585149',
  'j': '#3f6a41',
  'm': '#5c6148',
  'g': '#8a8a8a',
  'i': '#b8d4de',
  'p': '#9a948a',
  'r': '#a86a4f',
  'X': '#2f343b',
};
const UNKNOWN_GROUND = '#ff00ff';
const LANDMARK_COLOR = '#ffd700';
const SPAWN_COLOR = '#ff0000';
const OBJECT_FILL = 0.58;
const OBJECT_OUTLINE = 0.32;

function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function shade(rgb, factor) {
  return [
    Math.round(rgb[0] * factor),
    Math.round(rgb[1] * factor),
    Math.round(rgb[2] * factor),
  ];
}

function loadMap() {
  const map = JSON.parse(readFileSync(MAP_PATH, 'utf8'));
  if (!Number.isInteger(map.width) || !Number.isInteger(map.height)) {
    throw new Error('world-map.json must declare integer width and height');
  }
  if (!Array.isArray(map.ground) || map.ground.length !== map.height) {
    throw new Error(`world-map.json ground must have ${map.height} rows`);
  }
  map.ground.forEach((row, index) => {
    if (typeof row !== 'string' || row.length !== map.width) {
      throw new Error(`world-map.json ground row ${index} must be ${map.width} characters`);
    }
  });
  if (!Array.isArray(map.objects) || !Array.isArray(map.landmarks)) {
    throw new Error('world-map.json must declare objects and landmarks arrays');
  }
  if (!map.spawn || !Number.isInteger(map.spawn.x) || !Number.isInteger(map.spawn.y)) {
    throw new Error('world-map.json must declare an integer spawn point');
  }
  return map;
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) === 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function encodePng(raw, width, height) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const map = loadMap();
const width = map.width * TILE_PX;
const height = map.height * TILE_PX;
const stride = 1 + width * 3;
const raw = Buffer.alloc(stride * height);

function setPixel(x, y, rgb) {
  if (x < 0 || y < 0 || x >= width || y >= height) return;
  const offset = y * stride + 1 + x * 3;
  raw[offset] = rgb[0];
  raw[offset + 1] = rgb[1];
  raw[offset + 2] = rgb[2];
}

function groundColorAt(tileX, tileY) {
  const char = map.ground[tileY][tileX];
  return hexToRgb(GROUND_COLORS[char] ?? UNKNOWN_GROUND);
}

for (let tileY = 0; tileY < map.height; tileY += 1) {
  for (let tileX = 0; tileX < map.width; tileX += 1) {
    const color = groundColorAt(tileX, tileY);
    for (let py = 0; py < TILE_PX; py += 1) {
      for (let px = 0; px < TILE_PX; px += 1) {
        setPixel(tileX * TILE_PX + px, tileY * TILE_PX + py, color);
      }
    }
  }
}

for (const object of map.objects) {
  const tileWidth = Math.max(1, Math.floor(object.width ?? 1));
  const tileHeight = Math.max(1, Math.floor(object.height ?? 1));
  const startX = Math.max(0, Math.floor(object.x));
  const startY = Math.max(0, Math.floor(object.y));
  const endX = Math.min(map.width, Math.ceil(object.x + tileWidth));
  const endY = Math.min(map.height, Math.ceil(object.y + tileHeight));
  const x0 = startX * TILE_PX;
  const y0 = startY * TILE_PX;
  const x1 = endX * TILE_PX;
  const y1 = endY * TILE_PX;
  for (let py = y0; py < y1; py += 1) {
    for (let px = x0; px < x1; px += 1) {
      const ground = groundColorAt(Math.floor(px / TILE_PX), Math.floor(py / TILE_PX));
      const onOutline = px === x0 || px === x1 - 1 || py === y0 || py === y1 - 1;
      setPixel(px, py, shade(ground, onOutline ? OBJECT_OUTLINE : OBJECT_FILL));
    }
  }
}

for (const landmark of map.landmarks) {
  setPixel(
    landmark.x * TILE_PX + TILE_PX / 2,
    landmark.y * TILE_PX + TILE_PX / 2,
    hexToRgb(LANDMARK_COLOR),
  );
}

setPixel(
  map.spawn.x * TILE_PX + TILE_PX / 2,
  map.spawn.y * TILE_PX + TILE_PX / 2,
  hexToRgb(SPAWN_COLOR),
);

const outputPath = resolve(process.argv[2] ?? DEFAULT_OUTPUT);
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, encodePng(raw, width, height));
console.log(`Wrote ${outputPath} (${width}x${height})`);
