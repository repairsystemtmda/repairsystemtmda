'use client';

import { Loader2 } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export default function Loading() {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] px-4">
      <div className="flex flex-col items-center justify-center space-y-3 text-center">
        <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
        <p className="text-sm font-bold text-gray-500">
          {t('กำลังโหลดข้อมูลงานซ่อม...', 'Loading repair job data...')}
        </p>
      </div>
    </div>
  );
}