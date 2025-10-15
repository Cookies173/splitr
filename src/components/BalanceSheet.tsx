'use client';

import { useState, useEffect } from 'react';
import { Scale, TrendingUp, TrendingDown, Loader2, AlertCircle, Landmark } from 'lucide-react';

interface Balance {
  userId: string;
  name: string;
  balance: number; // in cents
}

// We add onSettleUpClick to the props. This is the function to call when the button is clicked.
interface BalanceSheetProps {
  groupId: string;
  onSettleUpClick: () => void;
}

export default function BalanceSheet({ groupId, onSettleUpClick }: BalanceSheetProps) {
  const [balances, setBalances] = useState<Balance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchBalances = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/groups/${groupId}/balances`);
        if (!res.ok) throw new Error('Failed to fetch balances.');
        const data = await res.json();
        setBalances(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchBalances();
  }, [groupId]);

  const isSettled = balances.every(b => Math.abs(b.balance) < 1);

  const renderContent = () => {
    if (isLoading) return <div className="flex justify-center items-center p-8"><Loader2 className="animate-spin h-8 w-8 text-gray-500" /></div>;
    if (error) return <div className="flex flex-col items-center justify-center p-8 text-red-600"><AlertCircle className="h-8 w-8 mb-2"/><p>Error loading balances.</p></div>;
    if (isSettled) return <div className="text-center p-8 text-gray-500"><Scale className="mx-auto h-8 w-8 mb-2" /><p>All balances are settled!</p></div>;
    return (
      <ul className="space-y-3">
        {balances.map(({ userId, name, balance }) => {
          const amount = Math.abs(balance / 100).toFixed(2);
          if (balance > 1) return <li key={userId} className="flex items-center justify-between text-green-600"><span className="flex items-center gap-2"><TrendingUp size={18} /> {name} gets back</span><span className="font-bold">${amount}</span></li>;
          if (balance < -1) return <li key={userId} className="flex items-center justify-between text-red-600"><span className="flex items-center gap-2"><TrendingDown size={18} /> {name} owes</span><span className="font-bold">${amount}</span></li>;
          return null;
        })}
      </ul>
    );
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Group Balances</h2>
      {renderContent()}
      <div className="mt-6 border-t pt-4">
        <button
          onClick={onSettleUpClick} // This onClick now correctly calls the prop from the parent
          disabled={isLoading || isSettled}
          className="w-full flex justify-center items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed"
        >
          <Landmark size={16} />
          Settle Up
        </button>
      </div>
    </div>
  );
}