'use client';

import { useState } from 'react';
import { Plus, Users } from 'lucide-react';
import CreateGroupModal from './CreateGroupModal';
import GroupCard from './GroupCard';
import { GroupWithCounts } from '../app/lib/types';
import OverallBalanceCard from './OverallBalanceCard'; // Import the new component

interface GroupListProps {
  initialGroups: GroupWithCounts[];
  userName: string;
  overallBalance: number; // Add the new prop
}

export default function GroupList({ initialGroups, userName, overallBalance }: GroupListProps) {
  const [groups, setGroups] = useState(initialGroups);
  const [isModalOpen, setModalOpen] = useState(false);

  const handleGroupCreated = (newGroup: GroupWithCounts) => {
    setGroups(prevGroups => [newGroup, ...prevGroups]);
  };

  return (
    <>
      <CreateGroupModal
        isOpen={isModalOpen}
        onClose={() => setModalOpen(false)}
        onGroupCreated={handleGroupCreated}
      />

      {/* Render the new OverallBalanceCard at the top */}
      <div className="mb-8 pt-6">
        <OverallBalanceCard balance={overallBalance} />
      </div>

      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Welcome, {userName}</h1>
          <p className="mt-1 text-gray-600">Here are your expense groups.</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg shadow-md hover:bg-indigo-700 transition-colors"
        >
          <Plus size={20} />
          Create Group
        </button>
      </div>

      {groups.length > 0 ? (
        <div className="  grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groups.map(group => (
            <GroupCard key={group.id} group={group} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 px-6 border-2 border-dashed border-gray-300 rounded-lg">
          <Users className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-xl font-medium text-gray-900">No groups yet</h3>
          <p className="mt-1 text-gray-500">Create your first group to get started!</p>
        </div>
      )}
    </>
  );
}