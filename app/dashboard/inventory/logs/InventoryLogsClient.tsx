'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { ArrowLeft, History, Package, Image as ImageIcon, Search, X, User } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import LogsPagination from './LogsPagination';

interface LogImage {
  id: string;
  url?: string | null;
  imageUrl?: string | null;
}

export interface AuditLogItem {
  id: string;
  type: string;
  quantity: number;
  note: string | null;
  createdAt: string | Date;
  user?: {
    name?: string | null;
    username?: string | null;
  } | null;
  sparePart?: {
    name?: string | null;
    boardModelCode?: string | null;
  } | null;
  job?: {
    jobNo?: string | null;
    customerName?: string | null;
    model?: string | null;
    serialNumber?: string | null;
    backupDevice?: {
      model?: string | null;
      serialNumber?: string | null;
    } | null;
  } | null;
  images?: LogImage[];
}

interface InventoryLogsClientProps {
  allLogs: AuditLogItem[];
  initialSearch: string;
  initialType: string;
  page: number;
  limit?: number;
}

export default function InventoryLogsClient({
  allLogs,
  initialSearch,
  initialType,
  page,
  limit = 10,
}: InventoryLogsClientProps) {
  const { t } = useLanguage();
  const isEnglish = t('TH', 'EN') === 'EN';
  const locale = isEnglish ? 'en-GB' : 'th-TH';

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [typeInput, setTypeInput] = useState(initialType);

  const filteredLogs = useMemo(() => {
    const query = initialSearch.trim().toLowerCase();

    return allLogs.filter((log) => {
      const jobNoStr = (log.job?.jobNo || '').toUpperCase();
      const isBackup =
        jobNoStr.startsWith('BK-') ||
        jobNoStr.includes('BACKUP') ||
        (log.job?.customerName || '').includes('ซ่อมบำรุงในคลัง');

      const customerName = isBackup
        ? t('เครื่องสำรองในคลัง', 'Backup Unit in Stock')
        : log.job?.customerName || '';
      const model = log.job?.model || log.job?.backupDevice?.model || '';
      const serialNumber = log.job?.serialNumber || log.job?.backupDevice?.serialNumber || '';
      const snLast4 = serialNumber.slice(-4);
      const sparePartName = (log.sparePart?.name || '').toLowerCase();

      const matchesSearch =
        !query ||
        customerName.toLowerCase().includes(query) ||
        model.toLowerCase().includes(query) ||
        serialNumber.toLowerCase().includes(query) ||
        snLast4.includes(query) ||
        sparePartName.includes(query);

      let matchesType = true;
      if (initialType !== 'ALL') {
        const typeUpper = (log.type || '').toUpperCase();
        const noteLower = (log.note || '').toLowerCase();

        if (initialType === 'RESTOCK') {
          matchesType =
            typeUpper === 'RESTOCK' ||
            typeUpper === 'IMPORT' ||
            typeUpper === 'ADD' ||
            typeUpper === 'STOCK_IN' ||
            noteLower.includes('คืนอะไหล่') ||
            noteLower.includes('คืนเข้าคลัง');
        } else if (initialType === 'ADJUST_IN') {
          matchesType =
            (typeUpper.includes('ADJUST') ||
              noteLower.includes('admin ปรับสต็อก') ||
              noteLower.includes('[admin')) &&
            log.quantity > 0;
        } else if (initialType === 'ADJUST_OUT') {
          matchesType =
            (typeUpper.includes('ADJUST') ||
              noteLower.includes('admin ปรับสต็อก') ||
              noteLower.includes('[admin')) &&
            log.quantity < 0;
        } else {
          matchesType = typeUpper === initialType;
        }
      }

      return matchesSearch && matchesType;
    });
  }, [allLogs, initialSearch, initialType, t]);

  const totalItems = filteredLogs.length;
  const totalPages = Math.ceil(totalItems / limit) || 1;
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const paginatedLogs = filteredLogs.slice((safePage - 1) * limit, safePage * limit);

  const getTypeInfo = (log: AuditLogItem) => {
    const typeUpper = (log.type || '').toUpperCase();
    const noteLower = (log.note || '').toLowerCase();

    if (noteLower.includes('admin ปรับสต็อก') || noteLower.includes('[admin')) {
      return {
        text:
          log.quantity < 0
            ? t('แอดมินลดสต็อก', 'Admin Stock Deduct')
            : t('แอดมินเพิ่มสต็อก', 'Admin Stock Add'),
        class: 'bg-purple-600 text-white font-bold shadow-xs',
      };
    }
    if (noteLower.includes('คืนอะไหล่') || noteLower.includes('คืนเข้าคลัง')) {
      return {
        text: t('คืนบอร์ด', 'Board Return'),
        class: 'bg-emerald-600 text-white font-bold shadow-xs',
      };
    }
    if (noteLower.includes('หน้างานวันเสาร์')) {
      return {
        text: t('เบิกส่งสาขา / หน้างานทั่วไป', 'Branch / General Withdraw'),
        class: 'bg-indigo-600 text-white font-bold shadow-xs',
      };
    }

    if (typeUpper === 'USE_FOR_REPAIR' || typeUpper === 'REPAIR_DEDUCT') {
      return {
        text: t('เบิกซ่อม', 'Repair Withdraw'),
        class: 'bg-blue-600 text-white font-bold shadow-xs',
      };
    }
    if (typeUpper === 'GENERAL_WITHDRAW') {
      return {
        text: t('เบิกส่งสาขา / หน้างานทั่วไป', 'Branch / General Withdraw'),
        class: 'bg-indigo-600 text-white font-bold shadow-xs',
      };
    }
    if (typeUpper === 'RETURN') {
      return {
        text: t('คืนบอร์ด', 'Board Return'),
        class: 'bg-emerald-600 text-white font-bold shadow-xs',
      };
    }
    if (
      typeUpper === 'IMPORT' ||
      typeUpper === 'ADD' ||
      typeUpper === 'STOCK_IN' ||
      typeUpper === 'RESTOCK'
    ) {
      return {
        text: t('เติมบอร์ด', 'Board Restock'),
        class: 'bg-teal-600 text-white font-bold shadow-xs',
      };
    }
    if (typeUpper === 'REGISTER' || typeUpper === 'BOARD_REGISTER') {
      return {
        text: t('ลงทะเบียนบอร์ด', 'Board Register'),
        class: 'bg-amber-600 text-white font-bold shadow-xs',
      };
    }
    if (
      typeUpper === 'ADJUST_IN' ||
      typeUpper === 'ADJUST_OUT' ||
      typeUpper === 'ADJUST' ||
      typeUpper === 'ADMIN_ADJUST'
    ) {
      return {
        text:
          log.quantity < 0
            ? t('แอดมินลดสต็อก', 'Admin Stock Deduct')
            : t('แอดมินเพิ่มสต็อก', 'Admin Stock Add'),
        class: 'bg-purple-600 text-white font-bold shadow-xs',
      };
    }

    return {
      text: typeUpper || t('อื่นๆ', 'Other'),
      class: 'bg-gray-600 text-white font-bold shadow-xs',
    };
  };

  const getUserName = (log: AuditLogItem) => {
    if (log.user?.name) return log.user.name;
    if (log.user?.username) return log.user.username;
    return 'adminTMDA';
  };

  const formatNote = (note: string | null) => {
    if (!note) return '-';
    if (isEnglish) {
      if (note === 'ตัดสต็อกอัตโนมัติสำหรับการซ่อมบำรุง') {
        return 'Automatic stock deduction for maintenance';
      }
      if (note === 'เบิกอะไหล่ซ่อมพร้อมหลักฐาน') {
        return 'Repair part withdrawal with evidence';
      }
      if (note === 'เบิกส่งสาขา/หน้างานทั่วไป') {
        return 'Branch / general field withdrawal';
      }
      if (note === 'คืนอะไหล่เข้าคลัง (ทั่วไป)') {
        return 'General part return to stock';
      }
    }
    return note;
  };

  return (
    <div className="min-h-screen bg-gray-50 py-4 px-3 sm:p-6 pb-24">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-200">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/inventory"
              className="p-2.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-gray-700 transition shadow-xs"
              title={t('กลับไปหน้าคลังอะไหล่', 'Back to Inventory')}
            >
              <ArrowLeft className="w-5 h-5 font-bold" />
            </Link>
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-blue-50 border border-blue-100 rounded-xl text-blue-600 mt-0.5">
                <History className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg sm:text-2xl font-bold text-gray-900">
                  {t('ประวัติการเคลื่อนไหวและหลักฐาน (Audit Logs)', 'Movement & Evidence Audit Logs')}
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  {t(
                    'ตรวจสอบประวัติการเบิกอะไหล่และรูปหลักฐานคู่บอร์ด (Dual-Image) ทั้งหมดในระบบ',
                    'Review all spare part movement logs and Dual-Image board evidence in the system'
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200">
          <form method="GET" className="flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-gray-400 absolute left-4 top-3.5" />
              <input
                type="text"
                name="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t(
                  'ค้นหาชื่อลูกค้า, Model, S/N, หรือ S/N 4 ตัวท้าย...',
                  'Search customer name, Model, S/N, or last 4 digits of S/N...'
                )}
                className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 outline-none focus:border-blue-500 shadow-inner"
              />
            </div>

            <div className="w-full md:w-64">
              <select
                name="type"
                value={typeInput}
                onChange={(e) => setTypeInput(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 outline-none focus:border-blue-500 shadow-inner cursor-pointer"
              >
                <option value="ALL">{t('สถานะทั้งหมด / ทุกประเภท', 'All Statuses / Types')}</option>
                <option value="USE_FOR_REPAIR">{t('เบิกซ่อม', 'Repair Withdraw')}</option>
                <option value="GENERAL_WITHDRAW">
                  {t('เบิกส่งสาขา / หน้างานทั่วไป', 'Branch / General Withdraw')}
                </option>
                <option value="RETURN">{t('คืนบอร์ด (จากงานซ่อม)', 'Board Return (From Job)')}</option>
                <option value="RESTOCK">
                  {t('เติมบอร์ด / คืนเข้าคลัง', 'Board Restock / Return to Stock')}
                </option>
                <option value="REGISTER">{t('ลงทะเบียนบอร์ด', 'Board Register')}</option>
                <option value="ADJUST_IN">{t('แอดมินเพิ่มสต็อก', 'Admin Stock Add')}</option>
                <option value="ADJUST_OUT">{t('แอดมินลดสต็อก', 'Admin Stock Deduct')}</option>
              </select>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <button
                type="submit"
                className="flex-1 md:flex-none px-5 py-2.5 bg-gray-900 hover:bg-black text-white font-black text-sm rounded-xl transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <Search className="w-4 h-4 font-bold" />
                <span>{t('ค้นหา', 'Search')}</span>
              </button>
              <Link
                href="/dashboard/inventory/logs"
                className="flex-1 md:flex-none px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-extrabold text-sm rounded-xl transition flex items-center justify-center gap-1 shadow-xs no-underline"
              >
                <X className="w-4 h-4 font-bold" />
                <span>{t('ล้าง', 'Reset')}</span>
              </Link>
            </div>
          </form>
        </div>

        {paginatedLogs.length > 0 ? (
          <>
            <div className="block lg:hidden space-y-3.5">
              {paginatedLogs.map((log) => {
                const typeInfo = getTypeInfo(log);
                const jobNoStr = (log.job?.jobNo || '').toUpperCase();
                const isBackup =
                  jobNoStr.startsWith('BK-') ||
                  jobNoStr.includes('BACKUP') ||
                  (log.job?.customerName || '').includes('ซ่อมบำรุงในคลัง');

                const customerName = isBackup
                  ? t('เครื่องสำรองในคลัง', 'Backup Unit in Stock')
                  : log.job?.customerName || '-';
                const model = log.job?.model || log.job?.backupDevice?.model || '-';
                const serialNumber =
                  log.job?.serialNumber || log.job?.backupDevice?.serialNumber || '-';
                const userName = getUserName(log);

                return (
                  <div
                    key={log.id}
                    className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                      <span className={`inline-block px-3 py-1 text-xs rounded-xl ${typeInfo.class}`}>
                        {typeInfo.text}
                      </span>
                      <span className="text-xs font-semibold text-gray-500">
                        {new Date(log.createdAt).toLocaleString(locale)}
                      </span>
                    </div>

                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between items-center text-xs text-gray-600 pb-1 border-b border-gray-50">
                        <span className="flex items-center gap-1 font-bold">
                          <User className="w-3.5 h-3.5 text-blue-600" />{' '}
                          {t('ผู้ทำรายการ:', 'Actor:')}
                        </span>
                        <span className="font-extrabold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                          {userName}
                        </span>
                      </div>
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-gray-500 font-medium">
                          {t('ชื่อลูกค้า:', 'Customer:')}
                        </span>
                        <span className="font-black text-gray-900 text-right">{customerName}</span>
                      </div>
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-gray-500 font-medium">Model:</span>
                        <span className="font-semibold text-gray-800 text-right">{model}</span>
                      </div>
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-gray-500 font-medium">S/N:</span>
                        <span className="font-mono text-xs text-gray-600 text-right">
                          {serialNumber}
                        </span>
                      </div>

                      <div className="flex justify-between items-start gap-2 pt-2 border-t border-gray-100">
                        <span className="text-gray-500 font-medium">
                          {t('รายการอะไหล่:', 'Spare Part:')}
                        </span>
                        <span className="font-black text-gray-900 text-right">
                          {log.sparePart?.name || t('อะไหล่ถูกลบ', 'Deleted Part')}
                        </span>
                      </div>
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-gray-500 font-medium">
                          {t('รุ่นบอร์ด:', 'Board Code:')}
                        </span>
                        <span className="text-xs font-mono text-gray-600 text-right">
                          {log.sparePart?.boardModelCode || '-'}
                        </span>
                      </div>

                      <div className="flex justify-between items-center">
                        <span className="text-gray-500 font-medium">
                          {t('จำนวน:', 'Quantity:')}
                        </span>
                        <span
                          className={`font-black text-lg ${
                            log.quantity < 0 ? 'text-red-600' : 'text-emerald-600'
                          }`}
                        >
                          {log.quantity > 0 ? `+${log.quantity}` : log.quantity}
                        </span>
                      </div>

                      <div className="flex justify-between items-start gap-2 pt-2 border-t border-gray-100">
                        <span className="text-gray-500 font-medium">{t('หมายเหตุ:', 'Note:')}</span>
                        <span className="text-xs font-semibold text-gray-800 text-right">
                          {formatNote(log.note)}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-gray-100">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-gray-500 flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5 text-blue-500" />{' '}
                          {t('หลักฐาน Dual-Image:', 'Dual-Image Evidence:')}
                        </span>
                      </div>
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {log.images && log.images.length > 0 ? (
                          log.images.map((img, idx) => {
                            const imgUrl = img.imageUrl || img.url || '';
                            return (
                              <a
                                key={img.id}
                                href={imgUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-shrink-0"
                              >
                                <img
                                  src={imgUrl}
                                  alt={`${t('หลักฐาน', 'Evidence')} ${idx + 1}`}
                                  className="w-16 h-16 object-cover rounded-xl border border-gray-200 hover:opacity-80 transition bg-white shadow-sm"
                                  title={t('คลิกเพื่อดูรูปใหญ่', 'Click to view full size')}
                                />
                              </a>
                            );
                          })
                        ) : (
                          <span className="text-xs text-gray-400 italic py-1">
                            {t('ไม่มีรูปหลักฐาน', 'No evidence images')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden lg:block bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50/80 border-b border-gray-200 text-xs uppercase text-gray-600 font-extrabold tracking-wider">
                      <th className="p-4">{t('เวลา / ประเภท', 'Time / Type')}</th>
                      <th className="p-4">{t('ผู้ทำรายการ', 'Actor')}</th>
                      <th className="p-4">{t('ชื่อลูกค้า', 'Customer')}</th>
                      <th className="p-4">MODEL</th>
                      <th className="p-4">S/N</th>
                      <th className="p-4">{t('รายการอะไหล่', 'Spare Part')}</th>
                      <th className="p-4">{t('จำนวน', 'Quantity')}</th>
                      <th className="p-4">{t('หลักฐาน DUAL-IMAGE', 'DUAL-IMAGE EVIDENCE')}</th>
                      <th className="p-4">{t('หมายเหตุ', 'Note')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm text-gray-800">
                    {paginatedLogs.map((log) => {
                      const typeInfo = getTypeInfo(log);
                      const jobNoStr = (log.job?.jobNo || '').toUpperCase();
                      const isBackup =
                        jobNoStr.startsWith('BK-') ||
                        jobNoStr.includes('BACKUP') ||
                        (log.job?.customerName || '').includes('ซ่อมบำรุงในคลัง');

                      const customerName = isBackup
                        ? t('เครื่องสำรองในคลัง', 'Backup Unit in Stock')
                        : log.job?.customerName || '-';
                      const model = log.job?.model || log.job?.backupDevice?.model || '-';
                      const serialNumber =
                        log.job?.serialNumber || log.job?.backupDevice?.serialNumber || '-';
                      const userName = getUserName(log);

                      return (
                        <tr key={log.id} className="hover:bg-gray-50/60 transition align-middle">
                          <td className="p-4 whitespace-nowrap">
                            <span
                              className={`inline-block px-3 py-1 text-xs rounded-xl mb-1.5 ${typeInfo.class}`}
                            >
                              {typeInfo.text}
                            </span>
                            <p className="text-xs font-semibold text-gray-500">
                              {new Date(log.createdAt).toLocaleString(locale)}
                            </p>
                          </td>
                          <td className="p-4 whitespace-nowrap">
                            <span className="inline-block px-2.5 py-1 bg-blue-50 border border-blue-100 text-xs font-black text-blue-700 rounded-lg shadow-2xs">
                              {userName}
                            </span>
                          </td>
                          <td className="p-4 font-black text-gray-900 whitespace-nowrap">
                            {customerName}
                          </td>
                          <td className="p-4 font-bold text-gray-800 whitespace-nowrap">{model}</td>
                          <td className="p-4 font-mono text-xs font-bold text-gray-700 whitespace-nowrap">
                            {serialNumber}
                          </td>
                          <td className="p-4 font-black text-gray-900">
                            {log.sparePart?.name || t('อะไหล่ถูกลบ', 'Deleted Part')}
                            <p className="text-xs font-mono font-bold text-gray-500 mt-0.5">
                              {t('รุ่น:', 'Code:')} {log.sparePart?.boardModelCode || '-'}
                            </p>
                          </td>
                          <td className="p-4 whitespace-nowrap font-black text-base">
                            <span
                              className={log.quantity < 0 ? 'text-red-600' : 'text-emerald-600'}
                            >
                              {log.quantity > 0 ? `+${log.quantity}` : log.quantity}
                            </span>
                          </td>
                          <td className="p-4">
                            <div className="flex gap-2">
                              {log.images && log.images.length > 0 ? (
                                log.images.map((img, idx) => {
                                  const imgUrl = img.imageUrl || img.url || '';
                                  return (
                                    <a
                                      key={img.id}
                                      href={imgUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <img
                                        src={imgUrl}
                                        alt={`${t('หลักฐาน', 'Evidence')} ${idx + 1}`}
                                        className="w-12 h-12 object-cover rounded-xl border border-gray-200 hover:opacity-80 transition bg-white shadow-sm"
                                        title={t('คลิกเพื่อดูรูปใหญ่', 'Click to view full size')}
                                      />
                                    </a>
                                  );
                                })
                              ) : (
                                <span className="text-xs text-gray-400 italic">
                                  {t('ไม่มีรูปหลักฐาน', 'No evidence images')}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-4 text-xs font-bold text-gray-700">
                            {formatNote(log.note)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <LogsPagination
              page={safePage}
              totalPages={totalPages}
              totalItems={totalItems}
              searchQuery={initialSearch}
              selectedType={initialType}
            />
          </>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-12 text-center space-y-3">
            <Package className="w-12 h-12 text-gray-300 mx-auto" />
            <p className="text-gray-500 font-medium italic">
              {t(
                'ไม่พบประวัติการเคลื่อนไหวที่ตรงกับเงื่อนไข',
                'No movement logs match the selected criteria'
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}