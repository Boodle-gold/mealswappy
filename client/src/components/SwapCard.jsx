import { useNavigate } from 'react-router-dom';

export default function SwapCard({ swap, currentUserId }) {
  const navigate = useNavigate();

  const isCreator = swap.creator_id === currentUserId;
  const isAcceptor = swap.acceptor_id === currentUserId;
  const isPending = swap.status === 'pending';

  // Determine who the "other person" is
  let otherName, otherClub;
  if (isCreator) {
    otherName = swap.acceptor_name || 'Unknown';
    otherClub = swap.acceptor_club || 'Dining Plan';
  } else {
    otherName = swap.creator_name || 'Unknown';
    otherClub = swap.creator_club || 'Dining Plan';
  }

  // Label
  let label;
  if (isPending && isAcceptor) {
    label = `${swap.creator_name} invited you`;
  } else if (isPending && isCreator) {
    label = `Invite sent to ${swap.acceptor_name}`;
  } else if (isCreator) {
    label = `Swap with ${otherName}`;
  } else {
    label = `Swap with ${otherName}`;
  }

  return (
    <div
      className="card"
      onClick={() => navigate(`/swap/${swap.id}`)}
      style={{ cursor: 'pointer', marginBottom: 'var(--space-3)' }}
      id={`swap-${swap.id}`}
    >
      <div className="flex justify-between items-center" style={{ marginBottom: 'var(--space-2)' }}>
        <p className="fw-600">{label}</p>
        <span className={`badge badge-${swap.status}`}>{swap.status}</span>
      </div>

      <div className="flex justify-between text-sm text-muted">
        <span>📍 {isCreator ? swap.creator_location : (swap.acceptor_location || swap.creator_location)}</span>
        <span>{new Date(swap.created_at).toLocaleDateString()}</span>
      </div>

      {isPending && isAcceptor && (
        <p style={{ marginTop: 'var(--space-2)', color: 'var(--orange)', fontWeight: 600, fontSize: 'var(--fs-sm)' }}>
          Tap to respond →
        </p>
      )}
    </div>
  );
}
