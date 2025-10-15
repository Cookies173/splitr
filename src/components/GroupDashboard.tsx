'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GroupWithDetails, ExpenseWithDetails } from '../app/lib/types';
import { Plus, Receipt, UserPlus, Pencil, Trash2 } from 'lucide-react';
import AddExpenseModal from './AddExpenseModal';
import BalanceSheet from './BalanceSheet';
import AddMemberModal from './AddMemberModal';
import SettleUpModal from './SettleUpModal';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import ActivityFeed from './ActivityFeed'; // Import the new ActivityFeed component

type NewGroupMember = GroupWithDetails['members'][0];

interface GroupDashboardProps {
  initialGroup: GroupWithDetails;
}

export default function GroupDashboard({ initialGroup }: GroupDashboardProps) {
  const [currentGroup, setCurrentGroup] = useState(initialGroup);
  const router = useRouter(); // Initialize the router to refresh server data

  // States to control the visibility of all modals
  const [isAddExpenseModalOpen, setAddExpenseModalOpen] = useState(false);
  const [isAddMemberModalOpen, setAddMemberModalOpen] = useState(false);
  const [isSettleUpModalOpen, setSettleUpModalOpen] = useState(false);
  const [isConfirmDeleteModalOpen, setConfirmDeleteModalOpen] = useState(false);
  
  // State to track which specific expense is being acted upon
  const [expenseToEdit, setExpenseToEdit] = useState<ExpenseWithDetails | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<ExpenseWithDetails | null>(null);
  
  // State to show a loading indicator during the deletion process
  const [isDeleting, setIsDeleting] = useState(false);

  // --- HANDLER FUNCTIONS FOR REAL-TIME UI UPDATES ---

  const handleExpenseAdded = (newExpense: ExpenseWithDetails) => {
    setCurrentGroup(prev => ({
      ...prev,
      expenses: [newExpense, ...prev.expenses].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }));
    router.refresh(); // Refresh server components to update activity feed
  };
  
  const handleExpenseUpdated = (updatedExpense: ExpenseWithDetails) => {
    setCurrentGroup(prev => ({
      ...prev,
      expenses: prev.expenses.map(e => e.id === updatedExpense.id ? updatedExpense : e).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }));
    router.refresh();
  };

  const handleMemberAdded = (newMember: NewGroupMember) => {
    setCurrentGroup(prev => ({ ...prev, members: [...prev.members, newMember] }));
    router.refresh();
  };

  const handleGroupSettled = () => {
    setCurrentGroup(prev => ({ ...prev, expenses: [] }));
    router.refresh();
  };
  
  const handleOpenEditModal = (expense: ExpenseWithDetails) => {
    setExpenseToEdit(expense);
    setAddExpenseModalOpen(true);
  };
  
  const handleOpenDeleteModal = (expense: ExpenseWithDetails) => {
    setExpenseToDelete(expense);
    setConfirmDeleteModalOpen(true);
  };
  
  const handleDeleteExpense = async () => {
    if (!expenseToDelete) return;
    setIsDeleting(true);
    try {
      await fetch(`/api/expenses/${expenseToDelete.id}`, { method: 'DELETE' });
      setCurrentGroup(prev => ({
        ...prev,
        expenses: prev.expenses.filter(e => e.id !== expenseToDelete.id)
      }));
      setConfirmDeleteModalOpen(false);
      router.refresh();
    } catch (error) {
      console.error("Failed to delete expense", error);
    } finally {
      setIsDeleting(false);
      setExpenseToDelete(null);
    }
  };

  const openAddExpenseModal = () => {
    setExpenseToEdit(null);
    setAddExpenseModalOpen(true);
  };

  const closeAddExpenseModal = () => {
    setExpenseToEdit(null);
    setAddExpenseModalOpen(false);
  };

  return (
    <>
      <AddExpenseModal 
        isOpen={isAddExpenseModalOpen} 
        onClose={closeAddExpenseModal} 
        onExpenseAdded={handleExpenseAdded}
        onExpenseUpdated={handleExpenseUpdated}
        members={currentGroup.members.map(m => m.user)} 
        groupId={currentGroup.id} 
        expenseToEdit={expenseToEdit}
      />
      <AddMemberModal 
        isOpen={isAddMemberModalOpen} 
        onClose={() => setAddMemberModalOpen(false)} 
        onMemberAdded={handleMemberAdded} 
        groupId={currentGroup.id} 
      />
      <SettleUpModal 
        isOpen={isSettleUpModalOpen} 
        onClose={() => setSettleUpModalOpen(false)} 
        onSettled={handleGroupSettled} 
        groupId={currentGroup.id} 
      />
      <ConfirmDeleteModal 
        isOpen={isConfirmDeleteModalOpen}
        onClose={() => setConfirmDeleteModalOpen(false)}
        onConfirm={handleDeleteExpense}
        isDeleting={isDeleting}
        itemName={`the expense "${expenseToDelete?.description}"`}
      />
      
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">{currentGroup.groupName}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-800">Expenses</h2>
            <button onClick={openAddExpenseModal} className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg shadow-md hover:bg-indigo-700 transition-colors">
              <Plus size={20} />
              Add Expense
            </button>
          </div>
          <ExpenseList 
            expenses={currentGroup.expenses} 
            onEdit={handleOpenEditModal} 
            onDelete={handleOpenDeleteModal} 
          />
        </div>
        <div className="lg:col-span-1 space-y-8">
          <BalanceSheet 
            key={currentGroup.expenses.length + currentGroup.members.length}
            groupId={currentGroup.id} 
            onSettleUpClick={() => setSettleUpModalOpen(true)} 
          />
          <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
             <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-gray-800">Group Members</h2>
                <button onClick={() => setAddMemberModalOpen(true)} className="p-2 rounded-full hover:bg-gray-100" title="Add New Member">
                  <UserPlus size={20} className="text-gray-600" />
                </button>
             </div>
              <ul className="space-y-3">
                {currentGroup.members.map(({ user }) => (
                  <li key={user.id} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-600 text-sm">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-gray-700">{user.name}</span>
                  </li>
                ))}
              </ul>
          </div>
          {/* Render the new Activity Feed component */}
          <ActivityFeed activities={currentGroup.activity} />
        </div>
      </div>
    </>
  );
}

// --- Interactive ExpenseList Child Component ---

interface ExpenseListProps {
  expenses: ExpenseWithDetails[];
  onEdit: (expense: ExpenseWithDetails) => void;
  onDelete: (expense: ExpenseWithDetails) => void;
}

function ExpenseList({ expenses, onEdit, onDelete }: ExpenseListProps) {
  if (expenses.length === 0) {
    return (
      <div className="text-center py-16 px-6 border-2 border-dashed border-gray-300 rounded-lg">
        <Receipt className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-xl font-medium text-gray-900">No expenses yet</h3>
        <p className="mt-1 text-gray-500">Add the first expense to get started!</p>
      </div>
    );
  }
  return (
    <div className="bg-white rounded-lg shadow-md border border-gray-200">
      <ul className="divide-y divide-gray-200">
        {expenses.map(expense => (
          <li key={expense.id} className="p-4 flex justify-between items-center group">
            <div>
              <p className="font-semibold text-gray-800">{expense.description}</p>
              <p className="text-sm text-gray-500">Paid by {expense.paidBy.name}</p>
            </div>
            <div className="flex items-center gap-4">
                <div className="text-right">
                    <p className="font-bold text-lg text-gray-900">₹{(expense.amount / 100).toFixed(2)}</p>
                    <p className="text-xs text-gray-500">{new Date(expense.date).toLocaleDateString()}</p>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                    <button onClick={() => onEdit(expense)} className="p-2 rounded-full hover:bg-gray-200" title="Edit Expense"><Pencil size={16} className="text-gray-600" /></button>
                    <button onClick={() => onDelete(expense)} className="p-2 rounded-full hover:bg-red-100" title="Delete Expense"><Trash2 size={16} className="text-red-600" /></button>
                </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}