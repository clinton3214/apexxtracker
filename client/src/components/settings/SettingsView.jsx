import React from 'react';
import { Bell, Lock, LogOut, Moon, Sparkles, Sun } from 'lucide-react';
import { PageHeader } from '../PageHeader';
import { GlassButton, GlassCard, SegmentedControl, Toggle } from '../ui/Glass';

const LOCK_OPTIONS = [
  { value: 'immediately', label: 'On leave' },
  { value: '1min', label: '1 min' },
  { value: '5min', label: '5 min' },
  { value: 'never', label: 'Never' }
];

export function SettingsView({
  settings,
  permissionState,
  pushState,
  notificationMeta,
  onUpdateSettings,
  onTestNotification,
  onLogout
}) {
  const pushSummary = !pushState?.supported
    ? 'This browser does not support closed-app Web Push — stylish in-app cards will still appear.'
    : !pushState?.configured
      ? 'Waiting for VAPID keys on Render (in-app hourly cards still work).'
      : permissionState === 'denied'
        ? 'Blocked in browser settings. Allow notifications in site settings to get lock-screen alerts.'
        : pushState.subscribed
          ? `Server Web Push active on this device (${pushState.deviceCount} device${pushState.deviceCount === 1 ? '' : 's'} registered).`
          : 'Toggle On to register this device for hourly alerts even when closed.';

  const lockDesc =
    settings.lockMode === 'immediately'
      ? 'Requires your passcode every time you leave the app/site and come back.'
      : settings.lockMode === '1min'
        ? 'Requires your passcode after being away for 1 minute.'
        : settings.lockMode === '5min'
          ? 'Requires your passcode after being away for 5 minutes.'
          : 'Stays unlocked on this device until you tap Lock app.';

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="Apexx Tracker" title="Settings" />

      <section aria-label="Notifications" className="flex flex-col gap-2.5">
        <h2 className="px-1 text-sm font-semibold text-foreground">Hourly Browser Notifications</h2>
        <GlassCard glow="ember" pos="left" className="flex flex-col gap-4 rounded-[24px] p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="glass glass-quiet inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ember">
                <Bell className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">Every hour reminder</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {settings.notifications ? 'On — ' : 'Off — '}
                  {pushSummary}
                </p>
              </div>
            </div>
            <Toggle
              checked={Boolean(settings.notifications)}
              onChange={enabled => onUpdateSettings({ notifications: enabled })}
              label="Hourly browser notifications"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-foreground/10 pt-3">
            <p className="text-[11px] text-muted-foreground">
              {notificationMeta?.lastSentLabel
                ? `Last sent: ${notificationMeta.lastSentLabel}`
                : 'Uses Africa/Lagos time · runs every hour'}
            </p>
            <GlassButton variant="glass" size="sm" onClick={onTestNotification}>
              <Sparkles className="size-3.5 text-ember" aria-hidden />
              Send test push
            </GlassButton>
          </div>
        </GlassCard>
      </section>

      <section aria-label="Appearance" className="flex flex-col gap-2.5">
        <h2 className="px-1 text-sm font-semibold text-foreground">Appearance</h2>
        <GlassCard glow="mint" pos="right" className="flex flex-col gap-4 rounded-[24px] p-4">
          <div>
            <p className="text-sm font-medium text-foreground">Light or dark mode</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Dark charcoal is the default. Light keeps the same glass surfaces on warm paper.
            </p>
          </div>
          <SegmentedControl
            label="Color mode"
            value={settings.theme || 'dark'}
            onChange={theme => onUpdateSettings({ theme })}
            className="w-full"
            options={[
              { value: 'dark', label: 'Dark', icon: <Moon className="size-3.5" aria-hidden /> },
              { value: 'light', label: 'Light', icon: <Sun className="size-3.5" aria-hidden /> }
            ]}
          />
        </GlassCard>
      </section>

      <section aria-label="Security" className="flex flex-col gap-2.5">
        <h2 className="px-1 text-sm font-semibold text-foreground">Passcode &amp; Auto-Lock</h2>
        <GlassCard glow="quiet" className="flex flex-col gap-4 rounded-[24px] p-4">
          <div className="flex items-start gap-3">
            <span className="glass glass-quiet inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ember">
              <Lock className="size-[18px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">Ask for passcode when returning</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{lockDesc}</p>
            </div>
          </div>

          <SegmentedControl
            label="Auto-lock timing"
            value={settings.lockMode || 'immediately'}
            onChange={lockMode => onUpdateSettings({ lockMode })}
            className="w-full"
            options={LOCK_OPTIONS}
          />

          <div className="flex items-center justify-between gap-3 border-t border-foreground/10 pt-3">
            <p className="text-[11px] text-muted-foreground">Lock right now on this device</p>
            <GlassButton variant="danger" size="sm" onClick={onLogout}>
              <LogOut className="size-3.5" aria-hidden />
              Lock app
            </GlassButton>
          </div>
        </GlassCard>
      </section>

      <p className="mt-2 text-center text-[11px] text-muted-foreground">
        Apexx Tracker · Passcode protected · Africa/Lagos
      </p>
    </div>
  );
}
