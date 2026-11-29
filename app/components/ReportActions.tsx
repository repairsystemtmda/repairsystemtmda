'use client';

import { useState } from 'react';
import { ImageDown, Printer, Loader2 } from 'lucide-react';
import { toPng } from 'html-to-image';

interface ReportActionsProps {
  targetId: string;
  fileNamePrefix: string;
}

export default function ReportActions({ targetId, fileNamePrefix }: ReportActionsProps) {
  const [savingImage, setSavingImage] = useState(false);

  const handleSaveAsImage = async () => {
    const element = document.getElementById(targetId);
    if (!element) {
      alert('ไม่พบพื้นที่ใบรายงาน');
      return;
    }

    try {
      setSavingImage(true);
      const dataUrl = await toPng(element, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });

      const link = document.createElement('a');
      link.download = `${fileNamePrefix}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Save image error:', error);
      alert('ไม่สามารถบันทึกเป็นไฟล์รูปภาพได้ในขณะนี้');
    } finally {
      setSavingImage(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        onClick={handleSaveAsImage}
        disabled={savingImage}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs sm:text-sm font-semibold transition shadow-xs cursor-pointer"
      >
        {savingImage ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <ImageDown className="w-4 h-4" />
        )}
        <span>{savingImage ? 'กำลังสร้างรูป...' : 'บันทึกรูปภาพ'}</span>
      </button>

      <button
        type="button"
        onClick={handlePrintPdf}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs sm:text-sm font-semibold transition shadow-xs cursor-pointer"
      >
        <Printer className="w-4 h-4" />
        <span>พิมพ์ / บันทึก PDF</span>
      </button>
    </div>
  );
}