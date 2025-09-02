import { useEffect, useState } from 'react';
import { TeamScheduleScreen, type Schedule, type Slot } from '@/react-app/components/screens/TeamScheduleScreen';
import { api } from '@/react-app/services/api';

export default function TeamSchedulePage() {
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [upcomingSlots, setUpcomingSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [scheduleData, slotsData] = await Promise.all([
          api.get<Schedule>('/api/team/schedule').catch(() => null),
          api.get<Slot[]>('/api/team/schedule/upcoming').catch(() => [])
        ]);
        if (scheduleData) setSchedule(scheduleData);
        if (slotsData) setUpcomingSlots(slotsData);
      } catch (error) {
        console.error('Failed to fetch schedule data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return null;

  return (
    <TeamScheduleScreen schedule={schedule ?? undefined} upcomingSlots={upcomingSlots} />
  );
}



