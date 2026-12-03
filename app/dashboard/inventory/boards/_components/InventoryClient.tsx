'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  Package,
  PlusCircle,
  MinusCircle,
  RotateCcw,
  History,
  Eye,
  AlertTriangle,
  Layers,
  MapPin,
  ChevronLeft,
  ChevronRight,
  X,
  Download,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import DeleteButton from './DeleteButton';
import InventoryFilterForm from './InventoryFilterForm';
import { FilterLinkButton } from './FilterLinkButton';

interface SparePartItem {
  id: string;
  name: string;
  boardModelCode?: string | null;
  qrModelCode?: string | null;
  category?: string | null;
  boardType?: string | null;
  version?: string | null;
  model?: string | null;
  location?: string | null;
  stock: number;
  minQuantity: number;
}

interface InventoryClientProps {
  spareParts: SparePartItem[];
  allSpareParts?: SparePartItem[];
  isAdmin: boolean;
  lowStockTotal: number;
  query: string;
  category: string;
  boardType: string;
  filter: string;
  page: number;
  totalPages: number;
  totalItems: number;
  deleteSparePartAction: (formData: FormData) => Promise<void>;
}

const STANDARD_BOARD_TYPES = [
  'MAIN_BOARD',
  'AC_BOARD',
  'POWER_BOARD',
  'IGBT_BOARD',
  'CONTROL_BOARD',
  'LCD_BOARD',
  'COMMUNICATION_BOARD',
  'FILTER_BOARD',
  'RELAY_BOARD',
  'CAPACITOR_BOARD',
  'WIFI_BOARD',
  'INV_BOARD',
  'IND_BOARD',
  'GEN_BOARD',
  'PID_BOARD',
  'PV_BOARD',
  'ARC_BOARD',
  'BMS',
];

export default function InventoryClient({
  spareParts,
  allSpareParts,
  isAdmin,
  lowStockTotal,
  query,
  category,
  boardType,
  filter,
  page,
  totalPages,
  totalItems,
  deleteSparePartAction,
}: InventoryClientProps) {
  const { t } = useLanguage();
  const loadingLabel = t('กำลังโหลด...', 'Loading...');
  const clearingLabel = t('กำลังล้าง...', 'Clearing...');
  const pageLoadingLabel = '...';

  const [liveFilter, setLiveFilter] = useState({
    query,
    category,
    boardType,
  });

  useEffect(() => {
    setLiveFilter({ query, category, boardType });
  }, [query, category, boardType]);

  const isFilteringLocally = Boolean(
    liveFilter.query.trim() || liveFilter.category || liveFilter.boardType
  );

  const displayedParts = useMemo(() => {
    if (!isFilteringLocally) {
      return spareParts;
    }

    const sourceList = allSpareParts && allSpareParts.length > 0 ? allSpareParts : spareParts;
    const tokens = liveFilter.query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return sourceList.filter((part) => {
      if (liveFilter.category && part.category !== liveFilter.category) {
        return false;
      }

      if (liveFilter.boardType) {
        const partBoardType = part.boardType || '';
        if (liveFilter.boardType === 'OTHER') {
          if (STANDARD_BOARD_TYPES.includes(partBoardType)) return false;
        } else if (partBoardType !== liveFilter.boardType) {
          return false;
        }
      }

      if (tokens.length > 0) {
        const haystack = [
          part.boardModelCode,
          part.qrModelCode,
          part.name,
          part.model,
          part.boardType,
          part.version,
          part.location,
          part.category,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return tokens.every((token) => haystack.includes(token));
      }

      return true;
    });
  }, [isFilteringLocally, spareParts, allSpareParts, liveFilter]);

  const effectiveTotalItems = isFilteringLocally ? displayedParts.length : totalItems;

  return (
    <div className="p-3 sm:p-6 max-w-[96rem] mx-auto space-y-5 pb-24">
      {/* ส่วนหัวหน้าเว็บ */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-200 flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Package className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600 flex-shrink-0" />
            <span>{t('ระบบจัดการคลังอะไหล่ (Inventory)', 'Spare Parts Inventory')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 mt-1 font-medium">
            {t(
              'จัดการสต็อก ตรวจสอบบอร์ด และบันทึกความเคลื่อนไหว',
              'Manage stock, inspect boards, and track movement logs'
            )}
          </p>
        </div>

        {/* ส่วนปุ่มควบคุมด้านขวา */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {isAdmin && (
            <FilterLinkButton
              href={`/dashboard/inventory/boards?query=${query}&category=${category}&boardType=${boardType}&filter=low`}
              label={`${t('อะไหล่เหลือน้อย', 'Low Stock')} (${lowStockTotal})`}
              icon={<AlertTriangle className="w-4 h-4 flex-shrink-0" />}
              loadingText={loadingLabel}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl shadow-sm transition whitespace-nowrap ${
                filter === 'low'
                  ? 'bg-red-600 text-white'
                  : 'bg-red-50 hover:bg-red-100 text-red-600 border border-red-200'
              }`}
            />
          )}

          <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:flex-row sm:w-auto items-center">
            <Link
              href="/dashboard/inventory/boards/restock"
              className="col-span-2 sm:col-span-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition text-center whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 flex-shrink-0" />
              <span>{t('เติมสต็อก/ลงทะเบียนบอร์ดใหม่', 'Restock / Register Board')}</span>
            </Link>

            <Link
              href="/dashboard/inventory/boards/withdraw"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition text-center whitespace-nowrap"
            >
              <MinusCircle className="w-4 h-4 flex-shrink-0" />
              <span>{t('เบิกอะไหล่', 'Withdraw Parts')}</span>
            </Link>

            <Link
              href="/dashboard/inventory/boards/job-restock"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition text-center whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 flex-shrink-0" />
              <span>{t('คืนอะไหล่', 'Return Parts')}</span>
            </Link>

            {isAdmin && (
              <a
                href="/api/inventory/boards/export"
                download
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition text-center whitespace-nowrap"
              >
                <Download className="w-4 h-4 flex-shrink-0" />
                <span>{t('ส่งออก Excel', 'Export Excel')}</span>
              </a>
            )}

            {isAdmin && (
              <Link
                href="/dashboard/inventory/logs"
                className="col-span-2 sm:col-span-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs sm:text-sm font-bold rounded-xl transition text-center whitespace-nowrap shadow-xs"
              >
                <History className="w-4 h-4 flex-shrink-0" />
                <span>{t('ประวัติ', 'Logs')}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {isAdmin && filter === 'low' && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm shadow-sm font-semibold">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <span>
              {t(
                'กำลังแสดงเฉพาะรายการอะไหล่ที่เหลือน้อย (Stock ≤ Min Quantity)',
                'Showing low stock items only (Stock ≤ Min Quantity)'
              )}
            </span>
          </div>
          <FilterLinkButton
            href={`/dashboard/inventory/boards?query=${query}&category=${category}&boardType=${boardType}`}
            label={t('ล้างตัวกรอง (แสดงทั้งหมด)', 'Clear Filter (Show All)')}
            icon={<X className="w-3.5 h-3.5" />}
            loadingText={clearingLabel}
            className="text-xs bg-white border border-red-300 hover:bg-red-100 px-3 py-1.5 rounded-lg font-bold transition text-red-700 text-center inline-flex items-center justify-center gap-1"
          />
        </div>
      )}

      <InventoryFilterForm
        initialQuery={query}
        initialCategory={category}
        initialBoardType={boardType}
        initialFilter={filter}
        onLiveFilterChange={setLiveFilter}
      />

      <div className="space-y-3.5">
        {displayedParts.length > 0 ? (
          <>
            {/* มุมมองมือถือ */}
            <div className="grid grid-cols-1 gap-3.5 sm:hidden">
              {displayedParts.map((part) => (
                <div
                  key={part.id}
                  className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-100">
                        {part.boardModelCode || t('ไม่มีรหัสรุ่น', 'No Model Code')}
                      </span>
                      <h2 className="text-base font-bold text-gray-900 mt-1.5">{part.name}</h2>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-bold shadow-xs flex-shrink-0 ${
                        part.stock > part.minQuantity
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white animate-pulse'
                      }`}
                    >
                      {part.stock} {t('ชิ้น', 'pcs')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 border-t border-gray-100 pt-2 font-medium">
                    <div>
                      <span className="text-gray-400 block">{t('หมวดหมู่หลัก', 'Category')}:</span>
                      <span className="text-gray-800 font-semibold">{part.category || '-'}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">{t('ประเภทบอร์ด', 'Board Type')}:</span>
                      <span className="text-gray-800 font-semibold">{part.boardType || '-'}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">
                        {t('เวอร์ชัน (Version)', 'Version')}:
                      </span>
                      <span className="text-blue-600 font-bold">{part.version || '-'}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">
                        {t('รุ่นที่รองรับ', 'Compatible Models')}:
                      </span>
                      <span className="text-gray-800 font-semibold">{part.model || '-'}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">{t('ตำแหน่งเก็บ', 'Location')}:</span>
                      <span className="text-gray-800 font-semibold flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" /> {part.location || '-'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-gray-100">
                    <span className="text-[11px] text-gray-400 font-medium">
                      {t('ขั้นต่ำกำหนด', 'Min Stock')}: {part.minQuantity} {t('ชิ้น', 'pcs')}
                    </span>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/dashboard/inventory/boards/${part.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-blue-600 border border-blue-200 rounded-xl text-xs font-bold transition shadow-xs"
                      >
                        <Eye className="w-3.5 h-3.5" /> {t('ดูรายละเอียด', 'Details')}
                      </Link>
                      {isAdmin && (
                        <DeleteButton
                          id={part.id}
                          name={part.name}
                          deleteAction={deleteSparePartAction}
                        />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* มุมมอง Desktop */}
            <div className="hidden sm:block bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[1100px]">
                  <thead>
                    <tr className="bg-gray-50/75 border-b border-gray-200 text-xs uppercase text-gray-600 font-bold tracking-wider">
                      <th className="p-4">{t('รหัสรุ่นบอร์ด', 'Board Model Code')}</th>
                      <th className="p-4">{t('ชื่อบอร์ดอะไหล่', 'Spare Part Name')}</th>
                      <th className="p-4">{t('หมวดหมู่หลัก', 'Category')}</th>
                      <th className="p-4">{t('ประเภทบอร์ด', 'Board Type')}</th>
                      <th className="p-4">{t('เวอร์ชัน', 'Version')}</th>
                      <th className="p-4">{t('รุ่นเครื่องที่รองรับ', 'Compatible Models')}</th>
                      <th className="p-4">{t('ตำแหน่ง (Location)', 'Location')}</th>
                      <th className="p-4">{t('คงเหลือ', 'In Stock')}</th>
                      <th className="p-4 text-center">{t('จัดการ', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm text-gray-900 font-medium">
                    {displayedParts.map((part) => (
                      <tr key={part.id} className="hover:bg-gray-50/50 transition">
                        <td className="p-4 font-mono font-bold text-gray-900">
                          {part.boardModelCode || '-'}
                        </td>
                        <td className="p-4 font-bold text-gray-900">{part.name}</td>
                        <td className="p-4 text-gray-700 font-semibold">{part.category || '-'}</td>
                        <td className="p-4">
                          {part.boardType && part.boardType !== 'GENERAL' ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-600 text-white rounded-full text-xs font-bold shadow-sm">
                              <Layers className="w-3.5 h-3.5" />
                              {part.boardType}
                            </span>
                          ) : (
                            <span className="text-gray-400 font-normal">-</span>
                          )}
                        </td>
                        <td className="p-4 text-blue-600 font-bold">{part.version || '-'}</td>
                        <td className="p-4 text-gray-800 font-semibold">{part.model || '-'}</td>
                        <td className="p-4">
                          {part.location ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-800 rounded-lg text-xs font-bold border border-slate-200">
                              <MapPin className="w-3.5 h-3.5 text-slate-600" />
                              {part.location}
                            </span>
                          ) : (
                            <span className="text-gray-400 font-normal">-</span>
                          )}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold shadow-sm ${
                              part.stock > part.minQuantity
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-600 text-white animate-pulse'
                            }`}
                          >
                            {part.stock} {t('ชิ้น', 'pcs')} ({t('ขั้นต่ำ', 'Min')}:{' '}
                            {part.minQuantity})
                          </span>
                        </td>
                        <td className="p-4 whitespace-nowrap text-center">
                          <div className="flex items-center justify-center gap-2.5">
                            <Link
                              href={`/dashboard/inventory/boards/${part.id}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-blue-600 border border-blue-200 rounded-xl text-xs font-bold transition shadow-sm no-underline"
                              title={t('ดูรายละเอียด', 'Details')}
                            >
                              <Eye className="w-3.5 h-3.5 text-blue-600" />{' '}
                              {t('ดูรายละเอียด', 'Details')}
                            </Link>

                            {isAdmin && (
                              <DeleteButton
                                id={part.id}
                                name={part.name}
                                deleteAction={deleteSparePartAction}
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination Footer */}
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs font-extrabold text-gray-700">
                {isFilteringLocally ? (
                  <>
                    {t('กำลังกรองแบบทันที', 'Live filtered')}:{' '}
                    <strong className="text-gray-900 font-black">{effectiveTotalItems}</strong>{' '}
                    {t('รายการ', 'items')}
                  </>
                ) : (
                  <>
                    {t('แสดงหน้า', 'Page')}{' '}
                    <strong className="text-gray-900 font-black">{page}</strong>{' '}
                    {t('จากทั้งหมด', 'of')}{' '}
                    <strong className="text-gray-900 font-black">{totalPages}</strong>{' '}
                    {t('หน้า', 'pages')} ({t('พบรายการทั้งหมด', 'Total')} {totalItems}{' '}
                    {t('รายการ', 'items')})
                  </>
                )}
              </div>

              {!isFilteringLocally && (
                <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0">
                  <FilterLinkButton
                    href={`/dashboard/inventory/boards?query=${query}&category=${category}&boardType=${boardType}&filter=${filter}&page=${Math.max(
                      page - 1,
                      1
                    )}`}
                    label={t('ก่อนหน้า', 'Previous')}
                    icon={<ChevronLeft className="w-4 h-4 font-bold" />}
                    loadingText={pageLoadingLabel}
                    className={`px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-extrabold text-gray-800 hover:bg-gray-100 transition flex items-center gap-1 shadow-xs no-underline whitespace-nowrap ${
                      page <= 1 ? 'pointer-events-none opacity-40' : ''
                    }`}
                  />

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <FilterLinkButton
                      key={pageNum}
                      href={`/dashboard/inventory/boards?query=${query}&category=${category}&boardType=${boardType}&filter=${filter}&page=${pageNum}`}
                      label={`${pageNum}`}
                      loadingText={pageLoadingLabel}
                      className={`w-9 h-9 flex items-center justify-center rounded-xl text-xs font-black transition no-underline flex-shrink-0 ${
                        page === pageNum
                          ? 'bg-blue-600 text-white shadow-sm pointer-events-none'
                          : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                      }`}
                    />
                  ))}

                  <FilterLinkButton
                    href={`/dashboard/inventory/boards?query=${query}&category=${category}&boardType=${boardType}&filter=${filter}&page=${Math.min(
                      page + 1,
                      totalPages
                    )}`}
                    label={t('ถัดไป', 'Next')}
                    icon={<ChevronRight className="w-4 h-4 font-bold text-right" />}
                    loadingText={pageLoadingLabel}
                    className={`px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-extrabold text-gray-800 hover:bg-gray-100 transition flex items-center gap-1 shadow-xs no-underline whitespace-nowrap ${
                      page >= totalPages ? 'pointer-events-none opacity-40' : ''
                    }`}
                  />
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="bg-white rounded-2xl p-12 text-center text-gray-500 font-medium italic border border-gray-200 shadow-sm space-y-3">
            <Package className="w-12 h-12 text-gray-300 mx-auto" />
            <p>{t('ไม่พบรายการอะไหล่ในระบบ', 'No spare parts found in the system')}</p>
          </div>
        )}
      </div>
    </div>
  );
}