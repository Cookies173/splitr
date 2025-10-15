'use client';

import { useState, useEffect, Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { X, Loader2, AlertCircle, Handshake, Landmark, ShieldCheck } from 'lucide-react';

interface TransactionUser { id: string; name: string; }
interface Transaction { from: TransactionUser; to: TransactionUser; amount: number; }

interface SettleUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSettled: () => void; // New prop to notify parent when settlement is complete
  groupId: string;
}

export default function SettleUpModal({ isOpen, onClose, onSettled, groupId }: SettleUpModalProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSettling, setIsSettling] = useState(false); // State for the settle action
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const fetchSettlement = async () => {
        setIsLoading(true);
        setError(null);
        try {
          const res = await fetch(`/api/groups/${groupId}/settle`);
          if (!res.ok) throw new Error('Could not calculate settlement plan.');
          const data = await res.json();
          setTransactions(data);
        } catch (err: any) {
          setError(err.message);
        } finally {
          setIsLoading(false);
        }
      };
      fetchSettlement();
    }
  }, [isOpen, groupId]);

  const handleSettleDebts = async () => {
    setIsSettling(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${groupId}/expenses`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        throw new Error('Failed to mark group as settled.');
      }
      onSettled(); // Notify the parent component
      onClose();   // Close the modal
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSettling(false);
    }
  };
  const renderContent = () => {
    if (isLoading) {
      return <div className="flex justify-center items-center p-8"><Loader2 className="animate-spin h-8 w-8 text-gray-500" /></div>;
    }
    if (error) {
      return <div className="flex flex-col items-center justify-center p-8 text-red-600"><AlertCircle className="h-8 w-8 mb-2"/><p>{error}</p></div>;
    }
    if (transactions.length === 0) {
      return <div className="text-center p-8 text-gray-500"><Handshake className="mx-auto h-8 w-8 mb-2" /><p>All debts are already settled!</p></div>;
    }
    return (
      <ul className="space-y-4">
        {transactions.map((t, index) => (
          <li key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-red-100 text-red-700 flex items-center justify-center font-bold text-sm">
                    {t.from.name.charAt(0).toUpperCase()}
                </div>
                <span className="font-semibold text-red-700">{t.from.name}</span>
            </div>
            <div className="flex flex-col items-center">
                <span className="font-bold text-gray-800">${(t.amount / 100).toFixed(2)}</span>
                <div className="w-16 h-px bg-gray-300 relative my-1">
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 border-t border-r border-gray-400 rotate-45"></div>
                </div>
                <span className="text-xs text-gray-500">pays</span>
            </div>
             <div className="flex items-center gap-3">
                <span className="font-semibold text-green-700">{t.to.name}</span>
                <div className="w-8 h-8 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold text-sm">
                    {t.to.name.charAt(0).toUpperCase()}
                </div>
            </div>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={onClose}>
        {/* ... (Transition and Dialog structure is the same) ... */}
        <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-200" leaveFrom="opacity-100" leaveTo="opacity-0"><div className="fixed inset-0 bg-black bg-opacity-30" /></Transition.Child>
        <div className="fixed inset-0 overflow-y-auto"><div className="flex min-h-full items-center justify-center p-4 text-center">
        <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100" leave="ease-in duration-200" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95">
          <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
            <Dialog.Title as="h3" className="text-lg font-medium leading-6 text-gray-900 flex justify-between items-center">
              Settle Up Plan
              <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-200"><X size={20} /></button>
            </Dialog.Title>
            <div className="mt-4">{renderContent()}</div>
            <div className="mt-6 flex justify-between items-center">
              <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-transparent rounded-md hover:bg-gray-200">
                Cancel
              </button>
              <button 
                type="button" 
                onClick={handleSettleDebts} 
                disabled={isLoading || isSettling || transactions.length === 0}
                className="inline-flex items-center gap-2 justify-center px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 disabled:bg-green-300 disabled:cursor-not-allowed"
              >
                {isSettling ? <Loader2 className="animate-spin" size={16}/> : <ShieldCheck size={16}/>}
                {isSettling ? 'Settling...' : 'Mark as Settled'}
              </button>
            </div>
            {error && <p className="mt-2 text-sm text-center text-red-600">{error}</p>}
          </Dialog.Panel>
        </Transition.Child>
        </div></div>
      </Dialog>
    </Transition>
  );

//   function renderContent() {
//     if (isLoading) return <div className="flex justify-center items-center p-8"><Loader2 className="animate-spin h-8 w-8 text-gray-500" /></div>;
//     if (error && !isSettling) return <div className="flex flex-col items-center justify-center p-8 text-red-600"><AlertCircle className="h-8 w-8 mb-2"/><p>{error}</p></div>;
//     if (transactions.length === 0) return <div className="text-center p-8 text-gray-500"><Handshake className="mx-auto h-8 w-8 mb-2" /><p>All debts are already settled!</p></div>;
//     return (
//       <ul className="space-y-4">
//         {transactions.map((t, index) => (
//           <li key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
//             <div className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-red-100 text-red-700 flex items-center justify-center font-bold text-sm">{t.from.name.charAt(0).toUpperCase()}</div><span className="font-semibold text-red-700">{t.from.name}</span></div>
//             <div className="flex flex-col items-center"><span className="font-bold text-gray-800">${(t.amount / 100).toFixed(2)}</span><div className="w-16 h-px bg-gray-300 relative my-1"><div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 border-t border-r border-gray-400 rotate-45"></div></div><span className="text-xs text-gray-500">pays</span></div>
//             <div className="flex items-center gap-3"><span className="font-semibold text-green-700">{t.to.name}</span><div className="w-8 h-8 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold text-sm">{t.to.name.charAt(0).toUpperCase()}</div></div>
//           </li>
//         ))}
//       </ul>
//     );
//   };
}
