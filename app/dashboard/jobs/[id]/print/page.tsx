import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import ReportActions from '@/app/components/ReportActions';

interface PrintPageProps {
  params: Promise<{ id: string }>;
}

export default async function PrintJobPage({ params }: PrintPageProps) {
  const { id } = await params;

  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      user: true,
      images: true,
      stockLogs: {
        include: {
          sparePart: true,
          images: true,
        },
      },
    },
  });

  if (!job) {
    notFound();
  }

  const stockLogImageIds = new Set(
    job.stockLogs.flatMap((log) => log.images.map((img) => img.id))
  );
  const generalImages = job.images.filter((img) => !stockLogImageIds.has(img.id));

  const nameplateImage =
    generalImages.find((img) => img.type === 'NAMEPLATE' || img.type === 'nameplate')?.url ||
    generalImages?.[0]?.url ||
    null;

  const inverterSerialNumber = job.serialNumber || '-';
  const inverterProductCode = job.model || '-';
  const technicianName = job.user?.name || job.user?.username || job.receiverName || 'ไม่ระบุ';
  const repairedDate = job.closedAt
    ? new Date(job.closedAt).toLocaleDateString('th-TH')
    : (job.createdAt ? new Date(job.createdAt).toLocaleDateString('th-TH') : '-');

  return (
    <div className="bg-white min-h-screen text-slate-900 p-3 sm:p-6 max-w-[210mm] mx-auto font-sans print:p-0">
      <div className="flex justify-between items-center gap-2 flex-wrap mb-4 sm:mb-6 print:hidden bg-slate-50 p-3 sm:p-4 rounded-xl border border-slate-200">
        <a
          href={`/dashboard/jobs/${job.id}`}
          className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs sm:text-sm font-semibold transition no-underline"
        >
          ← กลับหน้ารายละเอียดใบงาน
        </a>
        <ReportActions targetId="claim-report-sheet" fileNamePrefix={`CLM-${job.jobNo}`} />
      </div>

      <div
        id="claim-report-sheet"
        className="bg-white space-y-6 text-xs leading-relaxed border border-slate-300 p-4 sm:p-8 rounded-2xl print:border-none print:p-0"
      >
        <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold uppercase tracking-tight">ใบรายงานเบิก/เคลมอะไหล่บอร์ด</h1>
            <p className="text-xs text-slate-500">Spare Part Claim & Warranty Report</p>
          </div>
          <div className="text-right space-y-1 shrink-0">
            <div className="text-sm sm:text-base font-mono font-bold text-blue-600">CLM-{job.jobNo}</div>
            <div className="text-xs text-slate-500">วันที่พิมพ์: {new Date().toLocaleDateString('th-TH')}</div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider bg-slate-100 px-3 py-1.5 rounded border border-slate-200">
            [ส่วนที่ 1: ข้อมูลการซ่อมและตัวเครื่อง (Inverter Info)]
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 px-2">
            <p><strong>ผู้ทำการซ่อม (รายการ 8):</strong> {technicianName}</p>
            <p><strong>วันที่ซ่อมเสร็จ (รายการ 9):</strong> {repairedDate}</p>
            <p><strong>รหัส Products (รายการ 3):</strong> {inverterProductCode}</p>
            <p><strong>รหัส S/N เครื่อง (รายการ 2):</strong> <span className="font-mono break-all">{inverterSerialNumber}</span></p>

            {job.wifiDongleSn && (
              <p className="sm:col-span-2"><strong>S/N WiFi Dongle:</strong> <span className="font-mono break-all">{job.wifiDongleSn}</span></p>
            )}

            <div className="sm:col-span-2 flex items-center gap-4 flex-wrap pt-1">
              {job.hasBox === true && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                  📦 มีกล่องอุปกรณ์ครบ
                </span>
              )}
              {job.hasWifiDongle === true && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                  🛜 มี WiFi Dongle
                </span>
              )}
            </div>
          </div>

          <div className="mt-3 px-2">
            <p className="font-semibold mb-1 text-slate-700">📷 รูปถ่ายเนมเพลทเครื่อง (รายการ 1):</p>
            <div className="w-full h-44 bg-slate-50 border border-slate-300 rounded-lg overflow-hidden flex items-center justify-center">
              {nameplateImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={nameplateImage} alt="Nameplate" className="object-contain h-full w-full" />
              ) : (
                <span className="text-slate-400">ไม่มีรูปถ่ายเนมเพลทเครื่อง</span>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wider bg-slate-100 px-3 py-1.5 rounded border border-slate-200">
            [ส่วนที่ 2: รายการบอร์ดเดิมที่เสียและขอเคลม (Defective Board Claims)]
          </h2>

          {job.stockLogs.length === 0 ? (
            <div className="p-4 text-center text-slate-400 border border-dashed rounded-lg">
              ไม่มีรายการเปลี่ยนอะไหล่บอร์ดในใบงานนี้
            </div>
          ) : (
            job.stockLogs.map((log, idx: number) => {
              const boardName = log.sparePart?.name || '-';
              const boardModelCode = log.sparePart?.boardModelCode || log.sparePart?.code || '-';
              const oldBoardFullImage = log.images?.[0]?.url || null;
              const oldBoardQrImage = log.images?.[1]?.url || log.images?.[0]?.url || null;

              return (
                <div key={log.id} className="border border-slate-200 p-4 rounded-xl space-y-3 page-break-inside-avoid bg-slate-50/50">
                  <p className="font-bold text-blue-700">📌 บอร์ดรายการที่ {idx + 1}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 px-2">
                    <p><strong>ชื่อบอร์ด (รายการ 6):</strong> {boardName}</p>
                    <p><strong>รหัสบอร์ด 14 หลัก (รายการ 7):</strong> <span className="font-mono break-all">{boardModelCode}</span></p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <p className="font-semibold text-slate-600 mb-1">📷 รูปถ่ายเต็มบอร์ดเดิม (รายการ 4):</p>
                      <div className="w-full h-36 bg-white border border-slate-300 rounded-lg overflow-hidden flex items-center justify-center">
                        {oldBoardFullImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={oldBoardFullImage} alt="Full Board" className="object-contain h-full w-full" />
                        ) : (
                          <span className="text-slate-400">ไม่มีรูปเต็มบอร์ด</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-600 mb-1">📷 รูปถ่ายซูม QR Code (รายการ 5):</p>
                      <div className="w-full h-36 bg-white border border-slate-300 rounded-lg overflow-hidden flex items-center justify-center">
                        {oldBoardQrImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={oldBoardQrImage} alt="QR Code Board" className="object-contain h-full w-full" />
                        ) : (
                          <span className="text-slate-400">ไม่มีรูป QR Code</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-4 pt-6 page-break-inside-avoid">
          <h2 className="text-xs font-bold uppercase tracking-wider bg-slate-100 px-3 py-1.5 rounded border border-slate-200">
            [ส่วนที่ 3: ช่องเซ็นอนุมัติ (Sign-off Section)]
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 sm:pt-8 text-center">
            <div className="space-y-6 sm:space-y-8">
              <p className="font-semibold text-slate-700">ผู้แจ้งเบิก / ช่างผู้ซ่อม</p>
              <div className="border-b border-dotted border-slate-400 w-3/4 mx-auto"></div>
              <p className="text-slate-500">วันที่: _____/_____/_____</p>
            </div>
            <div className="space-y-6 sm:space-y-8">
              <p className="font-semibold text-slate-700">ผู้ตรวจสอบคลังสินค้า</p>
              <div className="border-b border-dotted border-slate-400 w-3/4 mx-auto"></div>
              <p className="text-slate-500">วันที่: _____/_____/_____</p>
            </div>
            <div className="space-y-6 sm:space-y-8">
              <p className="font-semibold text-slate-700">ผู้อนุมัติ / จัดซื้อ</p>
              <div className="border-b border-dotted border-slate-400 w-3/4 mx-auto"></div>
              <p className="text-slate-500">วันที่: _____/_____/_____</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}