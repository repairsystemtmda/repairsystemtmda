import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

const CHANNEL_SECRET = process.env.LINE_CHANNEL_SECRET || '';
const CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN || '';

const PENDING_VIDEO_TTL_MS = 5 * 60 * 1000; // อายุรอข้อความตามหลัง 5 นาที

interface PendingVideoEntry {
  testVideoId: string;
  filePath: string;
  uploadDir: string;
  yearStr: string;
  monthStr: string;
  dayStr: string;
  dateTimeCode: string;
  bangkokDateKey: string; // YYYY-MM-DD (เวลาไทย)
  createdAt: number;
  sourceId: string;
  isGroup: boolean;
}

// ใช้เก็บข้อความล่าสุดที่ User พิมพ์มาก่อนส่งวิดีโอ (Key: userId, Value: textMessage)
const userLastMessage = new Map<string, string>();

// ใช้เก็บรายการคลิปวิดีโอที่รอข้อความตามหลังภายใน 5 นาที (Key: userId, Value: PendingVideoEntry[])
const pendingVideos = new Map<string, PendingVideoEntry[]>();

function getBangkokDateParts(date: Date = new Date()) {
  const bangkokNow = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Bangkok' }));
  const yearStr = bangkokNow.getFullYear().toString();
  const monthStr = (bangkokNow.getMonth() + 1).toString().padStart(2, '0');
  const dayStr = bangkokNow.getDate().toString().padStart(2, '0');
  const timeStr = [
    bangkokNow.getHours().toString().padStart(2, '0'),
    bangkokNow.getMinutes().toString().padStart(2, '0'),
    bangkokNow.getSeconds().toString().padStart(2, '0'),
  ].join('');

  return {
    yearStr,
    monthStr,
    dayStr,
    dateStr: `${yearStr}${monthStr}${dayStr}`,
    bangkokDateKey: `${yearStr}-${monthStr}-${dayStr}`,
    timeStr,
    dateTimeCode: `${yearStr}${monthStr}${dayStr}_${timeStr}`,
  };
}

// ล้างรายการคลิปที่เกิน 5 นาที หรือข้ามวันแล้วทิ้ง (คงชื่อไฟล์เดิมไว้)
function cleanupExpiredPendingVideos(userId: string, nowMs: number, todayDateKey: string): PendingVideoEntry[] {
  const list = pendingVideos.get(userId) || [];
  const validList = list.filter((item) => {
    const within5Mins = nowMs - item.createdAt <= PENDING_VIDEO_TTL_MS;
    const isSameDay = item.bangkokDateKey === todayDateKey;
    return within5Mins && isSameDay;
  });

  if (validList.length > 0) {
    pendingVideos.set(userId, validList);
  } else {
    pendingVideos.delete(userId);
  }

  return validList;
}

function parseVideoNamingFromText(rawText: string) {
  const snMatch = rawText.match(/(?:sn[-:\s]*)?(\d{4})/i);
  const serial4Digits = snMatch ? snMatch[1] : 'NoSN';
  const safeTextInfo = rawText
    .replace(/[\/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, '_');

  return { serial4Digits, safeTextInfo };
}

function verifySignature(body: string, signature: string): boolean {
  const hash = crypto
    .createHmac('sha256', CHANNEL_SECRET)
    .update(body)
    .digest('base64');
  return hash === signature;
}

// ฟังก์ชันช่วยส่งข้อความ LINE (รองรับทั้ง Reply และ Push เข้ากลุ่ม)
async function sendLineMessage(replyTokenOrTo: string, text: string, isGroup: boolean = false, sourceId?: string) {
  const url = isGroup
    ? 'https://api.line.me/v2/bot/message/push'
    : 'https://api.line.me/v2/bot/message/reply';

  const body = isGroup ? {
    to: sourceId,
    messages: [{ type: 'text', text: text }]
  } : {
    replyToken: replyTokenOrTo,
    messages: [{ type: 'text', text: text }]
  };

  await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
    },
    body: JSON.stringify(body),
  });
}

// ฟังก์ชันตรวจสอบสถานะการเบิกอะไหล่จากเลข SN 4 ตัวท้าย และแจ้งเตือนผ่าน LINE
async function checkSparePartsAndAlert(
  serial4Digits: string,
  replyToken: string,
  isGroup: boolean,
  sourceId: string
) {
  if (serial4Digits === 'NoSN') return;

  const setting = await prisma.systemSetting.findUnique({
    where: { id: 'default' },
  });
  const isAlertEnabled = setting ? setting.lineOaAlertEnabled : true;

  if (!isAlertEnabled) {
    console.log(`🔕 ข้ามการส่งข้อความแจ้งเตือน เนื่องจากฟังก์ชันแจ้งเตือนถูกปิดใช้งานในตั้งค่าระบบ`);
    return;
  }

  const targetJob = await prisma.job.findFirst({
    where: {
      serialNumber: {
        endsWith: serial4Digits,
      },
    },
    include: {
      stockLogs: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  // ถ้าเจอใบงาน แต่ยังไม่มีประวัติการเบิกอะไหล่ ส่ง LINE เตือน (ข้อความแบบสั้นกระชับตามต้องการ)
  if (targetJob && (!targetJob.stockLogs || targetJob.stockLogs.length === 0)) {
    const warningText = `⚠️ [Alert] แจ้งเตือนเบิกอะไหล่ SN: [${serial4Digits}] ยังไม่ได้ทำรายการเบิกอะไหล่ (Spare Parts Not Issued) กรุณาตรวจสอบครับ`;
    await sendLineMessage(replyToken, warningText, isGroup, sourceId);
  }
}

export async function POST(req: NextRequest) {
  try {
    const signature = req.headers.get('x-line-signature');
    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
    }

    const bodyText = await req.text();

    if (!verifySignature(bodyText, signature)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const body = JSON.parse(bodyText);
    const events = body.events;

    for (const event of events) {
      if (event.type === 'message') {
        const userId = event.source.userId;
        const messageType = event.message.type;

        // 1. กรณีช่างพิมพ์ข้อความเข้ามา
        if (messageType === 'text') {
          const textMessage = event.message.text.trim();
          console.log(`ได้รับข้อความจาก ${userId}: ${textMessage}`);

          const nowMs = Date.now();
          const { bangkokDateKey } = getBangkokDateParts(new Date(nowMs));

          // ล้างคลิปที่หมดอายุเกิน 5 นาที หรือข้ามวันแล้วทิ้งก่อนตรวจสอบ
          const validPendingList = cleanupExpiredPendingVideos(userId, nowMs, bangkokDateKey);

          // หากมีคลิปที่รอข้อความตามหลังอยู่ภายใน 5 นาที และเป็นวันเดียวกัน -> จับคู่กับคลิปล่าสุด
          if (validPendingList.length > 0) {
            // ดึงคลิปล่าสุดและนำออกจากรายการรอทันที เพื่อไม่ให้ใช้ซ้ำหรือเปลี่ยนชื่อทับคลิปอื่นผิดตัว
            const latestVideo = validPendingList.pop()!;
            if (validPendingList.length > 0) {
              pendingVideos.set(userId, validPendingList);
            } else {
              pendingVideos.delete(userId);
            }

            const { serial4Digits, safeTextInfo } = parseVideoNamingFromText(textMessage);
            const newFileName = `${safeTextInfo}_${serial4Digits}_${latestVideo.dateTimeCode}.mp4`;
            const newFilePath = path.join(latestVideo.uploadDir, newFileName);
            const newDbVideoPath = `/uploads/videos/${latestVideo.yearStr}/${latestVideo.monthStr}/${latestVideo.dayStr}/${newFileName}`;

            if (fs.existsSync(latestVideo.filePath)) {
              fs.renameSync(latestVideo.filePath, newFilePath);
              console.log(`เปลี่ยนชื่อวิดีโอย้อนหลังสำเร็จ: ${newFilePath}`);

              await prisma.testVideo.update({
                where: { id: latestVideo.testVideoId },
                data: {
                  serialNo: serial4Digits !== 'NoSN' ? serial4Digits : null,
                  videoPath: newDbVideoPath,
                },
              });

              await checkSparePartsAndAlert(
                serial4Digits,
                event.replyToken,
                latestVideo.isGroup,
                latestVideo.sourceId
              );
            } else {
              console.warn(`ไม่พบไฟล์ต้นทางสำหรับเปลี่ยนชื่อ: ${latestVideo.filePath}`);
            }
          } else {
            // ไม่มีคลิปรออยู่ (หรือเกิน 5 นาที / ข้ามวันไปแล้ว) -> เก็บข้อความไว้รอวิดีโอถัดไปตามปกติ
            userLastMessage.set(userId, textMessage);
          }
        }

        // 2. กรณีส่งวิดีโอเข้ามา
        else if (messageType === 'video') {
          // 📌 ตรวจสอบสถานะการตั้งค่าจากฐานข้อมูลว่าอนุญาตให้บันทึกวิดีโอหรือไม่
          const setting = await prisma.systemSetting.findUnique({
            where: { id: 'default' },
          });
          const isSaveVideoEnabled = setting ? setting.lineOaSaveVideo : true;

          if (!isSaveVideoEnabled) {
            console.log(`⏸️ ข้ามการบันทึกวิดีโอ เนื่องจากฟังก์ชันถูกปิดใช้งานในตั้งค่าระบบ`);
            continue;
          }

          const messageId = event.message.id;
          console.log(`ได้รับไฟล์วิดีโอ (Message ID: ${messageId}) จาก ${userId}`);

          // ดึงไฟล์วิดีโอจาก LINE Messaging API
          const videoRes = await fetch(`https://api-data.line.me/v2/bot/message/${messageId}/content`, {
            headers: {
              Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
            },
          });

          if (videoRes.ok) {
            const arrayBuffer = await videoRes.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);

            const now = new Date();
            const nowMs = now.getTime();
            const { yearStr, monthStr, dayStr, bangkokDateKey, dateTimeCode } = getBangkokDateParts(now);

            const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'videos', yearStr, monthStr, dayStr);
            if (!fs.existsSync(uploadDir)) {
              fs.mkdirSync(uploadDir, { recursive: true });
            }

            // ตรวจสอบว่ามีข้อความที่ช่างพิมพ์ไว้ก่อนหน้านี้ในหน่วยความจำหรือไม่
            const existingText = userLastMessage.get(userId);
            const hasTextInMemory = Boolean(existingText && existingText.trim());
            const rawText = hasTextInMemory ? existingText!.trim() : 'UnknownText';

            const { serial4Digits, safeTextInfo } = parseVideoNamingFromText(rawText);

            const fileName = `${safeTextInfo}_${serial4Digits}_${dateTimeCode}.mp4`;
            const filePath = path.join(uploadDir, fileName);

            // บันทึกไฟล์ลงโฟลเดอร์
            fs.writeFileSync(filePath, buffer);

            const dbVideoPath = `/uploads/videos/${yearStr}/${monthStr}/${dayStr}/${fileName}`;
            console.log(`บันทึกวิดีโอสำเร็จที่: ${filePath}`);

            // บันทึกข้อมูลลงตาราง TestVideo ในฐานข้อมูล
            const createdVideo = await prisma.testVideo.create({
              data: {
                messageId: messageId,
                userId: userId,
                serialNo: serial4Digits !== 'NoSN' ? serial4Digits : null,
                videoPath: dbVideoPath,
                jobId: null,
              },
            });

            console.log(`บันทึกข้อมูลลงฐานข้อมูลเรียบร้อยแล้ว`);

            const sourceId = event.source.groupId || event.source.roomId || event.source.userId;
            const isGroup = !!event.source.groupId || !!event.source.roomId;

            if (hasTextInMemory) {
              // กรณีมีข้อความพิมพ์มาก่อนแล้ว -> ตรวจสอบเบิกอะไหล่และล้างข้อความชั่วคราวทันที
              await checkSparePartsAndAlert(serial4Digits, event.replyToken, isGroup, sourceId);
              userLastMessage.delete(userId);
            } else {
              // กรณียังไม่มีข้อความในหน่วยความจำ -> เก็บคลิปเข้าคิวรอข้อความตามหลัง 5 นาที (วันเดียวกัน)
              const validList = cleanupExpiredPendingVideos(userId, nowMs, bangkokDateKey);
              validList.push({
                testVideoId: createdVideo.id,
                filePath,
                uploadDir,
                yearStr,
                monthStr,
                dayStr,
                dateTimeCode,
                bangkokDateKey,
                createdAt: nowMs,
                sourceId,
                isGroup,
              });
              pendingVideos.set(userId, validList);
              console.log(`⏳ เพิ่มคลิป ${fileName} เข้ารายการรอข้อความตามหลังภายใน 5 นาที`);
            }
          } else {
            console.error('ไม่สามารถดาวน์โหลดวิดีโอจาก LINE ได้:', await videoRes.text());
          }
        }
      }
    }

    return NextResponse.json({ status: 'success' }, { status: 200 });
  } catch (error: any) {
    console.error('Webhook Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}