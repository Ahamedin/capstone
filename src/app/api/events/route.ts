import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { EventStatus, Role } from '@prisma/client';
import { isVenueTimeAvailable, parseTimeRange } from '@/lib/venue-availability';
import { CLUBS } from '@/types';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, ...payload } = body;

    // Action 1: Create Proposal
    if (action === 'CREATE_PROPOSAL') {
      const {
        title,
        type,
        description,
        date,
        time,
        venue,
        club,
        coordinator,
        deadline,
        capacity,
        fee,
        creditRequirement,
        creditsAwarded,
        requiresStudentApproval,
        staffId,
        actorName,
        actorRole,
      } = payload;

      if (!title?.trim() || !description?.trim() || !coordinator?.trim() || !venue?.trim()) {
        return NextResponse.json({ success: false, error: 'Complete all required event details.' }, { status: 400 });
      }
      if (!CLUBS.some((clubName) => clubName === club)) {
        return NextResponse.json({ success: false, error: 'Choose one of the registered clubs.' }, { status: 400 });
      }
      if (!parseTimeRange(time)) {
        return NextResponse.json({ success: false, error: 'Enter a valid start and end time.' }, { status: 400 });
      }
      const requestedCapacity = Number(capacity);
      if (!Number.isInteger(requestedCapacity) || requestedCapacity < 1) {
        return NextResponse.json({ success: false, error: 'Maximum participants must be a positive whole number.' }, { status: 400 });
      }

      const venueEvents = await prisma.event.findMany({
        where: { date, status: { in: [EventStatus.PENDING, EventStatus.APPROVED] } },
        select: { id: true, date: true, time: true, venue: true, status: true },
      });
      if (!isVenueTimeAvailable({ date, time, venue, status: 'PENDING' }, venueEvents)) {
        return NextResponse.json(
          { success: false, error: 'That venue is already requested for an overlapping event. Choose another venue or time.' },
          { status: 409 }
        );
      }

      const newEvent = await prisma.event.create({
        data: {
          title,
          type,
          description,
          date,
          time,
          venue,
          club,
          coordinator,
          deadline,
          capacity: Number(capacity),
          fee: Number(fee || 0),
          creditRequirement: Number(creditRequirement || 0),
          creditsAwarded: Number(creditsAwarded || 1),
          requiresStudentApproval: Boolean(requiresStudentApproval),
          status: EventStatus.PENDING,
          staffId,
        },
      });

      await prisma.auditLog.create({
        data: {
          action: 'RAISE_EVENT_PROPOSAL',
          actorId: staffId,
          actorName: actorName || 'Faculty Member',
          actorRole: actorRole === Role.CLUB ? Role.CLUB : Role.STAFF,
          details: `Submitted proposal "${title}" for Dean approval.`,
        },
      });

      return NextResponse.json({ success: true, event: newEvent });
    }

    // Action 2: Review Event (Management)
    if (action === 'REVIEW_EVENT') {
      const { eventId, status, remarks, reviewerId, reviewerName } = payload;

      if (!Object.values(EventStatus).includes(status as EventStatus)) {
        return NextResponse.json({ success: false, error: 'Invalid event decision.' }, { status: 400 });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event) throw new Error('Event not found.');
        if (
          status === EventStatus.APPROVED &&
          !isVenueTimeAvailable(event, await tx.event.findMany({
            where: { date: event.date, status: { in: [EventStatus.PENDING, EventStatus.APPROVED] } },
            select: { id: true, date: true, time: true, venue: true, status: true },
          }), event.id)
        ) {
          throw new Error('Venue conflict: another pending or approved event overlaps this time slot.');
        }

        const approvedEvent = await tx.event.update({
          where: { id: eventId },
          data: {
            status: status as EventStatus,
            managementComments: remarks,
            published: status === EventStatus.APPROVED,
          },
        });
        if (status === EventStatus.APPROVED) {
          await tx.eventWorkspace.upsert({
            where: { eventId },
            create: { eventId },
            update: {},
          });
        }
        return approvedEvent;
      });

      await prisma.auditLog.create({
        data: {
          action: `EVENT_${status}`,
          actorId: reviewerId,
          actorName: reviewerName || 'Dean/Admin',
          actorRole: 'MANAGEMENT',
          details: `Event "${updated.title}" marked as ${status}. Remarks: ${remarks || 'None'}`,
        },
      });

      return NextResponse.json({ success: true, event: updated });
    }

    // Action 3: Mark Event Completed (Staff)
    if (action === 'COMPLETE_EVENT') {
      const { eventId, staffId } = payload;
      const evt = await prisma.event.findUnique({ where: { id: eventId } });
      if (!evt) return NextResponse.json({ success: false, error: 'Event not found' }, { status: 404 });

      const updated = await prisma.event.update({
        where: { id: eventId },
        data: {
          isCompleted: true,
          completionDate: new Date().toISOString().split('T')[0],
        },
      });

      await prisma.auditLog.create({
        data: {
          action: 'EVENT_COMPLETED',
          actorId: staffId,
          actorName: 'Faculty',
          actorRole: 'STAFF',
          details: `Completed event "${evt.title}". Attendance locked.`,
        },
      });

      return NextResponse.json({ success: true, event: updated });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (error: unknown) {
    console.error('Error handling event action:', error);
    const message = error instanceof Error ? error.message : 'Unexpected event action error.';
    return NextResponse.json({ success: false, error: message }, { status: message.startsWith('Venue conflict') ? 409 : 500 });
  }
}
