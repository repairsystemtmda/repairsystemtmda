'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  GitCommit,
  PackageCheck,
  Truck,
  Store,
  Wrench,
  Sparkles,
  X,
  Loader2,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export interface StandardFlowJobState {
  id: string;
  status: string;
  category: string;
  brandName: string;
  serialNumber: string;
  newSerialNumber?: string;
  repairNote?: string;
  completionOption?: string;
  trackingNumber?: string;
  closedAt?: string | null;
}

type CompletionChoice = 'FULL_TEST_PASS' | 'REPAIRED' | 'NEW_UNIT';

interface StandardFlowControllerProps {
  initialJob: StandardFlowJobState;
  statusLabels: Record<string, string>;
}

export default function StandardFlowController({
  initialJob,
  statusLabels,
}: StandardFlowControllerProps) {
  const { locale, t } = useLanguage();
  const dateLocale = locale === 'en' ? 'en-US' : 'th-TH';

  const [jobState, setJobState] = useState<StandardFlowJobState>(initialJob);
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<CompletionChoice>('FULL_TEST_PASS');
  const [repairDetail, setRepairDetail] = useState(initialJob.repairNote || '');
  const [newUnitSn, setNewUnitSn] = useState(initialJob.newSerialNumber || '');

  const [shippingModalMode, setShippingModalMode] = useState<'10' | '11' | null>(null);
  const [trackingNumber, setTrackingNumber] = useState(initialJob.trackingNumber || '');

  const [isSaving, setIsSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isCompletedStep = jobState.status === 'COMPLETED';
  const isFinalStep = jobState.status === '10' || jobState.status === '11';

  const persistJobPatch = async (patchPayload: Record<string, unknown>) => {
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const res = await fetch(`/api/jobs/${jobState.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchPayload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || t('บันทึกสถานะไม่สำเร็จ', 'Failed to save status'));
      }
      return await res.json().catch(() => ({}));
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : t('เกิดข้อผิดพลาดในการบันทึก', 'An error occurred while saving');
      setErrorMsg(message);
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmCompletePopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedChoice === 'REPAIRED' && !repairDetail.trim()) {
      setErrorMsg(t('กรุณากรอกข้อมูลการซ่อม', 'Please enter repair details'));
      return;
    }

    if (selectedChoice === 'NEW_UNIT' && !newUnitSn.trim()) {
      setErrorMsg(
        t('กรุณากรอก Serial Number (S/N) เครื่องใหม่', 'Please enter the new unit Serial Number (S/N)')
      );
      return;
    }

    const nextState: StandardFlowJobState = {
      ...jobState,
      status: 'COMPLETED',
      completionOption: selectedChoice,
      repairNote: selectedChoice === 'REPAIRED' ? repairDetail.trim() : jobState.repairNote,
      newSerialNumber: selectedChoice === 'NEW_UNIT' ? newUnitSn.trim() : jobState.newSerialNumber,
    };

    setJobState(nextState);
    setIsCompleteModalOpen(false);
    setFeedbackMsg(
      selectedChoice === 'FULL_TEST_PASS'
        ? t('อัปเดตเป็น ซ่อมเสร็จ (1. Full test ผ่าน) เรียบร้อยแล้ว', 'Updated to Completed (1. Full test passed)')
        : selectedChoice === 'REPAIRED'
          ? t('อัปเดตเป็น ซ่อมเสร็จ (2. ซ่อม.) เรียบร้อยแล้ว', 'Updated to Completed (2. Repaired)')
          : t('อัปเดตเป็น ซ่อมเสร็จ (3. ให้เครื่องใหม่) เรียบร้อยแล้ว', 'Updated to Completed (3. Replacement unit)')
    );

    try {
      await persistJobPatch({
        status: 'COMPLETED',
        completionOption: selectedChoice,
        repairNote: selectedChoice === 'REPAIRED' ? repairDetail.trim() : undefined,
        newSerialNumber: selectedChoice === 'NEW_UNIT' ? newUnitSn.trim() : undefined,
      });
    } catch {
      // คง State ที่อัปเดตไว้บนหน้าจอ
    }
  };

  const handleSelectStatus10 = async () => {
    const nowIso = new Date().toISOString();
    const nextState: StandardFlowJobState = {
      ...jobState,
      status: '10',
      closedAt: nowIso,
    };

    setJobState(nextState);
    setShippingModalMode(null);
    setFeedbackMsg(
      t(
        'อัปเดตเป็น ส่งมอบคืนลูกค้า (ลูกค้ารับเอง) เรียบร้อยแล้ว',
        'Updated to Returned (Customer Pickup)'
      )
    );

    try {
      await persistJobPatch({
        status: '10',
        closedAt: nowIso,
      });
    } catch {
      // คง State ที่อัปเดตไว้บนหน้าจอ
    }
  };

  const handleConfirmStatus11 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingNumber.trim()) {
      setErrorMsg(
        t('กรุณากรอกเลขพัสดุสำหรับจัดส่งขนส่ง', 'Please enter a tracking number for shipping')
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const nextState: StandardFlowJobState = {
      ...jobState,
      status: '11',
      trackingNumber: trackingNumber.trim(),
      closedAt: nowIso,
    };

    setJobState(nextState);
    setShippingModalMode(null);
    setFeedbackMsg(
      t(
        'อัปเดตเป็น ส่งมอบคืนลูกค้า (จัดส่งขนส่ง) เรียบร้อยแล้ว',
        'Updated to Returned (Shipped)'
      )
    );

    try {
      await persistJobPatch({
        status: '11',
        trackingNumber: trackingNumber.trim(),
        closedAt: nowIso,
      });
    } catch {
      // คง State ที่อัปเดตไว้บนหน้าจอ
    }
  };

  const renderCompletionSummary = () => {
    if (!jobState.completionOption) return null;
    if (jobState.completionOption === 'FULL_TEST_PASS') {
      return (
        <div className="text-xs bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5 text-emerald-200">
          {t('รายการที่เลือกตอนซ่อมเสร็จ', 'Selected completion option')}:{' '}
          <strong className="text-white">{t('1. Full test ผ่าน', '1. Full test passed')}</strong>
        </div>
      );
    }
    if (jobState.completionOption === 'REPAIRED') {
      return (
        <div className="text-xs bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5 text-emerald-200 space-y-1">
          <div>
            {t('รายการที่เลือกตอนซ่อมเสร็จ', 'Selected completion option')}:{' '}
            <strong className="text-white">{t('2. ซ่อม.', '2. Repaired')}</strong>
          </div>
          {jobState.repairNote && (
            <div className="text-indigo-100">
              {t('ข้อมูลการซ่อม', 'Repair details')}: {jobState.repairNote}
            </div>
          )}
        </div>
      );
    }
    return (
      <div className="text-xs bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5 text-emerald-200 space-y-1">
        <div>
          {t('รายการที่เลือกตอนซ่อมเสร็จ', 'Selected completion option')}:{' '}
          <strong className="text-white">{t('3. ให้เครื่องใหม่', '3. Replacement unit')}</strong>
        </div>
        {jobState.newSerialNumber && (
          <div className="font-mono text-amber-200">
            {t('S/N เครื่องใหม่', 'New unit S/N')}: {jobState.newSerialNumber}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 p-4 sm:p-5 rounded-2xl shadow-lg border border-indigo-900/30 text-white space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-500/20 border border-blue-400/30 rounded-xl text-blue-400 shrink-0">
            <GitCommit className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white tracking-wide">
              {t('ระบบควบคุมขั้นตอนงานซ่อม', 'Repair Workflow Controller')} (
              {jobState.category || t('อุปกรณ์', 'Device')}
              {jobState.brandName ? ` · ${jobState.brandName}` : ''})
            </h3>
            <p className="text-xs text-indigo-200">
              {t(
                'เส้นทาง: PENDING → ซ่อมเสร็จ → ส่งมอบคืนลูกค้า (ลูกค้ารับเอง) หรือ ส่งมอบคืนลูกค้า (จัดส่งขนส่ง)',
                'Flow: PENDING → Completed → Returned (Customer Pickup) or Returned (Shipped)'
              )}
            </p>
          </div>
        </div>
        <div className="text-xs bg-white/10 px-3 py-2 rounded-xl text-blue-100 border border-white/15 flex items-center justify-between sm:justify-start gap-2 backdrop-blur-md">
          <span className="text-slate-300">{t('สถานะปัจจุบัน', 'Current Status')}:</span>
          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/25 text-emerald-300 font-semibold border border-emerald-500/40 text-center">
            {statusLabels[jobState.status] || jobState.status}
          </span>
          {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-300" />}
        </div>
      </div>

      {feedbackMsg && (
        <div className="bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && !isCompleteModalOpen && shippingModalMode === null && (
        <div className="bg-red-500/20 border border-red-400/40 text-red-200 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm">
          {errorMsg}
        </div>
      )}

      {renderCompletionSummary()}

      {!isFinalStep && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          {!isCompletedStep && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setIsCompleteModalOpen(true);
              }}
              className="w-full sm:w-auto justify-center px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer border border-emerald-400/35"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-100" />
              {t('ซ่อมเสร็จ', 'Mark Completed')}
            </button>
          )}

          {isCompletedStep && (
            <div className="w-full p-4 bg-emerald-500/15 border border-emerald-500/40 rounded-xl space-y-3">
              <p className="text-xs sm:text-sm font-bold text-emerald-300">
                {t(
                  'ซ่อมเสร็จแล้ว — เลือกขั้นตอนถัดไปเพื่อปิดงาน:',
                  'Completed — Choose the next step to close the job:'
                )}
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSelectStatus10}
                  className="w-full sm:w-auto justify-center px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow transition cursor-pointer flex items-center gap-2 border border-emerald-400/30"
                >
                  <Store className="w-4 h-4" />
                  {t('ส่งมอบคืนลูกค้า (ลูกค้ารับเอง)', 'Returned (Customer Pickup)')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setShippingModalMode('11');
                  }}
                  className="w-full sm:w-auto justify-center px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow transition cursor-pointer flex items-center gap-2 border border-blue-400/30"
                >
                  <Truck className="w-4 h-4" />
                  {t('ส่งมอบคืนลูกค้า (จัดส่งขนส่ง)', 'Returned (Shipped)')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {isFinalStep && (
        <div className="w-full p-4 bg-emerald-950/40 border border-emerald-500/40 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-emerald-200">
          <div className="space-y-1 text-xs sm:text-sm font-semibold">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>
                {t('ปิดงานเรียบร้อยแล้ว', 'Job closed')}:{' '}
                <span className="text-white underline">
                  {jobState.status === '10'
                    ? t('ส่งมอบคืนลูกค้า (ลูกค้ารับเอง)', 'Returned (Customer Pickup)')
                    : t('ส่งมอบคืนลูกค้า (จัดส่งขนส่ง)', 'Returned (Shipped)')}
                </span>
              </span>
            </div>
            {jobState.status === '11' && jobState.trackingNumber && (
              <div className="pl-7 font-mono text-sky-200">
                {t('เลขพัสดุ', 'Tracking No.')}: {jobState.trackingNumber}
              </div>
            )}
          </div>
          {jobState.closedAt && (
            <span className="text-xs text-emerald-300/80">
              {t('อัปเดตเมื่อ', 'Updated at')}: {new Date(jobState.closedAt).toLocaleString(dateLocale)}
            </span>
          )}
        </div>
      )}

      {isCompleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 text-gray-900">
          <form
            onSubmit={handleConfirmCompletePopup}
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-gray-100"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h4 className="text-base sm:text-lg font-bold text-gray-900">
                {t('ยืนยันเข้าสู่สถานะ ซ่อมเสร็จ', 'Confirm Mark as Completed')}
              </h4>
              <button
                type="button"
                onClick={() => setIsCompleteModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-xl text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <div className="space-y-2.5">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                  selectedChoice === 'FULL_TEST_PASS'
                    ? 'bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <input
                  type="radio"
                  name="completionChoice"
                  checked={selectedChoice === 'FULL_TEST_PASS'}
                  onChange={() => setSelectedChoice('FULL_TEST_PASS')}
                  className="mt-1 text-emerald-600"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    {t('1. Full test ผ่าน', '1. Full test passed')}
                  </div>
                  <p className="text-xs text-gray-500">
                    {t(
                      'ทดสอบการทำงานครบถ้วนและผ่านเกณฑ์',
                      'Full functionality tested and passed'
                    )}
                  </p>
                </div>
              </label>

              <label
                className={`flex flex-col gap-2.5 p-3.5 rounded-xl border cursor-pointer transition ${
                  selectedChoice === 'REPAIRED'
                    ? 'bg-blue-50/70 border-blue-500 ring-2 ring-blue-500/20'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="completionChoice"
                    checked={selectedChoice === 'REPAIRED'}
                    onChange={() => setSelectedChoice('REPAIRED')}
                    className="mt-1 text-blue-600"
                  />
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                      <Wrench className="w-4 h-4 text-blue-600" />
                      {t('2. ซ่อม.', '2. Repaired')}
                    </div>
                    <p className="text-xs text-gray-500">
                      {t('บันทึกข้อมูลการซ่อมที่ดำเนินการ', 'Record repair work performed')}
                    </p>
                  </div>
                </div>
                {selectedChoice === 'REPAIRED' && (
                  <div className="pl-7">
                    <textarea
                      rows={2}
                      value={repairDetail}
                      onChange={(e) => setRepairDetail(e.target.value)}
                      placeholder={t('กรอกข้อมูลการซ่อม...', 'Enter repair details...')}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm font-medium text-gray-900 focus:border-blue-500 outline-none"
                    />
                  </div>
                )}
              </label>

              <label
                className={`flex flex-col gap-2.5 p-3.5 rounded-xl border cursor-pointer transition ${
                  selectedChoice === 'NEW_UNIT'
                    ? 'bg-amber-50/70 border-amber-500 ring-2 ring-amber-500/20'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="completionChoice"
                    checked={selectedChoice === 'NEW_UNIT'}
                    onChange={() => setSelectedChoice('NEW_UNIT')}
                    className="mt-1 text-amber-600"
                  />
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      {t('3. ให้เครื่องใหม่', '3. Replacement unit')}
                    </div>
                    <p className="text-xs text-gray-500">
                      {t(
                        'ระบุ S/N เครื่องใหม่ที่ให้ลูกค้า (ไม่นับเครื่องเสียเป็นสต็อกเครื่องสำรอง)',
                        'Enter replacement S/N for customer (faulty unit is not added to loaner stock)'
                      )}
                    </p>
                  </div>
                </div>
                {selectedChoice === 'NEW_UNIT' && (
                  <div className="pl-7">
                    <input
                      type="text"
                      value={newUnitSn}
                      onChange={(e) => setNewUnitSn(e.target.value)}
                      placeholder={t(
                        'กรอกข้อความ S/N เครื่องใหม่...',
                        'Enter new unit S/N...'
                      )}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm font-mono font-bold text-gray-900 focus:border-amber-500 outline-none"
                    />
                  </div>
                )}
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setIsCompleteModalOpen(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
              >
                {t('ยกเลิก', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-sm cursor-pointer"
              >
                {t('ยืนยัน ซ่อมเสร็จ', 'Confirm Completed')}
              </button>
            </div>
          </form>
        </div>
      )}

      {shippingModalMode === '11' && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 text-gray-900">
          <form
            onSubmit={handleConfirmStatus11}
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-gray-100"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h4 className="text-base sm:text-lg font-bold text-gray-900">
                {t('ส่งมอบคืนลูกค้า (จัดส่งขนส่ง)', 'Returned (Shipped)')}
              </h4>
              <button
                type="button"
                onClick={() => setShippingModalMode(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-xl text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-gray-700">
                {t('เลขพัสดุ (Tracking Number)', 'Tracking Number')} *
              </label>
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder={t('กรอกเลขพัสดุ...', 'Enter tracking number...')}
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm font-mono font-bold text-gray-900 focus:border-blue-500 outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShippingModalMode(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
              >
                {t('ยกเลิก', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-sm cursor-pointer"
              >
                {t('ยืนยันจัดส่งขนส่ง', 'Confirm Shipping')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}