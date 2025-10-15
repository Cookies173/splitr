import { NextResponse } from 'next/server';
import prisma from '../../lib/prisma';
import { auth, currentUser } from '@clerk/nextjs/server';
import { z } from 'zod';

const createGroupSchema = z.object({
  groupName: z.string().min(1, 'Group name is required'),
});

export async function POST(request: Request) {
  const { userId } = await auth();
  const user = await currentUser();

  if (!userId || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validation = createGroupSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }
    const { groupName } = validation.data;
    const userName = `${user.firstName} ${user.lastName || ''}`.trim();

    const newGroupWithMember = await prisma.$transaction(async (tx) => {
      // Create the group
      const newGroup = await tx.group.create({
        data: {
          groupName: groupName,
          members: {
            create: {
              userId: userId,
            },
          },
        },
        include: {
          members: true,
          _count: { select: { members: true } },
        },
      });

      // Log the activity
      await tx.activity.create({
        data: {
          groupId: newGroup.id,
          text: `${userName} created the group "${newGroup.groupName}".`,
        },
      });

      return newGroup;
    });

    return NextResponse.json(newGroupWithMember, { status: 201 });
  } catch (error) {
    console.error('Failed to create group:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
