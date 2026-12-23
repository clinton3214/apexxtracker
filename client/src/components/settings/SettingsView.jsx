import React from 'react';
import { Bell, LogOut, Moon, Sparkles, Sun } from 'lucide-react';
import { PageHeader } from '../PageHeader';
import { GlassButton, GlassCard, SegmentedControl, Toggle } from '../ui/Glass';

export function SettingsView({
  settings,
  permissionState,
  onUpdateSettings,
  onTestNotification,
  onLogout
}) {
  const permissionText =
    permissionState === 'unsupported'
      ? 'This browser does not support native notifications — stylish in-app cards will still appear.'
      : permissionState === 'denied'
        ? 'Browser permission is blocked. Enable it in site settings to get system alerts too.'
        : permissionState === 'granted'
          ? 'Browser notifications allowed for this device.'
          : 'Turn on to receive browser alerts and themed reminder cards.';

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="Apexx Tracker" title="Settings" />

      <section aria-label="Notifications" className="flex flex-col gap-2.5">
        <h2 className="px-1 text-sm font-semibold text-foreground">Browser Notifications</h2>
        <GlassCard glow="ember" pos="left" className="flex flex-col gap-4 rounded-[24px] p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="glass glass-quiet inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ember">
                <Bell className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">Reminders &amp; goal alerts</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {settings.notifications ? 'On — ' : 'Off — '}
                  {permissionText}
                </p>
              </div>
            </div>
            <Toggle
              checked={Boolean(settings.notifications)}
              onChange={enabled => onUpdateSettings({ notifications: enabled })}
              label="Browser notifications"
            />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-foreground/10 pt-3">
            <p className="text-[11px] text-muted-foreground">
              Uses Africa/Lagos time · no Telegram alerts
            </p>
            <GlassButton variant="glass" size="sm" onClick={onTestNotification}>
              <Sparkles className="size-3.5 text-ember" aria-hidden />
              Test alert card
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
        <h2 className="px-1 text-sm font-semibold text-foreground">Security</h2>
        <GlassCard glow="quiet" className="flex items-center justify-between gap-4 rounded-[24px] p-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">Passcode lock</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Sign out to lock this browser until the passcode is entered again.
            </p>
          </div>
          <GlassButton variant="danger" size="sm" onClick={onLogout}>
            <LogOut className="size-3.5" aria-hidden />
            Lock app
          </GlassButton>
        </GlassCard>
      </section>

      <p className="mt-2 text-center text-[11px] text-muted-foreground">
        Apexx Tracker · Passcode protected · Africa/Lagos
      </p>
    </div>
  );
}
