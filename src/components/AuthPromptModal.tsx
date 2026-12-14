import { Link } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { Modal } from './Modal';

export function AuthPromptModal({
  open,
  onClose,
  message = 'Өөрийн үгийн карт үүсгэхийн тулд нэвтрэх эсвэл бүртгүүлэх шаардлагатай.',
  title = 'Нэвтрэх шаардлагатай',
}: {
  open: boolean;
  onClose: () => void;
  message?: string;
  title?: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Дараа нь
          </button>
          <Link to="/register" className="btn btn-outline" onClick={onClose}>
            Бүртгүүлэх
          </Link>
          <Link to="/login" className="btn btn-primary" onClick={onClose}>
            Нэвтрэх
          </Link>
        </>
      }
    >
      <div className="auth-prompt">
        <span className="auth-prompt-icon">
          <LockKeyhole size={26} />
        </span>
        <p>{message}</p>
        <p className="muted small">
          Нэвтэрснээр өөрийн үгийн багц, суралцах явц, өдөр тутмын цувралаа хадгалах боломжтой.
        </p>
      </div>
    </Modal>
  );
}
