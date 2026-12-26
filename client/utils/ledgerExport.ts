/**
 * 记账导出 / 导入工具（Excel / CSV / TXT / Word）
 * - 导出：全部账单 → .xlsx / .csv / .txt / .docx（统一列：日期 | 类型 | 分类 | 金额 | 备注）
 * - 导入：本地 .csv / .txt / .xlsx / .docx → 自动识别表头列、日期、金额、类型与分类
 * 全部在客户端完成（本地应用，无后端依赖），中文/多行/换行往返保真。
 */
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType } from 'docx';
import JSZip from 'jszip';
import dayjs from 'dayjs';
import { ledger, storage, STORAGE_KEYS, generateId, LedgerRecord, LedgerRecordType } from '@/utils/storage';
import { LedgerCategory, PRESET_LEDGER_CATEGORIES } from '@/utils/ledgerCategories';
import { sanitizeFileName } from '@/utils/noteExport';
import { base64ToBytes, decodeTextBytes, isZipBytes } from '@/utils/textDecoding';

export type LedgerExportFormat = 'xlsx' | 'csv' | 'txt' | 'docx';

const HEADER = ['日期', '类型', '分类', '金额', '备注'];

/* ---------------- 通用工具 ---------------- */

function appDir(): string {
  return FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function encodeXmlEntities(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** 记录 → 导出行（日期 | 类型 | 分类 | 金额 | 备注） */
function recordToRow(r: LedgerRecord): string[] {
  return [
    r.date,
    r.type === 'income' ? '收入' : '支出',
    r.categoryName,
    String(Math.round(r.amount * 100) / 100),
    r.note || '',
  ];
}

/* ---------------- 导出：CSV ---------------- */

function csvEscape(cell: string): string {
  if (/[",\n\r]/.test(cell)) {
    return `"${cell.replace(/"/g, '""')}"`;
  }
  return cell;
}

export function buildCsv(rows: string[][]): string {
  // 带 BOM，保证 Excel/WPS 打开中文不乱码
  return '\uFEFF' + rows.map((r) => r.map(csvEscape).join(',')).join('\r\n') + '\r\n';
}

/* ---------------- 导出：TXT ---------------- */

export function buildTxt(rows: string[][]): string {
  // TXT 为行式纯文本，备注中的换行折叠为空格以保证每行一条记录
  return rows.map((r) => r.map((c) => c.replace(/\r?\n/g, ' ')).join('\t')).join('\n') + '\n';
}

/* ---------------- 导出：XLSX（极简工作簿，inlineStr） ---------------- */

function colName(index: number): string {
  let n = index + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** 生成单 sheet xlsx 的 base64（金额列为数字，其余为文本） */
export async function buildXlsxBase64(rows: string[][], sheetName = '账单'): Promise<string> {
  const sheetRows = rows
    .map((row, rIdx) => {
      const r = rIdx + 1;
      const cells = row
        .map((val, cIdx) => {
          const ref = `${colName(cIdx)}${r}`;
          const isAmountCol = cIdx === 3 && rIdx > 0;
          const num = isAmountCol ? Number(val) : NaN;
          if (isAmountCol && isFinite(num)) {
            return `<c r="${ref}"><v>${num}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${encodeXmlEntities(val)}</t></is></c>`;
        })
        .join('');
      return `<row r="${r}">${cells}</row>`;
    })
    .join('');

  const sheetXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="${encodeXmlEntities(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`;

  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `</Types>`;

  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const wbRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `</Relationships>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypes);
  zip.file('_rels/.rels', rootRels);
  zip.file('xl/workbook.xml', workbookXml);
  zip.file('xl/_rels/workbook.xml.rels', wbRels);
  zip.file('xl/worksheets/sheet1.xml', sheetXml);

  return zip.generateAsync({ type: 'base64' });
}

/* ---------------- 导出：DOCX（表格） ---------------- */

export async function buildDocxBase64(rows: string[][], title: string): Promise<string> {
  const header = rows[0] || HEADER;
  const body = rows.slice(1);
  const tableRows = [
    new TableRow({
      children: header.map(
        (h) =>
          new TableCell({
            children: [
              new Paragraph({
                children: [new TextRun({ text: h, bold: true })],
              }),
            ],
          }),
      ),
    }),
    ...body.map(
      (r) =>
        new TableRow({
          children: r.map(
            (cell) =>
              new TableCell({
                children: [new Paragraph({ children: [new TextRun(cell || '')] })],
              }),
          ),
        }),
    ),
  ];

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ text: title, heading: HeadingLevel.HEADING_1 }),
          new Paragraph({
            children: [new TextRun(`导出时间：${dayjs().format('YYYY-MM-DD HH:mm')}  共 ${body.length} 笔`)],
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: tableRows }),
        ],
      },
    ],
  });
  return Packer.toBase64String(doc);
}

/* ---------------- 导出入口 ---------------- */

export interface LedgerExportResult {
  uri: string;
  fileName: string;
  count: number;
}

/** 导出全部账单并调起系统分享 */
export async function exportLedgerRecords(format: LedgerExportFormat): Promise<LedgerExportResult> {
  const all = await ledger.getAll();
  if (all.length === 0) {
    throw new Error('还没有可导出的账单');
  }
  const sorted = [...all].sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1));
  const rows: string[][] = [HEADER, ...sorted.map(recordToRow)];

  const stamp = dayjs().format('YYYYMMDD_HHmm');
  const base = sanitizeFileName(`记账账单_${stamp}`);
  let fileName = '';
  let mime = '';
  const uriBase = `${appDir()}${base}`;

  if (format === 'xlsx') {
    fileName = `${base}.xlsx`;
    mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const b64 = await buildXlsxBase64(rows);
    await FileSystem.writeAsStringAsync(uriBase + '.xlsx', b64, { encoding: FileSystem.EncodingType.Base64 });
  } else if (format === 'csv') {
    fileName = `${base}.csv`;
    mime = 'text/csv';
    await FileSystem.writeAsStringAsync(uriBase + '.csv', buildCsv(rows), { encoding: FileSystem.EncodingType.UTF8 });
  } else if (format === 'txt') {
    fileName = `${base}.txt`;
    mime = 'text/plain';
    await FileSystem.writeAsStringAsync(uriBase + '.txt', buildTxt(rows), { encoding: FileSystem.EncodingType.UTF8 });
  } else {
    fileName = `${base}.docx`;
    mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const b64 = await buildDocxBase64(rows, '记账账单');
    await FileSystem.writeAsStringAsync(uriBase + '.docx', b64, { encoding: FileSystem.EncodingType.Base64 });
  }

  const uri = `${uriBase}.${format}`;
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: `导出记账账单（${sorted.length} 笔）` });
  } else {
    throw new Error('当前设备不支持系统分享，文件已生成在缓存目录');
  }
  return { uri, fileName, count: sorted.length };
}

/** 导出「导入模板」（表头 + 示例行），方便用户照格式准备表格 */
export async function exportLedgerTemplate(format: 'xlsx' | 'csv' = 'xlsx'): Promise<{ uri: string; fileName: string }> {
  const today = dayjs().format('YYYY-MM-DD');
  const rows: string[][] = [
    HEADER,
    [today, '支出', '三餐', '32.5', '午饭'],
    [today, '支出', '打车', '18', '加班回家'],
    [today, '收入', '工资', '8000', '月薪'],
  ];
  const base = sanitizeFileName('记账导入模板');
  const uri = `${appDir()}${base}.${format}`;
  const fileName = `${base}.${format}`;
  let mime = '';
  if (format === 'csv') {
    mime = 'text/csv';
    await FileSystem.writeAsStringAsync(uri, buildCsv(rows), { encoding: FileSystem.EncodingType.UTF8 });
  } else {
    mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const b64 = await buildXlsxBase64(rows, '账单');
    await FileSystem.writeAsStringAsync(uri, b64, { encoding: FileSystem.EncodingType.Base64 });
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: '记账导入模板' });
  } else {
    throw new Error('当前设备不支持系统分享，文件已生成在缓存目录');
  }
  return { uri, fileName };
}

/* ---------------- 导入：文件选择 ---------------- */

export interface PickedLedgerFile {
  uri: string;
  name: string;
  ext: string;
}

/** 选择本地账单文件（.csv / .txt / .xlsx / .docx） */
export async function pickLedgerFile(): Promise<PickedLedgerFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'text/csv',
      'text/comma-separated-values',
      'application/csv',
      'text/plain',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || result.assets.length === 0) return null;
  const a = result.assets[0];
  const name = a.name || '未命名';
  const ext = (name.split('.').pop() || '').toLowerCase();
  return { uri: a.uri, name, ext };
}

/* ---------------- 导入：文本 → 行 ---------------- */

/** 探测分隔符：, / Tab / ; / 中文逗号 / | */
function detectDelimiter(text: string): string {
  const sample = text.slice(0, 2000);
  const candidates: [string, RegExp][] = [
    [',', /,/g],
    ['\t', /\t/g],
    [';', /;/g],
    ['，', /，/g],
    ['|', /\|/g],
  ];
  let best = ',';
  let bestCount = 0;
  for (const [d, re] of candidates) {
    const count = (sample.match(re) || []).length;
    if (count > bestCount) {
      bestCount = count;
      best = d;
    }
  }
  return best;
}

/** 解析一行 CSV/分隔文本（支持引号包裹与转义） */
export function splitDelimitedLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuote = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuote = true;
    } else if (ch === delimiter) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseDelimitedText(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (text.trim() === '') return [];
  const delimiter = detectDelimiter(text);
  // 逐字符解析：支持引号包裹（引号内可含分隔符与换行）与 "" 转义
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuote = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuote) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuote = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell.trim() === '') {
      inQuote = true;
      cell = '';
      continue;
    }
    if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
      continue;
    }
    if (ch === '\n') {
      row.push(cell.trim());
      cell = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      continue;
    }
    cell += ch;
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

/* ---------------- 导入：XLSX 解析 ---------------- */

function colIndexFromRef(ref: string): number {
  const letters = (ref.match(/[A-Z]+/) || ['A'])[0];
  let n = 0;
  for (const ch of letters) {
    n = n * 26 + (ch.charCodeAt(0) - 64);
  }
  return n - 1;
}

/** 解析 xlsx 为二维字符串数组（取第一个 sheet） */
export async function parseXlsxBase64(base64: string): Promise<string[][]> {
  const zip = await JSZip.loadAsync(base64, { base64: true });

  // 共享字符串表（Excel 保存的文件常用）
  const shared: string[] = [];
  const sharedFile = zip.file('xl/sharedStrings.xml');
  if (sharedFile) {
    const xml = await sharedFile.async('string');
    const siRe = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
    let m: RegExpExecArray | null;
    while ((m = siRe.exec(xml)) !== null) {
      let text = '';
      const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
      let tm: RegExpExecArray | null;
      while ((tm = tRe.exec(m[1])) !== null) text += tm[1];
      shared.push(decodeXmlEntities(text));
    }
  }

  // 找第一个 worksheet
  let sheetFile = zip.file('xl/worksheets/sheet1.xml');
  if (!sheetFile) {
    const candidates = Object.keys(zip.files).filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/.test(p));
    if (candidates.length === 0) throw new Error('未找到工作表（sheet）');
    sheetFile = zip.file(candidates[0]);
  }
  if (!sheetFile) throw new Error('未找到工作表（sheet）');
  const sheetXml = await sheetFile.async('string');

  const rows: string[][] = [];
  const rowRe = /<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(sheetXml)) !== null) {
    const rowXml = rm[1];
    const cells: string[] = [];
    let nextIdx = 0;
    const cellRe = /<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rowXml)) !== null) {
      const attrs = cm[1] || '';
      const inner = cm[2] || '';
      const refMatch = attrs.match(/r="([A-Z]+\d+)"/);
      const idx = refMatch ? colIndexFromRef(refMatch[1]) : nextIdx;
      nextIdx = idx + 1;
      const typeMatch = attrs.match(/t="([^"]+)"/);
      const t = typeMatch ? typeMatch[1] : '';
      let val = '';
      if (t === 's') {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/);
        const i = v ? parseInt(v[1], 10) : NaN;
        val = isFinite(i) && shared[i] !== undefined ? shared[i] : '';
      } else if (t === 'inlineStr') {
        const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
        let tm: RegExpExecArray | null;
        while ((tm = tRe.exec(inner)) !== null) val += tm[1];
        val = decodeXmlEntities(val);
      } else {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/);
        val = v ? decodeXmlEntities(v[1]) : '';
      }
      while (cells.length < idx) cells.push('');
      cells[idx] = val.trim();
    }
    if (cells.some((c) => c !== '')) rows.push(cells);
  }
  return rows;
}

/* ---------------- 导入：DOCX 表格解析 ---------------- */

/** 解析 docx：优先按表格行提取，无表格时按段落文本行提取 */
export function extractDocxRows(xml: string): string[][] {
  const bodyMatch = xml.match(/<w:body>([\s\S]*?)<\/w:body>/);
  const bodyXml = bodyMatch ? bodyMatch[1] : xml;

  const rows: string[][] = [];
  const trRe = /<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g;
  let trm: RegExpExecArray | null;
  while ((trm = trRe.exec(bodyXml)) !== null) {
    const cells: string[] = [];
    const tcRe = /<w:tc(?:\s[^>]*)?>([\s\S]*?)<\/w:tc>/g;
    let tcm: RegExpExecArray | null;
    while ((tcm = tcRe.exec(trm[1])) !== null) {
      let text = '';
      const tRe = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
      let tm: RegExpExecArray | null;
      while ((tm = tRe.exec(tcm[1])) !== null) text += tm[1];
      cells.push(decodeXmlEntities(text).trim());
    }
    if (cells.some((c) => c !== '')) rows.push(cells);
  }
  if (rows.length > 0) return rows;

  // 无表格：按段落行 → 分隔符拆分
  const paragraphs: string[] = [];
  const pRe = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g;
  let pm: RegExpExecArray | null;
  while ((pm = pRe.exec(bodyXml)) !== null) {
    let text = '';
    const tRe = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRe.exec(pm[1])) !== null) text += tm[1];
    text = decodeXmlEntities(text).trim();
    if (text) paragraphs.push(text);
  }
  if (paragraphs.length === 0) return [];
  const delimiter = detectDelimiter(paragraphs.join('\n'));
  return paragraphs.map((p) => splitDelimitedLine(p, delimiter)).filter((r) => r.length > 1);
}

/* ---------------- 导入：行 → 记账记录 ---------------- */

export interface LedgerImportRecord {
  type: LedgerRecordType;
  amount: number;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  note?: string;
  date: string;
}

export interface LedgerParseResult {
  records: LedgerImportRecord[];
  failed: number;
  /** 「不计收支」等中性流水，整行跳过 */
  skipped: number;
  incomeCount: number;
  expenseCount: number;
  /** 分类未识别（归入「其他」）的数量 */
  fallbackCount: number;
  /** 分类识别统计（分类名 → 笔数），按笔数降序 */
  categoryStats: { name: string; count: number }[];
  /** 前 5 条预览 */
  preview: LedgerImportRecord[];
  /** 识别到的列（中文名，按 日期/类型/分类/金额/备注 顺序） */
  mappedColumns: string[];
  /** 是否存在表头行 */
  headerFound: boolean;
}

/** 常见分类说法 → 预设分类 id（用于按分类自动识别） */
const CATEGORY_ALIASES: Record<string, string> = {
  // 食
  吃饭: 'food_meals', 三餐: 'food_meals', 早餐: 'food_meals', 午餐: 'food_meals', 晚餐: 'food_meals',
  餐饮: 'food_meals', 伙食: 'food_meals', 饭: 'food_meals', 饮食: 'food_meals', 食堂: 'food_meals',
  买菜: 'food_meals', 菜: 'food_meals',
  零食: 'food_snack', 小吃: 'food_snack',
  外卖: 'food_delivery', 美团: 'food_delivery', 饿了么: 'food_delivery',
  水果: 'food_fruit',
  饮品: 'food_drinks', 奶茶: 'food_drinks', 咖啡: 'food_drinks', 甜点: 'food_drinks', 饮料: 'food_drinks',
  星巴克: 'food_drinks', 拿铁: 'food_drinks', 瑞幸: 'food_drinks',
  // 衣
  衣服: 'clothing_apparel', 服装: 'clothing_apparel', 服饰: 'clothing_apparel', 买衣服: 'clothing_apparel',
  鞋: 'clothing_shoes', 鞋子: 'clothing_shoes', 鞋包: 'clothing_shoes', 包包: 'clothing_shoes',
  配饰: 'clothing_accessory', 首饰: 'clothing_accessory',
  洗衣: 'clothing_laundry', 干洗: 'clothing_laundry', 洗衣护理: 'clothing_laundry',
  // 住
  房租: 'housing_rent', 房贷: 'housing_rent', 租金: 'housing_rent', 房租房贷: 'housing_rent',
  水电: 'housing_utility', 电费: 'housing_utility', 水费: 'housing_utility', 燃气: 'housing_utility',
  燃气费: 'housing_utility', 水电燃气: 'housing_utility',
  日用: 'housing_home', 家居: 'housing_home', 家居日用: 'housing_home',
  物业: 'housing_property', 物业费: 'housing_property',
  话费: 'housing_network', 网费: 'housing_network', 通讯: 'housing_network', 通讯网费: 'housing_network',
  // 行
  地铁: 'transport_metro', 公交: 'transport_metro', 公交地铁: 'transport_metro', 通勤: 'transport_metro',
  交通: 'transport_metro', 出行: 'transport_metro',
  打车: 'transport_taxi', 出租车: 'transport_taxi', 滴滴: 'transport_taxi', 网约车: 'transport_taxi',
  快车: 'transport_taxi', 专车: 'transport_taxi', 顺风车: 'transport_taxi',
  加油: 'transport_fuel', 油费: 'transport_fuel',
  单车: 'transport_bike', 共享单车: 'transport_bike', 骑行: 'transport_bike',
  机票: 'transport_travel', 火车: 'transport_travel', 高铁: 'transport_travel', 差旅: 'transport_travel',
  机票火车: 'transport_travel',
  // 其他
  日用百货: 'other_daily', 超市: 'other_daily', 购物: 'other_daily', 买东西: 'other_daily',
  医疗: 'other_medical', 看病: 'other_medical', 药店: 'other_medical', 买药: 'other_medical', 医疗健康: 'other_medical',
  娱乐: 'other_entertain', 电影: 'other_entertain', 游戏: 'other_entertain', 休闲: 'other_entertain',
  旅游: 'other_entertain', 娱乐休闲: 'other_entertain',
  学习: 'other_learn', 书籍: 'other_learn', 课程: 'other_learn', 教育: 'other_learn', 培训: 'other_learn',
  学习提升: 'other_learn',
  人情: 'other_gift', 礼物: 'other_gift', 红包: 'other_gift', 请客: 'other_gift', 人情往来: 'other_gift',
  // 常见记账 App（支付宝 / 微信 / 随手记）的分类名
  餐饮美食: 'food_meals', 食品酒水: 'food_meals', 饮食酒水: 'food_meals', 买菜做饭: 'food_meals',
  交通出行: 'transport_metro', 行车交通: 'transport_metro',
  服饰装扮: 'clothing_apparel', 衣服饰品: 'clothing_apparel', 服饰鞋包: 'clothing_apparel',
  住房物业: 'housing_property', 居家物业: 'housing_home', 住房: 'housing_rent',
  充值缴费: 'housing_utility', 生活缴费: 'housing_utility', 缴费: 'housing_utility',
  通讯物流: 'housing_network', 通讯缴费: 'housing_network',
  爱车养车: 'transport_fuel', 养车: 'transport_fuel', 汽车养护: 'transport_fuel',
  酒店旅游: 'transport_travel', 旅行: 'transport_travel', 旅游度假: 'other_entertain',
  文化休闲: 'other_entertain', 休闲娱乐: 'other_entertain', 运动户外: 'other_entertain',
  医疗保健: 'other_medical', 健康医疗: 'other_medical',
  学习进修: 'other_learn', 教育培训: 'other_learn', 学费: 'other_learn',
  转账红包: 'other_gift', 红包礼金: 'other_gift', 转账: 'other_gift', 礼金: 'other_gift',
  其他杂项: 'other_daily', 杂项: 'other_daily', 母婴亲子: 'other_daily', 母婴: 'other_daily',
  宠物: 'other_daily', 金融保险: 'other_daily', 保险: 'other_daily', 还款: 'other_daily', 信用卡: 'other_daily',
  红包收入: 'income_other', 退款: 'income_other', 报销: 'income_other', 转入: 'income_other',
  // 收入
  工资: 'income_salary', 薪水: 'income_salary', 月薪: 'income_salary',
  奖金: 'income_bonus', 年终奖: 'income_bonus', 绩效: 'income_bonus',
  理财: 'income_invest', 投资: 'income_invest', 利息: 'income_invest', 基金: 'income_invest', 股票: 'income_invest',
  兼职: 'income_side', 外快: 'income_side', 兼职外快: 'income_side',
  其他收入: 'income_other',
  // 一级分类简写（放在最后，避免抢占更精确的匹配）
  衣: 'clothing_apparel', 食: 'food_meals', 住: 'housing_home', 行: 'transport_metro',
};

/** 一级分类（衣/食/住/行/其他/收入）→ 该组默认二级分类 id */
const GROUP_DEFAULT_CATEGORY: Record<string, string> = {
  衣: 'clothing_apparel',
  食: 'food_meals',
  住: 'housing_home',
  行: 'transport_metro',
  其他: 'other_daily',
  收入: 'income_other',
  clothing: 'clothing_apparel',
  food: 'food_meals',
  housing: 'housing_home',
  transport: 'transport_metro',
  other: 'other_daily',
  income: 'income_other',
};

function fallbackCategory(type: LedgerRecordType): LedgerCategory {
  const id = type === 'income' ? 'income_other' : 'other_daily';
  return (
    PRESET_LEDGER_CATEGORIES.find((c) => c.id === id) || {
      id,
      name: type === 'income' ? '其他收入' : '日用百货',
      icon: 'help-circle',
      emoji: type === 'income' ? '✨' : '🧻',
      color: '#b09c88',
      type,
      group: type === 'income' ? 'income' : 'other',
    }
  );
}

/** 按名称 / id / 别名 / 包含关系，自动识别分类 */
export function resolveLedgerCategory(
  raw: string,
  type: LedgerRecordType,
  categories: LedgerCategory[],
): { category: LedgerCategory; fallback: boolean } {
  const text = (raw || '').trim();
  if (!text) {
    return { category: fallbackCategory(type), fallback: true };
  }
  // 1. id 精确
  let c = categories.find((x) => x.id === text);
  if (c) return { category: c, fallback: false };
  // 2. 名称精确（同类型优先）
  c = categories.find((x) => x.name === text && x.type === type) || categories.find((x) => x.name === text);
  if (c) return { category: c, fallback: false };
  // 3. 别名精确（需与记录类型一致，避免收入/支出串类）
  const aliasId = CATEGORY_ALIASES[text];
  if (aliasId) {
    c = categories.find((x) => x.id === aliasId);
    if (c && c.type === type) return { category: c, fallback: false };
  }
  // 3.5 一级分类（衣 / 食 / 住 / 行 / 其他 / 收入）→ 归入该组默认二级分类
  const groupId = GROUP_DEFAULT_CATEGORY[text] || GROUP_DEFAULT_CATEGORY[text.toLowerCase()];
  if (groupId) {
    c = categories.find((x) => x.id === groupId);
    if (c && c.type === type) return { category: c, fallback: false };
  }
  // 4. 名称包含（分类名包含输入 或 输入包含分类名，仅同类型）
  c = categories.find((x) => x.type === type && (x.name.includes(text) || text.includes(x.name)));
  if (c) return { category: c, fallback: false };
  // 5. 别名关键词包含（仅同类型）
  for (const key of Object.keys(CATEGORY_ALIASES)) {
    if (text.includes(key) || key.includes(text)) {
      c = categories.find((x) => x.id === CATEGORY_ALIASES[key]);
      if (c && c.type === type) return { category: c, fallback: false };
    }
  }
  return { category: fallbackCategory(type), fallback: true };
}

/** 金额解析：去货币符号、千分位、空白 */
export function parseLedgerAmount(raw: string): number | null {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw)
    .replace(/[¥￥$€,\s]/g, '')
    .replace(/元$/g, '')
    .replace(/[（）()]/g, '');
  if (cleaned === '') return null;
  const num = parseFloat(cleaned);
  if (!isFinite(num)) return null;
  return Math.abs(Math.round(num * 100) / 100);
}

/** 日期解析：支持 2025-12-25 / 2025/12/25 / 2025.12.25 / 2025年12月25日 / Excel 序列号 */
export function normalizeLedgerDate(raw: string): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  // Excel 日期序列号（约 1954~2064 年）
  if (/^\d{5}$/.test(s)) {
    const serial = parseInt(s, 10);
    if (serial >= 20000 && serial <= 60000) {
      const d = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
      return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
    }
  }
  // 8 位纯数字：20261201
  if (/^\d{8}$/.test(s)) {
    const y = parseInt(s.slice(0, 4), 10);
    const mo = parseInt(s.slice(4, 6), 10);
    const d = parseInt(s.slice(6, 8), 10);
    if (y >= 1900 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }
  const m = s.match(/^(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/);  if (m) {
    const y = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    if (y >= 1900 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }
  const m2 = s.match(/^(\d{4})\s*[-/.年]\s*(\d{1,2})$/);
  if (m2) {
    const y = parseInt(m2[1], 10);
    const mo = parseInt(m2[2], 10);
    if (y >= 1900 && mo >= 1 && mo <= 12) return `${y}-${pad2(mo)}-01`;
  }
  return null;
}

function parseLedgerType(raw: string): LedgerRecordType | null {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return null;
  // 数字/符号简写：1 = 收入，0 = 支出
  if (s === '1' || s === '+1') return 'income';
  if (s === '0' || s === '-1') return 'expense';
  if (s.includes('收入') || s.includes('income') || s === '+' || s.includes('入账') || s.includes('收益')) return 'income';
  if (s.includes('支出') || s.includes('expense') || s === '-' || s.includes('出账')) return 'expense';
  // 单字简写：收 / 支 / 入 / 出
  if (s === '收' || s === '入' || s === 'in') return 'income';
  if (s === '支' || s === '出' || s === 'out') return 'expense';
  return null;
}

interface ColumnMap {
  date: number;
  type: number;
  category: number;
  amount: number;
  note: number;
  /** 商品 / 交易对方等线索列（微信、支付宝账单没有分类列时用于推断分类） */
  goods: number;
}

/** 表头关键词（按优先级排列，先匹配到的关键词优先） */
const HEADER_KEYWORDS: Record<keyof ColumnMap, string[]> = {
  date: ['日期', '时间', 'date', 'time'],
  type: ['收/支', '收支', '收入支出', '收支类型', '类型', 'type'],
  category: ['分类', '类别', '科目', 'category'],
  amount: ['金额', 'amount', '数额', 'money', '花费', '钱'],
  note: ['备注', '说明', '摘要', 'note', 'memo', 'remark'],
  goods: ['商品', '交易对方', '交易对象', '商户', '用途', 'goods', 'merchant'],
};

/**
 * 识别表头列映射。
 * 兼容微信 / 支付宝账单等带多行说明的表头：在前 20 行内寻找表头行。
 * 无表头时返回默认列序（0日期 1类型 2分类 3金额 4备注）。
 */
function mapColumns(rows: string[][]): { headerFound: boolean; map: ColumnMap; dataStart: number } {
  const def: ColumnMap = { date: 0, type: 1, category: 2, amount: 3, note: 4, goods: -1 };
  if (rows.length === 0) return { headerFound: false, map: def, dataStart: 0 };
  const scanLimit = Math.min(rows.length, 20);
  for (let i = 0; i < scanLimit; i++) {
    const cells = (rows[i] || []).map((c) => (c || '').trim().toLowerCase());
    if (cells.length < 2) continue;
    const find = (kws: string[]): number => {
      for (const kw of kws) {
        const idx = cells.findIndex((c) => c !== '' && c.includes(kw));
        if (idx >= 0) return idx;
      }
      return -1;
    };
    const map: ColumnMap = {
      date: find(HEADER_KEYWORDS.date),
      type: find(HEADER_KEYWORDS.type),
      category: find(HEADER_KEYWORDS.category),
      amount: find(HEADER_KEYWORDS.amount),
      note: find(HEADER_KEYWORDS.note),
      goods: find(HEADER_KEYWORDS.goods),
    };
    const hits = Object.values(map).filter((x) => x >= 0).length;
    if (map.amount >= 0 && hits >= 2) {
      return { headerFound: true, map, dataStart: i + 1 };
    }
  }
  return { headerFound: false, map: def, dataStart: 0 };
}

/** 「不计收支」等中性流水类型（微信 / 支付宝账单） */
const NEUTRAL_TYPE_RE = /^(?:不计收支|不计入|中性|neutral|\/|-)$/i;
/** 备注占位符（账单里常用 / 或 - 表示空） */
const PLACEHOLDER_RE = /^[\\/—–-]+$/;

/** 二维行 → 记账记录（自动识别列、日期、金额、类型与分类） */
export function rowsToLedgerRecords(rows: string[][], categories: LedgerCategory[]): LedgerParseResult {
  const { headerFound, map, dataStart } = mapColumns(rows);
  const records: LedgerImportRecord[] = [];
  let failed = 0;
  let skipped = 0;
  let fallbackCount = 0;
  const statMap = new Map<string, number>();

  for (let i = dataStart; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => !c || !c.trim())) continue;

    const get = (idx: number): string => (idx >= 0 && idx < row.length ? String(row[idx] ?? '').trim() : '');

    const typeRaw = get(map.type);
    const goodsRaw = get(map.goods);
    const noteRaw = get(map.note);

    // 微信 / 支付宝账单里的「不计收支」中性流水，整行跳过
    if (NEUTRAL_TYPE_RE.test(typeRaw)) {
      skipped += 1;
      continue;
    }

    const amount = parseLedgerAmount(get(map.amount));
    if (amount === null || amount <= 0) {
      failed += 1;
      continue;
    }

    // 没有分类列时，用商品 / 交易对方列作为分类线索
    const catRaw = get(map.category) || goodsRaw;

    let type: LedgerRecordType | null = parseLedgerType(typeRaw);
    if (!type) {
      // 类型列缺失/无法识别时：按分类推断（收入类分类 → 收入），其余按支出
      if (catRaw) {
        const probe = resolveLedgerCategory(catRaw, 'expense', categories);
        type = probe.category.type === 'income' ? 'income' : 'expense';
      } else {
        type = 'expense';
      }
    }

    let resolved = resolveLedgerCategory(catRaw, type, categories);
    if (resolved.fallback && goodsRaw && goodsRaw !== catRaw) {
      const second = resolveLedgerCategory(goodsRaw, type, categories);
      if (!second.fallback) resolved = second;
    }
    const category = resolved.category;
    if (resolved.fallback) fallbackCount += 1;

    const date = normalizeLedgerDate(get(map.date));
    if (!date) {
      failed += 1;
      continue;
    }
    // 备注列里的 / 、- 等占位符视为空，回退用商品 / 交易对方
    const noteClean = noteRaw && !PLACEHOLDER_RE.test(noteRaw) ? noteRaw : '';
    const note = noteClean || goodsRaw || undefined;

    records.push({
      type,
      amount,
      categoryId: category.id,
      categoryName: category.name,
      categoryIcon: category.icon,
      categoryColor: category.color,
      note,
      date,
    });

    statMap.set(category.name, (statMap.get(category.name) || 0) + 1);
  }

  const categoryStats = Array.from(statMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const COLUMN_LABELS: Record<keyof ColumnMap, string> = {
    date: '日期',
    type: '类型',
    category: '分类',
    amount: '金额',
    note: '备注',
    goods: '商品',
  };
  const mappedColumns = (['date', 'type', 'category', 'amount', 'note'] as (keyof ColumnMap)[])
    .filter((k) => map[k] >= 0)
    .map((k) => COLUMN_LABELS[k]);

  return {
    records,
    failed,
    skipped,
    incomeCount: records.filter((r) => r.type === 'income').length,
    expenseCount: records.filter((r) => r.type === 'expense').length,
    fallbackCount,
    categoryStats,
    preview: records.slice(0, 5),
    mappedColumns,
    headerFound,
  };
}

/** SpreadsheetML 2003（Excel 另存的 XML 表格）：<Row><Cell><Data> */
function parseSpreadsheetXml(xml: string): string[][] {
  const rows: string[][] = [];
  const rowRe = /<Row(?:\s[^>]*)?>([\s\S]*?)<\/Row>/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(xml)) !== null) {
    const cells: string[] = [];
    const cellRe = /<Cell(?:\s[^>]*)?>([\s\S]*?)<\/Cell>/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rm[1])) !== null) {
      let text = '';
      const dataRe = /<Data(?:\s[^>]*)?>([\s\S]*?)<\/Data>/g;
      let dm: RegExpExecArray | null;
      while ((dm = dataRe.exec(cm[1])) !== null) text += dm[1];
      cells.push(decodeXmlEntities(text).trim());
    }
    rows.push(cells);
  }
  return rows;
}

/** HTML 表格（Excel 另存的 .xls 常见形态） */
function parseHtmlTable(html: string): string[][] {
  const rows: string[][] = [];
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trm: RegExpExecArray | null;
  while ((trm = trRe.exec(html)) !== null) {
    const cells: string[] = [];
    const tdRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let tdm: RegExpExecArray | null;
    while ((tdm = tdRe.exec(trm[1])) !== null) {
      const text = tdm[1]
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&amp;/gi, '&')
        .replace(/&#x?[0-9a-fA-F]+;/g, (entity: string) => {
          const isHex = entity[2] === 'x' || entity[2] === 'X';
          const num = parseInt(entity.slice(isHex ? 3 : 2, -1), isHex ? 16 : 10);
          return Number.isNaN(num) ? '' : String.fromCharCode(num);
        })
        .trim();
      cells.push(text);
    }
    if (cells.length > 0) rows.push(cells);
  }
  return rows;
}

/**
 * 兼容旧版 .xls：
 * - 实际是 xlsx（zip 容器）→ 返回 null，由上层按 xlsx 解析
 * - Excel 另存的 XML 表格（SpreadsheetML）/ HTML 表格 / 制表符文本 → 解析
 * - 真正的二进制 BIFF 无法解析 → 返回空数组
 */
function parseXlsLegacyBytes(bytes: Uint8Array): string[][] | null {
  if (isZipBytes(bytes)) return null;
  const { text } = decodeTextBytes(bytes);
  if (/<Workbook[\s>]/i.test(text) && /<Row[\s>]/i.test(text)) return parseSpreadsheetXml(text);
  if (/<table[\s>]/i.test(text)) return parseHtmlTable(text);
  return parseDelimitedText(text);
}

/** 读取并解析账单文件（.csv / .txt / .xlsx / .xls / .docx） */
export async function parseLedgerFile(file: PickedLedgerFile, categories: LedgerCategory[]): Promise<LedgerParseResult> {
  let rows: string[][] = [];

  if (file.ext === 'xlsx' || file.ext === 'xlsm') {
    const base64 = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
    rows = await parseXlsxBase64(base64);
  } else if (file.ext === 'docx') {
    const base64 = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
    const zip = await JSZip.loadAsync(base64, { base64: true });
    const xmlFile = zip.file('word/document.xml');
    if (!xmlFile) throw new Error(`「${file.name}」不是有效的 Word 文档`);
    const xml = await xmlFile.async('string');
    rows = extractDocxRows(xml);
  } else if (file.ext === 'xls') {
    const base64 = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
    const bytes = base64ToBytes(base64);
    const legacy = parseXlsLegacyBytes(bytes);
    if (legacy === null) {
      // 实为 xlsx 格式的 .xls 文件
      rows = await parseXlsxBase64(base64);
    } else if (legacy.length === 0) {
      throw new Error('旧版二进制 .xls 暂不支持，请在 Excel 中另存为 .xlsx 后再导入');
    } else {
      rows = legacy;
    }
  } else {
    // csv / txt / 其它文本：读取字节后自动识别 UTF-8 / UTF-16LE / GBK 编码
    const base64 = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
    const { text } = decodeTextBytes(base64ToBytes(base64));
    rows = parseDelimitedText(text);
  }

  if (rows.length === 0) {
    throw new Error('文件内容为空或无法识别');
  }
  const result = rowsToLedgerRecords(rows, categories);
  if (result.records.length === 0) {
    throw new Error('未识别到有效账单，请检查文件格式（需包含：日期、类型、分类、金额、备注列）');
  }
  return result;
}

/* ---------------- 导入：写入 ---------------- */

export interface LedgerImportResult {
  success: number;
  skipped: number;
  failed: number;
}

function dedupKey(r: { date: string; type: string; amount: number; categoryName: string; note?: string }): string {
  return `${r.date}|${r.type}|${Math.round(r.amount * 100)}|${r.categoryName}|${(r.note || '').trim()}`;
}

/**
 * 写入导入的记账记录
 * @param mode append：追加（自动跳过完全相同的重复记录）；overwrite：清空现有账单后写入
 */
export async function importLedgerRecords(
  records: LedgerImportRecord[],
  mode: 'append' | 'overwrite',
): Promise<LedgerImportResult> {
  const all: LedgerRecord[] = mode === 'overwrite' ? [] : (await storage.get<LedgerRecord[]>(STORAGE_KEYS.LEDGER_RECORDS)) || [];
  const alive = mode === 'overwrite' ? [] : (await ledger.getAll());
  const seen = new Set(alive.map(dedupKey));

  let success = 0;
  let skipped = 0;
  let failed = 0;
  const now = dayjs().toISOString();

  for (const rec of records) {
    const key = dedupKey(rec);
    if (mode === 'append' && seen.has(key)) {
      skipped += 1;
      continue;
    }
    try {
      const record: LedgerRecord = {
        id: generateId(),
        type: rec.type,
        amount: Math.round(rec.amount * 100) / 100,
        categoryId: rec.categoryId,
        categoryName: rec.categoryName,
        categoryIcon: rec.categoryIcon,
        categoryColor: rec.categoryColor,
        note: rec.note?.trim() || undefined,
        date: rec.date,
        createdAt: now,
        updatedAt: now,
      };
      all.push(record);
      seen.add(key);
      success += 1;
    } catch {
      failed += 1;
    }
  }

  if (mode === 'overwrite') {
    // 覆盖：清空原数据（含回收站中软删的旧记录）后写入
    await storage.set(STORAGE_KEYS.LEDGER_RECORDS, all);
  } else if (success > 0) {
    await storage.set(STORAGE_KEYS.LEDGER_RECORDS, all);
  }

  return { success, skipped, failed };
}
