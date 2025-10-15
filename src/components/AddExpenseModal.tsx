'use client';

import { useState, Fragment, useMemo, useEffect } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { X, Loader2, AlertCircle } from 'lucide-react';
import { ExpenseWithDetails } from '../app/lib/types';
import { SplitType } from '@prisma/client';

// Define types used in this component
type User = { id: string; name: string };
type SplitValue = { userId: string; value: number; name: string };

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExpenseAdded: (newExpense: ExpenseWithDetails) => void;
  onExpenseUpdated: (updatedExpense: ExpenseWithDetails) => void;
  members: User[];
  groupId: string;
  expenseToEdit?: ExpenseWithDetails | null;
}

const TABS: { id: SplitType; label: string }[] = [
  { id: 'EQUAL', label: 'Equally' },
  { id: 'EXACT', label: 'By Exact Amounts' },
  { id: 'PERCENTAGE', label: 'By Percentage' },
];

export default function AddExpenseModal({ isOpen, onClose, onExpenseAdded, onExpenseUpdated, members, groupId, expenseToEdit }: AddExpenseModalProps) {
  // Form State
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidByUserId, setPaidByUserId] = useState(members[0]?.id || '');
  const [activeTab, setActiveTab] = useState<SplitType>('EQUAL');
  
  // Participant State
  const [selectedParticipants, setSelectedParticipants] = useState<Set<string>>(new Set(members.map(m => m.id)));
  const [splitValues, setSplitValues] = useState<SplitValue[]>([]);

  // UI State
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const isEditing = !!expenseToEdit;

  // This effect pre-populates the form when an expense is passed for editing
  useEffect(() => {
    if (isEditing && expenseToEdit) {
      setDescription(expenseToEdit.description);
      setAmount((expenseToEdit.amount / 100).toFixed(2));
      setPaidByUserId(expenseToEdit.paidByUserId);
      setActiveTab(expenseToEdit.splitType);
      
      const participantIds = new Set(expenseToEdit.participants.map(p => p.userId));
      setSelectedParticipants(participantIds);
      
      if (expenseToEdit.splitType === 'EXACT') {
        setSplitValues(expenseToEdit.participants.map(p => ({ userId: p.userId, name: p.user.name, value: p.share / 100 })));
      } else if (expenseToEdit.splitType === 'PERCENTAGE') {
        const totalAmount = expenseToEdit.amount;
        // Avoid division by zero if amount is 0
        if (totalAmount > 0) {
            setSplitValues(expenseToEdit.participants.map(p => ({ userId: p.userId, name: p.user.name, value: parseFloat(((p.share * 100) / totalAmount).toFixed(2)) })));
        } else {
            setSplitValues(expenseToEdit.participants.map(p => ({ userId: p.userId, name: p.user.name, value: 0 })));
        }
      }
    }
  }, [expenseToEdit, isEditing]);

  const resetFormState = () => {
    setDescription('');
    setAmount('');
    setPaidByUserId(members[0]?.id || '');
    setActiveTab('EQUAL');
    setSelectedParticipants(new Set(members.map(m => m.id)));
    setSplitValues([]);
    setError('');
  };

  const handleClose = () => {
    if (isLoading) return;
    resetFormState();
    onClose();
  };

  const participantList = useMemo(() => members.filter(m => selectedParticipants.has(m.id)), [members, selectedParticipants]);

  const toggleParticipant = (userId: string) => {
    setSelectedParticipants(prev => {
      const newSet = new Set(prev);
      if (newSet.has(userId)) newSet.delete(userId);
      else newSet.add(userId);
      return newSet;
    });
  };

  const handleSplitValueChange = (userId: string, value: string) => {
    const numericValue = parseFloat(value) || 0;
    setSplitValues(prev => {
      const existing = prev.find(p => p.userId === userId);
      if (existing) {
        return prev.map(p => p.userId === userId ? { ...p, value: numericValue } : p);
      }
      const member = members.find(m => m.id === userId);
      return [...prev, { userId, value: numericValue, name: member?.name || '' }];
    });
  };

  const validationResult = useMemo(() => {
    const totalAmountCents = Math.round(parseFloat(amount) * 100);
    if (!description.trim()) return { isValid: false, message: '' };
    if (!totalAmountCents || totalAmountCents <= 0) return { isValid: false, message: '' };
    if (participantList.length === 0) return { isValid: false, message: 'Select at least one participant.'};

    if (activeTab === 'EXACT') {
      const totalSplit = splitValues.reduce((sum, p) => sum + (Math.round(p.value * 100)), 0);
      return { 
        isValid: totalSplit === totalAmountCents,
        message: `Amounts must add up to $${(totalAmountCents/100).toFixed(2)}. Current total: $${(totalSplit/100).toFixed(2)}`
      };
    }
    if (activeTab === 'PERCENTAGE') {
      const totalPercent = splitValues.reduce((sum, p) => sum + p.value, 0);
      return { 
        isValid: totalPercent === 100, 
        message: `Percentages must add up to 100%. Current total: ${totalPercent}%`
      };
    }
    return { isValid: true, message: '' };
  }, [amount, description, activeTab, splitValues, participantList]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validationResult.isValid) return;
    setIsLoading(true);
    setError('');

    const amountInCents = Math.round(parseFloat(amount) * 100);
    let participantsPayload;

    switch(activeTab) {
        case 'EQUAL':
            participantsPayload = participantList.map(p => ({ userId: p.id, share: 0 }));
            break;
        case 'EXACT':
            participantsPayload = splitValues.map(p => ({ userId: p.userId, share: Math.round(p.value * 100)}));
            break;
        case 'PERCENTAGE':
            participantsPayload = splitValues.map(p => ({ userId: p.userId, share: p.value}));
            break;
    }

    const payload = { groupId, description, amount: amountInCents, paidByUserId, splitType: activeTab, participants: participantsPayload };

    try {
      const url = isEditing ? `/api/expenses/${expenseToEdit.id}` : '/api/expenses';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || data.error?._errors?.join(', ') || 'Failed to save expense.');
      
      if (isEditing) {
        onExpenseUpdated(data);
      } else {
        onExpenseAdded(data);
      }
      handleClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={handleClose}>
        <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-30" enterTo="opacity-100" leave="ease-in duration-200" leaveFrom="opacity-100" leaveTo="opacity-0"><div className="fixed inset-0 bg-black bg-opacity-30" /></Transition.Child>
        <div className="fixed inset-0 overflow-y-auto"><div className="flex min-h-full items-center justify-center p-4 text-center">
        <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100" leave="ease-in duration-200" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95">
          <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
            <Dialog.Title as="h3" className="text-lg font-medium leading-6 text-gray-900 flex justify-between items-center">
              {isEditing ? 'Edit Expense' : 'Add an Expense'}
              <button onClick={handleClose} className="p-1 rounded-full hover:bg-gray-200"><X size={20} /></button>
            </Dialog.Title>
            <form onSubmit={handleSubmit}>
               <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <input type="text" value={description} onChange={e => setDescription(e.target.value)} 
                   required placeholder=" Description" className=" p-2 md:col-span-2 w-full rounded-md border-gray-300 text-gray-900 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"/>
                
                <input type="number" value={amount} onChange={e => setAmount(e.target.value)} required min="0.01" step="0.01" placeholder=" Amount ($)" className="w-full p-2 rounded-md text-gray-900  border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500" />
                <select value={paidByUserId} onChange={e => setPaidByUserId(e.target.value)} className="w-full rounded-md text-gray-700 p-2 border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500">
                  {members.map(   m =>  <option key={m.id} value={m.id}>{m.name}</option>  )}
                </select>
                </div>
                <div className="mt-6"><p className="text-sm font-medium text-gray-700 mb-2">Split this expense...</p><div className="flex border-b border-gray-200">
                  {TABS.map(tab => (<button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} 
                  className={`px-4 py-2 text-sm font-medium ${activeTab === tab.id ? 'border-b-2 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}>{tab.label}</button>))}
                  </div></div>

                  <div className="mt-4 max-h-60 overflow-y-auto pr-2">{activeTab === 'EQUAL' && (<ul className="space-y-2">{members.map(member => (<li key={member.id} className="flex items-center"><input id={`check-${member.id}`} type="checkbox" checked={selectedParticipants.has(member.id)} onChange={() => toggleParticipant(member.id)} className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"/>
                  <label htmlFor={`check-${member.id}`} 
                  className="ml-3 text-sm text-gray-700">{member.name}</label></li>))}</ul>)} 
                  {['EXACT', 'PERCENTAGE'].includes(activeTab) && (<ul className="space-y-3">
                    {participantList.map(member => (<li key={member.id} className="flex items-center justify-between gap-2">
                      <label className="text-sm text-gray-700">{member.name}</label>
                      <div className="relative">
                        <input type="number" min="0" step={activeTab === 'EXACT' ? '0.01' : '1'} onChange={e => handleSplitValueChange(member.id, e.target.value)} 
                        value={splitValues.find(p=>p.userId===member.id)?.value || ''} 
                        className="w-28 rounded-md text-gray-900 border-gray-300 shadow-sm text-right pr-6 focus:border-indigo-500 focus:ring-indigo-500" 
                        />
                 
                  <span className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-800 text-sm">
                    {activeTab === 'EXACT' ? '$' : '%'}
                  </span>

                  </div>
                  </li>))}</ul>)}
                  </div>{validationResult.message && !validationResult.isValid && (<div className="mt-4 p-2 text-sm text-yellow-800 bg-yellow-100 rounded-md">
                    {validationResult.message}</div>)}
                    { error && 
                      <div className="mt-4 p-3 text-sm text-red-800 bg-red-100 rounded-md flex items-center gap-2"><AlertCircle size={16} />{error}
                      </div>
                    }
                   
                    <div className="mt-6 flex justify-end gap-2"> 
                      <button type="button" onClick={handleClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-transparent rounded-md hover:bg-gray-200">Cancel</button>
                      <button type="submit" disabled={!validationResult.isValid || isLoading} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed flex items-center gap-2">
                        {isLoading && <Loader2 className="animate-spin" size={16}/>}
                        {isLoading ? (isEditing ? 'Saving...' : 'Adding...') : (isEditing ? 'Save Changes' : 'Add Expense')}
                      </button>
                    </div>
            </form>
          </Dialog.Panel>
        </Transition.Child>
        </div></div>
      </Dialog>
    </Transition>
  );
}