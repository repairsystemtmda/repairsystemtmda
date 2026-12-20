'use client';

import Link from 'next/link';
import { Laptop, Plus } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export default function BackupHeaderClient() {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 md:p-6 rounded-2xl shadow-sm border border-gray-200">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Laptop className="w-6 h-6 md:w-7 md:h-7 text-blue-600 shrink-0" />
          {t('เครื่องสำรอง (Backup Inverters)', 'Backup Inverters')}
        </h1>
        <p className="text-xs md:text-sm font-semibold text-gray-500 mt-1">
          {t(
            'ติดตามและจัดการสถานะเครื่องสำรองสำหรับการสับเปลี่ยนให้ลูกค้า',
            'Track and manage backup inverter statuses for customer swaps'
          )}
        </p>
      </div>

      <div className="w-full sm:w-auto">
        <Link
          href="/dashboard/inventory/backups/add"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl shadow-sm transition no-underline"
        >
          <Plus className="w-4 h-4" />
          {t('เพิ่มเครื่องสำรอง', 'Add Backup Device')}
        </Link>
      </div>
    </div>
  );
}