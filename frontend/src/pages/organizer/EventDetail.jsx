import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import LoadingSpinner from '../../components/LoadingSpinner';
import DiscussionForum from '../../components/DiscussionForum';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import jsQR from 'jsqr';
import {
  HiArrowLeft, HiPencil, HiUserGroup, HiChartBar, HiDownload,
  HiCheck, HiX, HiQrcode, HiEye, HiClock, HiCheckCircle,
  HiChatAlt2, HiStar, HiCamera, HiStop, HiUpload,
  HiPlus, HiTrash, HiArrowUp, HiArrowDown, HiLockClosed
} from 'react-icons/hi';

const OrganizerEventDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [searchReg, setSearchReg] = useState('');
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [scanMode, setScanMode] = useState('manual');
  const [scannerActive, setScannerActive] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [feedbackData, setFeedbackData] = useState({
    feedbacks: [],
    averageRating: 0,
    totalReviews: 0
  });
  const [feedbackFilter, setFeedbackFilter] = useState('all');
  const scannerRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const animationRef = useRef(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [eventRes, analyticsRes, regsRes, feedbackRes, logsRes] = await Promise.all([
          API.get(`/events/${id}`),
          API.get(`/events/${id}/analytics`),
          API.get(`/events/${id}/registrations`),
          API.get(`/feedback/${id}`).catch(() => ({ data: { feedbacks: [], averageRating: 0, totalReviews: 0 } })),
          API.get(`/events/${id}/attendance/logs`).catch(() => ({ data: { logs: [] } }))
        ]);
        setEvent(eventRes.data.event);
        setAnalytics(analyticsRes.data);
        setRegistrations(regsRes.data.registrations);
        setFeedbackData({
          feedbacks: feedbackRes?.data?.feedbacks || [],
          averageRating: feedbackRes?.data?.averageRating || 0,
          totalReviews: feedbackRes?.data?.totalReviews || 0
        });
        setAttendanceLogs(logsRes?.data?.logs || []);
        setEditForm({
          description: eventRes.data.event.description,
          registrationDeadline: eventRes.data.event.registrationDeadline?.slice(0, 16),
          registrationLimit: eventRes.data.event.registrationLimit,
          venue: eventRes.data.event.venue,
          status: eventRes.data.event.status,
          customForm: (eventRes.data.event.customForm || []).map(f => ({
            ...f,
            optionsInput: (f.options || []).join(', ')
          }))
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  const FIELD_TYPES = [
    { value: 'text', label: 'Text Input' },
    { value: 'textarea', label: 'Text Area' },
    { value: 'number', label: 'Number' },
    { value: 'email', label: 'Email' },
    { value: 'dropdown', label: 'Dropdown' },
    { value: 'radio', label: 'Radio Buttons' },
    { value: 'checkbox', label: 'Checkboxes' },
    { value: 'date', label: 'Date' },
    { value: 'file', label: 'File Upload' },
  ];
  const OPTION_FIELD_TYPES = new Set(['dropdown', 'radio', 'checkbox']);

  const addEditFormField = () => {
    setEditForm(prev => ({
      ...prev,
      customForm: [...(prev.customForm || []), { label: '', type: 'text', required: false, options: [], optionsInput: '', placeholder: '' }]
    }));
  };
  const updateEditFormField = (index, field, value) => {
    setEditForm(prev => {
      const updated = [...(prev.customForm || [])];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, customForm: updated };
    });
  };
  const removeEditFormField = (index) => {
    setEditForm(prev => ({ ...prev, customForm: (prev.customForm || []).filter((_, i) => i !== index) }));
  };
  const moveEditFormField = (index, direction) => {
    setEditForm(prev => {
      const arr = [...(prev.customForm || [])];
      const newIdx = index + direction;
      if (newIdx < 0 || newIdx >= arr.length) return prev;
      const [item] = arr.splice(index, 1);
      arr.splice(newIdx, 0, item);
      return { ...prev, customForm: arr };
    });
  };

  const handleUpdate = async () => {
    try {
      // Date validation for registration deadline edit
      if (editForm.registrationDeadline) {
        const now = new Date();
        const newDeadline = new Date(editForm.registrationDeadline);
        if (newDeadline <= now) {
          return toast.error('Registration deadline must be in the future');
        }
        if (event && newDeadline >= new Date(event.startDate)) {
          return toast.error('Registration deadline must be before start date');
        }
      }

      const payload = { ...editForm };
      // Normalize customForm options before sending
      if (payload.customForm) {
        payload.customForm = payload.customForm.map(f => {
          const { optionsInput, ...rest } = f;
          return {
            ...rest,
            options: OPTION_FIELD_TYPES.has(f.type)
              ? (optionsInput ?? (f.options || []).join(', ')).split(',').map(s => s.trim()).filter(Boolean)
              : []
          };
        });
      }

      const formData = new FormData();
      Object.entries(payload).forEach(([key, value]) => {
        if (key === 'customForm') {
          formData.append(key, JSON.stringify(value));
        } else if (value !== undefined && value !== null) {
          formData.append(key, value);
        }
      });

      const res = await API.put(`/events/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setEvent(res.data);
      setEditing(false);
      toast.success('Event updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    }
  };

  const handleStatusChange = async (newStatus) => {
    try {
      const res = await API.put(`/events/${id}`, { status: newStatus });
      setEvent(res.data);
      toast.success(`Status changed to ${newStatus}`);
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  const handleApprove = async (regId) => {
    try {
      await API.put(`/events/${id}/registrations/${regId}/approve`);
      setRegistrations(regs => regs.map(r =>
        r._id === regId ? { ...r, paymentStatus: 'approved', status: 'confirmed' } : r
      ));
      toast.success('Payment approved');
    } catch (err) {
      toast.error('Failed to approve');
    }
  };

  const handleReject = async (regId) => {
    try {
      await API.put(`/events/${id}/registrations/${regId}/reject`);
      setRegistrations(regs => regs.map(r =>
        r._id === regId ? { ...r, paymentStatus: 'rejected', status: 'rejected' } : r
      ));
      toast.success('Payment rejected');
    } catch (err) {
      toast.error('Failed to reject');
    }
  };

  const refreshAttendanceLogs = async () => {
    try {
      const res = await API.get(`/events/${id}/attendance/logs`);
      setAttendanceLogs(res.data.logs || []);
    } catch (err) {
      // Keep previous logs if refresh fails.
    }
  };

  const parseTicketId = (rawValue) => {
    const cleaned = String(rawValue || '').trim();
    if (!cleaned) return '';

    try {
      const parsed = JSON.parse(cleaned);
      return parsed.ticketId || cleaned;
    } catch (_e) {
      return cleaned;
    }
  };

  const handleScanTicket = async (rawValue, mode = 'manual') => {
    const ticketId = parseTicketId(rawValue);
    if (!ticketId) return;

    try {
      const res = await API.post(`/events/${id}/scan`, { ticketId, scanMode: mode });
      setScanResult(res.data);
      toast.success(res.data.message);

      setRegistrations(regs => regs.map(r =>
        r.ticketId === ticketId ? { ...r, attended: true, status: 'attended', attendedAt: res.data.registration?.attendedAt || r.attendedAt } : r
      ));
      refreshAttendanceLogs();
    } catch (err) {
      const message = err.response?.data?.message || 'Scan failed';
      setScanResult({ error: message });
      toast.error(message);
    }
  };

  const stopScanner = async () => {
    // Cancel animation frame loop
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    // Stop all media tracks
    if (scannerRef.current) {
      scannerRef.current.getTracks().forEach(t => t.stop());
      scannerRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScannerActive(false);
  };

  useEffect(() => {
    if (activeTab !== 'attendance') {
      stopScanner();
    }
  }, [activeTab]);

  const startCameraScanner = async () => {
    try {
      setScannerError('');
      await stopScanner();

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      scannerRef.current = stream;
      setScannerActive(true);

      // Wait for React to render the video element, then attach the stream
      setTimeout(() => {
        const video = videoRef.current;
        if (!video) {
          setScannerError('Video element not available');
          stopScanner();
          return;
        }
        video.srcObject = stream;
        video.play().then(() => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });

          let scanning = true;
          const scanFrame = () => {
            if (!scanning || !video.videoWidth || video.readyState < 2) {
              animationRef.current = requestAnimationFrame(scanFrame);
              return;
            }

            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            try {
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert'
              });

              if (code && code.data) {
                scanning = false;
                setScanInput(code.data);
                handleScanTicket(code.data, 'camera');
                stopScanner();
                return;
              }
            } catch (_e) {
              // frame processing error, continue scanning
            }

            animationRef.current = requestAnimationFrame(scanFrame);
          };

          animationRef.current = requestAnimationFrame(scanFrame);
        }).catch(err => {
          setScannerError('Could not play video: ' + (err?.message || 'Unknown error'));
          stopScanner();
        });
      }, 100);
    } catch (err) {
      setScannerError(err?.message || 'Unable to access camera. Please ensure camera permissions are granted.');
      await stopScanner();
    }
  };

  const handleFileScan = async (file) => {
    if (!file) return;

    try {
      setScannerError('');

      // Use FileReader + Image for maximum browser compatibility
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to load image'));
        image.src = dataUrl;
      });

      // Scale up small images for better QR detection
      const minDim = 600;
      let w = img.width;
      let h = img.height;
      if (w < minDim || h < minDim) {
        const scale = minDim / Math.min(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      const imageData = ctx.getImageData(0, 0, w, h);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth'
      });

      if (!code || !code.data) {
        setScannerError('Could not detect a QR code in this image. Please try a clearer, larger image of the QR code.');
        toast.error('No QR code found in the uploaded image');
        return;
      }

      setScanInput(code.data);
      handleScanTicket(code.data, 'file');
    } catch (err) {
      const message = err?.message || 'Unable to read QR from image';
      setScannerError(message);
      toast.error(message);
    }
  };

  const handleScan = async () => {
    if (!scanInput.trim()) return;
    await handleScanTicket(scanInput, 'manual');
    setScanInput('');
  };

  const handleManualAttendance = async (regId, attended) => {
    try {
      const res = await API.post(`/events/${id}/attendance/manual`, { registrationId: regId, attended });
      setRegistrations(regs => regs.map(r =>
        r._id === regId ? { ...r, ...res.data } : r
      ));
      refreshAttendanceLogs();
      toast.success(`Attendance ${attended ? 'marked' : 'unmarked'}`);
    } catch (err) {
      toast.error('Failed to update attendance');
    }
  };

  const handleExport = async () => {
    try {
      const res = await API.get(`/organizers/me/export/${id}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${event.name}_registrations.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('CSV exported!');
    } catch (err) {
      toast.error('Export failed');
    }
  };

  if (loading) return <LoadingSpinner size="lg" className="min-h-[60vh]" />;
  if (!event) return <div className="page-container">Event not found</div>;

  const filteredRegs = searchReg
    ? registrations.filter(r =>
        r.participant?.firstName?.toLowerCase().includes(searchReg.toLowerCase()) ||
        r.participant?.lastName?.toLowerCase().includes(searchReg.toLowerCase()) ||
        r.participant?.email?.toLowerCase().includes(searchReg.toLowerCase()) ||
        r.ticketId?.toLowerCase().includes(searchReg.toLowerCase())
      )
    : registrations;

  const filteredFeedbacks = feedbackFilter === 'all'
    ? feedbackData.feedbacks
    : feedbackData.feedbacks.filter(f => f.rating === Number(feedbackFilter));

  return (
    <div className="page-container animate-fadeIn">
      <button onClick={() => navigate('/organizer')} className="flex items-center gap-2 text-gray-500 hover:text-gray-700 mb-6">
        <HiArrowLeft className="w-5 h-5" /> Back to Dashboard
      </button>

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{event.name}</h1>
          <div className="flex items-center gap-3 mt-2">
            <span className={`badge capitalize ${
              event.status === 'draft' ? 'bg-gray-100 text-gray-700' :
              event.status === 'published' ? 'badge-success' :
              event.status === 'ongoing' ? 'bg-blue-100 text-blue-700' :
              event.status === 'completed' ? 'bg-purple-100 text-purple-700' :
              'badge-danger'
            }`}>{event.status}</span>
            <span className="text-sm text-gray-500 capitalize">{event.type}</span>
          </div>
        </div>
        <div className="flex gap-2">
          {event.status === 'draft' && (
            <button onClick={() => handleStatusChange('published')} className="btn-primary">
              Publish
            </button>
          )}
          {event.status === 'published' && (
            <button onClick={() => handleStatusChange('ongoing')} className="btn-accent">
              Start Event
            </button>
          )}
          {event.status === 'ongoing' && (
            <button onClick={() => handleStatusChange('completed')} className="btn-secondary">
              Complete
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-gray-200 pb-2">
        {[
          { key: 'overview', label: 'Overview', icon: HiEye },
          { key: 'analytics', label: 'Analytics', icon: HiChartBar },
          { key: 'participants', label: 'Participants', icon: HiUserGroup },
          { key: 'attendance', label: 'Attendance & QR', icon: HiQrcode },
          { key: 'forum', label: 'Forum', icon: HiChatAlt2 },
          { key: 'feedback', label: 'Feedback', icon: HiStar },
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

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="card p-6">
          {editing ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea className="input-field" rows="4" value={editForm.description}
                  onChange={e => setEditForm({ ...editForm, description: e.target.value })} />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Registration Deadline</label>
                  <input type="datetime-local" className="input-field"
                    min={new Date().toISOString().slice(0, 16)}
                    max={event?.startDate ? new Date(event.startDate).toISOString().slice(0, 16) : undefined}
                    value={editForm.registrationDeadline}
                    onChange={e => setEditForm({ ...editForm, registrationDeadline: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Registration Limit</label>
                  <input type="number" className="input-field" value={editForm.registrationLimit}
                    onChange={e => setEditForm({ ...editForm, registrationLimit: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Venue</label>
                  <input className="input-field" value={editForm.venue}
                    onChange={e => setEditForm({ ...editForm, venue: e.target.value })} />
                </div>
              </div>

              {/* Custom Form Builder (editable only for draft events with 0 registrations) */}
              {event?.type === 'normal' && (
                <div className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-medium text-gray-900">Registration Form Fields</h4>
                    {event.registrationCount > 0 ? (
                      <span className="text-xs text-amber-600 flex items-center gap-1">
                        <HiLockClosed className="w-3.5 h-3.5" /> Locked (registrations exist)
                      </span>
                    ) : (
                      <button type="button" onClick={addEditFormField} className="btn-secondary text-xs flex items-center gap-1">
                        <HiPlus className="w-3.5 h-3.5" /> Add Field
                      </button>
                    )}
                  </div>

                  {(!editForm.customForm || editForm.customForm.length === 0) && (
                    <p className="text-gray-400 text-sm text-center py-2">No custom fields.</p>
                  )}

                  {event.registrationCount === 0 && editForm.customForm?.map((field, i) => (
                    <div key={i} className="border border-gray-100 rounded-lg p-3 mb-2">
                      <div className="flex items-start justify-between mb-2">
                        <span className="text-xs font-medium text-gray-500">Field #{i + 1}</span>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => moveEditFormField(i, -1)} disabled={i === 0}
                            className="p-0.5 rounded text-gray-400 hover:bg-gray-100 disabled:opacity-30">
                            <HiArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => moveEditFormField(i, 1)} disabled={i === editForm.customForm.length - 1}
                            className="p-0.5 rounded text-gray-400 hover:bg-gray-100 disabled:opacity-30">
                            <HiArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => removeEditFormField(i)}
                            className="p-0.5 rounded text-red-400 hover:bg-red-50">
                            <HiTrash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input className="input-field text-sm" placeholder="Field label" value={field.label}
                          onChange={e => updateEditFormField(i, 'label', e.target.value)} />
                        <select className="input-field text-sm" value={field.type}
                          onChange={e => updateEditFormField(i, 'type', e.target.value)}>
                          {FIELD_TYPES.map(ft => (
                            <option key={ft.value} value={ft.value}>{ft.label}</option>
                          ))}
                        </select>
                        <label className="flex items-center gap-2 text-sm">
                          <input type="checkbox" checked={field.required}
                            onChange={e => updateEditFormField(i, 'required', e.target.checked)} />
                          Required
                        </label>
                      </div>
                      {['dropdown', 'radio', 'checkbox'].includes(field.type) && (
                        <input className="input-field text-xs mt-2" placeholder="Options (comma separated)"
                          value={field.optionsInput ?? (field.options || []).join(', ')}
                          onChange={e => updateEditFormField(i, 'optionsInput', e.target.value)} />
                      )}
                    </div>
                  ))}

                  {event.registrationCount > 0 && editForm.customForm?.length > 0 && (
                    <div className="space-y-1">
                      {editForm.customForm.map((field, i) => (
                        <div key={i} className="text-sm text-gray-600 flex items-center gap-2 py-1">
                          <span className="font-medium">{field.label}</span>
                          <span className="text-xs text-gray-400">({field.type})</span>
                          {field.required && <span className="text-xs text-red-400">required</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                <button onClick={handleUpdate} className="btn-primary">Save</button>
                <button onClick={() => setEditing(false)} className="btn-secondary">Cancel</button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">Event Details</h3>
                {(event.status === 'draft' || event.status === 'published') && (
                  <button onClick={() => setEditing(true)} className="btn-secondary text-sm flex items-center gap-1">
                    <HiPencil className="w-4 h-4" /> Edit
                  </button>
                )}
              </div>
              <p className="text-gray-600 whitespace-pre-wrap mb-4">{event.description}</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Start Date</p>
                  <p className="font-medium">{format(new Date(event.startDate), 'MMM dd, yyyy h:mm a')}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">End Date</p>
                  <p className="font-medium">{format(new Date(event.endDate), 'MMM dd, yyyy h:mm a')}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Venue</p>
                  <p className="font-medium">{event.venue || 'TBD'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Fee</p>
                  <p className="font-medium">{event.fee > 0 ? `₹${event.fee}` : 'Free'}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && analytics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Registrations', value: analytics.totalRegistrations, color: 'from-blue-500 to-blue-600' },
            { label: 'Attended', value: analytics.attendedCount, color: 'from-green-500 to-green-600' },
            { label: 'Attendance Rate', value: `${analytics.attendanceRate}%`, color: 'from-purple-500 to-purple-600' },
            { label: 'Revenue', value: `₹${analytics.revenue}`, color: 'from-amber-500 to-amber-600' },
            { label: 'Pending Approvals', value: analytics.pendingCount, color: 'from-orange-500 to-orange-600' },
            { label: 'Avg Rating', value: analytics.averageRating || 'N/A', color: 'from-yellow-500 to-yellow-600' },
            { label: 'Total Feedbacks', value: analytics.totalFeedbacks, color: 'from-pink-500 to-pink-600' },
            { label: 'Views', value: analytics.viewCount, color: 'from-indigo-500 to-indigo-600' },
          ].map((stat, i) => (
            <div key={i} className="card p-5">
              <p className="text-sm text-gray-500">{stat.label}</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
              <div className={`w-full h-1 rounded-full bg-gradient-to-r ${stat.color} mt-3 opacity-30`} />
            </div>
          ))}
        </div>
      )}

      {/* Participants Tab */}
      {activeTab === 'participants' && (
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <input
                className="input-field w-64"
                placeholder="Search participants..."
                value={searchReg}
                onChange={e => setSearchReg(e.target.value)}
              />
            </div>
            <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
              <HiDownload className="w-4 h-4" /> Export CSV
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-2 font-medium text-gray-500">Participant</th>
                  <th className="text-left py-3 px-2 font-medium text-gray-500">Email</th>
                  <th className="text-left py-3 px-2 font-medium text-gray-500">Ticket ID</th>
                  <th className="text-left py-3 px-2 font-medium text-gray-500">Status</th>
                  <th className="text-left py-3 px-2 font-medium text-gray-500">Payment</th>
                  <th className="text-left py-3 px-2 font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRegs.map(reg => (
                  <tr key={reg._id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-2">
                      {reg.participant?.firstName} {reg.participant?.lastName}
                    </td>
                    <td className="py-3 px-2 text-gray-500">{reg.participant?.email}</td>
                    <td className="py-3 px-2 font-mono text-xs">{reg.ticketId}</td>
                    <td className="py-3 px-2">
                      <span className={`badge capitalize ${
                        reg.status === 'confirmed' ? 'badge-success' :
                        reg.status === 'pending' ? 'badge-warning' :
                        reg.status === 'attended' ? 'bg-blue-100 text-blue-700' :
                        'badge-danger'
                      }`}>{reg.status}</span>
                    </td>
                    <td className="py-3 px-2">
                      <span className={`badge capitalize ${
                        reg.paymentStatus === 'approved' ? 'badge-success' :
                        reg.paymentStatus === 'pending' ? 'badge-warning' :
                        reg.paymentStatus === 'rejected' ? 'badge-danger' :
                        'bg-gray-100 text-gray-600'
                      }`}>{reg.paymentStatus}</span>
                    </td>
                    <td className="py-3 px-2">
                      {reg.paymentStatus === 'pending' && (
                        <div className="flex gap-1">
                          <button onClick={() => handleApprove(reg._id)}
                            className="p-1 text-green-600 hover:bg-green-50 rounded">
                            <HiCheck className="w-5 h-5" />
                          </button>
                          <button onClick={() => handleReject(reg._id)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded">
                            <HiX className="w-5 h-5" />
                          </button>
                        </div>
                      )}
                      {reg.paymentProof && (
                        <a href={reg.paymentProof} target="_blank" rel="noopener"
                          className="text-primary-600 text-xs hover:underline">View Proof</a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredRegs.length === 0 && (
            <p className="text-center text-gray-400 py-8">No registrations found</p>
          )}
        </div>
      )}

      {/* Attendance & QR Tab */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          {/* QR Scanner */}
          <div className="card p-6">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <HiQrcode className="w-5 h-5 text-primary-600" /> QR Code Scanner
            </h3>

            <div className="flex flex-wrap gap-2 mb-4">
              {['manual', 'camera', 'file'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setScanMode(mode);
                    setScannerError('');
                    if (mode !== 'camera') stopScanner();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                    scanMode === mode ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {mode === 'manual' ? 'Manual Entry' : mode === 'camera' ? 'Camera Scan' : 'Upload QR Image'}
                </button>
              ))}
            </div>

            {scanMode === 'manual' && (
              <div className="flex gap-3">
                <input
                  className="input-field flex-1"
                  placeholder="Enter ticket ID or paste QR payload..."
                  value={scanInput}
                  onChange={e => setScanInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleScan()}
                />
                <button onClick={handleScan} className="btn-primary">Check In</button>
              </div>
            )}

            {scanMode === 'camera' && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  {!scannerActive ? (
                    <button onClick={startCameraScanner} className="btn-primary flex items-center gap-1.5">
                      <HiCamera className="w-4 h-4" /> Start Camera Scanner
                    </button>
                  ) : (
                    <button onClick={stopScanner} className="btn-secondary flex items-center gap-1.5">
                      <HiStop className="w-4 h-4" /> Stop Scanner
                    </button>
                  )}
                </div>
                {!scannerActive && (
                  <p className="text-sm text-gray-500">Start camera scanner and point at participant QR to check in automatically.</p>
                )}
                <div className={`w-full max-w-md rounded-lg border border-gray-200 overflow-hidden mt-3 relative ${scannerActive ? '' : 'hidden'}`}>
                  <video ref={videoRef} className="w-full" style={{ display: 'block' }} playsInline muted />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-48 h-48 border-2 border-primary-400 rounded-lg opacity-50" />
                  </div>
                </div>
                <canvas ref={canvasRef} style={{ display: 'none' }} />
              </div>
            )}

            {scanMode === 'file' && (
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 cursor-pointer hover:bg-gray-50">
                  <HiUpload className="w-4 h-4" /> Upload QR Image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      handleFileScan(file);
                      e.target.value = '';
                    }}
                  />
                </label>
                <p className="text-xs text-gray-500">Supports PNG/JPG snapshots of participant QR codes.</p>
              </div>
            )}



            {scannerError && (
              <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{scannerError}</div>
            )}

            {scanResult && (
              <div className={`mt-3 p-3 rounded-lg ${
                scanResult.error ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
              }`}>
                {scanResult.error || `${scanResult.message} - ${scanResult.registration?.participant?.firstName} ${scanResult.registration?.participant?.lastName}`}
              </div>
            )}
          </div>

          {/* Attendance List */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Attendance List</h3>
              <div className="text-sm text-gray-500">
                {registrations.filter(r => r.attended).length} / {registrations.length} attended
              </div>
            </div>
            <div className="space-y-2">
              {registrations.map(reg => (
                <div key={reg._id} className="flex items-center justify-between py-2 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      reg.attended ? 'bg-green-100' : 'bg-gray-100'
                    }`}>
                      {reg.attended ? (
                        <HiCheckCircle className="w-5 h-5 text-green-600" />
                      ) : (
                        <HiClock className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{reg.participant?.firstName} {reg.participant?.lastName}</p>
                      <p className="text-xs text-gray-500">{reg.ticketId}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleManualAttendance(reg._id, !reg.attended)}
                    className={`text-xs px-3 py-1 rounded-lg ${
                      reg.attended
                        ? 'bg-green-50 text-green-700 hover:bg-green-100'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {reg.attended ? 'Present' : 'Mark Present'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Attendance Logs */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Attendance Audit Trail</h3>
              <button onClick={refreshAttendanceLogs} className="btn-secondary text-xs px-3 py-1.5">Refresh Logs</button>
            </div>
            {attendanceLogs.length === 0 ? (
              <p className="text-sm text-gray-400">No attendance actions recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {attendanceLogs.map((log, idx) => (
                  <div key={`${log.registrationId}-${log.timestamp}-${idx}`} className="rounded-lg border border-gray-100 px-3 py-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-gray-800">
                        {log.participant?.firstName} {log.participant?.lastName} ({log.ticketId})
                      </p>
                      <span className="text-xs text-gray-500">{format(new Date(log.timestamp), 'MMM dd, h:mm a')}</span>
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5 capitalize">
                      {log.action.replace('_', ' ')} via {log.method}
                    </p>
                    {log.note && <p className="text-xs text-gray-500 mt-0.5">Note: {log.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Forum Tab */}
      {activeTab === 'forum' && (
        <DiscussionForum eventId={event._id} title="Organizer Discussion Moderation" />
      )}

      {/* Feedback Tab */}
      {activeTab === 'feedback' && (
        <div className="space-y-4">
          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="font-semibold text-gray-900">Anonymous Feedback Summary</h3>
              <div className="text-sm text-gray-600">
                Average: <span className="font-semibold text-amber-600">{feedbackData.averageRating || 0}</span> ({feedbackData.totalReviews} reviews)
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              {['all', '5', '4', '3', '2', '1'].map((rating) => (
                <button
                  key={rating}
                  onClick={() => setFeedbackFilter(rating)}
                  className={`px-3 py-1.5 rounded-lg text-sm ${
                    feedbackFilter === rating
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {rating === 'all' ? 'All Ratings' : `${rating} Star`}
                </button>
              ))}
            </div>

            {filteredFeedbacks.length === 0 ? (
              <p className="text-sm text-gray-400">No feedback available for this filter.</p>
            ) : (
              <div className="space-y-3">
                {filteredFeedbacks.map((fb) => (
                  <div key={fb._id} className="rounded-lg border border-gray-100 px-3 py-2">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <HiStar key={star} className={`w-4 h-4 ${star <= fb.rating ? 'text-amber-400' : 'text-gray-200'}`} />
                        ))}
                      </div>
                      <span className="text-xs text-gray-400">{format(new Date(fb.createdAt), 'MMM dd, yyyy')}</span>
                    </div>
                    <p className="text-sm text-gray-600">{fb.comment || 'No written comment provided.'}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default OrganizerEventDetail;
