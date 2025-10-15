import { NextResponse } from 'next/server';
import prisma from '../../../../lib/prisma';
import { auth } from '@clerk/nextjs/server';

/**
 * GET /api/groups/[groupId]/balances
 * Calculates and returns the current balance for each member in a group.
 */
export async function GET(
  request: Request,
  { params }: { params: { groupId: string } }
) {
  const { userId: authedUserId } = await auth();
  const { groupId } = await params;

  if (!authedUserId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // First, verify the user is a member and fetch all necessary data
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

    // --- More Robust Calculation Logic ---
    const balancesMap: { [userId: string]: number } = {};

    // Initialize balances for all CURRENT members to ensure they appear even with zero balance
    group.members.forEach(member => {
      balancesMap[member.userId] = 0;
    });

    // Process every expense
    group.expenses.forEach(expense => {
      // Credit the payer. Use `|| 0` to safely handle cases where the payer might be a former member.
      balancesMap[expense.paidByUserId] = (balancesMap[expense.paidByUserId] || 0) + expense.amount;

      // Debit the participants
      expense.participants.forEach(p => {
        balancesMap[p.userId] = (balancesMap[p.userId] || 0) - p.share;
      });
    });

    // Create a quick lookup map for names
    const userIdToNameMap = new Map(
      group.members.map(m => [m.userId, m.user.name])
    );

    // Format the final response array, including names
    const balances = Object.entries(balancesMap).map(([userId, balance]) => ({
      userId,
      // If a user is no longer a member, their name won't be in the map. Handle this gracefully.
      name: userIdToNameMap.get(userId) || 'Former Member',
      balance: Math.round(balance), // Round to nearest cent to prevent floating point issues
    }));

    return NextResponse.json(balances);

  } catch (error) {
    console.error(`Failed to calculate balances for group ${groupId}:`, error);
    // Return a more specific error for debugging if needed
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

