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

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const confirmMessage = t(
      `คุณต้องการลบรายการ "${name}" ใช่หรือไม่?`,
      `Are you sure you want to delete "${name}"?`
    );

    if (!confirm(confirmMessage)) {
      return;
    }

    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      await deleteAction(formData);
    });
  };

  return (
    <form onSubmit={handleSubmit}>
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