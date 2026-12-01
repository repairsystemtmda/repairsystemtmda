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
        throw new Error(data.error || 'บันทึกสถานะไม่สำเร็จ');
      }
      return await res.json().catch(() => ({}));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก';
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
      setErrorMsg('กรุณากรอกข้อมูลการซ่อม');
      return;
    }

    if (selectedChoice === 'NEW_UNIT' && !newUnitSn.trim()) {
      setErrorMsg('กรุณากรอก Serial Number (S/N) เครื่องใหม่');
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
        ? 'อัปเดตเป็น ซ่อมเสร็จ (1. Full test ผ่าน) เรียบร้อยแล้ว'
        : selectedChoice === 'REPAIRED'
          ? 'อัปเดตเป็น ซ่อมเสร็จ (2. ซ่อม.) เรียบร้อยแล้ว'
          : 'อัปเดตเป็น ซ่อมเสร็จ (3. ให้เครื่องใหม่) เรียบร้อยแล้ว'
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
    setFeedbackMsg('อัปเดตเป็น ส่งมอบคืนลูกค้า (ลูกค้ารับเอง) เรียบร้อยแล้ว');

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
      setErrorMsg('กรุณากรอกเลขพัสดุสำหรับจัดส่งขนส่ง');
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
    setFeedbackMsg('อัปเดตเป็น ส่งมอบคืนลูกค้า (จัดส่งขนส่ง) เรียบร้อยแล้ว');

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
          รายการที่เลือกตอนซ่อมเสร็จ: <strong className="text-white">1. Full test ผ่าน</strong>
        </div>
      );
    }
    if (jobState.completionOption === 'REPAIRED') {
      return (
        <div className="text-xs bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5 text-emerald-200 space-y-1">
          <div>
            รายการที่เลือกตอนซ่อมเสร็จ: <strong className="text-white">2. ซ่อม.</strong>
          </div>
          {jobState.repairNote && (
            <div className="text-indigo-100">ข้อมูลการซ่อม: {jobState.repairNote}</div>
          )}
        </div>
      );
    }
    return (
      <div className="text-xs bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5 text-emerald-200 space-y-1">
        <div>
          รายการที่เลือกตอนซ่อมเสร็จ: <strong className="text-white">3. ให้เครื่องใหม่</strong>
        </div>
        {jobState.newSerialNumber && (
          <div className="font-mono text-amber-200">S/N เครื่องใหม่: {jobState.newSerialNumber}</div>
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
              ระบบควบคุมขั้นตอนงานซ่อม ({jobState.category || 'อุปกรณ์'}
              {jobState.brandName ? ` · ${jobState.brandName}` : ''})
            </h3>
            <p className="text-xs text-indigo-200">
              เส้นทาง: PENDING → ซ่อมเสร็จ → ส่งมอบคืนลูกค้า (ลูกค้ารับเอง) หรือ ส่งมอบคืนลูกค้า
              (จัดส่งขนส่ง)
            </p>
          </div>
        </div>
        <div className="text-xs bg-white/10 px-3 py-2 rounded-xl text-blue-100 border border-white/15 flex items-center justify-between sm:justify-start gap-2 backdrop-blur-md">
          <span className="text-slate-300">สถานะปัจจุบัน:</span>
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
              ซ่อมเสร็จ
            </button>
          )}

          {isCompletedStep && (
            <div className="w-full p-4 bg-emerald-500/15 border border-emerald-500/40 rounded-xl space-y-3">
              <p className="text-xs sm:text-sm font-bold text-emerald-300">
                ซ่อมเสร็จแล้ว — เลือกขั้นตอนถัดไปเพื่อปิดงาน:
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSelectStatus10}
                  className="w-full sm:w-auto justify-center px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow transition cursor-pointer flex items-center gap-2 border border-emerald-400/30"
                >
                  <Store className="w-4 h-4" />
                  ส่งมอบคืนลูกค้า (ลูกค้ารับเอง)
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
                  ส่งมอบคืนลูกค้า (จัดส่งขนส่ง)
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
                ปิดงานเรียบร้อยแล้ว:{' '}
                <span className="text-white underline">
                  {jobState.status === '10'
                    ? 'ส่งมอบคืนลูกค้า (ลูกค้ารับเอง)'
                    : 'ส่งมอบคืนลูกค้า (จัดส่งขนส่ง)'}
                </span>
              </span>
            </div>
            {jobState.status === '11' && jobState.trackingNumber && (
              <div className="pl-7 font-mono text-sky-200">เลขพัสดุ: {jobState.trackingNumber}</div>
            )}
          </div>
          {jobState.closedAt && (
            <span className="text-xs text-emerald-300/80">
              อัปเดตเมื่อ: {new Date(jobState.closedAt).toLocaleString('th-TH')}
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
                ยืนยันเข้าสู่สถานะ ซ่อมเสร็จ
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
                    1. Full test ผ่าน
                  </div>
                  <p className="text-xs text-gray-500">ทดสอบการทำงานครบถ้วนและผ่านเกณฑ์</p>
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
                      2. ซ่อม.
                    </div>
                    <p className="text-xs text-gray-500">บันทึกข้อมูลการซ่อมที่ดำเนินการ</p>
                  </div>
                </div>
                {selectedChoice === 'REPAIRED' && (
                  <div className="pl-7">
                    <textarea
                      rows={2}
                      value={repairDetail}
                      onChange={(e) => setRepairDetail(e.target.value)}
                      placeholder="กรอกข้อมูลการซ่อม..."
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
                      3. ให้เครื่องใหม่
                    </div>
                    <p className="text-xs text-gray-500">
                      ระบุ S/N เครื่องใหม่ที่ให้ลูกค้า (ไม่นับเครื่องเสียเป็นสต็อกเครื่องสำรอง)
                    </p>
                  </div>
                </div>
                {selectedChoice === 'NEW_UNIT' && (
                  <div className="pl-7">
                    <input
                      type="text"
                      value={newUnitSn}
                      onChange={(e) => setNewUnitSn(e.target.value)}
                      placeholder="กรอกข้อความ S/N เครื่องใหม่..."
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
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-sm cursor-pointer"
              >
                ยืนยัน ซ่อมเสร็จ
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
                ส่งมอบคืนลูกค้า (จัดส่งขนส่ง)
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
                เลขพัสดุ (Tracking Number) *
              </label>
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="กรอกเลขพัสดุ..."
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm font-mono font-bold text-gray-900 focus:border-blue-500 outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShippingModalMode(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-sm cursor-pointer"
              >
                ยืนยันจัดส่งขนส่ง
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}