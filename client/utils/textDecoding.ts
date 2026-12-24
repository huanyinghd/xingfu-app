import { GBK_TABLE } from '@/utils/gbkTable';

/**
 * 文本字节解码工具（纯 JS 实现，不依赖 TextDecoder / atob，兼容 Hermes 与 Web）
 * - UTF-8（含 BOM）
 * - UTF-16LE（Excel「Unicode 文本」导出）
 * - GBK / GB2312（Windows、Excel 导出的中文 CSV）
 */

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
let b64Lookup: Int16Array | null = null;

function getB64Lookup(): Int16Array {
  if (!b64Lookup) {
    const table = new Int16Array(128).fill(-1);
    for (let i = 0; i < B64_CHARS.length; i++) {
      table[B64_CHARS.charCodeAt(i)] = i;
    }
    b64Lookup = table;
  }
  return b64Lookup;
}

/** base64 字符串 → 字节数组 */
export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Z0-9+/=]/gi, '');
  const lookup = getB64Lookup();
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4) + 3);
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = lookup[clean.charCodeAt(i)] ?? -1;
    const b = i + 1 < clean.length ? lookup[clean.charCodeAt(i + 1)] ?? -1 : -1;
    const c = i + 2 < clean.length ? lookup[clean.charCodeAt(i + 2)] ?? -1 : -1;
    const d = i + 3 < clean.length ? lookup[clean.charCodeAt(i + 3)] ?? -1 : -1;
    if (a < 0 || b < 0) break;
    out[p++] = (a << 2) | (b >> 4);
    if (c >= 0) out[p++] = ((b & 15) << 4) | (c >> 2);
    if (c >= 0 && d >= 0) out[p++] = ((c & 3) << 6) | d;
  }
  return out.subarray(0, p);
}

/** 严格 UTF-8 解码：遇到非法字节序列返回 null（用于判断是否为 GBK） */
export function decodeUtf8Strict(bytes: Uint8Array): string | null {
  const parts: string[] = [];
  let i = 0;
  const n = bytes.length;
  while (i < n) {
    const b = bytes[i];
    if (b < 0x80) {
      parts.push(String.fromCharCode(b));
      i += 1;
      continue;
    }
    let need = 0;
    let cp = 0;
    let min = 0;
    if (b >= 0xc2 && b <= 0xdf) {
      need = 1;
      cp = b & 0x1f;
      min = 0x80;
    } else if (b >= 0xe0 && b <= 0xef) {
      need = 2;
      cp = b & 0x0f;
      min = 0x800;
    } else if (b >= 0xf0 && b <= 0xf4) {
      need = 3;
      cp = b & 0x07;
      min = 0x10000;
    } else {
      return null;
    }
    if (i + need >= n) return null;
    for (let k = 1; k <= need; k++) {
      const cb = bytes[i + k];
      if ((cb & 0xc0) !== 0x80) return null;
      cp = (cp << 6) | (cb & 0x3f);
    }
    if (cp < min || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return null;
    parts.push(String.fromCodePoint(cp));
    i += need + 1;
  }
  return parts.join('');
}

/** GBK / GB2312 解码 */
export function decodeGbk(bytes: Uint8Array): string {
  const parts: string[] = [];
  let i = 0;
  const n = bytes.length;
  while (i < n) {
    const b = bytes[i];
    if (b < 0x80) {
      parts.push(String.fromCharCode(b));
      i += 1;
      continue;
    }
    if (b === 0x80) {
      parts.push('€');
      i += 1;
      continue;
    }
    if (b >= 0x81 && b <= 0xfe && i + 1 < n) {
      const t = bytes[i + 1];
      if (t >= 0x40 && t <= 0xfe && t !== 0x7f) {
        const code = GBK_TABLE.charCodeAt((b - 0x81) * 191 + (t - 0x40));
        if (code) {
          parts.push(String.fromCharCode(code));
          i += 2;
          continue;
        }
      }
    }
    i += 1;
  }
  return parts.join('');
}

function decodeUtf16le(bytes: Uint8Array, start: number): string {
  const parts: string[] = [];
  for (let i = start; i + 1 < bytes.length; i += 2) {
    parts.push(String.fromCharCode(bytes[i] | (bytes[i + 1] << 8)));
  }
  return parts.join('');
}

export interface DecodedText {
  text: string;
  encoding: 'utf-8' | 'gbk' | 'utf-16le';
}

/** 自动识别编码并解码：UTF-8（含 BOM）→ UTF-16LE（BOM）→ UTF-8 校验 → GBK 兜底 */
export function decodeTextBytes(bytes: Uint8Array): DecodedText {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    const rest = bytes.subarray(3);
    return { text: decodeUtf8Strict(rest) ?? decodeGbk(rest), encoding: 'utf-8' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { text: decodeUtf16le(bytes, 2), encoding: 'utf-16le' };
  }
  const utf8 = decodeUtf8Strict(bytes);
  if (utf8 !== null) return { text: utf8, encoding: 'utf-8' };
  return { text: decodeGbk(bytes), encoding: 'gbk' };
}

/** 判断字节是否为 zip 容器（xlsx / docx 实际格式） */
export function isZipBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}
