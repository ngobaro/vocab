import { Component, ErrorInfo, ReactNode } from 'react';

/** Bắt lỗi bất ngờ để không bị trắng trang: hiện thông báo + nút quay về. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info); }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="auth-wrap">
        <div className="card auth">
          <h2>😵 Có lỗi xảy ra</h2>
          <p className="muted">Tiến độ học của bạn đã được lưu sau mỗi câu trả lời nên không bị mất.</p>
          <code style={{ wordBreak: 'break-word' }}>{this.state.error.message}</code>
          <button className="btn primary block" onClick={() => window.location.assign('/')}>Về trang chủ</button>
          <button className="btn block" onClick={() => window.location.reload()}>Tải lại trang</button>
        </div>
      </div>
    );
  }
}
