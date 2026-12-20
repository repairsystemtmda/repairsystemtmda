export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import JobRestockClient from './JobRestockClient';

interface RestockPayloadItem {
  sparePartId: string;
  stockLogId?: string;
  quantity: number;
}

async function handleJobRestockAction(formData: FormData) {
  'use server';

  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  const purposeType = (formData.get('purposeType') as string) || 'JOB';
  const note = (formData.get('note') as string) || '';
  const itemsJson = formData.get('itemsJson') as string | null;

  let items: RestockPayloadItem[] = [];
  if (itemsJson) {
    try {
      const parsed = JSON.parse(itemsJson);
      if (Array.isArray(parsed)) {
        items = parsed;
      }
    } catch {
      throw new Error('ข้อมูลรายการคืนไม่ถูกต้อง');
    }
  }

  if (items.length === 0) {
    const sparePartId = formData.get('sparePartId') as string;
    const quantityStr = formData.get('quantity') as string;
    const stockLogId = (formData.get('stockLogId') as string) || undefined;

    if (!sparePartId || !quantityStr) {
      throw new Error('กรุณาเลือกอะไหล่และระบุจำนวน');
    }
    items = [{ sparePartId, stockLogId, quantity: parseInt(quantityStr, 10) }];
  }

  for (const item of items) {
    if (!item.sparePartId || !Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error('กรุณาเลือกอะไหล่และระบุจำนวนที่มากกว่า 0 ให้ครบทุกรายการ');
    }
  }

  await prisma.$transaction(async (tx) => {
    if (purposeType === 'JOB') {
      // รวมจำนวนคืนต่อ stockLogId กันกรณีเลือกซ้ำหลายแถว
      const groupedByLog = new Map<string, number>();
      for (const item of items) {
        if (!item.stockLogId) {
          throw new Error('กรุณาเลือกรายการประวัติการเบิกที่ต้องการคืน');
        }
        groupedByLog.set(
          item.stockLogId,
          (groupedByLog.get(item.stockLogId) || 0) + Math.floor(item.quantity)
        );
      }

      for (const [stockLogId, totalReturnQty] of groupedByLog.entries()) {
        const log = await tx.stockLog.findUnique({
          where: { id: stockLogId },
          include: { images: true },
        });
        if (!log) throw new Error('ไม่พบประวัติการเบิกนี้ในระบบ');

        const maxQty = Math.abs(log.quantity);
        if (totalReturnQty > maxQty) {
          throw new Error(`ไม่สามารถคืนเกินจำนวนที่เคยเบิกไปได้ (${maxQty} ชิ้น)`);
        }

        await tx.sparePart.update({
          where: { id: log.sparePartId },
          data: { stock: { increment: totalReturnQty } },
        });

        const newRestockLog = await tx.stockLog.create({
          data: {
            sparePartId: log.sparePartId,
            jobId: log.jobId,
            quantity: totalReturnQty,
            type: 'RESTOCK',
            note: note ? `คืนจากงานซ่อม: ${note}` : 'คืนอะไหล่เข้าคลังจากงานซ่อม',
            userId: userId || null,
          },
        });

        if (log.images && log.images.length > 0) {
          for (const img of log.images) {
            const typedImg = img as {
              jobId?: string | null;
              url?: string | null;
              imageUrl?: string | null;
              path?: string | null;
              type?: string | null;
              imageType?: string | null;
            };

            const imageUrl = typedImg.url || typedImg.imageUrl || typedImg.path || '';
            if (imageUrl && typedImg.jobId) {
              await tx.jobImage.create({
                data: {
                  jobId: typedImg.jobId,
                  stockLogId: newRestockLog.id,
                  url: imageUrl,
                  type: typedImg.type || typedImg.imageType || 'STOCK_LOG',
                },
              });
            }
          }
        }

        const remainingQty = maxQty - totalReturnQty;
        if (remainingQty <= 0) {
          await tx.stockLog.update({
            where: { id: stockLogId },
            data: { quantity: 0 },
          });
        } else {
          await tx.stockLog.update({
            where: { id: stockLogId },
            data: { quantity: log.quantity < 0 ? -remainingQty : remainingQty },
          });
        }
      }
    } else {
      for (const item of items) {
        const qty = Math.floor(item.quantity);
        await tx.sparePart.update({
          where: { id: item.sparePartId },
          data: { stock: { increment: qty } },
        });

        await tx.stockLog.create({
          data: {
            sparePartId: item.sparePartId,
            quantity: qty,
            type: 'RESTOCK',
            note: note || 'คืนอะไหล่เข้าคลัง (ทั่วไป)',
            userId: userId || null,
          },
        });
      }
    }
  });

  redirect('/dashboard/inventory/boards');
}

export default async function JobRestockPage() {
  const spareParts = await prisma.sparePart.findMany({
    orderBy: { name: 'asc' },
  });

  const jobsFromDb = await prisma.job.findMany({
    where: {
      stockLogs: {
        some: {
          quantity: { not: 0 },
        },
      },
      NOT: {
        OR: [
          { customerName: { contains: 'เครื่องสำรอง' } },
          { customerName: { contains: 'ซ่อมบำรุงในคลัง' } },
          { customerName: { startsWith: '[' } },
          { status: { contains: 'BACKUP' } },
        ],
      },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      stockLogs: {
        where: { quantity: { not: 0 } },
        include: { sparePart: true },
      },
    },
  });

  const formattedJobs = jobsFromDb.map((job) => {
    const fullSn = job.serialNumber || '';
    const snLast4 = fullSn.length >= 4 ? fullSn.slice(-4) : fullSn;

    return {
      id: `job-${job.id}`,
      jobNo: job.jobNo,
      customerName: job.customerName || 'ไม่ระบุชื่อลูกค้า',
      model: job.model || '-',
      serialNumber: fullSn,
      serialNumberLast4: snLast4,
      status: job.status || 'กำลังซ่อม',
      withdrawnParts: job.stockLogs.map((log) => ({
        stockLogId: log.id,
        sparePartId: log.sparePartId,
        sparePartName: log.sparePart.name,
        sparePartCode: log.sparePart.code,
        quantity: Math.abs(log.quantity),
      })),
    };
  });

  const backupsFromDb = await prisma.backupDevice.findMany({
    where: {
      status: { in: ['READY', 'AVAILABLE'] },
      serialNumber: { not: '' },
      jobs: {
        some: {
          stockLogs: { some: { quantity: { not: 0 } } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      jobs: {
        include: {
          stockLogs: {
            where: { quantity: { not: 0 } },
            include: { sparePart: true },
          },
        },
      },
    },
  });

  const formattedBackups = backupsFromDb
    .filter(
      (backup) =>
        backup.serialNumber &&
        backup.serialNumber.trim() !== '' &&
        backup.serialNumber !== '-'
    )
    .map((backup) => {
      const fullSn = backup.serialNumber || '';
      const snLast4 = fullSn.length >= 4 ? fullSn.slice(-4) : fullSn;

      const logMap = new Map<string, (typeof backup.jobs)[number]['stockLogs'][number]>();
      for (const j of backup.jobs) {
        for (const log of j.stockLogs) {
          if (log.quantity !== 0 && !logMap.has(log.id)) {
            logMap.set(log.id, log);
          }
        }
      }

      return {
        id: `backup-${backup.id}`,
        jobNo: `BACKUP-${fullSn}`,
        customerName: '[ซ่อมบำรุงในคลัง]',
        model: backup.model || '-',
        serialNumber: fullSn,
        serialNumberLast4: snLast4,
        status: `BACKUP_${backup.status}`,
        withdrawnParts: Array.from(logMap.values()).map((log) => ({
          stockLogId: log.id,
          sparePartId: log.sparePartId,
          sparePartName: log.sparePart.name,
          sparePartCode: log.sparePart.code,
          quantity: Math.abs(log.quantity),
        })),
      };
    });

  const allRestockJobs = [...formattedJobs, ...formattedBackups];

  return (
    <JobRestockClient
      spareParts={spareParts}
      jobs={allRestockJobs}
      actionHandler={handleJobRestockAction}
    />
  );
}