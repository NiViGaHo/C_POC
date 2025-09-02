import { useEffect, useState } from 'react';
import { AdminUsersScreen } from '@/react-app/components/screens/AdminUsersScreen';
import { isTestMode } from '@/react-app/testing/testMode';
import { api } from '@/react-app/services/api';

type User = { id: string; email: string; role: 'admin' | 'operator' | 'viewer'; status: 'active' | 'invited' | 'inactive'; lastActive?: string };

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const data = await api.get<User[]>('/api/admin/users');
        setUsers(data);
      } catch (error) {
        console.error('Failed to fetch users:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  if (loading) return null;

  return <AdminUsersScreen users={users} />;
}



