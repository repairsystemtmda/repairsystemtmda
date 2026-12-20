'use client';

import React, { useState } from 'react';
import WithdrawSparePartModal from './WithdrawSparePartModal';
import { useLanguage } from '@/context/LanguageContext';

const STATUS_LABELS: Record<string, { th: string; en: string }> = {
  AVAILABLE: { th: 'พร้อมใช้งาน (ในคลัง)', en: 'Available (In Stock)' },
  IN_USE: { th: 'กำลังถูกยืมใช้งาน', en: 'In Use' },
  MAINTENANCE: { th: 'กำลังซ่อมบำรุง / เครื่องเสีย', en: 'Maintenance / Faulty' },
  WAITING_DEYE_SEND: { th: 'รอส่ง Deye', en: 'Pending Deye Dispatch' },
  SENT_TO_DEYE: { th: 'ส่งเครื่องไป Deye แล้ว', en: 'Sent to Deye' },
  WAITING_DEYE_RETURN: { th: 'รอส่งเครื่องกลับ', en: 'Pending Return' },
  COMPLETED_BY_DEYE: { th: 'ซ่อมเสร็จกลับมาแล้ว', en: 'Repaired by Deye' },
  SWAPPED_PERMANENT: { th: 'สลับเปลี่ยนเครื่องสำรองให้ถาวร', en: 'Permanently Swapped' },
};

export default function BackupClientPage({
  backupData,
  spareParts,
  updateAction,
}: {
  backupData: any;
  spareParts: any[];
  updateAction: (id: string, formData: FormData) => Promise<any>;
}) {
  const { t } = useLanguage();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const statusText = STATUS_LABELS[backupData?.status]
    ? t(STATUS_LABELS[backupData.status].th, STATUS_LABELS[backupData.status].en)
    : backupData?.status || '-';

  // ฟังก์ชันจัดการการเบิกอะไหล่ที่เปิดการทำงาน Server Action เรียบร้อยแล้ว
  const handleSparePartSubmit = async (formData: FormData) => {
    try {
      setIsSubmitting(true);

      // ส่งข้อมูลไปยัง Server Action พร้อมระบุ ID ของเครื่องสำรอง
      await updateAction(backupData.id, formData);

      setIsModalOpen(false);
      alert(t('บันทึกข้อมูลการเบิกอะไหล่สำเร็จ', 'Spare part withdrawal saved successfully'));
      window.location.reload(); // รีเฟรชหน้าจอเพื่อแสดงข้อมูลล่าสุด
    } catch (error: any) {
      console.error(error);
      alert(
        t('เกิดข้อผิดพลาดในการบันทึก: ', 'Failed to save: ') + (error?.message || '')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* ส่วนควบคุมสถานะด่วนด้านบน */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-gray-500">
            {t('สถานะปัจจุบัน', 'Current Status')}
          </span>
          <h2 className="text-lg font-extrabold text-gray-900">{statusText}</h2>
        </div>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center space-x-2 cursor-pointer"
        >
          <span>{t('⚡ เบิกอะไหล่และแนบหลักฐาน', '⚡ Withdraw Parts & Proof')}</span>
        </button>
      </div>

      {/* ส่วนฟอร์มรายละเอียดเครื่องสำรองและข้อมูลอื่นๆ */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <h3 className="font-bold text-gray-900 mb-4">
          {t('ข้อมูลรายละเอียดเครื่องสำรอง', 'Backup Device Details')}
        </h3>
        {/* โค้ดแสดงผลข้อมูลฟอร์มเดิมของคุณ */}
      </div>

      {/* Modal เบิกอะไหล่ถูกแยกออกมาเป็นระเบียบ */}
      <WithdrawSparePartModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        spareParts={spareParts}
        onSubmit={handleSparePartSubmit}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}