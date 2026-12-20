import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from './supabaseClient';

type AdminUser = {
  id: string;
  full_name: string;
  email: string;
  role: string;
  can_approve_builds: boolean;
  can_manage_inventory: boolean;
};

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [admin, setAdmin] = useState<AdminUser | null>(null);

  // Keep admin logged in on page refresh
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        verifyAdmin(session.user.id);
      }
    });
  }, []);

  async function verifyAdmin(userId: string) {
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('id, full_name, email, role')
      .eq('id', userId)
      .single();

    if (profileErr || !profile || !['admin', 'staff'].includes(profile.role)) {
      await supabase.auth.signOut();
      setAdmin(null);
      setError('Access denied. Admin or staff account required.');
      return;
    }

    const { data: adminRow, error: adminErr } = await supabase
      .from('admins')
      .select('status, can_approve_builds, can_manage_inventory')
      .eq('admin_id', userId)
      .single();

    if (adminErr || !adminRow || adminRow.status !== 'active') {
      await supabase.auth.signOut();
      setAdmin(null);
      setError('Your admin account is not active.');
      return;
    }

    setAdmin({
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      role: profile.role,
      can_approve_builds: adminRow.can_approve_builds,
      can_manage_inventory: adminRow.can_manage_inventory,
    });
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { data, error: signInErr } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInErr || !data.user) {
      setError(signInErr?.message || 'Invalid email or password.');
      setLoading(false);
      return;
    }

    await verifyAdmin(data.user.id);
    setLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setAdmin(null);
    setEmail('');
    setPassword('');
  }

  if (admin) {
    return (
      <div>
        <h1>BikeZilla Admin Panel</h1>
        <p>Welcome, {admin.full_name} ({admin.role})</p>
        <p>Email: {admin.email}</p>
        <p>Can Approve Builds: {admin.can_approve_builds ? 'Yes' : 'No'}</p>
        <p>Can Manage Inventory: {admin.can_manage_inventory ? 'Yes' : 'No'}</p>
        <button onClick={handleLogout}>Log Out</button>
      </div>
    );
  }

  return (
    <div>
      <h1>BikeZilla Admin Login</h1>
      <form onSubmit={handleLogin}>
        <div>
          <label htmlFor="email">Email: </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <br />
        <div>
          <label htmlFor="password">Password: </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <br />
        {error && <p>{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Logging in...' : 'Log In'}
        </button>
      </form>
    </div>
  );
}