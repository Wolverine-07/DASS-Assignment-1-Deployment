import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import API from '../../api/axios';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  HiUserGroup, HiCalendar, HiClipboardList, HiExclamationCircle,
  HiPlus, HiSearch
} from 'react-icons/hi';
import toast from 'react-hot-toast';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [organizers, setOrganizers] = useState([]);
  const [passwordResets, setPasswordResets] = useState([]);
  const [loading, setLoading] = useState(true);
  const location = useLocation();
  const getTabFromPath = () => {
    if (location.pathname === '/admin/organizers') return 'organizers';
    if (location.pathname === '/admin/password-resets') return 'resets';
    return 'dashboard';
  };
  const [activeTab, setActiveTab] = useState(getTabFromPath);

  useEffect(() => {
    setActiveTab(getTabFromPath());
  }, [location.pathname]);

  const [showCreate, setShowCreate] = useState(false);
  const [searchOrg, setSearchOrg] = useState('');
  const [resetComments, setResetComments] = useState({});
  const [createForm, setCreateForm] = useState({
    email: '', organizerName: '', description: '', category: ''
  });
  const [creating, setCreating] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState(null);

  useEffect(() => {
    fetchAll();
  }, []);

  const getOrganizerStatus = (organizer) => {
    if (organizer.isArchived) {
      return {
        label: 'Archived',
        className: 'bg-gray-100 text-gray-700'
      };
    }

    if (organizer.isActive === false) {
      return {
        label: 'Disabled',
        className: 'badge-danger'
      };
    }

    return {
      label: 'Active',
      className: 'badge-success'
    };
  };

  const fetchAll = async () => {
    try {
      const [statsRes, orgsRes, resetsRes] = await Promise.all([
        API.get('/admin/dashboard'),
        API.get('/admin/organizers'),
        API.get('/admin/password-resets')
      ]);
      setStats(statsRes.data);
      setOrganizers(orgsRes.data);
      setPasswordResets(resetsRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOrganizer = async (e) => {
    e.preventDefault();
    if (!createForm.organizerName) {
      toast.error('Organizer name is required');
      return;
    }
    setCreating(true);
    try {
      const res = await API.post('/admin/organizers', createForm);
      setOrganizers([res.data.organizer, ...organizers]);
      setCreatedCredentials({
        email: res.data.generatedEmail || res.data.organizer?.email,
        password: res.data.generatedPassword
      });
      toast.success('Organizer created!');
      setCreateForm({ email: '', organizerName: '', description: '', category: '' });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create organizer');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusAction = async (organizer, action) => {
    const prompts = {
      disable: `Disable ${organizer.organizerName}? They will not be able to log in.`,
      enable: `Enable ${organizer.organizerName}?`,
      archive: `Archive ${organizer.organizerName}? This will hide the club and block logins until restored.`,
      restore: `Restore ${organizer.organizerName}?`
    };

    if (prompts[action] && !confirm(prompts[action])) return;

    try {
      const res = await API.put(`/admin/organizers/${organizer._id}/status`, { action });
      toast.success(res.data.message || 'Organizer updated');
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update organizer');
    }
  };

  const handleDelete = async (organizer) => {
    if (!confirm(`Permanently delete ${organizer.organizerName}? This will remove the club account, all its events, registrations, and related reset requests.`)) return;
    try {
      await API.delete(`/admin/organizers/${organizer._id}`);
      setOrganizers(orgs => orgs.filter(o => o._id !== organizer._id));
      toast.success('Organizer permanently deleted');
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete organizer');
    }
  };

  const handleApproveReset = async (reqId) => {
    try {
      const adminComment = resetComments[reqId]?.trim();
      const res = await API.put(`/admin/password-resets/${reqId}/approve`, { adminComment });
      toast.success(`Approved! New password: ${res.data.newPassword}`, { duration: 10000 });
      setResetComments(prev => ({ ...prev, [reqId]: '' }));
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve');
    }
  };

  const handleRejectReset = async (reqId) => {
    try {
      const adminComment = resetComments[reqId]?.trim();
      await API.put(`/admin/password-resets/${reqId}/reject`, { adminComment });
      toast.success('Request rejected');
      setResetComments(prev => ({ ...prev, [reqId]: '' }));
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject');
    }
  };

  const handleForceReset = async (orgId) => {
    if (!confirm('Force reset this organizer\'s password?')) return;
    try {
      const res = await API.post(`/admin/organizers/${orgId}/reset-password`);
      toast.success(`New password: ${res.data.newPassword}`, { duration: 10000 });
    } catch (err) {
      toast.error('Failed to reset password');
    }
  };

  if (loading) return <LoadingSpinner size="lg" className="min-h-[60vh]" />;

  const filteredOrgs = searchOrg
    ? organizers.filter(o =>
        o.organizerName?.toLowerCase().includes(searchOrg.toLowerCase()) ||
        o.email?.toLowerCase().includes(searchOrg.toLowerCase())
      )
    : organizers;

  const pendingResets = passwordResets.filter(r => r.status === 'pending');

  return (
    <div className="page-container animate-fadeIn">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Admin Dashboard</h1>

      {/* Stats - shown on dashboard tab */}
      {activeTab === 'dashboard' && stats && (
        <div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Total Organizers', value: stats.totalOrganizers, icon: HiUserGroup, color: 'text-blue-600 bg-blue-100' },
            { label: 'Total Events', value: stats.totalEvents, icon: HiCalendar, color: 'text-green-600 bg-green-100' },
            { label: 'Total Registrations', value: stats.totalRegistrations, icon: HiClipboardList, color: 'text-purple-600 bg-purple-100' },
            { label: 'Pending Resets', value: pendingResets.length, icon: HiExclamationCircle, color: 'text-amber-600 bg-amber-100' },
          ].map((stat, i) => (
            <div key={i} className="card p-5 flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.color}`}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                <p className="text-sm text-gray-500">{stat.label}</p>
              </div>
            </div>
          ))}
          </div>

          {/* Recent activity summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="card p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Recent Organizers</h3>
              {organizers.slice(0, 5).map(org => (
                <div key={org._id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                  <div>
                    <p className="font-medium text-gray-800 text-sm">{org.organizerName || '—'}</p>
                    <p className="text-xs text-gray-400">{org.email}</p>
                  </div>
                  <span className={`badge text-xs ${getOrganizerStatus(org).className}`}>
                    {getOrganizerStatus(org).label}
                  </span>
                </div>
              ))}
              {organizers.length === 0 && <p className="text-sm text-gray-400">No organizers yet</p>}
            </div>
            <div className="card p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Pending Reset Requests</h3>
              {pendingResets.slice(0, 5).map(req => (
                <div key={req._id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                  <div>
                    <p className="font-medium text-gray-800 text-sm">{req.organizer?.organizerName}</p>
                    <p className="text-xs text-gray-400 truncate max-w-[200px]">{req.reason || 'No reason'}</p>
                  </div>
                  <span className="badge badge-warning text-xs">Pending</span>
                </div>
              ))}
              {pendingResets.length === 0 && <p className="text-sm text-gray-400">No pending requests</p>}
            </div>
          </div>
        </div>
      )}

      {/* Organizers Tab */}
      {activeTab === 'organizers' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="relative">
              <HiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input className="input-field pl-9 w-64" placeholder="Search organizers..."
                value={searchOrg} onChange={e => setSearchOrg(e.target.value)} />
            </div>
            <button onClick={() => { setShowCreate(!showCreate); setCreatedCredentials(null); }}
              className="btn-primary flex items-center gap-2">
              <HiPlus className="w-4 h-4" /> Add Organizer
            </button>
          </div>

          {/* Create Form */}
          {showCreate && (
            <div className="card p-6 border-2 border-primary-200">
              <h3 className="font-semibold text-gray-900 mb-4">Create New Organizer</h3>
              <form onSubmit={handleCreateOrganizer} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email (Optional)</label>
                  <input className="input-field" type="email" value={createForm.email}
                    onChange={e => setCreateForm({ ...createForm, email: e.target.value })}
                    placeholder="Leave blank to auto-generate" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Organization Name *</label>
                  <input className="input-field" value={createForm.organizerName}
                    onChange={e => setCreateForm({ ...createForm, organizerName: e.target.value })} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select className="input-field" value={createForm.category}
                    onChange={e => setCreateForm({ ...createForm, category: e.target.value })}>
                    <option value="">Select</option>
                    {['Technical', 'Cultural', 'Sports', 'Academic', 'Social', 'Workshop', 'Other'].map(c =>
                      <option key={c} value={c}>{c}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <input className="input-field" value={createForm.description}
                    onChange={e => setCreateForm({ ...createForm, description: e.target.value })} />
                </div>
                <div className="md:col-span-2">
                  <button type="submit" disabled={creating} className="btn-primary">
                    {creating ? 'Creating...' : 'Create Organizer'}
                  </button>
                </div>
              </form>
              {createdCredentials && (
                <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
                  <p className="text-sm text-green-800">
                    <strong>Login Email:</strong>{' '}
                    <code className="bg-green-100 px-2 py-0.5 rounded">{createdCredentials.email}</code>
                  </p>
                  <p className="text-sm text-green-800 mt-1">
                    <strong>Generated Password:</strong>{' '}
                    <code className="bg-green-100 px-2 py-0.5 rounded">{createdCredentials.password}</code>
                  </p>
                  <p className="text-xs text-green-600 mt-1">Share this with the organizer securely. They can change it later.</p>
                </div>
              )}
            </div>
          )}

          {/* Organizer List */}
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Organizer</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Email</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Category</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Mode</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrgs.map(org => (
                  <tr key={org._id} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium">{org.organizerName || '—'}</td>
                    <td className="py-3 px-4 text-gray-500">{org.email}</td>
                    <td className="py-3 px-4">{org.category || '—'}</td>
                    <td className="py-3 px-4">
                      <span className={`badge ${getOrganizerStatus(org).className}`}>
                        {getOrganizerStatus(org).label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500">
                      {org.isArchived ? 'Soft removed' : org.isActive === false ? 'Disabled login' : 'Live'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-2">
                        {!org.isArchived && (
                          <button
                            onClick={() => handleStatusAction(org, org.isActive === false ? 'enable' : 'disable')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium ${org.isActive === false ? 'bg-green-50 text-green-700 hover:bg-green-100' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'}`}
                          >
                            {org.isActive === false ? 'Enable' : 'Disable'}
                          </button>
                        )}
                        <button
                          onClick={() => handleStatusAction(org, org.isArchived ? 'restore' : 'archive')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium ${org.isArchived ? 'bg-green-50 text-green-700 hover:bg-green-100' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                        >
                          {org.isArchived ? 'Restore' : 'Archive'}
                        </button>
                        {!org.isArchived && (
                          <button onClick={() => handleForceReset(org._id)}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100">
                            Reset Password
                          </button>
                        )}
                        <button onClick={() => handleDelete(org)}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium bg-red-50 text-red-700 hover:bg-red-100">
                          Delete Permanently
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredOrgs.length === 0 && (
              <p className="text-center text-gray-400 py-8">No organizers found</p>
            )}
          </div>
        </div>
      )}

      {/* Password Resets Tab */}
      {activeTab === 'resets' && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left py-3 px-4 font-medium text-gray-500">Organizer</th>
                <th className="text-left py-3 px-4 font-medium text-gray-500">Email</th>
                <th className="text-left py-3 px-4 font-medium text-gray-500">Reason</th>
                <th className="text-left py-3 px-4 font-medium text-gray-500">Status</th>
                <th className="text-left py-3 px-4 font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {passwordResets.map(req => (
                <tr key={req._id} className="border-t border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4 font-medium">{req.organizer?.organizerName}</td>
                  <td className="py-3 px-4 text-gray-500">{req.organizer?.email}</td>
                  <td className="py-3 px-4 text-gray-600 max-w-xs">
                    <p className="truncate">{req.reason || '—'}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Requested: {new Date(req.createdAt).toLocaleString()}
                    </p>
                    {req.adminComment && (
                      <p className="text-xs text-gray-500 mt-0.5">Comment: {req.adminComment}</p>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`badge capitalize ${
                      req.status === 'pending' ? 'badge-warning' :
                      req.status === 'approved' ? 'badge-success' :
                      'badge-danger'
                    }`}>{req.status}</span>
                  </td>
                  <td className="py-3 px-4">
                    {req.status === 'pending' && (
                      <div className="space-y-2">
                        <input
                          className="input-field text-xs py-1"
                          placeholder="Optional admin comment"
                          value={resetComments[req._id] || ''}
                          onChange={e => setResetComments(prev => ({ ...prev, [req._id]: e.target.value }))}
                        />
                        <div className="flex gap-1">
                          <button onClick={() => handleApproveReset(req._id)}
                            className="px-3 py-1 bg-green-50 text-green-700 rounded-lg text-xs font-medium hover:bg-green-100">
                            Approve
                          </button>
                          <button onClick={() => handleRejectReset(req._id)}
                            className="px-3 py-1 bg-red-50 text-red-700 rounded-lg text-xs font-medium hover:bg-red-100">
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                    {req.status !== 'pending' && req.reviewedAt && (
                      <p className="text-xs text-gray-500">
                        Reviewed: {new Date(req.reviewedAt).toLocaleString()}
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {passwordResets.length === 0 && (
            <p className="text-center text-gray-400 py-8">No password reset requests</p>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
