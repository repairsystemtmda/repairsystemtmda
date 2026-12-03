'use client';

import { useState } from 'react';
import { Laptop, Search, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { JobSubmitButton, JobLinkButton } from './JobActionButton';

interface BackupDeviceItem {
  id: string;
  model?: string | null;
  serialNumber?: string | null;
  status?: string | null;
}

interface BackupSwapModalProps {
  jobId: string;
  defaultBackupDeviceId?: string | null;
  backupDevices: BackupDeviceItem[];
  assignAction: (formData: FormData) => void | Promise<void>;
}

export default function BackupSwapModal({
  jobId,
  defaultBackupDeviceId,
  backupDevices,
  assignAction,
}: BackupSwapModalProps) {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(defaultBackupDeviceId || '');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredDevices = (backupDevices || []).filter((dev) => {
    if (!normalizedQuery) return true;
    const sn = String(dev.serialNumber || '').toLowerCase();
    const model = String(dev.model || '').toLowerCase();
    const status = String(dev.status || '').toLowerCase();
    return (
      sn.includes(normalizedQuery) ||
      model.includes(normalizedQuery) ||
      status.includes(normalizedQuery)
    );
  });

  const selectedDevice = (backupDevices || []).find((dev) => dev.id === selectedDeviceId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-4 border border-gray-100 animate-in fade-in zoom-in duration-200">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
            <Laptop className="w-5 h-5 text-indigo-600 shrink-0" />
            <span>{t('เลือกเครื่องสำรองให้ลูกค้าใช้งาน', 'Select Loaner Unit for Customer')}</span>
          </h3>
          <JobLinkButton
            href={`/dashboard/jobs/${jobId}`}
            loadingText=""
            className="text-gray-400 hover:text-gray-600 text-sm font-bold p-1 rounded-lg no-underline transition"
          >
            ✕
          </JobLinkButton>
        </div>

        <form action={assignAction} className="space-y-4">
          <input type="hidden" name="backupDeviceId" value={selectedDeviceId} />

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider">
              {t('ค้นหาจาก S/N หรือรุ่น (Model)', 'Search by S/N or Model')}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  'พิมพ์ S/N (เช่น 4 ตัวท้าย) หรือชื่อรุ่น...',
                  'Type S/N (e.g. last 4 digits) or model...'
                )}
                autoFocus
                className="w-full pl-9 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:ring-2 focus:ring-indigo-500/25 outline-none transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  title={t('ล้างคำค้นหา', 'Clear search')}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {selectedDevice && (
            <div className="px-3.5 py-2.5 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center justify-between gap-2 text-xs">
              <div className="text-indigo-950 font-semibold truncate">
                {t('เลือกแล้ว', 'Selected')}:{' '}
                <span>{selectedDevice.model || t('ไม่ระบุรุ่น', 'Unknown Model')}</span> —{' '}
                <span className="font-mono font-bold">
                  S/N: {selectedDevice.serialNumber || '-'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDeviceId('')}
                className="text-red-600 hover:text-red-700 font-bold shrink-0 cursor-pointer"
              >
                {t('ล้าง', 'Clear')}
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>
                {t('รายการเครื่องสำรองจากคลัง', 'Available loaner units')} ({filteredDevices.length}{' '}
                {t('รายการ', 'items')})
              </span>
            </div>

            <div className="max-h-52 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100 bg-gray-50/50">
              {filteredDevices.length > 0 ? (
                filteredDevices.map((dev) => {
                  const isSelected = dev.id === selectedDeviceId;
                  return (
                    <button
                      key={dev.id}
                      type="button"
                      onClick={() => setSelectedDeviceId(dev.id)}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs transition cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white font-semibold'
                          : 'bg-white hover:bg-indigo-50/70 text-gray-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">
                          {dev.model || t('ไม่ระบุรุ่น', 'Unknown Model')}
                        </div>
                        <div
                          className={`font-mono text-[11px] truncate ${
                            isSelected ? 'text-indigo-100' : 'text-gray-500'
                          }`}
                        >
                          S/N: {dev.serialNumber || '-'}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-md shrink-0 font-semibold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {isSelected
                          ? t('✓ เลือกอยู่', '✓ Selected')
                          : dev.status || 'AVAILABLE'}
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="px-4 py-6 text-center text-xs text-gray-400">
                  {t(
                    `ไม่พบเครื่องสำรองที่ตรงกับ "${searchQuery}"`,
                    `No loaner units match "${searchQuery}"`
                  )}
                </div>
              )}
            </div>
          </div>

          {backupDevices.length === 0 && (
            <p className="text-xs text-red-500">
              {t(
                '⚠️ ไม่มีเครื่องสำรองว่างในขณะนี้ กรุณาเพิ่มเครื่องสำรองในเมนูเครื่องสำรองก่อน',
                '⚠️ No available loaner units at the moment. Please add a loaner unit in the loaner inventory menu first.'
              )}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <JobLinkButton
              href={`/dashboard/jobs/${jobId}`}
              loadingText={t('กำลังยกเลิก...', 'Cancelling...')}
              className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-xl transition no-underline inline-flex items-center justify-center"
            >
              {t('ยกเลิก', 'Cancel')}
            </JobLinkButton>
            <JobSubmitButton
              loadingText={t('กำลังบันทึก...', 'Saving...')}
              disabled={backupDevices.length === 0 || !selectedDeviceId}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow transition cursor-pointer flex items-center gap-2"
            >
              {t('ยืนยันให้ยืมเครื่องสำรอง', 'Confirm Loaner Assignment')}
            </JobSubmitButton>
          </div>
        </form>
      </div>
    </div>
  );
}