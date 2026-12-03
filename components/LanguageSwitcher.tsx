'use client';

import { useLanguage } from '@/context/LanguageContext';

export default function LanguageSwitcher() {
  const { locale, setLocale } = useLanguage();

  return (
    <div
      className="inline-flex items-center gap-1 bg-white/10 border border-white/15 rounded-xl p-1 text-xs font-semibold"
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        onClick={() => setLocale('th')}
        className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
          locale === 'th'
            ? 'bg-emerald-500 text-white shadow-xs'
            : 'text-slate-200 hover:bg-white/10'
        }`}
      >
        TH
      </button>
      <button
        type="button"
        onClick={() => setLocale('en')}
        className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
          locale === 'en'
            ? 'bg-blue-500 text-white shadow-xs'
            : 'text-slate-200 hover:bg-white/10'
        }`}
      >
        EN
      </button>
    </div>
  );
}