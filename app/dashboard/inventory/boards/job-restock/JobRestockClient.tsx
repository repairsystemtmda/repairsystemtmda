'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  RotateCcw,
  Search,
  CheckCircle2,
  Building2,
  Wrench,
  Loader2,
  Trash2,
  Plus,
  X,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface SparePart {
  id: string;
  code: string | null;
  boardModelCode: string | null;
  model: string | null;
  name: string;
  stock: number;
  location?: string | null;
}

interface WithdrawnPart {
  stockLogId: string;
  sparePartId: string;
  sparePartName: string;
  sparePartCode: string | null;
  quantity: number;
}

interface Job {
  id: string;
  jobNo: string;
  customerName: string | null;
  model: string | null;
  serialNumber: string | null;
  status: string | null;
  withdrawnParts?: WithdrawnPart[];
}

interface RestockItem {
  sparePartId: string;
  stockLogId: string;
  quantity: number;
}

interface JobRestockClientProps {
  spareParts?: SparePart[];
  jobs?: Job[];
  actionHandler: (formData: FormData) => Promise<void>;
}

export default function JobRestockClient({
  spareParts = [],
  jobs = [],
  actionHandler,
}: JobRestockClientProps) {
  const { t } = useLanguage();

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const [purposeType, setPurposeType] = useState<'JOB' | 'GENERAL'>('JOB');

  const [restockItems, setRestockItems] = useState<RestockItem[]>([
    { sparePartId: '', stockLogId: '', quantity: 1 },
  ]);

  const [activeItemIndex, setActiveItemIndex] = useState<number | null>(null);

  const [jobSearchQuery, setJobSearchQuery] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [isOpenJobModal, setIsOpenJobModal] = useState(false);

  const [partSearchQuery, setPartSearchQuery] = useState('');
  const [isOpenPartModal, setIsOpenPartModal] = useState(false);

  useEffect(() => {
    if (!loading) return;
    const timer = setInterval(() => {
      setProgress((prev) => (prev >= 92 ? prev : Math.min(prev + 10, 92)));
    }, 250);
    return () => clearInterval(timer);
  }, [loading]);

  const isBackupJob = (job: Job) => {
    const statusStr = (job.status || '').toUpperCase().trim();
    const customerName = (job.customerName || '').toLowerCase();
    return (
      customerName.includes('ซ่อมบำรุง') ||
      customerName.startsWith('[') ||
      statusStr.includes('BACKUP') ||
      statusStr.includes('AVAILABLE')
    );
  };

  const getStatusText = (job: Job) => {
    if (isBackupJob(job)) {
      return t('พร้อมใช้งาน', 'Ready');
    }
    return t('ซ่อมเสร็จแล้ว', 'Completed');
  };

  const validJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (!job) return false;
      const statusStr = (job.status || '').toUpperCase().trim();
      const isCompleted = statusStr.includes('COMP') || statusStr.includes('COMPLETED');
      const isAvailable = isBackupJob(job);

      if (!isCompleted && !isAvailable) return false;
      if (!job.withdrawnParts || job.withdrawnParts.length === 0) return false;
      return true;
    });
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const query = jobSearchQuery.trim().toLowerCase();
    return validJobs.filter((job) => {
      if (!query) return true;
      const customerName = (job.customerName || '').toLowerCase();
      const model = (job.model || '').toLowerCase();
      const serialNumber = (job.serialNumber || '').toLowerCase();
      const jobNo = (job.jobNo || '').toLowerCase();
      return (
        customerName.includes(query) ||
        model.includes(query) ||
        serialNumber.includes(query) ||
        jobNo.includes(query)
      );
    });
  }, [validJobs, jobSearchQuery]);

  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  const availableParts = useMemo(() => {
    if (purposeType === 'JOB' && selectedJobId) {
      const targetJob = jobs.find((j) => j.id === selectedJobId);
      if (targetJob?.withdrawnParts?.length) {
        return targetJob.withdrawnParts.map((wp) => {
          const matchedPart = spareParts.find((p) => p.id === wp.sparePartId);
          return {
            id: wp.sparePartId,
            stockLogId: wp.stockLogId,
            code: wp.sparePartCode,
            boardModelCode: matchedPart?.boardModelCode || null,
            model: matchedPart?.model || null,
            name: wp.sparePartName,
            stock: wp.quantity,
            location: matchedPart?.location || null,
            isWithdrawnView: true,
          };
        });
      }
      return [];
    }

    return spareParts.map((p) => ({
      ...p,
      stockLogId: '',
      isWithdrawnView: false,
    }));
  }, [purposeType, selectedJobId, jobs, spareParts]);

  const filteredParts = useMemo(() => {
    const query = partSearchQuery.trim().toLowerCase();
    return availableParts.filter((part) => {
      if (!query) return true;
      const code = (part.code || part.boardModelCode || '').toLowerCase();
      const name = (part.name || '').toLowerCase();
      const model = (part.model || '').toLowerCase();
      return code.includes(query) || name.includes(query) || model.includes(query);
    });
  }, [availableParts, partSearchQuery]);

  const getItemMaxQty = (item: RestockItem) => {
    if (purposeType !== 'JOB' || !selectedJobId || !item.sparePartId) return 999999;
    const matchPart = selectedJob?.withdrawnParts?.find(
      (p) =>
        p.sparePartId === item.sparePartId &&
        (!item.stockLogId || p.stockLogId === item.stockLogId)
    );
    return matchPart?.quantity || 999999;
  };

  const resetItems = () => {
    setRestockItems([{ sparePartId: '', stockLogId: '', quantity: 1 }]);
  };

  const handleAddItemRow = () => {
    setRestockItems((prev) => [...prev, { sparePartId: '', stockLogId: '', quantity: 1 }]);
  };

  const handleRemoveItemRow = (index: number) => {
    setRestockItems((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== index)));
  };

  const handleItemQuantityChange = (index: number, rawQty: number) => {
    setRestockItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const maxQty = getItemMaxQty(item);
        const clamped = Math.max(1, Math.min(rawQty || 1, maxQty));
        return { ...item, quantity: clamped };
      })
    );
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (purposeType === 'JOB' && !selectedJobId) {
      setErrorMsg(
        t('กรุณาเลือกเครื่องซ่อมที่ต้องการคืนอะไหล่', 'Please select a repair unit to return parts')
      );
      return;
    }

    for (let i = 0; i < restockItems.length; i++) {
      const item = restockItems[i];
      if (!item.sparePartId) {
        setErrorMsg(
          t(
            `กรุณาเลือกบอร์ดอะไหล่ในรายการที่ ${i + 1}`,
            `Please select a board/part for item #${i + 1}`
          )
        );
        return;
      }
      const maxQty = getItemMaxQty(item);
      if (purposeType === 'JOB' && item.quantity > maxQty) {
        setErrorMsg(
          t(
            `จำนวนคืนของรายการที่ ${i + 1} เกินจำนวนที่เบิกไป (${maxQty} ชิ้น)`,
            `Return quantity for item #${i + 1} exceeds withdrawn amount (${maxQty})`
          )
        );
        return;
      }
    }

    setLoading(true);
    setProgress(20);
    setErrorMsg('');

    try {
      const formData = new FormData(event.currentTarget);
      const firstItem = restockItems[0];

      const payloadItems = restockItems.map((item) => ({
        sparePartId: item.sparePartId,
        stockLogId: purposeType === 'JOB' ? item.stockLogId || undefined : undefined,
        quantity: item.quantity,
      }));

      formData.set('actionType', 'RESTOCK');
      formData.set('purposeType', purposeType);
      formData.set('itemsJson', JSON.stringify(payloadItems));

      // คงฟิลด์เดี่ยวไว้เผื่อ actionHandler เดิมยังอ่านค่าแถวแรก
      formData.set('sparePartId', firstItem.sparePartId);
      formData.set('quantity', String(firstItem.quantity));

      if (purposeType === 'JOB') {
        formData.set('jobId', selectedJobId);
        if (firstItem.stockLogId) {
          formData.set('stockLogId', firstItem.stockLogId);
        }
      } else {
        formData.delete('jobId');
        formData.delete('stockLogId');
      }

      setProgress(70);
      await actionHandler(formData);
      setProgress(100);
    } catch (err: any) {
      if (err?.message?.includes('NEXT_REDIRECT') || err?.digest?.includes('NEXT_REDIRECT')) {
        return;
      }
      console.error(err);
      setErrorMsg(
        err?.message || t('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง', 'An error occurred. Please try again.')
      );
      setLoading(false);
      setProgress(0);
    }
  }

  return (
    <div className="p-3 sm:p-6 max-w-3xl mx-auto space-y-4 sm:space-y-6 pb-24">
      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl border border-gray-100 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Loader2 className="w-5 h-5 text-emerald-600 animate-spin shrink-0" />
                <span className="text-sm font-black text-gray-900 truncate">
                  {t('กำลังบันทึกการคืนอะไหล่เข้าคลัง...', 'Saving board returns to stock...')}
                </span>
              </div>
              <span className="text-sm font-mono font-black text-emerald-600 shrink-0">
                {progress}%
              </span>
            </div>

            <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden border border-gray-200">
              <div
                className="h-full bg-emerald-500 transition-all duration-200 ease-out rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="text-xs text-gray-500 font-semibold text-center">
              {t('กรุณารอสักครู่ อย่าปิดหน้าต่างนี้', 'Please wait, do not close this window')}
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/dashboard/inventory/boards"
            className="p-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-gray-700 transition shadow-xs flex-shrink-0"
            title={t('ย้อนกลับ', 'Back')}
          >
            <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 font-bold" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-2xl font-black text-gray-900 flex items-center gap-1.5 truncate">
              <RotateCcw className="w-4 h-4 sm:w-7 sm:h-7 text-emerald-600 flex-shrink-0" />
              <span className="truncate">{t('คืนอะไหล่เข้าคลัง', 'Return Parts to Stock')}</span>
            </h1>
            <p className="text-[11px] sm:text-sm font-bold text-gray-500 truncate">
              {t(
                'บันทึกคืนบอร์ดอะไหล่กลับเข้าคลังสต็อก',
                'Record spare board returns back into inventory stock'
              )}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-3.5 rounded-xl text-xs sm:text-sm font-bold shadow-xs">
          {errorMsg}
        </div>
      )}

      <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-200">
        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          <div>
            <label className="block text-xs sm:text-sm font-black text-gray-800 tracking-wide mb-2">
              {t('วัตถุประสงค์ / ปลายทางในการทำรายการ', 'Purpose / Destination')}{' '}
              <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPurposeType('JOB');
                  setSelectedJobId('');
                  resetItems();
                  setErrorMsg('');
                }}
                className={`py-2.5 px-3 rounded-xl text-[11px] sm:text-sm font-black transition flex items-center justify-center gap-1.5 border shadow-xs cursor-pointer ${
                  purposeType === 'JOB'
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-500/20'
                    : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Wrench className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate">{t('ผูกกับเครื่องซ่อม', 'Link to Repair Job')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPurposeType('GENERAL');
                  setSelectedJobId('');
                  resetItems();
                  setErrorMsg('');
                }}
                className={`py-2.5 px-3 rounded-xl text-[11px] sm:text-sm font-black transition flex items-center justify-center gap-1.5 border shadow-xs cursor-pointer ${
                  purposeType === 'GENERAL'
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-500/20'
                    : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate">
                  {t('คืนจากสาขา / ทั่วไป', 'Branch / General Return')}
                </span>
              </button>
            </div>
          </div>

          {purposeType === 'JOB' && (
            <div>
              <label className="block text-xs sm:text-sm font-black text-gray-800 tracking-wide mb-1.5 sm:mb-2">
                {t('เลือกเครื่องซ่อม', 'Select Repair Unit')}{' '}
                <span className="text-red-500">*</span>
              </label>
              <div
                onClick={() => {
                  setErrorMsg('');
                  setIsOpenJobModal(true);
                }}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-bold text-gray-900 cursor-pointer flex items-center justify-between hover:border-emerald-400 transition shadow-xs"
              >
                <span
                  className={
                    selectedJob
                      ? 'text-gray-900 font-extrabold truncate pr-2'
                      : 'text-gray-400 font-bold truncate pr-2'
                  }
                >
                  {selectedJob
                    ? `${selectedJob.customerName || t('ไม่ระบุชื่อ', 'Unnamed')} (${
                        selectedJob.model || '-'
                      }) [SN: ${selectedJob.serialNumber || '-'}]`
                    : t(
                        '-- คลิกเลือกเครื่องซ่อมที่เคยเบิกอะไหล่ --',
                        '-- Click to select repair unit with withdrawals --'
                      )}
                </span>
                <Search className="w-4 h-4 text-gray-500 font-bold shrink-0" />
              </div>

              {isOpenJobModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
                  <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-gray-200 p-6 space-y-4 max-h-[90vh] flex flex-col">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base sm:text-lg font-black text-gray-900 truncate">
                        {t(
                          'ค้นหาเครื่องซ่อม (ชื่อ, โมเดล, SN)',
                          'Search Repair Unit (Name, Model, SN)'
                        )}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsOpenJobModal(false)}
                        className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 transition flex-shrink-0 cursor-pointer"
                      >
                        <X className="w-5 h-5 font-bold" />
                      </button>
                    </div>

                    <div className="relative">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        placeholder={t(
                          'พิมพ์ชื่อลูกค้า, โมเดล หรือเลข SN...',
                          'Type customer name, model, or serial number...'
                        )}
                        value={jobSearchQuery}
                        onChange={(e) => setJobSearchQuery(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-white border-2 border-emerald-500 rounded-2xl text-xs sm:text-sm outline-none font-bold text-gray-900"
                        autoFocus
                      />
                    </div>

                    <div className="overflow-y-auto space-y-3 pr-1 flex-1">
                      {filteredJobs.map((job) => {
                        const isBackup = isBackupJob(job);
                        return (
                          <div
                            key={job.id}
                            onClick={() => {
                              setSelectedJobId(job.id);
                              resetItems();
                              setIsOpenJobModal(false);
                              setJobSearchQuery('');
                            }}
                            className="p-4 rounded-2xl text-xs sm:text-sm flex justify-between items-center gap-3 transition border border-gray-200 cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/40 bg-white"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-black text-gray-900 text-sm sm:text-base truncate">
                                {job.customerName || t('ไม่ระบุชื่อ', 'Unnamed')}
                              </div>
                              <div className="text-xs text-gray-500 font-bold flex items-center gap-1.5 flex-wrap">
                                <span>
                                  {t('รุ่น', 'Model')}:{' '}
                                  <strong className="text-gray-900">{job.model || '-'}</strong>
                                </span>
                                <span>•</span>
                                <span>
                                  SN:{' '}
                                  <strong className="text-blue-600 font-extrabold">
                                    {job.serialNumber || '-'}
                                  </strong>
                                </span>
                              </div>
                            </div>
                            <span
                              className={`text-xs font-extrabold px-3.5 py-1.5 rounded-full border shrink-0 ${
                                isBackup
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-blue-50 text-blue-600 border-blue-200'
                              }`}
                            >
                              {getStatusText(job)}
                            </span>
                          </div>
                        );
                      })}
                      {filteredJobs.length === 0 && (
                        <div className="text-center py-8 text-gray-400 font-bold text-xs sm:text-sm">
                          {t(
                            'ไม่พบรายการเครื่องซ่อมที่ตรงกับการค้นหา',
                            'No matching repair units found'
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="block text-xs sm:text-sm font-black text-gray-800 tracking-wide">
                {t('รายการบอร์ดอะไหล่ที่ต้องการคืนเข้าคลัง', 'Boards / Parts to Return')}{' '}
                <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] text-gray-500 font-bold">
                {t('สามารถเพิ่มได้หลายรายการ', 'Multiple items supported')}
              </span>
            </div>

            {restockItems.map((item, index) => {
              const matchedWithdrawn =
                purposeType === 'JOB'
                  ? selectedJob?.withdrawnParts?.find(
                      (wp) =>
                        wp.sparePartId === item.sparePartId &&
                        (!item.stockLogId || wp.stockLogId === item.stockLogId)
                    )
                  : undefined;

              const matchedCatalog = spareParts.find((p) => p.id === item.sparePartId);
              const maxQty = getItemMaxQty(item);

              const displayLabel = matchedWithdrawn
                ? `[${matchedWithdrawn.sparePartCode || matchedCatalog?.boardModelCode || '-'}] ${
                    matchedWithdrawn.sparePartName
                  } (${t('เบิกไป', 'Withdrawn')}: ${matchedWithdrawn.quantity})`
                : matchedCatalog
                ? `[${
                    matchedCatalog.code || matchedCatalog.boardModelCode || matchedCatalog.model || '-'
                  }] ${matchedCatalog.name} (${t('คงเหลือ', 'Stock')}: ${matchedCatalog.stock})`
                : t(
                    `-- คลิกเลือกบอร์ดอะไหล่ รายการที่ ${index + 1} --`,
                    `-- Click to select board/part for item #${index + 1} --`
                  );

              return (
                <div
                  key={index}
                  className="bg-gray-50/90 p-4 rounded-2xl border-2 border-gray-200 space-y-3 shadow-xs"
                >
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="text-xs font-black text-gray-700 bg-gray-200 px-2.5 py-1 rounded-lg">
                      {t('รายการที่', 'Item #')} {index + 1}
                    </span>
                    {restockItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItemRow(index)}
                        className="p-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl border border-red-200 transition flex items-center gap-1 cursor-pointer"
                        title={t('ลบรายการนี้', 'Remove item')}
                      >
                        <Trash2 className="w-4 h-4 font-bold" />
                        <span className="text-xs font-bold">{t('ลบรายการนี้', 'Remove')}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                    <div
                      onClick={() => {
                        if (purposeType === 'JOB' && !selectedJobId) {
                          setErrorMsg(
                            t(
                              'กรุณาเลือกเครื่องซ่อมก่อนเลือกบอร์ดอะไหล่',
                              'Please select a repair unit before picking a board'
                            )
                          );
                          return;
                        }
                        setActiveItemIndex(index);
                        setErrorMsg('');
                        setIsOpenPartModal(true);
                      }}
                      className="flex-1 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm font-bold text-gray-900 cursor-pointer flex items-center justify-between hover:border-emerald-400 transition shadow-xs"
                    >
                      <span
                        className={
                          item.sparePartId
                            ? 'text-gray-900 font-extrabold truncate pr-2'
                            : 'text-gray-400 font-bold truncate pr-2'
                        }
                      >
                        {displayLabel}
                      </span>
                      <Search className="w-4 h-4 text-gray-500 font-bold shrink-0" />
                    </div>

                    <div className="w-full sm:w-32 flex items-center gap-1.5">
                      <span className="text-xs text-gray-500 font-bold sm:hidden">
                        {t('จำนวน', 'Qty')}:
                      </span>
                      <input
                        type="number"
                        value={item.quantity}
                        min={1}
                        max={purposeType === 'JOB' && item.sparePartId ? maxQty : undefined}
                        onChange={(e) =>
                          handleItemQuantityChange(index, parseInt(e.target.value, 10) || 1)
                        }
                        className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm font-black text-gray-900 text-center outline-none focus:border-emerald-500 shadow-xs"
                      />
                    </div>
                  </div>

                  {purposeType === 'JOB' && item.sparePartId && (
                    <p className="text-[11px] text-blue-600 font-bold">
                      {t('สูงสุดที่เบิกไป', 'Max withdrawn')}: {maxQty} {t('ชิ้น', 'pcs')}
                    </p>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleAddItemRow}
              className="w-full py-3 border-2 border-dashed border-emerald-400 hover:border-emerald-500 text-emerald-600 hover:bg-emerald-50/50 font-black text-xs sm:text-sm rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4 font-bold" /> {t('เพิ่มรายการคืน', 'Add Return Item')}
            </button>

            {isOpenPartModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
                <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-gray-200 p-6 space-y-4 max-h-[90vh] flex flex-col">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base sm:text-lg font-black text-amber-600 flex items-center gap-2 truncate">
                      <Search className="w-5 h-5 shrink-0" />
                      <span>
                        {purposeType === 'JOB'
                          ? t(
                              'เลือกอะไหล่ที่เคยเบิกไปของเครื่องนี้',
                              'Select Withdrawn Parts for This Unit'
                            )
                          : t('ค้นหาและเลือกอะไหล่', 'Search and Select Spare Part')}
                      </span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsOpenPartModal(false)}
                      className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 transition flex-shrink-0 cursor-pointer"
                    >
                      <X className="w-5 h-5 font-bold" />
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500" />
                    <input
                      type="text"
                      placeholder={t(
                        'พิมพ์รหัสรุ่นบอร์ด หรือชื่อบอร์ดอะไหล่...',
                        'Type board model code or part name...'
                      )}
                      value={partSearchQuery}
                      onChange={(e) => setPartSearchQuery(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-white border-2 border-amber-500 rounded-2xl text-xs sm:text-sm outline-none font-bold text-gray-900"
                      autoFocus
                    />
                  </div>

                  <div className="overflow-y-auto space-y-3 pr-1 flex-1">
                    {filteredParts.map((part) => (
                      <div
                        key={`${part.id}-${part.stockLogId || 'catalog'}`}
                        onClick={() => {
                          if (activeItemIndex !== null) {
                            setRestockItems((prev) =>
                              prev.map((item, idx) =>
                                idx === activeItemIndex
                                  ? {
                                      ...item,
                                      sparePartId: part.id,
                                      stockLogId: part.stockLogId || '',
                                      quantity: Math.min(item.quantity || 1, part.stock || 1),
                                    }
                                  : item
                              )
                            );
                          }
                          setIsOpenPartModal(false);
                          setPartSearchQuery('');
                          setActiveItemIndex(null);
                        }}
                        className="p-4 rounded-2xl text-xs sm:text-sm flex justify-between items-center gap-3 transition border border-gray-200 cursor-pointer hover:border-amber-400 hover:bg-amber-50/40 bg-white group"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                              {part.code || part.boardModelCode || '-'}
                            </span>
                            <span className="font-black text-gray-900 text-sm group-hover:text-amber-600 transition truncate">
                              {part.name}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 font-semibold flex items-center gap-2 flex-wrap">
                            <span>
                              {t('รุ่นเครื่อง', 'Model')}:{' '}
                              <strong className="text-gray-900">{part.model || '-'}</strong>
                            </span>
                            {part.location && (
                              <span>
                                • {t('ตำแหน่ง', 'Location')}:{' '}
                                <strong className="text-gray-900">{part.location}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-extrabold px-3.5 py-1.5 rounded-full border shrink-0 ${
                            purposeType === 'JOB'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {purposeType === 'JOB'
                            ? `${t('เบิกไป', 'Withdrawn')}: ${part.stock}`
                            : `${t('คงเหลือ', 'Stock')}: ${part.stock}`}
                        </span>
                      </div>
                    ))}
                    {filteredParts.length === 0 && (
                      <div className="text-center py-8 text-gray-400 font-bold text-xs sm:text-sm">
                        {purposeType === 'JOB'
                          ? t(
                              'เครื่องซ่อมนี้ยังไม่มีประวัติการเบิกอะไหล่',
                              'This unit has no withdrawal history'
                            )
                          : t('ไม่พบรายการอะไหล่ที่ค้นหา', 'No matching spare parts found')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-black text-gray-800 tracking-wide mb-1.5 sm:mb-2">
              {t('หมายเหตุเพิ่มเติม', 'Additional Note')}
            </label>
            <textarea
              name="note"
              rows={2}
              placeholder={t(
                'รายละเอียดเพิ่มเติม หรือสภาพบอร์ดในการคืน...',
                'Enter additional details or board condition upon return...'
              )}
              className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-bold text-gray-900 outline-none shadow-xs"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-3 border-t border-gray-100">
            <Link
              href="/dashboard/inventory/boards"
              className="w-full sm:w-auto px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-extrabold text-xs sm:text-sm rounded-xl transition text-center"
            >
              {t('ยกเลิก', 'Cancel')}
            </Link>
            <button
              type="submit"
              disabled={loading}
              className={`w-full sm:w-auto px-6 py-2.5 rounded-xl font-black text-xs sm:text-sm text-white transition shadow-sm flex items-center justify-center gap-1.5 ${
                loading
                  ? 'bg-emerald-400 cursor-not-allowed opacity-80'
                  : 'bg-emerald-600 hover:bg-emerald-700 active:scale-95 cursor-pointer'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>
                    {t('กำลังบันทึก...', 'Saving...')} {progress > 0 ? `${progress}%` : ''}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 font-bold" />
                  <span>{t('ยืนยันคืนเข้าคลัง', 'Confirm Return to Stock')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}