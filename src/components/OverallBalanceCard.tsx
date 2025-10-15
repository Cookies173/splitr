import { TrendingUp, TrendingDown, Scale } from 'lucide-react';

interface OverallBalanceCardProps {
  balance: number; // Balance in cents
}

export default function OverallBalanceCard({ balance }: OverallBalanceCardProps) {
  const amount = (Math.abs(balance) / 100).toFixed(2);

  // Scenario 1: User is owed money (positive balance)
  if (balance > 1) {
    return (
      <div className="p-6 bg-green-50 border border-green-200 rounded-lg shadow-md">
        <div className="flex items-center gap-4">
          <div className="flex-shrink-0 bg-green-100 rounded-full p-3">
            <TrendingUp className="h-6 w-6 text-green-700" />
          </div>
          <div>
            <p className="text-sm font-medium text-green-800">Overall, you get back</p>
            <p className="text-2xl font-bold text-green-900">₹{amount}</p>
          </div>
        </div>
      </div>
    );
  }

  // Scenario 2: User owes money (negative balance)
  if (balance < -1) {
    return (
       <div className="p-6 bg-red-50 border border-red-200 rounded-lg shadow-md">
        <div className="flex items-center gap-4">
          <div className="flex-shrink-0 bg-red-100 rounded-full p-3">
            <TrendingDown className="h-6 w-6 text-red-700" />
          </div>
          <div>
            <p className="text-sm font-medium text-red-800">Overall, you owe</p>
            <p className="text-2xl font-bold text-red-900">₹{amount}</p>
          </div>
        </div>
      </div>
    );
  }

  // Scenario 3: User is settled up (zero balance)
  return (
    <div className="p-6 bg-gray-50 border border-gray-200 rounded-lg shadow-md">
      <div className="flex items-center gap-4">
        <div className="flex-shrink-0 bg-gray-200 rounded-full p-3">
          <Scale className="h-6 w-6 text-gray-700" />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-800">You are all settled up</p>
          <p className="text-2xl font-bold text-gray-900">Great job!</p>
        </div>
      </div>
    </div>
  );
}
