'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  FileSpreadsheet,
  X,
  Clock,
  FileText,
  Box,
  Wifi,
  Wrench,
  CheckCircle2,
  Send,
  Truck,
  RefreshCw,
  RotateCcw,
  XCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  User,
  Loader2,
  Sparkles,
  Store,
} from 'lucide-react';
import { JOB_STATUSES, getStatusLabel } from '@/lib/constants';
import { isInternalOrBackupJob } from '@/lib/jobUtils';

interface Job {
  id: string;
  jobNo: string;
  status: string;
  category?: string;
  brand?: {
    id?: string;
    name?: string;
    category?: string;
  };
  customerName?: string;
  phone?: string;
  model?: string;
  serialNumber?: string;
  newSerialNumber?: string;
  repairNote?: string;
  completionOption?: string;
  trackingNumber?: string;
  closedAt?: string | null;
  hasBox?: boolean;
  hasWifiDongle?: boolean | string;
  wifiDongleSn?: string;
  createdAt: string;
  user?: {
    name?: string;
    username?: string;
    email?: string;
  };
  createdBy?: string;
  receiverName?: string;
  stockLogs?: Array<{ id?: string }>;
  restockLogs?: Array<{ id?: string }>;
  hasSpareParts?: boolean;
  hasLoaner?: boolean;
  loanerStatus?: string | null;
  loanerSerial?: string | null;
}

interface Brand {
  id: string;
  name: string;
  category?: string;
}

type CompletionChoice = 'FULL_TEST_PASS' | 'REPAIRED' | 'NEW_UNIT';

const STANDARD_CATEGORIES = [
  'อินเวอร์เตอร์',
  'ออปติไมเซอร์',
  'ไมโครอินเวอร์เตอร์',
  'แบตเตอรี่',
  'อินเวอร์เตอร์ปั๊มน้ำ',
];

function isStandardMultiCategoryFlow(
  category?: string | null,
  brandName?: string | null
): boolean {
  const cat = (category || '').trim().toLowerCase();
  const brand = (brandName || '').trim().toLowerCase();
  const isDeye = brand === 'deye';

  if (
    cat.includes('ออปติไมเซอร์') ||
    cat.includes('optimizer') ||
    cat.includes('ไมโครอินเวอร์เตอร์') ||
    cat.includes('micro') ||
    cat.includes('ปั๊มน้ำ') ||
    cat.includes('pump')
  ) {
    return true;
  }

  if (cat.includes('แบตเตอรี่') || cat.includes('battery')) {
    return !isDeye;
  }

  return false;
}

function JobsContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get('status');

  const [jobs, setJobs] = useState<Job[]>([]);
  const [brandsList, setBrandsList] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingJobId, setUpdatingJobId] = useState<string | null>(null);

  // ป็อปอัป "ซ่อมเสร็จ" สำหรับเส้นทางมาตรฐาน (3 หัวข้อ)
  const [completingJob, setCompletingJob] = useState<Job | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<CompletionChoice>('FULL_TEST_PASS');
  const [repairDetail, setRepairDetail] = useState('');
  const [newUnitSn, setNewUnitSn] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  // ป็อปอัป "สถานะ 11 — จัดส่งขนส่งพร้อมเลขพัสดุ" สำหรับเส้นทางมาตรฐาน
  const [shippingJob, setShippingJob] = useState<Job | null>(null);
  const [trackingInput, setTrackingInput] = useState('');
  const [shippingError, setShippingError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(statusParam || 'ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportBrand, setExportBrand] = useState<'deye' | 'invt'>('deye');
  const [datePreset, setDatePreset] = useState<
    '7days' | '15days' | 'thisMonth' | 'lastMonth' | 'custom'
  >('15days');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  useEffect(() => {
    fetchJobs();
    fetchBrands();
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage]);

  useEffect(() => {
    if (statusParam) {
      setStatusFilter(statusParam);
    }
  }, [statusParam]);

  useEffect(() => {
    setBrandFilter('ALL');
    setCurrentPage(1);
  }, [categoryFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [submittedQuery, statusFilter, brandFilter]);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/jobs');
      const data = await res.json();

      if (res.ok) {
        const jobList = Array.isArray(data) ? data : data.jobs || [];
        setJobs(jobList);
      } else {
        setJobs([]);
      }
    } catch (err) {
      console.error('Failed to fetch jobs:', err);
      setJobs([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchBrands = async () => {
    try {
      const res = await fetch('/api/admin/brands');
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setBrandsList(data);
      } else if (data.brands && Array.isArray(data.brands)) {
        setBrandsList(data.brands);
      }
    } catch (err) {
      console.error('Failed to fetch brands:', err);
    }
  };

  const patchJobInStateAndApi = async (
    jobId: string,
    patchPayload: Record<string, unknown>,
    statePatch: Partial<Job>
  ) => {
    setJobs((prev) => prev.map((item) => (item.id === jobId ? { ...item, ...statePatch } : item)));
    try {
      setUpdatingJobId(jobId);
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchPayload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || 'ไม่สามารถอัปเดตสถานะใบงานได้');
      }
    } catch (err) {
      console.error('Failed to update job:', err);
      alert('ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้');
    } finally {
      setUpdatingJobId(null);
    }
  };

  const openStandardCompleteModal = (job: Job) => {
    setModalError(null);
    setSelectedChoice((job.completionOption as CompletionChoice) || 'FULL_TEST_PASS');
    setRepairDetail(job.repairNote || '');
    setNewUnitSn(job.newSerialNumber || '');
    setCompletingJob(job);
  };

  const handleConfirmStandardComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingJob) return;
    setModalError(null);

    if (selectedChoice === 'REPAIRED' && !repairDetail.trim()) {
      setModalError('กรุณากรอกข้อมูลการซ่อม');
      return;
    }

    if (selectedChoice === 'NEW_UNIT' && !newUnitSn.trim()) {
      setModalError('กรุณากรอก Serial Number (S/N) เครื่องใหม่');
      return;
    }

    const targetJob = completingJob;
    const trimmedNote = repairDetail.trim();
    const trimmedSn = newUnitSn.trim();

    setCompletingJob(null);

    await patchJobInStateAndApi(
      targetJob.id,
      {
        status: 'COMPLETED',
        completionOption: selectedChoice,
        repairNote: selectedChoice === 'REPAIRED' ? trimmedNote : undefined,
        newSerialNumber: selectedChoice === 'NEW_UNIT' ? trimmedSn : undefined,
      },
      {
        status: 'COMPLETED',
        completionOption: selectedChoice,
        repairNote: selectedChoice === 'REPAIRED' ? trimmedNote : targetJob.repairNote,
        newSerialNumber: selectedChoice === 'NEW_UNIT' ? trimmedSn : targetJob.newSerialNumber,
      }
    );
  };

  const handleStandardCloseStatus10 = async (job: Job) => {
    const nowIso = new Date().toISOString();
    await patchJobInStateAndApi(
      job.id,
      { status: '10', closedAt: nowIso },
      { status: '10', closedAt: nowIso }
    );
  };

  const openStandardCloseStatus11 = (job: Job) => {
    setShippingError(null);
    setTrackingInput(job.trackingNumber || '');
    setShippingJob(job);
  };

  const handleConfirmStandardCloseStatus11 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingJob) return;
    if (!trackingInput.trim()) {
      setShippingError('กรุณากรอกเลขพัสดุสำหรับจัดส่งขนส่ง');
      return;
    }

    const targetJob = shippingJob;
    const trimmedTracking = trackingInput.trim();
    const nowIso = new Date().toISOString();

    setShippingJob(null);

    await patchJobInStateAndApi(
      targetJob.id,
      { status: '11', trackingNumber: trimmedTracking, closedAt: nowIso },
      { status: '11', trackingNumber: trimmedTracking, closedAt: nowIso }
    );
  };

  const handleUpdateJobStatus = async (jobId: string, nextStatus: string, labelText: string) => {
    if (!confirm(`ยืนยันเปลี่ยนสถานะใบงานเป็น "${labelText}" ใช่หรือไม่?`)) return;

    try {
      setUpdatingJobId(jobId);
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        await fetchJobs();
      } else {
        alert(data.error || 'ไม่สามารถอัปเดตสถานะใบงานได้');
      }
    } catch (err) {
      console.error('Failed to update job status:', err);
      alert('ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้');
    } finally {
      setUpdatingJobId(null);
    }
  };

  const normalizeCategory = (cat?: string) => {
    if (!cat) return '';
    const c = cat.toLowerCase().trim();
    if (c.includes('inverter') || c.includes('อินเวอร์เตอร์')) {
      if (c.includes('pump') || c.includes('ปั๊มน้ำ')) return 'อินเวอร์เตอร์ปั๊มน้ำ';
      if (c.includes('micro') || c.includes('ไมโคร')) return 'ไมโครอินเวอร์เตอร์';
      return 'อินเวอร์เตอร์';
    }
    if (c.includes('optimizer') || c.includes('ออปติไมเซอร์')) return 'ออปติไมเซอร์';
    if (c.includes('battery') || c.includes('แบตเตอรี่')) return 'แบตเตอรี่';
    return c;
  };

  const filteredBrandsList = brandsList
    .filter((brand) => {
      if (categoryFilter === 'ALL') return true;
      if (!brand.category || brand.category.trim() === '') return true;
      return normalizeCategory(brand.category) === normalizeCategory(categoryFilter);
    })
    .filter((brand, index, self) => index === self.findIndex((b) => b.name === brand.name));

  const handleDeleteJob = async (id: string, jobNo: string) => {
    if (!confirm(`คุณต้องการลบใบงาน ${jobNo} ใช่หรือไม่?`)) return;

    try {
      const res = await fetch(`/api/jobs/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();

      if (res.ok) {
        alert('ลบใบงานสำเร็จ');
        fetchJobs();
      } else {
        alert(data.error || 'เกิดข้อผิดพลาดในการลบข้อมูล');
      }
    } catch (err) {
      console.error('Failed to delete job:', err);
      alert('ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้');
    }
  };

  const handleConfirmExport = () => {
    setIsExporting(true);
    const now = new Date();
    let startDate = '';
    const endDate = now.toISOString().split('T')[0];

    if (datePreset === '7days') {
      const d = new Date();
      d.setDate(now.getDate() - 7);
      startDate = d.toISOString().split('T')[0];
    } else if (datePreset === '15days') {
      const d = new Date();
      d.setDate(now.getDate() - 15);
      startDate = d.toISOString().split('T')[0];
    } else if (datePreset === 'thisMonth') {
      const d = new Date(now.getFullYear(), now.getMonth(), 1);
      startDate = d.toISOString().split('T')[0];
    } else if (datePreset === 'lastMonth') {
      const startD = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      startDate = startD.toISOString().split('T')[0];
    } else if (datePreset === 'custom') {
      startDate = customStartDate;
      if (!startDate || !customEndDate) {
        alert('กรุณาเลือกวันที่เริ่มต้นและสิ้นสุดให้ครบถ้วน');
        setIsExporting(false);
        return;
      }
    }

    const finalEndDate =
      datePreset === 'lastMonth'
        ? new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0]
        : datePreset === 'custom'
          ? customEndDate
          : endDate;

    const exportUrl =
      exportBrand === 'deye'
        ? `/api/export-deye?startDate=${startDate}&endDate=${finalEndDate}`
        : `/api/export-dashboard?startDate=${startDate}&endDate=${finalEndDate}`;

    window.open(exportUrl, '_blank');

    setTimeout(() => {
      setIsExporting(false);
      setIsExportModalOpen(false);
    }, 1200);
  };

  const calculatePendingDays = (createdAt: string) => {
    if (!createdAt) return 0;
    const createdDate = new Date(createdAt);
    const today = new Date();
    createdDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    const diffTime = today.getTime() - createdDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 3600 * 24));
    return diffDays >= 0 ? diffDays : 0;
  };

  const isJobCompleted = (status: string) => {
    const completedStatuses = [
      'COMPLETED',
      'COMPLETED_BY_DEYE',
      'RETURNED_CUSTOMER_PICKUP',
      'RETURNED_SHIPPED',
      'RETURN_BACKUP_AND_DELIVER',
      'SWAPPED_PERMANENT',
      'FINAL_SWAPPED_PERMANENT',
      '10',
      '11',
      'CLOSED',
      'SUCCESS',
      'DELIVERED',
      'CUSTOMER_PICKED_UP',
      'RETURNED',
      'CANCELLED',
      'ซ่อมเสร็จสิ้น',
      'ส่งมอบคืนลูกค้า',
      'ปิดงานแล้ว',
    ];
    return completedStatuses.includes(status);
  };

  const isReadyToCloseStatus = (status: string) => {
    const s = (status || '').toUpperCase().trim();
    return ['COMPLETED', 'COMPLETED_BY_DEYE', 'SUCCESS', '9'].includes(s) || s.startsWith('9 ·');
  };

  const isClosedFinalStatus = (status: string) => {
    const s = (status || '').toUpperCase().trim();
    return (
      [
        'RETURNED_CUSTOMER_PICKUP',
        'RETURNED_SHIPPED',
        'RETURN_BACKUP_AND_DELIVER',
        'SWAPPED_PERMANENT',
        'FINAL_SWAPPED_PERMANENT',
        'CLOSED',
        'DELIVERED',
        'CUSTOMER_PICKED_UP',
        'RETURNED',
        'CANCELLED',
        '10',
        '11',
        '12',
        '13',
      ].includes(s) || ['10 ·', '11 ·', '12 ·', '13 ·'].some((p) => s.startsWith(p))
    );
  };

  const hasIssuedSpareParts = (job: Job) => {
    return Boolean(
      job.hasSpareParts ||
        (job.stockLogs && job.stockLogs.length > 0) ||
        (job.restockLogs && job.restockLogs.length > 0)
    );
  };

  const hasBorrowedLoaner = (job: Job) => {
    const loanerVal = String(job.loanerStatus || '').toUpperCase().trim();
    const jobStatusVal = String(job.status || '').toUpperCase().trim();
    return Boolean(
      job.hasLoaner ||
        job.loanerSerial ||
        loanerVal === '5' ||
        loanerVal.startsWith('5 ·') ||
        loanerVal.includes('SWAPPED_BACKUP') ||
        jobStatusVal === 'SWAPPED_BACKUP_DEVICE'
    );
  };

  const getCustomStatusLabel = (status: string) => {
    switch ((status || '').toUpperCase()) {
      case 'IN_PROGRESS':
        return 'กำลังดำเนินการซ่อม';
      case 'CLAIM_NEW_MACHINE':
        return 'เคลมเครื่องใหม่';
      case 'SWAPPED_PERMANENT':
      case 'FINAL_SWAPPED_PERMANENT':
        return 'สลับเปลี่ยนเครื่องสำรองให้ถาวร';
      case '10':
        return 'ส่งมอบคืนลูกค้า (ลูกค้ารับเอง)';
      case '11':
        return 'ส่งมอบคืนลูกค้า (จัดส่งขนส่ง)';
      default:
        return getStatusLabel(status);
    }
  };

  const getStatusBadgeConfig = (status: string) => {
    switch ((status || '').toUpperCase()) {
      case 'PENDING':
      case 'WAITING_FOR_REPAIR':
        return { style: 'bg-amber-500 text-white font-bold shadow-xs', Icon: Clock };
      case 'WAITING_FOR_APPROVAL':
        return { style: 'bg-orange-500 text-white font-bold shadow-xs', Icon: AlertCircle };
      case 'DIAGNOSE':
        return { style: 'bg-sky-500 text-white font-bold shadow-xs', Icon: Search };
      case 'IN_REPAIR':
      case 'IN_PROGRESS':
      case 'REPAIRING':
      case 'กำลังซ่อม':
        return { style: 'bg-blue-600 text-white font-bold shadow-xs', Icon: Wrench };
      case 'CLAIM_NEW_MACHINE':
        return { style: 'bg-slate-700 text-white font-bold shadow-xs', Icon: RefreshCw };
      case 'SWAPPED_BACKUP_DEVICE':
        return { style: 'bg-purple-600 text-white font-bold shadow-xs', Icon: RefreshCw };
      case 'WAITING_DEYE_SEND':
        return { style: 'bg-indigo-500 text-white font-bold shadow-xs', Icon: Clock };
      case 'SENT_TO_DEYE':
        return { style: 'bg-violet-600 text-white font-bold shadow-xs', Icon: Send };
      case 'WAITING_DEYE_RETURN':
        return { style: 'bg-cyan-600 text-white font-bold shadow-xs', Icon: Clock };
      case 'COMPLETED_BY_DEYE':
      case 'COMPLETED':
      case 'SUCCESS':
        return { style: 'bg-emerald-600 text-white font-bold shadow-xs', Icon: CheckCircle2 };
      case '10':
      case '11':
      case 'RETURNED_CUSTOMER_PICKUP':
      case 'RETURNED_SHIPPED':
      case 'RETURN_BACKUP_AND_DELIVER':
      case 'SWAPPED_PERMANENT':
      case 'FINAL_SWAPPED_PERMANENT':
        return { style: 'bg-slate-600 text-white font-bold shadow-xs', Icon: Truck };
      case 'CANCELLED':
        return { style: 'bg-red-600 text-white font-bold shadow-xs', Icon: XCircle };
      default:
        return { style: 'bg-gray-600 text-white font-medium shadow-xs', Icon: FileText };
    }
  };

  const matchJobStatusCustom = (jobStatus: string, filter: string) => {
    if (filter === 'ALL') return true;
    const upperJobStatus = (jobStatus || '').toUpperCase();
    const upperFilter = (filter || '').toUpperCase();

    if (upperFilter === 'PENDING') {
      return upperJobStatus === 'PENDING' || upperJobStatus === 'WAITING_FOR_REPAIR';
    }
    if (upperFilter === 'IN_PROGRESS' || upperFilter === 'IN_REPAIR' || upperFilter === 'REPAIRING') {
      return ['IN_PROGRESS', 'IN_REPAIR', 'REPAIRING', 'กำลังซ่อม'].includes(upperJobStatus);
    }
    if (upperFilter === 'RETURNED' || upperFilter === 'RETURNED_CUSTOMER_PICKUP') {
      return [
        'RETURNED',
        'RETURNED_CUSTOMER_PICKUP',
        'RETURNED_SHIPPED',
        'RETURN_BACKUP_AND_DELIVER',
        '10',
        '11',
        'DELIVERED',
        'CLOSED',
      ].includes(upperJobStatus);
    }
    return upperJobStatus === upperFilter;
  };

  const filteredJobs = jobs
    .filter((job) => {
      if (isInternalOrBackupJob(job)) return false;

      const q = submittedQuery.toLowerCase();
      const customerName = (job.customerName || '').toLowerCase();
      const matchSearch =
        q === '' ||
        (job.jobNo || '').toLowerCase().includes(q) ||
        customerName.includes(q) ||
        (job.model || '').toLowerCase().includes(q) ||
        (job.serialNumber || '').toLowerCase().includes(q);

      const matchStatus = matchJobStatusCustom(job.status, statusFilter);
      const matchCategory =
        categoryFilter === 'ALL' || normalizeCategory(job.category) === normalizeCategory(categoryFilter);
      const matchBrand =
        brandFilter === 'ALL' || (job.brand?.name || '').toLowerCase() === brandFilter.toLowerCase();

      return matchSearch && matchStatus && matchCategory && matchBrand;
    })
    .sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const totalPages = Math.ceil(filteredJobs.length / itemsPerPage) || 1;
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentJobs = filteredJobs.slice(indexOfFirstItem, indexOfLastItem);

  const userRole = (session?.user as any)?.role;
  const isAdmin = userRole === 'ADMIN';
  const isManager = userRole === 'MANAGER';

  const renderStandardCardActions = (job: Job, isUpdatingThis: boolean) => {
    const s = (job.status || '').toUpperCase().trim();
    const isCompleted = s === 'COMPLETED';
    const isFinal = ['10', '11', 'CANCELLED'].includes(s);

    if (isFinal) return null;

    if (!isCompleted) {
      return (
        <button
          type="button"
          disabled={isUpdatingThis}
          onClick={() => openStandardCompleteModal(job)}
          className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
        >
          {isUpdatingThis ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />
          )}
          <span>ซ่อมเสร็จ</span>
        </button>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          disabled={isUpdatingThis}
          onClick={() => handleStandardCloseStatus10(job)}
          className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
        >
          {isUpdatingThis ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Store className="w-3.5 h-3.5 text-white shrink-0" />
          )}
          <span>สถานะ 10 (ลูกค้ารับเอง)</span>
        </button>
        <button
          type="button"
          disabled={isUpdatingThis}
          onClick={() => openStandardCloseStatus11(job)}
          className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
        >
          {isUpdatingThis ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Truck className="w-3.5 h-3.5 text-white shrink-0" />
          )}
          <span>สถานะ 11 (จัดส่งขนส่งพร้อมเลขพัสดุ)</span>
        </button>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] w-full flex flex-col items-center justify-center space-y-3">
        <div className="relative w-12 h-12 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
          <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
          <Loader2 className="w-5 h-5 text-blue-600 animate-pulse" />
        </div>
        <p className="text-xs sm:text-sm font-bold text-gray-600 animate-pulse">กำลังโหลด...</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 sm:space-y-6">
      <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 w-full">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-gray-900">รายการแจ้งซ่อม</h1>
            <p className="text-xs sm:text-sm font-bold text-gray-500 mt-0.5">
              ติดตามและจัดการสถานะใบงานแจ้งซ่อมทั้งหมดของลูกค้า
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
          {isAdmin && (
            <button
              onClick={() => {
                setExportBrand('deye');
                setIsExportModalOpen(true);
              }}
              className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-sm transition cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>Export Deye/TMDA</span>
            </button>
          )}

          {(isAdmin || isManager) && (
            <button
              onClick={() => {
                setExportBrand('invt');
                setIsExportModalOpen(true);
              }}
              className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-sm transition cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>Export อื่นๆ</span>
            </button>
          )}

          <Link
            href="/dashboard/jobs/new"
            className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-full text-xs sm:text-sm shadow-md transition no-underline whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>เปิดใบงานใหม่</span>
          </Link>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col lg:flex-row items-center gap-3 w-full">
        <div className="relative flex-1 w-full lg:w-auto">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            placeholder="ค้นหาชื่อลูกค้า, เบอร์โทร, หรือ S/N..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setSubmittedQuery(searchQuery);
            }}
            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 outline-none focus:border-blue-500 transition"
          />
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto flex-wrap">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-blue-500 transition w-full sm:w-36 shadow-sm cursor-pointer"
          >
            <option value="ALL">สถานะทั้งหมด</option>
            {JOB_STATUSES.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-blue-500 transition w-full sm:w-44 shadow-sm cursor-pointer"
          >
            <option value="ALL">หมวดหมู่ทั้งหมด</option>
            {STANDARD_CATEGORIES.map((cat, index) => (
              <option key={index} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-blue-500 transition w-full sm:w-36 shadow-sm cursor-pointer"
          >
            <option value="ALL">แบรนด์ทั้งหมด</option>
            {filteredBrandsList.map((brand) => (
              <option key={brand.id} value={brand.name}>
                {brand.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => setSubmittedQuery(searchQuery)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-gray-900 hover:bg-black text-white font-black text-sm rounded-xl transition shadow-sm cursor-pointer shrink-0"
          >
            <Search className="w-4 h-4 shrink-0" /> ค้นหา
          </button>

          <button
            onClick={() => {
              setSearchQuery('');
              setSubmittedQuery('');
              setStatusFilter('ALL');
              setCategoryFilter('ALL');
              setBrandFilter('ALL');
            }}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-extrabold text-sm rounded-xl transition shadow-sm cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 shrink-0 text-gray-500" /> ล้าง
          </button>
        </div>
      </div>

      <div className="w-full space-y-4">
        {filteredJobs.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {currentJobs.map((job) => {
                const brandName = job.brand?.name ? `(${job.brand.name})` : '';
                const categoryText = job.category ? job.category : '-';
                const isStandardFlow = isStandardMultiCategoryFlow(job.category, job.brand?.name);

                const creatorName =
                  job.user?.name ||
                  job.user?.username ||
                  job.user?.email ||
                  job.receiverName ||
                  job.createdBy ||
                  '-';
                const { style, Icon } = getStatusBadgeConfig(job.status);

                const hasBoxChecked = String(job.hasBox) === 'true';
                const hasWifiChecked = String(job.hasWifiDongle) === 'true';
                const isUpdatingThis = updatingJobId === job.id;
                const showLegacyCompleteButton =
                  !isStandardFlow &&
                  !isReadyToCloseStatus(job.status) &&
                  !isClosedFinalStatus(job.status) &&
                  hasIssuedSpareParts(job);
                const showLegacyCloseButtons = !isStandardFlow && isReadyToCloseStatus(job.status);
                const loanerCase = hasBorrowedLoaner(job);

                return (
                  <div
                    key={job.id}
                    className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                          {categoryText} {brandName}
                        </span>
                        <h3 className="text-base font-black text-gray-900 mt-1">
                          {job.customerName || '-'}
                        </h3>
                        <p className="text-xs font-bold text-gray-500">โทร: {job.phone || '-'}</p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] inline-flex items-center gap-1 shrink-0 ${style}`}
                      >
                        <Icon className="w-3 h-3 shrink-0 text-white" />
                        {getCustomStatusLabel(job.status)}
                      </span>
                    </div>

                    <div className="bg-gray-50 p-2.5 rounded-xl text-xs space-y-1.5 border border-gray-100">
                      <div className="flex justify-between">
                        <span className="text-gray-500 font-bold">รุ่น (Model):</span>
                        <span className="font-bold text-gray-900">{job.model || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 font-bold">Serial Number:</span>
                        <span className="font-bold text-gray-900">{job.serialNumber || '-'}</span>
                      </div>

                      <div className="flex justify-between items-center pt-1.5 border-t border-gray-200">
                        <span className="text-gray-500 font-bold">อุปกรณ์เสริม:</span>
                        <div className="flex items-center gap-1.5">
                          <span
                            title={hasBoxChecked ? 'มีกล่อง' : 'ไม่มีกล่อง'}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold border inline-flex items-center gap-1 ${
                              hasBoxChecked
                                ? 'bg-amber-50 text-amber-600 border-amber-200'
                                : 'bg-gray-100 text-gray-300 border-gray-200'
                            }`}
                          >
                            <Box className="w-3 h-3" /> กล่อง
                          </span>
                          <span
                            title={hasWifiChecked ? 'มี WiFi' : 'ไม่มี WiFi'}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold border inline-flex items-center gap-1 ${
                              hasWifiChecked
                                ? 'bg-blue-50 text-blue-600 border-blue-200'
                                : 'bg-gray-100 text-gray-300 border-gray-200'
                            }`}
                          >
                            <Wifi className="w-3 h-3" /> WiFi
                          </span>
                        </div>
                      </div>

                      <div className="flex justify-between pt-1.5 border-t border-gray-200">
                        <span className="text-gray-500 font-bold">ผู้เปิดใบงาน:</span>
                        <span className="font-bold text-blue-600 flex items-center gap-1">
                          <User className="w-3 h-3" /> {creatorName}
                        </span>
                      </div>
                    </div>

                    {isStandardFlow && (
                      <div className="pt-1">{renderStandardCardActions(job, isUpdatingThis)}</div>
                    )}

                    {showLegacyCompleteButton && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={isUpdatingThis}
                          onClick={() =>
                            handleUpdateJobStatus(job.id, 'COMPLETED', 'ซ่อมเสร็จสิ้น (รอส่งมอบ)')
                          }
                          className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          {isUpdatingThis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />
                          )}
                          <span>ซ่อมเสร็จสิ้น (รอส่งมอบ)</span>
                        </button>
                      </div>
                    )}

                    {showLegacyCloseButtons && (
                      <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-200 space-y-2">
                        <div className="text-center">
                          <span
                            className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                              loanerCase
                                ? 'bg-purple-50 text-purple-700 border-purple-200'
                                : 'bg-gray-100 text-gray-700 border-gray-200'
                            }`}
                          >
                            {loanerCase ? 'ยืมเครื่องสำรอง' : 'ไม่ได้ยืมเครื่องสำรอง'}
                          </span>
                        </div>

                        {loanerCase ? (
                          <div className="grid grid-cols-1 gap-2">
                            <button
                              type="button"
                              disabled={isUpdatingThis}
                              onClick={() =>
                                handleUpdateJobStatus(
                                  job.id,
                                  'SWAPPED_PERMANENT',
                                  'เปลี่ยนเครื่องสำรองให้ถาวร'
                                )
                              }
                              className="py-2 px-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white transition cursor-pointer text-center shadow-xs"
                            >
                              <div className="text-xs font-bold inline-flex items-center justify-center gap-1">
                                {isUpdatingThis ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <RefreshCw className="w-3.5 h-3.5 text-white shrink-0" />
                                )}
                                <span>เปลี่ยนเครื่องสำรองให้ถาวร</span>
                              </div>
                              <div className="text-[10px] text-purple-100 mt-0.5">
                                ลูกค้าใช้เครื่องสำรองต่อ
                              </div>
                            </button>
                            <button
                              type="button"
                              disabled={isUpdatingThis}
                              onClick={() =>
                                handleUpdateJobStatus(
                                  job.id,
                                  'RETURN_BACKUP_AND_DELIVER',
                                  'คืนเครื่องสำรอง + ส่งมอบเครื่องลูกค้า'
                                )
                              }
                              className="py-2 px-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white transition cursor-pointer text-center shadow-xs"
                            >
                              <div className="text-xs font-bold inline-flex items-center justify-center gap-1">
                                {isUpdatingThis ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <RotateCcw className="w-3.5 h-3.5 text-white shrink-0" />
                                )}
                                <span>คืนเครื่องสำรอง + ส่งมอบเครื่องลูกค้า</span>
                              </div>
                              <div className="text-[10px] text-emerald-100 mt-0.5">
                                คืนเครื่องสำรองแล้วส่งมอบ
                              </div>
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 gap-2">
                            <button
                              type="button"
                              disabled={isUpdatingThis}
                              onClick={() =>
                                handleUpdateJobStatus(
                                  job.id,
                                  'RETURNED_CUSTOMER_PICKUP',
                                  'ลูกค้ารับเครื่องคืนเองที่ร้าน'
                                )
                              }
                              className="py-2 px-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white transition cursor-pointer text-center shadow-xs"
                            >
                              <div className="text-xs font-bold inline-flex items-center justify-center gap-1">
                                {isUpdatingThis ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />
                                )}
                                <span>ลูกค้ารับเครื่องคืนเองที่ร้าน</span>
                              </div>
                              <div className="text-[10px] text-emerald-100 mt-0.5">
                                ปิดงานเรียบร้อย
                              </div>
                            </button>
                            <button
                              type="button"
                              disabled={isUpdatingThis}
                              onClick={() =>
                                handleUpdateJobStatus(
                                  job.id,
                                  'RETURNED_SHIPPED',
                                  'จัดส่งเครื่องคืนลูกค้าผ่านระบบขนส่ง'
                                )
                              }
                              className="py-2 px-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white transition cursor-pointer text-center shadow-xs"
                            >
                              <div className="text-xs font-bold inline-flex items-center justify-center gap-1">
                                {isUpdatingThis ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Truck className="w-3.5 h-3.5 text-white shrink-0" />
                                )}
                                <span>จัดส่งเครื่องคืนลูกค้าผ่านระบบขนส่ง</span>
                              </div>
                              <div className="text-[10px] text-blue-100 mt-0.5">แจ้งเลขพัสดุ</div>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 border-t border-gray-100 text-xs">
                      <div className="text-gray-500 font-bold">
                        แจ้งเมื่อ:{' '}
                        {job.createdAt
                          ? new Date(job.createdAt).toLocaleDateString('th-TH')
                          : '-'}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/dashboard/jobs/${job.id}`}
                          className="p-2 bg-sky-50 hover:bg-sky-100 text-sky-600 rounded-xl transition shadow-sm"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => handleDeleteJob(job.id, job.jobNo)}
                          className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition shadow-sm cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden w-full">
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[1200px]">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 text-xs font-bold text-gray-700 uppercase tracking-wider">
                      <th className="py-4 px-6">ชื่อลูกค้า</th>
                      <th className="py-4 px-6">เบอร์ติดต่อ</th>
                      <th className="py-4 px-6">ชื่อโมเดล</th>
                      <th className="py-4 px-6">หมายเลข SN</th>
                      <th className="py-4 px-6">หมวด / ยี่ห้อ</th>
                      <th className="py-4 px-6 text-center">อุปกรณ์เสริม</th>
                      <th className="py-4 px-6">ผู้เปิดใบงาน</th>
                      <th className="py-4 px-6">สถานะ</th>
                      <th className="py-4 px-6">วันที่แจ้ง</th>
                      <th className="py-4 px-6 text-center">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm">
                    {currentJobs.map((job) => {
                      const completed = isJobCompleted(job.status);
                      const pendingDays = calculatePendingDays(job.createdAt);
                      const isOverdue = !completed && pendingDays > 14;
                      const brandName = job.brand?.name ? `(${job.brand.name})` : '';
                      const categoryText = job.category ? job.category : '-';

                      const creatorName =
                        job.user?.name ||
                        job.user?.username ||
                        job.user?.email ||
                        job.receiverName ||
                        job.createdBy ||
                        '-';
                      const { style, Icon } = getStatusBadgeConfig(job.status);

                      const hasBoxChecked = String(job.hasBox) === 'true';
                      const hasWifiChecked = String(job.hasWifiDongle) === 'true';

                      return (
                        <tr key={job.id} className="hover:bg-gray-50/80 transition">
                          <td className="py-4 px-6 font-bold text-gray-900">
                            {job.customerName || '-'}
                          </td>
                          <td className="py-4 px-6 font-bold text-gray-900">{job.phone || '-'}</td>
                          <td className="py-4 px-6 font-bold text-gray-900 whitespace-nowrap">
                            {job.model || '-'}
                          </td>
                          <td className="py-4 px-6 font-bold text-gray-900">
                            {job.serialNumber || '-'}
                          </td>
                          <td className="py-4 px-6 font-bold text-gray-800">
                            {categoryText}{' '}
                            <span className="text-gray-700 font-bold">{brandName}</span>
                          </td>
                          <td className="py-4 px-6 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <span
                                title={hasBoxChecked ? 'มีกล่อง' : 'ไม่มีกล่อง'}
                                className={`p-1.5 rounded-lg border ${
                                  hasBoxChecked
                                    ? 'bg-amber-50 text-amber-600 border-amber-200'
                                    : 'bg-gray-100 text-gray-300 border-gray-200'
                                }`}
                              >
                                <Box className="w-4 h-4" />
                              </span>
                              <span
                                title={hasWifiChecked ? 'มี WiFi' : 'ไม่มี WiFi'}
                                className={`p-1.5 rounded-lg border ${
                                  hasWifiChecked
                                    ? 'bg-blue-50 text-blue-600 border-blue-200'
                                    : 'bg-gray-100 text-gray-300 border-gray-200'
                                }`}
                              >
                                <Wifi className="w-4 h-4" />
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-6 font-bold text-blue-600 text-xs">
                            <div className="inline-flex items-center gap-1 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                              <User className="w-3.5 h-3.5 shrink-0" />
                              <span>{creatorName}</span>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <span
                              className={`px-3.5 py-1.5 rounded-full text-xs inline-flex items-center gap-1.5 ${style}`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0 text-white" />
                              {getCustomStatusLabel(job.status)}
                            </span>
                          </td>
                          <td className="py-4 px-6 font-bold text-gray-900 text-xs">
                            <div>
                              {job.createdAt
                                ? new Date(job.createdAt).toLocaleDateString('th-TH')
                                : '-'}
                            </div>
                            <div className="mt-1">
                              {!completed ? (
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                                    isOverdue
                                      ? 'bg-red-50 text-red-600 border border-red-200 animate-pulse'
                                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                                  }`}
                                >
                                  {isOverdue ? (
                                    <AlertTriangle className="w-3 h-3" />
                                  ) : (
                                    <Clock className="w-3 h-3" />
                                  )}
                                  ค้าง {pendingDays} วัน
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  เสร็จสิ้น ({pendingDays} วัน)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-6 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <Link
                                href={`/dashboard/jobs/${job.id}`}
                                className="p-2 bg-sky-50 hover:bg-sky-100 text-sky-600 rounded-lg transition shadow-sm"
                              >
                                <Edit className="w-4 h-4" />
                              </Link>
                              <button
                                onClick={() => handleDeleteJob(job.id, job.jobNo)}
                                className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition shadow-sm cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-xs font-bold text-gray-500">
                  แสดงหน้า <span className="text-blue-600">{currentPage}</span> จากทั้งหมด{' '}
                  <span className="text-gray-900">{totalPages}</span> หน้า (รวม {filteredJobs.length}{' '}
                  รายการ)
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                    disabled={currentPage === 1}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-gray-700 font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" /> ก่อนหน้า
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                      if (
                        totalPages <= 5 ||
                        page === 1 ||
                        page === totalPages ||
                        (page >= currentPage - 1 && page <= currentPage + 1)
                      ) {
                        return (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`w-9 h-9 rounded-xl text-xs font-bold transition cursor-pointer ${
                              currentPage === page
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200'
                            }`}
                          >
                            {page}
                          </button>
                        );
                      } else if (page === currentPage - 2 || page === currentPage + 2) {
                        return (
                          <span key={page} className="text-gray-400 px-1">
                            ...
                          </span>
                        );
                      }
                      return null;
                    })}
                  </div>

                  <button
                    onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-gray-700 font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    ถัดไป <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 p-16 text-center text-gray-400 font-medium">
            ไม่พบข้อมูลใบงานซ่อมในระบบ
          </div>
        )}
      </div>

      {/* ป็อปอัปยืนยัน "ซ่อมเสร็จ" (เส้นทางมาตรฐาน 3 หัวข้อ) */}
      {completingJob && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 text-gray-900">
          <form
            onSubmit={handleConfirmStandardComplete}
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-gray-100"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h4 className="text-base sm:text-lg font-bold text-gray-900">
                  ยืนยันเข้าสู่สถานะ ซ่อมเสร็จ
                </h4>
                <p className="text-xs text-gray-500 mt-0.5">
                  {completingJob.customerName || '-'} · {completingJob.category || '-'}
                  {completingJob.brand?.name ? ` (${completingJob.brand.name})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompletingJob(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-xl text-xs font-semibold">
                {modalError}
              </div>
            )}

            <div className="space-y-2.5">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                  selectedChoice === 'FULL_TEST_PASS'
                    ? 'bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <input
                  type="radio"
                  name="standardCompletionChoice"
                  checked={selectedChoice === 'FULL_TEST_PASS'}
                  onChange={() => setSelectedChoice('FULL_TEST_PASS')}
                  className="mt-1 text-emerald-600"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    1. Full test ผ่าน
                  </div>
                  <p className="text-xs text-gray-500">ทดสอบการทำงานครบถ้วนและผ่านเกณฑ์</p>
                </div>
              </label>

              <label
                className={`flex flex-col gap-2.5 p-3.5 rounded-xl border cursor-pointer transition ${
                  selectedChoice === 'REPAIRED'
                    ? 'bg-blue-50/70 border-blue-500 ring-2 ring-blue-500/20'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="standardCompletionChoice"
                    checked={selectedChoice === 'REPAIRED'}
                    onChange={() => setSelectedChoice('REPAIRED')}
                    className="mt-1 text-blue-600"
                  />
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                      <Wrench className="w-4 h-4 text-blue-600" />
                      2. ซ่อม.
                    </div>
                    <p className="text-xs text-gray-500">บันทึกข้อมูลการซ่อมที่ดำเนินการ</p>
                  </div>
                </div>
                {selectedChoice === 'REPAIRED' && (
                  <div className="pl-7">
                    <textarea
                      rows={2}
                      value={repairDetail}
                      onChange={(e) => setRepairDetail(e.target.value)}
                      placeholder="กรอกข้อมูลการซ่อม..."
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm font-medium text-gray-900 focus:border-blue-500 outline-none"
                    />
                  </div>
                )}
              </label>

              <label
                className={`flex flex-col gap-2.5 p-3.5 rounded-xl border cursor-pointer transition ${
                  selectedChoice === 'NEW_UNIT'
                    ? 'bg-amber-50/70 border-amber-500 ring-2 ring-amber-500/20'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="standardCompletionChoice"
                    checked={selectedChoice === 'NEW_UNIT'}
                    onChange={() => setSelectedChoice('NEW_UNIT')}
                    className="mt-1 text-amber-600"
                  />
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      3. ให้เครื่องใหม่
                    </div>
                    <p className="text-xs text-gray-500">
                      ระบุ S/N เครื่องใหม่ที่ให้ลูกค้า (ไม่นับเครื่องเสียเป็นสต็อกเครื่องสำรอง)
                    </p>
                  </div>
                </div>
                {selectedChoice === 'NEW_UNIT' && (
                  <div className="pl-7">
                    <input
                      type="text"
                      value={newUnitSn}
                      onChange={(e) => setNewUnitSn(e.target.value)}
                      placeholder="กรอกข้อความ S/N เครื่องใหม่..."
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm font-mono font-bold text-gray-900 focus:border-amber-500 outline-none"
                    />
                  </div>
                )}
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setCompletingJob(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-sm cursor-pointer"
              >
                ยืนยัน ซ่อมเสร็จ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ป็อปอัป "สถานะ 11 — จัดส่งขนส่งพร้อมเลขพัสดุ" */}
      {shippingJob && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 text-gray-900">
          <form
            onSubmit={handleConfirmStandardCloseStatus11}
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-gray-100"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h4 className="text-base sm:text-lg font-bold text-gray-900">
                สถานะ 11 — จัดส่งขนส่งพร้อมเลขพัสดุ
              </h4>
              <button
                type="button"
                onClick={() => setShippingJob(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {shippingError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-xl text-xs font-semibold">
                {shippingError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-gray-700">
                เลขพัสดุ (Tracking Number) *
              </label>
              <input
                type="text"
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
                placeholder="กรอกเลขพัสดุ..."
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm font-mono font-bold text-gray-900 focus:border-blue-500 outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShippingJob(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-sm cursor-pointer"
              >
                ยืนยันจัดส่ง (สถานะ 11)
              </button>
            </div>
          </form>
        </div>
      )}

      {isExportModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl relative">
            {isExporting ? (
              <div className="py-8 flex flex-col items-center justify-center space-y-3">
                <div className="relative w-12 h-12 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
                  <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
                  <Loader2 className="w-5 h-5 text-blue-600 animate-pulse" />
                </div>
                <p className="text-xs sm:text-sm font-bold text-gray-600 animate-pulse">
                  กำลังสร้างและดาวน์โหลดรายงาน...
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-black text-gray-900">
                    Export รายงาน ({exportBrand === 'deye' ? 'Deye/TMDA' : 'อื่นๆ'})
                  </h3>
                  <button
                    onClick={() => setIsExportModalOpen(false)}
                    className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-bold text-gray-700 block">ช่วงเวลา</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDatePreset('7days')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                        datePreset === '7days'
                          ? 'bg-blue-50 border-blue-500 text-blue-600'
                          : 'border-gray-200 text-gray-700'
                      }`}
                    >
                      ย้อนหลัง 7 วัน
                    </button>
                    <button
                      type="button"
                      onClick={() => setDatePreset('15days')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                        datePreset === '15days'
                          ? 'bg-blue-50 border-blue-500 text-blue-600'
                          : 'border-gray-200 text-gray-700'
                      }`}
                    >
                      ย้อนหลัง 15 วัน
                    </button>
                    <button
                      type="button"
                      onClick={() => setDatePreset('thisMonth')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                        datePreset === 'thisMonth'
                          ? 'bg-blue-50 border-blue-500 text-blue-600'
                          : 'border-gray-200 text-gray-700'
                      }`}
                    >
                      เดือนนี้
                    </button>
                    <button
                      type="button"
                      onClick={() => setDatePreset('lastMonth')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                        datePreset === 'lastMonth'
                          ? 'bg-blue-50 border-blue-500 text-blue-600'
                          : 'border-gray-200 text-gray-700'
                      }`}
                    >
                      เดือนที่แล้ว
                    </button>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setIsExportModalOpen(false)}
                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmExport}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-sm"
                  >
                    ดาวน์โหลดรายงาน Excel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] w-full flex flex-col items-center justify-center space-y-3">
          <div className="relative w-12 h-12 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
            <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin"></div>
            <Loader2 className="w-5 h-5 text-blue-600 animate-pulse" />
          </div>
          <p className="text-xs sm:text-sm font-bold text-gray-600 animate-pulse">กำลังโหลด...</p>
        </div>
      }
    >
      <JobsContent />
    </Suspense>
  );
}