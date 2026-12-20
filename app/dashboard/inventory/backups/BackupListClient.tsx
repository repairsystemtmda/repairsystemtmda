'use client';

import Link from 'next/link';
import {
  CheckCircle2,
  ArrowRightLeft,
  Wrench,
  Send,
  RotateCcw,
  Clock,
  Truck,
  Box,
  Wifi,
  Edit3,
  User,
} from 'lucide-react';
import DeleteButton from './../boards/_components/DeleteButton';
import { useLanguage } from '@/context/LanguageContext';

const CLOSED_JOB_STATUSES = [
  'SWAPPED_PERMANENT',
  'RETURNED_CUSTOMER_PICKUP',
  'RETURNED_SHIPPED',
  'RETURN_BACKUP_AND_DELIVER',
  'CANCELLED',
];

function isInternalMaintenanceLabel(value?: string | null) {
  if (!value) return false;
  return /ซ่อมบำรุงในคลัง|ซ่อมเครื่องสำรอง/i.test(String(value));
}

export interface BackupListClientProps {
  backups: any[];
  query: string;
  status: string;
  category: string;
  brand: string;
  page: number;
  totalPages: number;
  totalCount: number;
  deleteBackupAction: (formData: FormData) => Promise<void>;
}

export default function BackupListClient({
  backups,
  query,
  status,
  category,
  brand,
  page,
  totalPages,
  totalCount,
  deleteBackupAction,
}: BackupListClientProps) {
  const { t } = useLanguage();

  const getStatusBadge = (st: string) => {
    switch (st?.toUpperCase()) {
      case 'AVAILABLE':
      case 'READY':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-xs whitespace-nowrap">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            {t('พร้อมใช้งาน', 'Available')}
          </span>
        );
      case 'IN_USE':
      case 'BORROWED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-600 text-white shadow-xs whitespace-nowrap">
            <ArrowRightLeft className="w-3 h-3 shrink-0" />
            {t('กำลังยืมใช้งาน', 'In Use')}
          </span>
        );
      case 'MAINTENANCE':
      case 'IN_REPAIR':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-600 text-white shadow-xs whitespace-nowrap">
            <Wrench className="w-3 h-3 shrink-0" />
            {t('ซ่อมบำรุง', 'Maintenance')}
          </span>
        );
      case 'WAITING_DEYE_SEND':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-orange-500 text-white shadow-xs whitespace-nowrap">
            <Truck className="w-3 h-3 shrink-0" />
            {t('รอส่ง Deye', 'Pending Deye')}
          </span>
        );
      case 'SENT_TO_DEYE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-600 text-white shadow-xs whitespace-nowrap">
            <Send className="w-3 h-3 shrink-0" />
            {t('ส่ง Deye แล้ว', 'Sent to Deye')}
          </span>
        );
      case 'COMPLETED_BY_DEYE':
      case 'DEYE_REPAIRED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-600 text-white shadow-xs whitespace-nowrap">
            <RotateCcw className="w-3 h-3 shrink-0" />
            {t('Deye ซ่อมเสร็จ', 'Deye Repaired')}
          </span>
        );
      case 'SWAPPED':
      case 'SWAPPED_PERMANENT':
      case 'FINAL_SWAPPED_PERMANENT':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-700 text-white shadow-xs whitespace-nowrap">
            <ArrowRightLeft className="w-3 h-3 shrink-0" />
            {t('สลับเปลี่ยนเครื่องสำรองให้ถาวร', 'Permanent Swap')}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500 text-white shadow-xs whitespace-nowrap">
            <Clock className="w-3 h-3 shrink-0" />
            {st || t('รอดำเนินการ', 'Pending')}
          </span>
        );
    }
  };

  const formatCategoryDisplay = (cat: string) => {
    if (!cat) return t('อินเวอร์เตอร์', 'Inverter');
    const lower = cat.toLowerCase();
    if (
      lower === 'inverter' ||
      lower === 'inv' ||
      lower === 'inverter (inverter)' ||
      lower === 'อินเวอร์เตอร์'
    ) {
      return t('อินเวอร์เตอร์', 'Inverter');
    }
    if (lower === 'แบตเตอรี่' || lower === 'battery') {
      return t('แบตเตอรี่', 'Battery');
    }
    if (lower.includes('ปั๊มน้ำ') || lower.includes('pump')) {
      return t('อินเวอร์เตอร์ปั๊มน้ำ', 'Solar Pump Inverter');
    }
    if (lower.includes('ไมโคร') || lower.includes('micro')) {
      return t('ไมโครอินเวอร์เตอร์', 'Micro Inverter');
    }
    if (lower.includes('ออปติไมเซอร์') || lower.includes('optimizer')) {
      return t('ออปติไมเซอร์', 'Optimizer');
    }
    return cat;
  };

  const resolveCustomerInfo = (item: any) => {
    const statusUpper = item.status?.toUpperCase() || '';
    const isMaintenance = statusUpper === 'MAINTENANCE' || statusUpper === 'IN_REPAIR';
    const isAvailable = statusUpper === 'AVAILABLE' || statusUpper === 'READY';
    const linkedJob = Array.isArray(item.jobs)
      ? item.jobs.find(
          (j: any) => !CLOSED_JOB_STATUSES.includes(String(j?.status || '').toUpperCase())
        ) || item.jobs[0]
      : null;

    const cleanDeviceCustomer = isInternalMaintenanceLabel(item.customerName)
      ? ''
      : item.customerName || '';
    const cleanJobCustomer =
      !isAvailable &&
      linkedJob?.customerName &&
      !isInternalMaintenanceLabel(linkedJob.customerName)
        ? linkedJob.customerName
        : '';
    const cleanJobPhone = !isAvailable ? linkedJob?.phone || '' : '';

    const resolvedCustomerName = cleanDeviceCustomer || cleanJobCustomer;
    const resolvedPhone = item.phone || cleanJobPhone;

    const customerDisplay = isMaintenance
      ? '-'
      : resolvedCustomerName
      ? resolvedCustomerName
      : item.status === 'IN_USE'
      ? t('กำลังยืมใช้งาน (ไม่ระบุชื่อ)', 'In Use (Unnamed)')
      : '-';

    const phoneDisplay = isMaintenance ? '-' : resolvedPhone || '-';

    return { customerDisplay, phoneDisplay };
  };

  const dateLocale = t('th-TH', 'en-GB') === 'en-GB' ? 'en-GB' : 'th-TH';

  const buildPageHref = (targetPage: number) =>
    `/dashboard/inventory/backups?query=${encodeURIComponent(query)}&status=${encodeURIComponent(
      status
    )}&category=${encodeURIComponent(category)}&brand=${encodeURIComponent(
      brand
    )}&page=${targetPage}`;

  if (backups.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-12 text-center text-gray-500 font-bold italic border border-gray-200 shadow-sm">
        {t('ไม่พบรายการเครื่องสำรองในระบบ', 'No backup devices found')}
      </div>
    );
  }

  return (
    <>
      <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/75 border-b border-gray-200 text-xs uppercase text-gray-900 font-extrabold tracking-wider">
                <th className="py-4 px-4">{t('ชื่อลูกค้าผู้ยืม', 'Customer Name')}</th>
                <th className="py-4 px-3">{t('เบอร์ติดต่อ', 'Phone')}</th>
                <th className="py-4 px-3">{t('ชื่อโมเดล', 'Model')}</th>
                <th className="py-4 px-3">{t('หมายเลข SN', 'Serial Number')}</th>
                <th className="py-4 px-3">{t('หมวด / ยี่ห้อ', 'Category / Brand')}</th>
                <th className="py-4 px-3">{t('ผู้บันทึก', 'Recorded By')}</th>
                <th className="py-4 px-2 text-center">{t('อุปกรณ์เสริม', 'Accessories')}</th>
                <th className="py-4 px-3">{t('สถานะ', 'Status')}</th>
                <th className="py-4 px-3">{t('วันที่แจ้ง', 'Date')}</th>
                <th className="py-4 px-4 text-center whitespace-nowrap">
                  {t('จัดการ', 'Actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm text-gray-900">
              {backups.map((item: any) => {
                const { customerDisplay, phoneDisplay } = resolveCustomerInfo(item);
                const hasBox = item.hasBox ?? item.hasPackage ?? item.hasBoxContainer ?? false;
                const hasWifi = item.hasWifiDongle ?? item.hasWifi ?? item.hasWifiPlug ?? false;
                const formattedDate = new Date(item.createdAt).toLocaleDateString(dateLocale);
                const recordedByName = item.user?.name || item.receiverName;
                const displayCategory = formatCategoryDisplay(item.category);

                return (
                  <tr key={`backup-desk-${item.id}`} className="hover:bg-gray-50/80 transition">
                    <td className="py-4 px-4 font-bold text-gray-900">{customerDisplay}</td>
                    <td className="py-4 px-3 font-mono font-bold text-gray-900 whitespace-nowrap">
                      {phoneDisplay}
                    </td>
                    <td className="py-4 px-3 font-bold text-gray-900">{item.model}</td>
                    <td className="py-4 px-3 font-mono font-bold text-gray-900 whitespace-nowrap">
                      {item.serialNumber}
                    </td>
                    <td className="py-4 px-3 font-bold text-gray-900 whitespace-nowrap">
                      {displayCategory} {item.brand?.name ? `(${item.brand.name})` : ''}
                    </td>
                    <td className="py-4 px-3 whitespace-nowrap">
                      {recordedByName ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold border border-blue-100 shadow-2xs">
                          <User className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                          {recordedByName}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="py-4 px-2 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <div
                          title={
                            hasBox
                              ? t('มีกล่องบรรจุภัณฑ์', 'Has packaging box')
                              : t('ไม่มีกล่องบรรจุภัณฑ์', 'No packaging box')
                          }
                          className={`p-1.5 rounded-lg border ${
                            hasBox
                              ? 'bg-amber-50 text-amber-600 border-amber-200/80'
                              : 'bg-gray-50 text-gray-300 border-gray-100 opacity-40'
                          }`}
                        >
                          <Box className="w-4 h-4" />
                        </div>
                        <div
                          title={
                            hasWifi
                              ? t('มี WiFi Plug', 'Has WiFi Plug')
                              : t('ไม่มี WiFi Plug', 'No WiFi Plug')
                          }
                          className={`p-1.5 rounded-lg border ${
                            hasWifi
                              ? 'bg-blue-50 text-blue-600 border-blue-200/80'
                              : 'bg-gray-50 text-gray-300 border-gray-100 opacity-40'
                          }`}
                        >
                          <Wifi className="w-4 h-4" />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-3 whitespace-nowrap">{getStatusBadge(item.status)}</td>
                    <td className="py-4 px-3 whitespace-nowrap">
                      <div className="font-bold text-gray-900 text-xs">{formattedDate}</div>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-center">
                      <div className="inline-flex items-center justify-center gap-2">
                        <Link
                          href={`/dashboard/inventory/backups/${item.id}`}
                          className="p-2 bg-sky-50 hover:bg-sky-100 text-blue-600 border border-blue-200 rounded-xl transition shadow-sm no-underline flex items-center justify-center"
                          title={t('ดูรายละเอียด / แก้ไข', 'View / Edit')}
                        >
                          <Edit3 className="w-4 h-4" />
                        </Link>
                        <DeleteButton
                          id={item.id}
                          name={`S/N: ${item.serialNumber}`}
                          deleteAction={deleteBackupAction}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="block md:hidden space-y-3.5">
        {backups.map((item: any) => {
          const { customerDisplay, phoneDisplay } = resolveCustomerInfo(item);
          const hasBox = item.hasBox ?? item.hasPackage ?? item.hasBoxContainer ?? false;
          const hasWifi = item.hasWifiDongle ?? item.hasWifi ?? item.hasWifiPlug ?? false;
          const formattedDate = new Date(item.createdAt).toLocaleDateString(dateLocale);
          const recordedByName = item.user?.name || item.receiverName;
          const displayCategory = formatCategoryDisplay(item.category);

          return (
            <div
              key={`backup-mob-${item.id}`}
              className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200/95 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold border border-blue-100">
                  {displayCategory} {item.brand?.name ? `(${item.brand.name})` : ''}
                </span>
                <div>{getStatusBadge(item.status)}</div>
              </div>

              <div>
                <span className="text-[11px] font-bold text-gray-400 uppercase">
                  {t('ชื่อลูกค้าผู้ยืม', 'Customer Name')}
                </span>
                <div className="text-base font-extrabold text-gray-900">{customerDisplay}</div>
                <div className="text-xs font-bold text-gray-500 mt-0.5">
                  {t('โทร', 'Phone')}: {phoneDisplay}
                </div>
              </div>

              <div className="bg-gray-50/85 rounded-xl p-3 border border-gray-100 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 font-bold">{t('รุ่น (Model)', 'Model')}:</span>
                  <span className="font-bold text-gray-900">{item.model}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 font-bold">Serial Number:</span>
                  <span className="font-mono font-bold text-gray-900">{item.serialNumber}</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-t border-b border-gray-200">
                  <span className="text-gray-500 font-bold">
                    {t('อุปกรณ์เสริม', 'Accessories')}:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                        hasBox
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-gray-100 text-gray-300 border-gray-200 opacity-50'
                      }`}
                    >
                      <Box className="w-3 h-3" /> {t('กล่อง', 'Box')}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                        hasWifi
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-gray-100 text-gray-300 border-gray-200 opacity-50'
                      }`}
                    >
                      <Wifi className="w-3 h-3" /> WIFI
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 font-bold">{t('ผู้บันทึก', 'Recorded By')}:</span>
                  <span className="font-bold text-blue-600 flex items-center gap-1">
                    <User className="w-3.5 h-3.5" /> {recordedByName || '-'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                <span className="text-gray-500 font-bold">
                  {t('แจ้งเมื่อ', 'Reported')}: {formattedDate}
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/inventory/backups/${item.id}`}
                    className="p-2 bg-sky-50 hover:bg-sky-100 text-blue-600 border border-blue-200 rounded-xl transition shadow-2xs flex items-center justify-center no-underline"
                    title={t('แก้ไข', 'Edit')}
                  >
                    <Edit3 className="w-4 h-4" />
                  </Link>
                  <DeleteButton
                    id={item.id}
                    name={`S/N: ${item.serialNumber}`}
                    deleteAction={deleteBackupAction}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between bg-white px-4 py-3 rounded-2xl shadow-sm border border-gray-200 gap-3">
          <div className="text-xs font-bold text-gray-500">
            {t('แสดงหน้า', 'Page')} <span className="text-gray-900">{page}</span>{' '}
            {t('จาก', 'of')} <span className="text-gray-900">{totalPages}</span> (
            {t('ทั้งหมด', 'Total')} {totalCount} {t('รายการ', 'items')})
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            <Link
              scroll={true}
              href={buildPageHref(page - 1)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition no-underline ${
                page <= 1
                  ? 'pointer-events-none bg-gray-100 text-gray-300 border-gray-200'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {t('ก่อนหน้า', 'Previous')}
            </Link>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
              const isCurrent = p === page;
              return (
                <Link
                  key={`page-${p}`}
                  scroll={true}
                  href={buildPageHref(p)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition no-underline ${
                    isCurrent
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {p}
                </Link>
              );
            })}

            <Link
              scroll={true}
              href={buildPageHref(page + 1)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition no-underline ${
                page >= totalPages
                  ? 'pointer-events-none bg-gray-100 text-gray-300 border-gray-200'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {t('ถัดไป', 'Next')}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}