import { useEffect, useState } from 'react';
import { TeamScheduleScreen } from '@/react-app/components/screens/TeamScheduleScreen';

type Schedule = { days: string[]; interval: number; startTime: string; endTime: string; graceMinutes: number; timezone: string };
type Slot = { id: string; date: string; time: string; status: 'scheduled' | 'completed' | 'missed' };

export default function TeamSchedulePage() {
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [upcomingSlots, setUpcomingSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [schedRes, slotsRes] = await Promise.all([
          fetch('/api/team/schedule'),
          fetch('/api/team/schedule/upcoming')
        ]);
        if (schedRes.ok) setSchedule(await schedRes.json());
        if (slotsRes.ok) setUpcomingSlots(await slotsRes.json());
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading || !schedule) return null;

  return (
    <TeamScheduleScreen schedule={schedule} upcomingSlots={upcomingSlots} />
  );
}



