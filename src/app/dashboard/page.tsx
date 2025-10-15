import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import prisma from '../lib/prisma';
import Header from '../../components/Header';
import GroupList from '../../components/GroupList';
import { Group, Expense, ExpenseParticipant } from '@prisma/client';

// This function syncs the Clerk user to our local DB if they don't exist yet
const syncUser = async () => {
  const user = await currentUser();
  if (!user) return;
  const existingUser = await prisma.user.findUnique({ where: { id: user.id } });
  if (existingUser) return;
  await prisma.user.create({
    data: {
      id: user.id,
      name: `${user.firstName} ${user.lastName || ''}`.trim(),
      email: user.emailAddresses[0]?.emailAddress,
    },
  });
};

// Define a more detailed type for our fetched data
type GroupWithExpenses = Group & {
  expenses: (Expense & { participants: ExpenseParticipant[] })[];
  _count: { members: number };
};

// This new function calculates the user's total balance across all their groups
const calculateOverallBalance = (userId: string, groups: GroupWithExpenses[]): number => {
  let totalBalance = 0;
  groups.forEach(group => {
    group.expenses.forEach(expense => {
      // If the user paid for this expense, credit them the full amount
      if (expense.paidByUserId === userId) {
        totalBalance += expense.amount;
      }
      // Find the user's share in this expense and debit them for it
      const userParticipant = expense.participants.find(p => p.userId === userId);
      if (userParticipant) {
        totalBalance -= userParticipant.share;
      }
    });
  });
  return Math.round(totalBalance); // Return balance in cents
};

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  // Ensure the user exists in our DB before proceeding
  await syncUser();

  // Updated Prisma query to fetch all data needed for the calculation
  const groupsWithExpenses: GroupWithExpenses[] = await prisma.group.findMany({
    where: {
      members: { some: { userId: userId } },
    },
    include: {
      // We now include all expenses and their participants for each group
      expenses: {
        include: {
          participants: true,
        },
      },
      _count: {
        select: { members: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Perform the calculation on the server
  const overallBalance = calculateOverallBalance(userId, groupsWithExpenses);

  const user = await prisma.user.findUnique({ where: { id: userId } });

  return (
    <div className="min-h-screen bg-gray-100">
      <Header />
      <main className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Pass the calculated balance and group data to the client component */}
          <GroupList 
            initialGroups={groupsWithExpenses} 
            userName={user?.name || 'User'} 
            overallBalance={overallBalance}
          />
        </div>
      </main>
    </div>
  );
}