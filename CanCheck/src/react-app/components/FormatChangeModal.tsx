import { useState, useEffect } from 'react';
import { toast } from '@/hooks/use-toast';
import { isTestMode } from '@/react-app/testing/testMode';
import { AlertTriangle, X, Users } from 'lucide-react';
import type { Team } from '@/shared/types';

interface FormatChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  formatData: {
    new_format_date: string;
    new_format_format: string;
    old_format_date?: string;
    old_format_format?: string;
  };
}

export default function FormatChangeModal({ isOpen, onClose, formatData }: FormatChangeModalProps) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [initiating, setInitiating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchTeams();
    }
  }, [isOpen]);

  const fetchTeams = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/teams');
      if (response.ok) {
        const data = await response.json();
        setTeams(data);
        if (data.length === 1) {
          setSelectedTeam(data[0].id);
        }
      }
    } catch (error) {
      console.error('Failed to fetch teams:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInitiateFormatChange = async () => {
    if (!selectedTeam) return;

    setInitiating(true);
    try {
      const response = await fetch('/api/format-changes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          team_id: selectedTeam,
          new_format_date: formatData.new_format_date,
          new_format_format: formatData.new_format_format,
          old_format_date: formatData.old_format_date,
          old_format_format: formatData.old_format_format,
        }),
      });

      if (response.ok) {
        onClose();
        // Could navigate to team detail page or show success message
      } else {
        throw new Error('Failed to initiate format change');
      }
    } catch (error) {
      console.error('Failed to initiate format change:', error);
      toast({ title: 'Failed to initiate format change. Please try again.', variant: 'destructive', duration: isTestMode() ? 1500 : undefined });
    } finally {
      setInitiating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            <AlertTriangle className="w-6 h-6 text-amber-600 mr-3" />
            <h3 className="text-xl font-bold text-gray-800">Initiate Format Change</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <p className="text-gray-600 mb-6">
          Select a team to notify about the upcoming format change. This will create a task checklist and notify all team members.
        </p>

        {/* Format Information */}
        <div className="bg-amber-50 rounded-lg p-4 border border-amber-200 mb-6">
          <div className="text-sm text-gray-600 mb-2">New Format:</div>
          <div className="font-semibold text-amber-800 text-lg">
            {formatData.new_format_date} ({formatData.new_format_format})
          </div>
          {formatData.old_format_date && (
            <>
              <div className="text-sm text-gray-600 mt-3 mb-1">Previous Format:</div>
              <div className="text-gray-700">
                {formatData.old_format_date} ({formatData.old_format_format})
              </div>
            </>
          )}
        </div>

        {/* Team Selection */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Team *
          </label>
          {loading ? (
            <div className="flex items-center justify-center py-4">
              <div className="animate-spin">
                <Users className="w-6 h-6 text-gray-400" />
              </div>
            </div>
          ) : teams.length === 0 ? (
            <div className="text-center py-4 text-gray-500">
              <p>No teams found. Please create or join a team first.</p>
            </div>
          ) : (
            <select
              value={selectedTeam || ''}
              onChange={(e) => setSelectedTeam(Number(e.target.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            >
              {teams.length > 1 && (
                <option value="">Select a team...</option>
              )}
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name} ({team.role})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleInitiateFormatChange}
            disabled={!selectedTeam || initiating || teams.length === 0}
            className="flex-1 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {initiating ? 'Initiating...' : 'Initiate Change'}
          </button>
        </div>
      </div>
    </div>
  );
}
