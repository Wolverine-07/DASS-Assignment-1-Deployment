import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import toast from 'react-hot-toast';
import {
  HiCalendar, HiTag, HiCurrencyRupee, HiUserGroup,
  HiPlus, HiTrash, HiArrowLeft, HiSave, HiGlobeAlt, HiArrowUp, HiArrowDown
} from 'react-icons/hi';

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

const parseCommaSeparatedValues = (input) => {
  if (Array.isArray(input)) {
    return input.map(value => String(value).trim()).filter(Boolean);
  }

  return String(input || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
};

const CreateEvent = () => {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    type: 'normal',
    startDate: '',
    endDate: '',
    registrationDeadline: '',
    fee: 0,
    venue: '',
    eligibility: 'all',
    registrationLimit: 0,
    tags: [],
    customForm: [],
    merchandiseItems: [],
    purchaseLimitPerParticipant: 1
  });
  const [tagInput, setTagInput] = useState('');

  const addTag = () => {
    if (tagInput.trim() && !form.tags.includes(tagInput.trim())) {
      setForm({ ...form, tags: [...form.tags, tagInput.trim()] });
      setTagInput('');
    }
  };

  const removeTag = (tag) => {
    setForm({ ...form, tags: form.tags.filter(t => t !== tag) });
  };

  // Form Builder
  const addFormField = () => {
    setForm({
      ...form,
      customForm: [...form.customForm, {
        label: '',
        type: 'text',
        required: false,
        options: [],
        optionsInput: '',
        placeholder: ''
      }]
    });
  };

  const updateFormField = (index, field, value) => {
    const updated = [...form.customForm];
    updated[index] = { ...updated[index], [field]: value };
    setForm({ ...form, customForm: updated });
  };

  const removeFormField = (index) => {
    setForm({ ...form, customForm: form.customForm.filter((_, i) => i !== index) });
  };

  const moveFormField = (index, direction) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= form.customForm.length) return;

    const updated = [...form.customForm];
    const [field] = updated.splice(index, 1);
    updated.splice(newIndex, 0, field);
    setForm({ ...form, customForm: updated });
  };

  // Merchandise
  const addMerchItem = () => {
    setForm({
      ...form,
      merchandiseItems: [...form.merchandiseItems, {
        name: '',
        sizesInput: '',
        colorsInput: '',
        price: '',
        stock: ''
      }]
    });
  };

  const updateMerchItem = (index, field, value) => {
    const updated = [...form.merchandiseItems];
    updated[index] = { ...updated[index], [field]: value };
    setForm({ ...form, merchandiseItems: updated });
  };

  const removeMerchItem = (index) => {
    setForm({ ...form, merchandiseItems: form.merchandiseItems.filter((_, i) => i !== index) });
  };

  const handleSave = async (publish = false) => {
    if (!form.name || !form.description || !form.startDate || !form.endDate || !form.registrationDeadline) {
      return toast.error('Please fill all required fields');
    }

    // Date validation
    const now = new Date();
    const startDate = new Date(form.startDate);
    const endDate = new Date(form.endDate);
    const regDeadline = new Date(form.registrationDeadline);

    if (regDeadline <= now) {
      return toast.error('Registration deadline must be in the future');
    }
    if (startDate <= now) {
      return toast.error('Start date must be in the future');
    }
    if (endDate <= now) {
      return toast.error('End date must be in the future');
    }
    if (regDeadline >= startDate) {
      return toast.error('Registration deadline must be before start date');
    }
    if (startDate >= endDate) {
      return toast.error('Start date must be before end date');
    }
    setSaving(true);
    try {
      const normalizedCustomForm = form.customForm.map((field) => {
        const { optionsInput, ...rest } = field;
        const options = OPTION_FIELD_TYPES.has(field.type)
          ? parseCommaSeparatedValues(optionsInput ?? field.options)
          : [];

        return {
          ...rest,
          options
        };
      });

      // Normalize merchandise items — parse sizes/colors from raw input strings
      const normalizedMerchItems = form.merchandiseItems.map((item) => {
        const { sizesInput, colorsInput, ...rest } = item;
        return {
          ...rest,
          price: Number(item.price) || 0,
          stock: Number(item.stock) || 0,
          sizes: parseCommaSeparatedValues(sizesInput ?? item.sizes),
          colors: parseCommaSeparatedValues(colorsInput ?? item.colors)
        };
      });

      const payload = {
        ...form,
        customForm: normalizedCustomForm,
        merchandiseItems: normalizedMerchItems
      };

      const formData = new FormData();
      Object.entries(payload).forEach(([key, value]) => {
        if (key === 'customForm' || key === 'merchandiseItems' || key === 'tags') {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, value);
        }
      });

      if (publish) {
        formData.set('status', 'published');
      }

      const res = await API.post('/events', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      toast.success(publish ? 'Event published!' : 'Draft saved!');
      navigate(`/organizer/events/${res.data._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create event');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container animate-fadeIn">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-500 hover:text-gray-700 mb-6">
        <HiArrowLeft className="w-5 h-5" /> Back
      </button>

      <h1 className="text-3xl font-bold text-gray-900 mb-6">Create New Event</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Info */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Basic Information</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Event Name *</label>
                <input
                  className="input-field" placeholder="e.g., Tech Hackathon 2026"
                  value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                <textarea
                  className="input-field" rows="4" placeholder="Describe your event..."
                  value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Event Type *</label>
                  <select className="input-field" value={form.type}
                    onChange={e => setForm({ ...form, type: e.target.value })}>
                    <option value="normal">Normal Event</option>
                    <option value="merchandise">Merchandise Event</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Venue</label>
                  <input className="input-field" placeholder="Event venue"
                    value={form.venue} onChange={e => setForm({ ...form, venue: e.target.value })} />
                </div>
              </div>
            </div>
          </div>

          {/* Date & Time */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Schedule</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Date *</label>
                <input type="datetime-local" className="input-field"
                  min={new Date().toISOString().slice(0, 16)}
                  value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Date *</label>
                <input type="datetime-local" className="input-field"
                  min={form.startDate || new Date().toISOString().slice(0, 16)}
                  value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Registration Deadline *</label>
                <input type="datetime-local" className="input-field"
                  min={new Date().toISOString().slice(0, 16)}
                  max={form.startDate || undefined}
                  value={form.registrationDeadline} onChange={e => setForm({ ...form, registrationDeadline: e.target.value })} />
              </div>
            </div>
          </div>

          {/* Registration Settings */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Registration Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Fee (₹)</label>
                <input type="number" min="0" className="input-field"
                  value={form.fee} onChange={e => setForm({ ...form, fee: Number(e.target.value) })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Registration Limit (0=unlimited)</label>
                <input type="number" min="0" className="input-field"
                  value={form.registrationLimit} onChange={e => setForm({ ...form, registrationLimit: Number(e.target.value) })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Eligibility</label>
                <select className="input-field" value={form.eligibility}
                  onChange={e => setForm({ ...form, eligibility: e.target.value })}>
                  <option value="all">Open to All</option>
                  <option value="iiit_only">IIIT Only</option>
                  <option value="external_only">External Only</option>
                </select>
              </div>
            </div>

            {/* Tags */}
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Tags</label>
              <div className="flex gap-2">
                <input className="input-field flex-1" placeholder="Add tag"
                  value={tagInput} onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())} />
                <button type="button" onClick={addTag} className="btn-secondary">Add</button>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                {form.tags.map(tag => (
                  <span key={tag} className="badge bg-primary-100 text-primary-700 pr-1 flex items-center gap-1">
                    {tag}
                    <button onClick={() => removeTag(tag)} className="hover:text-red-500">×</button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Custom Form Builder (Normal Event) */}
          {form.type === 'normal' && (
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Registration Form Builder</h2>
                <button onClick={addFormField} className="btn-secondary text-sm flex items-center gap-1">
                  <HiPlus className="w-4 h-4" /> Add Field
                </button>
              </div>

              {form.customForm.length === 0 && (
                <p className="text-gray-400 text-center py-4">No custom fields. Click "Add Field" to build your form.</p>
              )}

              <div className="space-y-4">
                {form.customForm.map((field, i) => (
                  <div key={i} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-sm font-medium text-gray-500">Field #{i + 1}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveFormField(i, -1)}
                          disabled={i === 0}
                          className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                          title="Move up"
                        >
                          <HiArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFormField(i, 1)}
                          disabled={i === form.customForm.length - 1}
                          className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                          title="Move down"
                        >
                          <HiArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFormField(i)}
                          className="p-1 rounded text-red-500 hover:bg-red-50"
                          title="Remove field"
                        >
                          <HiTrash className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        className="input-field" placeholder="Field label"
                        value={field.label}
                        onChange={e => updateFormField(i, 'label', e.target.value)}
                      />
                      <select className="input-field" value={field.type}
                        onChange={e => updateFormField(i, 'type', e.target.value)}>
                        {FIELD_TYPES.map(ft => (
                          <option key={ft.value} value={ft.value}>{ft.label}</option>
                        ))}
                      </select>
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={field.required}
                          onChange={e => updateFormField(i, 'required', e.target.checked)} />
                        <span className="text-sm">Required</span>
                      </label>
                    </div>
                    {['dropdown', 'radio', 'checkbox'].includes(field.type) && (
                      <div className="mt-2">
                        <input
                          className="input-field text-sm"
                          placeholder="Options (comma separated)"
                          value={field.optionsInput ?? (field.options || []).join(', ')}
                          onChange={e => updateFormField(i, 'optionsInput', e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Merchandise Items */}
          {form.type === 'merchandise' && (
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Merchandise Items</h2>
                <button onClick={addMerchItem} className="btn-secondary text-sm flex items-center gap-1">
                  <HiPlus className="w-4 h-4" /> Add Item
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Limit Per Participant</label>
                <input type="number" min="1" className="input-field w-32"
                  value={form.purchaseLimitPerParticipant}
                  onChange={e => setForm({ ...form, purchaseLimitPerParticipant: Number(e.target.value) })} />
              </div>

              {form.merchandiseItems.length === 0 && (
                <p className="text-gray-400 text-center py-4 mt-4">No items yet. Click "Add Item" to add merchandise.</p>
              )}

              <div className="space-y-4 mt-4">
                {form.merchandiseItems.map((item, i) => (
                  <div key={i} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-sm font-medium text-gray-500">Item #{i + 1}</span>
                      <button onClick={() => removeMerchItem(i)} className="text-red-400 hover:text-red-600">
                        <HiTrash className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Item Name *</label>
                        <input className="input-field" placeholder="e.g., Festival T-Shirt"
                          value={item.name} onChange={e => updateMerchItem(i, 'name', e.target.value)} />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Price (₹) *</label>
                          <input type="number" className="input-field" placeholder="0" min="0"
                            value={item.price} onChange={e => updateMerchItem(i, 'price', e.target.value)} />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Stock *</label>
                          <input type="number" className="input-field" placeholder="0" min="0"
                            value={item.stock} onChange={e => updateMerchItem(i, 'stock', e.target.value)} />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Sizes (comma separated)</label>
                          <input className="input-field text-sm" placeholder="S, M, L, XL"
                            value={item.sizesInput ?? (item.sizes || []).join(', ')}
                            onChange={e => updateMerchItem(i, 'sizesInput', e.target.value)} />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Colors (comma separated)</label>
                          <input className="input-field text-sm" placeholder="Red, Blue, Black"
                            value={item.colorsInput ?? (item.colors || []).join(', ')}
                            onChange={e => updateMerchItem(i, 'colorsInput', e.target.value)} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Actions */}
        <div className="lg:col-span-1">
          <div className="card p-6 sticky top-20">
            <h3 className="font-semibold text-gray-900 mb-4">Actions</h3>
            <div className="space-y-3">
              <button
                onClick={() => handleSave(false)}
                disabled={saving}
                className="btn-secondary w-full flex items-center justify-center gap-2"
              >
                <HiSave className="w-5 h-5" />
                {saving ? 'Saving...' : 'Save as Draft'}
              </button>
              <button
                onClick={() => handleSave(true)}
                disabled={saving}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                <HiGlobeAlt className="w-5 h-5" />
                {saving ? 'Publishing...' : 'Publish Event'}
              </button>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-100">
              <h4 className="text-sm font-medium text-gray-700 mb-2">Quick Tips</h4>
              <ul className="text-xs text-gray-500 space-y-1.5">
                <li>• Save as draft to edit later</li>
                <li>• Published events are visible to participants</li>
                <li>• Form fields can't be changed after first registration</li>
                <li>• Set limit to 0 for unlimited registrations</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateEvent;
