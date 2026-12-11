import React from 'react';
import { formatCurrencyINR, formatDateIN, getInitials } from '../../../utils/formatters';

export default function MembersTable({
  members,
  onOpenFraudHistory,
  onToggleRedBorder,
  onEditAddress
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-body-sm">
        <thead className="bg-surface-muted/60 text-on-surface-muted font-label text-[11px] uppercase tracking-wider border-b border-border">
          <tr>
            <th className="py-3 px-4">Devotee Profile</th>
            <th className="py-3 px-4">Contact Info</th>
            <th className="py-3 px-4">Address</th>
            <th className="py-3 px-4">Total Kanikai (₹)</th>
            <th className="py-3 px-4">Fake Strikes</th>
            <th className="py-3 px-4">Account Status</th>
            <th className="py-3 px-4 text-right">Fraud Controls</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {members.map((member) => {
            const hasRedBorder = member.hasRedBorder;
            const isDeleted = !member.isActive;

            return (
              <tr
                key={member._id}
                className={`hover:bg-surface-muted/30 transition-colors ${
                  hasRedBorder ? 'bg-error/5' : isDeleted ? 'opacity-60 bg-surface-muted/20' : ''
                }`}
              >
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                          hasRedBorder
                            ? 'fraud-red-border bg-error/20 text-error'
                            : 'bg-primary/20 text-primary'
                        }`}
                      >
                        {getInitials(member.name)}
                      </span>
                      {hasRedBorder && (
                        <span
                          className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-fraud border-2 border-white"
                          title="Red Border Active"
                        />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-secondary">{member.name}</span>
                        {hasRedBorder && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-fraud text-white font-extrabold font-mono">
                            RED BORDER
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-on-surface-muted block mt-0.5 font-mono">
                        Joined: {formatDateIN(member.createdAt, { month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                  </div>
                </td>

                <td className="py-3.5 px-4 text-xs">
                  <div className="space-y-0.5 font-mono">
                    <div className="flex items-center gap-1.5 text-secondary">
                      <span className="material-symbols-outlined text-xs text-on-surface-muted">phone</span>
                      <span>{member.mobileNumber}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-on-surface-muted">
                      <span className="material-symbols-outlined text-xs">mail</span>
                      <span className="truncate max-w-[150px]">{member.email}</span>
                    </div>
                  </div>
                </td>

                <td className="py-3.5 px-4 text-xs text-on-surface-muted max-w-[220px]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-secondary font-medium truncate" title={member.building || member.address}>
                        {member.building || member.address}
                      </div>
                      {(member.district || member.pinCode) && (
                        <div className="text-[11px] text-on-surface-muted font-mono truncate">
                          {[member.district, member.pinCode ? `PIN: ${member.pinCode}` : ''].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                    {onEditAddress && (
                      <button
                        type="button"
                        onClick={() => onEditAddress(member)}
                        className="p-1 rounded-lg text-on-surface-muted hover:text-primary hover:bg-primary/10 transition shrink-0"
                        title="Edit Address"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                    )}
                  </div>
                </td>

                <td className="py-3.5 px-4">
                  <div className="font-bold font-mono text-secondary">
                    {formatCurrencyINR(member.totalContributed)}
                  </div>
                  <span className="text-[10px] text-on-surface-muted font-mono block">
                    {member.contributionCount || 0} offering(s)
                  </span>
                </td>

                <td className="py-3.5 px-4">
                  <span
                    className={`font-mono text-xs px-2 py-0.5 rounded-md font-bold ${
                      member.fakePaymentCount > 5
                        ? 'bg-error text-white'
                        : member.fakePaymentCount > 0
                        ? 'bg-warning/20 text-warning'
                        : 'bg-surface-muted text-on-surface-muted'
                    }`}
                  >
                    {member.fakePaymentCount || 0} / 5
                  </span>
                  {member.fakePaymentCount > 5 && (
                    <span className="text-[10px] text-error font-semibold block mt-0.5">
                      Threshold exceeded!
                    </span>
                  )}
                </td>

                <td className="py-3.5 px-4">
                  {isDeleted ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-surface-muted text-on-surface-muted">
                      Deleted (Soft Delete)
                    </span>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-success/10 text-success">
                      Active
                    </span>
                  )}
                </td>

                <td className="py-3.5 px-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => onOpenFraudHistory(member)}
                      className="px-2.5 py-1 rounded-full border border-border hover:bg-surface-muted text-secondary font-semibold text-[11px] flex items-center gap-1 transition"
                    >
                      <span className="material-symbols-outlined text-xs">history</span>
                      <span>Audit Log ({member.fakePaymentCount || 0})</span>
                    </button>

                    {hasRedBorder ? (
                      <button
                        onClick={() => onToggleRedBorder(member)}
                        className="px-2.5 py-1 rounded-full bg-secondary hover:bg-secondary/90 text-white font-bold text-[11px] transition shadow-xs"
                        title="Clear Red Border"
                      >
                        Clear Red Border
                      </button>
                    ) : (
                      <button
                        onClick={() => onToggleRedBorder(member)}
                        className="p-1 rounded-full text-on-surface-muted hover:text-error hover:bg-error/10 transition"
                        title="Apply Red Border manually"
                      >
                        <span className="material-symbols-outlined text-base">shield</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
