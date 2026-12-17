// declarations.d.ts

// expo-file-system/legacy 的官方类型定义不完整，此处补充旧版 API 的实用类型
declare module 'expo-file-system/legacy' {
  export const cacheDirectory: string | null;
  export const documentDirectory: string | null;
  export enum EncodingType {
    UTF8 = 'utf8',
    Base64 = 'base64',
  }
  export function readAsStringAsync(
    uri: string,
    options?: { encoding?: EncodingType | string },
  ): Promise<string>;
  export function writeAsStringAsync(
    uri: string,
    content: string,
    options?: { encoding?: EncodingType | string },
  ): Promise<void>;
}