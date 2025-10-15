import { NextResponse } from 'next/server';
import prisma from '../../../lib/prisma';
import { auth } from '@clerk/nextjs/server';

/**
 * GET /api/groups/[groupId]
 * Fetches details for a single group, including its members and expenses.
 * Ensures the requesting user is a member of the group.
 */
export async function GET(
  request: Request,
  { params }: { params: { groupId: string } }
) {
  const { userId } = await auth();
  const { groupId } = params;

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Find the group and verify the user is a member in one single database query
    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        members: {
          some: {
            userId: userId,
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        expenses: {
          include: {
            paidBy: {
              select: {
                id: true,
                name: true,
              },
            },
            participants: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: {
            date: 'desc',
          },
        },
      },
    });

    // If no group is found, it means either it doesn't exist or the user isn't a member
    if (!group) {
      return NextResponse.json({ error: 'Group not found or access denied' }, { status: 404 });
    }

    return NextResponse.json(group);
  } catch (error) {
    console.error(`Failed to fetch group ${groupId}:`, error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}