import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import InventoryClient from './_components/InventoryClient';

export const dynamic = 'force-dynamic';

const STANDARD_BOARD_TYPES = [
  'MAIN_BOARD',
  'AC_BOARD',
  'POWER_BOARD',
  'IGBT_BOARD',
  'CONTROL_BOARD',
  'LCD_BOARD',
  'COMMUNICATION_BOARD',
  'FILTER_BOARD',
  'RELAY_BOARD',
  'CAPACITOR_BOARD',
  'WIFI_BOARD',
  'INV_BOARD',
  'IND_BOARD',
  'GEN_BOARD',
  'PID_BOARD',
  'PV_BOARD',
  'ARC_BOARD',
  'BMS',
];

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    query?: string;
    category?: string;
    boardType?: string;
    filter?: string;
    page?: string;
  }>;
}) {
  const resolvedSearchParams = await searchParams;
  const query = resolvedSearchParams?.query || '';
  const category = resolvedSearchParams?.category || '';
  const boardType = resolvedSearchParams?.boardType || '';
  const filter = resolvedSearchParams?.filter || '';
  const page = Number(resolvedSearchParams?.page) || 1;
  const limit = 10;
  const skip = (page - 1) * limit;

  const session = await getServerSession(authOptions);
  const currentUserEmail = session?.user?.email;
  const currentUser = currentUserEmail
    ? await prisma.user.findUnique({ where: { email: currentUserEmail } })
    : null;

  const isAdmin = currentUser?.role === 'ADMIN';

  const allPartsForCount = await prisma.sparePart.findMany({
    select: { stock: true, minQuantity: true },
  });
  const lowStockTotal = allPartsForCount.filter((part) => part.stock <= part.minQuantity).length;

  let boardTypeCondition = {};
  if (boardType === 'OTHER') {
    boardTypeCondition = {
      boardType: {
        notIn: STANDARD_BOARD_TYPES,
      },
    };
  } else if (boardType) {
    boardTypeCondition = { boardType: boardType };
  }

  const whereCondition: any = {
    AND: [
      query
        ? {
            OR: [
              { name: { contains: query } },
              { boardModelCode: { contains: query } },
              { model: { contains: query } },
              { qrModelCode: { contains: query } },
            ],
          }
        : {},
      category ? { category: category } : {},
      boardTypeCondition,
    ],
  };

  let spareParts: any[] = [];
  let totalItems = 0;

  if (filter === 'low' && isAdmin) {
    const allFiltered = await prisma.sparePart.findMany({
      where: whereCondition,
      orderBy: { createdAt: 'desc' },
    });
    const lowStockParts = allFiltered.filter((part) => part.stock <= part.minQuantity);
    totalItems = lowStockParts.length;
    spareParts = lowStockParts.slice(skip, skip + limit);
  } else {
    const [fetchedParts, countResult] = await Promise.all([
      prisma.sparePart.findMany({
        where: whereCondition,
        orderBy: { createdAt: 'desc' },
        skip: skip,
        take: limit,
      }),
      prisma.sparePart.count({ where: whereCondition }),
    ]);
    spareParts = fetchedParts;
    totalItems = countResult;
  }

  const rawAllSpareParts = await prisma.sparePart.findMany({
    select: {
      id: true,
      name: true,
      boardModelCode: true,
      qrModelCode: true,
      category: true,
      boardType: true,
      version: true,
      model: true,
      location: true,
      stock: true,
      minQuantity: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const allSpareParts =
    filter === 'low' && isAdmin
      ? rawAllSpareParts.filter((part) => part.stock <= part.minQuantity)
      : rawAllSpareParts;

  const totalPages = Math.ceil(totalItems / limit) || 1;

  async function deleteSparePart(formData: FormData) {
    'use server';
    const sessionCheck = await getServerSession(authOptions);
    const userCheck = sessionCheck?.user?.email
      ? await prisma.user.findUnique({ where: { email: sessionCheck.user.email } })
      : null;

    if (userCheck?.role !== 'ADMIN') return;

    const id = formData.get('id') as string;
    if (!id) return;

    try {
      await prisma.stockLog.deleteMany({
        where: { sparePartId: id },
      });

      await prisma.sparePart.delete({
        where: { id },
      });

      revalidatePath('/dashboard/inventory/boards');
    } catch (error) {
      console.error('Failed to delete spare part:', error);
    }
  }

  return (
    <InventoryClient
      spareParts={spareParts}
      allSpareParts={allSpareParts}
      isAdmin={isAdmin}
      lowStockTotal={lowStockTotal}
      query={query}
      category={category}
      boardType={boardType}
      filter={filter}
      page={page}
      totalPages={totalPages}
      totalItems={totalItems}
      deleteSparePartAction={deleteSparePart}
    />
  );
}