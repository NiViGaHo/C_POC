import React from 'react';

export type Slot = {
  id?: string;
  start: string;     // ISO string
  end: string;       // ISO string
  team?: string;
  status?: 'planned' | 'in_progress' | 'done' | 'problem';
};

export type Schedule = {
  teamName?: string;
  slots: Slot[];
};

type Props = {
  schedule?: Schedule;
  upcomingSlots?: Slot[];
};

export function TeamScheduleScreen({ schedule, upcomingSlots }: Props) {
  const upcoming = upcomingSlots ?? schedule?.slots ?? [];

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-xl font-semibold">QA Skema</h1>
        {schedule?.teamName && (
          <p className="text-sm text-muted-foreground">Team: {schedule.teamName}</p>
        )}
      </div>

      {upcoming.length === 0 ? (
        <div className="text-sm text-muted-foreground">Ingen planlagte slots.</div>
      ) : (
        <ul className="space-y-2">
          {upcoming.slice(0, 8).map((s, idx) => {
            const id = s.id ?? String(idx);
            const start = new Date(s.start);
            const end = new Date(s.end);
            const date = start.toLocaleDateString('da-DK');
            const startTime = start.toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' });
            const endTime = end.toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' });
            return (
              <li key={id} className="rounded-lg border bg-card p-3 flex items-center justify-between">
                <div>
                  <div className="font-medium">
                    {date} • {startTime}–{endTime}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {s.team ? `Team: ${s.team}` : 'Team ikke angivet'}
                  </div>
                </div>
                <div className="text-xs px-2 py-1 rounded border">
                  {s.status ?? 'planned'}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default TeamScheduleScreen;
