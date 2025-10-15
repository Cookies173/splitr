import { NextResponse } from 'next/server';
import prisma from '../../lib/prisma';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { SplitType } from '@prisma/client'; // Import the enum type from your Prisma client

// Define a robust validation schema for the incoming request body using Zod
const participantSchema = z.object({
  userId: z.string(),
  // The 'share' value from the client can be 0 for EQUAL, an amount in cents for EXACT, or a percentage for PERCENTAGE
  share: z.number().int().min(0),
});

const createExpenseSchema = z.object({
  groupId: z.string(),
  description: z.string().min(1, 'Description is required.'),
  amount: z.number().int().min(1, 'Amount must be at least 1 cent.'),
  paidByUserId: z.string(),
  splitType: z.nativeEnum(SplitType), // Use the Prisma-generated enum for type safety
  participants: z.array(participantSchema).min(1, 'At least one participant is required.'),
});

/**
 * POST /api/expenses
 * Creates a new expense, calculates shares, and logs the activity.
 */
export async function POST(request: Request) {
  // 1. Authentication: Ensure a user is logged in.
  const { userId: authedUserId } = await auth();
  if (!authedUserId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // 2. Body Parsing and Validation: Check if the incoming data matches our schema.
    const body = await request.json();
    const validation = createExpenseSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { groupId, description, amount, paidByUserId, splitType, participants } = validation.data;

    // Use a Prisma transaction to ensure all database operations succeed or fail together.
    // This prevents partial data writes (e.g., an expense is created but the activity log fails).
    const newExpenseWithActivity = await prisma.$transaction(async (tx) => {
      
      // 3. Authorization: Verify the authenticated user is a member of the group.
      const member = await tx.groupMember.findFirst({
        where: { groupId, userId: authedUserId },
      });
      if (!member) {
        // Throwing an error inside a transaction will automatically roll it back.
        throw new Error('Access Denied');
      }

      // 4. Server-side Calculation: Re-calculate shares on the server to ensure accuracy and prevent tampering.
      let calculatedParticipants: { userId: string; share: number }[] = [];

      switch (splitType) {
        case 'EQUAL': {
          const numParticipants = participants.length;
          if (numParticipants === 0) {
            throw new Error('Cannot split equally among zero participants.');
          }
          const share = Math.floor(amount / numParticipants);
          let remainder = amount % numParticipants;
          
          calculatedParticipants = participants.map(p => {
            let finalShare = share;
            // Distribute the remainder (e.g., ₹100 / 3 people = 33, 33, 34)
            if (remainder > 0) {
              finalShare++;
              remainder--;
            }
            return { userId: p.userId, share: finalShare };
          });
          break;
        }
        case 'EXACT': {
          const totalShares = participants.reduce((sum, p) => sum + p.share, 0);
          if (totalShares !== amount) {
            throw new Error(`The exact amounts must add up to the total of ₹${(amount/100).toFixed(2)}.`);
          }
          calculatedParticipants = participants;
          break;
        }
        case 'PERCENTAGE': {
          const totalPercentage = participants.reduce((sum, p) => sum + p.share, 0);
          if (totalPercentage !== 100) {
            throw new Error('Percentages must add up to 100%.');
          }
          
          let runningTotal = 0;
          calculatedParticipants = participants.map((p) => {
            const shareAmount = Math.round((amount * p.share) / 100);
            runningTotal += shareAmount;
            return { userId: p.userId, share: shareAmount };
          });

          // Distribute any rounding errors to the first participant to ensure the total is exact
          const remainder = amount - runningTotal;
          if (remainder !== 0 && calculatedParticipants.length > 0) {
            calculatedParticipants[0].share += remainder;
          }
          break;
        }
      }

      // 5. Database Write: Create the main expense record and all its participant links.
      const newExpense = await tx.expense.create({
        data: {
          groupId,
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

      // 6. Activity Logging: Create a log entry for this action.
      const payingUser = newExpense.paidBy;
      if (payingUser) {
        await tx.activity.create({
          data: {
            groupId: newExpense.groupId,
            text: `${payingUser.name} added "${newExpense.description}" for ₹${(newExpense.amount / 100).toFixed(2)}.`,
          },
        });
      }

      return newExpense;
    });

    // 7. Success Response: Send the newly created expense back to the client.
    return NextResponse.json(newExpenseWithActivity, { status: 201 });

  } catch (error) {
    // 8. Error Handling: Catch errors from the transaction and send appropriate responses.
    if (error instanceof Error) {
        if (error.message === 'Access Denied') {
            return NextResponse.json({ error: 'Access Denied: You are not a member of this group.' }, { status: 403 });
        }
        // Handle specific validation errors thrown from the transaction
        if (error.message.startsWith('Cannot split') || error.message.startsWith('The exact amounts') || error.message.startsWith('Percentages must')) {
            return NextResponse.json({ error: error.message }, { status: 400 });
        }
    }
    
    console.error('Failed to create expense:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}