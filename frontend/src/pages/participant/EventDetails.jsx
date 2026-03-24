import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import DiscussionForum from '../../components/DiscussionForum';
import FeedbackSection from '../../components/FeedbackSection';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  HiCalendar, HiLocationMarker, HiCurrencyRupee, HiUserGroup,
  HiTag, HiClock, HiArrowLeft, HiTicket, HiShieldCheck
} from 'react-icons/hi';

const EventDetails = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [feedbackSummary, setFeedbackSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [registered, setRegistered] = useState(null);
  const [formResponses, setFormResponses] = useState({});
  const [customFiles, setCustomFiles] = useState({});
  const [merchSelections, setMerchSelections] = useState([]);
  const [paymentProof, setPaymentProof] = useState(null);
  const [showRegForm, setShowRegForm] = useState(false);

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const [eventRes, regRes] = await Promise.all([
          API.get(`/events/${id}`),
          user ? API.get('/participants/registrations').catch(() => ({ data: [] })) : Promise.resolve({ data: [] })
        ]);
        setEvent(eventRes.data.event);
        setFeedbackSummary(eventRes.data.feedbackSummary);

        const myReg = regRes.data.find(r => r.event?._id === id);
        if (myReg) setRegistered(myReg);
      } catch (err) {
        console.error(err);
        toast.error('Failed to load event');
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [id, user]);

  const canRegister = () => {
    if (!event || registered) return false;
    if (event.status !== 'published' && event.status !== 'ongoing') return false;
    if (new Date() > new Date(event.registrationDeadline)) return false;
    if (
      event.type === 'merchandise' &&
      Array.isArray(event.merchandiseItems) &&
      event.merchandiseItems.length > 0 &&
      event.merchandiseItems.every(item => (item.stock || 0) <= 0)
    ) {
      return false;
    }
    if (event.registrationLimit > 0 && event.registrationCount >= event.registrationLimit) return false;
    if (event.eligibility === 'iiit_only' && user?.participantType !== 'iiit') return false;
    if (event.eligibility === 'external_only' && user?.participantType === 'iiit') return false;
    return true;
  };

  const handleRegister = async () => {
    setRegistering(true);
    try {
      const formData = new FormData();
      formData.append('formResponses', JSON.stringify(formResponses));

      const customFileEntries = Object.entries(customFiles).filter(([, file]) => !!file);
      if (customFileEntries.length > 0) {
        formData.append('customFileLabels', JSON.stringify(customFileEntries.map(([label]) => label)));
        customFileEntries.forEach(([, file]) => {
          formData.append('customFiles', file);
        });
      }

      if (event.type === 'merchandise') {
        formData.append('merchandiseSelections', JSON.stringify(merchSelections));
      }

      if (paymentProof) {
        formData.append('paymentProof', paymentProof);
      }

      const res = await API.post(`/events/${id}/register`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setRegistered(res.data);
      toast.success('Registration successful!');
      setShowRegForm(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setRegistering(false);
    }
  };

  if (loading) return <LoadingSpinner size="lg" className="min-h-[60vh]" />;
  if (!event) return <div className="page-container">Event not found</div>;

  const deadlinePassed = new Date() > new Date(event.registrationDeadline);
  const isOutOfStock =
    event.type === 'merchandise' &&
    Array.isArray(event.merchandiseItems) &&
    event.merchandiseItems.length > 0 &&
    event.merchandiseItems.every(item => (item.stock || 0) <= 0);
  const isFull = event.registrationLimit > 0 && event.registrationCount >= event.registrationLimit;

  return (
    <div className="page-container animate-fadeIn">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-500 hover:text-gray-700 mb-6">
        <HiArrowLeft className="w-5 h-5" /> Back
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2">
          {/* Hero */}
          <div className="card overflow-hidden mb-6">
            <div className="h-64 bg-gradient-to-br from-primary-500 to-accent-500 relative">
              {event.image ? (
                <img src={event.image} alt={event.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <HiCalendar className="w-24 h-24 text-white/20" />
                </div>
              )}
              <div className="absolute top-4 left-4 flex gap-2">
                <span className={`badge ${event.type === 'merchandise' ? 'bg-amber-100 text-amber-700' : 'badge-primary'} capitalize`}>
                  {event.type}
                </span>
                <span className={`badge capitalize ${
                  event.status === 'published' ? 'badge-success' :
                  event.status === 'ongoing' ? 'bg-blue-100 text-blue-700' :
                  event.status === 'completed' ? 'bg-purple-100 text-purple-700' :
                  'badge-danger'
                }`}>{event.status}</span>
              </div>
            </div>

            <div className="p-6">
              <h1 className="text-3xl font-bold text-gray-900 mb-3">{event.name}</h1>

              {event.organizer && (
                <p className="text-primary-600 font-medium mb-4">
                  by {event.organizer.organizerName}
                  <span className="text-gray-400 text-sm ml-2">• {event.organizer.category}</span>
                </p>
              )}

              <div className="prose prose-gray max-w-none">
                <p className="text-gray-600 whitespace-pre-wrap">{event.description}</p>
              </div>

              {event.tags?.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {event.tags.map((tag, i) => (
                    <span key={i} className="badge bg-gray-100 text-gray-600">
                      <HiTag className="w-3 h-3 mr-1" />{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Merchandise Items */}
          {event.type === 'merchandise' && event.merchandiseItems?.length > 0 && (
            <div className="card p-6 mb-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Available Items</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {event.merchandiseItems.map((item, i) => (
                  <div key={item._id || i} className="border border-gray-200 rounded-xl p-4">
                    <h3 className="font-semibold text-gray-900">{item.name}</h3>
                    <p className="text-primary-600 font-bold text-lg mt-1">₹{item.price}</p>
                    <p className="text-sm text-gray-500 mt-1">Stock: {item.stock}</p>
                    {item.sizes?.length > 0 && (
                      <div className="flex gap-1 mt-2">
                        {item.sizes.map(s => (
                          <span key={s} className="text-xs px-2 py-0.5 bg-gray-100 rounded">{s}</span>
                        ))}
                      </div>
                    )}
                    {item.colors?.length > 0 && (
                      <div className="flex gap-1 mt-1">
                        {item.colors.map(c => (
                          <span key={c} className="text-xs px-2 py-0.5 bg-gray-100 rounded">{c}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Discussion Forum (registered participants only) */}
          {(event.status === 'published' || event.status === 'ongoing') && (
            registered && registered.status !== 'cancelled' && registered.status !== 'rejected' ? (
              <DiscussionForum eventId={event._id} title="Participant Discussion" />
            ) : (
              <div className="card p-5 mb-6">
                <h3 className="font-semibold text-gray-900 mb-1">Participant Discussion</h3>
                <p className="text-sm text-gray-500">
                  Register for this event to join the real-time discussion forum.
                </p>
              </div>
            )
          )}

          {/* Feedback for completed events */}
          {event.status === 'completed' && (
            <FeedbackSection eventId={event._id} registered={registered} />
          )}
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-1">
          {/* Event Info Card */}
          <div className="card p-6 mb-6 sticky top-20">
            <h3 className="font-semibold text-gray-900 mb-4">Event Details</h3>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <HiCalendar className="w-5 h-5 text-primary-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Date</p>
                  <p className="text-sm text-gray-500">
                    {format(new Date(event.startDate), 'MMM dd, yyyy h:mm a')}
                    <br />to {format(new Date(event.endDate), 'MMM dd, yyyy h:mm a')}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <HiClock className="w-5 h-5 text-primary-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Registration Deadline</p>
                  <p className={`text-sm ${deadlinePassed ? 'text-red-500' : 'text-gray-500'}`}>
                    {format(new Date(event.registrationDeadline), 'MMM dd, yyyy h:mm a')}
                    {deadlinePassed && ' (Passed)'}
                  </p>
                </div>
              </div>

              {event.venue && (
                <div className="flex items-start gap-3">
                  <HiLocationMarker className="w-5 h-5 text-primary-500 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">Venue</p>
                    <p className="text-sm text-gray-500">{event.venue}</p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3">
                <HiCurrencyRupee className="w-5 h-5 text-primary-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Fee</p>
                  <p className="text-sm text-gray-500">{event.fee > 0 ? `₹${event.fee}` : 'Free'}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <HiUserGroup className="w-5 h-5 text-primary-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Registrations</p>
                  <p className="text-sm text-gray-500">
                    {event.registrationCount}{event.registrationLimit > 0 ? ` / ${event.registrationLimit}` : ''}
                    {isFull && <span className="text-red-500 ml-2">(Full)</span>}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <HiShieldCheck className="w-5 h-5 text-primary-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-900">Eligibility</p>
                  <p className="text-sm text-gray-500 capitalize">{event.eligibility?.replace('_', ' ')}</p>
                </div>
              </div>
            </div>

            {/* Registration Button */}
            <div className="mt-6 pt-6 border-t border-gray-100">
              {registered ? (
                <div className="text-center">
                  {registered.status === 'pending' ? (
                    <>
                      <div className="badge badge-warning text-base px-4 py-2 mb-2">
                        <HiClock className="w-4 h-4 mr-2" /> Payment Pending
                      </div>
                      <p className="text-sm text-gray-500">Ref: {registered.ticketId}</p>
                      <p className="text-xs text-gray-400 mt-1">Your ticket will be available after the organizer approves your payment.</p>
                    </>
                  ) : (
                    <>
                      <div className="badge badge-success text-base px-4 py-2 mb-2">
                        <HiTicket className="w-4 h-4 mr-2" /> Registered
                      </div>
                      <p className="text-sm text-gray-500">Ticket: {registered.ticketId}</p>
                      <button
                        onClick={() => navigate(`/participant/ticket/${registered.ticketId}`)}
                        className="btn-secondary w-full mt-3"
                      >
                        View Ticket
                      </button>
                    </>
                  )}
                </div>
              ) : canRegister() ? (
                <>
                  {!showRegForm ? (
                    <button
                      onClick={() => setShowRegForm(true)}
                      className="btn-primary w-full"
                    >
                      {event.type === 'merchandise' ? 'Purchase Now' : 'Register Now'}
                    </button>
                  ) : (
                    <div className="space-y-4 animate-fadeIn">
                      <h4 className="font-medium text-gray-900">Registration Form</h4>

                      {/* Custom form fields */}
                      {event.customForm?.map((field, i) => (
                        <div key={i}>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            {field.label} {field.required && <span className="text-red-500">*</span>}
                          </label>
                          {field.type === 'textarea' ? (
                            <textarea
                              className="input-field"
                              placeholder={field.placeholder}
                              required={field.required}
                              onChange={e => setFormResponses({ ...formResponses, [field.label]: e.target.value })}
                            />
                          ) : field.type === 'dropdown' ? (
                            <select
                              className="input-field"
                              required={field.required}
                              onChange={e => setFormResponses({ ...formResponses, [field.label]: e.target.value })}
                            >
                              <option value="">Select...</option>
                              {field.options?.map(opt => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          ) : field.type === 'radio' ? (
                            <div className="space-y-1">
                              {field.options?.map(opt => (
                                <label key={opt} className="flex items-center gap-2">
                                  <input
                                    type="radio" name={field.label}
                                    value={opt}
                                    onChange={e => setFormResponses({ ...formResponses, [field.label]: e.target.value })}
                                  />
                                  <span className="text-sm">{opt}</span>
                                </label>
                              ))}
                            </div>
                          ) : field.type === 'checkbox' ? (
                            <div className="space-y-1">
                              {field.options?.map(opt => (
                                <label key={opt} className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    onChange={e => {
                                      const current = formResponses[field.label] || [];
                                      setFormResponses({
                                        ...formResponses,
                                        [field.label]: e.target.checked
                                          ? [...current, opt]
                                          : current.filter(v => v !== opt)
                                      });
                                    }}
                                  />
                                  <span className="text-sm">{opt}</span>
                                </label>
                              ))}
                            </div>
                          ) : field.type === 'file' ? (
                            <div>
                              <input
                                type="file"
                                className="input-field"
                                required={field.required}
                                onChange={e => {
                                  const file = e.target.files?.[0];
                                  setCustomFiles(prev => ({ ...prev, [field.label]: file || null }));
                                  setFormResponses({ ...formResponses, [field.label]: file?.name || '' });
                                }}
                              />
                              {customFiles[field.label] && (
                                <p className="text-xs text-gray-500 mt-1">Selected: {customFiles[field.label].name}</p>
                              )}
                            </div>
                          ) : (
                            <input
                              type={field.type || 'text'}
                              className="input-field"
                              placeholder={field.placeholder}
                              required={field.required}
                              onChange={e => setFormResponses({ ...formResponses, [field.label]: e.target.value })}
                            />
                          )}
                        </div>
                      ))}

                      {/* Merchandise selections */}
                      {event.type === 'merchandise' && event.merchandiseItems?.map((item, i) => (
                        <div key={i} className="border border-gray-200 rounded-lg p-3">
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              onChange={e => {
                                if (e.target.checked) {
                                  setMerchSelections([...merchSelections, {
                                    itemId: item._id,
                                    itemName: item.name,
                                    size: item.sizes?.[0] || '',
                                    color: item.colors?.[0] || '',
                                    quantity: 1,
                                    price: item.price
                                  }]);
                                } else {
                                  setMerchSelections(merchSelections.filter(s => s.itemId !== item._id));
                                }
                              }}
                            />
                            <span className="font-medium">{item.name} - ₹{item.price}</span>
                          </label>
                        </div>
                      ))}

                      {/* Payment Proof */}
                      {event.fee > 0 && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Payment Proof (optional)
                          </label>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            onChange={e => setPaymentProof(e.target.files[0])}
                            className="input-field"
                          />
                        </div>
                      )}

                      <div className="flex gap-3">
                        <button
                          onClick={() => {
                            setShowRegForm(false);
                            setCustomFiles({});
                          }}
                          className="btn-secondary flex-1"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleRegister}
                          disabled={registering}
                          className="btn-primary flex-1"
                        >
                          {registering ? 'Processing...' : 'Confirm'}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center text-sm text-gray-500">
                  {!user && 'Login to register'}
                  {user && deadlinePassed && 'Registration deadline has passed'}
                  {user && !deadlinePassed && isOutOfStock && 'All merchandise items are out of stock'}
                  {user && !deadlinePassed && !isOutOfStock && isFull && 'Event is full'}
                </div>
              )}
            </div>

            {/* Feedback Summary */}
            {feedbackSummary && (
              <div className="mt-6 pt-6 border-t border-gray-100">
                <h4 className="font-medium text-gray-900 mb-2">Rating</h4>
                <div className="flex items-center gap-2">
                  <span className="text-3xl font-bold text-yellow-500">★ {feedbackSummary.averageRating}</span>
                  <span className="text-sm text-gray-500">({feedbackSummary.totalReviews} reviews)</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventDetails;
