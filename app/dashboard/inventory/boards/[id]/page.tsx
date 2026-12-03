import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import SparePartDetailClient from './SparePartDetailClient';

export default async function SparePartDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ success?: string; stockSuccess?: string; edit?: string }>;
}) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const id = resolvedParams.id;
  const isSuccess = resolvedSearchParams?.success === 'true';
  const isStockSuccess = resolvedSearchParams?.stockSuccess === 'true';
  const isEditing = resolvedSearchParams?.edit === 'true';

  const session = await getServerSession();
  const currentUserEmail = session?.user?.email;

  const currentUser = currentUserEmail
    ? await prisma.user.findUnique({ where: { email: currentUserEmail } })
    : null;

  const isAdmin = currentUser?.role === 'ADMIN';

  const part = await prisma.sparePart.findUnique({
    where: { id },
  });

  if (!part) {
    notFound();
  }

  let boardTypesFromDb: any[] = [];
  try {
    if ((prisma as any).standardBoardType) {
      boardTypesFromDb = await (prisma as any).standardBoardType.findMany({
        orderBy: { name: 'asc' },
      });
    } else if ((prisma as any).boardType) {
      boardTypesFromDb = await (prisma as any).boardType.findMany({
        orderBy: { name: 'asc' },
      });
    }
  } catch {
    boardTypesFromDb = [];
  }

  const logs = isAdmin
    ? await prisma.stockLog.findMany({
        where: { sparePartId: id },
        orderBy: { createdAt: 'desc' },
        take: 10,
      })
    : [];

  async function updateSparePart(formData: FormData) {
    'use server';
    const sessionCheck = await getServerSession();
    const userCheck = sessionCheck?.user?.email
      ? await prisma.user.findUnique({ where: { email: sessionCheck.user.email } })
      : null;

    if (userCheck?.role !== 'ADMIN') return;

    const name = formData.get('name') as string;
    const boardModelCode = formData.get('boardModelCode') as string;
    const category = formData.get('category') as string;
    const version = formData.get('version') as string;

    let boardType = formData.get('boardType') as string;
    const customBoardType = formData.get('customBoardType') as string;
    if (boardType === 'OTHER' && customBoardType) {
      boardType = customBoardType.trim();
    } else if (boardType === '' || boardType === '-- เลือกประเภทบอร์ดมาตรฐาน --') {
      boardType = '';
    }

    const model = formData.get('model') as string;
    const location = formData.get('location') as string;
    const minQuantity = parseInt(formData.get('minQuantity') as string) || 0;

    if (!name) return;

    try {
      await prisma.sparePart.update({
        where: { id },
        data: {
          name,
          boardModelCode,
          category,
          boardType,
          version,
          model,
          location,
          minQuantity,
        },
      });

      revalidatePath(`/dashboard/inventory/boards/${id}`);
      revalidatePath('/dashboard/inventory/boards');
    } catch (error) {
      console.error('Failed to update spare part:', error);
    }

    redirect(`/dashboard/inventory/boards/${id}?success=true`);
  }

  async function adjustStock(formData: FormData) {
    'use server';
    const sessionCheck = await getServerSession();
    const userCheck = sessionCheck?.user?.email
      ? await prisma.user.findUnique({ where: { email: sessionCheck.user.email } })
      : null;

    if (userCheck?.role !== 'ADMIN') return;

    const actionType = formData.get('actionType') as 'ADD' | 'DEDUCT';
    const amount = parseInt(formData.get('amount') as string) || 0;
    const note = formData.get('note') as string;

    if (amount <= 0) return;

    const currentPart = await prisma.sparePart.findUnique({ where: { id } });
    if (!currentPart) return;

    const quantityChange = actionType === 'ADD' ? amount : -amount;
    const newStock = currentPart.stock + quantityChange;

    if (newStock < 0) {
      return;
    }

    try {
      await prisma.$transaction([
        prisma.sparePart.update({
          where: { id },
          data: { stock: newStock },
        }),
        prisma.stockLog.create({
          data: {
            sparePartId: id,
            type: actionType === 'ADD' ? 'RESTOCK' : 'ADJUST_OUT',
            quantity: quantityChange,
            note: note ? `[Admin ปรับสต็อก] ${note}` : '[Admin ปรับสต็อกโดยตรง]',
          },
        }),
      ]);

      revalidatePath(`/dashboard/inventory/boards/${id}`);
      revalidatePath('/dashboard/inventory/boards');
    } catch (error) {
      console.error('Failed to adjust stock:', error);
    }

    redirect(`/dashboard/inventory/boards/${id}?stockSuccess=true`);
  }

  return (
    <SparePartDetailClient
      part={part}
      logs={logs}
      boardTypesFromDb={boardTypesFromDb}
      isAdmin={isAdmin}
      isEditing={isEditing}
      isSuccess={isSuccess}
      isStockSuccess={isStockSuccess}
      updateSparePartAction={updateSparePart}
      adjustStockAction={adjustStock}
    />
  );
}