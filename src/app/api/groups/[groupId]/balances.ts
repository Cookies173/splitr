import { NextResponse } from 'next/server';
import prisma from '../../../lib/prisma';
import { auth } from '@clerk/nextjs/server';

/**
 * GET /api/groups/[groupId]/balances
 * Calculates and returns the current balance for each member in a group.
 * A positive balance means the user is owed money.
 * A negative balance means the user owes money.
 */
export async function GET(
  request: Request,
  { params }: { params: { groupId: string } }
) {
  const { userId: authedUserId } = await auth();
  const { groupId } = params;

  if (!authedUserId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // First, verify the user is part of the group and fetch all necessary data
    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        members: { some: { userId: authedUserId } },
      },
      include: {
        members: { include: { user: { select: { id: true, name: true } } } },
        expenses: { include: { participants: true } },
      },
    });

    if (!group) {
      return NextResponse.json({ error: 'Group not found or access denied' }, { status: 404 });
    }

    // --- BALANCE CALCULATION LOGIC ---
    const balances: { [userId: string]: number } = {};

    // Initialize balances for all members to 0
    for (const member of group.members) {
      balances[member.userId] = 0;
    }

    // Iterate through each expense to calculate the final balances
    for (const expense of group.expenses) {
      // The person who paid is credited the full amount
      balances[expense.paidByUserId] += expense.amount;

      // Each participant is debited their share
      for (const participant of expense.participants) {
        balances[participant.userId] -= participant.share;
      }
    }

    // Format the final output
    const userBalances = group.members.map(member => ({
        userId: member.userId,
        name: member.user.name,
        balance: balances[member.userId],
    }));

    return NextResponse.json(userBalances);
  } catch (error) {
    console.error(`Failed to calculate balances for group ${groupId}:`, error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
