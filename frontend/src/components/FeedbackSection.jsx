import { useState, useEffect } from 'react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { format } from 'date-fns';
import { HiStar, HiChatAlt } from 'react-icons/hi';
import toast from 'react-hot-toast';

const FeedbackSection = ({ eventId }) => {
  const { user } = useAuth();
  const [feedbacks, setFeedbacks] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchFeedbacks();
  }, [eventId]);

  const fetchFeedbacks = async () => {
    try {
      const res = await API.get(`/feedback/${eventId}`);
      setFeedbacks(res.data.feedbacks || []);
      setAverageRating(res.data.averageRating || 0);
      setTotalReviews(res.data.totalReviews || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating === 0) {
      toast.error('Please select a rating');
      return;
    }
    setSubmitting(true);
    try {
      await API.post(`/feedback/${eventId}`, { rating, comment });
      await fetchFeedbacks();
      setShowForm(false);
      setRating(0);
      setComment('');
      toast.success('Feedback submitted anonymously!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  const avgRating = totalReviews > 0 ? averageRating.toFixed(1) : null;

  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-200 flex items-center justify-between bg-gray-50">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <HiChatAlt className="w-5 h-5 text-amber-500" /> Anonymous Feedback
        </h3>
        {avgRating && (
          <div className="flex items-center gap-1.5 text-sm">
            <HiStar className="w-4 h-4 text-amber-400 fill-current" />
            <span className="font-medium">{avgRating}</span>
            <span className="text-gray-400">({totalReviews})</span>
          </div>
        )}
      </div>

      <div className="p-5">
        {/* Submit Button / Form */}
        {user?.role === 'participant' && !showForm && (
          <button onClick={() => setShowForm(true)}
            className="btn-secondary w-full mb-4">
            Leave Feedback
          </button>
        )}

        {showForm && (
          <form onSubmit={handleSubmit} className="bg-gray-50 rounded-xl p-4 mb-4 space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Rating</label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    className="p-0.5"
                  >
                    <HiStar className={`w-7 h-7 transition-colors ${
                      star <= (hoverRating || rating)
                        ? 'text-amber-400'
                        : 'text-gray-300'
                    }`} />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Comment (optional)</label>
              <textarea className="input-field" rows="3" value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Share your thoughts..." maxLength={500} />
            </div>
            <p className="text-xs text-gray-400">Your feedback is anonymous</p>
            <div className="flex gap-2">
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Submitting...' : 'Submit'}
              </button>
              <button type="button" onClick={() => { setShowForm(false); setRating(0); setComment(''); }}
                className="btn-secondary">Cancel</button>
            </div>
          </form>
        )}

        {/* Feedback List */}
        <div className="space-y-3">
          {feedbacks.map((fb) => (
            <div key={fb._id} className="border border-gray-100 rounded-lg p-3">
              <div className="flex items-center justify-between mb-1">
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map(star => (
                    <HiStar key={star} className={`w-4 h-4 ${
                      star <= fb.rating ? 'text-amber-400' : 'text-gray-200'
                    }`} />
                  ))}
                </div>
                <span className="text-xs text-gray-400">
                  {fb.createdAt ? format(new Date(fb.createdAt), 'MMM dd, yyyy') : ''}
                </span>
              </div>
              {fb.comment && <p className="text-sm text-gray-600 mt-1">{fb.comment}</p>}
            </div>
          ))}
          {feedbacks.length === 0 && !loading && (
            <p className="text-center text-gray-400 text-sm py-4">No feedback yet</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default FeedbackSection;
