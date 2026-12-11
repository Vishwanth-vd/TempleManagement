import React from "react";
import MaterialIcon from "@/components/ui/MaterialIcon";
import { defaultAvatar } from "@/assets";

/**
 * ProfileHeaderCard — Member profile details card with public red-border support.
 *
 * @param {object} props
 * @param {object} props.member
 * @param {string} props.member.name
 * @param {string} props.member.email
 * @param {string} props.member.mobileNumber
 * @param {string} props.member.address
 * @param {string} [props.member.profilePhotoUrl]
 * @param {boolean} [props.member.hasRedBorder=false] - Per SRS 7: Red border if fake attempts > 5
 * @param {function} props.onDeleteAccountClick
 * @param {function} [props.onLogoutClick]
 */
export default function ProfileHeaderCard({
  member,
  onEditProfileClick,
  onDeleteAccountClick,
  onLogoutClick,
}) {
  if (!member) return null;

  const hasRedBorder = Boolean(member.hasRedBorder);

  return (
    <div
      className={`bg-surface-card rounded-2xl border p-5 shadow-sm space-y-4 relative ${
        hasRedBorder
          ? "border-4 border-fraud shadow-[0_0_20px_rgba(220,38,38,0.25)]"
          : "border-border"
      }`}
    >
      {/* Red Border Alert Banner */}
      {hasRedBorder && (
        <div className="bg-fraud/10 border border-fraud/40 rounded-xl p-2.5 flex items-center gap-2 text-xs text-fraud font-semibold">
          <MaterialIcon name="warning" className="text-fraud text-base shrink-0" />
          <span>Account flagged for unverified payment attempts.</span>
        </div>
      )}

      {/* Avatar & Main Info */}
      <div className="flex items-center gap-4">
        <div
          className={`w-16 h-16 rounded-full overflow-hidden shrink-0 border-2 ${
            hasRedBorder ? "border-fraud" : "border-accent/40"
          }`}
        >
          <img
            src={member.profilePhotoUrl || defaultAvatar}
            alt={member.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="font-headline text-lg font-bold text-secondary truncate">
            {member.name}
          </h2>
          <p className="text-xs text-on-surface-muted truncate">
            {member.mobileNumber}
          </p>
          <div className="flex items-center gap-1 text-[11px] text-on-surface-muted/80 mt-0.5">
            <MaterialIcon name="lock" className="text-xs" />
            <span className="truncate">{member.email}</span>
          </div>
        </div>
      </div>

      {/* Address */}
      <div className="bg-surface-muted/60 rounded-xl p-3 text-xs text-on-surface-muted border border-border flex items-start gap-2">
        <MaterialIcon name="home" className="text-primary text-base shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          {member.building || member.district || member.pinCode ? (
            <>
              <div className="text-secondary font-medium">{member.building || member.address}</div>
              {(member.district || member.pinCode) && (
                <div className="text-[11px] text-on-surface-muted font-mono">
                  {[member.district, member.pinCode ? `PIN: ${member.pinCode}` : ""].filter(Boolean).join(" · ")}
                </div>
              )}
            </>
          ) : (
            <span>{member.address}</span>
          )}
        </div>
      </div>

      {/* Account Actions */}
      <div className="pt-3 border-t border-border flex flex-wrap justify-between items-center gap-3 text-xs">
        <div className="flex items-center gap-4">
          {onEditProfileClick && (
            <button
              type="button"
              onClick={onEditProfileClick}
              className="text-primary hover:text-[#C85A17] font-semibold cursor-pointer text-xs transition-colors flex items-center gap-1"
            >
              <MaterialIcon name="edit" className="text-sm" />
              <span>Edit Profile</span>
            </button>
          )}
          {onLogoutClick && (
            <button
              type="button"
              onClick={onLogoutClick}
              className="text-on-surface-muted hover:text-secondary font-semibold cursor-pointer text-xs transition-colors flex items-center gap-1"
            >
              <MaterialIcon name="logout" className="text-sm" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onDeleteAccountClick}
          className="text-error hover:text-red-700 font-semibold cursor-pointer text-xs transition-colors ml-auto"
        >
          Delete My Account
        </button>
      </div>
    </div>
  );
}
