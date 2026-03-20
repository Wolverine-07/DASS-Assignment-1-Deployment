import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';
import toast from 'react-hot-toast';
import { HiCheck, HiArrowRight } from 'react-icons/hi';

const INTEREST_OPTIONS = [
  'Technology', 'Coding', 'AI/ML', 'Web Development', 'Cybersecurity',
  'Music', 'Dance', 'Art', 'Photography', 'Film',
  'Sports', 'Cricket', 'Football', 'Basketball', 'Chess',
  'Literature', 'Debate', 'Quizzing', 'Writing',
  'Social Service', 'Entrepreneurship', 'Finance', 'Design'
];

const Onboarding = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [interests, setInterests] = useState([]);
  const [organizers, setOrganizers] = useState([]);
  const [selectedOrganizers, setSelectedOrganizers] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchOrganizers = async () => {
      try {
        const res = await API.get('/organizers');
        setOrganizers(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchOrganizers();
  }, []);

  const toggleInterest = (interest) => {
    setInterests(prev =>
      prev.includes(interest)
        ? prev.filter(i => i !== interest)
        : [...prev, interest]
    );
  };

  const toggleOrganizer = (orgId) => {
    setSelectedOrganizers(prev =>
      prev.includes(orgId)
        ? prev.filter(id => id !== orgId)
        : [...prev, orgId]
    );
  };

  const handleComplete = async () => {
    setLoading(true);
    try {
      const res = await API.put('/participants/onboarding', {
        interests,
        followedOrganizers: selectedOrganizers
      });
      updateUser(res.data);
      toast.success('Preferences saved!');
      navigate('/participant');
    } catch (err) {
      toast.error('Failed to save preferences');
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    setLoading(true);
    try {
      const res = await API.put('/participants/onboarding', {
        interests: [],
        followedOrganizers: []
      });
      updateUser(res.data);
      navigate('/participant');
    } catch (err) {
      navigate('/participant');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl animate-fadeIn">
        {/* Progress */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center space-x-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold
              ${step >= 1 ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-400'}`}>
              {step > 1 ? <HiCheck className="w-5 h-5" /> : '1'}
            </div>
            <div className={`w-20 h-1 rounded ${step > 1 ? 'bg-primary-600' : 'bg-gray-200'}`} />
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold
              ${step >= 2 ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-400'}`}>
              2
            </div>
          </div>
        </div>

        <div className="card-elevated p-8">
          {step === 1 && (
            <>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">What are you interested in?</h2>
              <p className="text-gray-500 mb-6">Select your areas of interest to get personalized recommendations</p>

              <div className="flex flex-wrap gap-2 mb-8">
                {INTEREST_OPTIONS.map(interest => (
                  <button
                    key={interest}
                    onClick={() => toggleInterest(interest)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all
                      ${interests.includes(interest)
                        ? 'bg-primary-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                  >
                    {interest}
                  </button>
                ))}
              </div>

              <div className="flex justify-between">
                <button onClick={handleSkip} className="text-gray-500 hover:text-gray-700 font-medium">
                  Skip for now
                </button>
                <button
                  onClick={() => setStep(2)}
                  className="btn-primary flex items-center gap-2"
                >
                  Next <HiArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Follow Clubs & Organizers</h2>
              <p className="text-gray-500 mb-6">Stay updated with events from your favorite clubs</p>

              {organizers.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                  {organizers.map(org => (
                    <button
                      key={org._id}
                      onClick={() => toggleOrganizer(org._id)}
                      className={`p-4 rounded-xl border-2 text-left transition-all
                        ${selectedOrganizers.includes(org._id)
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-gray-200 hover:border-gray-300'
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-accent-500 rounded-full flex items-center justify-center">
                          <span className="text-white font-bold">{org.organizerName?.[0]}</span>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{org.organizerName}</p>
                          <p className="text-xs text-gray-500 capitalize">{org.category}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 text-center py-8">No organizers available yet</p>
              )}

              <div className="flex justify-between">
                <button onClick={() => setStep(1)} className="btn-secondary">
                  Back
                </button>
                <button
                  onClick={handleComplete}
                  disabled={loading}
                  className="btn-primary flex items-center gap-2"
                >
                  {loading ? 'Saving...' : 'Get Started'} <HiArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
