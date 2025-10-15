import { NextResponse } from 'next/server';
import prisma from '../../../../lib/prisma';
import { auth } from '@clerk/nextjs/server';

interface Balance {
  userId: string;
  name: string;
  balance: number; // Stored in cents
}

/**
 * GET /api/groups/[groupId]/settle
 * Calculates the simplest list of transactions to settle all debts.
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

    // --- 1. Calculate Balances (same logic as the balances route) ---
    const balancesMap: { [userId: string]: number } = {};
    group.members.forEach(member => balancesMap[member.userId] = 0);
    group.expenses.forEach(expense => {
      balancesMap[expense.paidByUserId] += expense.amount;
      expense.participants.forEach(p => balancesMap[p.userId] -= p.share);
    });

    // --- 2. Separate Debtors and Creditors ---
    const creditors: Balance[] = [];
    const debtors: Balance[] = [];

    group.members.forEach(member => {
      const balance = balancesMap[member.userId];
      // Use a small epsilon to handle potential floating point inaccuracies if not using integers
      if (balance > 1) {
        creditors.push({ userId: member.userId, name: member.user.name, balance });
      } else if (balance < -1) {
        debtors.push({ userId: member.userId, name: member.user.name, balance });
      }
    });
    
    // Sort for efficiency: largest creditors and largest debtors first
    creditors.sort((a, b) => b.balance - a.balance);
    debtors.sort((a, b) => a.balance - b.balance);

    // --- 3. The Settlement Algorithm ---
    const transactions = [];
    while (creditors.length > 0 && debtors.length > 0) {
      const creditor = creditors[0];
      const debtor = debtors[0];
      const amount = Math.min(creditor.balance, -debtor.balance);

      transactions.push({
        from: { id: debtor.userId, name: debtor.name },
        to: { id: creditor.userId, name: creditor.name },
        amount: Math.round(amount), // Ensure we are dealing with integers (cents)
      });
      
      creditor.balance -= amount;
      debtor.balance += amount;

      if (Math.abs(creditor.balance) < 1) {
        creditors.shift(); // Remove settled creditor
      }
      if (Math.abs(debtor.balance) < 1) {
        debtors.shift(); // Remove settled debtor
      }
    }

    return NextResponse.json(transactions);

  } catch (error) {
    console.error(`Failed to generate settlement for group ${groupId}:`, error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}