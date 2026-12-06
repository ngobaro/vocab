import { FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export default function LoginPage() {
  const { user, login, register } = useAuth();
  const nav = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^(?:\+?84|0)[35789]\d{8}$/.test(phone.replace(/[\s.\-()]/g, ''))) return setError('Số điện thoại không hợp lệ (ví dụ 0912345678)');
    if (isRegister) {
      if (password.length < 8 || password.length > 12) return setError('Mật khẩu phải từ 8 đến 12 ký tự');
      if (password !== confirm) return setError('Mật khẩu nhập lại không khớp');
    }
    setBusy(true);
    try {
      await (isRegister ? register(phone, password) : login(phone, password));
      nav('/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="card auth" onSubmit={submit}>
        <h1>📚 Vocab</h1>
        <p className="muted">{isRegister ? 'Tạo tài khoản mới' : 'Đăng nhập để tiếp tục học'}</p>
        <label>Số điện thoại
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="username" placeholder="0912345678" autoFocus />
        </label>
        <label>Mật khẩu {isRegister && <small className="muted">(8–12 ký tự)</small>}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            maxLength={isRegister ? 12 : 100} autoComplete={isRegister ? 'new-password' : 'current-password'} />
        </label>
        {isRegister && (
          <label>Nhập lại mật khẩu
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={12} autoComplete="new-password" />
          </label>
        )}
        {error && <div className="alert error">{error}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Đang xử lý…' : isRegister ? 'Đăng ký' : 'Đăng nhập'}</button>
        <button type="button" className="btn ghost block" onClick={() => { setIsRegister(!isRegister); setError(''); }}>
          {isRegister ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}
        </button>
        {busy && <p className="muted center small-text">Lần đầu có thể chậm vài chục giây nếu server đang "ngủ".</p>}
      </form>
    </div>
  );
}
