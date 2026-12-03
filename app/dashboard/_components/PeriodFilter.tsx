"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export default function PeriodFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentPeriod = searchParams.get("period") || "all";
  const [isPending, startTransition] = useTransition();
  const { t } = useLanguage();

  const handleSelectPeriod = (period: string) => {
    startTransition(() => {
      router.push(`?period=${period}`);
    });
  };

  const periods = [
    { key: "1m", label: t("1 เดือน", "1 Month") },
    { key: "3m", label: t("3 เดือน", "3 Months") },
    { key: "6m", label: t("6 เดือน", "6 Months") },
    { key: "1y", label: t("1 ปี", "1 Year") },
    { key: "all", label: t("ทั้งหมด", "All") },
  ];

  return (
    <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs font-bold">
      {periods.map((p) => {
        const isActive = currentPeriod === p.key;
        const isLoadingThis = isActive && isPending;

        return (
          <button
            key={p.key}
            onClick={() => handleSelectPeriod(p.key)}
            disabled={isPending}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
              isActive
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-gray-600 hover:text-gray-900 bg-transparent"
            } ${isPending ? "opacity-70 cursor-not-allowed" : ""}`}
          >
            {isLoadingThis && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
            <span>{p.label}</span>
          </button>
        );
      })}
    </div>
  );
}