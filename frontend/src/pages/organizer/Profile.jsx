import { useState, useEffect } from 'react';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { HiUser, HiShieldCheck, HiKey, HiGlobeAlt, HiChat } from 'react-icons/hi';

const categories = [
  'Technical', 'Cultural', 'Sports', 'Academic', 'Social',
  'Workshop', 'Hackathon', 'Seminar', 'Competition', 'Other'
];

const OrganizerProfile = () => {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    organizerName: '',
    description: '',
    category: '',
    contactEmail: '',
    discordWebhookUrl: ''
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [resetRequests, setResetRequests] = useState([]);
  const [resetReason, setResetReason] = useState('');
  const [requestingReset, setRequestingReset] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        organizerName: user.organizerName || '',
        description: user.description || '',
        category: user.category || '',
        contactEmail: user.contactEmail || '',
        discordWebhookUrl: user.discordWebhookUrl || ''
      });
    }
    fetchResetStatus();
  }, [user]);

  const fetchResetStatus = async () => {
    try {
      const res = await API.get('/password-reset/status');
      const requests = res.data.requests || (Array.isArray(res.data) ? res.data : []);
      setResetRequests(requests);
    } catch (err) {
      setResetRequests([]);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const res = await API.put('/organizers/profile', form);
      updateUser(res.data);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    try {
      await API.put('/auth/change-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      toast.success('Password changed!');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    }
  };

  const handleResetRequest = async () => {
    setRequestingReset(true);
    try {
      await API.post('/password-reset/request', {
        reason: resetReason.trim() || undefined
      });
      toast.success('Password reset requested');
      setResetReason('');
      fetchResetStatus();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to request reset');
    } finally {
      setRequestingReset(false);
    }
  };

  const pendingReset = resetRequests.find(req => req.status === 'pending');

  return (
    <div className="page-container animate-fadeIn">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Profile Settings</h1>

      <div className="flex gap-2 mb-6 border-b border-gray-200 pb-2">
        {[
          { key: 'profile', label: 'Organization', icon: HiUser },
          { key: 'security', label: 'Security', icon: HiShieldCheck }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all
              ${activeTab === tab.key ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
          >
            <tab.icon className="w-4 h-4" /> {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'profile' && (
        <div className="card p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input className="input-field bg-gray-50 cursor-not-allowed" value={user?.email || ''} disabled />
            <p className="text-xs text-gray-400 mt-1">Email cannot be changed</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Organization Name *</label>
            <input className="input-field" value={form.organizerName}
              onChange={e => setForm({ ...form, organizerName: e.target.value })} />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea className="input-field" rows="4" value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              placeholder="Tell participants about your organization..." />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <select className="input-field" value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}>
                <option value="">Select category</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <HiGlobeAlt className="w-4 h-4" /> Contact Email
              </label>
              <input className="input-field" type="email" value={form.contactEmail}
                onChange={e => setForm({ ...form, contactEmail: e.target.value })}
                placeholder="public@org.com" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
              <HiChat className="w-4 h-4" /> Discord Webhook URL
            </label>
            <input className="input-field" value={form.discordWebhookUrl}
              onChange={e => setForm({ ...form, discordWebhookUrl: e.target.value })}
              placeholder="https://discord.com/api/webhooks/..." />
            <p className="text-xs text-gray-400 mt-1">Receive notifications when participants register</p>
          </div>

          <button onClick={handleSave} disabled={loading} className="btn-primary">
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Change Password */}
          <div className="card p-6">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <HiShieldCheck className="w-5 h-5 text-primary-600" /> Change Password
            </h3>
            <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
                <input className="input-field" type="password" value={passwordForm.currentPassword}
                  onChange={e => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                <input className="input-field" type="password" value={passwordForm.newPassword}
                  onChange={e => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                <input className="input-field" type="password" value={passwordForm.confirmPassword}
                  onChange={e => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} required />
              </div>
              <button type="submit" className="btn-primary">Update Password</button>
            </form>
          </div>

          {/* Password Reset Request (for admin) */}
          <div className="card p-6">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <HiKey className="w-5 h-5 text-amber-500" /> Request Password Reset (via Admin)
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              If you've forgotten your password, request a reset from the admin. They will review and provide a new password.
            </p>
            {pendingReset && (
              <div className="mb-4 rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-700">
                You already have a pending reset request submitted on {format(new Date(pendingReset.createdAt), 'MMM dd, yyyy h:mm a')}.
              </div>
            )}

            <div className="space-y-3">
              <textarea
                className="input-field"
                rows="3"
                placeholder="Optional reason for admin review"
                value={resetReason}
                onChange={e => setResetReason(e.target.value)}
                maxLength={500}
                disabled={!!pendingReset || requestingReset}
              />
              <button
                onClick={handleResetRequest}
                disabled={!!pendingReset || requestingReset}
                className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {requestingReset ? 'Submitting...' : pendingReset ? 'Pending Request Exists' : 'Request Password Reset'}
              </button>
            </div>

            <div className="mt-5 border-t border-gray-100 pt-4">
              <h4 className="text-sm font-semibold text-gray-800 mb-3">Recent Reset Request History</h4>
              {resetRequests.length === 0 ? (
                <p className="text-sm text-gray-400">No reset requests yet.</p>
              ) : (
                <div className="space-y-2">
                  {resetRequests.map((request) => (
                    <div key={request._id} className="rounded-lg border border-gray-100 px-3 py-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-gray-500">{format(new Date(request.createdAt), 'MMM dd, yyyy h:mm a')}</p>
                        <span className={`badge capitalize ${
                          request.status === 'pending' ? 'badge-warning' :
                          request.status === 'approved' ? 'badge-success' :
                          'badge-danger'
                        }`}>
                          {request.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 mt-1">Reason: {request.reason || 'No reason provided'}</p>
                      {request.adminComment && (
                        <p className="text-sm text-gray-600 mt-1">Admin comment: {request.adminComment}</p>
                      )}
                      {request.reviewedAt && (
                        <p className="text-xs text-gray-500 mt-1">
                          Reviewed on {format(new Date(request.reviewedAt), 'MMM dd, yyyy h:mm a')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrganizerProfile;
