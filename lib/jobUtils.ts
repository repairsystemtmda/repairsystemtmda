export const RETURNED_STATUS_CODES = new Set([
  '10',
  '11',
  'RETURN_BACKUP_AND_DELIVER',
  'RETURNED_SHIPPED',
  'RETURNED_CUSTOMER_PICKUP',
  'RETURNED',
  'DELIVERED',
  'CLOSED',
  'PICKUP',
  'DONE',
  'FINISHED',
  'SWAPPED_PERMANENT',
  'FINAL_SWAPPED_PERMANENT',
]);

export const PENDING_STATUS_CODES = new Set([
  'PENDING',
  'WAITING_FOR_REPAIR',
  'WAITING',
  'NEW',
  'DIAGNOSE',
]);

export function isInternalOrBackupJob(job: any): boolean {
  const customerName = String(job?.customerName || '').toLowerCase();
  return (
    Boolean(job?.backupDeviceId) ||
    customerName.includes('ซ่อมบำรุงในคลัง') ||
    customerName.includes('เครื่องสำรอง')
  );
}

export function isReturnedOrClosedStatus(rawStatus?: string | null): boolean {
  const status = String(rawStatus || '').trim();
  const upperStatus = status.toUpperCase();
  return (
    RETURNED_STATUS_CODES.has(upperStatus) ||
    status.includes('คืนเครื่องสำรอง') ||
    status.includes('ส่งมอบ') ||
    status.includes('ปิดงาน') ||
    status.includes('เคลมเครื่องใหม่') ||
    status.includes('สลับเปลี่ยนเครื่องสำรองให้ถาวร')
  );
}

export function matchJobStatus(job: any, statusFilter: string): boolean {
  const rawStatus = String(job?.status || '').trim();
  const currentStatus = rawStatus.toUpperCase();
  const upperFilter = String(statusFilter || '').trim().toUpperCase();

  if (upperFilter === 'ALL') return true;

  if (upperFilter === 'PENDING') {
    return PENDING_STATUS_CODES.has(currentStatus);
  }

  if (
    upperFilter === 'IN_PROGRESS' ||
    upperFilter === 'IN_REPAIR' ||
    upperFilter === 'REPAIRING'
  ) {
    return (
      ['IN_PROGRESS', 'IN_REPAIR', 'REPAIRING', 'กำลังซ่อม'].includes(currentStatus) ||
      rawStatus.includes('กำลังซ่อม')
    );
  }

  if (upperFilter === 'COMPLETED') {
    return (
      currentStatus === 'COMPLETED' ||
      currentStatus === 'COMPLETE' ||
      currentStatus === 'SUCCESS' ||
      currentStatus === 'COMPLETED_BY_DEYE' ||
      rawStatus.includes('ซ่อมเสร็จ')
    );
  }

  if (upperFilter === 'RETURNED' || upperFilter === 'RETURNED_CUSTOMER_PICKUP') {
    return isReturnedOrClosedStatus(rawStatus);
  }

  return currentStatus === upperFilter || currentStatus.includes(upperFilter);
}