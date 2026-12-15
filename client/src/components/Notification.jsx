export default function Notification({ type = 'error', children }) {
  return (
    <div className={`notification ${type}`} role={type === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
