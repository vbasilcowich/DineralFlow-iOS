#!/usr/bin/env node
// Draws the app icon and the launch image: a gauge with the three regimes of
// the reading (risk aversion, mixed, risk appetite) and a needle.
//
//   npm run icon                 writes assets/images/icon.png and splash-icon.png
//   npm run icon -- some/folder  writes them somewhere else, to look at them first
//
// It needs nothing installed. Each shape is described by its distance to a
// point, which gives smooth edges without drawing anything larger first, and
// the PNG files are written by hand. To change the design, change the numbers
// below and run it again.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const SIZE = 1024;
const ASSETS = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "images");

// The colours of the app (constants/shell.ts), brightened where they sit on
// the dark background of the icon.
const ICON = {
  backgroundTop: "#27354A",
  backgroundBottom: "#18202C",
  riskOff: "#D4687A",
  mixed: "#E8E2D6",
  riskOn: "#4DB58C",
  needle: "#F4F1EB",
  hubDot: "#1F2A3A",
};
const LAUNCH = {
  riskOff: "#8C3A44",
  mixed: "#1F2A3A",
  riskOn: "#2D7E61",
  needle: "#1F2A3A",
  hubDot: "#F4F1EB",
};

// The gauge, in the units of a 1024-point square.
const GAUGE = {
  radius: 320,
  halfWidth: 40,
  // Degrees left empty between two segments.
  gap: 5,
  needleAngle: 47,
  needleLength: 236,
  needleBase: 26,
  needleTip: 10,
  hub: 52,
  hubDot: 20,
};

const rgb = (hex) => [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
const radians = (degrees) => (degrees * Math.PI) / 180;

// Distance from a point to an arc with round ends. Angles run anticlockwise
// from the right, as on paper.
function arcDistance(x, y, centre, radius, halfWidth, from, to) {
  const dx = x - centre.x;
  const dy = centre.y - y;
  const angle = Math.atan2(dy, dx);
  if (angle >= to && angle <= from) {
    return Math.abs(Math.hypot(dx, dy) - radius) - halfWidth;
  }
  const end = (at) => Math.hypot(dx - radius * Math.cos(at), dy - radius * Math.sin(at));
  return Math.min(end(from), end(to)) - halfWidth;
}

// Distance to a rod that is thicker at its base than at its tip.
function needleDistance(x, y, base, tip, baseRadius, tipRadius) {
  const length = Math.hypot(tip.x - base.x, tip.y - base.y);
  const ux = (tip.x - base.x) / length;
  const uy = (tip.y - base.y) / length;
  const along = (x - base.x) * ux + (y - base.y) * uy;
  const across = Math.abs((x - base.x) * uy - (y - base.y) * ux);
  const slope = (baseRadius - tipRadius) / length;
  const run = Math.sqrt(1 - slope * slope);
  const side = across * -slope + along * run;
  if (side < 0) {
    return Math.hypot(across, along) - baseRadius;
  }
  if (side > run * length) {
    return Math.hypot(across, along - length) - tipRadius;
  }
  return across * run + along * slope - baseRadius;
}

// The gauge as a list of shapes, drawn in order. `scale` enlarges it around
// the middle of the square.
function gaugeLayers(colours, scale) {
  const unit = (value) => value * scale;
  const radius = unit(GAUGE.radius);
  const halfWidth = unit(GAUGE.halfWidth);
  // The drawing is as tall as the arc plus the lower half of the hub.
  const height = radius + halfWidth + unit(GAUGE.hub);
  const centre = { x: SIZE / 2, y: (SIZE - height) / 2 + radius + halfWidth };

  // How far a round end reaches past the end of its arc, as an angle.
  const cap = (Math.asin(halfWidth / radius) * 180) / Math.PI;
  const span = (180 - 2 * cap - 2 * (2 * cap + GAUGE.gap)) / 3;
  const starts = [180 - cap, 180 - cap - span - 2 * cap - GAUGE.gap, cap + span];
  const segments = [colours.riskOff, colours.mixed, colours.riskOn].map((colour, index) => ({
    colour: rgb(colour),
    distance: (x, y) =>
      arcDistance(x, y, centre, radius, halfWidth, radians(starts[index]), radians(starts[index] - span)),
  }));

  const tip = {
    x: centre.x + unit(GAUGE.needleLength) * Math.cos(radians(GAUGE.needleAngle)),
    y: centre.y - unit(GAUGE.needleLength) * Math.sin(radians(GAUGE.needleAngle)),
  };
  const circle = (size) => (x, y) => Math.hypot(x - centre.x, y - centre.y) - unit(size);

  return [
    ...segments,
    {
      colour: rgb(colours.needle),
      distance: (x, y) => needleDistance(x, y, centre, tip, unit(GAUGE.needleBase), unit(GAUGE.needleTip)),
    },
    { colour: rgb(colours.needle), distance: circle(GAUGE.hub) },
    { colour: rgb(colours.hubDot), distance: circle(GAUGE.hubDot) },
  ];
}

// Paints the layers over a background. With no background the picture keeps
// its transparency, which is what the launch image needs.
function paint(layers, background) {
  const channels = background ? 3 : 4;
  const pixels = Buffer.alloc(SIZE * SIZE * channels);

  for (let row = 0; row < SIZE; row += 1) {
    const base = background ? background(row / (SIZE - 1)) : [0, 0, 0];
    for (let column = 0; column < SIZE; column += 1) {
      // Colour is kept multiplied by its opacity while the layers pile up.
      let [red, green, blue] = base;
      let opacity = background ? 1 : 0;

      for (const layer of layers) {
        const cover = Math.min(1, Math.max(0, 0.5 - layer.distance(column + 0.5, row + 0.5)));
        if (cover > 0) {
          red = red * (1 - cover) + layer.colour[0] * cover;
          green = green * (1 - cover) + layer.colour[1] * cover;
          blue = blue * (1 - cover) + layer.colour[2] * cover;
          opacity = opacity * (1 - cover) + cover;
        }
      }

      const at = (row * SIZE + column) * channels;
      const visible = opacity > 0 ? opacity : 1;
      pixels[at] = Math.round(red / visible);
      pixels[at + 1] = Math.round(green / visible);
      pixels[at + 2] = Math.round(blue / visible);
      if (channels === 4) {
        pixels[at + 3] = Math.round(opacity * 255);
      }
    }
  }

  return { pixels, channels };
}

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value = CRC_TABLE[(value ^ byte) & 0xff] ^ (value >>> 8);
  }
  return (value ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

// An 8-bit PNG: plain colour for three channels, colour with transparency
// for four.
export function encodePng({ pixels, channels }, size = SIZE) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = channels === 4 ? 6 : 2;

  const rowLength = size * channels;
  const rows = Buffer.alloc((rowLength + 1) * size);
  for (let row = 0; row < size; row += 1) {
    pixels.copy(rows, row * (rowLength + 1) + 1, row * rowLength, (row + 1) * rowLength);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// The icon has no transparency and no rounded corners: iOS rounds it itself
// and the App Store refuses an icon that is not fully opaque.
export function drawIcon() {
  const [top, bottom] = [rgb(ICON.backgroundTop), rgb(ICON.backgroundBottom)];
  const background = (down) => top.map((value, index) => value + (bottom[index] - value) * down);
  return paint(gaugeLayers(ICON, 1), background);
}

// The launch image is shown small, on the background colour set in app.json,
// so the gauge fills more of its square.
export function drawLaunchImage() {
  return paint(gaugeLayers(LAUNCH, 1.3), null);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const output = process.argv[2] ? resolve(process.argv[2]) : ASSETS;
  mkdirSync(output, { recursive: true });
  for (const [name, picture] of [
    ["icon.png", drawIcon()],
    ["splash-icon.png", drawLaunchImage()],
  ]) {
    const file = join(output, name);
    writeFileSync(file, encodePng(picture));
    console.log(`wrote ${file}`);
  }
}
