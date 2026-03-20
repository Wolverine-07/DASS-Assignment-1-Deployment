import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import API from '../../api/axios';
import toast from 'react-hot-toast';
import { HiMail, HiAcademicCap, HiLockClosed, HiSave, HiUserGroup } from 'react-icons/hi';

const INTEREST_OPTIONS = [
  'Technology', 'Coding', 'AI/ML', 'Web Development', 'Cybersecurity',
  'Music', 'Dance', 'Art', 'Photography', 'Film',
  'Sports', 'Cricket', 'Football', 'Basketball', 'Chess',
  'Literature', 'Debate', 'Quizzing', 'Writing',
  'Social Service', 'Entrepreneurship', 'Finance', 'Design'
];

const ParticipantProfile = () => {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    collegeName: user?.collegeName || '',
    contactNumber: user?.contactNumber || '',
    interests: user?.interests || [],
    followedOrganizers: (user?.followedOrganizers || []).map(o => o._id || o)
  });
  const [organizers, setOrganizers] = useState([]);
  const [loadingOrganizers, setLoadingOrganizers] = useState(true);
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [saving, setSaving] = useState(false);
  const [changingPass, setChangingPass] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');

  useEffect(() => {
    const fetchOrganizers = async () => {
      try {
        const res = await API.get('/organizers');
        setOrganizers(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingOrganizers(false);
      }
    };

    fetchOrganizers();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await API.put('/participants/profile', form);
      updateUser(res.data);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (passwords.newPassword !== passwords.confirmPassword) {
      return toast.error('Passwords do not match');
    }
    if (passwords.newPassword.length < 6) {
      return toast.error('Password must be at least 6 characters');
    }

    setChangingPass(true);
    try {
      await API.put('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword
      });
      toast.success('Password changed!');
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setChangingPass(false);
    }
  };

  const toggleInterest = (interest) => {
    setForm(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const toggleFollowedOrganizer = (organizerId) => {
    setForm(prev => ({
      ...prev,
      followedOrganizers: prev.followedOrganizers.includes(organizerId)
        ? prev.followedOrganizers.filter(id => id !== organizerId)
        : [...prev.followedOrganizers, organizerId]
    }));
  };

  return (
    <div className="page-container animate-fadeIn">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">My Profile</h1>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {['profile', 'security'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all
              ${activeTab === tab ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'profile' && (
        <div className="card p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Non-editable fields */}
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Email (non-editable)</label>
              <div className="flex items-center gap-2 input-field bg-gray-50 cursor-not-allowed">
                <HiMail className="w-5 h-5 text-gray-400" />
                {user?.email}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Participant Type (non-editable)</label>
              <div className="flex items-center gap-2 input-field bg-gray-50 cursor-not-allowed capitalize">
                <HiAcademicCap className="w-5 h-5 text-gray-400" />
                {user?.participantType}
              </div>
            </div>

            {/* Editable fields */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
              <input
                className="input-field"
                value={form.firstName}
                onChange={e => setForm({ ...form, firstName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
              <input
                className="input-field"
                value={form.lastName}
                onChange={e => setForm({ ...form, lastName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">College/Organization</label>
              <input
                className="input-field"
                value={form.collegeName}
                onChange={e => setForm({ ...form, collegeName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contact Number</label>
              <input
                className="input-field"
                value={form.contactNumber}
                onChange={e => setForm({ ...form, contactNumber: e.target.value })}
              />
            </div>
          </div>

          {/* Interests */}
          <div className="mt-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">Interests</label>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map(interest => (
                <button
                  key={interest}
                  onClick={() => toggleInterest(interest)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all
                    ${form.interests.includes(interest)
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                >
                  {interest}
                </button>
              ))}
            </div>
          </div>

          {/* Followed Clubs */}
          <div className="mt-6">
            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
              <HiUserGroup className="w-4 h-4" /> Followed Clubs
            </label>
            {loadingOrganizers ? (
              <p className="text-sm text-gray-400">Loading organizers...</p>
            ) : organizers.length === 0 ? (
              <p className="text-sm text-gray-400">No organizers available</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {organizers.map(org => {
                  const isSelected = form.followedOrganizers.includes(org._id);
                  return (
                    <button
                      key={org._id}
                      onClick={() => toggleFollowedOrganizer(org._id)}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                        isSelected
                          ? 'bg-primary-600 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {org.organizerName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button onClick={handleSave} disabled={saving} className="btn-primary mt-6 flex items-center gap-2">
            <HiSave className="w-5 h-5" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="card p-6 max-w-md">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Change Password</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
              <input
                type="password" className="input-field"
                value={passwords.currentPassword}
                onChange={e => setPasswords({ ...passwords, currentPassword: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
              <input
                type="password" className="input-field"
                value={passwords.newPassword}
                onChange={e => setPasswords({ ...passwords, newPassword: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
              <input
                type="password" className="input-field"
                value={passwords.confirmPassword}
                onChange={e => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              />
            </div>
            <button
              onClick={handleChangePassword}
              disabled={changingPass}
              className="btn-primary flex items-center gap-2"
            >
              <HiLockClosed className="w-5 h-5" />
              {changingPass ? 'Changing...' : 'Change Password'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ParticipantProfile;
