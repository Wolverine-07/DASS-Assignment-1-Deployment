import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { HiMail, HiLockClosed, HiUser, HiPhone, HiAcademicCap } from 'react-icons/hi';

const Register = () => {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    participantType: 'iiit',
    collegeName: '',
    contactNumber: ''
  });
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (form.password !== form.confirmPassword) {
      return toast.error('Passwords do not match');
    }
    if (form.password.length < 6) {
      return toast.error('Password must be at least 6 characters');
    }

    setLoading(true);
    try {
      await register(form);
      toast.success('Account created successfully!');
      navigate('/onboarding');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left: Decorative */}
      <div className="hidden lg:flex flex-1 bg-gradient-to-br from-accent-600 via-primary-700 to-primary-800 items-center justify-center p-12">
        <div className="max-w-md text-white">
          <h2 className="text-4xl font-bold mb-6">Join the Felicity Fest</h2>
          <p className="text-primary-100 text-lg mb-8">
            Create your account and never miss a campus event again.
          </p>
          <div className="space-y-4">
            {['Personalized event recommendations', 'Real-time event updates', 'QR-based check-in system'].map((text, i) => (
              <div key={i} className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">✓</span>
                </div>
                <span className="text-primary-100">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Form */}
      <div className="flex-1 flex items-center justify-center p-8 overflow-y-auto">
        <div className="w-full max-w-md animate-fadeIn">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-gradient-to-br from-primary-600 to-accent-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <span className="text-white font-bold text-2xl">E</span>
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Create Account</h1>
            <p className="text-gray-500 mt-2">Sign up as a participant</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Participant Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">I am a</label>
              <div className="flex gap-3">
                {[
                  { value: 'iiit', label: 'IIIT Student' },
                  { value: 'external', label: 'External' }
                ].map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setForm({ ...form, participantType: opt.value })}
                    className={`flex-1 py-2.5 px-4 rounded-lg border-2 text-sm font-medium transition-all
                      ${form.participantType === opt.value
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-200 text-gray-500 hover:border-gray-300'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                <input
                  name="firstName" className="input-field" placeholder="John"
                  value={form.firstName} onChange={handleChange} required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                <input
                  name="lastName" className="input-field" placeholder="Doe"
                  value={form.lastName} onChange={handleChange} required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <div className="relative">
                <HiMail className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                <input
                  type="email" name="email" className="input-field pl-10"
                  placeholder={form.participantType === 'iiit' ? 'you@iiit.ac.in' : 'you@example.com'}
                  value={form.email} onChange={handleChange} required
                />
              </div>
              {form.participantType === 'iiit' && (
                <p className="text-xs text-gray-500 mt-1">Must use IIIT email domain</p>
              )}
            </div>

            {form.participantType === 'external' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">College/Organization</label>
                <input
                  name="collegeName" className="input-field"
                  placeholder="Your institution"
                  value={form.collegeName} onChange={handleChange}
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contact Number</label>
              <div className="relative">
                <HiPhone className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                <input
                  name="contactNumber" className="input-field pl-10"
                  placeholder="+91 XXXXXXXXXX"
                  value={form.contactNumber} onChange={handleChange}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <div className="relative">
                <HiLockClosed className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                <input
                  type="password" name="password" className="input-field pl-10"
                  placeholder="Min 6 characters"
                  value={form.password} onChange={handleChange} required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
              <div className="relative">
                <HiLockClosed className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                <input
                  type="password" name="confirmPassword" className="input-field pl-10"
                  placeholder="Repeat password"
                  value={form.confirmPassword} onChange={handleChange} required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 font-medium hover:text-primary-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
