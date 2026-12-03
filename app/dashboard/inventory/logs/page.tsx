import { prisma } from '@/lib/prisma';
import InventoryLogsClient from './InventoryLogsClient';

export const dynamic = 'force-dynamic';

interface SearchParams {
  search?: string;
  type?: string;
  page?: string;
}

export default async function InventoryLogsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const searchQuery = (params.search || '').trim();
  const selectedType = params.type || 'ALL';
  const page = Number(params.page) || 1;
  const limit = 10;

  const allLogs = await prisma.stockLog.findMany({
    include: {
      sparePart: true,
      user: true,
      job: {
        include: {
          backupDevice: true,
        },
      },
      images: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <InventoryLogsClient
      allLogs={allLogs}
      initialSearch={searchQuery}
      initialType={selectedType}
      page={page}
      limit={limit}
    />
  );
}