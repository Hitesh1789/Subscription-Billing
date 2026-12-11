export default function Loading({ message = "Loading..." }) {
  return (
    <div className="flex min-h-40 items-center justify-center">
      <div className="text-sm text-violet-300">{message}</div>
    </div>
  );
}