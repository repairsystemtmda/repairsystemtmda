'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import {
  Menu,
  X,
  Plus,
  Home,
  FileText,
  Cpu,
  HardDrive,
  ShieldAlert,
  LogOut,
  Wrench,
  Laptop,
  ChevronDown,
  Settings,
} from 'lucide-react';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { useLanguage } from '@/context/LanguageContext';

export default function Navbar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(event.target as Node)) {
        setActionMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ซ่อน Navbar ในหน้า login หรือ register
  if (pathname === '/login' || pathname === '/register') {
    return null;
  }

  const isAdmin =
    session?.user?.email === 'adminTMDA@inverter.com' ||
    (session?.user as any)?.role === 'ADMIN';

  return (
    <header className="bg-slate-900 text-white shadow-md border-b border-slate-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex justify-between items-center gap-2">
        {/* โลโก้ / ชื่อระบบ และปุ่มเมนูมือถือ */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="md:hidden p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white focus:outline-none shrink-0"
            aria-label="Toggle Menu"
          >
            {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link
            href="/dashboard"
            className="font-bold text-sm sm:text-lg flex items-center gap-1.5 hover:opacity-90 no-underline text-white whitespace-nowrap truncate"
          >
            🛠️ <span className="truncate max-w-[125px] sm:max-w-none">Inverter Repair</span>
          </Link>
        </div>

        {/* เมนูนำทางหลักสำหรับจอคอม (Desktop) */}
        <nav className="hidden md:flex space-x-4 text-sm items-center">
          <Link
            href="/dashboard"
            className={`hover:text-blue-400 transition no-underline text-white whitespace-nowrap ${
              pathname === '/dashboard' ? 'text-blue-400 font-semibold' : ''
            }`}
          >
            {t('หน้าแรก', 'Home')}
          </Link>
          <Link
            href="/dashboard/jobs"
            className={`hover:text-blue-400 transition no-underline text-white whitespace-nowrap ${
              pathname.startsWith('/dashboard/jobs') && pathname !== '/dashboard/jobs/new'
                ? 'text-blue-400 font-semibold'
                : ''
            }`}
          >
            {t('ใบงานซ่อม', 'Repair Jobs')}
          </Link>
          <Link
            href="/dashboard/inventory/boards"
            className={`hover:text-blue-400 transition no-underline text-white whitespace-nowrap ${
              pathname.includes('/inventory/boards') ? 'text-blue-400 font-semibold' : ''
            }`}
          >
            {t('คลังอะไหล่บอร์ด', 'Board Stock')}
          </Link>
          <Link
            href="/dashboard/inventory/backups"
            className={`hover:text-blue-400 transition no-underline text-white whitespace-nowrap ${
              pathname.includes('/inventory/backups') ? 'text-blue-400 font-semibold' : ''
            }`}
          >
            {t('เครื่องสำรอง', 'Backup Units')}
          </Link>

          {isAdmin && (
            <>
              <Link
                href="/admin/users"
                className="text-amber-400 hover:text-amber-300 font-medium transition flex items-center gap-1 no-underline whitespace-nowrap"
              >
                👑 {t('จัดการผู้ใช้งาน', 'Users')}
              </Link>
              <Link
                href="/dashboard/settings"
                className={`hover:text-blue-400 transition no-underline flex items-center gap-1 whitespace-nowrap ${
                  pathname.startsWith('/dashboard/settings')
                    ? 'text-blue-400 font-semibold'
                    : 'text-slate-300'
                }`}
              >
                ⚙️ {t('ตั้งค่าระบบ', 'Settings')}
              </Link>
            </>
          )}
        </nav>

        {/* ปุ่มสลับภาษา ปุ่มเปิดงานดรอปดาวน์ โปรไฟล์ และออกจากระบบ (จอคอม) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <LanguageSwitcher />

          {/* ปุ่มเปิดงานแบบ Dropdown */}
          <div className="relative" ref={actionMenuRef}>
            <button
              onClick={() => setActionMenuOpen(!actionMenuOpen)}
              className="bg-blue-600 hover:bg-blue-700 px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition flex items-center gap-1 cursor-pointer text-white shadow-sm whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">{t('เปิดงานใหม่', 'New Job')}</span>
              <span className="sm:hidden">{t('เปิดงาน', 'New')}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  actionMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* เมนูดรอปดาวน์ */}
            {actionMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-100 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <Link
                  href="/dashboard/jobs/new"
                  onClick={() => setActionMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition no-underline"
                >
                  <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <span>{t('เปิดใบงานซ่อมแซม', 'Create Repair Job')}</span>
                </Link>

                <Link
                  href="/dashboard/inventory/backups/add"
                  onClick={() => setActionMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-gray-700 hover:bg-amber-50 hover:text-amber-600 transition no-underline border-t border-gray-50"
                >
                  <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
                    <Laptop className="w-4 h-4" />
                  </div>
                  <span>{t('เพิ่มเครื่องสำรองใหม่', 'Add Backup Unit')}</span>
                </Link>
              </div>
            )}
          </div>

          {status === 'loading' ? (
            <div className="text-xs text-slate-400 whitespace-nowrap hidden sm:block">
              {t('กำลังโหลด...', 'Loading...')}
            </div>
          ) : session ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/profile"
                className="text-xs text-slate-200 hover:text-blue-400 font-medium transition hidden sm:flex items-center gap-1.5 bg-slate-800 px-3 py-1.5 rounded-md border border-slate-700 no-underline whitespace-nowrap"
              >
                👤 {session.user?.name || session.user?.email}
              </Link>

              {/* ปุ่มออกจากระบบ (แสดงเฉพาะจอคอม sm ขึ้นไป เพื่อไม่ให้ล้นบนมือถือ) */}
              <button
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="hidden sm:inline-flex bg-rose-600/20 text-rose-400 hover:bg-rose-600 hover:text-white px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition cursor-pointer items-center gap-1 whitespace-nowrap"
              >
                {t('ออก', 'Out')}
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="bg-blue-600 hover:bg-blue-700 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-medium transition no-underline text-white whitespace-nowrap"
            >
              {t('เข้าสู่ระบบ', 'Sign In')}
            </Link>
          )}
        </div>
      </div>

      {/* เมนูแบบ Dropdown สำหรับมือถือ */}
      {isOpen && (
        <div className="md:hidden bg-slate-800 border-t border-slate-700 px-4 pt-2 pb-4 space-y-2 text-sm shadow-lg">
          <Link
            href="/dashboard"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2 py-2 px-3 rounded-md hover:bg-slate-700 text-slate-200 no-underline"
          >
            <Home className="w-4 h-4 text-blue-400" /> {t('หน้าแรก', 'Home')}
          </Link>
          <Link
            href="/dashboard/jobs"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2 py-2 px-3 rounded-md hover:bg-slate-700 text-slate-200 no-underline"
          >
            <FileText className="w-4 h-4 text-blue-400" /> {t('ใบงานซ่อม', 'Repair Jobs')}
          </Link>
          <Link
            href="/dashboard/inventory/boards"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2 py-2 px-3 rounded-md hover:bg-slate-700 text-slate-200 no-underline"
          >
            <Cpu className="w-4 h-4 text-blue-400" /> {t('คลังอะไหล่บอร์ด', 'Board Stock')}
          </Link>
          <Link
            href="/dashboard/inventory/backups"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2 py-2 px-3 rounded-md hover:bg-slate-700 text-slate-200 no-underline"
          >
            <HardDrive className="w-4 h-4 text-blue-400" /> {t('เครื่องสำรอง', 'Backup Units')}
          </Link>

          {isAdmin && (
            <>
              <Link
                href="/admin/users"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 py-2 px-3 rounded-md hover:bg-slate-700 text-amber-400 font-medium no-underline"
              >
                <ShieldAlert className="w-4 h-4" /> {t('จัดการผู้ใช้งาน', 'Users')}
              </Link>
              <Link
                href="/dashboard/settings"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 py-2 px-3 rounded-md hover:bg-slate-700 text-blue-400 font-medium no-underline"
              >
                <Settings className="w-4 h-4" /> {t('ตั้งค่าระบบ', 'Settings')}
              </Link>
            </>
          )}

          {session?.user && (
            <>
              <Link
                href="/dashboard/profile"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 py-2 px-3 rounded-md bg-slate-900/50 text-slate-300 border border-slate-700 text-xs no-underline"
              >
                👤 {t('โปรไฟล์', 'Profile')}: {session.user?.name || session.user?.email}
              </Link>

              <button
                onClick={() => {
                  setIsOpen(false);
                  signOut({ callbackUrl: '/login' });
                }}
                className="w-full flex items-center gap-2 py-2 px-3 rounded-md bg-rose-600/20 text-rose-400 hover:bg-rose-600 hover:text-white text-xs font-medium transition text-left cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> {t('ออกจากระบบ', 'Sign Out')}
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}