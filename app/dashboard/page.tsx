import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import {
  isBackupAvailable,
  isBackupBorrowed,
  isBackupInRepair,
  isBackupSwappedPermanent,
} from '@/lib/backupUtils';
import DashboardClient from './_components/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const period = resolvedSearchParams?.period || 'all';

  const session = await getServerSession();
  const currentUserEmail = session?.user?.email;

  const currentUser = currentUserEmail
    ? await prisma.user.findUnique({ where: { email: currentUserEmail } })
    : null;

  const role = (currentUser?.role || '').toUpperCase();
  const isAdmin = role === 'ADMIN';
  const isManager = role === 'MANAGER' || role === 'MANGER';

  const rawJobs = await prisma.job.findMany({
    orderBy: { createdAt: 'desc' },
  });

  const jobs = rawJobs.filter((job) => {
    const status = (job.status || '').toLowerCase();

    if (status.includes('cancelled') || status.includes('ยกเลิก')) {
      return false;
    }

    const customerName = (job.customerName || '').toLowerCase();
    if (customerName.includes('ซ่อมบำรุงในคลัง') || customerName.includes('เครื่องสำรอง')) {
      return false;
    }

    return true;
  });

  const backupDevices = await prisma.backupDevice.findMany();
  const spareParts = await prisma.sparePart.findMany();
  const lowStockCount = spareParts.filter((part) => part.stock <= part.minQuantity).length;

  const stockLogs = await prisma.stockLog.findMany({
    include: {
      sparePart: true,
      user: true,
    },
  });

  const totalJobs = jobs.length;
  const now = new Date();
  const currentDay = now.getDate();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  let pendingDiagnoseCount = 0;
  let waitingApprovalCount = 0;
  let inRepairCount = 0;
  let waitingDeyeSendCount = 0;
  let sentToDeyeCurrentCount = 0;
  let completedByDeyeCount = 0;
  let returnedCustomerCount = 0;
  let completedAllCount = 0;
  let thisMonthCompletedCount = 0;
  let todayCompletedCount = 0;

  jobs.forEach((job) => {
    const status = (job.status || '').trim();
    const upperStatus = status.toUpperCase();

    if (
      upperStatus === 'RETURN_BACKUP_AND_DELIVER' ||
      upperStatus === 'RETURNED_SHIPPED' ||
      upperStatus === 'RETURNED_CUSTOMER_PICKUP' ||
      upperStatus === 'RETURNED' ||
      upperStatus === 'DELIVERED' ||
      upperStatus === 'CLOSED' ||
      upperStatus === 'PICKUP' ||
      upperStatus === 'DONE' ||
      upperStatus === 'FINISHED' ||
      upperStatus === 'CLAIM_NEW_MACHINE' ||
      upperStatus === 'SWAPPED_PERMANENT' ||
      upperStatus === 'FINAL_SWAPPED_PERMANENT' ||
      status.includes('คืนเครื่องสำรอง') ||
      status.includes('ส่งมอบ') ||
      status.includes('คืน') ||
      status.includes('ปิดงาน') ||
      status.includes('เคลมเครื่องใหม่') ||
      status.includes('สลับเปลี่ยนเครื่องสำรองให้ถาวร') ||
      upperStatus.includes('RETURNED') ||
      upperStatus.includes('PICKUP') ||
      upperStatus.includes('DELIVERED') ||
      upperStatus.includes('CLOSED') ||
      upperStatus.includes('SUCCESS')
    ) {
      returnedCustomerCount += 1;
    } else if (
      upperStatus === 'COMPLETED_BY_DEYE' ||
      upperStatus.includes('COMPLETED_BY_DEYE') ||
      upperStatus.includes('DEYE ซ่อมเสร็จ') ||
      upperStatus.includes('ซ่อมเสร็จจาก DEYE') ||
      upperStatus.includes('ส่งกลับมาถึงร้าน')
    ) {
      completedByDeyeCount += 1;
    } else if (
      upperStatus === 'WAITING_DEYE_SEND' ||
      upperStatus.includes('WAITING_DEYE') ||
      upperStatus.includes('รอส่งเครื่องไป') ||
      upperStatus.includes('รอส่ง DEYE') ||
      upperStatus.includes('รอส่งเคลม')
    ) {
      waitingDeyeSendCount += 1;
    } else if (
      upperStatus === 'SENT_TO_DEYE' ||
      upperStatus.includes('SENT_TO_DEYE') ||
      upperStatus.includes('กำลังค้างอยู่') ||
      upperStatus.includes('ส่งเคลม DEYE อยู่')
    ) {
      sentToDeyeCurrentCount += 1;
    } else if (
      upperStatus === 'COMPLETED' ||
      upperStatus === 'COMPLETE' ||
      status.includes('ซ่อมเสร็จ')
    ) {
      completedAllCount += 1;
    } else if (
      upperStatus.includes('WAITING_FOR_APPROVAL') ||
      upperStatus.includes('APPROVAL') ||
      upperStatus.includes('รออนุมัติ') ||
      upperStatus.includes('ยืนยันราคา')
    ) {
      waitingApprovalCount += 1;
    } else if (
      upperStatus === 'IN_REPAIR' ||
      upperStatus === 'IN_PROGRESS' ||
      upperStatus === 'REPAIRING' ||
      upperStatus === 'กำลังซ่อม'
    ) {
      inRepairCount += 1;
    } else {
      pendingDiagnoseCount += 1;
    }
  });

  const completedJobsList = jobs.filter((job) => {
    const status = (job.status || '').trim();
    const upperStatus = status.toUpperCase();
    const isReturned =
      upperStatus === 'RETURN_BACKUP_AND_DELIVER' ||
      upperStatus === 'RETURNED_SHIPPED' ||
      upperStatus === 'RETURNED_CUSTOMER_PICKUP' ||
      upperStatus === 'RETURNED' ||
      upperStatus === 'DELIVERED' ||
      upperStatus === 'CLOSED' ||
      upperStatus === 'PICKUP' ||
      upperStatus === 'DONE' ||
      upperStatus === 'FINISHED' ||
      upperStatus === 'CLAIM_NEW_MACHINE' ||
      upperStatus === 'SWAPPED_PERMANENT' ||
      upperStatus === 'FINAL_SWAPPED_PERMANENT' ||
      status.includes('คืนเครื่องสำรอง') ||
      status.includes('ส่งมอบ') ||
      status.includes('คืน') ||
      status.includes('ปิดงาน') ||
      status.includes('เคลมเครื่องใหม่') ||
      status.includes('สลับเปลี่ยนเครื่องสำรองให้ถาวร') ||
      upperStatus.includes('RETURNED') ||
      upperStatus.includes('PICKUP') ||
      upperStatus.includes('DELIVERED') ||
      upperStatus.includes('CLOSED') ||
      upperStatus.includes('SUCCESS');
    const isCompleted =
      upperStatus === 'COMPLETED' || upperStatus === 'COMPLETE' || status.includes('ซ่อมเสร็จ');
    return isCompleted || isReturned;
  });

  thisMonthCompletedCount = completedJobsList.filter((job) => {
    const jobDate = new Date(job.closedAt || job.createdAt);
    return (
      !isNaN(jobDate.getTime()) &&
      jobDate.getMonth() === currentMonth &&
      jobDate.getFullYear() === currentYear
    );
  }).length;

  todayCompletedCount = completedJobsList.filter((job) => {
    const jobDate = new Date(job.closedAt || job.createdAt);
    return (
      !isNaN(jobDate.getTime()) &&
      jobDate.getDate() === currentDay &&
      jobDate.getMonth() === currentMonth &&
      jobDate.getFullYear() === currentYear
    );
  }).length;

  const monthlyStats: { [key: string]: number } = {};
  const monthNames = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(currentYear, currentMonth - i, 1);
    const mKey = `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
    monthlyStats[mKey] = 0;
  }

  jobs.forEach((job) => {
    const jobDate = new Date(job.createdAt);
    if (!isNaN(jobDate.getTime())) {
      const mKey = `${monthNames[jobDate.getMonth()]} ${String(jobDate.getFullYear()).slice(-2)}`;
      if (monthlyStats[mKey] !== undefined) {
        monthlyStats[mKey] += 1;
      }
    }
  });
  const maxMonthlyCount = Math.max(...Object.values(monthlyStats), 1);

  let backupAvailable = 0;
  let backupBorrowed = 0;
  let backupInRepair = 0;
  let backupWaitingDeye = 0;
  let backupSentDeye = 0;
  let backupCompletedDeye = 0;
  let backupSwappedPermanent = 0;

  backupDevices.forEach((device) => {
    const st = device.status;

    if (isBackupBorrowed(st)) {
      backupBorrowed += 1;
    } else if (isBackupInRepair(st)) {
      backupInRepair += 1;
    } else if (isBackupSwappedPermanent(st)) {
      backupSwappedPermanent += 1;
    } else {
      const upperSt = (st || '').trim().toUpperCase();
      if (
        upperSt === 'WAITING_DEYE_SEND' ||
        upperSt.includes('WAITING_DEYE') ||
        upperSt.includes('รอส่ง')
      ) {
        backupWaitingDeye += 1;
      } else if (
        upperSt === 'SENT_TO_DEYE' ||
        upperSt.includes('SENT_TO_DEYE') ||
        upperSt.includes('ส่ง DEYE')
      ) {
        backupSentDeye += 1;
      } else if (
        upperSt === 'COMPLETED_BY_DEYE' ||
        upperSt.includes('DEYE ซ่อมเสร็จ') ||
        upperSt.includes('ซ่อมเสร็จ')
      ) {
        backupCompletedDeye += 1;
      } else if (isBackupAvailable(st)) {
        backupAvailable += 1;
      }
    }
  });

  const normalizeCategory = (cat?: string) => {
    if (!cat) return 'อินเวอร์เตอร์';
    const c = cat.toLowerCase().trim();
    if (c.includes('inverter') || c.includes('อินเวอร์เตอร์')) {
      if (c.includes('pump') || c.includes('ปั๊มน้ำ')) return 'อินเวอร์เตอร์ปั๊มน้ำ';
      if (c.includes('micro') || c.includes('ไมโคร')) return 'ไมโครอินเวอร์เตอร์';
      return 'อินเวอร์เตอร์';
    }
    if (c.includes('optimizer') || c.includes('ออปติไมเซอร์')) return 'ออปติไมเซอร์';
    if (c.includes('battery') || c.includes('แบตเตอรี่')) return 'แบตเตอรี่';
    return cat;
  };

  const modelStats: { [key: string]: { completed: number; pending: number; total: number } } = {};
  jobs.forEach((job) => {
    const modelName = job.model || 'ไม่ระบุ Model';
    if (!modelStats[modelName]) {
      modelStats[modelName] = { completed: 0, pending: 0, total: 0 };
    }
    modelStats[modelName].total += 1;
    const status = (job.status || '').trim();
    const upperStatus = status.toUpperCase();
    const isCompleted =
      upperStatus === 'RETURN_BACKUP_AND_DELIVER' ||
      upperStatus === 'RETURNED_SHIPPED' ||
      upperStatus === 'RETURNED_CUSTOMER_PICKUP' ||
      upperStatus === 'RETURNED' ||
      upperStatus === 'DELIVERED' ||
      upperStatus === 'CLOSED' ||
      upperStatus === 'PICKUP' ||
      upperStatus === 'DONE' ||
      upperStatus === 'FINISHED' ||
      upperStatus === 'CLAIM_NEW_MACHINE' ||
      upperStatus === 'SWAPPED_PERMANENT' ||
      upperStatus === 'FINAL_SWAPPED_PERMANENT' ||
      status.includes('คืนเครื่องสำรอง') ||
      status.includes('ส่งมอบ') ||
      status.includes('คืน') ||
      status.includes('ปิดงาน') ||
      status.includes('เคลมเครื่องใหม่') ||
      status.includes('สลับเปลี่ยนเครื่องสำรองให้ถาวร') ||
      upperStatus.includes('COMPLETE') ||
      upperStatus.includes('SUCCESS') ||
      upperStatus.includes('RETURNED') ||
      job.closedAt != null;
    if (isCompleted) {
      modelStats[modelName].completed += 1;
    } else {
      modelStats[modelName].pending += 1;
    }
  });

  const categoryStats: { [key: string]: number } = {};
  jobs.forEach((job) => {
    const rawCat = (job as any).category || 'INVERTER';
    const cat = normalizeCategory(rawCat);
    categoryStats[cat] = (categoryStats[cat] || 0) + 1;
  });

  const backupModelStats: {
    [key: string]: {
      available: number;
      borrowed: number;
      swapped: number;
      other: number;
      total: number;
    };
  } = {};
  backupDevices.forEach((device) => {
    const modelName = device.model || 'ไม่ระบุ Model';
    if (!backupModelStats[modelName]) {
      backupModelStats[modelName] = {
        available: 0,
        borrowed: 0,
        swapped: 0,
        other: 0,
        total: 0,
      };
    }
    backupModelStats[modelName].total += 1;
    const st = device.status;

    if (isBackupBorrowed(st)) {
      backupModelStats[modelName].borrowed += 1;
    } else if (isBackupAvailable(st)) {
      backupModelStats[modelName].available += 1;
    } else if (isBackupSwappedPermanent(st)) {
      backupModelStats[modelName].swapped += 1;
    } else {
      backupModelStats[modelName].other += 1;
    }
  });

  const backupCategoryStats: { [key: string]: number } = {};
  backupDevices.forEach((device) => {
    const rawCat = device.category || 'INVERTER';
    const cat = normalizeCategory(rawCat);
    backupCategoryStats[cat] = (backupCategoryStats[cat] || 0) + 1;
  });

  let cutoffDate = new Date(0);
  if (period === '1m') {
    cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - 1);
  } else if (period === '3m') {
    cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - 3);
  } else if (period === '6m') {
    cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - 6);
  } else if (period === '1y') {
    cutoffDate = new Date();
    cutoffDate.setFullYear(cutoffDate.getFullYear() - 1);
  }

  const sparePartUsage: {
    [key: string]: {
      name: string;
      boardModelCode: string;
      category: string;
      compatibleModel: string;
      count: number;
    };
  } = {};
  const technicianStats: {
    [key: string]: { partsCompleted: number; completedJobs: number; importantActions: number };
  } = {};

  const getOrCreateTech = (name: string) => {
    if (!technicianStats[name]) {
      technicianStats[name] = { partsCompleted: 0, completedJobs: 0, importantActions: 0 };
    }
    return technicianStats[name];
  };

  stockLogs.forEach((log: any) => {
    const logDate = new Date(log.createdAt);
    if (period !== 'all' && logDate < cutoffDate) return;

    const techName = log.user?.name || log.user?.username || log.technicianName || log.userName;
    const logType = String(log.type || '').trim().toUpperCase();
    const note = String(log.note || '').trim().toLowerCase();
    const qtyNum = Number(log.quantity ?? log.change ?? 0);

    const isNonWithdraw =
      logType === 'IMPORT' ||
      logType === 'RESTOCK' ||
      logType === 'ADD' ||
      logType === 'STOCK_IN' ||
      logType === 'RETURN' ||
      logType === 'REGISTER' ||
      logType === 'BOARD_REGISTER' ||
      logType.includes('ADJUST') ||
      note.includes('คืนอะไหล่') ||
      note.includes('คืนเข้าคลัง') ||
      note.includes('เติมสต็อก') ||
      note.includes('admin ปรับสต็อก') ||
      note.includes('[admin');

    const isWithdraw =
      !isNonWithdraw &&
      (logType === 'USE_FOR_REPAIR' ||
        logType === 'REPAIR_DEDUCT' ||
        logType === 'GENERAL_WITHDRAW' ||
        logType.includes('WITHDRAW') ||
        qtyNum < 0);

    if (isWithdraw) {
      const usedQty = Math.abs(qtyNum) || 1;

      if (techName && techName !== 'ช่างทั่วไป') {
        const stats = getOrCreateTech(techName);
        stats.partsCompleted += usedQty;
      }

      if (log.sparePart) {
        const id = String(
          log.sparePartId ||
            log.sparePart.id ||
            log.sparePart.boardModelCode ||
            log.sparePart.name
        );
        const name = log.sparePart.name || '-';
        const boardModelCode = log.sparePart.boardModelCode || log.sparePart.code || '-';
        const category = log.sparePart.category || '-';
        const compatibleModel = log.sparePart.compatibleModel || log.sparePart.model || '-';

        if (!sparePartUsage[id]) {
          sparePartUsage[id] = { name, boardModelCode, category, compatibleModel, count: 0 };
        }
        sparePartUsage[id].count += usedQty;
      }
    }
  });

  jobs.forEach((job: any) => {
    const jobDate = new Date(job.createdAt);
    if (period !== 'all' && jobDate < cutoffDate) return;

    const techName = job.user?.name || job.technicianName || job.receiverName || job.userName;
    if (!techName || techName === 'ช่างทั่วไป') return;

    const stats = getOrCreateTech(techName);
    const status = (job.status || '').trim();
    const upperStatus = status.toUpperCase();

    const isImportantAction =
      upperStatus === 'PENDING' ||
      upperStatus === 'IN_REPAIR' ||
      upperStatus === 'REPAIRING' ||
      upperStatus === 'WAITING_DEYE_SEND' ||
      upperStatus === 'SENT_TO_DEYE' ||
      upperStatus === 'COMPLETED_BY_DEYE' ||
      upperStatus === 'RETURN_BACKUP_AND_DELIVER' ||
      upperStatus === 'RETURNED_SHIPPED' ||
      upperStatus === 'RETURNED_CUSTOMER_PICKUP' ||
      upperStatus === 'RETURNED' ||
      upperStatus === 'DELIVERED' ||
      upperStatus === 'CLOSED' ||
      upperStatus === 'CLAIM_NEW_MACHINE' ||
      upperStatus === 'SWAPPED_PERMANENT' ||
      upperStatus === 'FINAL_SWAPPED_PERMANENT' ||
      status.includes('เปิดใบงาน') ||
      status.includes('VVVIP') ||
      status.includes('ยืมเครื่องสำรอง') ||
      status.includes('เครื่องสำรอง') ||
      status.includes('พร้อมใช้งาน') ||
      status.includes('รอซ่อม') ||
      status.includes('ส่ง Deye') ||
      status.includes('ส่ง DEYE') ||
      status.includes('Deye ซ่อมเสร็จ') ||
      status.includes('ซ่อมเสร็จจาก DEYE') ||
      status.includes('เครมเครื่องใหม่') ||
      status.includes('เคลมเครื่องใหม่') ||
      status.includes('ส่งมอบ') ||
      status.includes('จัดส่ง') ||
      status.includes('รับเอง') ||
      status.includes('คืน') ||
      status.includes('สลับ');
    if (isImportantAction) {
      stats.importantActions += 1;
    }

    const isCompletedJob =
      upperStatus === 'COMPLETED' ||
      upperStatus === 'COMPLETE' ||
      upperStatus === 'RETURNED' ||
      upperStatus === 'DELIVERED' ||
      upperStatus === 'CLOSED' ||
      upperStatus === 'SUCCESS' ||
      job.closedAt != null ||
      status.includes('ซ่อมเสร็จ') ||
      status.includes('ปิดงาน') ||
      status.includes('ส่งมอบ');
    if (isCompletedJob) {
      stats.completedJobs += 1;
    }
  });

  const topSpareParts = Object.values(sparePartUsage)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const maxTechTotal =
    Object.keys(technicianStats).length > 0
      ? Math.max(
          ...Object.values(technicianStats).flatMap((t) => [
            t.partsCompleted,
            t.completedJobs,
            t.importantActions,
          ]),
          1
        )
      : 1;

  return (
    <DashboardClient
      isAdmin={isAdmin}
      isManager={isManager}
      lowStockCount={lowStockCount}
      totalJobs={totalJobs}
      pendingDiagnoseCount={pendingDiagnoseCount}
      waitingApprovalCount={waitingApprovalCount}
      inRepairCount={inRepairCount}
      completedAllCount={completedAllCount}
      todayCompletedCount={todayCompletedCount}
      thisMonthCompletedCount={thisMonthCompletedCount}
      returnedCustomerCount={returnedCustomerCount}
      waitingDeyeSendCount={waitingDeyeSendCount}
      sentToDeyeCurrentCount={sentToDeyeCurrentCount}
      completedByDeyeCount={completedByDeyeCount}
      modelStats={modelStats}
      categoryStats={categoryStats}
      monthlyStats={monthlyStats}
      maxMonthlyCount={maxMonthlyCount}
      backupTotalCount={backupDevices.length}
      backupAvailable={backupAvailable}
      backupBorrowed={backupBorrowed}
      backupInRepair={backupInRepair}
      backupWaitingDeye={backupWaitingDeye}
      backupSentDeye={backupSentDeye}
      backupCompletedDeye={backupCompletedDeye}
      backupSwappedPermanent={backupSwappedPermanent}
      backupModelStats={backupModelStats}
      backupCategoryStats={backupCategoryStats}
      topSpareParts={topSpareParts}
      technicianStats={technicianStats}
      maxTechTotal={maxTechTotal}
    />
  );
}