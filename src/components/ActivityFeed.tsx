import { Activity } from '@prisma/client';
import { List } from 'lucide-react';

interface ActivityFeedProps {
  activities: Activity[];
}

// A helper to format dates nicely
function formatRelativeTime(date: Date) {
    const now = new Date();
    const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
    const minutes = Math.round(seconds / 60);
    const hours = Math.round(minutes / 60);
    const days = Math.round(hours / 24);

    if (seconds < 60) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function ActivityFeed({ activities }: ActivityFeedProps) {
  if (activities.length === 0) {
    return (
        <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Activity</h2>
            <div className="text-center py-8 text-gray-500">
                <List className="mx-auto h-8 w-8 mb-2"/>
                <p>No activity in this group yet.</p>
            </div>
        </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">Activity</h2>
      <ul className="space-y-4">
        {activities.map(activity => (
          <li key={activity.id} className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-200 mt-1"/>
            <div className="flex-1">
                <p className="text-sm text-gray-800">{activity.text}</p>
                <p className="text-xs text-gray-500">{formatRelativeTime(activity.createdAt)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
