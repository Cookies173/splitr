import { NextResponse } from 'next/server';
import prisma from '../../../lib/prisma';
import { auth, currentUser } from '@clerk/nextjs/server';
import { z } from 'zod';
import { SplitType } from '@prisma/client';

// Reusing the validation schema for the PUT request body ensures consistency.
const participantSchema = z.object({
  userId: z.string(),
  share: z.number().int().min(0),
});
const updateExpenseSchema = z.object({
  description: z.string().min(1, 'Description is required.'),
  amount: z.number().int().min(1, 'Amount must be at least 1 cent.'),
  paidByUserId: z.string(),
  splitType: z.nativeEnum(SplitType),
  participants: z.array(participantSchema).min(1, 'At least one participant is required.'),
});

/**
 * PUT /api/expenses/[expenseId]
 * Updates an existing expense, recalculates shares, and logs the activity.
 */
export async function PUT(
  request: Request,
  { params }: { params: { expenseId: string } }
) {
  // 1. Authentication
  const { userId: authedUserId } = await auth();
  const user = await currentUser();
  if (!authedUserId || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { expenseId } = params;
    
    // 2. Validation
    const body = await request.json();
    const validation = updateExpenseSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }
    const { description, amount, paidByUserId, splitType, participants } = validation.data;

    // 3. Authorization & Transaction
    const updatedExpense = await prisma.$transaction(async (tx) => {
      // Find the expense to get its group ID for the security check.
      const expense = await tx.expense.findUnique({
        where: { id: expenseId },
        select: { groupId: true },
      });
      if (!expense) {
        throw new Error('Expense not found');
      }

      // Check if the authenticated user is a member of the group.
      const isMember = await tx.groupMember.findFirst({
        where: { groupId: expense.groupId, userId: authedUserId },
      });
      if (!isMember) {
        throw new Error('Access Denied');
      }

      // 4. Recalculate Shares (same logic as the create route)
      let calculatedParticipants: { userId: string; share: number }[] = [];
       switch (splitType) {
        case 'EQUAL': {
          const numParticipants = participants.length;
          if (numParticipants === 0) throw new Error('Cannot split equally among zero participants.');
          const share = Math.floor(amount / numParticipants);
          let remainder = amount % numParticipants;
          calculatedParticipants = participants.map(p => {
            let finalShare = share;
            if (remainder > 0) { finalShare++; remainder--; }
            return { userId: p.userId, share: finalShare };
          });
          break;
        }
        case 'EXACT': {
          const totalShares = participants.reduce((sum, p) => sum + p.share, 0);
          if (totalShares !== amount) throw new Error(`The exact amounts must add up to ₹${(amount/100).toFixed(2)}.`);
          calculatedParticipants = participants;
          break;
        }
        case 'PERCENTAGE': {
          const totalPercentage = participants.reduce((sum, p) => sum + p.share, 0);
          if (totalPercentage !== 100) throw new Error('Percentages must add up to 100%.');
          let runningTotal = 0;
          calculatedParticipants = participants.map((p) => {
            const shareAmount = Math.round((amount * p.share) / 100);
            runningTotal += shareAmount;
            return { userId: p.userId, share: shareAmount };
          });
          const remainder = amount - runningTotal;
          if (remainder !== 0 && calculatedParticipants.length > 0) calculatedParticipants[0].share += remainder;
          break;
        }
      }

      // 5. Database Write: First, delete old participants. Then, update the expense and create the new participants.
      await tx.expenseParticipant.deleteMany({
        where: { expenseId: expenseId },
      });
      
      const expenseUpdateResult = await tx.expense.update({
        where: { id: expenseId },
        data: {
          description,
          amount,
          paidByUserId,
          splitType,
          participants: {
            create: calculatedParticipants.map(p => ({
              userId: p.userId,
              share: p.share,
            })),
          },
        },
        include: {
          paidBy: { select: { id: true, name: true } },
          participants: { include: { user: { select: { id: true, name: true } } } },
        },
      });

      // 6. Activity Logging
      const editorName = `${user.firstName} ${user.lastName || ''}`.trim();
      await tx.activity.create({
          data: {
              groupId: expenseUpdateResult.groupId,
              text: `${editorName} updated the expense "${expenseUpdateResult.description}".`
          }
      });

      return expenseUpdateResult;
    });

    // 7. Success Response
    return NextResponse.json(updatedExpense);
  } catch (error) {
    // 8. Error Handling
     if (error instanceof Error) {
        if (error.message === 'Access Denied') return NextResponse.json({ error: 'Access Denied.' }, { status: 403 });
        if (error.message === 'Expense not found') return NextResponse.json({ error: error.message }, { status: 404 });
        if (error.message.includes('add up to') || error.message.includes('must be 100%')) return NextResponse.json({ error: error.message }, { status: 400 });
     }
    console.error(`Failed to update expense:`, error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

/**
 * DELETE /api/expenses/[expenseId]
 * Deletes an existing expense and logs the activity.
 */
export async function DELETE(
    request: Request,
    { params }: { params: { expenseId: string } }
) {
    // 1. Authentication
    const { userId: authedUserId } = await auth();
    const user = await currentUser();
    if (!authedUserId || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const { expenseId } = params;

        // 2. Authorization: Fetch the expense first to get its data for the activity log and security check.
        const expense = await prisma.expense.findUnique({
            where: { id: expenseId },
            select: { groupId: true, description: true }
        });

        if (!expense) {
            return NextResponse.json({ error: 'Expense not found.' }, { status: 404 });
        }

        const isMember = await prisma.groupMember.findFirst({
            where: { groupId: expense.groupId, userId: authedUserId }
        });

        if (!isMember) {
            return NextResponse.json({ error: 'Access Denied.' }, { status: 403 });
        }
        
        // 3. Database Write & Activity Logging in a transaction
        await prisma.$transaction(async (tx) => {
            await tx.expense.delete({
                where: { id: expenseId }
            });

            const deleterName = `${user.firstName} ${user.lastName || ''}`.trim();
            await tx.activity.create({
                data: {
                    groupId: expense.groupId,
                    text: `${deleterName} deleted the expense "${expense.description}".`
                }
            });
        });

        // 4. Success Response
        return NextResponse.json({ message: 'Expense deleted successfully.' }, { status: 200 });
    } catch (error) {
        // 5. Error Handling
        console.error(`Failed to delete expense:`, error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}