import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Habit } from '../../types/ritual';
import { habitsApi } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

interface DeleteConfirmModalProps {
  habit: Habit | null;
  onClose: () => void;
  onDeleted?: () => void;
}

export function DeleteConfirmModal({ habit, onClose, onDeleted }: DeleteConfirmModalProps) {
  const { bumpDataVersion } = useAuth();
  const { toast } = useToast();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!habit) return;
    setDeleting(true);
    try {
      await habitsApi.remove(habit.id);
      bumpDataVersion();
      toast(`Deleted "${habit.name}".`, 'success');
      onDeleted?.();
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to delete habit.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      open={Boolean(habit)}
      onClose={onClose}
      title="Delete habit permanently?"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
          Deleting <strong className="text-[var(--text-primary)]">{habit?.name}</strong> will
          permanently remove this habit and all of its historical completion records. If you want to
          preserve past analytics, consider archiving it instead.
        </p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="ritual-btn-secondary px-4 py-2 text-[13px]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="ritual-btn-primary inline-flex items-center gap-2 px-4 py-2 text-[13px]"
          >
            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Delete permanently</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
