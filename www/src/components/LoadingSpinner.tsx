interface LoadingSpinnerProps {
  size?: number;
  color?: string;
  loading?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 150,
  color = 'black',
  loading = true,
}) => {
  if (!loading) return null;

  return (
    <div
      className="loading-spinner"
      style={{
        width: size,
        height: size,
        border: `4px solid ${color}20`,
        borderTop: `4px solid ${color}`,
        borderRadius: '50%',
        animation: 'spin 1s linear infinite',
      }}
    />
  );
};
