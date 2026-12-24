import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import ExcelJS from 'exceljs';
import path from 'path';
import fs from 'fs';
import sharp from 'sharp';

const REPORT_TIMEZONE = 'Asia/Bangkok';
const RETURN_STOCK_LOG_TYPES = new Set(['RETURN', 'RESTOCK', 'RETURN_TO_STOCK']);

function isInverterCategory(category?: string | null): boolean {
  const cat = (category || '').trim().toLowerCase();
  if (!cat) return true;
  if (cat.includes('แบตเตอรี่') || cat.includes('battery')) return false;
  if (
    cat.includes('ออปติไมเซอร์') ||
    cat.includes('optimizer') ||
    cat.includes('ไมโครอินเวอร์เตอร์') ||
    cat.includes('micro') ||
    cat.includes('ปั๊มน้ำ') ||
    cat.includes('pump')
  ) {
    return false;
  }
  return cat.includes('อินเวอร์เตอร์') || cat.includes('inverter') || cat === 'inv';
}

function isReturnStockLog(log: any): boolean {
  const type = String(log?.type || '').trim().toUpperCase();
  return RETURN_STOCK_LOG_TYPES.has(type);
}

function getStockLogBalanceKey(log: any): string {
  const jobKey = log?.jobId || 'NO_JOB';
  const partKey = log?.sparePartId || log?.sparePart?.id || log?.id || 'NO_PART';
  return `${jobKey}::${partKey}`;
}

function getValidStockLogs(job: any): any[] {
  const logs = Array.isArray(job?.stockLogs) ? job.stockLogs : [];
  if (logs.length === 0) return [];

  // รวมยอดสุทธิตาม jobId + sparePartId เพื่อหักล้างยอดเบิก (ติดลบ) กับยอดคืนสต็อก (บวก)
  const netBalanceMap = new Map<string, number>();
  for (const log of logs) {
    if (!log || isReturnStockLog(log)) continue;
    const qty = Number(log.quantity || 0);
    const key = getStockLogBalanceKey(log);
    netBalanceMap.set(key, (netBalanceMap.get(key) || 0) + qty);
  }

  // คืนเฉพาะ log ฝั่งเบิกที่อะไหล่นั้นยังมี "ยอดเบิกค้างสุทธิ" (< 0)
  return logs
    .filter((log: any) => {
      if (!log || isReturnStockLog(log)) return false;
      const qty = Number(log.quantity || 0);
      if (qty >= 0) return false;
      const net = netBalanceMap.get(getStockLogBalanceKey(log)) ?? 0;
      return net < 0;
    })
    .map((log: any) => {
      const net = netBalanceMap.get(getStockLogBalanceKey(log)) ?? 0;
      const remainingAbs = Math.min(Math.abs(Number(log.quantity || 0)), Math.abs(net));
      return {
        ...log,
        remainingQuantity: remainingAbs,
      };
    });
}

function parseDateBoundary(value: string | null, endOfDay: boolean): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    const suffix = endOfDay ? 'T23:59:59.999+07:00' : 'T00:00:00.000+07:00';
    const parsed = new Date(`${y}-${m}-${d}${suffix}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  if (endOfDay && !trimmed.includes('T') && !trimmed.includes(':')) {
    parsed.setHours(23, 59, 59, 999);
  }
  return parsed;
}

function getRepairDateSource(job: any, validLogs: any[]): Date {
  const earliestLogTimestamp = validLogs
    .map((log: any) => {
      const rawDate = log?.createdAt || log?.loggedAt || log?.date;
      if (!rawDate) return NaN;
      const time = new Date(rawDate).getTime();
      return Number.isNaN(time) ? NaN : time;
    })
    .filter((t: number) => !Number.isNaN(t))
    .sort((a: number, b: number) => a - b)[0];

  if (earliestLogTimestamp !== undefined) {
    return new Date(earliestLogTimestamp);
  }
  if (job.closedAt) {
    return new Date(job.closedAt);
  }
  return new Date(job.createdAt);
}

function dedupeStockLogs(logs: any[]): any[] {
  const map = new Map<string, any>();
  for (const log of logs || []) {
    if (!log) continue;
    const key =
      log.id ??
      `${log.jobId ?? ''}-${log.sparePartId ?? ''}-${log.type ?? ''}-${log.createdAt ?? ''}-${log.quantity ?? ''}`;
    if (!map.has(key)) {
      map.set(key, log);
    }
  }
  return Array.from(map.values());
}

function buildItemDedupeKey(item: any, isBackupEntry: boolean): string {
  const logIds = getValidStockLogs(item)
    .map(
      (l: any, idx: number) =>
        l.id ?? `${l.sparePartId ?? ''}-${l.createdAt ?? ''}-${l.quantity ?? ''}-${idx}`
    )
    .sort()
    .join(',');

  // รวมคีย์ของเครื่องสำรองให้เป็นหนึ่งเดียว ไม่ให้ Job ที่ผูก backupDeviceId ซ้ำกับ BackupDevice
  if (item.backupDeviceId) {
    return `backup_device:${item.backupDeviceId}::${logIds}`;
  }

  const serialKey = (item.serialNumber || '').trim().toUpperCase();
  return `${isBackupEntry ? 'backup' : 'job'}:${item.id}:${serialKey}::${logIds}`;
}

export async function GET(request: Request) {
  try {
    const urlObj = new URL(request.url);
    const jobId = urlObj.searchParams.get('jobId');
    const startDate = parseDateBoundary(urlObj.searchParams.get('startDate'), false);
    const endDate = parseDateBoundary(urlObj.searchParams.get('endDate'), true);

    const whereCondition: any = jobId ? { id: jobId } : {};

    // 1. ดึงข้อมูลงานซ่อมปกติ (Jobs) พร้อม stockLogs (รวมทั้งเบิกและคืน RESTOCK เพื่อนำมาหักล้างยอด)
    const rawJobs = await prisma.job.findMany({
      where: whereCondition,
      include: {
        brand: true,
        backupDevice: {
          include: {
            brand: true,
          },
        },
        images: true,
        stockLogs: {
          include: {
            sparePart: true,
            images: true,
            user: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // ผูก StockLog ของ BackupDevice ผ่าน Job.backupDeviceId
    const backupLogsMap = new Map<string, any[]>();
    for (const job of rawJobs) {
      if (!job.backupDeviceId || !job.stockLogs?.length) continue;
      const existing = backupLogsMap.get(job.backupDeviceId) ?? [];
      backupLogsMap.set(job.backupDeviceId, dedupeStockLogs([...existing, ...job.stockLogs]));
    }

    // 2. ดึงข้อมูลเครื่องสำรอง (Backup Devices)
    const rawBackupDevices = await prisma.backupDevice.findMany({
      include: {
        brand: true,
        images: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const backupDevicesWithLogs = rawBackupDevices.map((dev) => ({
      ...dev,
      stockLogs: backupLogsMap.get(dev.id) ?? [],
    }));

    const backupAsJobs = backupDevicesWithLogs.map((dev) => ({
      id: dev.id,
      category: dev.category,
      brand: dev.brand,
      backupDevice: dev,
      backupDeviceId: dev.id,
      serialNumber: dev.serialNumber,
      model: dev.model,
      productNo: dev.productNo,
      createdAt: dev.createdAt,
      closedAt: dev.updatedAt,
      imageUrl: dev.imageUrl,
      images: dev.images || [],
      stockLogs: dev.stockLogs || [],
      faultLocation: 'LCD',
      responsibleParty: 'TMDA',
    }));

    const backupDeviceIds = new Set(rawBackupDevices.map((d) => d.id));
    const seenKeys = new Set<string>();
    const combinedList: any[] = [];

    for (const item of rawJobs) {
      // ข้าม Job ที่อ้างอิง BackupDevice ซึ่งมีอยู่ในรายการ backupAsJobs แล้ว เพื่อกันซ้ำสองชั้น
      if (item.backupDeviceId && backupDeviceIds.has(item.backupDeviceId)) {
        continue;
      }
      const normalized = {
        ...item,
        stockLogs: dedupeStockLogs(item.stockLogs || []),
      };
      const key = buildItemDedupeKey(normalized, false);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        combinedList.push(normalized);
      }
    }

    for (const item of backupAsJobs) {
      const normalized = {
        ...item,
        stockLogs: dedupeStockLogs(item.stockLogs || []),
      };
      const key = buildItemDedupeKey(normalized, true);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        combinedList.push(normalized);
      }
    }

    // กรองเฉพาะอินเวอร์เตอร์ของแบรนด์ Deye หรือ TMDA และ "ต้องมียอดเบิกอะไหล่ค้างสุทธิ (hasLogs)" เท่านั้น
    const jobs = combinedList.filter((job) => {
      if (jobId && job.id !== jobId && job.backupDeviceId !== jobId) {
        return false;
      }

      const brandName = job.brand?.name || job.backupDevice?.brand?.name;
      const isDeyeOrTmda = brandName === 'Deye' || brandName === 'TMDA';
      const categoryVal = (job as any).category || job.backupDevice?.category;
      const isInverter = isInverterCategory(categoryVal);

      const validLogs = getValidStockLogs(job);
      const hasLogs = validLogs.length > 0;
      const hasSerial = job.serialNumber || job.backupDevice?.serialNumber;

      if (!isDeyeOrTmda || !isInverter || !hasSerial || !hasLogs) {
        return false;
      }

      if (startDate || endDate) {
        const repairDateSource = getRepairDateSource(job, validLogs);
        const repairTime = repairDateSource.getTime();
        if (startDate && repairTime < startDate.getTime()) return false;
        if (endDate && repairTime > endDate.getTime()) return false;
      }

      return true;
    });

    jobs.sort((a, b) => {
      const dateA = getRepairDateSource(a, getValidStockLogs(a)).getTime();
      const dateB = getRepairDateSource(b, getValidStockLogs(b)).getTime();
      if (dateB !== dateA) return dateB - dateA;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const workbook = new ExcelJS.Workbook();

    const getImageBuffer = async (
      imgPath: string | null,
      _isNameplate: boolean = false
    ): Promise<Buffer | null> => {
      if (!imgPath || imgPath === '-') return null;
      try {
        let buffer: Buffer | null = null;

        if (imgPath.startsWith('data:image/')) {
          const base64Data = imgPath.split(';base64,').pop();
          if (base64Data) {
            buffer = Buffer.from(base64Data, 'base64');
          }
        } else {
          let cleanPath = imgPath;
          if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
            const parsedUrl = new URL(cleanPath);
            cleanPath = parsedUrl.pathname;
          }

          if (cleanPath.startsWith('/')) {
            cleanPath = cleanPath.slice(1);
          }

          const localPath = path.join(process.cwd(), 'public', cleanPath);
          if (fs.existsSync(localPath)) {
            buffer = fs.readFileSync(localPath);
          } else {
            const uploadFolderXPath = path.join(process.cwd(), 'public', 'uploads', cleanPath);
            if (fs.existsSync(uploadFolderXPath)) {
              buffer = fs.readFileSync(uploadFolderXPath);
            } else {
              const rootPath = path.join(process.cwd(), cleanPath);
              if (fs.existsSync(rootPath)) {
                buffer = fs.readFileSync(rootPath);
              } else if (imgPath.startsWith('http://') || imgPath.startsWith('https://')) {
                const res = await fetch(imgPath);
                if (res.ok) {
                  const arrayBuffer = await res.arrayBuffer();
                  buffer = Buffer.from(arrayBuffer);
                }
              }
            }
          }
        }

        if (buffer) {
          buffer = await sharp(buffer).rotate().jpeg({ quality: 90 }).toBuffer();
          return buffer;
        }
      } catch (err) {
        console.error('Error processing image buffer:', err);
      }
      return null;
    };

    const getProportionalSize = async (
      buffer: Buffer,
      maxWidth: number,
      maxHeight: number
    ) => {
      const metadata = await sharp(buffer).metadata();
      const origWidth = metadata.width || maxWidth;
      const origHeight = metadata.height || maxHeight;
      const ratio = origWidth / origHeight;

      let width = maxWidth;
      let height = width / ratio;

      if (height > maxHeight) {
        height = maxHeight;
        width = height * ratio;
      }

      return { width: Math.round(width), height: Math.round(height) };
    };

    // ==========================================
    // 1. SHEET 1: Repair Recording
    // ==========================================
    const ws1 = workbook.addWorksheet('Repair Recording');

    ws1.mergeCells('A1:M1');
    const titleCell1 = ws1.getCell('A1');
    titleCell1.value = 'Deye After-Sales Repair Records';
    titleCell1.font = { name: 'Calibri', size: 14, bold: true };
    titleCell1.alignment = { vertical: 'middle', horizontal: 'center' };
    ws1.getRow(1).height = 30;

    const headers1 = [
      'NO.',
      'Customer abbreviation*\n客户名称',
      'Repair Date*\n维修日期',
      'Inverter ID*\n逆变器ID',
      'Inverter Model*\n逆变器型号',
      'Inverter Specification\n逆变器规格',
      'Fault Problem Description*\n故障问题描述',
      'Produt SN*\n板子编码',
      'Repair Content*\n维修内容',
      'Fault Location*\n故障位置（位号）',
      'Responsible Party*\n责任方',
      'Repair Personnel*\n维修员',
      'Remark\n备注',
    ];
    ws1.addRow(headers1);
    const headerRow1 = ws1.getRow(2);
    headerRow1.height = 35;

    for (let c = 1; c <= 13; c++) {
      const cell = headerRow1.getCell(c);
      cell.font = { name: 'Calibri', size: 10, bold: true };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
      cell.border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
    }

    ws1.columns = [
      { key: 'no', width: 8 },
      { key: 'customer', width: 22 },
      { key: 'date', width: 16 },
      { key: 'inverterId', width: 20 },
      { key: 'model', width: 22 },
      { key: 'spec', width: 20 },
      { key: 'fault', width: 24 },
      { key: 'pcbaSn', width: 22 },
      { key: 'content', width: 50 },
      { key: 'location', width: 20 },
      { key: 'party', width: 16 },
      { key: 'personnel', width: 18 },
      { key: 'remark', width: 20 },
    ];

    let rowSeq1 = 1;
    for (const job of jobs) {
      const customer = job.brand?.name || job.backupDevice?.brand?.name || 'Deye';
      const validLogs = getValidStockLogs(job);
      const repairDateSource = getRepairDateSource(job, validLogs);
      const repairDate = repairDateSource.toLocaleDateString('en-GB', {
        timeZone: REPORT_TIMEZONE,
      });

      const inverterId = job.serialNumber || job.backupDevice?.serialNumber || '-';
      const model = job.model || job.backupDevice?.model || '-';
      const productNo = job.productNo || job.backupDevice?.productNo || '-';

      const spec = '-';
      const fault = 'Not working';
      const location = (job as any).faultLocation || 'LCD';
      const party = (job as any).responsibleParty || 'TMDA';

      const technicianFromLog = validLogs.find((log: any) => log.user?.name)?.user?.name;
      const personnel =
        technicianFromLog || (job as any).technician || (job as any).repairPersonnel || 'Arnon';

      const remark = job.backupDeviceId ? 'Backup Device Repair' : '';

      const content = validLogs
        .map(
          (log: any) =>
            log.sparePart?.boardType || log.sparePart?.category || log.sparePart?.name || '-'
        )
        .join('/');

      const r = ws1.addRow({
        no: rowSeq1++,
        customer,
        date: repairDate,
        inverterId,
        model,
        spec,
        fault,
        pcbaSn: productNo,
        content,
        location,
        party,
        personnel,
        remark,
      });
      r.height = 20;
      for (let col = 1; col <= 13; col++) {
        const cell = r.getCell(col);
        cell.font = { name: 'Calibri', size: 10 };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
      }
    }

    const lastDataRow1 = ws1.rowCount;
    if (lastDataRow1 >= 2) {
      ws1.autoFilter = {
        from: { row: 2, column: 1 },
        to: { row: lastDataRow1, column: 13 },
      };
    }

    // ==========================================
    // 2. SHEET 2: Fault Photo Recording
    // ==========================================
    const ws2 = workbook.addWorksheet('Fault Photo Recording');

    const maxLogs = Math.max(
      1,
      ...jobs.map((j) => {
        const validLogs = getValidStockLogs(j);
        return validLogs.length > 0 ? validLogs.length : 1;
      })
    );
    const totalCols = 2 + maxLogs * 2;

    ws2.getColumn(1).width = 8;
    ws2.getColumn(2).width = 24;
    for (let c = 3; c <= totalCols; c++) {
      ws2.getColumn(c).width = 26;
    }

    const headers2: string[] = ['NO.', 'Nameplate\n(铭牌)'];
    for (let i = 1; i <= maxLogs; i++) {
      headers2.push(`Fault Board ${i}\n(故障板 ${i})`);
      headers2.push('');
    }
    ws2.addRow(headers2);
    const headerRow2 = ws2.getRow(1);
    headerRow2.height = 30;

    for (let i = 0; i < maxLogs; i++) {
      const c1 = 3 + i * 2;
      const c2 = c1 + 1;
      ws2.mergeCells(1, c1, 1, c2);
    }

    for (let c = 1; c <= totalCols; c++) {
      const cell = headerRow2.getCell(c);
      cell.font = { name: 'Calibri', size: 10, bold: true };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
      cell.border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
    }

    let photoSeq = 1;
    for (const job of jobs) {
      const inverterId = job.serialNumber || job.backupDevice?.serialNumber || '-';
      const productNo = job.productNo || job.backupDevice?.productNo || '-';

      const imagesList = job.images || [];
      const nonBoardImages = imagesList.filter(
        (img: any) => !img.stockLogId && img.type !== 'DUAL_IMAGE'
      );

      const nameplatePath =
        (job as any).imageUrl ||
        (job as any).backupDevice?.imageUrl ||
        nonBoardImages.find(
          (img: any) =>
            img.type === 'NAMEPLATE' ||
            img.category === 'nameplate' ||
            img.type === 'BACKUP' ||
            img.type === 'SERIAL'
        )?.url ||
        nonBoardImages[0]?.url ||
        imagesList[0]?.url ||
        null;

      const validLogs = getValidStockLogs(job);
      const logs = validLogs.length > 0 ? validLogs : [null];

      const r1 = ws2.rowCount + 1;
      const r2 = r1 + 1;

      ws2.addRow([]);
      ws2.addRow([]);

      ws2.getRow(r1).height = 30;
      ws2.getRow(r2).height = 140;

      ws2.mergeCells(`A${r1}:A${r2}`);
      const cellA = ws2.getCell(`A${r1}`);
      cellA.value = photoSeq;
      cellA.alignment = { vertical: 'middle', horizontal: 'center' };
      cellA.font = { name: 'Calibri', size: 10, bold: true };

      const nameplateHeader = `Inverter ID: ${inverterId}\nProdut SN: ${productNo}`;
      const cellB1 = ws2.getCell(r1, 2);
      cellB1.value = nameplateHeader;
      cellB1.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cellB1.font = { name: 'Calibri', size: 9, bold: true };

      if (nameplatePath) {
        const buf = await getImageBuffer(nameplatePath, true);
        if (buf) {
          const proportionalSize = await getProportionalSize(buf, 180, 125);
          const imgId = workbook.addImage({ buffer: buf as any, extension: 'jpeg' });
          ws2.addImage(imgId, {
            tl: { col: 1.1, row: r2 - 1 + 0.05 },
            ext: proportionalSize,
          });
        }
      }

      for (let i = 0; i < maxLogs; i++) {
        const startCol = 3 + i * 2;
        const col1 = startCol;
        const col2 = startCol + 1;

        const log = logs[i] || null;
        const sp = log?.sparePart as any;
        const boardSn = sp
          ? sp.boardSerialNumber ||
            sp.boardModelCode ||
            sp.qrModelCode ||
            sp.code ||
            sp.serialNumber ||
            '-'
          : '-';

        const fullBoardPath = log?.images?.[0]?.url || null;
        const qrBoardPath = log?.images?.[1]?.url || null;

        const boardHeader = log ? `Inverter ID: ${inverterId}\nPCBA SN: ${boardSn}` : '-';

        ws2.mergeCells(r1, col1, r1, col2);
        const mergedHeaderCell = ws2.getCell(r1, col1);
        mergedHeaderCell.value = boardHeader;
        mergedHeaderCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        mergedHeaderCell.font = { name: 'Calibri', size: 9, bold: true };

        if (log) {
          if (fullBoardPath) {
            const buf = await getImageBuffer(fullBoardPath, false);
            if (buf) {
              const proportionalSize = await getProportionalSize(buf, 205, 135);
              const imgId = workbook.addImage({ buffer: buf as any, extension: 'jpeg' });
              ws2.addImage(imgId, {
                tl: { col: col1 - 1 + 0.08, row: r2 - 1 + 0.05 },
                ext: proportionalSize,
              });
            }
          }
          if (qrBoardPath) {
            const buf = await getImageBuffer(qrBoardPath, false);
            if (buf) {
              const proportionalSize = await getProportionalSize(buf, 205, 135);
              const imgId = workbook.addImage({ buffer: buf as any, extension: 'jpeg' });
              ws2.addImage(imgId, {
                tl: { col: col2 - 1 + 0.08, row: r2 - 1 + 0.05 },
                ext: proportionalSize,
              });
            }
          }
        }
      }

      for (let rowIdx = r1; rowIdx <= r2; rowIdx++) {
        for (let colIdx = 1; colIdx <= totalCols; colIdx++) {
          const cell = ws2.getCell(rowIdx, colIdx);
          cell.border = {
            top: { style: 'thin' },
            bottom: { style: 'thin' },
            left: { style: 'thin' },
            right: { style: 'thin' },
          };

          if (rowIdx === r1 && colIdx > 1) {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFD9E1F2' },
            };
          }
        }
      }

      photoSeq++;
    }

    // ==========================================
    // 3. SHEET 3: Sheet3
    // ==========================================
    const ws3 = workbook.addWorksheet('Sheet3');

    ws3.addRow(['NO.', 'Brand', 'Model', 'Inverter ID', 'Produt SN', 'Content', 'SN']);

    ws3.getColumn(1).width = 8;
    ws3.getColumn(2).width = 16;
    ws3.getColumn(3).width = 28;
    ws3.getColumn(4).width = 22;
    ws3.getColumn(5).width = 22;
    ws3.getColumn(6).width = 36;
    ws3.getColumn(7).width = 22;

    const headerRow3 = ws3.getRow(1);
    headerRow3.height = 25;
    for (let c = 1; c <= 7; c++) {
      const cell = headerRow3.getCell(c);
      cell.font = { name: 'Calibri', size: 11, bold: true };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
      cell.border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
    }

    let rowSeq3 = 1;
    for (const job of jobs) {
      const brand = job.brand?.name || job.backupDevice?.brand?.name || 'Deye';
      const model = job.model || job.backupDevice?.model || '-';
      const inverterId = job.serialNumber || job.backupDevice?.serialNumber || '-';
      const produtSn = job.productNo || job.backupDevice?.productNo || '-';

      const validLogs = getValidStockLogs(job);
      const logs = validLogs.length > 0 ? validLogs : [null];

      const startRow = ws3.rowCount + 1;
      const endRow = startRow + logs.length - 1;

      for (let i = 0; i < logs.length; i++) {
        const log = logs[i];
        const content = log?.sparePart
          ? log.sparePart.boardType || log.sparePart.category || log.sparePart.name || '-'
          : '-';

        const sp = log?.sparePart as any;
        const sn = sp
          ? sp.boardSerialNumber ||
            sp.boardModelCode ||
            sp.qrModelCode ||
            sp.code ||
            sp.serialNumber ||
            '-'
          : '-';

        const r = ws3.addRow([rowSeq3, brand, model, inverterId, produtSn, content, sn]);
        r.height = 20;

        for (let colIdx = 1; colIdx <= 7; colIdx++) {
          const cell = r.getCell(colIdx);
          cell.font = { name: 'Calibri', size: 10 };
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
          cell.border = {
            top: { style: 'thin' },
            bottom: { style: 'thin' },
            left: { style: 'thin' },
            right: { style: 'thin' },
          };
        }
      }

      if (endRow > startRow) {
        const mergeCols = ['A', 'B', 'C', 'D', 'E'];
        for (const colLetter of mergeCols) {
          ws3.mergeCells(`${colLetter}${startRow}:${colLetter}${endRow}`);
          ws3.getCell(`${colLetter}${startRow}`).alignment = {
            vertical: 'middle',
            horizontal: 'center',
          };
        }
      }

      rowSeq3++;
    }

    const lastDataRow3 = ws3.rowCount;
    if (lastDataRow3 >= 1) {
      ws3.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: lastDataRow3, column: 7 },
      };
    }

    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Disposition': `attachment; filename="Warranty_Claim_Report_${Date.now()}.xlsx"`,
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    });
  } catch (error) {
    console.error('Export Excel Error:', error);
    return NextResponse.json({ error: 'Failed to export excel' }, { status: 500 });
  }
}