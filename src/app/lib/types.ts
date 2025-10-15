import { Prisma } from '@prisma/client';

// This type for the group detail page is correct.
const groupWithDetails = Prisma.validator<Prisma.GroupDefaultArgs>()({
  include: {
    members: { 
      include: { user: { select: { id: true, name: true, email: true } } } 
    },
    expenses: {
      include: {
        paidBy: { select: { id: true, name: true } },
        participants: {
          include: { user: { select: { id: true, name: true } } },
        },
      },
      orderBy: { date: 'desc' },
    },
    activity: {
      orderBy: {
        createdAt: 'desc'
      }
    }
  }
});

// This is the validator for a single expense, which is also correct.
const expenseWithDetails = Prisma.validator<Prisma.ExpenseDefaultArgs>()({
    include: {
        paidBy: { select: { id: true, name: true } },
        participants: { include: { user: { select: { id: true, name: true } } } }
    }
});

// This type for the group cards on the dashboard is correct.
const groupWithCounts = Prisma.validator<Prisma.GroupDefaultArgs>()({
  include: {
    _count: {
      select: { members: true },
    },
  },
});

export type GroupWithDetails = Prisma.GroupGetPayload<typeof groupWithDetails>;

export type ExpenseWithDetails = Prisma.ExpenseGetPayload<typeof expenseWithDetails>;

export type GroupWithCounts = Prisma.GroupGetPayload<typeof groupWithCounts>;

