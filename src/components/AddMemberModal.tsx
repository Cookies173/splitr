'use client';

import { useState, useEffect, Fragment, useCallback } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { X, Search, Loader2 } from 'lucide-react';
import { GroupWithDetails } from '../app/lib/types';
import { debounce } from 'lodash';

type NewGroupMember = GroupWithDetails['members'][0];
interface SearchUser {
  id: string;
  name: string;
  email: string;
}

interface AddMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMemberAdded: (newMember: NewGroupMember) => void;
  groupId: string;
}

export default function AddMemberModal({ isOpen, onClose, onMemberAdded, groupId }: AddMemberModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<SearchUser | null>(null);
  const [error, setError] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  // Debounced search function
  const debouncedSearch = useCallback(
    debounce(async (searchQuery: string) => {
      if (searchQuery.length < 2) {
        setResults([]);
        setIsSearching(false);
        return;
      }
      try {
        const res = await fetch(`/api/users/search?q=${searchQuery}&groupId=${groupId}`);
        if (!res.ok) throw new Error('Search failed');
        const data = await res.json();
        setResults(data);
      } catch (err) {
        setError('Failed to search for users.');
      } finally {
        setIsSearching(false);
      }
    }, 500), // 500ms delay
    [groupId]
  );

  useEffect(() => {
    if (query.trim()) {
      setIsSearching(true);
      debouncedSearch(query);
    } else {
      setResults([]);
      setIsSearching(false);
    }
  }, [query, debouncedSearch]);

  const handleSelectUser = (user: SearchUser) => {
    setSelectedUser(user);
    setQuery(user.name);
    setResults([]);
  };

  const handleAddMember = async () => {
    if (!selectedUser) return;
    setIsAdding(true);
    setError('');
    try {
      const res = await fetch(`/api/groups/${groupId}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selectedUser.id }),
      });
      const resBody = await res.json();
      if (!res.ok) throw new Error(resBody.error || 'Failed to add member.');
      onMemberAdded(resBody);
      handleClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsAdding(false);
    }
  };

  const handleClose = () => {
    if (isAdding) return;
    setQuery('');
    setResults([]);
    setSelectedUser(null);
    setError('');
    setIsSearching(false);
    onClose();
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={handleClose}>
        {/* ... Modal backdrop and panel structure ... */}
        <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-200" leaveFrom="opacity-100" leaveTo="opacity-0"><div className="fixed inset-0 bg-black bg-opacity-25" /></Transition.Child>
        <div className="fixed inset-0 overflow-y-auto"><div className="flex min-h-full items-center justify-center p-4 text-center">
        <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100" leave="ease-in duration-200" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95">
          <Dialog.Panel className="w-full max-w-sm transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
            <Dialog.Title as="h3" className="text-lg font-medium leading-6 text-gray-900 flex justify-between items-center">
              Add Member to Group
              <button onClick={handleClose} className="p-1 rounded-full hover:bg-gray-200"><X size={20} /></button>
            </Dialog.Title>
            <div className="mt-4">
              <div className="relative">
                <input type="text" value={query} onChange={e => { setQuery(e.target.value); setSelectedUser(null); }} placeholder="Search by name..." className="w-full rounded-md text-gray-900 border-gray-300 shadow-sm pl-10 focus:ring-indigo-500 focus:border-indigo-500" />
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  {isSearching ? <Loader2 className="animate-spin text-gray-400" size={20} /> : <Search className="text-gray-400" size={20} />}
                </div>
              </div>
              
              {results.length > 0 && !selectedUser && (
                <ul className="mt-2 border border-gray-200 rounded-md max-h-40 overflow-y-auto">
                  {results.map(user => (
                    <li key={user.id} onClick={() => handleSelectUser(user)} className="p-3 hover:bg-gray-100 cursor-pointer border-b last:border-b-0">
                      <p className="font-semibold">{user.name}</p>
                      <p className="text-sm text-gray-500">{user.email}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={handleClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-transparent rounded-md hover:bg-gray-200">Cancel</button>
              <button type="button" onClick={handleAddMember} disabled={!selectedUser || isAdding} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed">
                {isAdding ? 'Adding...' : 'Add to Group'}
              </button>
            </div>
          </Dialog.Panel>
        </Transition.Child>
        </div></div>
      </Dialog>
    </Transition>
  );
}