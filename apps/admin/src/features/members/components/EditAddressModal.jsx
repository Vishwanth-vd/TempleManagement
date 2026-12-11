import React from 'react';
import { Modal } from '../../../components/ui';

export default function EditAddressModal({
  isOpen,
  onClose,
  member,
  form,
  onFormChange,
  onSubmit,
  error = '',
  isSaving = false
}) {
  if (!member) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Update Address — ${member.name}`}
      subtitle="Enter complete Building / Street, District, and PIN Code details"
      maxWidth="max-w-md"
    >
      {error && (
        <div className="mb-3 p-2.5 rounded-xl bg-error/10 text-error text-xs border border-error/20">
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-3.5 text-xs">
        <div>
          <label className="block font-bold text-secondary mb-1">Building / Street *</label>
          <input
            type="text"
            required
            placeholder="e.g. 14 Sannadhi Street"
            value={form.building}
            onChange={(e) => onFormChange({ ...form, building: e.target.value })}
            className="w-full p-2.5 border border-border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none bg-surface text-secondary font-body"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-secondary mb-1">District *</label>
            <input
              type="text"
              required
              placeholder="e.g. Madurai"
              value={form.district}
              onChange={(e) => onFormChange({ ...form, district: e.target.value })}
              className="w-full p-2.5 border border-border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none bg-surface text-secondary font-body"
            />
          </div>

          <div>
            <label className="block font-bold text-secondary mb-1">PIN Code (Postal Code) *</label>
            <input
              type="text"
              required
              maxLength={6}
              inputMode="numeric"
              placeholder="e.g. 625001"
              value={form.pinCode}
              onChange={(e) =>
                onFormChange({
                  ...form,
                  pinCode: e.target.value.replace(/\D/g, '').slice(0, 6)
                })
              }
              className="w-full p-2.5 border border-border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none bg-surface text-secondary font-mono"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2 border-t border-border">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="px-4 py-2 border border-border rounded-full font-semibold text-on-surface-muted hover:bg-surface-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2 bg-primary hover:bg-[#C85A17] disabled:opacity-50 text-white font-bold rounded-full shadow-sm"
          >
            {isSaving ? 'Saving...' : 'Save Address'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
