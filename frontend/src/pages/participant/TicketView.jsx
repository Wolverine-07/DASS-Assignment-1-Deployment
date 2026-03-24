import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import API from '../../api/axios';
import LoadingSpinner from '../../components/LoadingSpinner';
import { QRCodeSVG } from 'qrcode.react';
import { format } from 'date-fns';
import { HiCalendar, HiLocationMarker, HiTicket, HiArrowLeft, HiClock } from 'react-icons/hi';
import { useNavigate } from 'react-router-dom';

const TicketView = () => {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTicket = async () => {
      try {
        const res = await API.get(`/participants/ticket/${ticketId}`);
        setTicket(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchTicket();
  }, [ticketId]);

  if (loading) return <LoadingSpinner size="lg" className="min-h-[60vh]" />;
  if (!ticket) return <div className="page-container text-center">Ticket not found</div>;

  return (
    <div className="page-container animate-fadeIn">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-500 hover:text-gray-700 mb-6">
        <HiArrowLeft className="w-5 h-5" /> Back
      </button>

      <div className="max-w-lg mx-auto">
        <div className="card-elevated overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-primary-600 to-accent-600 p-6 text-white text-center">
            <HiTicket className="w-12 h-12 mx-auto mb-2 opacity-80" />
            <h1 className="text-2xl font-bold">Event Ticket</h1>
            <p className="opacity-80 mt-1">{ticket.ticketId}</p>
          </div>

          {/* QR Code — only shown for confirmed/attended tickets */}
          {ticket.paymentStatus === 'pending' ? (
            <div className="p-8 text-center border-b border-dashed border-gray-200">
              <div className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 text-amber-700 font-medium">
                <HiClock className="w-5 h-5" />
                Payment Pending Approval
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Your QR code will be available once the organizer approves your payment.
              </p>
            </div>
          ) : ticket.paymentStatus === 'rejected' ? (
            <div className="p-8 text-center border-b border-dashed border-gray-200">
              <div className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 text-red-700 font-medium">
                Payment Rejected
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Please contact the organizer for more details.
              </p>
            </div>
          ) : (
            <div className="p-8 flex justify-center border-b border-dashed border-gray-200">
              <div className="bg-white p-4 rounded-xl shadow-sm">
                <QRCodeSVG
                  value={JSON.stringify({
                    ticketId: ticket.ticketId,
                    eventId: ticket.event?._id,
                    participantId: ticket.participant?._id,
                    eventName: ticket.event?.name
                  })}
                  size={200}
                  level="H"
                />
              </div>
            </div>
          )}

          {/* Details */}
          <div className="p-6 space-y-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{ticket.event?.name}</h2>
              <p className="text-primary-600 text-sm">
                by {ticket.event?.organizer?.organizerName}
              </p>
            </div>

            {ticket.participant && (
              <div className="rounded-lg bg-gray-50 p-3">
                <p className="text-xs uppercase tracking-wide text-gray-500">Participant</p>
                <p className="font-medium text-gray-900">
                  {ticket.participant.firstName} {ticket.participant.lastName}
                </p>
                <p className="text-sm text-gray-600">{ticket.participant.email}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2 text-sm">
                <HiCalendar className="w-4 h-4 text-primary-500" />
                <div>
                  <p className="text-gray-500">Date</p>
                  <p className="font-medium">{format(new Date(ticket.event?.startDate), 'MMM dd, yyyy')}</p>
                </div>
              </div>

              {ticket.event?.venue && (
                <div className="flex items-center gap-2 text-sm">
                  <HiLocationMarker className="w-4 h-4 text-primary-500" />
                  <div>
                    <p className="text-gray-500">Venue</p>
                    <p className="font-medium">{ticket.event.venue}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-gray-100">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">Status</span>
                <span className={`badge capitalize ${
                  ticket.status === 'confirmed' ? 'badge-success' :
                  ticket.status === 'pending' ? 'badge-warning' :
                  ticket.status === 'attended' ? 'bg-blue-100 text-blue-700' :
                  'badge-danger'
                }`}>{ticket.status}</span>
              </div>
              {ticket.type === 'merchandise' && (
                <div className="flex justify-between items-center mt-2">
                  <span className="text-sm text-gray-500">Amount</span>
                  <span className="font-bold text-gray-900">₹{ticket.totalAmount}</span>
                </div>
              )}
            </div>

            {ticket.merchandiseSelections?.length > 0 && (
              <div className="pt-4 border-t border-gray-100">
                <p className="text-sm font-medium text-gray-700 mb-2">Items:</p>
                {ticket.merchandiseSelections.map((item, i) => (
                  <div key={i} className="text-sm text-gray-600 flex justify-between">
                    <span>{item.itemName} ({item.size} / {item.color})</span>
                    <span>₹{item.price} x {item.quantity}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TicketView;
