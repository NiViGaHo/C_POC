import { useEffect, useState } from 'react';
import { AdminUsersScreen } from '@/react-app/components/screens/AdminUsersScreen';
import { isTestMode } from '@/react-app/testing/testMode';

type User = { id: string; email: string; role: 'admin' | 'operator' | 'viewer'; status: 'active' | 'invited' | 'inactive'; lastActive?: string };

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await fetch('/api/admin/users');
        if (res.ok) {
          const data = await res.json();
          setUsers(data);
        }
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  if (loading) return null;

  return <AdminUsersScreen users={users} />;
}



