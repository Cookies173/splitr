import { auth } from "@clerk/nextjs/server";
import { redirect } from 'next/navigation';
import prisma from "../../lib/prisma";
import Header from "../../../components/Header";
import GroupDashboard from "../../../components/GroupDashboard";
import { GroupWithDetails } from "../../lib/types";


// This is the server-side function to fetch all necessary data for the group page.
async function getGroupDetails(groupId: string, userId: string): Promise<GroupWithDetails | null> {
  const group = await prisma.group.findFirst({
    where: {
      id: groupId,
      members: { some: { userId: userId } }, // Security: ensure user is a member
    },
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
      // This tells Prisma to fetch the related activities.
      activity: {
        orderBy: {
          createdAt: 'desc'
        },
        take: 20 // Best practice: Limit the number of activities fetched for performance.
      }
    },
  });
  return group;
}


export default async function GroupPage({ params }: { params: { groupId: string } }) {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  const group = await getGroupDetails(params.groupId, userId);

  if (!group) {
    // If the group doesn't exist or the user isn't a member, show a not-found page.
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <main className="py-10 text-center">
          <h1 className="text-2xl font-bold">Group not found</h1>
          <p className="mt-2 text-gray-600">The group you are looking for either does not exist or you do not have permission to view it.</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* We pass the complete 'group' object, which now includes the 'activity' array, to our client component. */}
          <GroupDashboard initialGroup={group} />
        </div>
      </main>
    </div>
  );
}