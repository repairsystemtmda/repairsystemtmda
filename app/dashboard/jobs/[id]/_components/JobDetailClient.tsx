'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Printer,
  FileSpreadsheet,
  GitCommit,
  AlertCircle,
  PackageCheck,
  User,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import StandardFlowController, {
  type StandardFlowJobState,
} from './StandardFlowController';

interface JobDetailClientProps {
  job: {
    id: string;
    jobNo: string;
    status: string;
    category?: string | null;
    customerName?: string | null;
    createdAt: string;
    closedAt?: string | null;
    backupDeviceId?: string | null;
    brandName: string;
  };
  isSuccess: boolean;
  isDeyeOrTmda: boolean;
  usesStandardFlow: boolean;
  hasSpareParts: boolean;
  isReadyForDelivery: boolean;
  isFinalClosed: boolean;
  initialFlowState: StandardFlowJobState;
  actions: {
    diagnoseAction: () => Promise<void>;
    waitingApprovalAction: () => Promise<void>;
    startRepairAction: () => Promise<void>;
    completeJobAction: () => Promise<void>;
    waitingDeyeSendAction: () => Promise<void>;
    sentToDeyeAction: () => Promise<void>;
    completedByDeyeAction: () => Promise<void>;
    swapPermanentAction: () => Promise<void>;
    returnBackupAndDeliverAction: () => Promise<void>;
    returnedCustomerPickupAction: () => Promise<void>;
    returnedShippedAction: () => Promise<void>;
    cancelJobAction: () => Promise<void>;
  };
  buttons: {
    diagnoseBtn: ReactNode;
    waitingApprovalBtn: ReactNode;
    startRepairBtn: ReactNode;
    approveAndRepairBtn: ReactNode;
    restockLinkBtn: ReactNode;
    swapModalLinkBtn: ReactNode;
    completeJobBtn: ReactNode;
    waitingDeyeSendBtn: ReactNode;
    sentToDeyeBtn: ReactNode;
    completedByDeyeBtn: ReactNode;
    swapPermanentBtn: ReactNode;
    returnBackupAndDeliverBtn: ReactNode;
    returnedCustomerPickupBtn: ReactNode;
    returnedShippedBtn: ReactNode;
    cancelJobBtn: ReactNode;
  };
  swapModal: ReactNode;
  editForm: ReactNode;
}

export default function JobDetailClient({
  job,
  isSuccess,
  isDeyeOrTmda,
  usesStandardFlow,
  hasSpareParts,
  isReadyForDelivery,
  isFinalClosed,
  initialFlowState,
  actions,
  buttons,
  swapModal,
  editForm,
}: JobDetailClientProps) {
  const { locale, t } = useLanguage();
  const dateLocale = locale === 'en' ? 'en-US' : 'th-TH';

  const statusLabels: Record<string, string> = {
    PENDING: t('รอดำเนินการ', 'Pending'),
    DIAGNOSE: t('กำลังประเมินอาการ', 'Diagnosing'),
    WAITING_FOR_APPROVAL: t('รอลูกค้าอนุมัติราคา', 'Awaiting Price Approval'),
    IN_PROGRESS: t('กำลังดำเนินการ', 'In Progress'),
    IN_REPAIR: t('กำลังซ่อมบำรุง', 'In Repair'),
    SWAPPED_BACKUP_DEVICE: t('ยืมเครื่องสำรองใช้งานระหว่างซ่อม', 'Using Loaner Unit'),
    WAITING_DEYE_SEND: t('รอส่งศูนย์ Deye', 'Pending Deye Send'),
    SENT_TO_DEYE: t('ส่งเครื่องไป Deye แล้ว', 'Sent to Deye'),
    COMPLETED_BY_DEYE: t('Deye ซ่อมเสร็จส่งกลับมาแล้ว', 'Deye Repaired & Returned'),
    COMPLETED: t('ซ่อมเสร็จสิ้น (รอส่งมอบ)', 'Completed (Pending Return)'),
    '10': t('ส่งมอบคืนลูกค้า (ลูกค้ารับเอง)', 'Returned (Customer Pickup)'),
    '11': t('ส่งมอบคืนลูกค้า (จัดส่งขนส่ง)', 'Returned (Shipped)'),
    RETURNED_CUSTOMER_PICKUP: t(
      'ส่งมอบเครื่องคืนลูกค้า (ลูกค้ารับเอง)',
      'Returned (Customer Pickup)'
    ),
    RETURNED_SHIPPED: t('ส่งมอบเครื่องคืนลูกค้า (จัดส่งขนส่ง)', 'Returned (Shipped)'),
    RETURN_BACKUP_AND_DELIVER: t(
      'คืนเครื่องสำรอง + ส่งมอบเครื่องลูกค้า',
      'Loaner Returned & Delivered'
    ),
    SWAPPED_PERMANENT: t('สลับเปลี่ยนเครื่องสำรองให้ถาวร', 'Permanent Loaner Swap'),
    CLAIM_NEW_MACHINE: t('เคลมเครื่องใหม่', 'New Unit Claim'),
    CANCELLED: t('ยกเลิกใบงาน', 'Cancelled'),
  };

  const currentStatusText = statusLabels[job.status] || job.status;

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6 relative">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-gray-100">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/jobs"
            className="p-2.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-gray-700 transition shadow-sm no-underline shrink-0"
            title={t('ย้อนกลับ', 'Back')}
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2 flex-wrap">
              <User className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600 shrink-0" />
              <span>{job.customerName || t('ไม่ระบุชื่อลูกค้า', 'Unknown Customer')}</span>
            </h1>
            <span className="inline-block mt-1 text-xs sm:text-sm font-normal text-gray-500 bg-gray-100 px-2.5 py-1 rounded-lg border border-gray-200">
              {t('เลขที่ใบงาน', 'Job No.')}: {job.jobNo}
            </span>
            <p className="text-xs text-gray-400 mt-1">
              {t('สร้างเมื่อ', 'Created at')}: {new Date(job.createdAt).toLocaleString(dateLocale)}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <Link
            href={`/dashboard/jobs/${job.id}/print`}
            target="_blank"
            className="justify-center px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-medium text-xs sm:text-sm rounded-xl shadow-sm transition flex items-center gap-2 no-underline"
          >
            <Printer className="w-4 h-4" /> {t('พิมพ์ใบเคลม (A4)', 'Print Claim Form (A4)')}
          </Link>

          {isDeyeOrTmda && (
            <a
              href={`/api/export-claims?jobId=${job.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="justify-center px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-medium text-xs sm:text-sm rounded-xl shadow-sm transition flex items-center gap-2 no-underline"
            >
              <FileSpreadsheet className="w-4 h-4" />{' '}
              {t('Export Excel เคลม', 'Export Claim Excel')}
            </a>
          )}
        </div>
      </div>

      {isSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl flex items-center gap-3 shadow-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="text-sm font-semibold">
            {t('บันทึกข้อมูลเรียบร้อยแล้ว!', 'Saved successfully!')}
          </span>
        </div>
      )}

      {usesStandardFlow ? (
        <StandardFlowController initialJob={initialFlowState} statusLabels={statusLabels} />
      ) : (
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 p-4 sm:p-5 rounded-2xl shadow-lg border border-indigo-900/30 text-white space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-500/20 border border-blue-400/30 rounded-xl text-blue-400 shrink-0">
                <GitCommit className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-wide">
                  {t('ระบบควบคุมขั้นตอนงานซ่อม', 'Repair Workflow Controller')}
                </h3>
                <p className="text-xs text-indigo-200">
                  {t(
                    'คลิกปุ่มด้านล่างเพื่อจัดการอะไหล่และเปลี่ยนสถานะใบงาน',
                    'Click the buttons below to manage spare parts and update job status'
                  )}
                </p>
              </div>
            </div>
            <div className="text-xs bg-white/10 px-3 py-2 rounded-xl text-blue-100 border border-white/15 flex items-center justify-between sm:justify-start gap-2 backdrop-blur-md">
              <span className="text-slate-300">{t('สถานะปัจจุบัน', 'Current Status')}:</span>
              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/25 text-emerald-300 font-semibold border border-emerald-500/40 text-center">
                {currentStatusText}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-1">
            {job.status === 'PENDING' && (
              <form action={actions.diagnoseAction}>{buttons.diagnoseBtn}</form>
            )}

            {job.status === 'DIAGNOSE' && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <form action={actions.waitingApprovalAction} className="w-full sm:w-auto">
                  {buttons.waitingApprovalBtn}
                </form>
                <form action={actions.startRepairAction} className="w-full sm:w-auto">
                  {buttons.startRepairBtn}
                </form>
              </div>
            )}

            {job.status === 'WAITING_FOR_APPROVAL' && (
              <form action={actions.startRepairAction}>{buttons.approveAndRepairBtn}</form>
            )}

            {(job.status === 'IN_PROGRESS' ||
              job.status === 'IN_REPAIR' ||
              job.status === 'SWAPPED_BACKUP_DEVICE') && (
              <div
                className={`flex flex-col items-start gap-3 p-4 rounded-xl border w-full backdrop-blur-md ${
                  !hasSpareParts
                    ? 'bg-amber-950/40 border-amber-500/60 shadow-lg shadow-amber-950/50'
                    : 'bg-amber-500/10 border-amber-500/30'
                }`}
              >
                <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  {!hasSpareParts ? (
                    <div className="text-xs sm:text-sm text-amber-200 font-medium flex items-start gap-2 leading-relaxed">
                      <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5 animate-pulse" />
                      <div>
                        <strong className="text-amber-300 font-bold underline decoration-amber-400/60 decoration-2">
                          {t('⚠️ คำเตือนสำคัญ:', '⚠️ Important Warning:')}
                        </strong>{' '}
                        {t(
                          'ใบงานนี้ยังไม่มีประวัติการเบิกอะไหล่! กรุณากดปุ่มเบิกอะไหล่ก่อน จึงจะสามารถกดซ่อมเสร็จสิ้นได้',
                          'This job has no spare parts log yet! Please issue spare parts first before marking as completed.'
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs sm:text-sm text-emerald-200 font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      <span>
                        {t(
                          'บันทึกเบิกอะไหล่เรียบร้อยแล้ว สามารถกดซ่อมเสร็จหรือจัดการต่อได้เลย',
                          'Spare parts logged. You can now mark as completed or proceed.'
                        )}
                      </span>
                    </div>
                  )}

                  {buttons.restockLinkBtn}
                </div>

                <div className="w-full flex flex-col gap-2.5 pt-1">
                  <div className="text-xs text-indigo-200 font-medium">
                    {t('ดำเนินการขั้นตอนถัดไป:', 'Next steps:')}
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-wrap">
                    {!job.backupDeviceId && buttons.swapModalLinkBtn}

                    {hasSpareParts && (
                      <form action={actions.completeJobAction} className="w-full sm:w-auto">
                        {buttons.completeJobBtn}
                      </form>
                    )}

                    {isDeyeOrTmda && (
                      <form action={actions.waitingDeyeSendAction} className="w-full sm:w-auto">
                        {buttons.waitingDeyeSendBtn}
                      </form>
                    )}
                  </div>
                </div>
              </div>
            )}

            {job.status === 'WAITING_DEYE_SEND' && (
              <form action={actions.sentToDeyeAction}>{buttons.sentToDeyeBtn}</form>
            )}

            {job.status === 'SENT_TO_DEYE' && (
              <form action={actions.completedByDeyeAction}>{buttons.completedByDeyeBtn}</form>
            )}

            {isReadyForDelivery && (
              <div className="w-full p-4 bg-emerald-500/15 border border-emerald-500/40 rounded-xl space-y-3">
                <p className="text-xs sm:text-sm font-bold text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />{' '}
                  {t(
                    'เครื่องซ่อมเสร็จแล้ว! กรุณาเลือกวิธีส่งมอบเพื่อปิดเคส:',
                    'Repair completed! Please choose a delivery method to close the job:'
                  )}
                </p>

                {job.backupDeviceId ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <form action={actions.swapPermanentAction} className="w-full sm:w-auto">
                      {buttons.swapPermanentBtn}
                    </form>
                    <form action={actions.returnBackupAndDeliverAction} className="w-full sm:w-auto">
                      {buttons.returnBackupAndDeliverBtn}
                    </form>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <form action={actions.returnedCustomerPickupAction} className="w-full sm:w-auto">
                      {buttons.returnedCustomerPickupBtn}
                    </form>
                    <form action={actions.returnedShippedAction} className="w-full sm:w-auto">
                      {buttons.returnedShippedBtn}
                    </form>
                  </div>
                )}
              </div>
            )}

            {isFinalClosed && (
              <div className="w-full p-4 bg-emerald-950/40 border border-emerald-500/40 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-emerald-200">
                <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
                  <PackageCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>
                    {t('ปิดการดำเนินการเรียบร้อยด้วยสถานะ', 'Closed with status')}:{' '}
                    <span className="text-white underline">{currentStatusText}</span>
                  </span>
                </div>
                {job.closedAt && (
                  <span className="text-xs text-emerald-300/80">
                    {t('ปิดเมื่อ', 'Closed at')}: {new Date(job.closedAt).toLocaleString(dateLocale)}
                  </span>
                )}
              </div>
            )}

            {job.status !== 'CANCELLED' && !isFinalClosed && (
              <div className="w-full flex justify-end pt-1">
                <form action={actions.cancelJobAction}>{buttons.cancelJobBtn}</form>
              </div>
            )}
          </div>
        </div>
      )}

      {swapModal}
      {editForm}
    </div>
  );
}