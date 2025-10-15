import Link from 'next/link';
import { Users } from 'lucide-react';
import { GroupWithCounts } from '../app/lib/types'; // Import the new type

// Update the props interface to use the new type
interface GroupCardProps {
  group: GroupWithCounts;
}

export default function GroupCard({ group }: GroupCardProps) {
  // We can now access the member count directly from the prop
  const memberCount = group._count.members;

  return (
    <Link href={`/groups/${group.id}`}>
      <div className="block p-6 bg-white rounded-lg shadow-md border border-gray-200 hover:shadow-lg hover:border-indigo-500 transition-all duration-300 h-full">
        <h3 className="text-xl font-bold text-gray-800 truncate">{group.groupName}</h3>
        <div className="flex items-center gap-2 mt-4 text-gray-500">
          <Users size={16} />
          <span>
            {memberCount} {memberCount === 1 ? 'member' : 'members'}
          </span>
        </div>
        <p className="text-sm text-gray-400 mt-2">
          Created on {new Date(group.createdAt).toISOString().split("T")[0]}
        </p>
      </div>
    </Link>
  );
}

