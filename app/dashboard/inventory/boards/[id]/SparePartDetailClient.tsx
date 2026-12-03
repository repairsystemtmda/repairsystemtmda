'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Package,
  ArrowLeft,
  History,
  CheckCircle2,
  SlidersHorizontal,
  Tag,
  Cpu,
  MapPin,
  Layers,
  Boxes,
  GitCommit,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import {
  SaveEditButton,
  AdjustStockButton,
  EditModeToggleButton,
  BoardTypeSelector,
} from './_components/SubmitButtons';

export interface SparePartDetailData {
  id: string;
  name: string;
  boardModelCode: string | null;
  category: string | null;
  boardType?: string | null;
  version?: string | null;
  model: string | null;
  location: string | null;
  minQuantity: number;
  stock: number;
}

export interface SparePartStockLogItem {
  id: string;
  type: string;
  quantity: number;
  note: string | null;
  createdAt: string | Date;
}

interface SparePartDetailClientProps {
  part: SparePartDetailData;
  logs: SparePartStockLogItem[];
  boardTypesFromDb: any[];
  isAdmin: boolean;
  isEditing: boolean;
  isSuccess: boolean;
  isStockSuccess: boolean;
  updateSparePartAction: (formData: FormData) => Promise<void>;
  adjustStockAction: (formData: FormData) => Promise<void>;
}

export default function SparePartDetailClient({
  part,
  logs,
  boardTypesFromDb,
  isAdmin,
  isEditing,
  isSuccess,
  isStockSuccess,
  updateSparePartAction,
  adjustStockAction,
}: SparePartDetailClientProps) {
  const { t } = useLanguage();
  const isEnglish = t('TH', 'EN') === 'EN';
  const locale = isEnglish ? 'en-GB' : 'th-TH';

  const [submitError, setSubmitError] = useState('');

  const categories = [
    { value: 'Inverter', label: t('อินเวอร์เตอร์ (Inverter)', 'Inverter') },
    { value: 'Optimizer', label: t('ออปติไมเซอร์ (Optimizer)', 'Optimizer') },
    {
      value: 'Micro Inverter',
      label: t('ไมโครอินเวอร์เตอร์ (Micro Inverter)', 'Micro Inverter'),
    },
    { value: 'Battery', label: t('แบตเตอรี่ (Battery)', 'Battery') },
    {
      value: 'Solar Pump',
      label: t('อินเวอร์เตอร์ปั๊มน้ำ (Solar Pump)', 'Solar Pump Inverter'),
    },
  ];

  const currentCategoryObj = categories.find((c) => c.value === part.category);
  const displayCategory = currentCategoryObj ? currentCategoryObj.label : part.category || '-';
  const displayBoardType = part.boardType || '-';
  const displayVersion = part.version || '-';
  const isNormalStock = part.stock > part.minQuantity;

  const handleActionWithRedirectSupport = async (
    actionFn: (formData: FormData) => Promise<void>,
    formData: FormData
  ) => {
    setSubmitError('');
    try {
      await actionFn(formData);
    } catch (err: any) {
      if (err?.message?.includes('NEXT_REDIRECT') || err?.digest?.includes('NEXT_REDIRECT')) {
        return;
      }
      setSubmitError(
        err?.message ||
          t('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'Failed to save changes. Please try again.')
      );
    }
  };

  return (
    <div className="p-3 sm:p-6 max-w-5xl mx-auto space-y-4 sm:space-y-6 pb-24">
      {/* ส่วนหัว และปุ่มย้อนกลับ */}
      <div className="flex items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/dashboard/inventory/boards"
            className="p-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-gray-700 transition shadow-xs flex-shrink-0"
            title={t('ย้อนกลับ', 'Back')}
          >
            <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-base sm:text-2xl font-bold text-gray-900 flex items-center gap-1.5 truncate">
              <Package className="w-5 h-5 sm:w-7 sm:h-7 text-blue-600 flex-shrink-0" />
              <span className="truncate">{t('รายละเอียดบอร์ดอะไหล่', 'Spare Board Details')}</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 truncate">
              {t('ข้อมูลเชิงลึกและตำแหน่งจัดเก็บ', 'Detailed specs and storage location')}
            </p>
          </div>
        </div>
      </div>

      {/* แถบแจ้งเตือนเมื่อบันทึกสำเร็จ */}
      {isSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl flex items-center gap-3 shadow-sm text-xs sm:text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            {t(
              'บันทึกการแก้ไขข้อมูลอะไหล่เรียบร้อยแล้ว!',
              'Spare board details updated successfully!'
            )}
          </span>
        </div>
      )}

      {isStockSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl flex items-center gap-3 shadow-sm text-xs sm:text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            {t(
              'ปรับปรุงจำนวนสต็อกและบันทึกประวัติสำเร็จ!',
              'Stock quantity updated and log recorded!'
            )}
          </span>
        </div>
      )}

      {submitError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold">
          {submitError}
        </div>
      )}

      {/* การ์ดแสดงข้อมูลทั่วไป */}
      <div className="bg-white p-4 sm:p-8 rounded-2xl shadow-sm border border-gray-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 pb-4 gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-blue-600 flex-shrink-0" />
              <span>{t('รายละเอียดและสถานะ', 'Details & Status')}</span>
            </h2>
            <span
              className={`text-xs px-2.5 py-1 font-bold rounded-xl border shadow-xs ${
                isNormalStock
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
              }`}
            >
              {t('สถานะ:', 'Status:')}{' '}
              {isNormalStock ? t('ปกติ', 'Normal') : t('เหลือน้อย', 'Low Stock')}
            </span>
          </div>

          <div>{isAdmin && <EditModeToggleButton partId={part.id} isEditing={isEditing} />}</div>
        </div>

        {/* ฟอร์ม / แสดงข้อมูล */}
        <form
          action={(formData) => handleActionWithRedirectSupport(updateSparePartAction, formData)}
          className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6"
        >
          <div>
            <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2 flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-blue-600" />
              <span>{t('ชื่อบอร์ดอะไหล่ *', 'Board Name *')}</span>
            </label>
            <input
              type="text"
              name="name"
              defaultValue={part.name}
              required
              disabled={!isEditing}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition outline-none ${
                isEditing
                  ? 'bg-white border border-gray-300 text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-xs'
                  : 'bg-gray-50/80 border border-transparent text-gray-900 select-none'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-blue-600" />
              <span>{t('รหัสรุ่นบอร์ด (BOARD MODEL CODE)', 'BOARD MODEL CODE')}</span>
            </label>
            <input
              type="text"
              name="boardModelCode"
              defaultValue={part.boardModelCode || ''}
              disabled={!isEditing}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-mono font-bold transition outline-none ${
                isEditing
                  ? 'bg-white border border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-xs'
                  : 'bg-gray-50/80 border border-transparent text-blue-600 select-none'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>{t('หมวดหมู่หลัก (5 รายการ)', 'Main Category (5 Types)')}</span>
            </label>
            {isEditing ? (
              <select
                name="category"
                defaultValue={part.category || 'Inverter'}
                className="w-full px-3.5 py-2.5 appearance-none bg-white border border-gray-300 rounded-xl text-base sm:text-sm font-bold text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition shadow-xs"
              >
                {categories.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={displayCategory}
                disabled
                className="w-full px-3.5 py-2.5 bg-gray-50/80 border border-transparent rounded-xl text-xs sm:text-sm font-bold text-gray-900 select-none"
              />
            )}
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2 flex items-center gap-1.5">
              <Boxes className="w-4 h-4 text-blue-600" />
              <span>{t('ประเภทบอร์ดมาตรฐาน (Board Type)', 'Standard Board Type')}</span>
            </label>
            {isEditing ? (
              <BoardTypeSelector
                boardTypesFromDb={boardTypesFromDb}
                initialValue={part.boardType || ''}
              />
            ) : (
              <input
                type="text"
                value={displayBoardType}
                disabled
                className="w-full px-3.5 py-2.5 bg-gray-50/80 border border-transparent rounded-xl text-xs sm:text-sm font-bold text-gray-900 select-none truncate"
              />
            )}
          </div>

          {/* ช่องกรอก/แสดงผล เวอร์ชัน (Version) */}
          <div>
            <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2 flex items-center gap-1.5">
              <GitCommit className="w-4 h-4 text-blue-600" />
              <span>{t('เวอร์ชัน (Version)', 'Version')}</span>
            </label>
            <input
              type="text"
              name="version"
              defaultValue={part.version || ''}
              disabled={!isEditing}
              placeholder={t('เช่น v1.0, Rev.B', 'e.g. v1.0, Rev.B')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition outline-none ${
                isEditing
                  ? 'bg-white border border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-xs'
                  : 'bg-gray-50/80 border border-transparent text-blue-600 select-none'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-blue-600" />
              <span>{t('รุ่นเครื่องที่รองรับ', 'Compatible Models')}</span>
            </label>
            <input
              type="text"
              name="model"
              defaultValue={part.model || ''}
              disabled={!isEditing}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition outline-none ${
                isEditing
                  ? 'bg-white border border-gray-300 text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-xs'
                  : 'bg-gray-50/80 border border-transparent text-gray-900 select-none'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-blue-600" />
              <span>{t('ตำแหน่งจัดเก็บ (LOCATION)', 'STORAGE LOCATION')}</span>
            </label>
            <input
              type="text"
              name="location"
              defaultValue={part.location || ''}
              disabled={!isEditing}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition outline-none ${
                isEditing
                  ? 'bg-white border border-gray-300 text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-xs'
                  : 'bg-gray-50/80 border border-transparent text-gray-900 select-none'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-blue-600" />
              <span>{t('จำนวนแจ้งเตือนขั้นต่ำ (Min Quantity)', 'Min Alert Quantity')}</span>
            </label>
            <input
              type="number"
              name="minQuantity"
              defaultValue={part.minQuantity}
              min="0"
              disabled={!isEditing}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition outline-none ${
                isEditing
                  ? 'bg-white border border-gray-300 text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-xs'
                  : 'bg-gray-50/80 border border-transparent text-gray-900 select-none'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2">
              {t('จำนวนคงเหลือปัจจุบันในคลัง', 'Current Stock in Warehouse')}
            </label>
            <div className="w-full px-3.5 py-2.5 bg-gray-100 border border-gray-200 rounded-xl text-xs sm:text-sm font-extrabold text-emerald-700 flex items-center justify-between">
              <span>
                {part.stock} {t('ชิ้น', 'pcs')}
              </span>
              <span className="text-[11px] text-gray-500 font-normal">
                {t('*(ยอดปัจจุบัน)*', '*(Current balance)*')}
              </span>
            </div>
          </div>

          {/* ปุ่มบันทึกการแก้ไขข้อมูล */}
          {isAdmin && isEditing && (
            <div className="md:col-span-2 flex justify-end pt-2">
              <SaveEditButton />
            </div>
          )}
        </form>
      </div>

      {/* ส่วนสำหรับ Admin ปรับเพิ่ม/ลดสต็อก */}
      {isAdmin && (
        <div className="bg-white p-4 sm:p-8 rounded-2xl shadow-sm border border-gray-200 space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <SlidersHorizontal className="w-5 h-5 text-slate-700 flex-shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-gray-900">
              {t('จัดการสต็อกด่วน (Admin Adjustment)', 'Quick Stock Adjustment (Admin)')}
            </h2>
          </div>

          <form
            action={(formData) => handleActionWithRedirectSupport(adjustStockAction, formData)}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2">
                  {t('ประเภทการปรับสต็อก *', 'Adjustment Type *')}
                </label>
                <select
                  name="actionType"
                  required
                  className="w-full px-3.5 py-2.5 appearance-none bg-white border border-gray-300 rounded-xl text-base sm:text-sm font-bold text-gray-900 focus:ring-2 focus:ring-slate-500/20 outline-none transition shadow-xs"
                >
                  <option value="ADD">
                    {t('➕ เพิ่มสต็อก (Restock / รับเข้า)', '➕ Add Stock (Restock / In)')}
                  </option>
                  <option value="DEDUCT">
                    {t('➖ ลดสต็อก (Adjust Out / ตัดออก)', '➖ Deduct Stock (Adjust Out)')}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2">
                  {t('จำนวน (ชิ้น) *', 'Quantity (pcs) *')}
                </label>
                <input
                  type="number"
                  name="amount"
                  min="1"
                  required
                  placeholder={t('ระบุจำนวน...', 'Enter quantity...')}
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm font-bold text-gray-900 focus:ring-2 focus:ring-slate-500/20 outline-none transition shadow-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-bold text-gray-700 mb-1.5 sm:mb-2">
                {t('หมายเหตุ / เหตุผลในการปรับ', 'Note / Reason for Adjustment')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  name="note"
                  placeholder={t(
                    'เช่น ตรวจนับสต็อกประจำเดือน...',
                    'e.g. Monthly stock count...'
                  )}
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm text-gray-900 focus:ring-2 focus:ring-slate-500/20 outline-none transition shadow-xs"
                />
                <AdjustStockButton />
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ประวัติการเบิก-จ่าย ล่าสุด */}
      {isAdmin && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden space-y-3">
          <div className="p-4 sm:p-6 border-b border-gray-100 flex items-center gap-2">
            <History className="w-5 h-5 text-blue-600 flex-shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-gray-900">
              {t('ประวัติการเคลื่อนไหวล่าสุด', 'Recent Movement Logs')}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 p-4 sm:hidden">
            {logs.length > 0 ? (
              logs.map((log) => (
                <div
                  key={log.id}
                  className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-medium">
                      {new Date(log.createdAt).toLocaleString(locale)}
                    </span>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                        log.quantity > 0
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {log.type}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-gray-200/60 pt-2 text-xs">
                    <span className="text-gray-600 font-medium">
                      {t('จำนวน:', 'Quantity:')}{' '}
                      <strong
                        className={`font-black ${
                          log.quantity > 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {log.quantity > 0 ? `+${log.quantity}` : log.quantity} {t('ชิ้น', 'pcs')}
                      </strong>
                    </span>
                  </div>
                  {log.note && (
                    <div className="text-xs text-gray-600 bg-white p-2 rounded-lg border border-gray-200">
                      <span className="font-bold text-gray-700">{t('หมายเหตุ:', 'Note:')}</span>{' '}
                      {log.note}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-gray-400 italic text-xs">
                {t(
                  'ยังไม่มีประวัติการเคลื่อนไหวของอะไหล่นี้',
                  'No movement history for this board yet'
                )}
              </div>
            )}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/75 border-b border-gray-200 text-xs uppercase text-gray-600 font-bold tracking-wider">
                  <th className="p-4">{t('วันที่/เวลา', 'Date / Time')}</th>
                  <th className="p-4">{t('ประเภท', 'Type')}</th>
                  <th className="p-4">{t('จำนวน', 'Quantity')}</th>
                  <th className="p-4">{t('หมายเหตุ', 'Note')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm text-gray-800 font-medium">
                {logs.length > 0 ? (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50/50 transition">
                      <td className="p-4 text-gray-600 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString(locale)}
                      </td>
                      <td className="p-4 font-bold">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${
                            log.quantity > 0
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {log.type}
                        </span>
                      </td>
                      <td
                        className={`p-4 font-extrabold whitespace-nowrap ${
                          log.quantity > 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {log.quantity > 0 ? `+${log.quantity}` : log.quantity}
                      </td>
                      <td className="p-4 text-gray-600">{log.note || '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="p-12 text-center text-gray-400 italic font-normal">
                      {t(
                        'ยังไม่มีประวัติการเคลื่อนไหวของอะไหล่นี้',
                        'No movement history for this board yet'
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}