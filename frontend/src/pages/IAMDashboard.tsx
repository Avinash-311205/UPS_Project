import type { AuthUser } from '../auth/session';

/**
 * IAM‑level dashboard displayed for users with accountType === 'IAM'.
 * Extend this component with IAM‑specific widgets as needed.
 */
export default function IAMDashboard({ user }: { user: AuthUser }) {
  console.log('Rendering IAMDashboard with user', user);
  return (
    <div className="space-y-6 text-black">
      <h2 className="text-3xl font-bold text-indigo-800">IAM Dashboard</h2>
      <p className="text-gray-700">Welcome, {user.name}! You have IAM‑level access.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-white rounded shadow">
          <h3 className="font-medium text-gray-800 mb-2">My Permissions</h3>
          <p className="text-sm text-gray-600">Review and request additional permissions.</p>
        </div>
        <div className="p-4 bg-white rounded shadow">
          <h3 className="font-medium text-gray-800 mb-2">Team Directory</h3>
          <p className="text-sm text-gray-600">View users and groups you belong to.</p>
        </div>
      </div>
    </div>
  );
}
