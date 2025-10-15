import { NextResponse } from 'next/server';
import prisma from '../../../../lib/prisma';
import { auth, currentUser } from '@clerk/nextjs/server';
import { z } from 'zod';

// Zod schema to validate the incoming request body.
// It ensures we receive a non-empty string for the userId.
const addMemberSchema = z.object({
  userId: z.string().min(1, 'User ID cannot be empty'),
});

/**
 * POST /api/groups/[groupId]/members
 * Adds a registered user to a specific group and logs the activity.
 */
export async function POST(
  request: Request,
  { params }: { params: { groupId: string } }
) {
  // 1. Authentication: Get the logged-in user's details from Clerk.
  const { userId: authedUserId } = await auth();
  const authedUser = await currentUser();
  const { groupId } = params;

  if (!authedUserId || !authedUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // 2. Body Parsing and Validation: Ensure the request body is valid.
    const body = await request.json();
    const validation = addMemberSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }
    const { userId: userIdToAdd } = validation.data;

    // 3. Database Transaction: Perform all database operations atomically.
    const result = await prisma.$transaction(async (tx) => {
      
      // 4. Authorization: Check if the user making the request is a member of the group.
      const isAuthedUserMember = await tx.groupMember.findFirst({
        where: { groupId: groupId, userId: authedUserId },
      });
      if (!isAuthedUserMember) {
        throw new Error('Access Denied');
      }

      // 5. Check for Duplicates: Prevent adding a user who is already in the group.
      const isTargetUserMember = await tx.groupMember.findFirst({
        where: { groupId: groupId, userId: userIdToAdd },
      });
      if (isTargetUserMember) {
        throw new Error('This user is already a member of the group.');
      }

      // 6. Database Write: Create the link between the new user and the group.
      const newGroupMember = await tx.groupMember.create({
        data: {
          groupId: groupId,
          userId: userIdToAdd,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });

      // 7. Activity Logging: Record this event in the group's history.
      const adderName = `${authedUser.firstName} ${authedUser.lastName || ''}`.trim();
      const newMemberName = newGroupMember.user.name;
      await tx.activity.create({
        data: {
          groupId,
          text: `${adderName} added ${newMemberName} to the group.`,
        },
      });

      return newGroupMember;
    });

    // 8. Success Response: Return the new member details to the client.
    return NextResponse.json(result, { status: 201 });

  } catch (error) {
    // 9. Error Handling: Catch errors from the transaction and return appropriate responses.
    if (error instanceof Error) {
      if (error.message === 'Access Denied') {
        return NextResponse.json({ error: 'Access Denied: You are not a member of this group.' }, { status: 403 });
      }
      if (error.message.includes('already a member')) {
        return NextResponse.json({ error: error.message }, { status: 409 }); // 409 Conflict
      }
    }
    console.error(`Failed to add member to group ${groupId}:`, error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}