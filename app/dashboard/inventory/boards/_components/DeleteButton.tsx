'use client';

import { Trash2 } from 'lucide-react';
import { useTransition } from 'react';
import { useLanguage } from '@/context/LanguageContext';

interface DeleteButtonProps {
  id: string;
  name: string;
  deleteAction: (formData: FormData) => Promise<void>;
}

export default function DeleteButton({ id, name, deleteAction }: DeleteButtonProps) {
  const { t } = useLanguage();
  const [isPending, startTransition] = useTransition();

  return (
    <form
      action={deleteAction}
      onSubmit={(e) => {
        const confirmMessage = t(
          `คุณต้องการลบอะไหล่ "${name}" ใช่หรือไม่?`,
          `Are you sure you want to delete spare part "${name}"?`
        );
        if (!confirm(confirmMessage)) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={isPending}
        className="inline-flex items-center justify-center p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-medium transition cursor-pointer disabled:opacity-50"
        title={t('ลบรายการ', 'Delete item')}
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </form>
  );
}