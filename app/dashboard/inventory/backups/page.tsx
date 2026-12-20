import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import BackupHeaderClient from './BackupHeaderClient';
import BackupFilterForm from './BackupFilterForm';
import BackupListClient from './BackupListClient';

export const dynamic = 'force-dynamic';

export default async function BackupInvertersPage({
  searchParams,
}: {
  searchParams: Promise<{
    query?: string;
    status?: string;
    category?: string;
    brand?: string;
    page?: string;
  }>;
}) {
  const resolvedSearchParams = await searchParams;
  const query = resolvedSearchParams?.query || '';
  const status = resolvedSearchParams?.status || '';
  const category = resolvedSearchParams?.category || '';
  const brand = resolvedSearchParams?.brand || '';

  const page = parseInt(resolvedSearchParams?.page || '1', 10);
  const pageSize = 10;
  const skip = (page - 1) * pageSize;

  const getCategoryCondition = (cat: string) => {
    if (!cat) return {};
    const c = cat.toLowerCase();

    if (c.includes('ปั๊มน้ำ') || c.includes('pump')) {
      return { in: ['อินเวอร์เตอร์ปั๊มน้ำ', 'INVERTER_SOLAR_PUMP', 'SOLAR PUMP'] };
    }
    if (c.includes('ไมโคร') || c.includes('micro')) {
      return { in: ['ไมโครอินเวอร์เตอร์', 'MICRO_INVERTER'] };
    }
    if (c.includes('ออปติไมเซอร์') || c.includes('optimizer')) {
      return { in: ['ออปติไมเซอร์', 'OPTIMIZER'] };
    }
    if (c.includes('แบตเตอรี่') || c.includes('battery')) {
      return { in: ['แบตเตอรี่', 'BATTERY'] };
    }
    if (c.includes('อินเวอร์เตอร์') || c.includes('inverter') || c === 'inv') {
      return {
        in: ['อินเวอร์เตอร์', 'INVERTER', 'Inv', 'Inverter', 'อินเวอร์เตอร์ (Inverter)'],
      };
    }

    return { equals: cat };
  };

  const categoryCondition = category ? getCategoryCondition(category) : undefined;

  let brandWhere: any = {};
  if (category) {
    const categoryConditionForBrands = getCategoryCondition(category);
    brandWhere = { category: categoryConditionForBrands };
  }

  const rawBrands = await prisma.brand.findMany({
    where: brandWhere,
    orderBy: { name: 'asc' },
  });

  const allBrands = Array.from(
    new Map(rawBrands.map((item) => [item.name, item])).values()
  );

  let brandCondition = {};
  if (brand) {
    const matchingBrands = await prisma.brand.findMany({
      where: {
        OR: [{ id: brand }, { name: brand }],
      },
      select: { id: true, name: true },
    });

    const brandIds = matchingBrands.map((b) => b.id);
    const brandNames = matchingBrands.map((b) => b.name);

    brandCondition = {
      OR: [
        { brandId: { in: brandIds } },
        { brandId: { in: brandNames } },
        { brand: { name: { in: brandNames } } },
      ],
    };
  }

  let statusCondition = {};
  if (status) {
    const upperStatus = status.toUpperCase();
    if (upperStatus === 'SWAPPED_PERMANENT' || upperStatus === 'SWAPPED') {
      statusCondition = {
        OR: [
          { status: 'SWAPPED_PERMANENT' },
          { status: 'FINAL_SWAPPED_PERMANENT' },
          { status: 'SWAPPED' },
          { status: { contains: 'สลับเปลี่ยน' } },
          { status: { contains: 'ถาวร' } },
        ],
      };
    } else if (upperStatus === 'IN_USE' || upperStatus === 'BORROWED') {
      statusCondition = {
        OR: [
          { status: 'IN_USE' },
          { status: 'BORROWED' },
          { status: { contains: 'ยืม' } },
          { status: { contains: 'ใช้งานอยู่' } },
        ],
      };
    } else if (upperStatus === 'AVAILABLE' || upperStatus === 'READY') {
      statusCondition = {
        OR: [
          { status: 'AVAILABLE' },
          { status: 'READY' },
          { status: { contains: 'พร้อมใช้งาน' } },
        ],
      };
    } else if (upperStatus === 'MAINTENANCE' || upperStatus === 'IN_REPAIR') {
      statusCondition = {
        OR: [
          { status: 'MAINTENANCE' },
          { status: 'IN_REPAIR' },
          { status: { contains: 'ซ่อมบำรุง' } },
          { status: { contains: 'กำลังซ่อม' } },
        ],
      };
    } else {
      statusCondition = { status: status };
    }
  }

  const whereCondition = {
    AND: [
      query
        ? {
            OR: [
              { serialNumber: { contains: query } },
              { model: { contains: query } },
              { customerName: { contains: query } },
              { phone: { contains: query } },
              {
                jobs: {
                  some: {
                    OR: [
                      { customerName: { contains: query } },
                      { phone: { contains: query } },
                    ],
                  },
                },
              },
            ],
          }
        : {},
      statusCondition,
      categoryCondition ? { category: categoryCondition } : {},
      brandCondition,
    ],
  };

  const [backups, totalCount] = await Promise.all([
    prisma.backupDevice.findMany({
      where: whereCondition,
      include: {
        brand: true,
        user: true,
        jobs: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: skip,
      take: pageSize,
    }),
    prisma.backupDevice.count({ where: whereCondition }),
  ]);

  const totalPages = Math.ceil(totalCount / pageSize);

  async function deleteBackup(formData: FormData) {
    'use server';
    const id = formData.get('id') as string;
    if (!id) return;

    try {
      await prisma.job.updateMany({
        where: { backupDeviceId: id },
        data: { backupDeviceId: null },
      });

      await prisma.backupDevice.delete({
        where: { id },
      });

      revalidatePath('/dashboard/inventory/backups');
      revalidatePath('/dashboard/inventory/withdraws');
    } catch (error) {
      console.error('Failed to delete backup device:', error);
    }
  }

  return (
    <div className="py-2 px-0 sm:px-6 w-full space-y-4 md:space-y-6">
      <BackupHeaderClient />

      <BackupFilterForm allBrands={allBrands} />

      <BackupListClient
        backups={backups}
        query={query}
        status={status}
        category={category}
        brand={brand}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        deleteBackupAction={deleteBackup}
      />
    </div>
  );
}