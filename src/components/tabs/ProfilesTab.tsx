import React, { memo, useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  Code2,
  Copy,
  Edit3,
  Gamepad2,
  HardDriveDownload,
  Keyboard,
  Layers,
  Music,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getKeycodeDef, LIGHTING_MODES } from '../../data/mk75Layout';
import { MK75Profile, ProfileIconId } from '../../types/mk75';

interface ProfilesTabProps {
  profiles: MK75Profile[];
  activeProfileId: string;
  autoSave: boolean;
  isConnected: boolean;
  hasWritableInterface: boolean;
  onToggleAutoSave: () => void;
  onSwitchProfile: (profileId: string) => void;
  onCreateProfile: () => void;
  onDuplicateProfile: (profileId: string) => void;
  onUpdateProfileMeta: (
    profileId: string,
    patch: { name?: string; description?: string; icon?: ProfileIconId }
  ) => void;
  onChangeSlotIndex: (profileId: string, slotIndex: 0 | 1 | 2) => void;
  onSaveProfileToDevice: (profileId: string) => void;
  onRequestDeleteProfile: (profile: MK75Profile) => void;
  onEditKeyMappings: (profileId: string) => void;
}

const PROFILE_ICON_OPTIONS: Array<{
  id: ProfileIconId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'briefcase', label: 'Work', icon: Briefcase },
  { id: 'gamepad', label: 'Gaming', icon: Gamepad2 },
  { id: 'music', label: 'Media', icon: Music },
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'sparkles', label: 'Custom', icon: Sparkles },
  { id: 'layers', label: 'Default', icon: Layers },
];

function getProfileIconComponent(iconId: ProfileIconId) {
  return PROFILE_ICON_OPTIONS.find((opt) => opt.id === iconId)?.icon ?? Layers;
}

const ProfilesTabComponent: React.FC<ProfilesTabProps> = ({
  profiles,
  activeProfileId,
  autoSave,
  isConnected,
  hasWritableInterface,
  onToggleAutoSave,
  onSwitchProfile,
  onCreateProfile,
  onDuplicateProfile,
  onUpdateProfileMeta,
  onChangeSlotIndex,
  onSaveProfileToDevice,
  onRequestDeleteProfile,
  onEditKeyMappings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [iconDraft, setIconDraft] = useState<ProfileIconId>('layers');

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  }, [profiles, searchQuery]);

  const startEdit = (p: MK75Profile) => {
    setEditingId(p.id);
    setNameDraft(p.name);
    setDescDraft(p.description);
    setIconDraft(p.icon);
  };

  const commitEdit = (profileId: string) => {
    const trimmedName = nameDraft.trim();
    const trimmedDesc = descDraft.trim();
    onUpdateProfileMeta(profileId, {
      name: trimmedName || undefined,
      description: trimmedDesc || undefined,
      icon: iconDraft,
    });
    setEditingId(null);
  };

  const canWriteHardware = isConnected && hasWritableInterface;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-5">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Profiles</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Create unlimited keyboard profiles with custom icons, descriptions, and onboard MK75 memory slots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={autoSave}
            onClick={onToggleAutoSave}
            className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0"
          >
            <span>Auto Save</span>
            <span
              className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                autoSave
                  ? 'bg-[var(--accent-primary)]/30 justify-end'
                  : 'bg-[var(--border-subtle)] justify-start'
              }`}
            >
              <span
                className={`w-3 h-3 rounded-full ${
                  autoSave ? 'bg-[var(--accent-primary)]' : 'bg-[var(--text-muted)]'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={onCreateProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-contrast)] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Profile
          </button>
        </div>
      </div>

      {/* Search & Count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[var(--text-muted)] tabular-nums">
          Showing {filteredProfiles.length} of {profiles.length}{' '}
          {profiles.length === 1 ? 'profile' : 'profiles'}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search profiles"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search profiles or descriptions..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {/* Profile Cards Grid */}
      {filteredProfiles.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-panel)] border border-dashed border-[var(--border-strong)] p-10 text-center space-y-2">
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            No matching profiles
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Clear your search filter or create a new profile.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProfiles.map((profile) => {
            const isActive = profile.id === activeProfileId;
            const isEditing = editingId === profile.id;
            const ProfileIcon = getProfileIconComponent(isEditing ? iconDraft : profile.icon);
            const modeName =
              LIGHTING_MODES.find((m) => m.id === profile.rgb.mode)?.name ?? profile.rgb.mode;
            const knobPress = getKeycodeDef(profile.knob.winBase.press).label;
            const updatedStr = new Date(profile.updatedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            });

            return (
              <div
                key={profile.id}
                className={`rounded-2xl bg-[var(--bg-panel)] border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isActive
                    ? 'border-[var(--accent-primary)] shadow-[0_0_0_1px_var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="space-y-3.5">
                  {/* Icon, Title & Description */}
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isActive
                          ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)]/40 text-[var(--accent-primary)]'
                          : 'bg-[var(--bg-panel-alt)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <ProfileIcon className="w-5 h-5" />
                    </div>

                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              aria-label="Profile name"
                              value={nameDraft}
                              maxLength={40}
                              autoFocus
                              onChange={(e) => setNameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitEdit(profile.id);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              className="w-full px-2.5 py-1 rounded-lg bg-[var(--bg-inset)] border border-[var(--accent-primary)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitEdit(profile.id)}
                              aria-label="Save profile changes"
                              className="p-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] shrink-0"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <input
                            type="text"
                            aria-label="Profile description"
                            value={descDraft}
                            maxLength={120}
                            onChange={(e) => setDescDraft(e.target.value)}
                            placeholder="Short description..."
                            className="w-full px-2.5 py-1 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent-primary)]"
                          />

                          <div className="flex items-center gap-1">
                            {PROFILE_ICON_OPTIONS.map((opt) => {
                              const OptIcon = opt.icon;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setIconDraft(opt.id)}
                                  title={opt.label}
                                  aria-label={`Choose ${opt.label} icon`}
                                  className={`p-1.5 rounded-lg border ${
                                    iconDraft === opt.id
                                      ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                                      : 'bg-[var(--bg-inset)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                                  }`}
                                >
                                  <OptIcon className="w-3.5 h-3.5" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                              {profile.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => startEdit(profile)}
                              aria-label={`Rename ${profile.name}`}
                              title="Edit name, description, and icon"
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <p className="text-xs text-[var(--text-muted)] line-clamp-2 mt-0.5 leading-relaxed">
                            {profile.description}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Specs Summary */}
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
                    <div>
                      <div className="text-[11px] text-[var(--text-muted)]">Status</div>
                      <div
                        className={`font-medium truncate ${
                          isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {isActive ? 'Active' : updatedStr}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-muted)]">Lighting</div>
                      <div className="font-medium text-[var(--text-primary)] truncate">
                        {modeName}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-muted)]">Knob Click</div>
                      <div className="font-mono text-[var(--text-primary)] truncate">
                        {knobPress}
                      </div>
                    </div>
                  </div>

                  {/* Onboard MK75 Slot Assignment */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <span className="text-xs text-[var(--text-muted)]">MK75 Hardware Slot</span>
                    <div className="flex items-center gap-1 bg-[var(--bg-inset)] p-0.5 rounded-lg border border-[var(--border-subtle)]">
                      {([0, 1, 2] as const).map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => onChangeSlotIndex(profile.id, slot)}
                          className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums ${
                            profile.slotIndex === slot
                              ? 'bg-[var(--bg-panel)] text-[var(--accent-primary)] font-semibold'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          S{slot + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center gap-1.5">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onSwitchProfile(profile.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/40 hover:bg-[var(--accent-primary)]/25"
                      >
                        Switch
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!canWriteHardware}
                      onClick={() => onSaveProfileToDevice(profile.id)}
                      title={
                        canWriteHardware
                          ? `Save to MK75 Slot ${profile.slotIndex + 1}`
                          : 'Connect MK75 to save to hardware'
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-40"
                    >
                      <HardDriveDownload className="w-3.5 h-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditKeyMappings(profile.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Keyboard className="w-3.5 h-3.5" />
                      Keys
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicateProfile(profile.id)}
                      aria-label={`Duplicate ${profile.name}`}
                      title="Duplicate profile"
                      className="p-1.5 rounded-lg bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={profiles.length <= 1}
                      onClick={() => onRequestDeleteProfile(profile)}
                      aria-label={`Delete ${profile.name}`}
                      title={profiles.length <= 1 ? 'Cannot delete last profile' : 'Delete profile'}
                      className="p-1.5 rounded-lg bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const ProfilesTab = memo(ProfilesTabComponent);
