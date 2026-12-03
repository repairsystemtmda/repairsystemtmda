'use client';

import type { ReactNode } from 'react';
import {
  Layers,
  ArrowRight,
  Send,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { JobSubmitButton, JobLinkButton } from './JobActionButton';
import { type StandardFlowJobState } from './StandardFlowController';
import JobDetailClient from './JobDetailClient';
import JobEditForm from './JobEditForm';

interface BrandItem {
  id: string;
  name: string;
}

interface BackupDeviceItem {
  id: string;
  model?: string | null;
  serialNumber?: string | null;
  status?: string | null;
}

interface JobDetailActionsClientProps {
  job: {
    id: string;
    jobNo: string;
    status: string;
    category?: string | null;
    model?: string | null;
    serialNumber?: string | null;
    productNo?: string | null;
    customerName?: string | null;
    phone?: string | null;
    note?: string | null;
    wifiDongleSn?: string | null;
    hasBox?: boolean;
    hasWifiDongle?: boolean;
    brandId?: string | null;
    brand?: { id: string; name: string } | null;
    user?: { name?: string | null; username?: string | null; email?: string | null } | null;
    images?: any[];
    stockLogs?: any[];
    createdAt: string;
    closedAt?: string | null;
    backupDeviceId?: string | null;
    brandName: string;
  };
  brands: BrandItem[];
  backupDevices: BackupDeviceItem[];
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
  updateJobAction: (formData: FormData) => void | Promise<void>;
  swapModal: ReactNode;
}

export default function JobDetailActionsClient({
  job,
  brands,
  backupDevices,
  isSuccess,
  isDeyeOrTmda,
  usesStandardFlow,
  hasSpareParts,
  isReadyForDelivery,
  isFinalClosed,
  initialFlowState,
  actions,
  updateJobAction,
  swapModal,
}: JobDetailActionsClientProps) {
  const { t } = useLanguage();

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

  const savingText = t('กำลังบันทึก...', 'Saving...');

  const buttons = {
    diagnoseBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer border border-indigo-400/35"
      >
        <PlayCircle className="w-4 h-4 text-indigo-200" />{' '}
        {t('เริ่มต้นประเมินอาการ', 'Start Diagnosis')} <ArrowRight className="w-4 h-4" />
      </JobSubmitButton>
    ),
    waitingApprovalBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full justify-center px-4 py-3 bg-orange-600 hover:bg-orange-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer border border-orange-400/35"
      >
        <ShieldAlert className="w-4 h-4 text-orange-200 shrink-0" />{' '}
        {t('ไม่อยู่ในประกัน (รอลูกค้าอนุมัติ)', 'Out of Warranty (Awaiting Approval)')}
      </JobSubmitButton>
    ),
    startRepairBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full justify-center px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer border border-blue-400/35"
      >
        <ShieldCheck className="w-4 h-4 text-blue-200 shrink-0" />{' '}
        {t('อยู่ในประกัน (เริ่มซ่อมได้เลย)', 'Under Warranty (Start Repair)')}
      </JobSubmitButton>
    ),
    approveAndRepairBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-5 py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer border border-blue-400/35"
      >
        🛠 {t('ลูกค้าอนุมัติราคาแล้ว เริ่มซ่อมเลย', 'Price Approved — Start Repair')}{' '}
        <ArrowRight className="w-4 h-4" />
      </JobSubmitButton>
    ),
    restockLinkBtn: (
      <JobLinkButton
        href={`/dashboard/jobs/${job.id}/restock`}
        loadingText={t('กำลังโหลด...', 'Loading...')}
        className="w-full sm:w-auto justify-center px-4 py-3 font-bold text-xs sm:text-sm rounded-xl shadow-lg transition flex items-center gap-2 no-underline bg-amber-500 hover:bg-amber-600 text-white ring-4 ring-amber-400/20 shrink-0"
      >
        <Layers className="w-4 h-4" /> ⚡ {t('เบิกอะไหล่และแนบหลักฐาน', 'Issue Spare Parts')}{' '}
        {!hasSpareParts && t('(จำเป็น)', '(Required)')}
      </JobLinkButton>
    ),
    swapModalLinkBtn: (
      <JobLinkButton
        href={`/dashboard/jobs/${job.id}?showSwapModal=true`}
        loadingText={t('กำลังเปิดหน้าต่าง...', 'Opening modal...')}
        className="w-full sm:w-auto justify-center px-4 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-sm transition flex items-center gap-2 no-underline border border-indigo-400/30"
      >
        🔄 {t('ให้ยืมเครื่องสำรองระหว่างซ่อม', 'Assign Loaner Unit')}
      </JobLinkButton>
    ),
    completeJobBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-sm transition flex items-center gap-2 cursor-pointer border border-emerald-400/30"
      >
        ✅ {t('ซ่อมเครื่องเสร็จสิ้น (COMPLETED)', 'Mark Repair Completed (COMPLETED)')}
      </JobSubmitButton>
    ),
    waitingDeyeSendBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-4 py-3 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-sm transition flex items-center gap-2 cursor-pointer border border-purple-400/30"
      >
        <Send className="w-4 h-4" /> {t('รอส่ง Deye', 'Pending Deye Send')}
      </JobSubmitButton>
    ),
    sentToDeyeBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-5 py-3 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer border border-purple-400/35"
      >
        🚚 {t('ส่งเครื่องไป Deye แล้ว', 'Sent to Deye')} <ArrowRight className="w-4 h-4" />
      </JobSubmitButton>
    ),
    completedByDeyeBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer border border-purple-400/35"
      >
        ✅{' '}
        {t(
          'Deye ซ่อมเสร็จส่งกลับมาแล้ว (COMPLETED_BY_DEYE)',
          'Deye Repaired & Returned (COMPLETED_BY_DEYE)'
        )}{' '}
        <CheckCircle2 className="w-4 h-4" />
      </JobSubmitButton>
    ),
    swapPermanentBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-4 py-3 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow transition cursor-pointer flex items-center gap-2 border border-purple-400/30"
      >
        🔄 {t('ทางเลือก 1: เปลี่ยนเครื่องสำรองให้ถาวร', 'Option 1: Permanent Loaner Swap')}
      </JobSubmitButton>
    ),
    returnBackupAndDeliverBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow transition cursor-pointer flex items-center gap-2 border border-purple-400/30"
      >
        👤{' '}
        {t(
          'ทางเลือก 2: คืนเครื่องสำรอง + ส่งมอบเครื่องลูกค้า',
          'Option 2: Return Loaner & Deliver Unit'
        )}
      </JobSubmitButton>
    ),
    returnedCustomerPickupBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow transition cursor-pointer flex items-center gap-2 border border-purple-400/30"
      >
        🏢 {t('ลูกค้ามารับเครื่องคืนเองที่ร้าน', 'Customer Pickup at Shop')}
      </JobSubmitButton>
    ),
    returnedShippedBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow transition cursor-pointer flex items-center gap-2 border border-purple-400/30"
      >
        🚚 {t('จัดส่งเครื่องคืนลูกค้าผ่านระบบขนส่ง', 'Ship Unit Back to Customer')}
      </JobSubmitButton>
    ),
    cancelJobBtn: (
      <JobSubmitButton
        loadingText={savingText}
        className="w-full sm:w-auto justify-center px-4 py-2.5 bg-red-950/50 hover:bg-red-900/60 text-red-300 border border-red-800/40 font-semibold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5"
      >
        ❌ {t('ยกเลิกใบงาน', 'Cancel Job')}
      </JobSubmitButton>
    ),
  };

  return (
    <JobDetailClient
      job={job}
      isSuccess={isSuccess}
      isDeyeOrTmda={isDeyeOrTmda}
      usesStandardFlow={usesStandardFlow}
      hasSpareParts={hasSpareParts}
      isReadyForDelivery={isReadyForDelivery}
      isFinalClosed={isFinalClosed}
      initialFlowState={initialFlowState}
      actions={actions}
      buttons={buttons}
      swapModal={swapModal}
      editForm={
        <JobEditForm
          job={job}
          brands={brands}
          backupDevices={backupDevices}
          statusLabels={statusLabels}
          updateJobAction={updateJobAction}
        />
      }
    />
  );
}