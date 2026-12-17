/**
 * 笔记导出 / 导入工具（TXT / Word）
 * - 导出：TXT（标题+正文）、DOCX（标题用 Heading1，正文段落）
 * - 导入：读取本地 .txt / .docx，支持新建或覆盖已有笔记
 * 全部在客户端完成（本地应用，无后端依赖），中文/多行/换行往返保真。
 */
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import JSZip from 'jszip';
import { notes, Note } from '@/utils/storage';

export type ExportFormat = 'txt' | 'docx';

/** 清理文件名中的非法字符（Windows 文件系统保留字符等） */
export function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|\r\n\t]/g, '_').trim();
  return cleaned || '未命名';
}

function appDir(): string {
  return FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
}

/** 导出为 TXT（UTF-8，首行为标题，空行后为正文） */
export async function exportNoteAsTxt(note: Note): Promise<string> {
  const fileName = `${sanitizeFileName(note.title)}.txt`;
  const uri = `${appDir()}${fileName}`;
  const text = `${note.title}\n\n${note.content}\n`;
  await FileSystem.writeAsStringAsync(uri, text, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  return uri;
}

/** 导出为 DOCX（标题 Heading1，正文逐段） */
export async function exportNoteAsDocx(note: Note): Promise<string> {
  const children: Paragraph[] = [
    new Paragraph({ text: note.title || '无标题', heading: HeadingLevel.HEADING_1 }),
  ];
  const lines = (note.content || '').split(/\r?\n/);
  for (const line of lines) {
    children.push(new Paragraph({ children: [new TextRun(line || '')] }));
  }
  const doc = new Document({
    sections: [{ children }],
  });
  const base64 = await Packer.toBase64String(doc);
  const fileName = `${sanitizeFileName(note.title)}.docx`;
  const uri = `${appDir()}${fileName}`;
  await FileSystem.writeAsStringAsync(uri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return uri;
}

/** 导出并调起系统分享（可保存/发送到微信、网盘等） */
export async function exportNote(note: Note, format: ExportFormat): Promise<void> {
  const uri = format === 'txt' ? await exportNoteAsTxt(note) : await exportNoteAsDocx(note);
  const mime =
    format === 'txt'
      ? 'text/plain'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: mime,
      dialogTitle: `导出笔记：${note.title}`,
    });
  } else {
    // Web 等平台不支持系统分享，提示已生成文件位置
    throw new Error('当前设备不支持系统分享，文件已保存至本地缓存');
  }
}

/* ---------------- 导入 ---------------- */

export interface PickedNoteFile {
  uri: string;
  name: string;
  ext: string;
}

/** 选择本地 .txt / .docx 文件（支持多选） */
export async function pickNoteFiles(): Promise<PickedNoteFile[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'text/plain',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    copyToCacheDirectory: true,
    multiple: true,
  });
  if (result.canceled) return [];
  return result.assets.map((a) => {
    const name = a.name || '未命名';
    const ext = (name.split('.').pop() || '').toLowerCase();
    return { uri: a.uri, name, ext };
  });
}

export interface ParsedNoteFile {
  title?: string;
  content: string;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/** 解析 DOCX：提取标题（Heading/Title 样式段落）与正文段落 */
export function extractDocxText(xml: string): { title?: string; paragraphs: string[] } {
  const bodyMatch = xml.match(/<w:body>([\s\S]*?)<\/w:body>/);
  const bodyXml = bodyMatch ? bodyMatch[1] : xml;

  const paragraphs: string[] = [];
  let title: string | undefined;

  const pRegex = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(bodyXml)) !== null) {
    const inner = pMatch[1];

    // 拼接段落内所有 w:t 文本
    let text = '';
    const tRegex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:t(?:\s[^>]*)?\/>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(inner)) !== null) {
      if (tMatch[1] !== undefined) text += tMatch[1];
    }
    text = decodeXmlEntities(text);

    // 标题样式识别：Heading / Title / 标题
    const styleMatch = inner.match(/<w:pStyle w:val="([^"]+)"/);
    const isHeading =
      styleMatch && /[Hh]eading|[Tt]itle|标题|\bpStyle/.test(styleMatch[1]) && styleMatch[1] !== 'pStyle';

    if (isHeading && title === undefined && text.trim() !== '') {
      title = text.trim();
    } else {
      paragraphs.push(text);
    }
  }

  return { title, paragraphs };
}

/** 读取并解析单个文件为笔记内容 */
export async function parseNoteFile(file: PickedNoteFile): Promise<ParsedNoteFile> {
  const fallbackTitle =
    file.name.replace(/\.[^.]+$/, '').trim() || file.name || '无标题';

  if (file.ext === 'docx') {
    const base64 = await FileSystem.readAsStringAsync(file.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const zip = await JSZip.loadAsync(base64, { base64: true });
    const xmlFile = zip.file('word/document.xml');
    if (!xmlFile) {
      throw new Error(`「${file.name}」不是有效的 Word 文档`);
    }
    const xml = await xmlFile.async('string');
    const { title, paragraphs } = extractDocxText(xml);
    return { title: title || fallbackTitle, content: paragraphs.join('\n') };
  }

  // TXT：UTF-8 读取；符合「首行标题+空行+正文」时自动拆出标题
  const raw = await FileSystem.readAsStringAsync(file.uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let title: string | undefined;
  let bodyLines = lines;
  if (lines.length > 1 && lines[1].trim() === '') {
    const first = lines[0].trim();
    if (first) {
      title = first;
      bodyLines = lines.slice(2);
    }
  }
  // 去掉末尾多余空行，保留中间空行
  while (bodyLines.length > 0 && bodyLines[bodyLines.length - 1].trim() === '') {
    bodyLines.pop();
  }
  return { title: title || fallbackTitle, content: bodyLines.join('\n') };
}

export interface ImportResult {
  success: number;
  failed: number;
}

/** 按标题匹配目标笔记（用于覆盖更新时的自动匹配） */
export async function matchNoteByTitle(title?: string): Promise<Note | null> {
  if (!title) return null;
  const all = await notes.getAll();
  const t = title.trim().toLowerCase();
  return all.find((n) => n.title.trim().toLowerCase() === t) || null;
}

/**
 * 导入文件到笔记
 * @param mode create: 新建笔记；overwrite: 覆盖已有笔记（传 overwriteTarget 或按标题匹配）
 */
export async function importNoteFiles(
  files: PickedNoteFile[],
  mode: 'create' | 'overwrite',
  overwriteTarget?: Note | null,
): Promise<ImportResult> {
  let success = 0;
  let failed = 0;
  for (const file of files) {
    try {
      const parsed = await parseNoteFile(file);
      if (mode === 'create') {
        const title = parsed.title || file.name.replace(/\.[^.]+$/, '') || '无标题';
        await notes.create(title, parsed.content);
      } else {
        const target = overwriteTarget || (await matchNoteByTitle(parsed.title));
        if (!target) {
          throw new Error(`未找到标题为「${parsed.title || ''}」的笔记`);
        }
        await notes.update(target.id, {
          title: parsed.title || target.title,
          content: parsed.content,
        });
      }
      success += 1;
    } catch (e) {
      failed += 1;
    }
  }
  return { success, failed };
}