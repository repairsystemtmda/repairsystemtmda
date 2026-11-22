'use client';

import React, { useTransition, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

interface LogsPaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  searchQuery: string;
  selectedType: string;
}

export default function LogsPagination({
  page,
  totalPages,
  totalItems,
  searchQuery,
  selectedType,
}: LogsPaginationProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [loadingTarget, setLoadingTarget] = useState<number | null>(null);

  const handlePageChange = (targetPage: number) => {
    if (targetPage < 1 || targetPage > totalPages || targetPage === page || isPending) {
      return;
    }

    setLoadingTarget(targetPage);
    const params = new URLSearchParams();
    if (searchQuery) params.set('search', searchQuery);
    if (selectedType && selectedType !== 'ALL') params.set('type', selectedType);
    params.set('page', String(targetPage));

    startTransition(() => {
      router.push(`/dashboard/inventory/logs?${params.toString()}`);
    });
  };

  const activeLoadingPage = isPending ? loadingTarget : null;

  return (
    <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-full overflow-hidden">
      <div className="text-xs font-extrabold text-gray-700 text-center sm:text-left">
        แสดงหน้า <strong className="text-gray-900 font-black">{page}</strong> จากทั้งหมด{' '}
        <strong className="text-gray-900 font-black">{totalPages}</strong> หน้า (พบรายการทั้งหมด{' '}
        {totalItems} รายการ)
      </div>

      <div className="w-full sm:w-auto max-w-full overflow-x-auto pb-1 sm:pb-0">
        <div className="flex items-center justify-start sm:justify-end gap-1.5 w-max mx-auto sm:mx-0">
          <button
            type="button"
            onClick={() => handlePageChange(Math.max(page - 1, 1))}
            disabled={page <= 1 || isPending}
            className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-extrabold text-gray-800 hover:bg-gray-100 transition flex items-center gap-1 shadow-xs shrink-0 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            {activeLoadingPage === Math.max(page - 1, 1) ? (
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            ) : (
              <ChevronLeft className="w-4 h-4 font-bold" />
            )}
            <span>ก่อนหน้า</span>
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
            const isCurrent = page === pageNum;
            const isThisLoading = activeLoadingPage === pageNum;

            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => handlePageChange(pageNum)}
                disabled={isPending}
                className={`w-9 h-9 flex items-center justify-center rounded-xl text-xs font-black transition shrink-0 cursor-pointer disabled:cursor-wait ${
                  isCurrent
                    ? 'bg-blue-600 text-white shadow-sm'
                    : isThisLoading
                    ? 'bg-blue-50 border border-blue-300 text-blue-600'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
              >
                {isThisLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : pageNum}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handlePageChange(Math.min(page + 1, totalPages))}
            disabled={page >= totalPages || isPending}
            className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-extrabold text-gray-800 hover:bg-gray-100 transition flex items-center gap-1 shadow-xs shrink-0 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            <span>ถัดไป</span>
            {activeLoadingPage === Math.min(page + 1, totalPages) ? (
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            ) : (
              <ChevronRight className="w-4 h-4 font-bold" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}