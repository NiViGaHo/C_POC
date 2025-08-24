import { useState, useEffect } from 'react';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@getmocha/users-service/react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, AlertTriangle, CheckCircle, Clock, Play, Pause, User, Loader2 } from 'lucide-react';
import type { FormatChange, FormatChangeTask } from '@/shared/types';

export default function TeamDetailPage() {
  const { user, isPending } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [formatChanges, setFormatChanges] = useState<FormatChange[]>([]);
  const [currentTasks, setCurrentTasks] = useState<FormatChangeTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [showConfirm, setShowConfirm] = useState<{ taskId: number; status: string } | null>(null);

  useEffect(() => {
    if (!isPending && !user) {
      navigate('/');
    }
  }, [user, isPending, navigate]);

  useEffect(() => {
    if (user && id) {
      fetchTeamData();
    }
  }, [user, id]);

  const fetchTeamData = async () => {
    try {
      // Fetch format changes for this team
      const formatChangesResponse = await fetch(`/api/teams/${id}/format-changes`);
      if (formatChangesResponse.ok) {
        const formatChangesData = await formatChangesResponse.json();
        setFormatChanges(formatChangesData);
        
        // Get tasks for the most recent pending format change
        const activeFormatChange = formatChangesData.find((fc: FormatChange) => fc.status === 'pending');
        if (activeFormatChange) {
          const tasksResponse = await fetch(`/api/format-changes/${activeFormatChange.id}/tasks`);
          if (tasksResponse.ok) {
            const tasksData = await tasksResponse.json();
            setCurrentTasks(tasksData);
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch team data:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateTaskStatus = async (taskId: number, status: string, assignedTo?: string) => {
    try {
      const response = await fetch(`/api/format-change-tasks/${taskId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status,
          assigned_to: assignedTo || user?.id,
        }),
      });

      if (response.ok) {
        fetchTeamData();
      } else {
        throw new Error('Failed to update task');
      }
    } catch (error) {
      console.error('Failed to update task:', error);
      toast({ title: 'Failed to update task', description: 'Please try again.', variant: 'destructive' });
    }
  };

  const handleStatusChange = (taskId: number, status: string) => {
    if (status === 'problematic') {
      setShowConfirm({ taskId, status });
    } else {
      updateTaskStatus(taskId, status);
    }
  };

  const confirmProblematicStatus = () => {
    if (showConfirm) {
      updateTaskStatus(showConfirm.taskId, showConfirm.status);
      setShowConfirm(null);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'in_progress':
        return <Play className="w-5 h-5 text-blue-600" />;
      case 'problematic':
        return <AlertTriangle className="w-5 h-5 text-red-600" />;
      default:
        return <Pause className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'in_progress':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'problematic':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (isPending || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const activeFormatChange = formatChanges.find(fc => fc.status === 'pending');

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-amber-50">
      {/* Header */}
      <header className="bg-white/90 backdrop-blur-md border-b border-green-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <button
              onClick={() => navigate('/teams')}
              className="flex items-center text-gray-600 hover:text-gray-800 transition-colors mr-4"
            >
              <ArrowLeft className="w-5 h-5 mr-1" />
              Back to Teams
            </button>
            
            <h1 className="text-xl font-semibold text-gray-800">
              Team Management
            </h1>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Current Format Change */}
        {activeFormatChange && (
          <div className="mb-8">
            <div className="bg-white rounded-xl shadow-lg p-6 border border-amber-200">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-gray-800 mb-2">
                    Active Format Change
                  </h2>
                  <p className="text-gray-600">
                    Initiated on {new Date(activeFormatChange.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-sm text-gray-600 mb-1">New Format:</div>
                  <div className="font-semibold text-green-800 text-lg">
                    {activeFormatChange.new_format_date} ({activeFormatChange.new_format_format})
                  </div>
                </div>
              </div>

              {/* Tasks Checklist */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Tasks Checklist</h3>
                
                {currentTasks.map((task) => (
                  <div
                    key={task.id}
                    className={`border-2 rounded-lg p-4 transition-all ${getStatusColor(task.status)}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start flex-1">
                        <div className="mr-3 mt-1">
                          {getStatusIcon(task.status)}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center mb-2">
                            <h4 className="font-semibold text-gray-800">{task.title}</h4>
                            {task.is_required && (
                              <span className="ml-2 px-2 py-1 text-xs bg-red-100 text-red-700 rounded-full">
                                Required
                              </span>
                            )}
                          </div>
                          {task.description && (
                            <p className="text-gray-600 text-sm mb-2">{task.description}</p>
                          )}
                          {task.assigned_to && (
                            <div className="flex items-center text-xs text-gray-500">
                              <User className="w-3 h-3 mr-1" />
                              Assigned to: {task.assigned_to === user.id ? 'You' : task.assigned_to}
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex flex-col gap-2 ml-4">
                        <select
                          value={task.status}
                          onChange={(e) => handleStatusChange(task.id, e.target.value)}
                          className="text-sm border border-gray-300 rounded px-2 py-1"
                        >
                          <option value="not_started">Not Started</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="problematic">Problematic</option>
                        </select>
                        
                        {task.assigned_to !== user?.id && task.status === 'not_started' && (
                          <button
                            onClick={() => updateTaskStatus(task.id, 'in_progress')}
                            className="text-xs px-2 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                          >
                            Take Task
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Format Change History */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Format Change History</h2>
          
          {formatChanges.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Clock className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p>No format changes yet for this team.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {formatChanges.map((formatChange) => (
                <div
                  key={formatChange.id}
                  className={`border rounded-lg p-4 ${
                    formatChange.status === 'pending' 
                      ? 'border-amber-300 bg-amber-50' 
                      : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-800">
                        Format: {formatChange.new_format_date} ({formatChange.new_format_format})
                      </div>
                      <div className="text-sm text-gray-600">
                        Initiated on {new Date(formatChange.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      formatChange.status === 'pending' 
                        ? 'bg-amber-100 text-amber-800' 
                        : formatChange.status === 'completed'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {formatChange.status.charAt(0).toUpperCase() + formatChange.status.slice(1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center mb-4">
              <AlertTriangle className="w-6 h-6 text-red-600 mr-3" />
              <h3 className="text-xl font-bold text-gray-800">Confirm Problem Report</h3>
            </div>
            
            <p className="text-gray-600 mb-6">
              Are you sure you want to mark this task as problematic? This will notify all team members.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirm(null)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmProblematicStatus}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Report Problem
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
