// Fastest bulk IBAN checksum validator (Node built-ins only).
//
// One pass over the input bytes. Spaces are skipped and a-z upper-cased as
// they come; the first four cleaned characters are kept aside as `head`
// (their digit expansion is always 6 digits: two letters then two digits)
// while the rest feeds a running accumulator that is reduced mod 97
// whenever it passes 10^7, so it always stays a small integer and no
// BigInt is needed. At the end of a line the head is folded back in:
// the rearranged number is body * 10^6 + head.
// A line that cannot be valid (bad character, wrong shape, too long)
// flips `skip` and the rest of the line is only scanned for its LF.
// Valid iff the cleaned length is 15-34 and the rearranged mod-97 is 1.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir).find((f) => f.endsWith('.in'));
let buf = readFileSync(inDir + '/' + name);
let n = buf.length;
if (n > 0 && buf[n - 1] !== 10) {
  buf = Buffer.concat([buf, Buffer.from([10])]);
  n = buf.length;
}

let out = Buffer.allocUnsafe(n + 16);
let o = 0;
let pos = 0; // cleaned characters seen on this line
let acc = 0; // running value of characters from position 4 on
let head = 0; // digit expansion of the first four characters
let skip = 0; // line already known invalid; scan to LF only
let c0 = 88, c1 = 88, p0 = 88; // country letters ('X' default), pending first

for (let i = 0; i < n; i++) {
  const b = buf[i];
  if (b > 32) {
    if (skip) continue;
    let val, mult, up;
    if ((b - 48) >>> 0 < 10) { val = b - 48; mult = 10; up = b; }
    else if (((b | 32) - 97) >>> 0 < 26) { val = (b | 32) - 87; mult = 100; up = b & 223; }
    else { skip = 1; pos++; continue; }
    if (pos < 4) {
      if (pos < 2) {
        if (mult !== 100) { skip = 1; pos++; continue; }
        if (pos === 0) p0 = up;
        else { c0 = p0; c1 = up; }
      } else if (mult !== 10) { skip = 1; pos++; continue; }
      head = head * mult + val;
    } else if (pos === 34) {
      skip = 1; pos++; continue;
    } else {
      acc = acc * mult + val;
      if (acc > 10000000) acc %= 97;
    }
    pos++;
  } else if (b === 32) {
    continue;
  } else if (b === 10) {
    let valid = false;
    if (!skip && pos >= 15) {
      valid = ((acc % 97) * 1000000 + head) % 97 === 1;
    }
    if (o + 11 > out.length) {
      const grown = Buffer.allocUnsafe(out.length * 2 + 16);
      out.copy(grown);
      out = grown;
    }
    out[o++] = c0;
    out[o++] = c1;
    out[o++] = 32;
    if (valid) {
      out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68;
    } else {
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68;
    }
    out[o++] = 10;
    pos = 0; acc = 0; head = 0; skip = 0; c0 = 88; c1 = 88; p0 = 88;
  } else {
    skip = 1; pos++;
  }
}

writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out.subarray(0, o));
