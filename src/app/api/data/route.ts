import { NextResponse } from 'next/server';
import { EventStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const approvedEvents = await prisma.event.findMany({
      where: { status: EventStatus.APPROVED },
      select: { id: true },
    });
    if (approvedEvents.length > 0) {
      await prisma.eventWorkspace.createMany({
        data: approvedEvents.map(({ id }) => ({ eventId: id })),
        skipDuplicates: true,
      });
    }

    const [
      users,
      events,
      registrations,
      creditAccounts,
      announcements,
      certificates,
      auditLogs,
      workspaces,
    ] = await Promise.all([
      prisma.user.findMany({
        include: {
          studentProfile: true,
          staffProfile: true,
        },
      }),
      prisma.event.findMany({
        include: {
          staff: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.eventRegistration.findMany({
        include: {
          event: true,
          student: {
            include: {
              studentProfile: true,
            },
          },
          attendance: true,
        },
        orderBy: { registeredAt: 'desc' },
      }),
      prisma.creditAccount.findMany({
        include: {
          transactions: {
            orderBy: { timestamp: 'desc' },
          },
        },
      }),
      prisma.announcement.findMany({
        orderBy: { createdAt: 'desc' },
      }),
      prisma.certificate.findMany({
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.findMany({
        orderBy: { timestamp: 'desc' },
      }),
      prisma.eventWorkspace.findMany({
        include: { items: { orderBy: { createdAt: 'desc' } } },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        users,
        events,
        registrations,
        creditAccounts,
        announcements,
        certificates,
        auditLogs,
        workspaces,
      },
    });
  } catch (error: unknown) {
    console.error('Error fetching data from Aiven PostgreSQL:', error);
    const message = error instanceof Error ? error.message : 'Database connection error';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
