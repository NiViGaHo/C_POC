import React from 'react';

type User = { id: string; email: string; role: 'admin' | 'operator' | 'viewer'; status: 'active' | 'invited' | 'inactive'; lastActive?: string };

interface AdminUsersScreenProps {
  users?: User[];
}

export function AdminUsersScreen({ users = [] }: AdminUsersScreenProps) {
  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold">Admin Users</h1>
      <p className="text-sm text-muted-foreground">
        User administration coming soon. Found {users.length} users.
      </p>
    </div>
  );
}


