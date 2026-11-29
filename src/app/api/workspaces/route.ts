import { NextResponse } from 'next/server';
import { WorkspaceItemType } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { eventId, type, title, content, url, author } = body;

    if (!eventId || !title?.trim() || !content?.trim() || !author?.trim()) {
      return NextResponse.json({ success: false, error: 'Workspace item details are required.' }, { status: 400 });
    }
    if (!Object.values(WorkspaceItemType).includes(type as WorkspaceItemType)) {
      return NextResponse.json({ success: false, error: 'Invalid workspace item type.' }, { status: 400 });
    }

    const workspace = await prisma.eventWorkspace.findUnique({
      where: { eventId },
      include: { event: { select: { status: true } } },
    });
    if (!workspace || workspace.event.status !== 'APPROVED') {
      return NextResponse.json({ success: false, error: 'Workspace is not available before event approval.' }, { status: 409 });
    }

    const item = await prisma.workspaceItem.create({
      data: {
        workspaceId: workspace.id,
        type,
        title: title.trim(),
        content: content.trim(),
        url: typeof url === 'string' && url.trim() ? url.trim() : null,
        author: author.trim(),
      },
    });
    return NextResponse.json({ success: true, item });
  } catch (error: unknown) {
    console.error('Error adding event workspace item:', error);
    const message = error instanceof Error ? error.message : 'Unexpected workspace error.';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
