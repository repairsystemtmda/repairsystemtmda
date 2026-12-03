import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import BackupSwapModal from './_components/BackupSwapModal';
import { type StandardFlowJobState } from './_components/StandardFlowController';
import JobDetailActionsClient from './_components/JobDetailActionsClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const COMPLETED_STATUSES = [
  'SWAPPED_PERMANENT',
  'RETURNED_CUSTOMER_PICKUP',
  'RETURNED_SHIPPED',
  'RETURN_BACKUP_AND_DELIVER',
  'COMPLETED',
  'COMPLETED_BY_DEYE',
  '10',
  '11',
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

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ success?: string; showSwapModal?: string }>;
}

export default async function JobDetailPage({ params, searchParams }: PageProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const id = resolvedParams.id;
  const isSuccess = resolvedSearchParams?.success === 'true';
  const showSwapModal = resolvedSearchParams?.showSwapModal === 'true';

  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      brand: true,
      backupDevice: true,
      user: true,
      images: true,
      stockLogs: {
        include: {
          sparePart: true,
          images: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!job) {
    notFound();
  }

  const backupDevices = await prisma.backupDevice.findMany({
    where: {
      OR: [{ status: 'AVAILABLE' }, { id: job.backupDeviceId || '' }],
    },
    orderBy: { serialNumber: 'asc' },
  });

  const brands = await prisma.brand.findMany({
    orderBy: { name: 'asc' },
  });

  const brandName = job.brand?.name || '';
  const isDeyeOrTmda = brandName === 'Deye' || brandName === 'TMDA';
  const usesStandardFlow = isStandardMultiCategoryFlow(job.category, brandName);

  const hasSpareParts = Boolean(job.stockLogs && job.stockLogs.length > 0);
  const isReadyForDelivery = job.status === 'COMPLETED' || job.status === 'COMPLETED_BY_DEYE';
  const isFinalClosed = COMPLETED_STATUSES.includes(job.status);

  const initialFlowState: StandardFlowJobState = {
    id: job.id,
    status: job.status,
    category: job.category || '',
    brandName,
    serialNumber: job.serialNumber || '',
    newSerialNumber: (job as any).newSerialNumber || '',
    repairNote: (job as any).repairNote || '',
    completionOption: (job as any).completionOption || '',
    trackingNumber: (job as any).trackingNumber || '',
    closedAt: job.closedAt ? job.closedAt.toISOString() : null,
  };

  async function quickUpdateStatus(newStatus: string) {
    'use server';
    try {
      const currentJob = await prisma.job.findUnique({
        where: { id },
        include: { stockLogs: true, backupDevice: true, images: true, user: true, brand: true },
      });

      if (!currentJob) return;

      const usesFlow = isStandardMultiCategoryFlow(currentJob.category, currentJob.brand?.name);
      const isFinishedStatus = COMPLETED_STATUSES.includes(newStatus);
      if (
        !usesFlow &&
        isFinishedStatus &&
        (!currentJob.stockLogs || currentJob.stockLogs.length === 0)
      ) {
        console.error('Cannot update status without spare parts log.');
        return;
      }

      const finalReceiverName = currentJob.user?.name || 'adminTMDA';
      const validUserId = currentJob.userId || null;
      const isPermanentSwapStatus = newStatus === 'SWAPPED_PERMANENT';

      await prisma.$transaction(async (tx) => {
        await tx.job.update({
          where: { id },
          data: {
            status: newStatus,
            closedAt: isFinishedStatus ? new Date() : null,
          },
        });

        if (
          (newStatus === 'RETURNED_CUSTOMER_PICKUP' ||
            newStatus === 'RETURNED_SHIPPED' ||
            newStatus === 'RETURN_BACKUP_AND_DELIVER' ||
            newStatus === '10' ||
            newStatus === '11') &&
          currentJob.backupDeviceId
        ) {
          await tx.backupDevice.update({
            where: { id: currentJob.backupDeviceId },
            data: {
              status: 'AVAILABLE',
              customerName: null,
              phone: null,
            },
          });
        }

        if (isPermanentSwapStatus && currentJob.backupDeviceId) {
          await tx.backupDevice.update({
            where: { id: currentJob.backupDeviceId },
            data: {
              status: 'SWAPPED_PERMANENT',
              customerName: currentJob.customerName || null,
              phone: currentJob.phone || null,
              receiverName: finalReceiverName,
              userId: validUserId,
              receiverId: validUserId,
            },
          });

          let formattedCategory = currentJob.category || 'อินเวอร์เตอร์';
          if (
            formattedCategory === 'INVERTER' ||
            formattedCategory === 'Inv' ||
            formattedCategory.toLowerCase() === 'inverter'
          ) {
            formattedCategory = 'อินเวอร์เตอร์';
          }

          const primaryImage =
            currentJob.images.find(
              (img) => !img.stockLogId && (img.type === 'NAMEPLATE' || img.type === 'nameplate')
            )?.url || null;

          const newCustomerBackupDevice = await tx.backupDevice.create({
            data: {
              status: 'AVAILABLE',
              category: formattedCategory,
              model: currentJob.model || '',
              brandId: currentJob.brandId || null,
              serialNumber: currentJob.serialNumber || `CUST-${Date.now()}`,
              productNo: (currentJob as any).productNo || null,
              customerName: null,
              phone: null,
              receiverName: finalReceiverName,
              userId: validUserId,
              receiverId: validUserId,
              imageUrl: primaryImage,
              hasBox: currentJob.hasBox || false,
              hasWifiDongle: currentJob.hasWifiDongle || false,
              wifiDongleSn: (currentJob as any).wifiDongleSn || null,
            },
          });

          await tx.job.update({
            where: { id },
            data: {
              backupDeviceId: newCustomerBackupDevice.id,
            },
          });

          for (const img of currentJob.images) {
            const isNameplate = img.type === 'NAMEPLATE' || img.type === 'nameplate';
            const isStockRelated = Boolean(img.stockLogId) || img.type?.startsWith('STOCK_');

            if (img.url && !isNameplate && !isStockRelated) {
              const existingImg = await tx.backupDeviceImage.findFirst({
                where: { backupDeviceId: newCustomerBackupDevice.id, url: img.url },
              });
              if (!existingImg) {
                await tx.backupDeviceImage.create({
                  data: {
                    url: img.url,
                    type: 'CONDITION',
                    backupDeviceId: newCustomerBackupDevice.id,
                  },
                });
              }
            }
          }
        }
      });

      revalidatePath(`/dashboard/jobs/${id}`);
      revalidatePath('/dashboard/jobs');
      revalidatePath('/dashboard/inventory/backups');
      if (currentJob.backupDeviceId) {
        revalidatePath(`/dashboard/inventory/backups/${currentJob.backupDeviceId}`);
      }
    } catch (error) {
      console.error('Failed to quick update status:', error);
    }
  }

  async function assignBackupDeviceAndSwap(formData: FormData) {
    'use server';
    const backupDeviceId = formData.get('backupDeviceId') as string;
    if (!backupDeviceId) return;

    try {
      const currentJob = await prisma.job.findUnique({
        where: { id },
      });

      if (!currentJob) return;

      await prisma.$transaction(async (tx) => {
        if (currentJob.backupDeviceId && currentJob.backupDeviceId !== backupDeviceId) {
          await tx.backupDevice.update({
            where: { id: currentJob.backupDeviceId },
            data: {
              status: 'AVAILABLE',
              customerName: null,
              phone: null,
            },
          });
        }

        await tx.backupDevice.update({
          where: { id: backupDeviceId },
          data: {
            status: 'IN_USE',
            customerName: currentJob.customerName || null,
            phone: currentJob.phone || null,
          },
        });

        await tx.job.update({
          where: { id },
          data: {
            backupDeviceId,
            status: 'SWAPPED_BACKUP_DEVICE',
          },
        });
      });

      revalidatePath(`/dashboard/jobs/${id}`);
      revalidatePath('/dashboard/jobs');
      revalidatePath('/dashboard/inventory/backups');
      revalidatePath(`/dashboard/inventory/backups/${backupDeviceId}`);
    } catch (error) {
      console.error('Failed to assign backup device:', error);
    }

    redirect(`/dashboard/jobs/${id}?success=true`);
  }

  async function updateJob(formData: FormData) {
    'use server';
    const jobId = (formData.get('jobId') as string) || id;
    const status = formData.get('status') as string;
    const category = formData.get('category') as string;
    const brandId = formData.get('brandId') as string;
    const model = formData.get('model') as string;
    const serialNumber = formData.get('serialNumber') as string;
    const productNo = formData.get('productNo') as string;
    const customerName = formData.get('customerName') as string;
    const phone = formData.get('phone') as string;
    const note = formData.get('note') as string;
    const backupDeviceId = formData.get('backupDeviceId') as string;
    const wifiDongleSn = formData.get('wifiDongleSn') as string;

    const hasBox =
      formData.get('hasBox') === 'on' ||
      formData.get('hasBox') === 'true' ||
      formData.get('hasBox') === 'yes';
    const hasWifiDongle =
      formData.get('hasWifiDongle') === 'on' ||
      formData.get('hasWifiDongle') === 'true' ||
      formData.get('hasWifiDongle') === 'yes';

    const deletedImageIdsJson = formData.get('deletedImageIds') as string;
    const uploadedNameplateUrl = String(formData.get('uploadedNameplateUrl') || '').trim();
    const uploadedImagesJson = String(formData.get('uploadedImagesJson') || '').trim();

    try {
      const currentJob = await prisma.job.findUnique({
        where: { id: jobId },
        include: { stockLogs: true, images: true, user: true, brand: true },
      });

      if (!currentJob) return;

      const hasBrandIdField = formData.has('brandId');
      const rawBrandId = formData.get('brandId');
      const normalizedBrandId =
        rawBrandId === null || rawBrandId === undefined
          ? currentJob.brandId
          : String(rawBrandId).trim() === ''
            ? currentJob.brandId
            : String(rawBrandId);
      const effectiveBrandId = hasBrandIdField ? normalizedBrandId : currentJob.brandId;

      const usesFlow = isStandardMultiCategoryFlow(
        category || currentJob.category,
        currentJob.brand?.name
      );
      const isFinishedStatus = COMPLETED_STATUSES.includes(status);
      if (
        !usesFlow &&
        isFinishedStatus &&
        (!currentJob.stockLogs || currentJob.stockLogs.length === 0)
      ) {
        console.error('Cannot update job to finished status without spare parts log.');
        return;
      }

      const isReturnedStatus =
        status === 'RETURNED_CUSTOMER_PICKUP' ||
        status === 'RETURNED_SHIPPED' ||
        status === 'RETURN_BACKUP_AND_DELIVER' ||
        status === '10' ||
        status === '11';
      const isPermanentSwapStatus = status === 'SWAPPED_PERMANENT';
      const nextCustomerName = customerName || currentJob.customerName || null;
      const nextPhone = phone || currentJob.phone || null;

      await prisma.$transaction(async (tx) => {
        if (currentJob.backupDeviceId && currentJob.backupDeviceId !== backupDeviceId) {
          await tx.backupDevice.update({
            where: { id: currentJob.backupDeviceId },
            data: {
              status: 'AVAILABLE',
              customerName: null,
              phone: null,
            },
          });
        }

        if (backupDeviceId) {
          if (isPermanentSwapStatus) {
            const finalReceiverName = currentJob.user?.name || 'adminTMDA';
            const validUserId = currentJob.userId || null;

            await tx.backupDevice.update({
              where: { id: backupDeviceId },
              data: {
                status: 'SWAPPED_PERMANENT',
                customerName: nextCustomerName,
                phone: nextPhone,
                receiverName: finalReceiverName,
                userId: validUserId,
                receiverId: validUserId,
              },
            });

            if (serialNumber) {
              const formattedCategory = category || 'อินเวอร์เตอร์';
              const primaryImage =
                currentJob.images.find(
                  (img) => !img.stockLogId && (img.type === 'NAMEPLATE' || img.type === 'nameplate')
                )?.url || null;

              const newCustomerBackupDevice = await tx.backupDevice.create({
                data: {
                  model: model || 'Unknown Model',
                  serialNumber: serialNumber,
                  category: formattedCategory,
                  brandId: effectiveBrandId || null,
                  status: 'AVAILABLE',
                  imageUrl: primaryImage,
                  receiverName: finalReceiverName,
                  userId: validUserId,
                  receiverId: validUserId,
                  hasBox: Boolean(hasBox),
                  hasWifiDongle: Boolean(hasWifiDongle),
                  wifiDongleSn: wifiDongleSn || null,
                },
              });

              await tx.job.update({
                where: { id: jobId },
                data: {
                  backupDeviceId: newCustomerBackupDevice.id,
                },
              });
            }
          } else if (isReturnedStatus) {
            await tx.backupDevice.update({
              where: { id: backupDeviceId },
              data: {
                status: 'AVAILABLE',
                customerName: null,
                phone: null,
              },
            });
          } else {
            await tx.backupDevice.update({
              where: { id: backupDeviceId },
              data: {
                status: 'IN_USE',
                customerName: nextCustomerName,
                phone: nextPhone,
              },
            });
          }
        }
      });

      if (deletedImageIdsJson && deletedImageIdsJson.trim() !== '') {
        try {
          const deletedIds: string[] = JSON.parse(deletedImageIdsJson);
          if (Array.isArray(deletedIds) && deletedIds.length > 0) {
            await prisma.jobImage.deleteMany({
              where: {
                id: { in: deletedIds },
                jobId: jobId,
              },
            });
          }
        } catch (e) {
          console.error('Failed to parse deletedImageIds:', e);
        }
      }

      if (uploadedNameplateUrl) {
        await prisma.jobImage.deleteMany({
          where: {
            jobId: jobId,
            type: { in: ['NAMEPLATE', 'nameplate'] },
          },
        });

        await prisma.jobImage.create({
          data: {
            url: uploadedNameplateUrl,
            type: 'NAMEPLATE',
            jobId: jobId,
          },
        });
      }

      if (uploadedImagesJson) {
        try {
          const parsedImgs: Array<{ url: string; type?: string; stockLogId?: string | null }> =
            JSON.parse(uploadedImagesJson);
          if (Array.isArray(parsedImgs)) {
            for (const item of parsedImgs) {
              if (item?.url) {
                await prisma.jobImage.create({
                  data: {
                    url: item.url,
                    type: item.type || 'OTHER',
                    jobId: jobId,
                    stockLogId: item.stockLogId || null,
                  },
                });
              }
            }
          }
        } catch (e) {
          console.error('Failed to parse uploadedImagesJson:', e);
        }
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
      const supabaseKey =
        process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
      const supabase = createClient(supabaseUrl, supabaseKey);
      const bucketName = 'repair-images';

      const saveFileAndGetUrl = async (file: File, prefix: string): Promise<string | null> => {
        if (!file || file.size === 0) return null;
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const safeName = (file.name || 'image').replace(/[^a-zA-Z0-9._-]/g, '_');
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const filePath = `repairs/jobs/${jobId}/${prefix}-${uniqueSuffix}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from(bucketName)
          .upload(filePath, buffer, {
            contentType: file.type || 'image/jpeg',
            upsert: false,
          });

        if (uploadError) {
          console.error('Failed to upload file to Supabase:', uploadError);
          throw uploadError;
        }

        const { data: publicUrlData } = supabase.storage.from(bucketName).getPublicUrl(filePath);

        return publicUrlData?.publicUrl || null;
      };

      const nameplateFile = formData.get('nameplateImages') as File;
      if (
        !uploadedNameplateUrl &&
        nameplateFile &&
        nameplateFile instanceof File &&
        nameplateFile.size > 0
      ) {
        const url = await saveFileAndGetUrl(nameplateFile, 'nameplate');
        if (url) {
          await prisma.jobImage.deleteMany({
            where: {
              jobId: jobId,
              type: { in: ['NAMEPLATE', 'nameplate'] },
            },
          });

          await prisma.jobImage.create({
            data: {
              url,
              type: 'NAMEPLATE',
              jobId: jobId,
            },
          });
        }
      }

      if (!uploadedImagesJson) {
        for (const [key, value] of formData.entries()) {
          if (value instanceof File && value.size > 0) {
            if (key.includes('nameplateImages') || key.toLowerCase().includes('nameplate')) {
              continue;
            }

            let imageType = 'OTHER';
            let stockLogId: string | null = null;
            let prefix = 'other';

            if (key.includes('otherImages')) {
              imageType = 'OTHER';
              prefix = 'other';
            } else if (key.includes('fullBoardImages_')) {
              imageType = 'FULL_BOARD';
              stockLogId = key.replace('fullBoardImages_', '');
              prefix = 'full-board';
            } else if (key.includes('qrCodeImages_')) {
              imageType = 'QR_CODE';
              stockLogId = key.replace('qrCodeImages_', '');
              prefix = 'qr-code';
            }

            const url = await saveFileAndGetUrl(value, prefix);
            if (url) {
              await prisma.jobImage.create({
                data: {
                  url,
                  type: imageType,
                  jobId: jobId,
                  stockLogId: stockLogId,
                },
              });
            }
          }
        }
      }

      await prisma.job.update({
        where: { id: jobId },
        data: {
          status,
          category,
          model,
          serialNumber,
          productNo,
          customerName,
          phone,
          note,
          wifiDongleSn,
          hasBox: Boolean(hasBox),
          hasWifiDongle: Boolean(hasWifiDongle),
          brandId: effectiveBrandId,
          backupDeviceId: backupDeviceId === '' ? null : backupDeviceId,
          closedAt: COMPLETED_STATUSES.includes(status) ? new Date() : null,
        },
      });

      revalidatePath(`/dashboard/jobs/${jobId}`);
      revalidatePath('/dashboard/jobs');
      revalidatePath('/dashboard/inventory/backups');
      if (backupDeviceId) {
        revalidatePath(`/dashboard/inventory/backups/${backupDeviceId}`);
      }
    } catch (error) {
      console.error('Failed to update job:', error);
    }

    redirect(`/dashboard/jobs/${jobId}?success=true`);
  }

  const diagnoseAction = async () => {
    'use server';
    await quickUpdateStatus('DIAGNOSE');
  };
  const waitingApprovalAction = async () => {
    'use server';
    await quickUpdateStatus('WAITING_FOR_APPROVAL');
  };
  const startRepairAction = async () => {
    'use server';
    await quickUpdateStatus('IN_REPAIR');
  };
  const completeJobAction = async () => {
    'use server';
    await quickUpdateStatus('COMPLETED');
  };
  const waitingDeyeSendAction = async () => {
    'use server';
    await quickUpdateStatus('WAITING_DEYE_SEND');
  };
  const sentToDeyeAction = async () => {
    'use server';
    await quickUpdateStatus('SENT_TO_DEYE');
  };
  const completedByDeyeAction = async () => {
    'use server';
    await quickUpdateStatus('COMPLETED_BY_DEYE');
  };
  const swapPermanentAction = async () => {
    'use server';
    await quickUpdateStatus('SWAPPED_PERMANENT');
  };
  const returnBackupAndDeliverAction = async () => {
    'use server';
    await quickUpdateStatus('RETURN_BACKUP_AND_DELIVER');
  };
  const returnedCustomerPickupAction = async () => {
    'use server';
    await quickUpdateStatus('RETURNED_CUSTOMER_PICKUP');
  };
  const returnedShippedAction = async () => {
    'use server';
    await quickUpdateStatus('RETURNED_SHIPPED');
  };
  const cancelJobAction = async () => {
    'use server';
    await quickUpdateStatus('CANCELLED');
  };

  return (
    <JobDetailActionsClient
      job={{
        id: job.id,
        jobNo: job.jobNo,
        status: job.status,
        category: job.category,
        model: job.model,
        serialNumber: job.serialNumber,
        productNo: (job as any).productNo ?? null,
        customerName: job.customerName,
        phone: job.phone,
        note: job.note,
        wifiDongleSn: (job as any).wifiDongleSn ?? null,
        hasBox: Boolean(job.hasBox),
        hasWifiDongle: Boolean(job.hasWifiDongle),
        brandId: job.brandId,
        brand: job.brand ? { id: job.brand.id, name: job.brand.name } : null,
        user: job.user
          ? { name: job.user.name, username: job.user.username, email: job.user.email }
          : null,
        images: job.images || [],
        stockLogs: (job.stockLogs || []).map((log: any) => ({
          ...log,
          createdAt: log.createdAt ? log.createdAt.toISOString() : null,
        })),
        createdAt: job.createdAt.toISOString(),
        closedAt: job.closedAt ? job.closedAt.toISOString() : null,
        backupDeviceId: job.backupDeviceId,
        brandName,
      }}
      brands={brands}
      backupDevices={backupDevices}
      isSuccess={isSuccess}
      isDeyeOrTmda={isDeyeOrTmda}
      usesStandardFlow={usesStandardFlow}
      hasSpareParts={hasSpareParts}
      isReadyForDelivery={isReadyForDelivery}
      isFinalClosed={isFinalClosed}
      initialFlowState={initialFlowState}
      actions={{
        diagnoseAction,
        waitingApprovalAction,
        startRepairAction,
        completeJobAction,
        waitingDeyeSendAction,
        sentToDeyeAction,
        completedByDeyeAction,
        swapPermanentAction,
        returnBackupAndDeliverAction,
        returnedCustomerPickupAction,
        returnedShippedAction,
        cancelJobAction,
      }}
      updateJobAction={updateJob}
      swapModal={
        showSwapModal ? (
          <BackupSwapModal
            jobId={id}
            defaultBackupDeviceId={job.backupDeviceId}
            backupDevices={backupDevices}
            assignAction={assignBackupDeviceAndSwap}
          />
        ) : null
      }
    />
  );
}
