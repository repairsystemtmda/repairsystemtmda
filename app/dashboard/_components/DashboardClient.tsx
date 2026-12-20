'use client';

import Link from 'next/link';
import {
  FileText,
  Clock,
  Layers,
  Wrench,
  AlertTriangle,
  UserCheck,
  Send,
  RotateCcw,
  FileQuestion,
  Truck,
  Zap,
  CheckCheck,
  UserCheck2,
  HardDrive,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import PeriodFilter from './PeriodFilter';

interface ModelStat {
  completed: number;
  pending: number;
  total: number;
}

interface BackupModelStat {
  available: number;
  borrowed: number;
  swapped: number;
  other: number;
  total: number;
}

interface TopSparePart {
  name: string;
  boardModelCode: string;
  category: string;
  compatibleModel: string;
  count: number;
}

interface TechnicianStat {
  partsCompleted: number;
  completedJobs: number;
  importantActions: number;
}

interface MonthlyComparisonItem {
  monthKey: string;
  labelTh: string;
  labelEn: string;
  reported: number;
  completed: number;
}

interface DashboardClientProps {
  isAdmin: boolean;
  isManager: boolean;
  lowStockCount: number;
  totalJobs: number;
  pendingDiagnoseCount: number;
  waitingApprovalCount: number;
  inRepairCount: number;
  completedAllCount: number;
  todayCompletedCount: number;
  thisMonthCompletedCount: number;
  returnedCustomerCount: number;
  waitingDeyeSendCount: number;
  sentToDeyeCurrentCount: number;
  completedByDeyeCount: number;
  modelStats: Record<string, ModelStat>;
  categoryStats: Record<string, number>;
  monthlyStats: Record<string, number>;
  monthlyComparisonStats?: MonthlyComparisonItem[];
  maxMonthlyCount: number;
  backupTotalCount: number;
  backupRepairJobCount?: number;
  backupAvailable: number;
  backupBorrowed: number;
  backupInRepair: number;
  backupWaitingDeye: number;
  backupSentDeye: number;
  backupCompletedDeye: number;
  backupSwappedPermanent: number;
  backupModelStats: Record<string, BackupModelStat>;
  backupCategoryStats: Record<string, number>;
  topSpareParts: TopSparePart[];
  technicianStats: Record<string, TechnicianStat>;
  maxTechTotal: number;
}

export default function DashboardClient({
  isAdmin,
  isManager,
  lowStockCount,
  totalJobs,
  pendingDiagnoseCount,
  waitingApprovalCount,
  inRepairCount,
  completedAllCount,
  todayCompletedCount,
  thisMonthCompletedCount,
  returnedCustomerCount,
  waitingDeyeSendCount,
  sentToDeyeCurrentCount,
  completedByDeyeCount,
  modelStats,
  categoryStats,
  monthlyStats,
  monthlyComparisonStats,
  maxMonthlyCount,
  backupTotalCount,
  backupRepairJobCount = 0,
  backupAvailable,
  backupBorrowed,
  backupInRepair,
  backupWaitingDeye,
  backupSentDeye,
  backupCompletedDeye,
  backupSwappedPermanent,
  backupModelStats,
  backupCategoryStats,
  topSpareParts,
  technicianStats,
  maxTechTotal,
}: DashboardClientProps) {
  const { locale, t } = useLanguage();

  const translateCategory = (cat: string) => {
    const normalized = cat.trim();
    if (normalized === 'อินเวอร์เตอร์' || normalized.toLowerCase() === 'inverter') {
      return t('อินเวอร์เตอร์', 'Inverter');
    }
    if (normalized === 'อินเวอร์เตอร์ปั๊มน้ำ') {
      return t('อินเวอร์เตอร์ปั๊มน้ำ', 'Solar Pump Inverter');
    }
    if (normalized === 'ไมโครอินเวอร์เตอร์') {
      return t('ไมโครอินเวอร์เตอร์', 'Micro Inverter');
    }
    if (normalized === 'ออปติไมเซอร์' || normalized.toLowerCase() === 'optimizer') {
      return t('ออปติไมเซอร์', 'Optimizer');
    }
    if (normalized === 'แบตเตอรี่' || normalized.toLowerCase() === 'battery') {
      return t('แบตเตอรี่', 'Battery');
    }
    return cat;
  };

  const formatMonthLabel = (monthKey: string) => {
    if (locale === 'th') return monthKey;
    const parts = monthKey.split(' ');
    const thMonth = parts[0] || '';
    const yearShort = parts[1] || '';
    const monthMap: Record<string, string> = {
      'ม.ค.': 'Jan',
      'ก.พ.': 'Feb',
      'มี.ค.': 'Mar',
      'เม.ย.': 'Apr',
      'พ.ค.': 'May',
      'มิ.ย.': 'Jun',
      'ก.ค.': 'Jul',
      'ส.ค.': 'Aug',
      'ก.ย.': 'Sep',
      'ต.ค.': 'Oct',
      'พ.ย.': 'Nov',
      'ธ.ค.': 'Dec',
    };
    const enMonth = monthMap[thMonth] || thMonth;
    return yearShort ? `${enMonth} ${yearShort}` : enMonth;
  };

  const formatModelLabel = (modelName: string) => {
    if (modelName === 'ไม่ระบุ Model') {
      return t('ไม่ระบุ Model', 'Unspecified Model');
    }
    return modelName;
  };

  const comparisonRows: MonthlyComparisonItem[] =
    monthlyComparisonStats && monthlyComparisonStats.length > 0
      ? monthlyComparisonStats
      : Object.entries(monthlyStats).map(([monthKey, reported]) => ({
          monthKey,
          labelTh: monthKey,
          labelEn: formatMonthLabel(monthKey),
          reported,
          completed: 0,
        }));

  const effectiveMaxMonthly = Math.max(
    maxMonthlyCount,
    ...comparisonRows.flatMap((row) => [row.reported, row.completed]),
    1
  );

  return (
    <div className="min-h-screen bg-gray-50/50 pt-4 pb-12 px-3 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* ส่วนหัวและแจ้งเตือนอะไหล่ใกล้หมด */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
              {t('แดชบอร์ดภาพรวมระบบ', 'System Overview Dashboard')}
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              {t(
                'สรุปสถานะงานซ่อมลูกค้าและการเคลมเครื่องสำรอง',
                'Summary of customer repair jobs and backup unit claims'
              )}
            </p>
          </div>

          {isAdmin && lowStockCount > 0 && (
            <Link
              href="/dashboard/inventory/boards?filter=low"
              className="inline-flex items-center justify-center gap-2 px-3 py-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold hover:bg-rose-100 transition no-underline"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600 animate-pulse shrink-0" />
              <span>
                {t(
                  `แจ้งเตือน: มีอะไหล่ใกล้หมดสต็อก ${lowStockCount} รายการ`,
                  `Alert: ${lowStockCount} spare parts low on stock`
                )}
              </span>
            </Link>
          )}
        </div>

        {/* 1. สถานะงานซ่อมของลูกค้า */}
        <div>
          <h2 className="text-sm sm:text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 shrink-0" />{' '}
            {t(
              `สถานะงานซ่อมของลูกค้า (รวมทั้งหมด ${totalJobs} เครื่อง)`,
              `Customer Repair Job Status (${totalJobs} total units)`
            )}
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            <Link href="/dashboard/jobs" className="block no-underline group">
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between group-hover:border-blue-300 transition cursor-pointer h-full">
                <div className="space-y-1">
                  <p className="text-[10px] sm:text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    {t('งานซ่อมทั้งหมด', 'Total Jobs')}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900">{totalJobs}</h3>
                  <p className="text-[10px] sm:text-xs text-gray-400">
                    {t('รายการในระบบ', 'Records in system')}
                  </p>
                </div>
                <div className="text-blue-500/70 group-hover:scale-110 transition-transform shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
              </div>
            </Link>

            <Link href="/dashboard/jobs?status=PENDING" className="block no-underline group">
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-amber-100 shadow-sm flex items-center justify-between group-hover:border-amber-300 transition cursor-pointer h-full">
                <div className="space-y-1">
                  <p className="text-[10px] sm:text-xs font-semibold text-amber-600 uppercase tracking-wider">
                    {t('รอดำเนินการ', 'Pending')}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-amber-600">
                    {pendingDiagnoseCount}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-gray-400">
                    {t('รอตรวจเช็คอาการ', 'Awaiting diagnosis')}
                  </p>
                </div>
                <div className="text-amber-500/70 group-hover:scale-110 transition-transform shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
            </Link>

            <Link
              href="/dashboard/jobs?status=WAITING_FOR_APPROVAL"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-purple-100 shadow-sm flex items-center justify-between group-hover:border-purple-300 transition cursor-pointer h-full">
                <div className="space-y-1">
                  <p className="text-[10px] sm:text-xs font-semibold text-purple-600 uppercase tracking-wider">
                    {t('รอลูกค้าอนุมัติ', 'Awaiting Approval')}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-purple-700">
                    {waitingApprovalCount}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-gray-400">
                    {t('รอการยืนยันราคา', 'Pending price confirmation')}
                  </p>
                </div>
                <div className="text-purple-500/70 group-hover:scale-110 transition-transform shrink-0">
                  <FileQuestion className="w-5 h-5" />
                </div>
              </div>
            </Link>

            <Link href="/dashboard/jobs?status=IN_REPAIR" className="block no-underline group">
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-sky-100 shadow-sm flex items-center justify-between group-hover:border-sky-300 transition cursor-pointer h-full">
                <div className="space-y-1">
                  <p className="text-[10px] sm:text-xs font-semibold text-sky-600 uppercase tracking-wider">
                    {t('กำลังซ่อม', 'In Repair')}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-sky-600">
                    {inRepairCount}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-gray-400">
                    {t('อยู่ระหว่างปฏิบัติงาน', 'Currently being repaired')}
                  </p>
                </div>
                <div className="text-sky-500/70 group-hover:scale-110 transition-transform shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
              </div>
            </Link>

            <Link
              href="/dashboard/jobs?status=COMPLETED"
              className="block no-underline group col-span-2 lg:col-span-1"
            >
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-emerald-100 shadow-sm flex flex-col justify-between group-hover:border-emerald-300 transition cursor-pointer space-y-2.5 h-full">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] sm:text-xs font-semibold text-emerald-600 uppercase tracking-wider">
                      {t('ซ่อมเสร็จทั้งหมด', 'Completed')}
                    </p>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-emerald-600 mt-0.5">
                      {completedAllCount}
                    </h3>
                  </div>
                  <div className="text-emerald-500/70 group-hover:scale-110 transition-transform shrink-0">
                    <CheckCheck className="w-5 h-5" />
                  </div>
                </div>
                <div className="pt-2 border-t border-emerald-50 flex items-center justify-between text-[10px] sm:text-[11px] font-semibold text-gray-500 gap-2 flex-wrap">
                  <span>
                    {t('เสร็จวันนี้', 'Today')}:{' '}
                    <strong className="text-emerald-700">{todayCompletedCount}</strong>
                  </span>
                  <span>
                    {t('เสร็จเดือนนี้', 'This month')}:{' '}
                    <strong className="text-emerald-700">{thisMonthCompletedCount}</strong>
                  </span>
                  {backupRepairJobCount > 0 && (
                    <span>
                      {t('ซ่อมสำรอง', 'Backup jobs')}:{' '}
                      <strong className="text-indigo-700">{backupRepairJobCount}</strong>
                    </span>
                  )}
                </div>
              </div>
            </Link>

            <Link href="/dashboard/jobs?status=RETURNED" className="block no-underline group">
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-green-100 shadow-sm flex items-center justify-between group-hover:border-green-300 transition cursor-pointer h-full">
                <div className="space-y-1">
                  <p className="text-[10px] sm:text-xs font-semibold text-green-600 uppercase tracking-wider">
                    {t('ส่งมอบคืนแล้ว', 'Returned / Closed')}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-green-700">
                    {returnedCustomerCount}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-gray-400">
                    {t('ปิดงานสมบูรณ์', 'Completed & handed over')}
                  </p>
                </div>
                <div className="text-green-500/70 group-hover:scale-110 transition-transform shrink-0">
                  <UserCheck2 className="w-5 h-5" />
                </div>
              </div>
            </Link>

            <Link
              href="/dashboard/jobs?status=WAITING_DEYE_SEND"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-orange-100 shadow-sm flex items-center justify-between group-hover:border-orange-300 transition cursor-pointer h-full">
                <div className="space-y-1">
                  <p className="text-[10px] sm:text-xs font-semibold text-orange-600 uppercase tracking-wider">
                    {t('รอส่งไป Deye', 'Pending Deye Send')}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-orange-700">
                    {waitingDeyeSendCount}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-gray-400">
                    {t('เตรียมส่งเคลมต่างประเทศ', 'Ready for overseas claim')}
                  </p>
                </div>
                <div className="text-orange-500/70 group-hover:scale-110 transition-transform shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
              </div>
            </Link>

            <Link
              href="/dashboard/jobs?status=SENT_TO_DEYE"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-cyan-100 shadow-sm flex items-center justify-between group-hover:border-cyan-300 transition cursor-pointer h-full">
                <div className="space-y-1">
                  <p className="text-[10px] sm:text-xs font-semibold text-cyan-600 uppercase tracking-wider">
                    {t('ค้างอยู่ที่ Deye', 'At Deye')}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-cyan-700">
                    {sentToDeyeCurrentCount}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-gray-400">
                    {t('ดำเนินการต่างประเทศ', 'In overseas processing')}
                  </p>
                </div>
                <div className="text-cyan-500/70 group-hover:scale-110 transition-transform shrink-0">
                  <Send className="w-5 h-5" />
                </div>
              </div>
            </Link>

            <Link
              href="/dashboard/jobs?status=COMPLETED_BY_DEYE"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-teal-100 shadow-sm flex items-center justify-between group-hover:border-teal-300 transition cursor-pointer h-full">
                <div className="space-y-1">
                  <p className="text-[10px] sm:text-xs font-semibold text-teal-600 uppercase tracking-wider">
                    {t('Deye ซ่อมเสร็จ', 'Deye Repaired')}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-teal-700">
                    {completedByDeyeCount}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-gray-400">
                    {t('ของถึงร้าน รอส่งมอบ', 'Arrived at shop, ready to return')}
                  </p>
                </div>
                <div className="text-teal-500/70 group-hover:scale-110 transition-transform shrink-0">
                  <RotateCcw className="w-5 h-5" />
                </div>
              </div>
            </Link>
          </div>
        </div>

        {/* 2. สถิติงานซ่อมเครื่องลูกค้า (Model & Category) */}
        {isAdmin && (
          <div className="space-y-3">
            <h2 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
              <Layers className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 shrink-0" />{' '}
              {t(
                'สถิติงานซ่อมเครื่องลูกค้า (Model & Category Performance)',
                'Customer Repair Stats (Model & Category Performance)'
              )}
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
                <h3 className="text-xs sm:text-sm font-bold text-gray-800">
                  {t('แยกตาม Model (งานซ่อมลูกค้า)', 'By Model (Customer Jobs)')}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[320px]">
                    <thead>
                      <tr className="border-b border-gray-100 bg-gray-50/70 text-[10px] sm:text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                        <th className="py-2.5 px-3">{t('Model', 'Model')}</th>
                        <th className="py-2.5 px-3 text-center">
                          {t('ซ่อมเสร็จ', 'Completed')}
                        </th>
                        <th className="py-2.5 px-3 text-center">{t('รอซ่อม', 'Pending')}</th>
                        <th className="py-2.5 px-3 text-center">{t('รวมทั้งหมด', 'Total')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                      {Object.keys(modelStats).length > 0 ? (
                        Object.entries(modelStats).map(([modelName, stats]) => (
                          <tr key={modelName} className="hover:bg-gray-50/50 transition">
                            <td className="py-2.5 px-3 font-bold text-gray-800">
                              {formatModelLabel(modelName)}
                            </td>
                            <td className="py-2.5 px-3 text-center font-semibold text-emerald-600">
                              {stats.completed}
                            </td>
                            <td className="py-2.5 px-3 text-center font-semibold text-amber-600">
                              {stats.pending}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-gray-900">
                              {stats.total}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-gray-400">
                            {t(
                              'ไม่มีข้อมูล Model เครื่องลูกค้า',
                              'No customer device model data'
                            )}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
                <h3 className="text-xs sm:text-sm font-bold text-gray-800">
                  {t('แยกตามหมวดหมู่ (งานซ่อมลูกค้า)', 'By Category (Customer Jobs)')}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-100 bg-gray-50/70 text-[10px] sm:text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                        <th className="py-2.5 px-3">{t('หมวดหมู่สินค้า', 'Category')}</th>
                        <th className="py-2.5 px-3 text-right">
                          {t('จำนวน (เครื่อง)', 'Units')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                      {Object.keys(categoryStats).length > 0 ? (
                        Object.entries(categoryStats).map(([catName, count]) => (
                          <tr key={catName} className="hover:bg-gray-50/50 transition">
                            <td className="py-2.5 px-3 font-bold text-gray-800">
                              {translateCategory(catName)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-gray-900">
                              {count}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={2} className="py-6 text-center text-gray-400">
                            {t(
                              'ไม่มีข้อมูลหมวดหมู่เครื่องลูกค้า',
                              'No customer device category data'
                            )}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* สถิติรายเดือน (แจ้งซ่อม vs ซ่อมเสร็จ) */}
        {(isAdmin || isManager) && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 shrink-0" />{' '}
                {t('สถิติรายเดือน', 'Monthly Statistics')}
              </h2>

              <div className="flex items-center gap-4 text-[11px] font-semibold text-gray-600">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-blue-500 inline-block" />
                  <span>{t('แจ้งซ่อม', 'Reported')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" />
                  <span>{t('ซ่อมเสร็จ', 'Completed')}</span>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <div className="flex items-end justify-around gap-2 sm:gap-4 h-64 border-b border-gray-200 pb-2 px-2">
                {comparisonRows.map((row) => {
                  const reportedHeight = Math.round((row.reported / effectiveMaxMonthly) * 100);
                  const completedHeight = Math.round((row.completed / effectiveMaxMonthly) * 100);
                  const displayMonth = locale === 'th' ? row.labelTh : row.labelEn;

                  return (
                    <div
                      key={row.monthKey}
                      className="flex flex-col items-center flex-1 h-full justify-end group relative"
                    >
                      <div className="absolute -top-16 opacity-0 group-hover:opacity-100 transition-all duration-200 bg-gray-900 text-white text-[11px] rounded-lg py-1.5 px-3 shadow-xl whitespace-nowrap z-20 pointer-events-none flex flex-col items-center gap-0.5">
                        <span className="font-bold">{displayMonth}</span>
                        <span className="text-blue-300 font-semibold">
                          {t('แจ้งซ่อม', 'Reported')}: {row.reported}
                        </span>
                        <span className="text-emerald-300 font-semibold">
                          {t('ซ่อมเสร็จ', 'Completed')}: {row.completed}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold mb-1">
                        <span className="text-blue-600">{row.reported > 0 ? row.reported : ''}</span>
                        <span className="text-emerald-600">
                          {row.completed > 0 ? row.completed : ''}
                        </span>
                      </div>

                      <div className="w-full max-w-[64px] sm:max-w-[82px] flex items-end justify-center gap-1 h-full px-0.5">
                        <div
                          className="w-1/2 bg-blue-500 rounded-t-md transition-all duration-500 hover:bg-blue-600 shadow-sm"
                          style={{
                            height: `${row.reported > 0 ? Math.max(reportedHeight, 5) : 0}%`,
                          }}
                          title={`${t('แจ้งซ่อม', 'Reported')}: ${row.reported}`}
                        />
                        <div
                          className="w-1/2 bg-emerald-500 rounded-t-md transition-all duration-500 hover:bg-emerald-600 shadow-sm"
                          style={{
                            height: `${row.completed > 0 ? Math.max(completedHeight, 5) : 0}%`,
                          }}
                          title={`${t('ซ่อมเสร็จ', 'Completed')}: ${row.completed}`}
                        />
                      </div>

                      <span className="text-[10px] sm:text-xs font-semibold text-gray-700 mt-2 text-center whitespace-nowrap">
                        {displayMonth}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 3. สถานะเครื่องสำรอง */}
        <div>
          <h2 className="text-sm sm:text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
            <HardDrive className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600 shrink-0" />{' '}
            {t(
              `สถานะเครื่องสำรอง (Backup Devices รวม ${backupTotalCount} เครื่อง)`,
              `Backup Device Status (${backupTotalCount} total units)`
            )}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            <Link
              href="/dashboard/inventory/backups?status=AVAILABLE"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 rounded-2xl border border-emerald-100 shadow-sm space-y-1 group-hover:border-emerald-300 transition cursor-pointer h-full">
                <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider">
                  {t('พร้อมใช้งาน', 'Available')}
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-emerald-700">
                  {backupAvailable}
                </h3>
                <p className="text-[9px] sm:text-[10px] text-gray-400">
                  {t('สต็อกพร้อมยืม', 'Ready to lend')}
                </p>
              </div>
            </Link>

            <Link
              href="/dashboard/inventory/backups?status=IN_USE"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 rounded-2xl border border-blue-100 shadow-sm space-y-1 group-hover:border-blue-300 transition cursor-pointer h-full">
                <p className="text-[10px] font-semibold text-blue-600 uppercase tracking-wider">
                  {t('ถูกยืมใช้งาน', 'Borrowed')}
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-blue-700">
                  {backupBorrowed}
                </h3>
                <p className="text-[9px] sm:text-[10px] text-gray-400">
                  {t('ลูกค้าใช้งานอยู่', 'In use by customer')}
                </p>
              </div>
            </Link>

            <Link
              href="/dashboard/inventory/backups?status=MAINTENANCE"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 rounded-2xl border border-amber-100 shadow-sm space-y-1 group-hover:border-amber-300 transition cursor-pointer h-full">
                <p className="text-[10px] font-semibold text-amber-600 uppercase tracking-wider">
                  {t('กำลังซ่อม', 'In Repair')}
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-amber-700">
                  {backupInRepair}
                </h3>
                <p className="text-[9px] sm:text-[10px] text-gray-400">
                  {t('เครื่องสำรองชำรุด', 'Faulty backup unit')}
                </p>
              </div>
            </Link>

            <Link
              href="/dashboard/inventory/backups?status=WAITING_DEYE"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 rounded-2xl border border-orange-100 shadow-sm space-y-1 group-hover:border-orange-300 transition cursor-pointer h-full">
                <p className="text-[10px] font-semibold text-orange-600 uppercase tracking-wider">
                  {t('รอส่ง Deye', 'Pending Deye')}
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-orange-700">
                  {backupWaitingDeye}
                </h3>
                <p className="text-[9px] sm:text-[10px] text-gray-400">
                  {t('รอส่งเคลมตปท.', 'Awaiting overseas claim')}
                </p>
              </div>
            </Link>

            <Link
              href="/dashboard/inventory/backups?status=SENT_TO_DEYE"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 rounded-2xl border border-cyan-100 shadow-sm space-y-1 group-hover:border-cyan-300 transition cursor-pointer h-full">
                <p className="text-[10px] font-semibold text-cyan-600 uppercase tracking-wider">
                  {t('ส่ง Deye แล้ว', 'Sent to Deye')}
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-cyan-700">
                  {backupSentDeye}
                </h3>
                <p className="text-[9px] sm:text-[10px] text-gray-400">
                  {t('อยู่ที่ Deye', 'With Deye')}
                </p>
              </div>
            </Link>

            <Link
              href="/dashboard/inventory/backups?status=COMPLETED_BY_DEYE"
              className="block no-underline group"
            >
              <div className="bg-white p-3.5 rounded-2xl border border-teal-100 shadow-sm space-y-1 group-hover:border-teal-300 transition cursor-pointer h-full">
                <p className="text-[10px] font-semibold text-teal-600 uppercase tracking-wider">
                  {t('Deye ซ่อมเสร็จ', 'Deye Repaired')}
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-teal-700">
                  {backupCompletedDeye}
                </h3>
                <p className="text-[9px] sm:text-[10px] text-gray-400">
                  {t('ของถึงร้านแล้ว', 'Returned to shop')}
                </p>
              </div>
            </Link>

            <Link
              href="/dashboard/inventory/backups?status=SWAPPED_PERMANENT"
              className="block no-underline group col-span-2 sm:col-span-1"
            >
              <div className="bg-white p-3.5 rounded-2xl border border-indigo-100 shadow-sm space-y-1 group-hover:border-indigo-300 transition cursor-pointer h-full">
                <p className="text-[10px] font-semibold text-indigo-600 uppercase tracking-wider">
                  {t('สลับเปลี่ยนเครื่องถาวร', 'Permanent Swap')}
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-indigo-700">
                  {backupSwappedPermanent}
                </h3>
                <p className="text-[9px] sm:text-[10px] text-gray-400">
                  {t('เปลี่ยนให้ลูกค้าถาวร', 'Permanently assigned')}
                </p>
              </div>
            </Link>
          </div>
        </div>

        {/* สถิติเครื่องสำรอง + 5 อันดับอะไหล่ + KPI ช่างซ่อม */}
        {isAdmin && (
          <>
            <div className="space-y-3">
              <h2 className="text-sm sm:text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
                <HardDrive className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600 shrink-0" />{' '}
                {t(
                  'สถิติเครื่องสำรอง (Backup Devices Performance)',
                  'Backup Device Stats (Backup Devices Performance)'
                )}
              </h2>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
                  <h3 className="text-xs sm:text-sm font-bold text-gray-800">
                    {t('แยกตาม Model (เครื่องสำรอง)', 'By Model (Backup Units)')}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[320px]">
                      <thead>
                        <tr className="border-b border-gray-100 bg-gray-50/70 text-[10px] sm:text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                          <th className="py-2.5 px-3">
                            {t('Model เครื่องสำรอง', 'Backup Model')}
                          </th>
                          <th className="py-2.5 px-3 text-center">
                            {t('พร้อมใช้งาน', 'Available')}
                          </th>
                          <th className="py-2.5 px-3 text-center">
                            {t('ถูกยืมใช้งาน', 'Borrowed')}
                          </th>
                          <th className="py-2.5 px-3 text-center">
                            {t('สลับเปลี่ยนถาวร', 'Perm. Swap')}
                          </th>
                          <th className="py-2.5 px-3 text-center">
                            {t('สถานะอื่นๆ', 'Other')}
                          </th>
                          <th className="py-2.5 px-3 text-center">
                            {t('รวมทั้งหมด', 'Total')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                        {Object.keys(backupModelStats).length > 0 ? (
                          Object.entries(backupModelStats).map(([modelName, stats]) => (
                            <tr key={modelName} className="hover:bg-gray-50/50 transition">
                              <td className="py-2.5 px-3 font-bold text-gray-800">
                                {formatModelLabel(modelName)}
                              </td>
                              <td className="py-2.5 px-3 text-center font-semibold text-emerald-600">
                                {stats.available}
                              </td>
                              <td className="py-2.5 px-3 text-center font-semibold text-blue-600">
                                {stats.borrowed}
                              </td>
                              <td className="py-2.5 px-3 text-center font-semibold text-indigo-600">
                                {stats.swapped}
                              </td>
                              <td className="py-2.5 px-3 text-center font-semibold text-amber-600">
                                {stats.other}
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-gray-900">
                                {stats.total}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-gray-400">
                              {t('ไม่มีข้อมูล Model เครื่องสำรอง', 'No backup model data')}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
                  <h3 className="text-xs sm:text-sm font-bold text-gray-800">
                    {t('แยกตามหมวดหมู่ (เครื่องสำรอง)', 'By Category (Backup Units)')}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-gray-100 bg-gray-50/70 text-[10px] sm:text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                          <th className="py-2.5 px-3">
                            {t('หมวดหมู่เครื่องสำรอง', 'Backup Category')}
                          </th>
                          <th className="py-2.5 px-3 text-right">
                            {t('จำนวน (เครื่อง)', 'Units')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                        {Object.keys(backupCategoryStats).length > 0 ? (
                          Object.entries(backupCategoryStats).map(([catName, count]) => (
                            <tr key={catName} className="hover:bg-gray-50/50 transition">
                              <td className="py-2.5 px-3 font-bold text-gray-800">
                                {translateCategory(catName)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-gray-900">
                                {count}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={2} className="py-6 text-center text-gray-400">
                              {t(
                                'ไม่มีข้อมูลหมวดหมู่เครื่องสำรอง',
                                'No backup category data'
                              )}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* 5. 5 อันดับบอร์ดหรืออะไหล่ที่ถูกเบิกใช้บ่อยที่สุด */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
              <h2 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                <Wrench className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600 shrink-0" />{' '}
                {t(
                  '5 อันดับบอร์ดหรืออะไหล่ที่ถูกเบิกใช้บ่อยที่สุด',
                  'Top 5 Most Used Boards & Spare Parts'
                )}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[500px]">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50/70 text-[10px] sm:text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                      <th className="py-2.5 px-3">{t('อันดับ', 'Rank')}</th>
                      <th className="py-2.5 px-3">{t('รหัสรุ่นบอร์ด', 'Board Code')}</th>
                      <th className="py-2.5 px-3">
                        {t('ชื่อบอร์ด / อะไหล่', 'Board / Part Name')}
                      </th>
                      <th className="py-2.5 px-3">{t('ประเภทบอร์ด', 'Part Type')}</th>
                      <th className="py-2.5 px-3">
                        {t('รุ่นเครื่องที่รองรับ', 'Compatible Model')}
                      </th>
                      <th className="py-2.5 px-3 text-right">
                        {t('จำนวนที่ถูกเบิก', 'Used Qty')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs sm:text-sm">
                    {topSpareParts.length > 0 ? (
                      topSpareParts.map((item, index) => (
                        <tr key={index} className="hover:bg-gray-50/50 transition">
                          <td className="py-2.5 px-3 font-bold text-gray-500">#{index + 1}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-indigo-600">
                            {item.boardModelCode}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-gray-800">{item.name}</td>
                          <td className="py-2.5 px-3 text-gray-600">
                            {translateCategory(item.category)}
                          </td>
                          <td className="py-2.5 px-3 text-gray-600">
                            {formatModelLabel(item.compatibleModel)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-gray-900">
                            {item.count} {t('ชิ้น', 'pcs')}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-gray-400">
                          {t(
                            'ยังไม่มีประวัติการเบิกใช้อะไหล่ในระบบ',
                            'No spare part usage history yet'
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 6. สถิติ KPI ช่างซ่อม */}
            <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-4 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-4 gap-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
                    <UserCheck className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-gray-900">
                      {t('สถิติ KPI ช่างซ่อม', 'Technician KPI Statistics')}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-gray-500">
                      {t('เปรียบเทียบ 3 มิติ', '3 metrics')}:{' '}
                      <span className="text-emerald-600 font-bold">
                        1. {t('อะไหล่ใช้งาน', 'Parts Used')}
                      </span>{' '}
                      |{' '}
                      <span className="text-blue-600 font-bold">
                        2. {t('เครื่องซ่อมเสร็จ', 'Completed Units')}
                      </span>{' '}
                      |{' '}
                      <span className="text-purple-600 font-bold">
                        3. {t('สถานะสำคัญ', 'Key Actions')}
                      </span>
                    </p>
                  </div>
                </div>

                <PeriodFilter />
              </div>

              <div className="pt-2">
                {Object.keys(technicianStats).length > 0 ? (
                  <div className="flex items-end justify-around gap-2 sm:gap-4 h-60 sm:h-72 border-b border-gray-200 pb-2 px-2 sm:px-4">
                    {Object.keys(technicianStats).map((techName) => {
                      const stats = technicianStats[techName];
                      const p1 = Math.round((stats.partsCompleted / maxTechTotal) * 100);
                      const p2 = Math.round((stats.completedJobs / maxTechTotal) * 100);
                      const p3 = Math.round((stats.importantActions / maxTechTotal) * 100);

                      return (
                        <div
                          key={techName}
                          className="flex flex-col items-center flex-1 h-full justify-end group"
                        >
                          <div className="text-[9px] font-bold text-gray-600 mb-1 opacity-0 group-hover:opacity-100 transition whitespace-nowrap">
                            {stats.partsCompleted} | {stats.completedJobs} | {stats.importantActions}
                          </div>

                          <div className="w-full max-w-[60px] sm:max-w-[75px] flex items-end justify-center gap-0.5 sm:gap-1 h-full bg-gray-50 rounded-t-lg p-1 border-x border-t border-gray-100">
                            <div
                              className="w-1/3 bg-emerald-500 rounded-t transition-all duration-500 hover:bg-emerald-600"
                              style={{ height: `${p1}%` }}
                              title={`${t('อะไหล่ใช้งาน', 'Parts Used')}: ${stats.partsCompleted}`}
                            />
                            <div
                              className="w-1/3 bg-blue-600 rounded-t transition-all duration-500 hover:bg-blue-700"
                              style={{ height: `${p2}%` }}
                              title={`${t('เครื่องซ่อมเสร็จ', 'Completed Units')}: ${stats.completedJobs}`}
                            />
                            <div
                              className="w-1/3 bg-purple-600 rounded-t transition-all duration-500 hover:bg-purple-700"
                              style={{ height: `${p3}%` }}
                              title={`${t('สถานะสำคัญ', 'Key Actions')}: ${stats.importantActions}`}
                            />
                          </div>

                          <span
                            className="text-[11px] sm:text-xs font-semibold text-gray-700 mt-2 truncate max-w-full text-center"
                            title={techName}
                          >
                            {techName}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-400 text-sm">
                    {t(
                      'ไม่มีข้อมูลสถิติช่างในช่วงเวลาที่เลือก',
                      'No technician stats for selected period'
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-[11px] font-semibold text-gray-600">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 bg-emerald-500 rounded-sm" />
                  <span>1. {t('อะไหล่ใช้งานจริง', 'Actual Parts Used')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 bg-blue-600 rounded-sm" />
                  <span>2. {t('เครื่องซ่อมเสร็จ', 'Completed Units')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 bg-purple-600 rounded-sm" />
                  <span>3. {t('สถานะสำคัญ', 'Key Actions')}</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}