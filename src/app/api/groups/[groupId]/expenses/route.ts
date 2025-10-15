import { NextResponse } from 'next/server';
import prisma from '../../../../lib/prisma';
import { auth, currentUser } from '@clerk/nextjs/server';

/**
 * DELETE /api/groups/[groupId]/expenses
 * Deletes all expenses associated with a group, effectively settling all debts.
 * Logs this action to the group's activity feed.
 */
export async function DELETE(
  request: Request,
  { params }: { params: { groupId: string } }
) {
  // 1. Authentication: Get the logged-in user's details.
  const { userId: authedUserId } = await auth();
  const user = await currentUser();
  const { groupId } = params;

  if (!authedUserId || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Use a Prisma transaction to ensure both deleting and logging succeed or fail together.
    await prisma.$transaction(async (tx) => {
      // 2. Authorization: Verify the user is a member of the group before allowing this destructive action.
      const member = await tx.groupMember.findFirst({
        where: {
          groupId: groupId,
          userId: authedUserId,
        },
      });

      if (!member) {
        // If the user is not a member, throw an error to roll back the transaction.
        throw new Error('Access Denied');
      }

      // 3. Database Write: Delete all expenses linked to this group.
      // The related ExpenseParticipant records will be deleted automatically due to the `onDelete: Cascade` in our schema.
      await tx.expense.deleteMany({
        where: {
          groupId: groupId,
        },
      });

      // 4. Activity Logging: Create a record of this settlement event.
      const settlerName = `${user.firstName} ${user.lastName || ''}`.trim();
      await tx.activity.create({
        data: {
          groupId: groupId,
          text: `${settlerName} settled all debts in the group.`,
        },
      });
    });

    // 5. Success Response: If the transaction completes, send a success message.
    return NextResponse.json({ message: 'Group expenses settled successfully.' }, { status: 200 });

  } catch (error) {
    // 6. Error Handling: Catch errors from the transaction and return the appropriate response.
    if (error instanceof Error && error.message === 'Access Denied') {
      return NextResponse.json({ error: 'Access Denied: You are not a member of this group.' }, { status: 403 });
    }
    
    console.error(`Failed to settle expenses for group ${groupId}:`, error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}