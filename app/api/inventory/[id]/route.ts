import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const CLOSED_JOB_STATUSES = [
  'SWAPPED_PERMANENT',
  'RETURNED_CUSTOMER_PICKUP',
  'RETURNED_SHIPPED',
  'RETURN_BACKUP_AND_DELIVER',
  'CANCELLED',
];

function isInternalMaintenanceLabel(value?: string | null) {
  if (!value) return false;
  return /ซ่อมบำรุงในคลัง|ซ่อมเครื่องสำรอง/i.test(String(value));
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;

    const device: any = await prisma.backupDevice.findUnique({
      where: { id },
      include: {
        brand: true,
        jobs: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    if (!device) {
      return NextResponse.json({ message: 'ไม่พบข้อมูลเครื่องสำรอง' }, { status: 404 });
    }

    const statusUpper = String(device.status || '').toUpperCase();
    const isAvailable = statusUpper === 'AVAILABLE' || statusUpper === 'READY';

    const linkedJob = Array.isArray(device.jobs)
      ? device.jobs.find((j: any) => !CLOSED_JOB_STATUSES.includes(String(j?.status || '').toUpperCase())) || device.jobs[0]
      : null;

    const cleanDeviceCustomer = isInternalMaintenanceLabel(device.customerName)
      ? null
      : (device.customerName || null);

    const cleanJobCustomer =
      !isAvailable &&
      linkedJob?.customerName &&
      !isInternalMaintenanceLabel(linkedJob.customerName)
        ? linkedJob.customerName
        : null;

    const cleanJobPhone = !isAvailable ? (linkedJob?.phone || null) : null;

    const resolvedDevice = {
      ...device,
      customerName: cleanDeviceCustomer || cleanJobCustomer || null,
      phone: device.phone || cleanJobPhone || null,
    };

    return NextResponse.json({ device: resolvedDevice });
  } catch (error: any) {
    console.error('Error fetching backup device detail:', error);
    return NextResponse.json({ message: 'Internal Server Error', error: error.message }, { status: 500 });
  }
}

// แยกฟังก์ชันการอัปเดตออกมาเพื่อรองรับทั้ง POST, PUT และ PATCH ป้องกันปัญหา Method ไม่ตรงกัน
async function handleUpdate(request: Request, id: string) {
  try {
    const formData = await request.formData();

    const status = formData.get('status') as string;
    const category = formData.get('category') as string;
    const brandId = formData.get('brandId') as string;
    const model = formData.get('model') as string;
    const serialNumber = formData.get('serialNumber') as string;
    const productNo = formData.get('productNo') as string;

    const rawCustomerName = formData.get('customerName') as string | null;
    const rawPhone = formData.get('phone') as string | null;
    const customerName = rawCustomerName !== null ? (rawCustomerName.trim() || null) : undefined;
    const phone = rawPhone !== null ? (rawPhone.trim() || null) : undefined;

    // แก้ไขการรับค่า Checkbox จาก FormData ให้รองรับทั้ง 'on' และ 'true'
    const hasBox = formData.get('hasBox') === 'on' || formData.get('hasBox') === 'true';
    const hasWifiDongle = formData.get('hasWifiDongle') === 'on' || formData.get('hasWifiDongle') === 'true';
    
    const wifiDongleSn = formData.get('wifiDongleSn') as string;
    const note = formData.get('note') as string;

    const existingDevice = await prisma.backupDevice.findUnique({
      where: { id },
    });

    if (!existingDevice) {
      return NextResponse.json({ message: 'ไม่พบข้อมูลเครื่องสำรองที่ต้องการแก้ไข' }, { status: 404 });
    }

    const updatedDevice = await prisma.backupDevice.update({
      where: { id },
      data: {
        status,
        category,
        brandId: brandId === '' ? null : brandId,
        model,
        serialNumber,
        productNo: productNo || null,
        ...(customerName !== undefined ? { customerName } : {}),
        ...(phone !== undefined ? { phone } : {}),
        hasBox,
        hasWifiDongle,
        wifiDongleSn: hasWifiDongle ? (wifiDongleSn || null) : null,
        note: note || null,
      },
    });

    return NextResponse.json({ success: true, message: 'บันทึกข้อมูลเครื่องสำรองสำเร็จ', device: updatedDevice });
  } catch (error: any) {
    console.error('Error updating backup device:', error);
    // ส่ง error.message กลับไปด้วยเพื่อให้เห็นรายละเอียดที่แท้จริงหากเกิดข้อผิดพลาด
    return NextResponse.json({ message: 'Internal Server Error', error: error.message }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params;
  return handleUpdate(request, resolvedParams.id);
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params;
  return handleUpdate(request, resolvedParams.id);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params;
  return handleUpdate(request, resolvedParams.id);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;

    const existingDevice = await prisma.backupDevice.findUnique({
      where: { id },
    });

    if (!existingDevice) {
      return NextResponse.json({ message: 'ไม่พบข้อมูลเครื่องสำรองที่ต้องการลบ' }, { status: 404 });
    }

    // 1. เคลียร์ความสัมพันธ์ในตาราง Job (ตั้งค่า backupDeviceId เป็น null) เพื่อป้องกันข้อผิดพลาด Foreign Key
    await prisma.job.updateMany({
      where: { backupDeviceId: id },
      data: { backupDeviceId: null },
    });

    // 2. ลบข้อมูลเครื่องสำรองออกจากระบบ
    await prisma.backupDevice.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: 'ลบข้อมูลเครื่องสำรองสำเร็จ' });
  } catch (error: any) {
    console.error('Error deleting backup device:', error);
    return NextResponse.json({ message: 'Internal Server Error', error: error.message }, { status: 500 });
  }
}