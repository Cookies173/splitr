import { NextResponse } from 'next/server';
import prisma from '../../../lib/prisma';
import { auth } from '@clerk/nextjs/server';

/**
 * GET /api/users/search?q=<query>&groupId=<groupId>
 * Searches for registered users by name.
 */
export async function GET(request: Request) {
  const { userId: authedUserId } =await auth();
  if (!authedUserId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q');
  const groupId = searchParams.get('groupId');

  if (!query) {
    return NextResponse.json([]); // Return empty array if no query
  }
  if (!groupId) {
    return NextResponse.json({ error: 'Group ID is required' }, { status: 400 });
  }

  try {
    // Find users whose name contains the query, case-insensitive
    const users = await prisma.user.findMany({
      where: {
        name: {
          contains: query,
          mode: 'insensitive',
        },
        // Exclude the user performing the search
        id: {
          not: authedUserId,
        },
        // Exclude users who are already members of the specified group
        groups: {
          none: {
            groupId: groupId,
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
      take: 10, // Limit results for performance
    });

    return NextResponse.json(users);
  } catch (error) {
    console.error('User search failed:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}