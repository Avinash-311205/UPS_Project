import type { AuthUser } from '../auth/session';

export default function RootDashboard({ user }: { user: AuthUser }) {
  console.log('Rendering RootDashboard with user', user);
  return (
    <div className="space-y-6 text-black">
      <h2 className="text-3xl font-bold text-indigo-800">Root Dashboard</h2>
      <p className="text-gray-700">Welcome, {user.name}! You have full administrative access.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-white rounded shadow">
          <h3 className="font-medium text-gray-800 mb-2">System Overview</h3>
          <p className="text-sm text-gray-600">Quick stats about all systems.</p>
        </div>
        <div className="p-4 bg-white rounded shadow">
          <h3 className="font-medium text-gray-800 mb-2">User Management</h3>
          <p className="text-sm text-gray-600">Create, edit, and remove platform users.</p>
        </div>
      </div>
    </div>
  );
}
