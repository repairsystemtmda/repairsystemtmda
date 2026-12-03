'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Layers,
  Package,
  Search,
  X,
  Upload,
  Image as ImageIcon,
  AlertTriangle,
  Loader2,
  Trash2,
  Plus,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface SparePart {
  id: string;
  code: string | null;
  boardModelCode: string | null;
  model: string | null;
  partNo?: string | null;
  sku?: string | null;
  name: string;
  location: string | null;
  stock: number;
}

interface Job {
  id: string;
  jobNo: string;
  customerName: string | null;
  model: string | null;
  serialNumber: string | null;
  serialNumberLast4?: string | null;
  status: string | null;
  withdrawnParts?: {
    stockLogId: string;
    sparePartId: string;
    sparePartName: string;
    sparePartCode: string | null;
    quantity: number;
  }[];
}

interface WithdrawItem {
  sparePartId: string;
  quantity: number;
  boardImagePreview: string | null;
  qrImagePreview: string | null;
}

interface WithdrawClientProps {
  spareParts?: SparePart[];
  jobs?: Job[];
  actionHandler: (formData: FormData) => Promise<void>;
}

export default function WithdrawClient({
  spareParts = [],
  jobs = [],
  actionHandler,
}: WithdrawClientProps) {
  const { t } = useLanguage();

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [warningModalMsg, setWarningModalMsg] = useState<string | null>(null);

  const actionType = 'WITHDRAW';
  const [purposeType, setPurposeType] = useState<'JOB' | 'GENERAL'>('JOB');

  const [withdrawItems, setWithdrawItems] = useState<WithdrawItem[]>([
    { sparePartId: '', quantity: 1, boardImagePreview: null, qrImagePreview: null },
  ]);

  const [activeItemIndex, setActiveItemIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isOpenModal, setIsOpenModal] = useState(false);

  const [jobSearchQuery, setJobSearchQuery] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [isOpenJobModal, setIsOpenJobModal] = useState(false);

  useEffect(() => {
    if (!loading) return;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 92) return prev;
        const step = prev < 50 ? 12 : prev < 80 ? 6 : 2;
        return Math.min(prev + step, 92);
      });
    }, 250);

    return () => clearInterval(timer);
  }, [loading]);

  const handlePurposeTypeChange = (pType: 'JOB' | 'GENERAL') => {
    setPurposeType(pType);
    setWithdrawItems([
      { sparePartId: '', quantity: 1, boardImagePreview: null, qrImagePreview: null },
    ]);
    setSelectedJobId('');
    setErrorMsg('');
  };

  const filteredParts = useMemo(() => {
    const listToFilter = spareParts;
    const query = searchQuery.trim().toLowerCase();
    if (!query) return listToFilter;

    return listToFilter.filter((part) => {
      const name = (part.name || '').toLowerCase();
      const code = (part.code || '').toLowerCase();
      const boardModelCode = (part.boardModelCode || '').toLowerCase();
      const model = (part.model || '').toLowerCase();
      const partNo = (part.partNo || '').toLowerCase();
      const sku = (part.sku || '').toLowerCase();

      return (
        name.includes(query) ||
        code.includes(query) ||
        boardModelCode.includes(query) ||
        model.includes(query) ||
        partNo.includes(query) ||
        sku.includes(query)
      );
    });
  }, [spareParts, searchQuery]);

  const filteredJobs = useMemo(() => {
    const query = jobSearchQuery.trim().toLowerCase();

    return jobs.filter((job) => {
      if (!job) return false;

      const rawStatus = (job.status || '').trim().toUpperCase();
      const customerName = (job.customerName || '').trim().toLowerCase();

      if (
        rawStatus.includes('DELETED') ||
        rawStatus.includes('CANCEL') ||
        rawStatus.includes('CANCELED') ||
        rawStatus.includes('REMOVE') ||
        rawStatus.includes('EXCLUDED') ||
        rawStatus.includes('INACTIVE') ||
        rawStatus === 'AVAILABLE'
      ) {
        return false;
      }

      const isRepairing =
        rawStatus.includes('IN_REPAIR') ||
        rawStatus.includes('MAINTENANCE') ||
        rawStatus.includes('REPAIR') ||
        rawStatus.includes('BACKUP') ||
        rawStatus.includes('ซ่อมบำรุง') ||
        rawStatus.includes('กำลังซ่อม');

      if (!isRepairing) return false;
      if (!query) return true;

      const model = (job.model || '').toLowerCase();
      const serialNumber = (job.serialNumber || '').toLowerCase();
      const serialNumberLast4 = (job.serialNumberLast4 || '').toLowerCase();

      return (
        customerName.includes(query) ||
        model.includes(query) ||
        serialNumber.includes(query) ||
        serialNumberLast4.includes(query)
      );
    });
  }, [jobs, jobSearchQuery]);

  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  const handleAddItemRow = () => {
    setWithdrawItems([
      ...withdrawItems,
      { sparePartId: '', quantity: 1, boardImagePreview: null, qrImagePreview: null },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (withdrawItems.length === 1) return;
    setWithdrawItems(withdrawItems.filter((_, i) => i !== index));
  };

  const handleItemQuantityChange = (index: number, qty: number) => {
    const newItems = [...withdrawItems];
    newItems[index].quantity = qty > 0 ? qty : 1;
    setWithdrawItems(newItems);
  };

  const resizeImage = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1024;
          const MAX_HEIGHT = 1024;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);

          resolve(canvas.toDataURL('image/jpeg', 0.75));
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleImageChangeForItem = async (
    e: React.ChangeEvent<HTMLInputElement>,
    itemIndex: number,
    type: 'board' | 'qr'
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = async () => {
        URL.revokeObjectURL(objectUrl);
        if (img.width <= img.height) {
          const targetName =
            type === 'board'
              ? t('รูปที่ 1 (เต็มบอร์ด)', 'Photo 1 (Full Board)')
              : t('รูปที่ 2 (QR Code / S/N)', 'Photo 2 (QR Code / S/N)');
          const msg = t(
            `${targetName} ของรายการที่ ${itemIndex + 1} เป็น "แนวตั้งหรือจัตุรัส" กรุณาหมุนโทรศัพท์และถ่ายภาพใน "แนวนอน" เท่านั้นครับ`,
            `${targetName} for item #${itemIndex + 1} is portrait or square. Please rotate your device and take the photo in landscape orientation.`
          );
          setWarningModalMsg(msg);

          const newItems = [...withdrawItems];
          if (type === 'board') newItems[itemIndex].boardImagePreview = null;
          else newItems[itemIndex].qrImagePreview = null;
          setWithdrawItems(newItems);
        } else {
          try {
            setErrorMsg('');
            setLoading(true);
            setProgress(35);
            setProgressLabel(t('กำลังย่อและประมวลผลรูปภาพ...', 'Compressing and processing image...'));
            const compressedBase64 = await resizeImage(file);
            const newItems = [...withdrawItems];
            if (type === 'board') {
              newItems[itemIndex].boardImagePreview = compressedBase64;
            } else {
              newItems[itemIndex].qrImagePreview = compressedBase64;
            }
            setWithdrawItems(newItems);
            setProgress(100);
          } catch (err) {
            console.error('Error compressing image:', err);
            setErrorMsg(
              t(
                'เกิดข้อผิดพลาดในการประมวลผลรูปภาพ กรุณาลองใหม่อีกครั้ง',
                'Failed to process image. Please try again.'
              )
            );
          } finally {
            setTimeout(() => {
              setLoading(false);
              setProgress(0);
              setProgressLabel('');
            }, 250);
          }
        }
      };
      img.src = objectUrl;
    }
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (purposeType === 'JOB' && !selectedJobId) {
      setErrorMsg(t('กรุณาเลือกข้อมูลเครื่อง/ใบงานซ่อม', 'Please select a repair unit/job'));
      return;
    }

    for (let i = 0; i < withdrawItems.length; i++) {
      const item = withdrawItems[i];
      if (!item.sparePartId) {
        setErrorMsg(
          t(
            `กรุณาเลือกบอร์ดอะไหล่ในรายการที่ ${i + 1}`,
            `Please select a spare part for item #${i + 1}`
          )
        );
        return;
      }
      if (purposeType === 'JOB' && (!item.boardImagePreview || !item.qrImagePreview)) {
        setErrorMsg(
          t(
            `กรุณาอัปโหลดรูปถ่ายหลักฐานทั้ง 2 รูป (เต็มบอร์ดและ QR) ให้ครบถ้วนในรายการที่ ${i + 1}`,
            `Please upload both proof photos (full board and QR) for item #${i + 1}`
          )
        );
        return;
      }
    }

    setLoading(true);
    setProgress(15);
    setProgressLabel(t('กำลังเตรียมข้อมูลและบันทึกการเบิก...', 'Preparing and saving withdrawal...'));
    setErrorMsg('');

    try {
      const formData = new FormData(event.currentTarget);

      const payloadItems = withdrawItems.map((item) => ({
        sparePartId: item.sparePartId,
        quantity: item.quantity,
        boardImageBase64: item.boardImagePreview,
        qrImageBase64: item.qrImagePreview,
      }));

      setProgress(45);
      formData.set('itemsJson', JSON.stringify(payloadItems));
      formData.set('actionType', actionType);
      formData.set('purposeType', purposeType);

      if (purposeType === 'JOB' && selectedJobId) {
        formData.set('jobId', selectedJobId);
      } else {
        formData.delete('jobId');
      }

      setProgress(70);
      await actionHandler(formData);
      setProgress(100);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(
        err.message || t('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง', 'An error occurred. Please try again.')
      );
      setLoading(false);
      setProgress(0);
      setProgressLabel('');
    }
  }

  return (
    <div className="p-3 sm:p-6 max-w-3xl mx-auto space-y-4 sm:space-y-6 pb-24">
      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl border border-gray-100 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Loader2 className="w-5 h-5 text-amber-600 animate-spin shrink-0" />
                <span className="text-sm font-black text-gray-900 truncate">
                  {progressLabel || t('กำลังดำเนินการ...', 'Processing...')}
                </span>
              </div>
              <span className="text-sm font-mono font-black text-amber-600 shrink-0">
                {progress}%
              </span>
            </div>

            <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden border border-gray-200">
              <div
                className="h-full bg-amber-500 transition-all duration-200 ease-out rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="text-xs text-gray-500 font-semibold text-center">
              {t('กรุณารอสักครู่ อย่าปิดหน้าต่างนี้', 'Please wait, do not close this window')}
            </p>
          </div>
        </div>
      )}

      {warningModalMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl border border-gray-100 p-6 text-center space-y-4">
            <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-gray-900">
                {t('ตรวจพบรูปแนวตั้ง!', 'Portrait Photo Detected!')}
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed">{warningModalMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setWarningModalMsg(null)}
              className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm rounded-2xl shadow-md transition cursor-pointer"
            >
              {t('รับทราบ / ถ่ายใหม่', 'Got It / Retake')}
            </button>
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
              <Layers className="w-4 h-4 sm:w-7 sm:h-7 text-blue-600 flex-shrink-0" />
              <span className="truncate">{t('ตัดเบิกอะไหล่', 'Withdraw Spare Parts')}</span>
            </h1>
            <p className="text-[11px] sm:text-sm font-bold text-gray-500 truncate">
              {t(
                'บันทึกการเบิกใช้อุปกรณ์อะไหล่สำหรับงานซ่อมและส่งสาขา',
                'Record spare part withdrawals for repairs and branch transfers'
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
                onClick={() => handlePurposeTypeChange('JOB')}
                className={`py-2.5 px-3 rounded-xl text-[11px] sm:text-sm font-extrabold border transition flex items-center justify-center gap-1.5 ${
                  purposeType === 'JOB'
                    ? 'bg-blue-50 border-blue-600 text-blue-700 shadow-xs ring-2 ring-blue-500/20'
                    : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                }`}
              >
                <span className="truncate">{t('ผูกกับเครื่องซ่อม', 'Link to Repair Job')}</span>
              </button>
              <button
                type="button"
                onClick={() => handlePurposeTypeChange('GENERAL')}
                className={`py-2.5 px-3 rounded-xl text-[11px] sm:text-sm font-extrabold border transition flex items-center justify-center gap-1.5 ${
                  purposeType === 'GENERAL'
                    ? 'bg-blue-50 border-blue-600 text-blue-700 shadow-xs ring-2 ring-blue-500/20'
                    : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-gray-100'
                }`}
              >
                <span className="truncate">
                  {t('เบิกส่งสาขา / ทั่วไป', 'Branch / General Use')}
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
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-bold text-gray-900 cursor-pointer flex items-center justify-between hover:border-blue-400 transition shadow-xs"
              >
                <span
                  className={
                    selectedJob
                      ? 'text-gray-900 font-extrabold truncate pr-2'
                      : 'text-gray-400 font-bold truncate pr-2'
                  }
                >
                  {selectedJob
                    ? `${selectedJob.customerName || t('ไม่ระบุชื่อ', 'Unnamed')} ${
                        selectedJob.model ? `(${selectedJob.model})` : ''
                      } ${selectedJob.serialNumber ? `[SN: ${selectedJob.serialNumber}]` : ''}`
                    : t('-- คลิกเลือกเครื่องซ่อม --', '-- Click to select repair unit --')}
                </span>
                <Search className="w-4 h-4 text-gray-500 font-bold shrink-0" />
              </div>

              {isOpenJobModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm">
                  <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-gray-200 p-4 sm:p-6 space-y-3.5 max-h-[90vh] flex flex-col">
                    <div className="flex items-center justify-between border-b pb-2.5">
                      <h3 className="text-sm sm:text-lg font-black text-gray-900 truncate">
                        {t(
                          'ค้นหาเครื่องซ่อม (ชื่อ, โมเดล, SN)',
                          'Search Repair Unit (Name, Model, SN)'
                        )}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsOpenJobModal(false)}
                        className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 transition flex-shrink-0"
                      >
                        <X className="w-4 h-4 font-bold" />
                      </button>
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder={t(
                          'พิมพ์ชื่อลูกค้า, โมเดล หรือเลข SN 4 ตัวท้าย...',
                          'Type customer name, model, or last 4 SN digits...'
                        )}
                        value={jobSearchQuery}
                        onChange={(e) => setJobSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm outline-none focus:border-blue-500 font-bold text-gray-900 shadow-inner"
                        autoFocus
                      />
                    </div>

                    <div className="overflow-y-auto space-y-2.5 pr-1 flex-1">
                      {filteredJobs.length === 0 ? (
                        <div className="p-6 text-center text-xs sm:text-sm font-bold text-gray-500">
                          {t(
                            'ไม่พบรายการเครื่องซ่อมที่ตรงกับเงื่อนไข',
                            'No matching repair units found'
                          )}
                        </div>
                      ) : (
                        filteredJobs.map((job) => {
                          const customerName = (job.customerName || '').trim();
                          const rawStatus = (job.status || '').trim().toUpperCase();

                          let statusText = t('กำลังซ่อม', 'In Repair');
                          let statusClass = 'bg-blue-50 text-blue-700 border-blue-200';

                          if (rawStatus.includes('BACKUP') || customerName.startsWith('[')) {
                            statusText = t('กำลังซ่อมบำรุง', 'Maintenance');
                            statusClass = 'bg-amber-50 text-amber-800 border-amber-200';
                          }

                          return (
                            <div
                              key={job.id}
                              onClick={() => {
                                setSelectedJobId(job.id);
                                setIsOpenJobModal(false);
                                setJobSearchQuery('');
                              }}
                              className="p-3 rounded-xl text-xs sm:text-sm flex justify-between items-center gap-3 transition border cursor-pointer hover:bg-blue-50/50 hover:border-blue-300 text-gray-900 border-gray-200 bg-white shadow-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-black text-xs sm:text-base text-gray-900 truncate">
                                  {customerName || t('ไม่ระบุชื่อลูกค้า', 'Unnamed Customer')}
                                </div>
                                <div className="text-[11px] sm:text-xs font-bold text-gray-500 flex items-center gap-1.5 mt-0.5 truncate">
                                  <span>
                                    {t('รุ่น', 'Model')}:{' '}
                                    <strong className="text-gray-800 font-black">
                                      {job.model || '-'}
                                    </strong>
                                  </span>
                                  <span>•</span>
                                  <span>
                                    SN:{' '}
                                    <strong className="text-blue-600 font-black">
                                      {job.serialNumber || '-'}
                                    </strong>
                                  </span>
                                </div>
                              </div>

                              <span
                                className={`text-[10px] sm:text-xs font-extrabold px-2.5 py-1 rounded-full shrink-0 border ${statusClass}`}
                              >
                                {statusText}
                              </span>
                            </div>
                          );
                        })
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
                {t('รายการบอร์ด/อะไหล่ที่ต้องการตัดเบิก', 'Boards / Parts to Withdraw')}{' '}
                <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] text-gray-500 font-bold">
                {t('สามารถเพิ่มได้หลายรายการ', 'Multiple items supported')}
              </span>
            </div>

            {withdrawItems.map((item, index) => {
              const currentPart = spareParts.find((p) => p.id === item.sparePartId);

              return (
                <div
                  key={index}
                  className="bg-gray-50/90 p-4 rounded-2xl border-2 border-gray-200 space-y-3 shadow-xs"
                >
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="text-xs font-black text-gray-700 bg-gray-200 px-2.5 py-1 rounded-lg">
                      {t('รายการที่', 'Item #')} {index + 1}
                    </span>
                    {withdrawItems.length > 1 && (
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
                        setActiveItemIndex(index);
                        setErrorMsg('');
                        setIsOpenModal(true);
                      }}
                      className="flex-1 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm font-bold text-gray-900 cursor-pointer flex items-center justify-between hover:border-amber-400 transition shadow-xs"
                    >
                      <span
                        className={
                          currentPart
                            ? 'text-gray-900 font-extrabold truncate pr-2'
                            : 'text-gray-400 font-bold truncate pr-2'
                        }
                      >
                        {currentPart
                          ? `[${
                              currentPart.code || currentPart.boardModelCode || currentPart.model || '-'
                            }] ${currentPart.name} (${t('สต็อก', 'Stock')}: ${currentPart.stock})`
                          : t(
                              `-- คลิกเลือกบอร์ดอะไหล่ รายการที่ ${index + 1} --`,
                              `-- Click to select board/part for item #${index + 1} --`
                            )}
                      </span>
                      <Search className="w-4 h-4 text-gray-500 font-bold shrink-0" />
                    </div>

                    <div className="w-full sm:w-28 flex items-center gap-1.5">
                      <span className="text-xs text-gray-500 font-bold sm:hidden">
                        {t('จำนวน', 'Qty')}:
                      </span>
                      <input
                        type="number"
                        value={item.quantity}
                        min={1}
                        onChange={(e) =>
                          handleItemQuantityChange(index, parseInt(e.target.value) || 1)
                        }
                        className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm font-black text-gray-900 text-center outline-none focus:border-amber-500 shadow-xs"
                      />
                    </div>
                  </div>

                  {purposeType === 'JOB' && (
                    <div className="space-y-2 pt-2 border-t border-gray-200">
                      <label className="block text-[11px] sm:text-xs font-black text-gray-700 flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>
                          {t('รูปถ่ายหลักฐานประจำรายการที่', 'Proof photos for item #')} {index + 1}
                        </span>
                        <span className="text-red-500 font-bold">
                          {t('(บังคับอัปโหลดทั้ง 2 ไฟล์)', '(Both photos required)')}
                        </span>
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="relative border-2 border-dashed border-gray-300 rounded-xl p-2 text-center transition bg-white flex flex-col items-center justify-center min-h-[140px] overflow-hidden shadow-xs hover:border-blue-500">
                          {item.boardImagePreview ? (
                            <div className="relative w-full h-32 flex items-center justify-center">
                              <img
                                src={item.boardImagePreview}
                                alt="Board Preview"
                                className="w-full h-full object-cover rounded-lg"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const newItems = [...withdrawItems];
                                  newItems[index].boardImagePreview = null;
                                  setWithdrawItems(newItems);
                                }}
                                className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full shadow-md hover:bg-red-700 transition cursor-pointer"
                                title={t('ลบรูปภาพ', 'Remove photo')}
                              >
                                <X className="w-3.5 h-3.5 font-bold" />
                              </button>
                            </div>
                          ) : (
                            <label className="cursor-pointer w-full h-full flex flex-col items-center justify-center py-2">
                              <Upload className="w-4 h-4 text-blue-600 mb-1" />
                              <span className="text-[11px] font-black text-gray-800">
                                {t('รูปที่ 1: ถ่ายเต็มบอร์ด *', 'Photo 1: Full Board *')}
                              </span>
                              <span className="text-[10px] text-red-600 font-bold mt-0.5">
                                {t('(ถ่ายรูปแนวนอนเท่านั้น)', '(Landscape only)')}
                              </span>
                              <span className="text-[10px] font-bold text-gray-400 mt-0.5">
                                {t('คลิกเพื่อเลือกหรือถ่ายรูป', 'Click to choose or take photo')}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageChangeForItem(e, index, 'board')}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>

                        <div className="relative border-2 border-dashed border-gray-300 rounded-xl p-2 text-center transition bg-white flex flex-col items-center justify-center min-h-[140px] overflow-hidden shadow-xs hover:border-blue-500">
                          {item.qrImagePreview ? (
                            <div className="relative w-full h-32 flex items-center justify-center">
                              <img
                                src={item.qrImagePreview}
                                alt="QR Preview"
                                className="w-full h-full object-cover rounded-lg"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const newItems = [...withdrawItems];
                                  newItems[index].qrImagePreview = null;
                                  setWithdrawItems(newItems);
                                }}
                                className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full shadow-md hover:bg-red-700 transition cursor-pointer"
                                title={t('ลบรูปภาพ', 'Remove photo')}
                              >
                                <X className="w-3.5 h-3.5 font-bold" />
                              </button>
                            </div>
                          ) : (
                            <label className="cursor-pointer w-full h-full flex flex-col items-center justify-center py-2">
                              <Upload className="w-4 h-4 text-blue-600 mb-1" />
                              <span className="text-[11px] font-black text-gray-800">
                                {t('รูปที่ 2: ถ่าย QR Code / S/N *', 'Photo 2: QR Code / S/N *')}
                              </span>
                              <span className="text-[10px] text-red-600 font-bold mt-0.5">
                                {t('(ถ่ายรูปแนวนอนเท่านั้น)', '(Landscape only)')}
                              </span>
                              <span className="text-[10px] font-bold text-gray-400 mt-0.5">
                                {t('คลิกเพื่อเลือกหรือถ่ายรูป', 'Click to choose or take photo')}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageChangeForItem(e, index, 'qr')}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleAddItemRow}
              className="w-full py-3 border-2 border-dashed border-blue-400 hover:border-blue-500 text-blue-600 hover:bg-blue-50/50 font-black text-xs sm:text-sm rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4 font-bold" /> {t('เพิ่มรายการเบิก', 'Add Withdrawal Item')}
            </button>

            {isOpenModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm">
                <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-gray-200 p-4 sm:p-6 space-y-3.5 max-h-[90vh] flex flex-col">
                  <div className="flex items-center justify-between border-b pb-2.5">
                    <h3 className="text-sm sm:text-lg font-black text-gray-900 flex items-center gap-1.5 truncate">
                      <Search className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600 shrink-0" />
                      <span>{t('ค้นหาและเลือกอะไหล่', 'Search and Select Spare Part')}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsOpenModal(false)}
                      className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 transition flex-shrink-0"
                    >
                      <X className="w-4 h-4 font-bold" />
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder={t(
                        'พิมพ์รหัสรุ่นบอร์ด, ชื่อบอร์ดอะไหล่ หรือ รุ่นเครื่อง...',
                        'Type board model code, part name, or model...'
                      )}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-white border-2 border-amber-400 rounded-xl text-xs sm:text-sm outline-none focus:border-amber-600 font-bold text-gray-900 shadow-sm"
                      autoFocus
                    />
                  </div>

                  <div className="overflow-y-auto space-y-3 pr-1 flex-1 bg-gray-50/50 p-1">
                    {filteredParts.length === 0 ? (
                      <div className="py-12 text-center text-xs text-gray-400 font-bold">
                        {t('ไม่พบรายการอะไหล่ที่คุณค้นหา', 'No matching spare parts found')}
                      </div>
                    ) : (
                      filteredParts.map((part) => {
                        const displayCode = part.code || part.boardModelCode || part.model || '';

                        return (
                          <div
                            key={part.id}
                            onClick={() => {
                              if (activeItemIndex !== null) {
                                const newItems = [...withdrawItems];
                                newItems[activeItemIndex].sparePartId = part.id;
                                setWithdrawItems(newItems);
                              }
                              setIsOpenModal(false);
                              setSearchQuery('');
                              setActiveItemIndex(null);
                            }}
                            className="p-4 bg-white border-2 border-gray-200 hover:border-amber-500 rounded-2xl shadow-sm cursor-pointer transition flex items-center justify-between group"
                          >
                            <div className="space-y-1 min-w-0 pr-2">
                              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                                {displayCode && (
                                  <span className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg font-bold text-xs shrink-0">
                                    {displayCode}
                                  </span>
                                )}
                                <span className="font-extrabold text-gray-900 text-sm group-hover:text-amber-600 transition truncate">
                                  {part.name}
                                </span>
                              </div>

                              <div className="text-xs text-gray-500 font-semibold flex items-center space-x-3 flex-wrap">
                                {part.model && (
                                  <span>
                                    {t('รุ่นเครื่อง', 'Model')}:{' '}
                                    <strong className="text-gray-700">{part.model}</strong>
                                  </span>
                                )}
                                {part.location && (
                                  <span>
                                    {t('ตำแหน่ง', 'Location')}:{' '}
                                    <strong className="text-gray-700">{part.location}</strong>
                                  </span>
                                )}
                              </div>
                            </div>

                            <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl font-bold text-xs shrink-0">
                              {t('คงเหลือ', 'Stock')}: {part.stock}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-black text-gray-800 tracking-wide mb-1.5 sm:mb-2">
              {t('หมายเหตุการเบิก / อาการซ่อม', 'Withdrawal Note / Repair Issue')}
            </label>
            <textarea
              name="note"
              rows={2}
              placeholder={t(
                'ระบุรายละเอียดการเบิกอะไหล่...',
                'Enter withdrawal or repair details...'
              )}
              className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-bold text-gray-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition shadow-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-gray-100">
            <Link
              href="/dashboard/inventory/boards"
              className="py-2.5 bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 font-extrabold text-xs sm:text-sm rounded-xl transition flex items-center justify-center shadow-xs text-center"
            >
              {t('ยกเลิก', 'Cancel')}
            </Link>
            <button
              type="submit"
              disabled={loading}
              className={`py-2.5 rounded-xl font-black text-xs sm:text-sm text-white shadow-sm transition flex items-center gap-1.5 justify-center text-center ${
                loading
                  ? 'bg-amber-300 cursor-not-allowed opacity-80'
                  : 'bg-amber-500 hover:bg-amber-600 active:scale-95 cursor-pointer'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white shrink-0" />
                  <span className="truncate">
                    {t('กำลังบันทึก...', 'Saving...')} {progress > 0 ? `${progress}%` : ''}
                  </span>
                </>
              ) : (
                <>
                  <Package className="w-4 h-4 font-bold shrink-0" />
                  <span className="truncate">
                    {t('ยืนยันการเบิกอะไหล่ทั้งหมด', 'Confirm All Withdrawals')}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}