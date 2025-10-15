// // components/CreateGroupForm.tsx
// 'use client';

// import { useState } from 'react';

// export default function CreateGroupForm() {
//   const [groupName, setGroupName] = useState('');
//   const [yourName, setYourName] = useState('');
//   const [isLoading, setIsLoading] = useState(false);
//   const [error, setError] = useState<string | null>(null);

//   const handleSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     setIsLoading(true);
//     setError(null);

//     try {
//       const res = await fetch('/api/groups', {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           groupName,
//           members: [{ name: yourName }],
//         }),
//       });

//       if (!res.ok) {
//         throw new Error('Failed to create group');
//       }

//       const newGroup = await res.json();
//       // TODO: Redirect to the new group's page, e.g., /groups/[groupId]
//       alert(`Group created! ID: ${newGroup.id}`);
      
//     } catch (err: any) {
//       setError(err.message);
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   return (
//     <form onSubmit={handleSubmit} className="space-y-4 p-8 border rounded-lg shadow-md bg-white">
//       <h2 className="text-2xl font-bold text-gray-800">Create a New Group</h2>
//       <div>
//         <label htmlFor="groupName" className="block text-sm font-medium text-gray-700">Group Name</label>
//         <input
//           id="groupName"
//           type="text"
//           value={groupName}
//           onChange={(e) => setGroupName(e.target.value)}
//           className="mt-1 block w-full px-3 py-2 border text-gray-900 border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
//           placeholder="e.g., Goa Trip"
//           required
//         />
//       </div>
//       <div>
//         <label htmlFor="yourName" className="block text-sm font-medium text-gray-700">Your Name</label>
//         <input
//           id="yourName"
//           type="text"
//           value={yourName}
//           onChange={(e) => setYourName(e.target.value)}
//           className="mt-1 block w-full px-3 py-2 border text-gray-900 border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
//           placeholder="e.g., Alice"
//           required
//         />
//       </div>
//       <button
//         type="submit"
//         disabled={isLoading}
//         className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-300"
//       >
//         {isLoading ? 'Creating...' : 'Create Group'}
//       </button>
//       {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
//     </form>
//   );
// }